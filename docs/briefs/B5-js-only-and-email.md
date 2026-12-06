# B5 — v1 without the receiver; email handoff for the list

Owner decision, 2026-12-06: park the receiver. v1 is JavaScript only. Visitors share notes by CSV download first, by email with a pre-filled subject and body, or by JSON backup.

Read first: `docs/spec.md`, `docs/reports/B3-report.md`, `docs/reports/B4-report.md`. Do not read or change `receiver/` except as stated.

## Tasks
1. Park the receiver.
   - Keep `receiver/` unchanged in the repository.
   - Remove `data-endpoint` from all demo pages.
   - Replace the PHP server in `npm start` with `scripts/serve.mjs`. It is a Node static server with no dependency: it serves `demo/` and serves `/pinz/*` from `dist/`. Use port 8787.
   - Update the Playwright `webServer` to use it.
2. Move the receiver e2e tests to `tests/e2e/parked/` and exclude that folder from the default run. These are the inbox, retry idempotency and auth tests. Change any check that needs the inbox so that it asserts the `mailto:` handoff instead. Check 2 "send feedback from a selection" must assert that the `mailto:` body has the displayed quote and message, and not the private note.
3. Add an **Email** action for the list in **My annotations**. It uses the current scope and search, like the CSV export.
   - Subject: `[{site title or host}] Feedback ({n})` (i18n en and ro).
   - Body: plain text. One block per item: page title, clean URL, kind and status, quote or element label, and the note.
   - Encode the link with `encodeURIComponent`. Build the full `mailto:` URL. When it is over 1,800 characters, first download the CSV. Then open a `mailto:` with as many whole items as fit, plus the line "The full list is in {filename}. Please attach it."
   - Recipient: `data-email` when it is set; else no recipient (the visitor fills it in).
4. Order the export menu: **Download CSV**, **Email**, **JSON backup** (labelled as a backup for restore), then the other actions (Markdown copy, W3C, imports).
5. The **Send feedback** tab without an endpoint uses the same subject format and body builder. Show it when `data-email` is set. Also show it without `data-email`, with no recipient.
6. Docs:
   - `README.md` and `docs/spec.md`: v1 is JS only, and the receiver is parked (one paragraph; point to `receiver/README.md`). Update D1 to say "parked 2026-12-06 by owner decision".
   - Backlog: add the parked receiver as a later item; remove the "Waits for owner" DreamHost PHP line.
   - Activity log: add an entry for this work.
7. Tests: unit-test the body builder and the 1,800-character cut-off with `node --test`. Run the e2e suite on all three browsers. Run `node --test`.

## Constraints
- Minimal changes. No new dependencies.
- No git commits.
- Stop and ask if a step needs another design change.

## Done when
- Both suites pass, and the output is in `docs/verification.md`.
- `docs/reports/B5-report.md` is written. Keep it short: changes, test results, new sizes.
