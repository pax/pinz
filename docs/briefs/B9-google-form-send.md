# B9 — Send feedback to a Google Form

Owner request, 2026-12-08: a feedback channel with less setup than a server and no API keys. Opus brief for a Sonnet build.
Read first: `docs/spec.md` (D1, section 7 and the endpoint contract), `src/ui/feedback.js`, `src/mail.js`, `src/config.js`, `src/i18n.js`, `README.md` (Config reference, Privacy model), `tests/e2e/helpers.js`.

## Background (Opus)

A Google Form accepts a plain `POST` to `https://docs.google.com/forms/d/e/<FORM_ID>/formResponse` with the fields `entry.<number>=<value>`. It needs no API key and no OAuth. The answers go to the form's response sheet. The page cannot read the answer: the browser must send it with `mode: 'no-cors'`, so the response is opaque. Google does not document this URL for this use; it has worked for many years. Unverified in 2026: the spike checks it.

## Decisions (Opus)

1. **Config: one attribute, `data-gform`**, with the form's pre-filled link. The site owner makes the link in Google Forms (**Get pre-filled link**) and types these placeholders as the answers:
   - `MESSAGE` (required): the visitor's message.
   - `PAGE` (optional): the page link and title.
   - `DETAILS` (optional): all the other fields as plain text.
   Pinz reads the form ID and the `entry.<n>` of each placeholder from the link. An entry with another value (for example a hidden "Source" question pre-filled with `pinz-demo`) is sent as is, as a constant. Accept only full `docs.google.com/forms/d/e/<ID>/viewform?...` links; reject `forms.gle` short links (they need a redirect) with a `console.warn` that tells the owner what to paste. An invalid link → `console.warn` and Pinz falls back to email.
2. **Channel order:** `data-endpoint` if set, else `data-gform` if valid, else the email handoff (today's behavior). `PinzConfig.gform` works too.
3. **Field content:**
   - `MESSAGE` = the message.
   - `PAGE` = `title — cleanUrl` when the visitor keeps the page link, else empty. Site-scope feedback: empty.
   - `DETAILS` = `key: value` lines, readable in a sheet cell: site, scope, quote, element (label and selector), the site `data-version`, the reply email, `pinz` (the Pinz version), `submission` (the submission id). Omit empty lines. If the link has no `PAGE` placeholder, put the page line in `DETAILS`. If it has no `DETAILS` placeholder, send only what has a place.
4. **Send:** `fetch(formResponseUrl, { method: 'POST', mode: 'no-cors', body: new URLSearchParams(...) })`.
   - The promise resolves → show the receipt "Thank you. Your message was sent." (en/ro). Pinz cannot confirm that Google saved it; say that in the README, not in the visitor UI.
   - The promise rejects (network, blocked by CSP) → show an error and an **Open email** button that opens the same text in the email app (today's mailto path).
   - The honeypot field is filled → show the receipt and send nothing.
   - Keep the per-note `sent` record (like the endpoint path), with `receiptId: null`.
   - The send button is disabled while it sends, so one click sends once.
5. **Visitor UI in gform mode:** the button says **Send** (not **Open email**). Show the optional reply-email field (it goes into `DETAILS`). Replace the mailto hint with one line: "Pinz sends this to a Google Form of the site owner." (en and ro; Romanian in the same plain style as the other strings). The summary of what goes with the message ("will send: page, quote, element") stays as it is.
6. **Privacy:** the README "Privacy model" changes from "Pinz sends no data" to: Pinz sends data only when the visitor presses **Send** or **Email**, and only to the channel the site set (email app, Google Form or endpoint). The form shows what goes with the message.
7. **Spec:** add a row `D14` to the decision table of `docs/spec.md` with decisions 1–4 in one short paragraph, and the alternatives: Apps Script web app (confirms the send, but needs a deploy and a text/plain body to avoid a CORS preflight; later), form services such as Formspree (sign-up, third party). Update the `data-endpoint` line only if it now reads wrong. No other spec change.
8. **Out of scope:** the **Email** export in All notes stays mailto. The extension does not get `gform`. Apps Script. Hungarian. Do not touch `site/` (the pinz-docs-demo session owns it; Opus tells it about the new option).

## Tasks

1. **Spike (15 minutes at most).** With the owner's test form link (`docs/backlog.md`, line "Waits for owner: test Google Form"), run one `curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' -d 'entry.N=test' .../formResponse` per placeholder set. Expected: 200 when the form accepts it; a 302 to `accounts.google.com` when the form requires sign-in; 400 for a wrong entry. Record the result in the activity log. **If no link exists yet, skip the spike, build everything with mocked tests, and say so in the report.** Do not create a form yourself.
2. `src/gform.js`: `parseGformLink(href)` → `{ action, fields: { MESSAGE, PAGE?, DETAILS? }, constants: [[name, value], ...] } | null`, and `gformBody(parsed, payload, pinzVersion)` → `URLSearchParams`. Pure functions; unit tests for valid links, a missing `MESSAGE`, `forms.gle`, extra constant entries, a link without `PAGE` or `DETAILS`, and long or non-ASCII text (Romanian diacritics).
3. Wire it into `src/config.js` and `src/ui/feedback.js` (decisions 2, 4, 5). Strings in `src/i18n.js` (en, ro).
4. e2e (all three browsers): set `PinzConfig.gform` with `page.addInitScript` on an existing demo page. Mock `https://docs.google.com/forms/**` with `page.route`: check the posted fields (MESSAGE, PAGE, DETAILS, a constant) for site and page scope; check the receipt; with `route.abort()`, check the error and the **Open email** button. No real request to Google in the e2e tests. No new demo page.
5. README: the `data-gform` row in the config table, a short section "Send feedback to a Google Form" (the 3 questions, the pre-filled link with the placeholders, the form settings: **no sign-in required**, **do not collect email addresses**, the CSP `connect-src https://docs.google.com`, no spam protection, no confirmation, data goes to Google), and the privacy change (decision 6).
6. `CHANGELOG.md`: a line under `## Unreleased`. Do not run `npm run release`; do not write `dist/`.
7. All tests pass: `npm test`, `npm run test:e2e`. Report the embed size change (`build/pinz.js` gzip, before and after).

## Report
Write `docs/reports/B9-report.md`: what works, the spike result (or that it was skipped), measured numbers, assumptions, open items. Commit in logical commits on `main`; commit only your own paths (`git commit -- <paths>`), because other sessions commit in this repository. Do not push. Add the activity-log entry and set the B9 backlog line.
