# B4 — Demo, acceptance tests and delivery

Read first: `docs/implementation-handoff.md` ("Acceptance checks and delivery"), `docs/spec.md`, `docs/reports/B1-report.md`, `B2-report.md`, `B3-report.md`.

## Goal
Automate the five acceptance checks of the handoff with Playwright against the real `npm start` server, finish the demo, and write the delivery docs.

## Tasks
1. Demo: at least three pages, two `?dataset=` variants, a dynamic table (shuffle, remove row, duplicate link), a link list, a form, and one page with `data-annotate="false"`. One command: `npm start`.
2. `tests/e2e/` with `playwright.config` that starts the server (`webServer`) with a temporary `PINZ_CONFIG` and a fresh SQLite file. One spec file per handoff check (1–5). Include: retry idempotency (abort the first response with `page.route`), failed submit keeps the draft, no request on private saves (`page.on('request')`), reorder/duplicate/remove anchors never resolve to the wrong item, picker with mouse, touch (`hasTouch` context) and keyboard, backup restore in a second browser context, legacy CSV re-import without duplicates, text highlighting disabled.
3. Run on Chromium, WebKit and Firefox. Installing Playwright WebKit and Firefox is allowed (a few hundred MB). Record exact browser versions.
4. Delivery docs: `README.md` (what Pinz is, quick start, embed snippet, receiver setup locally and on DreamHost, config reference, privacy model), `docs/verification.md` (each acceptance check: pass/fail per browser, the measured asset sizes, upstream limitations). Keep bookmarklets, live sharing links, publisher-content editing, the browser extension and row bookmarks in `docs/backlog.md`.

## Constraints
- Fix small defects that the tests find. For a defect that needs a design change, stop and report it.
- No git commits, no deploy, no upload.

## Done when
- `npx playwright test` output (pass/fail per browser) is in `docs/verification.md`.
- Backlog, activity log and `docs/reports/B4-report.md` written.
