# Pinz v1 — technical spec

Source of requirements: `docs/implementation-handoff.md` (the handoff). This file records the design decisions and the contracts between the parts. The handoff wins on behavior; this file wins on structure and names. Written by Opus, 2026-12-06.

## 1. Decisions

| # | Decision | Why | Cost of the alternative |
|---|---|---|---|
| D1 | **Parked 2026-12-06 by owner decision.** v1 is JavaScript only; feedback and lists go out by email (`mailto:`), CSV or JSON backup. The reference receiver and inbox stay in `receiver/` (**PHP 8.1+ with PDO SQLite**, no framework) for later. **Changed 2026-12-23:** `receiver/` also holds the optional members hub (D15). A site without `data-members` still needs no server, and the anonymous `submit` stays parked. Original decision: | The pilot `ins.gov2.ro` is static files on DreamHost, which runs PHP only. A same-origin receiver there must be PHP. `php -S` also gives the one-command local start. | A Node or Python receiver cannot run on DreamHost. It needs a second origin (CORS, cookies, a VPS service) for the pilot. |
| D2 | The widget is **vanilla JS, bundled with esbuild**. `pinz.js` (classic script: bootstrap, launcher and badge, feedback, notes, the label of the list tab) plus three lazy ES modules with shared chunks (`chunk-*.js`): `pinz-list.js` (All notes, exports, jump; loaded on first open of the tab or when a jump is pending; works on every page), `pinz-annotate.js` (Penciled + sync; loaded when annotation mode is on or the page has highlights, and `CSS.highlights` exists; D13) and `pinz-markers.js` (element outlines and pins; loaded when the page has an element note). A fourth lazy module, `pinz-members.js`, loads only in a member browser (D15). | One script tag, no framework (handoff). The highlight code loads only on pages that opt in and on browsers with the CSS Custom Highlight API. | Vite or Rollup: more config for the same output. One bundle: every page pays for Penciled. |
| D3 | Pin `penciled` to **exactly 0.5.3** (MIT, verified 2026-12-06). Bundle it with its dependency `@floating-ui/dom`. Keep both license texts in `licenses/` of the build and the legal comments in the bundle. | Handoff: pin the verified version, keep the notice, serve it from our own host. | — |
| D4 | Local storage is **IndexedDB**, database `pinz`, with one record per item. No localStorage for data. localStorage holds only the form draft and UI state. | Per-record writes. Two tabs cannot overwrite each other's items. The cross-page list reads closed pages. | A localStorage blob: last-writer-wins across tabs. |
| D5 | Pinz UI renders in a **Shadow DOM** host. The Penciled toolbar stays in `document.body` (its default) with `styles.css` loaded on the page. | Isolates Pinz from site CSS. Penciled needs its CSS on the page in any case, because the page paints the highlights. | Penciled in the shadow root: its CSS must load twice. |
| D6 | Own CSS-selector generator and own picker. No `@medv/finder`, no `pick-dom-element`. | The rules for a match (section 5) are specific. A generic selector is only one part of the evidence. Less dependency debt. | — |
| D7 | Jump to an item on another page: store `{itemId}` in `sessionStorage['pinz.focus']`, then navigate to the clean URL. The page reads and clears it after init. | Does not change the URL, so the page identity stays clean. Works for hash-routed apps. | A URL fragment or parameter: collides with hash routing and with the page key. |
| D8 | Client-side navigation: Pinz wraps `history.pushState`/`replaceState` and listens for `popstate` and `hashchange`. The host can also call `Pinz.refresh()`. | Handoff: reinitialize on a change of document or root. | Host-only refresh: every SPA host must remember to call it. |
| D9 | UI strings in **English and Romanian**. Language: `data-lang`, else `<html lang>`, else `en`. | The pilot is bilingual RO/EN. | — |
| D10 | Inbox auth: **HTTP Basic, checked in PHP** against a `password_hash()` in a config file outside the web root. If no hash is configured, the inbox refuses every request (fail closed). DreamHost also allows `.htaccess` Basic auth in front. | Works the same with `php -S` and on DreamHost. Credentials stay server-side. | Session login form: more code, CSRF on login, password reset. |
| D11 | Tests: **Playwright** (`@playwright/test`) for the acceptance checks, on Chromium, WebKit and Firefox. PHP receiver tests: plain PHP script `receiver/tests/run.php`, no PHPUnit. | The checks are browser behaviors. WebKit stands in for Safari. | — |
| D13 | **Highlights on demand.** Penciled starts in `readOnly` mode, and only when the page has stored highlights. The first click on the launcher turns on **annotation mode** (Penciled editing) and stores it in `sessionStorage['pinz.mode.{site}']` (`on` or `off`). A switch in the panel header turns it off again (back to `readOnly`, or no Penciled when the page has no highlights). `pinz-annotate.js` loads only in these two cases. A cross-page jump (D7) needs only `readOnly`. Element markers (`pinz-markers.js`) load only when the page has an element note. | Before B6, the Penciled toolbar opened on every text selection at page load, before the visitor chose to use Pinz. A visitor who only reads must not see a tool. A page without highlights needs no 40 kB of Penciled. | Always on (B3 behavior): toolbar interrupts normal text selection (copy, search). A per-page opt-in attribute: the site owner decides, the visitor cannot. |
| D12 | No git commits by the agents. The owner commits. | Repository has no first commit yet; the owner decides its shape. | — |
| D14 | **Send feedback to a Google Form.** `data-gform` (or `PinzConfig.gform`) holds the pre-filled link of a form. Its answers `MESSAGE` (required), `PAGE` and `DETAILS` mark the questions; other pre-filled answers are sent as constants. Only long `docs.google.com/forms/d/e/<ID>/viewform` links are valid; `forms.gle` and bad links give a `console.warn` and the email handoff. Channel order: the members hub with a valid session (D15), then `data-endpoint`, then `data-gform`, then email. Pinz sends `POST …/formResponse` with `fetch` and `mode: 'no-cors'`. A resolved promise shows the receipt (Google does not confirm the save); a rejected one shows an error and **Open email**. A filled honeypot shows the receipt and sends nothing. | No API key, no server, no sign-up. The answers go to the form's response sheet. | Apps Script web app: confirms the send, but needs a deploy and a `text/plain` body to avoid a CORS preflight (later). Form services such as Formspree: sign-up and a third party. |
| D15 | **Members hub** (brief `docs/briefs/B11-members-hub.md`, 2026-12-23). Optional. A hub (`receiver/`, one for the sites of one domain) gives each member a personal link and keeps a shared board for each project. `data-site` is the project name. `data-members` holds the hub origin. A sent note is visible to all members, with the display name of its author. Nothing leaves the browser without a click. Contract: section 7a. | A community of reviewers reads the notes of each other. A visitor without a link sees no change and causes no request. | A third-party comment service: the data leaves the owner. Accounts with passwords: sign-up, reset and e-mail storage. |

## 2. Repository layout

```
package.json            # devDependencies only: esbuild, penciled@0.5.3 (exact), @playwright/test
scripts/build.mjs       # esbuild [outDir, default build]: pinz.js, pinz-list.js, pinz-annotate.js, pinz-markers.js, pinz-members.js, chunk-*.js, penciled.css, licenses/
scripts/release.mjs     # npm run release -- x.y.z: checks, tests, version, dist/, commit, local tag
scripts/serve.mjs       # npm start: Node static server (port 8787): demo/ and /pinz/* from build/ (sends CORS *)
src/                    # widget source (ES modules)
build/                  # dev build output (gitignored): npm start and the e2e tests
dist/                   # release output, tracked in git (jsDelivr serves from the tag); only the release script writes it
receiver/               # PHP receiver + inbox (parked, D1) and the members hub (D15)
  public/               # hub.php (hub: /api/, /k/) and the files served under /pinz/ (api/, inbox/)
  lib/                  # PHP code outside the web root
  config.example.php
  tests/run.php         # receiver tests; includes tests/hub.php
demo/                   # multipage demo site (static HTML)
tests/e2e/              # Playwright acceptance checks (parked/ = receiver tests, not run)
docs/
```

## 3. Embed contract

```html
<script src="/pinz/pinz.js" defer
  data-site="ins"
  data-endpoint="/pinz/api/submit"
  data-email="feedback@example.org"
  data-root="#main"
  data-annotate="true"
  data-query-keys="dataset"
  data-lang="ro"
  data-version="2026-12-06"></script>
```

| Attribute | Required | Meaning |
|---|---|---|
| `data-site` | yes | Site key. Scopes all local data and submissions. |
| `data-endpoint` | no | URL for `POST` of feedback. Parked (D1). Without it, **Send feedback** uses `data-gform` (D14) or else the email handoff. |
| `data-email` | no | Recipient for the `mailto:` handoff (**Send feedback**, **Email** in the list, per-item **Email**). Without it, the email has no recipient. The **Send feedback** tab is shown in both cases. |
| `data-members` | no | Origin of a members hub (D15). `https`, or `http` on `127.0.0.1` and `localhost`. A bad value gives a `console.warn` and is ignored. The extension ignores it. |
| `data-root` | no | CSS selector of the content root for highlights. Default `main`, else `body`. |
| `data-credit` | no | `false` hides the small "Pinz" link in the panel footer. Default: shown. |
| `data-annotate` | no | `true` (default) allows text highlights (annotation mode, D13). `false` disables them. The page can also opt out with `data-pinz-annotate="false"` on the root. |
| `data-markers` | no | `true` (default) marks each element note that resolves: a dashed outline (attribute `data-pinz-marked` on the element) and a pin button in the Pinz layer. `false` turns the markers off. |
| `data-query-keys` | no | Comma list of query parameters that identify content (example `dataset`). All other parameters are dropped from the page key and the clean URL. |
| `data-lang` | no | `en` or `ro`. |
| `data-version` | no | Build or content version. Stored with each item and submission. |
| `data-colors`, `data-read-only` | no | Passed to Penciled. `colors` is a comma list of `name` or `name:#hex` (`teal:#2aa198` needs no page CSS; a plain name needs `--penciled-NAME` in the page CSS, or is a preset). `readOnly` is `true` or `false`. |

`window.PinzConfig` (set before the script runs) can give the same keys, plus two functions: `pageKey(location) → string` and `routeKey(location) → string` (for hash-routed apps). Script attributes win over `PinzConfig` for plain values.

Global API: `window.Pinz = { open(tab?), close(), refresh(), version }`. With a members hub, also `Pinz.member` (section 7a).

## 4. Page identity

- `cleanUrl` = origin + path + the allowed query parameters (sorted) + the route hash only when `routeKey` is configured. Remove credentials (`user:pass@`) and all other parameters and fragments.
- `pageKey` = `PinzConfig.pageKey(location)` when given; else path + `?` + allowed parameters (sorted, URL-encoded) + `#` + `routeKey(location)` when given.
- `rootId` = the root element `id`, else the root selector string.
- Penciled `documentId` = `pinz:{site}:{pageKey}:{rootId}`.

## 4a. Launcher, badge, markers

- The launcher is a round icon button. Accessible name: `Feedback and notes` (`Feedback și notițe`), with `, {n} open notes on this page` when items are open, or `, all notes on this page are done` (a dot, no number) when all are done. The count covers items of the current `pageKey` with status `open`, of all three kinds. It updates after each item write (`pinz:items` event from the store) and after navigation.
- Tabs: **Feedback**, **This page**, **All notes** (`Feedback`, `Pagina`, `Toate notițele`). They fit on one row. A member also has **Shared** (`Comune`, D15), after **Feedback**. The badge counts private notes only.
- Pins: a `button` in a fixed layer of the Pinz shadow root, at the top-right corner of the element. They follow `resize`, `scroll` (one `requestAnimationFrame` per frame) and DOM changes in the content root (`MutationObserver`, throttled to 150 ms). A click opens **This page**, scrolls to the note and focuses it.
- The reply-email field of the feedback form shows only when `data-endpoint` or `data-gform` is set.

## 5. Element targets

Saved evidence for an element:

```js
target: {
  pinzId,      // value of the nearest data-pinz-id on the element itself, if any
  domId,       // element id, only when it does not look generated (no long digit runs, no hex hashes)
  selector,    // generated: nearest ancestor with a stable id, then tag:nth-of-type steps
  container,   // selector of that ancestor (or the content root)
  tag,         // lower-case tag name
  label,       // normalized text: aria-label, alt, title, or textContent; collapsed whitespace; max 120 chars
  href,        // for links: resolved URL, cleaned like cleanUrl but keeping all query parameters
  table,       // for a table row: selector of the table
}
```

Resolution, in this order. Stop at the first rule that gives an answer.

1. `pinzId`: exactly one `[data-pinz-id="…"]` → resolved. More than one → **ambiguous**.
2. `domId`: the element exists and has the same `tag` → resolved.
3. `href`: inside `container`, exactly one element with this `tag` and this normalized `href` → resolved. More than one → keep those with the same `label`; exactly one → resolved; else **ambiguous**. Do not continue to rule 4, because a duplicated link with the same label must never resolve by position (changed 2026-12-06 in the B2 review).
4. `selector`: exactly one match, and it has the same `tag`, and the same `label` → resolved. If the label differs, the result is **not found**. Position alone never resolves.
5. Else **not found**.

The list shows **Target not found** (or **Target ambiguous**) with the saved label. The visitor can reattach a local element note with the picker. Row bookmarks beyond this are out of scope for v1 (backlog).

## 6. Local data (IndexedDB `pinz`, version 1)

Store `highlights` — key path `['documentId', 'id']`, index `documentId`, index `site`. Value: the native Penciled `Annotation` plus `documentId` and `site`. Pinz is the Penciled `AnnotationStorage` adapter: `load`, `save`, `create`, `update`, `delete` per record.

Store `items` — key path `id`, index `site`, index `pageKey`. One record per Pinz item:

```js
{
  id,              // crypto.randomUUID()
  site, pageKey, cleanUrl, title, version,
  kind,            // 'page' | 'element' | 'text'
  note,            // for 'page' and 'element'; for 'text' the note lives in the Penciled annotation
  status,          // 'open' | 'done'
  target,          // for 'element' (section 5)
  documentId, annotationId,   // for 'text'
  quote,           // 'text': copy of the annotation quote, for the list when the page is closed
                   // legacy import: the old `selection` field (context only, not anchored)
  createdAt, updatedAt,
  sent: [{ submissionId, receiptId, at }    // receipts of snapshots sent from this item
       | { hub, at, rev }],                 // hub sends (D15); rev = the updatedAt that the hub got
  withdrawn        // hub origin: the author withdrew this note there (D15)
}
```

A `text` item is created when Penciled emits `create`, removed on `delete`. Penciled stays the source for the range, color and note.

## 7. Submission contract (parked, D1)

`POST {endpoint}` with `Content-Type: application/json`, same origin.

```json
{
  "submission_id": "uuid from the client",
  "site": "ins",
  "scope": "site | page",
  "message": "required, 1–5000 chars",
  "page_url": "clean URL, optional",
  "page_title": "optional, max 300",
  "version": "optional, max 100",
  "context": { "quote": "max 2000", "element": { "label": "max 200", "selector": "max 500", "tag": "max 20" } },
  "reply_email": "optional, valid address",
  "website": "honeypot, must be empty"
}
```

Responses: `201` with a receipt on first save; `200` with the **same** receipt for an identical retry (same `submission_id`, same content); `409` when the `submission_id` exists with other content; `400`/`413`/`415`/`422` for invalid requests with `{"error": code, "field": name}`; `429` with `Retry-After` when rate-limited.

```json
{ "id": 42, "submission_id": "…", "received_at": "2026-12-06T20:00:00Z", "status": "open" }
```

The client sends only what the form displays. On any failure the form keeps its content (draft in `localStorage['pinz.draft.{site}']`, cleared only after a receipt).

## 7a. Members hub contract (D15)

Server config: `family` with `projects` (name => exact origins), `cookie_domain`, `hub_origin`, `dev` (local HTTP only; the hub refuses it on HTTPS), `notes_per_hour` and `keys` (project => `export` and `proof` secrets, 32 characters or more; since 1.2.0). `anonymous => false` turns section 7 off.

- `GET /k/<token>?to=<url>`: a valid token makes a new session and two cookies, then `303` to `to`. `to` must start with the exact origin of a project. A missing or bad `to` gives a plain page with the project links. An unknown token gives `403`. The answer has `Referrer-Policy: no-referrer` and `Cache-Control: no-store`.
- Session cookie `__Host-pinz_s`: random, `HttpOnly; Secure; SameSite=Lax; Path=/`, 180 days. The hub stores only its SHA-256.
- Marker cookie `pinz_m=1`: `Domain=<cookie_domain>; Secure; SameSite=Lax`, 180 days, readable by scripts. `pinz.js` loads `pinz-members.js` only when it sees the marker. A `401` clears it.
- In `dev` mode the names have no `__Host-` prefix, no `Secure` and no `Domain`.
- Each API call of a browser needs an allowed `Origin` and the header `X-Pinz: 1`. The project of the request must own the origin. The hub answers with that exact origin in `Access-Control-Allow-Origin`, with `Allow-Credentials` and `Vary: Origin`. `OPTIONS` needs no session.

| Call | Result |
|---|---|
| `GET /api/me?project=` | `{ id, name, role }` or `401`. `id` (since 1.3.0) is the stable id of this member. `role` is `member` or `editor`, for this project. |
| `GET /api/proof?project=` | `{ proof, expires_at }`: the signed role proof (below). `503 not_configured` without a `proof` secret. |
| `GET /api/notes?project=&page_key=&app=` | `{ notes }`, newest first, maximum 500. `page_key` and `app` are optional. Without `app`: only the records of the board. With `app` (since 1.3.0): 1 to 10 types, separated by commas, and the records on and off the board. A bad list gives `422`, field `app`. Fields: the note record, `author`, `mine`, `status`, `reason`, `received_at`. No member id, token or IP value. |
| `POST /api/notes` | `{ project, notes }`, maximum 50 notes and 256 KB. `{ results: [{ id, result, field? }] }`. One bad note does not stop the others. |
| `POST /api/notes/withdraw` | `{ project, id }`, only for the author. Removes the content of the row. |
| `POST /api/logout` | Ends the session and clears both cookies. |

`result` is `created`, `updated`, `unchanged`, `conflict` (the id of another member), `withdrawn`, `rate_limited`, `invalid`, `invalid_type`, `too_long` or `server_error`.

Note record: `id`, `kind` (`page`, `site`, `element`, `text`), `page_key`, `document_id`, `clean_url`, `title`, `version`, `note`, `quote`, `target` (keys of section 5), `highlight` (Penciled record), `app`, `data`, `visibility`, `created_at`, `updated_at` (UTC). Rules: an older `updated_at` than the stored one gives `unchanged`. `clean_url` must be on an origin of the project. Limits: `note` 5,000 characters, `quote` 2,000, each `target` string 2,000, `highlight` 16 KB, `data` 8 KB; 300 new notes for each member and hour. A withdrawn note stays withdrawn.

Records of a host page (1.2.0):
- `app` (optional): the type of the record, for example `fomo.problem`. 1 to 64 characters: letters, digits, `.`, `_`, `-`; the first is a letter or a digit.
- `data` (optional): a JSON object, maximum 8,192 bytes as compact JSON. The hub stores and returns it, and does not read it. A page must treat it as untrusted text.
- `note` must hold readable text: the **Shared** tab shows `note` and ignores `app` and `data`.
- An update replaces the whole record. An update without `app` or `data` removes them.

Records off the board (1.3.0):
- `visibility` is `members` (the default: the record is on the board) or `app` (the record is off the board). `app` needs a non-empty `app`. Each other value gives `invalid`, field `visibility`.
- An update replaces `visibility` too. An update without it puts the record on the board.
- The **Shared** tab and the pins never show a record with `visibility` `app`.
- Off the board is not secret. Each member of the project can read these records with `app=`.
- The hub does not limit the number of records for each member and target. A page that wants one vote sends the changed vote with the id of the old one. A reader counts the newest record of each member and target, because two devices can make two records.
- The hub stores the role of the author at the time of the send (`sent_role`). A new record and an update by the author store it. An `unchanged` send does not change it. A client cannot set it.

Host page API: `pinz-members.js` sets `window.Pinz.member` after `GET /api/me` succeeds, and sets it to `null` when the session ends. Each change fires the event `pinz:member` on `window`. Since 1.3.0, `event.detail.reason` is `logout` (the member signed out), `expired` (the hub ended the session) or empty (a member is present). Before the first event, `Pinz.member` is undefined.

| Member | Meaning |
|---|---|
| `id`, `name`, `role` | The stable member id (a number, since 1.3.0; `null` with an older hub), the display name and the role. Two members can have the same name. Use the role to show or hide controls only. A server must check the proof. |
| `send({ note, app?, data?, page?, board?, id? })` | Sends one record. Gives `{ id, result }`. `page: false` sends kind `site`, without the page link. `board: false` (since 1.3.0) sends `visibility: 'app'`; the default is `true`. Give `board: false` again with each update. Give the same `id` for a retry, so that the hub makes no second record. |
| `notes(pageKey?, { app }?)` | The board of the project, or of one page. With `app` (a type or an array of types, since 1.3.0): the records of these types, on and off the board. |
| `withdraw(id)` | Since 1.3.0. The author removes a record. |
| `logout()` | Since 1.3.0. Ends the session on this device and clears the cookies, for all projects. Private notes stay. A failed call rejects, and the member stays signed in. |
| `proof()` | `{ proof, expires_at }`. |

A page that uses `board: false` must first check that `Pinz.member.withdraw` exists. Pinz 1.2.0 ignores `board` and puts the record on the board.

A failed call rejects with `{ code, field? }`: `network`, `unauthorized`, or a `result` or `error` word of the hub.

Status: `open`, `resolved` (the owner sets it), `accepted` or `rejected` (the project sets it, with a `reason` of up to 500 characters). An edit by the author does not change the status. The owner can reopen a note; this removes the reason.

Signed role proof: `base64url(JSON) + "." + base64url(HMAC-SHA-256("pinz-proof-v1." + first part, secret))`. The JSON has `id` (member id), `name`, `role`, `project` and `exp` (Unix time, 300 seconds after the answer). It has no token and no session value. A project copies `receiver/lib/proof.php` and calls `pinz_proof_check($proof, $secret, $project)`, which gives the claims or `null`. A proof stays valid until `exp`, also after a revoke or a change of the role.

Calls of a server script: the header `X-Pinz-Key` holds the `export` secret of the project. No `Origin`, session or `X-Pinz` header is necessary, and the answer has no CORS headers. A wrong secret, a missing secret and an unknown project all give `403 bad_key`. The hub compares the secret in constant time.

| Call | Result |
|---|---|
| `GET /api/export?project=&since=` | `{ project, records, next, more }`, maximum 500 records, in the order of the last change. `since` is the `next` of the last answer (a number, not a date); without it, the export starts at the first record. Repeat while `more` is true. |
| `POST /api/notes/status` | `{ project, id, status, reason? }`, `status` is `open`, `accepted` or `rejected`. `{ result }` is `updated` or `unchanged`. `404` for an unknown record, `410` for a withdrawn one, `422` for a bad field. |

An export record has the note record, `author`, `status`, `reason`, `received_at`, `member_id` (stable), `role`, `sent_role`, `visibility` and `withdrawn_at`. `role` is the role at the time of the export; a revoked member counts as `member`. `sent_role` is the role at the time of the send. The upgrade to database version 4 gave each old record the role that its author had then. `sent_role` is empty for a record that the 1.2.0 code wrote after a rollback. A withdrawn record keeps `visibility` and `sent_role`. The export has all records, on and off the board. A withdrawn or deleted record comes again without content and with `withdrawn_at`. A new record, an edit, a withdrawal and a change of the status give the record a new place at the end. A change of a role does not.

Widget rules:
- A note counts as unsent when no `sent` entry of this hub has its current `updatedAt`. A send does not change `updatedAt`. A withdrawn note never counts.
- For a `text` item, `note` is the comment of the highlight record.
- A message of the **Feedback** tab goes to the board as kind `page`. General feedback, and page feedback without the page URL, goes as kind `site`: `clean_url` is the site root; `page_key`, `title` and `target` are empty.
- When the form holds a local note as it is, the hub gets that note with its own id.
- A failed hub send keeps the draft and offers the next channel as a button. Pinz never sends there by itself. A `401` ends the member mode and keeps the draft.
- All text from the hub goes into the page as text. A link becomes an `href` only for `http(s)` on the origin of the site. `reason` is text too.

## 8. Inbox (parked, D1; members hub, D15)

On a members hub the same URL also has **Notes** (project filter, status, a filter for board notes or app records, delete, CSV) and **Members** (add, new link, revoke, role for each project).

`/pinz/inbox/` (HTML, server-rendered, every field escaped as plain text). Filters: status (open/resolved/all), page (exact `page_url` or text contains). Toggle status with `POST` + CSRF token. `GET /pinz/inbox/export.csv` with the current filters. CSV cells that start with `=`, `+`, `-`, `@`, tab or CR get a leading `'`. Every inbox route requires auth (D10).

## 9. Exports in the widget

- **JSON backup** (lossless, versioned): `{ "format": "pinz-backup", "version": 1, "exportedAt", "site", "items": [...], "highlights": [ { "documentId", "annotations": [native Penciled annotations] } ] }`. Restore merges by id; for the same id, the record with the newer `updatedAt` wins.
- **W3C export** for text annotations through Penciled `toW3C`; import accepts it through `fromW3C`.
- **Email** of the list: current scope and search, like CSV. Subject `[site title or host] Feedback ({n})`; body is plain text, one block per item (page title, clean URL, kind and status, quote or element label, note). Over 1,800 characters of URL, the widget downloads the CSV and opens the email with whole items that fit plus a line that names the file. Code: `src/mail.js`.
- **CSV** (review and handoff): `id, kind, status, created, updated, page_url, page_title, quote, note, element_label, selector, target_state`. UTF-8 with BOM, RFC 4180 quoting, formula neutralization as in section 8.
- Menu order: **Download CSV**, **Email**, **JSON backup**, restore, then Markdown copy, W3C and imports.
- **Markdown copy** of the list, and **Copy with context** for one item (plus `mailto:` when `data-email` is set).
- **Legacy CSV import** of the pilot's dev notes (`id, created, url, title, comment, selection, viewport, status, selector`). Each row becomes a `page` item with the same `id`. An existing id is kept unchanged (no duplicate, no overwrite). Only `http(s)` URLs are accepted.

## 10. Measurements to report

Gzip and raw sizes of `pinz.js`, `pinz-list.js`, `pinz-annotate.js`, `pinz-members.js`, the shared chunks, `penciled.css`; browser names and versions tested; upstream limitations found.

Size budget of `pinz.js`: **14,000 B with `gzip -9`** (owner decision 2026-12-23; before: 12 kB).
