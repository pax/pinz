# Backlog

[Project audit, 10 December 2026](reports/2026-12-10-project-audit.md) prioritises feedback page context, site-scoped imports and tab switching. It also measures launcher size, search and email costs, and proposes pilot checks for Civtech and INS.

## v1 — embed (handoff: `docs/implementation-handoff.md`, spec: `docs/spec.md`)

- [x] B1 — PHP receiver and owner inbox (`docs/briefs/B1-receiver.md`). Report: `docs/reports/B1-report.md`. DreamHost items are unverified.
- [x] B2 — Widget core: build, identity, feedback form, notes, picker (`docs/briefs/B2-widget-core.md`). Report: `docs/reports/B2-report.md`. Not run on WebKit or Firefox (browsers not installed): B4.
- [x] B3 — Penciled integration, My annotations, exports (`docs/briefs/B3-annotate-and-list.md`). Report: `docs/reports/B3-report.md`. Open items for B4 are in the report.
- [x] B4 — Demo, acceptance tests, delivery docs (`docs/briefs/B4-acceptance-and-delivery.md`). Report: `docs/reports/B4-report.md`. 63 e2e tests pass on Chromium 159, WebKit 27.2, Firefox 159 (`docs/verification.md`).
- [x] B5 — v1 without the receiver; email handoff for the list (`docs/briefs/B5-js-only-and-email.md`). Report: `docs/reports/B5-report.md`.
- [x] B6 — Icon launcher with badge, highlights on demand, element markers (`docs/briefs/B6-launcher-and-markers.md`). Report: `docs/reports/B6-report.md`. 72 e2e tests pass on Chromium, WebKit and Firefox.
- [x] Licence, versions and CDN delivery (`docs/briefs/2026-12-09-zeus-release-license-cdn.md`): Apache-2.0, banner, `Pinz.version`, credit link, `npm run release`, `CHANGELOG.md`, CDN e2e test, README. The real release (`v0.1.0`) is not made yet.
- [x] Push of `main` and tag `v0.1.0` (owner, 2026-12-08). jsDelivr check done: see the activity log.
- [x] Flaky e2e: "marker pin follows the table shuffle" (`tests/e2e/check6-launcher.spec.js`). Cause: the pin has no box for a moment after a shuffle, and the test read `null.x`. The test now polls again. Fixed 2026-12-23.
- [ ] First instance on civtech.gov2.ro: recipe `docs/recipes/civtech.gov2.ro.md`; the civtech session does the install (entry in its `docs/BACKLOG.md`, 2026-12-07). Civtech wants only page notes, element notes and highlights, so `data-features` (below) would let it hide the Feedback and All notes tabs.
- [ ] Pilot integration on ins.gov2.ro: replace `dev-notes.js` loading in `site-chrome.js` with the Pinz script tag (after v1 passes the checks).
- [ ] JSON restore has no tombstones: a record deleted after the backup returns on restore (merge by id).
- [x] B8 — Soft-launch guide, live demo and media (`site/BRIEF.md`, report `site/REPORT.md`). Live at https://pax.github.io/pinz/ on branch `gh-pages` (subtree split of `site/`). To redeploy: commit site/, then `git subtree split --prefix site -b gh-pages` and `git push origin gh-pages` (force-push when the split rewrites the branch).
- [x] B9 — Send feedback to a Google Form, `data-gform` (`docs/briefs/B9-google-form-send.md`). No API key; the send is not confirmed (no-cors). Built with mocked tests (`docs/reports/B9-report.md`); the spike and the real-form check wait for the test form (next line).
- [ ] Waits for owner: test Google Form for B9. Three long-answer questions (Message, Page, Details), no sign-in required, no email collection. Paste its pre-filled link with the answers `MESSAGE`, `PAGE`, `DETAILS`.
- [ ] After the next release: move site/demo/ and the guide tag to the new @vX.Y.Z, update the UI labels in site/index.html (tab order, "Send / Save"), fix the label selectors in site/tools/capture.mjs and record.mjs ("Export and import", tab names), retake the media, redeploy gh-pages. The media and the demo launcher also show the old map-pin icon until then (new icon in `src/dom.js`, 2026-12-09). The footer link to `docs/quick-guide.md` reaches the sites only with that release. The capture scripts serve the CDN URL from the local dist/, so they show the new UI only after the release rewrites dist/. Owner: pinz-docs-demo.

## Later

- [x] Pinz `LICENSE` and `NOTICE` in `dist/licenses/` (Zeus report 2026-12-08: the DocHub copy of v0.1.0 lacked them). Done in `scripts/build.mjs`; ships with the next release.

- [ ] B6 follow-ups: several notes on one element show one pin (it opens the first note). A pin for an element inside a scroll container stays visible when the element scrolls out of its container. Markers and pins are not tested with `data-markers="false"` in e2e.

- [x] B11 S1 to S3 — Members hub: server, widget and docs, local only (`docs/briefs/B11-members-hub.md`, report `docs/reports/B11-report.md`). Reviewed by Opus, 2026-12-23. Not released and not installed.
- [x] B11 S0 — host and cookie test on `pinz.dordeduca.ro`, passed 2026-12-23 (PHP 8.4.29, SQLite 3.45.1, three browsers). The probe is removed.
- [x] B11 S4 — hub installed on `pinz.dordeduca.ro`, Pinz 1.1.0 released, 2026-12-23.
- [x] Password of the hub owner pages is set, 2026-12-23.
- [ ] B11: `data-members` on `evenimente` and `agenda` (work and deploy in the fomo-gobbler repo). Then check the live board with a real member link.
- [x] Daily backup of the hub database on the host, 14 copies in `~/pinz-private/backup` (`receiver/backup.sh`, cron), 2026-12-23. The copies are on the same host only.
- [x] The live guide (branch `gh-pages`) has the `data-members` lines, 2026-12-23.
- [ ] B11 follow-up: **Send my notes** also sends private notes that the member marked as done; the board shows them as open. Decide after the first use.
- [ ] Feedback form draws over another tab when the visitor changes the tab during a send (`src/ui/feedback.js`, `render`). Older than B11, found by the B11 build.
- [ ] **Send** on a private page note leaves **General feedback** selected for a visitor: `openFeedback` ignores the `scope` that `src/ui/notes.js` passes. Older than B11.
- [x] Hub records for host sites, 1.2.0 (brief: `fomo-gobbler/docs/briefs/2026-12-23-one-feedback-system.md`, part A): `app` and `data`, `Pinz.member`, roles, signed proof, export, status, token import. Branch `hub-records`, 2026-12-23. Not merged, not released, not installed.
- [x] `hub-records` merged, 1.2.0 released, hub upgraded with keys for `evenimente` and `agenda`, 2026-12-24.
- [x] fomo tokens imported to the hub: 8 members, 1 of them editor on both projects (names approved by the owner), 2026-12-24. The deploy of the portal is in the fomo-pinz session.
- [x] B12, votes and comments of editors, hub and widget (`docs/briefs/B12-votes-and-comments.md`): reviewed and merged, 2026-12-24.
- [x] Release Pinz 1.3.0 and upgrade the hub, 2026-12-24.
- [ ] The page for editors (votes and comments), in the fomo-gobbler repo, after its wave 2 (contract in B12). The portal must load `@v1.3.0`.
- [ ] Needs of the fomo portal after 1.3.0 (its UX07, 2026-12-24; nothing blocks fomo). In this order: (1) `GET /api/notes`: a cursor and `more`, filters `mine` and `id`; (2) an update by the author that changes only `note` and `data`, so that the record keeps its page; (3) a project `state` with a public label beside `status`, shown on the **Shared** tab; (4) a link to one record on the **Shared** tab (low). `reason` is public: say so in the spec.
- [ ] Role `owner` for fomo B8 (the owner decides on the portal page). B12 stores the role at the time of the send, which B8 needs.
- [ ] After some weeks without faults: delete `lib-1.1.0`, `config-1.1.0.php` and `before-1.2.0.sqlite` in `~/pinz-private` on the host.
- [ ] Hub: an edit by the author keeps the status `accepted` or `rejected` (as `resolved` in 1.1.0). Decide after the first use if an edit must open the note again.
- [ ] Later for B11: notes that show only after a confirmation (owner, 2026-12-23), painted highlights of other members, replies or reactions.
- [ ] Receiver and inbox (parked 2026-12-06 by owner decision; code in `receiver/`, e2e tests in `tests/e2e/parked/`). To resume: restore a PHP server script for `npm start` (removed `scripts/start.sh`), set `data-endpoint` on the demo pages, re-run the parked tests, check DreamHost (PHP 8.1+, `pdo_sqlite`, inbox password).
- [ ] Check the Penciled toolbar and text selection on a real touch device and in real Safari (the e2e touch test covers only the Pinz form and picker).
- [ ] A highlight can be missing from **My annotations** when the visitor leaves the page within milliseconds of painting it (one e2e run). Likely cause (Opus review, not confirmed): the Penciled record and the Pinz `text` item are written in separate IndexedDB transactions (`src/annotate/index.js` `onCreate` → find, then put). The highlight record survives and the item is recreated by `onLoad` on the next visit to that page. Fix: write both records in one transaction inside the storage adapter `create`.
- [ ] Check the dark theme of **My annotations**, Penciled shortcuts with the Pinz panel open, and a list of thousands of items.
- [ ] Modular features: one `data-features` list (example `feedback,notes,picker,highlights,list,email,csv,json,w3c,legacy-import,markers`) that turns each feature on or off, with a lazy chunk per heavy feature. Today only `data-annotate`, `data-markers` (B6), `data-email`, `data-endpoint` and `data-read-only` exist. Owner request 2026-12-06.
- [ ] Presentation site for Pinz, with a customiser wizard (owner idea, 2026-12-07). The wizard sets the options, previews Pinz live on a sample page, and gives the `<script>` tag to copy. Theming: the site gives an external stylesheet (for example `data-css="/pinz-theme.css"`, loaded into the Pinz shadow root), or the visitor pastes CSS in the customiser and sees a live preview. Prerequisite: documented CSS custom properties (colors, radius, font, launcher position) so a theme does not depend on internal class names. Related: modular features (`data-features`).
- [ ] Hungarian locale `hu` (Zeus report 2026-12-08; owner decision 2026-12-08: after the soft launch). ins.gov2.ro has Hungarian pages, and Pinz falls back to English there. Add the strings to `src/i18n.js`; the session `tempo-ins-dump-9b` has the Hungarian UI wording of ins.gov2.ro. Also the extension and the docs list `data-lang`.
- [ ] Apps Script web app as a feedback endpoint (after B9): it confirms the send and can email the owner. Needs a `text/plain` body, because Apps Script does not answer a CORS preflight.
- [ ] Row bookmarks (handoff: TBD) — record ID or unique link first; five-character pair of the first two cells as an experiment with collision tests.
- [x] B7 — Browser extension scaffold, Chromium MV3 (`docs/briefs/B7-extension-scaffold.md`, report `docs/reports/B7-report.md`). Notes live in the extension storage, not in the page origin.
- [ ] B7 follow-ups: test the toolbar click, the permission prompt and the content-script registration by hand in Chrome (no automation: the prompt needs a person). Embed `pinz.js` grew to 12,075 B gzip (was 11,871 B): check the 12 kB budget. Turn-off reloads the tab. No toolbar state (badge) shows if a site is on. Firefox and Safari ports.
- [ ] Bookmarklet. Lower value than the extension (Opus, 2026-12-08): notes go to the page origin, the visitor must click it after each page load, and page CSP blocks it on many sites.
- [ ] Nice to have: shared store for a family of sites, for example all `*.gov2.ro` subprojects (owner, 2026-12-08). Opt-in `data-hub="https://pinz.gov2.ro/hub.html"`: a hidden iframe keeps the notes in the IndexedDB of the hub origin; Pinz talks to it with `postMessage`. Works because browsers partition iframe storage by top-level site, and all `*.gov2.ro` pages are the same site. Each site keeps its own `data-site`. Costs: one static file to host, `frame-src` in strict CSPs, a one-time move of the local notes. Unverified: Safari ITP behavior; test Chromium, WebKit and Firefox first (`a.localhost` / `b.localhost`). Same store seam as B7 (message store).
- [ ] Live sharing links for one note (compressed in the URL).
- [ ] Editing publisher content.

## Verified limits
- [-] Pick on `pointerdown`/touch events with `preventDefault` on touch: dropped. It cancels the synthetic `click`, so the picker would not see a tap. The picker stops touch events with `stopImmediatePropagation` only and picks on `click`.

- [-] Native `confirm()` for deletion: replaced by an inline two-step button (**Delete**, then **Confirm delete** or **Cancel**) in the notes tab and in My annotations. Native dialogs block browser automation.
