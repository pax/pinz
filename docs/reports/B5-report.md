# B5 report — v1 without the receiver; email handoff

## Changes
- Receiver parked: `receiver/` unchanged. `data-endpoint` removed from the six demo pages. `scripts/start.sh` and `tests/e2e/serve.sh` removed. `npm start` = build, then `scripts/serve.mjs` (Node static server, port 8787, `/pinz/*` from `dist/`). Playwright `webServer` uses it with `PORT=8741`.
- Receiver e2e tests (old check 1: inbox, retry idempotency, auth, draft, 422) are in `tests/e2e/parked/`, excluded from the default run. Check 2 "feedback from a selection" now asserts the `mailto:` body: quote and message present, private note absent. The generated-id test and the touch test assert the `mailto:` body too.
- `src/mail.js` (new): subject, body block, `mailto:` URL, 1,800-character cut, `openMail`. Used by the list and the feedback tab.
- **My annotations**: new **Email** action (current scope and search; recipient `data-email` or none; over 1,800 characters it downloads the CSV first, then mails whole items plus the "The full list is in {file}. Please attach it." line). Menu order: Download CSV, Email, JSON backup (to restore later), Restore, Markdown, W3C export, W3C import, legacy import. Strings in en and ro.
- **Send feedback** tab: always shown; same subject and body builder; recipient `data-email` or none. Button reads "Open email" without an endpoint.
- Docs: `README.md`, `docs/spec.md` (D1 parked, layout, config, section 9), `docs/backlog.md` (parked receiver item added; DreamHost "Waits for owner" line removed), `docs/activity-log.md`, `docs/verification.md`.

## Test results
| Suite | Chromium | WebKit | Firefox |
| --- | --- | --- | --- |
| e2e (18 tests per browser) | 18 pass | 18 pass | 18 pass |
| `node --test` | 30/30 pass (7 new in `tests/unit/mail.test.js`) | | |

New e2e test: Email action (scope, search, recipient, menu order, long-list cut and CSV download). The e2e total fell from 63 to 54 because the four receiver tests are parked (and one test is new).

## Sizes (raw / gzip -9)
- `pinz.js` 27,479 / 10,535 B (was 26,824 / 10,279)
- `pinz-list.js` 12,599 / 5,292 B (was 11,368 / 4,793)
- shared chunk 8,986 / 3,880 B (was 8,921 / 3,847)

## Assumed
- Site label in the subject: `og:site_name`, else `location.host` (no title config key exists).
- "1 notes" for a single item (one fixed subject format).
- `Restore backup` placed right after JSON backup.
- The mail opens by clicking a temporary link, so tests can catch it.
- The `data-endpoint` code path stays in the widget, untested in v1.
- Not verified: real mail clients and their real URL length limits.
