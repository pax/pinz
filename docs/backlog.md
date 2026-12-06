# Backlog

## v1 — embed (handoff: `docs/implementation-handoff.md`, spec: `docs/spec.md`)

- [x] B1 — PHP receiver and owner inbox (`docs/briefs/B1-receiver.md`). Report: `docs/reports/B1-report.md`. DreamHost items are unverified.
- [x] B2 — Widget core: build, identity, feedback form, notes, picker (`docs/briefs/B2-widget-core.md`). Report: `docs/reports/B2-report.md`. Not run on WebKit or Firefox (browsers not installed): B4.
- [x] B3 — Penciled integration, My annotations, exports (`docs/briefs/B3-annotate-and-list.md`). Report: `docs/reports/B3-report.md`. Open items for B4 are in the report.
- [x] B4 — Demo, acceptance tests, delivery docs (`docs/briefs/B4-acceptance-and-delivery.md`). Report: `docs/reports/B4-report.md`. 63 e2e tests pass on Chromium 159, WebKit 27.2, Firefox 159 (`docs/verification.md`).
- [x] B5 — v1 without the receiver; email handoff for the list (`docs/briefs/B5-js-only-and-email.md`). Report: `docs/reports/B5-report.md`.
- [ ] Pilot integration on ins.gov2.ro: replace `dev-notes.js` loading in `site-chrome.js` with the Pinz script tag (after v1 passes the checks).
- [ ] JSON restore has no tombstones: a record deleted after the backup returns on restore (merge by id).

## Later

- [ ] Receiver and inbox (parked 2026-12-06 by owner decision; code in `receiver/`, e2e tests in `tests/e2e/parked/`). To resume: restore a PHP server script for `npm start` (removed `scripts/start.sh`), set `data-endpoint` on the demo pages, re-run the parked tests, check DreamHost (PHP 8.1+, `pdo_sqlite`, inbox password).
- [ ] Check the Penciled toolbar and text selection on a real touch device and in real Safari (the e2e touch test covers only the Pinz form and picker).
- [ ] A highlight can be missing from **My annotations** when the visitor leaves the page within milliseconds of painting it (one e2e run). Likely cause (Opus review, not confirmed): the Penciled record and the Pinz `text` item are written in separate IndexedDB transactions (`src/annotate/index.js` `onCreate` → find, then put). The highlight record survives and the item is recreated by `onLoad` on the next visit to that page. Fix: write both records in one transaction inside the storage adapter `create`.
- [ ] Check the dark theme of **My annotations**, Penciled shortcuts with the Pinz panel open, and a list of thousands of items.
- [ ] Row bookmarks (handoff: TBD) — record ID or unique link first; five-character pair of the first two cells as an experiment with collision tests.
- [ ] Pinz browser extension for arbitrary websites.
- [ ] Bookmarklet.
- [ ] Live sharing links for one note (compressed in the URL).
- [ ] Editing publisher content.

## Verified limits
- [-] Pick on `pointerdown`/touch events with `preventDefault` on touch: dropped. It cancels the synthetic `click`, so the picker would not see a tap. The picker stops touch events with `stopImmediatePropagation` only and picks on `click`.

- [-] Native `confirm()` for deletion: replaced by an inline two-step button (**Delete**, then **Confirm delete** or **Cancel**) in the notes tab and in My annotations. Native dialogs block browser automation.
