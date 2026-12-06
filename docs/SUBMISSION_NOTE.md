# Submission note

## How many startups

**73 real Indian startups** are in `data/startups.json`.

16 candidates were rejected during curation because the founding team identity could not be confirmed with confidence under the available time budget. The full rejection list is in `data/RUBRIC.md`.

## How they were sourced

All records were hand-curated from public sources only:

- Company websites (homepage, about page).
- Press coverage: TechCrunch India, Inc42, Entrackr, Moneycontrol, YourStory.
- IPO/DRHP filings for public companies.
- Widely-reported funding round announcements.

No LinkedIn scraping was performed. No automated fetching of personal data was done. `source_url` and `retrieved_on` (2026-12-06) are stored for every record.

## How emails were found and checked

The script `scripts/find-emails.ts` was run on 2026-12-06. For each founder:

1. Five candidate addresses are generated from name + domain (first@, first.last@, firstl@, flast@, first_last@).
2. Each candidate is checked for valid syntax, disposable domain, role-address prefix, and DNS MX record.
3. The best candidate (non-invalid, non-role, non-disposable, with MX) is chosen and stored.
4. SMTP RCPT probing was **not** run (off by default; it is a weak signal and intrusive).

**Key rule enforced in code:** a pattern match alone never counts as verified. The best status achievable from MX-check-only is `guessed_unverified`.

## Verified_mx vs guessed_unverified

| Status | Count |
|---|---|
| **verified_mx** | **0** |
| likely_catch_all | 0 |
| **guessed_unverified** | **72** |
| invalid | 1 (DeHaat — no MX record on dehaat.in) |

No addresses are verified. This is an honest result. True `verified_mx` requires a per-mailbox SMTP RCPT probe or a manual reply-confirmation step, neither of which was performed for this submission. All 72 `guessed_unverified` addresses have a valid MX record on their domain and pass syntax, disposable, and role-address checks. They are plausible but not confirmed.

## What to do before real outreach

Before emailing any founder:

1. Run `npm run find:emails` with `SMTP_PROBE=true` for high-priority targets (treat results as a weak signal only).
2. Manually verify or confirm an email address through a mutual connection or the founder's public contact.
3. Update `email_status` to `verified_mx` only after a reply confirms delivery.
4. Check India's DPDP Act 2023 compliance requirements for your use case.
