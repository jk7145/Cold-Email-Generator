# Methodology

## Approach

The brief asked for a cold-emailing tool modelled on mapped.com, with a database of real Indian startups and an end-to-end product flow: upload a background, rank founders, review profiles, draft and test-send emails, then track outreach.

My first read of the brief produced four concerns. First, honesty: the most dangerous part of a cold-email product is fabrication — an invented email address, an invented funding round, flattery that the sender cannot back up. I decided the product's main design constraint would be traceability: every factual claim in every email must trace to a field in the data. Second, safety: "never send to a real person" is not a soft preference; I enforced it in code (a typed `assertRecipient` guard) and covered it with a unit test, so the safeguard cannot be accidentally removed. Third, verification depth: the brief says "no fabrication," but every cold-email tool faces the same problem — you do not know whether a generated email address is real. I chose to be explicit about what is verified versus guessed, rather than paper over it. Fourth, scope: I cut live SMTP RCPT probing (off by default, weak-signal only), live LinkedIn data, and anything that required a paid API, keeping the product runnable with zero spending.

Build order: scaffold → seed data → scoring lib → email generation + guard → outreach tracker → email-finding tool → tests → docs.

What I cut or deferred: reply detection from IMAP, deliverability warm-up logic, subject-line A/B testing, CRM sync, a full async job queue for re-ranking, and personal LinkedIn URLs for founders (I could not confirm handles without scraping, so profile URLs default to the company website).

## Data sourcing

I hand-curated 73 Indian startups from public sources: company websites, press coverage (TechCrunch India, Inc42, Entrackr, Moneycontrol), IPO filings for public companies, and widely-reported funding round announcements.

**Selection rubric** (documented in full in `data/RUBRIC.md`):

| Criterion | Threshold |
|---|---|
| Indian HQ | Required |
| Tech-first product | Required |
| Named, publicly-known founder | Required (high-confidence reporting) |
| Working domain with at least an A record | Required |
| Sector and stage diversity | Targeted |

**What was rejected (16 candidates):** Candidates were rejected where the founding team identity could not be confirmed without risk of fabrication under a one-day deadline. The full list of rejected candidates and reasons is in `data/RUBRIC.md`.

**Sector spread:** AI, B2B Commerce, Consumer, DevTools, EdTech, Fintech, Healthcare, Logistics, Mobility, SaaS, Web3.

**Stage spread:** Bootstrapped (3), Early (2), Growth (21), Unicorn (35), Public (12).

**Data collection time:** approximately 4 hours for 73 records including verification. That is roughly 3.3 minutes per founder record.

**Founder background caveat:** For 21 of 73 founders, education or prior-role details could not be verified against primary sources in this pass. These fields are explicitly labelled "not deep-verified; see source_url" in the JSON. No invented detail appears anywhere in the dataset.

## Email-finding method

**Pattern generation.** For each founder I generate five candidate addresses from the full name and company domain:

| Pattern | Example for "Harshil Mathur @ razorpay.com" |
|---|---|
| `first@domain` | harshil@razorpay.com |
| `first.last@domain` | harshil.mathur@razorpay.com |
| `firstl@domain` (first + last initial) | harshilm@razorpay.com |
| `flast@domain` (first initial + last) | hmathur@razorpay.com |
| `first_last@domain` | harshil_mathur@razorpay.com |

**Validation pipeline (in order):**

1. Syntax check (RFC 5322 regex, max 254 chars).
2. Disposable-domain blocklist (10+ common providers).
3. Role-address check (info@, support@, careers@, etc.).
4. DNS MX record lookup — if no MX exists, `email_status = invalid`.
5. Optional SMTP RCPT probe (off by default, `SMTP_PROBE=true`): treated as a weak signal because many providers accept all and many block port-25 probes entirely.

**Key design rule:** a pattern match alone never counts as verified. The best status achievable from MX check alone is `guessed_unverified`.

**Results on the seed dataset (run 2026-12-06):**

| Status | Count |
|---|---|
| verified_mx | 0 |
| likely_catch_all | 0 |
| guessed_unverified | 72 |
| invalid | 1 (DeHaat — no MX record on dehaat.in) |

No addresses are verified. That is honest: I did not run SMTP probes (they are noisy and intrusive), and no free, automated per-mailbox verification was done. The right path to `verified_mx` is running the script with `SMTP_PROBE=true` and accepting that many results will come back inconclusive, or using a manual check for each founder before real outreach.

**Cost per 1,000 founders (free-tool path):**

Measured time: approximately 3.3 minutes per founder for research + data entry. Verification (MX only) adds less than 1 second per address, automated.

```
Manual research: 3.3 min × 1,000 / 60 = 55 hours
At ₹400/hr (junior researcher assumption): ₹22,000 ≈ $265
DNS/MX checks: 0 (all free, DNS resolver)
SMTP probes: 0 (self-hosted SMTP, power cost negligible)
```

**Paid verification tools:** I am not quoting prices for tools like Hunter.io, Apollo.io, or ZeroBounce because I did not access their pricing pages during this build, and quoting stale or guessed prices would violate the no-fabrication rule. Any pricing reference for those tools should be checked directly at their sites before use. — TODO: check pricing and add before submission.

## Matching and personalisation

**Scoring features and weights** (all configurable in `config/scoring.ts`):

| Feature | Weight | What it measures |
|---|---|---|
| skill_overlap | 0.20 | How many of the user's skills appear in the record's text blob |
| sector_interest_overlap | 0.20 | Overlap between user interests and company sector/description |
| education_overlap | 0.15 | College and degree appear in founder background |
| industry_adjacency | 0.15 | User's past companies/roles appear in the record blob |
| stage_role_fit | 0.15 | Whether the company stage matches stated preferences, and whether the founder is technical |
| embedding_similarity | 0.15 | Cosine similarity of all-MiniLM-L6-v2 embeddings (lexical fallback if model unavailable) |

Weights sum to 1.0. Each feature is normalised to [0, 1] before weighting. The final score is a weighted sum; the per-feature breakdown is stored and shown in the UI.

**"Why relevant" line:** built only from real evidence in the breakdown. The function collects the actual matched tokens (e.g. "typescript, react" from skill_overlap, "fintech" from sector_interest_overlap) and formats them into a readable line. No text is generated without an underlying match.

**Claim traceability:** every sentence in the email template is mapped to a field (`record.what_company_does`, `profile.college`, etc.). After any edit, the verifier re-checks every capitalised word and number in the draft against a corpus of all record and profile field values; anything not in the corpus causes `verified = false` and a warning to the user. The LLM path (Ollama) is given only structured facts and a banned-claims list, and its output is run through the same verifier; if it fails, the template is used instead.

**Guard against sending to real people:** `assertRecipient` in `src/lib/mailer.ts` reads `TEST_RECIPIENT` from the environment and throws on any other address. It runs before `nodemailer` is called. The UI's "Send to founder" button is disabled with an explanatory note. Unit test `tests/guard.test.ts` covers the guard across four scenarios.

## Tools and AI used

| Tool / Model | How used |
|---|---|
| Kiro AI (Claude-based) | Primary coding tool for the full session. All code written by the assistant in this conversation, reviewed and committed by me. |
| all-MiniLM-L6-v2 via @huggingface/transformers | Embedding model for semantic similarity. Run once at seed time (`npm run embed`), output cached in `data/embeddings.json`. |
| Ollama (optional, not installed on this machine) | Optional LLM for extraction structuring and email wording. All features work without it; rules and templates are the default paths. |
| pdf-parse v2 | PDF text extraction in the CV upload path. |
| mammoth | DOCX text extraction. |
| nodemailer | SMTP email dispatch (test-only path). |
| better-sqlite3 | Local persistent storage for profile, matches, drafts, outreach, activity. |
| Vitest | Unit test runner. |
| Playwright | Screenshot capture for this document. |
| Node.js DNS resolver | MX record lookup in the email-finding tool (zero cost, standard library). |

No paid AI APIs were used. The Kiro AI coding tool is free for this session context.

## Tech stack and architecture

```
Browser (React, Tailwind CSS)
       │  fetch
       ▼
Next.js 15 App Router (TypeScript)
├── /background    — CV upload, extraction, chip editor
├── /people        — ranked table, filters
├── /profile/[id]  — per-founder view, match breakdown
├── /email/[id]    — draft editor, claim map, send panel
└── /outreach      — tracker table, activity log
       │
       ▼
API Routes (Node.js runtime, same process)
├── POST /api/extract          — pdf-parse / mammoth / rules / LLM
├── GET|POST /api/profile      — save/load confirmed profile
├── GET /api/match             — rank founders (scoring.ts + embeddings)
├── GET|PUT /api/email         — read/update draft
├── POST /api/email/generate   — generate draft (emailgen.ts)
├── POST /api/email/send-test  — nodemailer, TEST_RECIPIENT guard
├── GET|PUT /api/outreach      — tracker + activity log
└── GET /api/config            — masked config for UI
       │
       ▼
Persistence (same machine, same process)
├── data/proofr.db    — better-sqlite3 (profile, matches, drafts,
│                        outreach, activity)
├── data/startups.json — versioned seed data (read-only at runtime)
└── data/embeddings.json — pre-computed vectors (read-only at runtime)
```

**Why this stack:**

- **Next.js App Router** — single repo, server and client code, one `npm run dev`. API routes are thin wrappers over the service layer.
- **SQLite via better-sqlite3** — zero infra, synchronous API, easy to inspect, works on Render free tier (ephemeral, as noted in README).
- **Seed data as JSON** — versioned in git, never mutated by the app. Rebuilding the database is `npm run find:emails`.
- **Pre-computed embeddings** — avoids model download at runtime on the hosted instance; the 384-dimension float32 vectors are ~110 KB as JSON.
- **Template-first email generation** — the app works without any LLM. The template produces a 100–130 word email with full claim traceability. The LLM path is strictly additive.

**Hosting:** Render free tier (see README). No persistent storage on the free tier — user data (profile, drafts, outreach) resets on each deploy. Seed data and embeddings are in the repo and never reset.

## Costs

**Monthly run cost today (single user, Render free tier):**

| Item | Cost |
|---|---|
| Render free instance | $0 |
| SQLite storage | $0 (in-memory on free tier; local disk on paid) |
| Embeddings (pre-computed, no inference at runtime) | $0 |
| DNS MX checks | $0 (standard resolver) |
| SMTP (Brevo or Mailtrap free tier) | $0 |
| **Total** | **$0/month** |

**At 10,000 founders (data scale):**

The seed data expansion cost is entirely human time (see Email-finding section above). Storage for 10,000 records with embeddings: approximately 10,000 × 384 × 4 bytes ≈ 15 MB, well within any free-tier limit.

**At 1,000 users (product scale):**

SQLite is not suitable for multi-user concurrent writes at this scale. The first paid upgrade would be a managed PostgreSQL instance (Render PostgreSQL starts at ~$7/month). Embedding inference at runtime (if moving away from pre-computed) would need a small CPU instance or a free HuggingFace Inference API quota. SMTP at scale would need a deliverability-focused provider (Brevo free tier supports 300 emails/day; paid plans start at ~$25/month for 20k/month).

Rough estimate at 1,000 active users, 5 emails/user/month:

| Item | Cost |
|---|---|
| Render Standard instance (1 CPU, 2 GB) | ~$25/month |
| PostgreSQL | ~$7/month |
| SMTP (Brevo Starter) | ~$25/month |
| CDN/static | $0 (Vercel hobby) |
| **Total** | **~$57/month** |

All assumptions: Render December 2026 pricing, Brevo public pricing page, TODO: verify exact tiers before quoting in production context.

## Limitations and trade-offs

**What does not work in the current build:**

- Real founder email verification. Every address is `guessed_unverified`. Running with `SMTP_PROBE=true` helps marginally but many servers block port-25 probes or accept-all. True verification needs a live click-track or a paid service.
- Personal LinkedIn/Twitter URLs for founders. Guessing social handles is fabrication; all `founder_public_profile_url` fields point to the company site. Needs a manual enrichment pass.
- Embedding inference at runtime on the hosted instance. Pre-computed vectors are used; a new user's profile is compared using the cached vectors via cosine similarity.
- Ollama / local LLM. Not installed on this machine. The template path produces a correct, grounded 100–130 word email, but natural-language variation requires the LLM path.
- IMAP reply detection. Status must be updated manually in the outreach tracker.
- Multi-user accounts. The DB has no user concept; it is a single-user local tool.

**What was cut:**

- Deliverability warm-up logic (completely out of scope for an assignment that explicitly prohibits real outreach).
- Subject-line A/B testing.
- CRM sync (HubSpot, Notion, Airtable).
- Webhook-based reply/bounce detection.
- A job queue for background re-ranking.

**Trade-offs made:**

- SQLite over PostgreSQL: simpler setup, single-process, no connection pool needed, works locally with zero config. Breaks at multi-user scale.
- Template-first email generation: 100% reliable, 100% traceable, but less natural than a good LLM output.
- Pre-computed embeddings: zero runtime model cost, but profile-to-record similarity uses the cached record vector, so a record's embedding is never updated after seed time.

## Beyond the product

**Features I would build next:**

1. **Follow-up sequences.** Automated day-3 and day-7 follow-up templates, triggered by status = Sent and no reply detected. The outreach table already has `follow_up` and `last_action` fields.
2. **Reply detection.** IMAP polling (Nodemailer + imapflow) to detect incoming replies and auto-advance status to Replied.
3. **Deliverability and warm-up.** Dedicated sending domain, SPF/DKIM/DMARC setup, slow ramp-up (5 → 20 → 50 emails/day), bounce and complaint handling.
4. **CRM sync.** Webhooks to push status changes to Notion or Airtable; lightweight enough for a solo user.
5. **Subject-line testing.** Generate three subject-line variants per draft, track open rates (via tracking pixel or link), surface the winning variant.
6. **Verification pipeline.** Nightly MX re-check, optional SMTP probe on a separate server (port 25 often blocked on consumer ISPs), integrate with a free-quota Hunter.io or NeverBounce pass for high-priority targets.

**How I would scale it:**

- Replace SQLite with PostgreSQL behind a connection pool (pg + pgbouncer).
- Move ranking and embedding inference to a background job queue (BullMQ + Redis) so the HTTP response is instant.
- Build an embedding cache keyed on profile hash; re-rank only when the profile changes.
- Add a vector index (pgvector or Qdrant) for nearest-neighbour search when the founder pool grows past ~10,000.
- Rate-limit the email-finding script per domain (1 MX check per domain per hour) to avoid DNS abuse flags.

**Compliance (India context):**

- **Unsubscribe:** every email should include a one-click unsubscribe link, even for cold outreach. The EU's GDPR and India's DPDP Act both push in this direction.
- **Consent:** India's Digital Personal Data Protection Act 2023 (DPDP Act) defines "personal data" broadly. Founder names, company affiliations, and email addresses collected from public sources likely qualify. Processing them for direct marketing requires either a legitimate interest basis (narrow in DPDP) or explicit consent. Before any real outreach at scale, a legal review is needed.
- **Data minimisation:** the seed database should only hold fields that are actually used. Fields like `founder_public_profile_url` that point to public pages are low-risk; a scraped phone number or home address would not be.
- **Right to erasure:** the data model should support deleting a founder record and all associated drafts and outreach logs on request.

**How I would shape its direction as a founder or product owner:**

The product's real moat is not email generation — GPT-4 can do that. The moat is the **verified, structured, founder-level dataset** combined with **grounded, claim-traceable personalisation**. Mapped's insight is that the "why I am reaching out" line is what gets replies, and that line needs to be true. I would double down on:

1. Data quality over quantity. 500 deeply-verified founders with real, known email addresses beats 50,000 guessed ones.
2. Trust signals in the email itself. Show the recipient that the sender actually knows something about them (from public data), without creeping them out.
3. A feedback loop from replies. Replies are the ground truth; the product should use them to improve the matching and generation.
4. Compliance by default, not as an afterthought. India's startup community is small; burning bridges with a founder who reports spam is expensive. Make unsubscribe frictionless and honour it instantly.
