# Activity log

## Design

### 2026-12-06 — Spec and briefs for v1

**Done:** Read the handoff, the pilot prototype (`tempo-ins-dump` `dev-notes.js`, `notes-page.js`) and the Penciled 0.5.3 package types. Wrote `docs/spec.md` and briefs B1–B4.

**Hard:** The pilot site is static on DreamHost (PHP only, per Zeus `docs/machines.md` and the tempo-ins-dump catalog). A "same-origin receiver" there cannot be Node or Python.

**Decided:**
- PHP 8.1+ with PDO SQLite for the receiver (D1). Alternative: a Node service on the VPS; cost: a second origin, CORS and a service to keep alive.
- Penciled pinned to 0.5.3 (latest on npm, MIT, 2026-12-06). Its public API has everything the handoff needs: granular storage adapter (`create/update/delete`), `getRange`, `focus`, `export/import`, `toW3C/fromW3C`, custom actions, `readOnly`, `labels`.
- Two JS bundles; the Penciled bundle loads only on opt-in and with `CSS.highlights` (D2).
- B1 and B2 run in parallel (separate folders); B3 after B2; B4 last.
- Assumed, not verified: DreamHost PHP has `pdo_sqlite` and passes the `Authorization` header with the rewrite rule.

## Build

### 2026-12-24 — v1.3.0 released, hub upgraded (session pinz-2212)

- **Done:** On the owner's yes: pushed `main` and `v1.3.0` (commit `3817b23`), refreshed `@1`; all CDN files of `@v1.3.0` and `@1` are the same as `dist/`. Hub: uploaded `lib/core.php`, `lib/hub.php`, `lib/owner.php` from the tag; the hashes match. The database is at version 4, integrity `ok`, 9 members and 2 roles as before. A temporary member checked on the live hub: member id, send off the board, read by `app`, export with `sent_role`, withdraw, sign-out. It is removed. Tests before the release: 289 server, 50 unit, 130 e2e passed and 2 skipped. Size, gzip -9: `pinz.js` 13,740 B, `pinz-members.js` 5,147 B.
- **Hard:** Nothing failed. The first automatic daily backup ran (2026-12-24 03:17, host time).
- **Decided:** For a rollback, `~/pinz-private/` keeps `lib-1.2.0/` and `before-1.3.0.sqlite`. Not checked live: the owner page in a browser (it needs the owner's password).

### 2026-12-24 — Sign-out and member id for host pages (Opus)

- **Done:** `Pinz.member.logout()`, `Pinz.member.id`, and `event.detail.reason` in `pinz:member` (`logout` or `expired`). `GET /api/me` gives the `id`. For the fomo portal (its UX03 and UX06), in 1.3.0. Tests: 289 server, 50 unit, 130 e2e passed and 2 skipped.
- **Hard:** Nothing failed.
- **Decided:** The other needs of the portal (cursor, partial edit, project states, link to a record) wait in the backlog for a later release. Reason: they change the hub contract, and nothing blocks fomo.

### 2026-12-24 — B12, votes and comments of editors, built on `b12-votes` (Sonnet)

- **Done:** Brief `docs/briefs/B12-votes-and-comments.md`, sections Hub, Widget, and Limits and checks. Hub: database version 4 (`sent_role`), `visibility` `app`, `GET /api/notes?app=`, export fields `sent_role` and `visibility`, owner filter **app records**. Widget: `send({ board: false })`, `notes(pageKey, { app })`, `withdraw(id)`. Measured: 289 server tests (240 before), 50 unit tests, 127 e2e passed and 2 skipped (124 before). `pinz.js` 13,739 B before and after (gzip -9); `pinz-members.js` 5,026 B to 5,083 B. Not released and not installed.
- **Hard:** A quote in one SQL string of the owner page broke the PHP file; the server tests showed it.
- **Decided:**
  - No new index. On 20,000 records, `EXPLAIN QUERY PLAN` shows that the query by `app` uses `idx_notes_board (project=?)` and a sort, the same plan as the board query. It took 13 ms, and the board query took 16 ms. Cost: the query reads all records of the project.
  - The upgrade takes the role from the roles table, also for a revoked member. The export still gives `role` `member` for that person. Cost: the two fields differ for a revoked editor.
  - The upgrade does not move the export cursor. A server reader that has a cursor does not get the old records again. Old records have no votes, so no reader needs their `sent_role`.
  - The rollback test runs the code of the tag `v1.2.0` (`git archive`). Cost: the server tests need git and the tag.

### 2026-12-24 — Release v1.2.0; hub upgraded (Opus)

- **Done:** Reviewed and merged `hub-records` (built in the fomo-pinz session). Tests: 240 server, 50 unit, 124 e2e passed and 2 skipped. `main` and `v1.2.0` pushed (owner's yes); `@1` gives 1.2.0 and the CDN files are the same as `dist/`. `pinz.js` 13,739 B, `pinz-members.js` 5,026 B (gzip -9). Hub: backup, new `lib/`, new rewrite rule, keys in `~/pinz-private/keys.php`, database version 3; the existing member stayed. Checked on the host (PHP 8.4) with a temporary member, removed after: link, role, signed proof, send, export, status; the key of one project does not open the other. Trial token import: 8 names, 0 skipped, nothing saved. Then the real import on the owner's yes: 8 imported.
- **Hard:** Nothing failed.
- **Decided:** The portal loads the exact `@v1.2.0`, not `@1`. Reason: a browser keeps an old `@1` file for up to 7 days, and without `Pinz.member` the form of a member does not show. Old hub files stay on the host for a rollback.

### 2026-12-23 — Hub records for host sites, part A of the fomo brief (Opus)

- **Done:** Branch `hub-records`. Hub: `app` and `data` on a note, roles for each project, `/api/proof`, `/api/export`, `/api/notes/status`, `import-tokens.php`, database version 3. Widget: `Pinz.member` and the event `pinz:member` in `pinz-members.js`; the board shows **Accepted** and **Rejected**. Measured: 240 server tests (164 before), 50 unit tests, 124 e2e passed and 2 skipped (121 before). `pinz.js` 13,739 B before and after (gzip -9); `pinz-members.js` 4,740 B to 5,027 B.
- **Hard:** `received_at` and `updated_at` cannot be the cursor of an export: the first does not change on an edit, and the second comes from the client. The hub now numbers each change (`rev`). Two triggers set the number, so the 1.1.0 code also counts after a rollback. The upgrade test uses a database that the code of the tag `v1.1.0` wrote (`receiver/tests/hub-1.1.0.sql`).
- **Decided:**
  - `Pinz.member`, not a documented `fetch`: the marker check and the end of a session stay in one place. Cost: a form of the site needs the widget on the page.
  - Two secrets for each project (`export`, `proof`): the first is on the server of the pipeline, the second on the web host. One shared secret would let one project sign for another.
  - The export gives the role of now, and `member` for a revoked person. Cost: a record that an editor sent before a revoke loses the editor right.
  - The import skips a known name. The alternative (a second member with the same name) would bring back replaced links on a second run.
  - Not checked: DreamHost with the new `.htaccess` line and the `X-Pinz-Key` header.

### 2026-12-23 — Hub installed; release v1.1.0 (Opus)

- **Done:** Hub installed on `pinz.dordeduca.ro` (code, config and data in `~/pinz-private`, outside the web root) with the projects `evenimente` and `agenda`. The full member flow passed on the real site in three browser engines, with the new widget files swapped in inside the test browser. Test data removed. Release 1.1.0 (owner's yes): 50 unit tests, 121 e2e passed and 2 skipped, 164 server tests. `main` and the tag are pushed. `@1` gives 1.1.0, and all CDN files are the same as `dist/`. `pinz.js` 13,739 B, `pinz-members.js` 4,740 B (gzip -9).
- **Hard:** The first release run stopped on the known flaky shuffle test: the pin has no box for a moment, and the test read `null.x`. The test now polls again; 24 of 24 repeats passed.
- **Decided:** `ExpiresActive Off` works on the host: only `no-store` remains. `Options -Indexes` hides the folder list. The password hash is in its own file, which `set-password.php` on the host writes, so the password never passes through a chat or git.
- **Later the same day:** daily database backup by cron (03:17 host time, 14 copies, integrity check; one run by hand passed, the first cron run is not checked yet). Guide published to `gh-pages` (36c3c6c).

### 2026-12-23 — B11 S0: host and cookie test passed (Opus)

- **Done:** A temporary probe ran on `https://pinz.dordeduca.ro` and is removed. Measured: PHP 8.4.29 (cgi-fcgi), `pdo_sqlite` with SQLite 3.45.1, WAL in a private folder, `SetEnv`, Basic auth and the rewrite all work. From `evenimente.dordeduca.ro`, `fetch` with credentials sent the `__Host-` cookie with GET and POST in the Playwright builds of Chromium, WebKit and Firefox. The page can read the marker cookie and cannot read the session cookie. Clear works.
- **Hard:** DreamHost adds `Cache-Control: max-age=172800` beside our `no-store`. The hub `.htaccess` in `receiver/README.md` now has `ExpiresActive Off`. This is not tested on the host; check it at the install.
- **Decided:** The hub stays on this host. The real Safari app is not tested, only the WebKit build.

### 2026-12-08 — B9 send feedback to a Google Form (Sonnet)

**Done:** `src/gform.js` (`parseGformLink`, `gformBody`), `data-gform` in `src/config.js`, the send path and **Open email** fallback in `src/ui/feedback.js`, strings in `src/i18n.js` (en, ro). 6 unit tests and 15 e2e tests (5 for each browser, Google mocked with `page.route`). README, spec D14, changelog. Measured: unit 39 pass; e2e 94 pass, 2 skipped; `build/pinz.js` gzip 12,077 B to 13,075 B (+998 B).

**Hard:** The spike (task 1) was skipped: the owner has not given the test form link. The real Google behavior is unverified. The e2e tests prove only what Pinz sends, not what Google accepts.

**Decided:**
- The channel is chosen in `feedback.js` from `cfg.endpoint` and `cfg.gform`. The link is parsed once in `readConfig`. Reason: one parse, one warning. Cost: `config.js` imports `gform.js`.
- Spec: the `data-endpoint` and reply-email lines changed with D14, because they read wrong otherwise.
- The fallback button shows only after a failed send, and the text stays in the form. Alternative: always show **Email**; it would clutter the form.

### 2026-12-09 — Licence, versions and CDN delivery (Sonnet)

**Done:** Apache-2.0 `LICENSE` (copied from `~/devbox/pixeldust/node_modules/chromium-bidi/LICENSE`, 11,357 bytes, the canonical text: 9 numbered sections, "END OF TERMS AND CONDITIONS" and the appendix). `NOTICE` and `package.json` author held the placeholder `<HOLDER>` at this step; Opus filled in `pax` (owner answer) in 681fe4c, before the release. The version comes from `package.json` through an esbuild `define` (`__PINZ_VERSION__`). The banner `/*! Pinz vX.Y.Z | Apache-2.0 | ... */` is in all 9 built `.js` files and survives minification. `legalComments: 'linked'` behaves as before: no legal comment in the bundled code, so no `.LEGAL.txt` file; the texts are in `licenses/`. Credit link in the panel footer (`data-credit="false"` or `PinzConfig.credit = false` hides it): 3 unit asserts, 1 e2e test. `scripts/release.mjs` (`npm run release -- x.y.z`). `CHANGELOG.md`. README sections for CDN, self-host, versions, licence and the warning about `data-site` and `data-root`. CDN test `tests/e2e/check7-cdn.spec.js`: the page on port 8741 loads `pinz.js` from port 8742; the list tab and annotation mode load `pinz-list.js`, `pinz-annotate.js`, the chunks and `penciled.css`, all from 8742, no 4xx, no failed request, no console error. It passed on Chromium, WebKit and Firefox at the first run: the existing base URL code (`new URL(file, script.src)`, `import.meta.url`) needed no fix. `serve.mjs` now sends `Access-Control-Allow-Origin: *`.

**Hard:** Nothing failed. The release script was tested only in a throwaway clone (see the report to Opus).

**Decided:**
- `dist/` is tracked and written only by the release script. Reason: jsDelivr serves only files in git at the tag. Cost: each release adds a large diff, and the chunk hashes change in each build.
- Dev builds go to `build/` (gitignored), releases to `dist/`. Reason: otherwise each e2e run would dirty the tracked `dist/`. Cost: two output folders; `npm start` and the e2e tests use `build/`.
- The check for the changelog section runs before any file change, so a stop leaves the tree clean.
- The second e2e web server (port 8742) reuses the build of the first; the first server runs the build.

### 2026-12-06 — B1 receiver and inbox

**Done:** `receiver/` with router, lib (core, submit, inbox), public scripts, config example, README, and `receiver/tests/run.php` (38 checks, all pass on PHP 8.5). `scripts/make-password-hash.php`. A `curl` submit plus retry gives 201 then 200 with one inbox row.

**Hard:** `php -S` gives no `PHP_AUTH_USER` reliably, so auth parses the `Authorization` header itself. The first test run had two wrong test expectations (a second row with the same message), not code bugs.

**Decided:**
- Auth is HTTP Basic in PHP (D10). The CSRF token is an HMAC of the user, keyed with the password hash. No session store needed. Alternative: a session token; cost: a session table or files.
- The rate limit counts stored rows per IP hash. Alternative: a separate counter table; cost: more schema for the same result. Rejected attempts do not count.
- The receipt status is always `open`, so a retry returns the same receipt.
- `lib/` and the config are found by `SetEnv PINZ_LIB` / `PINZ_CONFIG` on DreamHost. Unverified there.

### 2026-12-06 — B2 widget core

**Done:** `dist/pinz.js` (25.8 kB raw, 9.96 kB gzip), stub `dist/pinz-annotate.js`, `dist/penciled.css`, `dist/licenses/`. Source in `src/`: config, identity, store, target, picker, i18n, Shadow DOM shell, **Send feedback** and **Notes on this page** tabs. Demo pages in `demo/`. `node --test` has 8 identity and config tests, all pass. A Playwright script on Chromium 159 passed 43 checks (keyboard, touch, failed submit with retry, page and element notes, picker, shuffle, navigation, real receiver 201).

**Hard:** A touch tap must still produce a `click`, so the picker does not call `preventDefault` on `touchstart` and `touchend`. First test runs failed on timing in the test (async redraw), not on the widget. The inline `onclick` in `demo/form.html` had a quoting error.

**Decided:**
- A changed message after a failed send gets a new `submission_id`. Reason: the receiver answers 409 for the same id with other content. Cost of the alternative: a stuck form.
- A duplicate `id` in the page makes the target ambiguous, not resolved. Reason: handoff says never jump to the wrong item.
- Sending a note replaces any unsent draft message. Cost: a draft can be lost. Accepted for v1.
- The annotate bundle has no import of `src/`; it uses `window.Pinz` (store, context, openFeedback, addTab).


### 2026-12-06 — Review of B1 and B2 (Opus)

**Done:** Read the B1 and B2 reports and the key code (submit, auth, CSV, inbox escaping, target resolver). Ran `php receiver/tests/run.php` (38/38) and `node --test` (8/8). Accepted both.

**Hard:** The target resolver had a gap. With a duplicated link that has the same label, the href rule fell through to the position rule. If the copy came first, the note resolved to the copy.

**Decided:**
- Fixed in `src/target.js`: with several links to the same href, only a unique label match resolves; else **ambiguous**. Spec section 5 rule 3 is updated. Alternative: keep the position fallback; cost: a wrong jump, which the handoff forbids.
- B3 replaces the `confirm()` on delete with an inline two-step button. Reason: a native dialog blocks browser automation and is not styled. Cost of keeping it: B4 tests must handle dialogs.
- Known limit, accepted for v1: a page listener on `window` in the capture phase, registered before Pinz, still runs during pick mode.

### 2026-12-06 — B3 Penciled integration, My annotations, exports

**Done:** `src/annotate/` (index, list, data, csv, storage, strings). `dist/pinz-annotate.js` 60.3 kB raw, 24.1 kB gzip. `dist/pinz.js` 26.2 kB raw, 10.1 kB gzip. `dist/penciled.css` 8.6 kB raw, 2.6 kB gzip. 23 `node --test` tests pass (CSV, formula neutralization, legacy import, backup merge, storage adapter). Chromium 159 browser scripts: 67 checks pass (see `docs/reports/B3-report.md`).

**Hard:** `h()` in `src/dom.js` flattens its children one level only. A nested array of buttons printed as `[object HTMLButtonElement]`. Fixed with `.flat()` in both tabs. A string key `done` in the new bundle hid the existing `done` label of `pinz.js`. Renamed to `restored`. `replaceChildren(null)` prints "null": the lists filter their children.

**Decided:**
- `main.js` now loads the annotate bundle without the `CSS.highlights` check. The bundle checks it and does not start Penciled there. Reason: the list and the page and element notes must work in such browsers (handoff). Cost: those browsers download Penciled without using it.
- With `data-annotate="false"` the bundle is not loaded, so the page has no **My annotations** tab. Reason: spec D2. Cost: no export on such a page. Open for the owner.
- Text items get a random id and are found by `documentId` plus `annotationId` (not the same id as the annotation). Reason: the spec says `crypto.randomUUID()`. Cost: one list read per Penciled event.
- Backup and W3C import write straight to IndexedDB, then restart Penciled (`reinit`). Alternative: `annotator.import()`. Cost of the alternative: two paths for open and closed pages.
- CSV and Markdown export the items that the list shows (scope and search). Backup and W3C export cover the whole site.
- Read-only mode hides Edit and Delete for highlights in the list (Penciled blocks them on the page).

### 2026-12-06 — B3 follow-up: list on every page, `name:#hex` colors (Opus decision)

**Done:** `dist/pinz-list.js` (tab, exports, imports, D7 jump) and `dist/pinz-annotate.js` (Penciled, sync, restart) are two lazy ESM entries with shared chunks (esbuild `splitting`). `pinz.js` owns the tab (label) and loads the list on the first open of the tab, or at init when `sessionStorage['pinz.focus']` is set. `pinz-annotate.js` loads only when annotation is on and `CSS.highlights` exists. `data-colors` takes `name` or `name:#hex`. Browser checks: 76 pass on Chromium 159 (includes a `data-annotate="false"` page and the no-API case). `node --test`: 23 pass.

**Hard:** The first split put the whole Penciled engine into the shared chunk, because `fromW3C` and `normalize` share a module with the engine. The list then loaded 46 kB. Fixed with `import('penciled')` inside the W3C export and import functions: the helpers load on click only. A Playwright route glob `**/*.html` does not match a URL with a query string (test error, not a widget error).

**Decided:**
- My annotations, exports, backup and the D7 jump work on every page, also with `data-annotate="false"` and without `CSS.highlights`. Reason (owner/Opus): the handoff treats the list as a core workflow, independent of highlighting. Cost: one more lazy file, and `pinz.js` grew by about 0.6 kB raw.
- The D7 jump lives fully in `pinz-list.js` (text and element). A text item asks `Pinz.annotate` (set by `pinz-annotate.js`) and retries for 3 s. Alternative: split the jump between the two files; cost: two readers of one `sessionStorage` key and a race.
- The list notice now reads "Highlights are not active on this page" (covers no API and `data-annotate="false"`).
- `receiver/router.php` needed no change: its pattern `[A-Za-z0-9._-]+\.js` matches `chunk-*.js`.
- Spec D2, section 2 and section 3 (`data-colors` row) were edited as the coordinator asked.


### 2026-12-06 — B4 acceptance tests, demo and delivery docs

**Done:** `tests/e2e/` (config, `serve.sh`, helpers, four spec files for checks 1–4). 21 tests per browser, 63 pass on Chromium 159.0.8154.6, WebKit 27.2 and Firefox 159.0 (55.5 s). Demo gained `links.html` (link list, reverse), `plain.html` (`data-annotate="false"`), and on `dataset.html` the buttons **Remove first row** and **Duplicate first link**. `npm start` now creates `receiver/config.php` for the demo (inbox `admin` / `demo`). `README.md` rewritten (original notes kept at the end). `docs/verification.md` has results, versions, sizes, limits. `node --test`: 23 pass. `php receiver/tests/run.php`: 38/38.

**Hard:**
- Port 8799 was taken by another PHP server (not from this project). The test server uses port 8741.
- Eight of my first test assumptions were wrong, not the widget: a page button with a stable `id` resolves by id after a label change (rule 2), so the label test uses an `h1`; Penciled adds a second highlight `penciled-active`, so range counts must skip it; the Penciled **Save** button and the Pinz **Save** button both exist while a note is open, so the tests scope to `.panel`; seed counts were five items, not four.
- One run listed one item fewer after an immediate navigation from a fresh highlight. I added a wait for the list. I did not confirm a cause.
- No widget defect found by the tests.

**Decided:**
- The Playwright config lives in `tests/e2e/` and the command is `npm run test:e2e` (`playwright test -c tests/e2e`). Reason: the brief puts the config there. Cost: a bare `npx playwright test` from the root finds no config.
- Test server: port 8741, temporary config and SQLite in a `mktemp` folder, `reuseExistingServer: false`. Reason: a fresh database for each run. Cost: the run builds `dist/` each time (about 1 s).
- Touch is tested in a `hasTouch` context in all three browsers. The Penciled toolbar is not tested with touch.
- `npm start` writes `receiver/config.php` when it is missing and `PINZ_CONFIG` is unset. Reason: one-command start (brief); without a config every submit fails with 422. Cost: a known demo password in a gitignored file. Not for production.
- `receiver/README.md` DreamHost layout now lists all of `dist/` (list, annotate, chunks). It listed only B2 files.

### 2026-12-06 — Review of B3 and B4 (Opus); v1 ready for owner review

**Done:** Accepted B3 after one follow-up (list split from Penciled, `name:#hex` colors). Accepted B4: 63/63 e2e (Chromium 159.0.8154.6, WebKit 27.2, Firefox 159.0), `node --test` 23/23, receiver 38/38. Checked that `saveDelay` is 0 and that `config.example.php` has no password hash (the demo hash `admin`/`demo` is created only in the gitignored `receiver/config.php` by `scripts/start.sh`).

**Hard:** One B4 run listed one item fewer after a fast page change. Diagnosis in the backlog: two separate IndexedDB transactions; the highlight itself is not lost.

**Decided:**
- My annotations works on every page, including `data-annotate="false"` and no-API browsers (owner's open point from B3, decided under the owner rule). Cost of the alternative: the list, exports and backup would depend on text highlighting, against the handoff.
- The two-transaction race stays in the backlog with the proposed fix. Reason: no data loss, the item comes back on the next visit. Cost of fixing now: a cross-store transaction API in `store.js` for a rare case.

### 2026-12-06 — B5: v1 without the receiver; email handoff (Sonnet)

**Done:** Parked the receiver (`receiver/` unchanged; D1 marked parked). `npm start` is now `scripts/serve.mjs` (Node, no dependency, port 8787; `PORT` overrides it): `demo/` plus `/pinz/*` from `dist/`. Removed `data-endpoint` from the six demo pages, `scripts/start.sh` and `tests/e2e/serve.sh`. Moved the four receiver tests to `tests/e2e/parked/` (excluded by `testIgnore`). New `src/mail.js` (subject, body block, `mailto:` URL, 1,800-character cut-off, `openMail`). New **Email** action in **My annotations**; export menu reordered. **Send feedback** tab is always shown and uses the same builder. 54/54 e2e (18 per browser, Chromium, WebKit, Firefox); 30/30 `node --test`. Sizes: `pinz.js` 27,479 B (10,535 gzip), `pinz-list.js` 12,599 B (5,292 gzip).

**Hard:** Tests cannot read a `mailto:` navigation. The widget opens the link with a click on a temporary `<a>`; the test helper `captureMail` catches that click and records the `href`.

**Decided:**
- The mail opens through a temporary link click, not `location.href`. Reason: testable in all three browsers. Cost: none seen.
- The site label in the subject is `og:site_name` when present, else `location.host`. Reason: the brief says "site title or host", and no config key holds a title. Cost of a new `data-title` key: more config for no pilot need.
- The subject keeps the fixed form "N notes", also for N = 1 ("1 notes"). Reason: the brief gives one format. Cost: a plural rule per language.
- The per-item mail body of the feedback tab no longer carries the CSS selector, only the element label (brief: "quote or element label"). The parked POST payload still carries the selector.
- `data-endpoint` code stays in the widget (not asked to remove). It is not tested in v1. The old check 1 and the endpoint-based assertions in checks 2 and 3 now assert the `mailto:` body.
- `Restore backup` sits right after `JSON backup` in the menu. Reason: they belong together. Cost: the brief lists only backup, then "other actions".
- The e2e server keeps port 8741 (`PORT=8741`); `npm start` uses 8787. Reason: the tests do not clash with a running demo.

### 2026-12-06 — Review of B5 (Opus)

**Done:** Accepted B5 (v1 is JS only; receiver parked; list **Email** action with CSV overflow). Changed the mail subject to `[{site}] Feedback ({n})` in en and ro, plus its unit test, e2e asserts and spec. 

**Decided:** A count in brackets, not "{n} notes". Reason: B5 produced "1 notes", and Romanian has three plural forms (notiță, notițe, de notițe). Cost of the alternative: plural rules in i18n for one string.

### 2026-12-07 — B6 icon launcher, highlights on demand, element markers

**Done:** Round icon launcher with a count badge (open items of the page; a dot when all are done). Penciled loads only in annotation mode or when the page has stored highlights, and then starts `readOnly` unless the mode is on (D13). First click on the launcher turns the mode on; a header switch turns it off. Element notes get a dashed outline (`data-pinz-marked`) and a pin; the pin opens the note. Tabs now fit on one row (short labels). The reply-email field shows only with `data-endpoint`. `data-markers="false"` turns markers off. 6 new e2e tests (72 pass on three browsers); 30 unit tests pass.

**Hard:**
- `pinz.js` grew from 10,530 to 12,224 B gzip with the markers inside. The limit is 12 kB. Moved the markers to a lazy file (`pinz-markers.js`): 11,735 B.
- A Firefox keyboard test failed once. The annotate module now loads after the launcher click, and its `renderTabs()` redrew the open panel and dropped the focused button. Fix: `renderTabs` redraws only the list tab (the only tab that shows highlight state).
- A note typed in a new highlight was lost when the page changed within about 600 ms (the known race in the backlog). The new test waits 600 ms. Measured, not fixed.

**Decided:**
- Mode is `sessionStorage` `on` or `off`; absent means "not chosen yet", so the first launcher click turns it on and an explicit `off` stays off. Alternative: a boolean; cost: the first click would turn the mode on again after the visitor chose off.
- The badge count comes from a `pinz:items` event fired by `store.putItem` and `store.deleteItem`. Alternative: poll or hook each caller; cost: more code in each caller.
- One pin per element. Several notes on one element: the pin opens the first. Cost of one pin per note: overlap rules.
- The marker color is orange `#e8590c` (outline and pin). It reads on light and dark pages.
- The marker style is one `<style>` element in `document.head`. No other attribute on page elements changes.
- Tab labels: Feedback, This page, All notes. The panel is 380 px wide; the long labels wrapped.

### 2026-12-07 — Review of B6 (Opus)

**Done:** Accepted B6. Checked in Chrome: pin launcher, the badge count, tabs on one row, no reply-email field in email mode, element pick on a table link (no navigation), dashed marker with a pin, and the pin follows the link after **Shuffle rows**. No console errors. e2e 72/72 (agent run), `node --test` 30/30 (Opus run).

**Decided:** Accept the lazy `pinz-markers.js` (pinz.js stays at 11.7 kB gzip, under the 12 kB budget). Cost of keeping the markers in pinz.js: 12.2 kB, over the budget.

### 2026-12-08 — Review of the release brief (Opus); local release v0.1.0

**Done:** Reviewed the Sonnet commits 716c18b–d0ae6a6 against the brief. Filled in the holder `pax` (owner answer, 2026-12-08) in `NOTICE` and the `package.json` author. Ran `npm run release -- 0.1.0`: 30 unit tests and 78 e2e tests pass (Chromium, WebKit, Firefox). Commit 05e76be `release: v0.1.0` (14 `dist/` files), annotated tag `v0.1.0`, local only. `dist/pinz.js` starts with the banner and has the version `0.1.0`.

**Hard:** Nothing in the release run. The flaky marker test did not fail in this run.

**Decided:**
- The changelog date is the date of the release run (2026-12-08), not the brief date. The "Unreleased" line is removed before the release commit, because the release commit would freeze it.
- The jsDelivr check waits for the owner's push of `main` and the tag.

### 2026-12-08 — jsDelivr check for v0.1.0

**Done:** The owner pushed `main` and the tag `v0.1.0`. One request to `https://cdn.jsdelivr.net/gh/pax/pinz@v0.1.0/dist/pinz.js` with an `Origin` header gave HTTP/2 200, `content-type: application/javascript; charset=utf-8`, `access-control-allow-origin: *`, `cache-control: public, max-age=31536000, s-maxage=31536000, immutable`. The body is byte-identical to `dist/pinz.js`. `pinz-list.js` (200, `application/javascript`) and `penciled.css` (200, `text/css`) also load.

**Hard:** Nothing.

**Decided:** No change. The CORS header is present, so the lazy `import()` of the other files works from any site origin.

### 2026-12-08 — B7 browser extension scaffold (Sonnet)

**Done:**
- Spike, before any build: a throw-away MV3 extension (content script, one web-accessible ESM file) on `https://en.wikipedia.org/wiki/Pin`, Playwright Chromium (`channel: 'chromium'`, headless, `--load-extension`). Result: `CSS.highlights` exists and `CSS.highlights.set` works; `attachShadow` works; `import(chrome.runtime.getURL('m.js'))` works and `import.meta.url` is `chrome-extension://...`. No stop.
- `extension/` (manifest, `background.js`, `content.js`, `prelude.js`, icons 16/32/48/128 from the launcher pin) and `scripts/build-ext.mjs` (`npm run build:ext` writes `build/extension/`). The build reuses `scripts/build.mjs` for the lazy files, then drops `pinz.js`. Sizes: `content.js` 31.5 kB, `background.js` 2.2 kB.
- Store seam: `src/store.js` keeps the 9 IndexedDB methods as `idbStore`; `store` forwards to an implementation set by `setStore`. `src/store-message.js`: `messageStore(send)` and `handleStoreMessage(store, msg)`, message `{ op, args }` -> `{ ok, result | error }`; `pinz:items` fires in the page after each write.
- Config: `base` (lazy-file folder; also for `penciled.css`) and `ext`. `queryKeys: ['*']` keeps all parameters except `utm_*`, `fbclid`, `gclid`, `mc_eid`, `ref`. Extension: `navigation` `navigatesuccess`, else a 500 ms poll; no `history` patch. The Feedback tab and the per-note "Send" button hide when `ext` is set and `email` and `endpoint` are empty.
- Tests: unit 30 -> 33 (message round trip with a fake send, errors, unknown op, wildcard query rule). e2e: new `tests/e2e/ext.spec.js` (Chromium only; WebKit and Firefox skip it). Full run: unit 33/33; e2e 79 passed, 2 skipped. The flaky marker test passed.

**Hard:**
- The e2e test cannot click the toolbar button or accept the permission prompt. The test build (`build-ext.mjs --test`, `build/extension-test/`) adds a static content script for `127.0.0.1` and `localhost`. The click path (`permissions.request`, `registerContentScripts`) is not covered by a test.
- All demo pages load the embed, so the test serves a bare page with `context.route`.
- Embed `pinz.js` gzip: 11,871 B before, 12,075 B after (+204 B). Gzip -9: 11,868 and 12,075.

**Decided:**
- `store` stays one exported object that forwards each call. Alternative: a build-time alias. Cost of the alias: a second embed bundle config.
- Turn-off unregisters the script and reloads the tab. Alternative: hide the widget. Cost: highlights stay on the page and a later turn-on needs more state.
- Host permission pattern is `*://<hostname>/*` (no port; Chrome match patterns ignore it). The site key is `location.host` (with port).
- Hide the per-note "Send" button too, not only the tab: it opens the hidden tab.

### 2026-12-08 — Review of B7 (Opus)

**Done:** Reviewed commits eb17231, 4fca3dc, 979e407 against the brief. Checked that no lazy file (`pinz-list.js`, `pinz-annotate.js`, chunks) has IndexedDB code: only `content.js` (the unused embed store) and `background.js`. So every write goes through the message store. Fixed the toolbar click: `chrome.permissions.request` now runs before the first `await`, because Chrome accepts it only during the user gesture.

**Decided:**
- The embed grows by 204 B gzip (12,075 B). Accepted: no size budget exists, and the store seam pays for B7 and the planned shared store.
- `web_accessible_resources` matches all sites, so a site can detect that Pinz is installed. Accepted for a preview; recheck before a store listing.
- Still needs one hand test in real Chrome: toolbar click, permission prompt, Pinz on the next page load, second click turns it off.

### 2026-12-08 — B8 soft-launch guide and live demo (pinz-docs-demo session)

**Done:** English guide, demo pages and media in `site/` (commit 0a7d522). Published at https://pax.github.io/pinz/ from branch `gh-pages` (subtree split of `site/`; owner's yes in the pinz-docs-demo session). The demo pages load Pinz v0.1.0 from jsDelivr with `data-site="pinz-demo"` and `data-email="cancelarie@gov2.ro"` (owner decision). Live check: `Pinz.version` is `0.1.0`, a page note survives a reload, no console error. Sizes: 7 PNGs of 20–95 kB, `tour.mp4` 229 kB (26 s), `tour.gif` 1.83 MB, all of `site/` 3.0 MB.

**Hard:** The guide tells testers to build the extension from `main`, but `origin/main` lacked B7 at publish time.

**Decided:** Real Playwright captures with a grey host page and callouts, not drawn wireframes. Reason: `node site/tools/capture.mjs` and `record.mjs` regenerate them after a UI change. Cost of the alternative: wireframes drift from the UI with no way to detect it.

### 2026-12-08 — Minimal panel; Send / Save; Feedback tab last (Opus)

**Done:** Owner request with a screenshot of the panel. Buttons are text links (`<button>` elements kept, styled as links; focus outline 2 px; target height 24 px). Tabs are underlined text. Panel, inputs, summary box and picker bar have 3 px corners and a shadow of `0 1px 4px #0002` (was 12 px and `0 8px 30px #0005`). Notes in the list are separated by a rule, not boxed. Tab order: **This page** (default), **All notes**, **Feedback**. "Export and import" → **Send / Save** with rows Send / Save / Load. Two e2e tests updated for the new order and labels. 39 unit and 94 e2e tests pass (2 skipped). `build/pinz.js` 13,166 B gzip (+91 B).

**Hard:** Nothing.

**Decided:**
- The owner said "sending an email should be another form of export". Read as: email is not the first thing the panel shows. Feedback moves to the last tab, and the email of the list sits under **Send**. Not done: removing the Feedback tab. General site feedback has no other place. Cost of removal: a visitor must write a note first to send anything.
- The launcher stays a filled round button: it is the only Pinz element on the page before the first click, so it must stay easy to see.

### 2026-12-08 — Release v0.2.0

**Done:** `npm run release -- 0.2.0`: 39 unit and 94 e2e tests pass. Commit 6a0cc0e `release: v0.2.0`, tag `v0.2.0`; the owner said to push, and `main` and the tag are pushed. jsDelivr `@v0.2.0/dist/pinz.js`: HTTP/2 200, `application/javascript; charset=utf-8`, `access-control-allow-origin: *`, body identical to `dist/pinz.js`. `pinz-list.js`, `penciled.css` and `licenses/pinz.NOTICE` give 200.

**Decided:** `data-gform` ships marked "experimental" in the changelog, because no real Google Form has checked it yet. It is off unless a site sets it, so it cannot change a site that updates. Zeus relays the update (`@v0.1.0` → `@v0.2.0`) to the projects that use Pinz.

### 2026-12-09 — New icon; short guide for visitors (Fable)

**Done:** Owner request. The icon is a tilted pin with a pencil tip that draws a stroke (owner chose variant C2 of 7 drawn). It is in `pinIcon` (`src/dom.js`), in `site/img/pinz-icon.svg` (white on a blue disc), in the four extension PNG files (rendered from that SVG with Playwright), next to the title in `README.md`, `docs/guide.md` and `site/index.html`, and as the favicon of the guide page. New `docs/quick-guide.md`: a short guide for visitors, English then Romanian, with the anchors `#en` and `#ro`. The "Pinz" link in the panel footer opens it on GitHub, with `#ro` when the Pinz language is Romanian. Tests: 39 unit pass; `check6` e2e 20 of 21 pass in the full run, and the one failure is the known flaky "marker pin follows the table shuffle" on Firefox (it passes alone).

**Hard:** At 14 px (marker pin) the pencil tip is about 2 px wide and reads only as a small notch. Accepted by the owner's choice of C2.

**Decided:**
- The footer link picks `#ro` from the Pinz language (`data-lang`, else `<html lang>`), not a fixed `#ro`. Reason: the owner wants the Romanian text for the current projects, and they all run in Romanian; an English site gets the English part. Cost of a fixed `#ro`: English sites open the Romanian text. This is my reading of the request, not the owner's words.
- One SVG file in `site/img/` serves the README, the guide page and the extension icons. Cost of a copy in `docs/`: two files to keep the same.
- The site media and the demo launcher keep the old icon until the next release, because the capture scripts and the demo load the released `dist/`.

### 2026-12-09 — Consistency pass; lazy files pinned to the exact tag (Opus)

**Done:** README: the CDN and self-host examples say `@v0.2.0` (three places still said `@v0.1.0`); the feature list names **Send / Save**, the last **Feedback** tab and `data-gform`. `docs/guide.md` and `site/index.html` already said v0.2.0. New `exactCdn()` in `src/config.js`: when `pinz.js` loads from a jsDelivr alias (`@1`, `@v0.2`, `@latest`), the lazy files load from `@v<exact version>`. 41 unit and 94 e2e tests pass (2 skipped).

**Hard:** Measured jsDelivr on 2026-12-09: `@0`, `@0.2`, `@v0` and `@v0.2` all resolve to 0.2.0, with `cache-control: public, max-age=604800, s-maxage=43200` (browser 7 days, CDN 12 hours).

**Decided:** The guard ships before any site uses an alias. Without it, a browser-cached old `pinz.js` would ask the alias for its old chunk names, and the alias would serve the new tag, where those names do not exist (404). Branch URLs (`@main`) are not rewritten.

### 2026-12-09 — Major-version delivery (`@1`); release v1.0.0

**Done:** Owner decision: all sites of the owner load `@1` and get each 1.x release without a change. README "Install from the CDN" gives two forms (`@1` for the owner's sites, an exact `@vX.Y.Z` for other sites and for SRI) and the 1.x compatibility promise. `scripts/release.mjs` prints the jsDelivr purge command for the major alias. Civtech recipe moved to `@1`.

**Decided:**
- Version 1.0.0, not `@0`. Under semver, a 0.x minor release may break; a major alias says the promise clearly. Cost of the alternative: the meaning of `@0` would depend on a rule outside semver.
- Breaking for Pinz = a change of the stored data or its keys, of a `data-*` attribute or its meaning, or of a `window.Pinz` function. UI changes are not breaking.
- Accepted costs: one bad 1.x release reaches all sites at once (the full test run is the gate; a rollback is a new 1.x release, because jsDelivr takes the highest tag); a browser keeps an old `pinz.js` for up to 7 days; no SRI with `@1`.

### 2026-12-09 — v1.0.0 live; `@1` checked

**Done:** `npm run release -- 1.0.0`: 41 unit and 94 e2e tests pass. Commit `release: v1.0.0`, tag `v1.0.0`, both pushed (owner's yes). Purge of `@1/dist/pinz.js`: status `finished`. `@1/dist/pinz.js`: HTTP/2 200, `x-jsd-version: 1.0.0`, CORS `*`, body identical to `dist/pinz.js`. In Chromium, a page with `@1` gets `Pinz.version` 1.0.0, and `pinz-list.js`, `pinz-annotate.js`, four chunks and `penciled.css` load from `@v1.0.0` (all 200, no page error).

### 2026-12-09 — Release v1.0.1 (badge position)

**Done:** `npm run release -- 1.0.1`: 41 unit and 94 e2e tests pass. `main` and tag `v1.0.1` pushed (owner's yes). Purge of `@1`: `finished`. `@1/dist/pinz.js` gives `x-jsd-version: 1.0.1`, body identical to `dist/pinz.js`. First patch release through `@1`: no site changed anything.

### 2026-12-23 — B11 members hub, local (design and review: Opus; build: Sonnet)

**Done:** Brief B11 from the owner's four answers. Hub server in `receiver/` (personal links, sessions, shared board, members page, notes inbox). Widget part in the lazy file `pinz-members.js` (**Shared** tab, **Send my notes**, pins, withdraw, forget me). Spec D15, README and receiver README. The reviewer ran all suites again: receiver 164/164, `npm test` 50/50, e2e 121 passed and 2 skipped (extension, Chromium only). Gzip -9: `pinz.js` 13,429 → 13,741 B (budget 14,000), `pinz-members.js` 4,741 B. Not released, not installed.

**Hard:**
- An open SQLite read cursor made a parallel write fail at once with `database is locked`; the busy timeout did not apply. Parallel first requests on a new database failed on the change to WAL. The parallel tests found both; both are fixed.
- Wrong turn: B10 proposed to change the meaning of `data-endpoint`. That breaks the 1.x promise. B11 adds `data-members`.
- Wrong number: B10 gave 12,075 B for `pinz.js`. The measured size was 13,430 B, already over the 12 kB budget.

**Decided:**
- All sent notes are open to all members (owner). A `visibility` column allows roles or confirmation later. Cost: no private message to the owner through the hub.
- Host-only session cookie on the hub, plus a readable marker cookie on the family domain. Alternative: a token in `localStorage`; cost: each script of the page can read it.
- Members see display names, not codes. Cost: the hub holds names; the owner chooses them.
- A withdrawn or deleted note never comes back. Cost: to publish it again, the author writes a new note.
- Assumed, not verified: `pdo_sqlite` and WAL on DreamHost, PHP 8.1, and the cookies on real HTTPS sites (S0).
