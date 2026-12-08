# B9 report — send feedback to a Google Form

Date: 2026-12-08. Commits on `main`, not pushed.

## What works
- `data-gform` (or `PinzConfig.gform`) takes the pre-filled link. `src/gform.js` has two pure functions: `parseGformLink` and `gformBody`.
- Channel order: `data-endpoint`, then `data-gform`, then email. A bad link or a `forms.gle` link gives a `console.warn` and the email handoff.
- **Send** posts with `fetch(..., { method: 'POST', mode: 'no-cors' })`. A resolved promise shows "Thank you. Your message was sent." A rejected one shows an error, keeps the text and shows **Open email** (same text as the mailto path). A filled honeypot shows the receipt and sends nothing. The button is disabled while it sends. The per-note `sent` record is kept, with `receiptId: null`.
- In gform mode the form shows the reply-email field and the line "Pinz sends this to a Google Form of the site owner." (en, ro).
- README (config row, section "Send feedback to a Google Form", privacy text), spec row D14, `CHANGELOG.md` line.

## Spike
Skipped. The owner has not given the test form link. No form was made and no request went to Google. The real-form check is still open (backlog line "Waits for owner").

## Measured
- Unit: 39 pass (33 old + 6 new in `tests/unit/gform.test.js`).
- e2e: 94 pass, 2 skipped (79 + 15 new: 5 tests on each of Chromium, WebKit, Firefox in `tests/e2e/b9-gform.spec.js`). The flaky marker test passed.
- Embed `build/pinz.js` gzip: 12,077 B before, 13,075 B after (+998 B). Raw: 31,853 B before.

## Assumptions
- Google Forms still accepts a no-cors `POST` to `formResponse` (unverified in 2026).
- `submission` in DETAILS is a new UUID for each send. A retry with the same text keeps the id.
- Placeholders are matched by exact value. A repeated placeholder uses the first entry.
- Spec: besides the D14 row, I changed the `data-endpoint` line and the reply-email line (section 4a), because both read wrong now. No other spec change.
- Reply email: in gform mode the form also shows the field, as decision 5 says; the field is sent only in `DETAILS`.

## Open items
- Spike and real-form check with the owner's test form (expected: 200 for an open form; 302 to `accounts.google.com` when sign-in is required; 400 for a wrong entry).
- Tell the pinz-docs-demo session about `data-gform` (Opus does this; `site/` not touched).
- The extension and the All notes **Email** export are unchanged, as the brief says.
