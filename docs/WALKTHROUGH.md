# Walkthrough (prep document — not for submission)

## Key files

| File | What it does |
|---|---|
| `config/scoring.ts` | All ranking weights. Change these to re-weight features without touching the scoring logic. |
| `src/lib/scoring.ts` | The six scoring features, the ranker, and the "why relevant" builder. |
| `src/lib/extraction.ts` | Rule-based CV extraction (keyword lists, regex). The LLM path is `structureWithLLM` — only called if Ollama is running, falls back to rules. |
| `src/lib/emailgen.ts` | Template email generation, LLM path, fact-checker (`verifyDraft`), claim map. |
| `src/lib/mailer.ts` | `assertRecipient` — the hard guard that refuses any address other than TEST_RECIPIENT. |
| `src/lib/emailvalidate.ts` | Email-finding: pattern generation, syntax/disposable/role/MX checks, optional SMTP probe. |
| `src/lib/service.ts` | Server-side service layer: profile, match, draft, outreach CRUD over SQLite. |
| `src/lib/db.ts` | SQLite setup, migration, and seed data loading. |
| `src/lib/embed.ts` | all-MiniLM-L6-v2 embedding wrapper (lazy-loads, falls back gracefully). |
| `data/startups.json` | 73 curated startup records. Source of truth for the seed pool. |
| `data/embeddings.json` | Pre-computed 384-dim vectors for each record. Committed to repo. |
| `data/RUBRIC.md` | Selection criteria, field sourcing, and rejection log. |
| `scripts/find-emails.ts` | Runs the email-finding pipeline and writes results back to startups.json. |
| `scripts/embed.ts` | Computes embeddings and writes data/embeddings.json. |
| `tests/scoring.test.ts` | Tests: ordering, weight application, breakdown sum, evidence honesty. |
| `tests/guard.test.ts` | Tests: TEST_RECIPIENT guard across four scenarios. |
| `tests/emailcheck.test.ts` | Tests: draft fact-checker accepts clean drafts, rejects fabrications. |
| `tests/validator.test.ts` | Tests: syntax, disposable, role, MX-less domains, pattern generation. |

## Main decisions and the reasoning behind them

**SQLite over a cloud DB.** The app is a single-user local tool. SQLite has zero setup, is fully synchronous with better-sqlite3, and the data schema is simple. The tradeoff is that Render's free tier has no persistent disk — user data resets on redeploy. This is stated clearly in the README.

**Pre-computed embeddings.** Running all-MiniLM-L6-v2 at request time on a free Render instance would be slow and may OOM. Computing once at seed time and committing the JSON is the simplest path that works everywhere. The vectors are ~110 KB for 73 records.

**Template-first, LLM-optional.** The template produces a correct, grounded 100–130 word email with a full claim map. The LLM path (Ollama) adds natural variation but is never required. This means the product works for anyone without Ollama installed, and the fact-checker still runs on LLM output.

**No LinkedIn scraping.** LinkedIn's robots.txt and ToS prohibit automated scraping. Personal profile URLs are not guessed (guessing a URL is fabrication). All profile URLs point to the company website.

**Claim-to-field mapping.** Every line of the email is traced to a field in either the record or the user profile. This is the product's main honesty mechanism. The verifier re-runs on every edit.

**Outreach "Send to founder" disabled.** The spec requires this. The button is visibly present but disabled with an explanatory note, so a reviewer can see it was deliberately scoped out.

## Questions a reviewer is likely to ask

**Q: Why are all email statuses guessed_unverified?**
A: Because a pattern match alone is never verified (this is a hard rule in the code, not an oversight). `verified_mx` requires either a successful SMTP RCPT probe or a reply confirming delivery. SMTP probing was not run because it is a weak signal (many servers accept-all or block port 25) and because probing real email servers without consent is intrusive. This is documented in `data/RUBRIC.md` and `docs/SUBMISSION_NOTE.md`. The correct honest answer is "these are plausible addresses, not confirmed ones."

**Q: Why does the ranking score top out around 30/100?**
A: The scores are weighted sums of features that are each in [0,1]. A score of 0.30 means the person matched on 2–3 features out of 6. A perfect score of 1.0 would require maximum overlap on every feature simultaneously (same school, same sector, same skills, perfectly matching stage preference, high embedding similarity). Real profiles will score 0.20–0.50 for well-matched founders, which is correct — it reflects partial overlap, not a fabricated 95% match.

**Q: How do you prevent the email from containing invented facts?**
A: `verifyDraft` in `src/lib/emailgen.ts` builds a corpus from every field of the record and the user profile, then checks every capitalised word and every number in the draft against that corpus. If anything doesn't appear in the corpus, `verified` returns false. The UI shows a warning, the LLM path falls back to the template, and the edit path marks affected claims as "EDITED — claim no longer fully verified." The test in `tests/emailcheck.test.ts` covers four cases: clean draft (passes), fabricated funding (fails), invented shared history (fails), ungrounded flattery (fails).

**Q: Why is the "Send to founder" button there at all if it's disabled?**
A: The spec says "shown disabled, with a note that outreach is out of scope." A completely absent button would look like you forgot to implement it. A disabled button with a note shows the architecture is correct and the decision is deliberate.

**Q: What would you do differently with more time?**
A: (1) Enrich founder profile URLs with manually-verified personal pages. (2) Run SMTP probes overnight on a small server and update statuses. (3) Build reply detection via IMAP. (4) Replace the template with a fine-tuned prompt that passes the fact-checker more reliably. (5) Add a proper job queue so re-ranking after a profile update happens in the background.

**Q: How does the embedding fallback work?**
A: If `data/embeddings.json` is not present (e.g., after a fresh clone before running `npm run embed`), the cosine similarity feature falls back to a lexical cosine — it tokenises both the profile summary and the record blob, removes stopwords, applies light stemming, and computes the Jaccard-like overlap. This is weaker than a neural embedding but non-zero and always produces a valid score. The other five features are purely lexical and never depend on the model.

**Q: Is the app DPDP Act 2023 compliant?**
A: For this assignment context (personal tool, test-only send path, no live outreach), there is no meaningful compliance issue. At product scale, the main questions are: (1) lawful basis for processing founder personal data (legitimate interest or consent); (2) data minimisation; (3) right to erasure. The methodology doc discusses this. Full compliance would need a legal review.
