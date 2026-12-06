# B4 report — demo, acceptance tests, delivery

## Result
63 of 63 e2e tests pass (21 per browser). Command: `npm run test:e2e`. Full detail: `docs/verification.md`.

| Browser | Version | Check 1 | Check 2 | Check 3 | Check 4 |
| --- | --- | --- | --- | --- | --- |
| Chromium (Playwright, headless) | 159.0.8154.6 | pass (4/4) | pass (2/2) | pass (11/11) | pass (4/4) |
| WebKit (Playwright, not Safari) | 27.2 | pass | pass | pass | pass |
| Firefox | 159.0 | pass | pass | pass | pass |

Other suites: `node --test` 23/23; `php receiver/tests/run.php` 38/38 (PHP 8.5.12). Machine: macOS 15.8.3, Node 22.13.1, Playwright 1.65.2.

## Sizes (gzip -9)
`pinz.js` 26,824 B raw / 10,279 B. `pinz-list.js` 11,368 / 4,793. `pinz-annotate.js` 2,533 / 1,361. Shared chunk 8,921 / 3,847. Penciled chunk 38,097 / 15,993. W3C stub 103 / 128. `penciled.css` 8,563 / 2,609. Page with highlights: about 34 kB gzip. Page without annotation: 10.3 kB.

## Built
- `tests/e2e/`: `playwright.config.js`, `serve.sh`, `helpers.js`, `check1-feedback.spec.js`, `check2-highlights.spec.js`, `check3-targets.spec.js`, `check4-pages.spec.js`.
- Demo: `links.html`, `plain.html`; `dataset.html` has **Remove first row** and **Duplicate first link**; all pages have the new nav links.
- `scripts/start.sh`: creates `receiver/config.php` for the demo when missing.
- `README.md`, `docs/verification.md`, `package.json` script `test:e2e`, backlog, activity log, `receiver/README.md` (DreamHost file list).

## Defects
- Widget: none found. All B2 resolver cases (1–6) are covered on real pages and match the spec, including the changed rule 3 (duplicate anchor before and after the original gives **ambiguous**).
- Fixed: `npm start` had no config (all submits gave 422); DreamHost file list in `receiver/README.md` was out of date.

## Open issues
- Real Safari, real touch devices, Penciled toolbar by touch, screen readers: not checked.
- One run suggested that a highlight can be lost when the page is left within milliseconds of painting. Cause not confirmed. In the backlog.
- Restore has no tombstones (already in the backlog).
- DreamHost items and PHP 8.1: unverified. Pilot deploy needs the owner's yes.
- Port 8799 on this Mac is held by an unrelated PHP server (not mine, left running). The tests use 8741.
- No git commit, no deploy, no upload was done.
