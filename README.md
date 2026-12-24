# <img src="site/img/pinz-icon.svg" alt="" width="36" height="36" align="top"> Pinz

**Guide and live demo:** https://pax.github.io/pinz/ (screenshots, a tour, install steps). The same guide in Markdown: [`docs/guide.md`](docs/guide.md). A short guide for visitors, in English and Romanian: [`docs/quick-guide.md`](docs/quick-guide.md).

![Pinz tour: open the launcher, highlight text, add a note, note an element, search All notes](site/media/tour.gif)

Pinz is a self-hosted JavaScript widget for sites that want general feedback and page annotations.
A visitor can send feedback to the site owner without an account. The same visitor can keep highlights and notes in the browser. The two actions are separate.

- **Launcher**: a round pin button with a count of the open notes of the page. The first click also turns on **Highlight text** (switch in the panel header; it stays on for the browser tab). Before that, Pinz only paints stored highlights and never opens the text toolbar.
- **Feedback** (last tab): a short form (general feedback or this page). It opens the visitor's email app with the text filled in, or sends it to a Google Form of the site owner (`data-gform`, experimental). Pinz needs no server part.
- **Notes and highlights**: private, stored in the visitor's browser (IndexedDB). They never leave the browser unless the visitor sends one.
- **This page**: private page and element notes. A noted element gets a dashed outline and a pin that opens its note.
- **Shared** (optional, members only): a board where the members of a review group see the notes that each one sends. It needs a members hub (`data-members`).
- **All notes**: one list for the page or the whole site, with search and jump back to the target. **Send / Save** has Email, Download CSV, JSON backup and restore, Markdown and W3C.

Text highlights use [Penciled](https://github.com/marcellosso/penciled) 0.5.3 (MIT). Design decisions are in `docs/spec.md`. Test results are in `docs/verification.md`.

## Quick start (local demo)

Needs Node (tested with 22). No other runtime.

```
npm install
npm start          # builds build/, then serves the demo at http://127.0.0.1:8787/
```

The demo has six pages: home, about, two `?dataset=` variants of a dynamic table (shuffle, remove row, duplicate link), a link list, a form page, and a page with `data-annotate="false"`.

Other commands:

| Command | What |
| --- | --- |
| `npm run build` | Build to `build/` (dev output, not in git) with esbuild. |
| `npm run release -- <x.y.z>` | Release: checks, tests, version, `dist/`, commit and tag. No push. See Versions. |
| `npm test` | Node unit tests. |
| `npm run test:e2e` | Playwright acceptance checks on Chromium, WebKit and Firefox. Install browsers first: `npx playwright install chromium webkit firefox`. The members tests also need PHP 8.1+ with PDO SQLite. |

## Install from the CDN

Load Pinz from jsDelivr, from a git tag. Pick one of two forms:

- **Major version** (`@1`): the site gets each 1.x release without a change. Use it for sites that the Pinz owner runs.
- **Exact version** (`@v1.0.0`): the site changes only when its owner changes the URL. Use it for other people's sites, and when you want SRI.

```html
<script src="https://cdn.jsdelivr.net/gh/pax/pinz@1/dist/pinz.js" defer
  data-site="ins"
  data-email="feedback@example.org"
  data-root="#main"
  data-query-keys="dataset"
  data-lang="ro"
  data-version="2026-12-06"></script>
```

Never use `@latest`: it would also take the next major version, which can break the site.

The compatibility promise of a major version: a 1.x release keeps the stored data and its keys, every `data-*` attribute with its meaning, and the `window.Pinz` functions. A change that breaks one of these is version 2.0.0, and each site then changes `@1` to `@2`. UI changes, new options and fixes come in 1.x.

How fast an update arrives with `@1`: the release purges the jsDelivr copy, so new visitors get the new version at once. A browser keeps its copy of `pinz.js` for up to 7 days. Pinz loads its other files (`pinz-list.js`, `pinz-annotate.js`, `pinz-markers.js`, `pinz-members.js`, `chunk-*.js`, `penciled.css`) from the exact tag of the `pinz.js` that runs, so an old copy and a new release never mix.

Optional: Subresource Integrity (SRI) for `pinz.js`. Compute the hash, then add `integrity` and `crossorigin="anonymous"` to the tag:

```
openssl dgst -sha384 -binary dist/pinz.js | openssl base64 -A
```

```html
<script src="https://cdn.jsdelivr.net/gh/pax/pinz@v1.0.0/dist/pinz.js" defer
  integrity="sha384-HASH" crossorigin="anonymous" data-site="ins"></script>
```

SRI works only with an exact version: the hash matches one file. It covers only `pinz.js`. The browser does not check the lazy files. Only the exact version pins them.

## Self-host

Copy `dist/*` (all files, including `chunk-*.js`, `penciled.css` and `licenses/`) to one folder of your site, for example `/pinz/`. Use the same `<script>` tag with `src="/pinz/pinz.js"`.

> [!WARNING]
> **Do not change `data-site` or `data-root` after launch.** Both are part of the stored key of each highlight and note (`pinz:{site}:{pageKey}:{rootId}`). A change orphans the notes of all visitors. They stay in the browser, but Pinz no longer finds them. Choose both values before the first visitor uses Pinz.

The script tag for a self-hosted copy:

```html
<script src="/pinz/pinz.js" defer
  data-site="ins"
  data-email="feedback@example.org"
  data-root="#main"
  data-query-keys="dataset"
  data-lang="ro"
  data-version="2026-12-06"></script>
```

## Config reference

Set values as `data-*` attributes on the script tag, or in `window.PinzConfig` before the script runs. Attributes win.

| Attribute | Required | Meaning |
| --- | --- | --- |
| `data-site` | yes | Site key. Scopes all local data. Do not change it after launch (see the warning above). |
| `data-endpoint` | no | Parked. URL for a feedback `POST` to the parked receiver (see below). Not used in v1. |
| `data-gform` | no | Pre-filled link of a Google Form: **Send** goes to the form (see "Send feedback to a Google Form"). Used when `data-endpoint` is not set. A bad link gives a console warning and the email handoff. |
| `data-email` | no | Recipient of the email handoff (**Feedback** and **Email** in All notes). Without it, the email opens with no recipient and the visitor fills it in. |
| `data-members` | no | Origin of a members hub, for example `https://pinz.example.org` (see "Members hub"). `https` only, except `127.0.0.1` and `localhost`. `data-site` must be the project name in the hub config. The extension ignores it. |
| `data-root` | no | CSS selector of the content root for highlights. Default `main`, else `body`. Do not change it after launch (see the warning above). |
| `data-annotate` | no | `false` turns text highlights off. All notes, notes and exports still work. A page can also set `data-pinz-annotate="false"` on the root. |
| `data-markers` | no | `false` turns off the outline and the pin on noted elements. |
| `data-query-keys` | no | Comma list of query parameters that identify a page (example `dataset`). Other parameters are dropped from the page key and the saved link. |
| `data-lang` | no | `en` or `ro`. Default: `<html lang>`, else `en`. |
| `data-version` | no | Content or build version of the site, stored with each item and submission. It is not the Pinz version. |
| `data-credit` | no | `false` hides the small "Pinz" link in the panel footer. |
| `data-colors` | no | Comma list of `name` or `name:#hex` for the highlight colors. |
| `data-read-only` | no | `true`: show highlights, allow no change. |

`PinzConfig` also takes two functions: `pageKey(location)` and `routeKey(location)` (for hash-routed apps). Global API: `window.Pinz = { open(tab?), close(), refresh(), version }`, and `Pinz.member` for a member of a hub (see "Members hub"). Call `Pinz.refresh()` after a client-side route change that Pinz cannot see.

## Versions

- `window.Pinz.version` is the Pinz release (for example `1.0.0`).
- `data-version` is the version of the content of your site. It is a different thing.
- To update a site on `@1`: nothing to do for 1.x. For 2.0.0, change `@1` to `@2`. On an exact version: change the version string (for example `@v1.0.0` to the new tag). Self-hosted: copy the new `dist/`.
- Changes of each version: [`CHANGELOG.md`](CHANGELOG.md).
- A release is made with `npm run release -- <x.y.z>`. It needs a clean tree and a `## <x.y.z>` section in the changelog. It runs all tests, builds `dist/`, commits and tags. It does not push. After the push, purge the major alias with the command that the script prints. `dist/` is tracked in git, because jsDelivr serves only files that are in git at the tag.

## Email handoff

The visitor shares notes in three ways: **Download CSV**, **Email** (a `mailto:` link with the subject `[site] Feedback: N notes` and the list as plain text), or **JSON backup** (to restore later). When the email text is over 1,800 characters, Pinz first downloads the CSV. Then it opens the email with as many whole items as fit and a line that asks the visitor to attach the file.

## Browser extension (preview)

The extension runs Pinz on any site (Chromium: Chrome, Edge, Brave). Notes live in the extension, not in the page. It is a preview: no store listing.

1. Run `npm run build:ext`. The build writes the unpacked extension to `build-ext/extension/`.
2. Open `chrome://extensions`. Turn on **Developer mode**.
3. Click **Load unpacked** and choose `build-ext/extension/`.
4. Open a web page. Click the Pinz button in the toolbar. Chrome asks for access to that site. Allow it.
5. Pinz now loads on each page of that site. Click the button again to turn Pinz off for the site.

Differences from the embed:
- The site key is the host (for example `en.wikipedia.org`). The page key keeps all query parameters, except `utm_*`, `fbclid`, `gclid`, `mc_eid` and `ref`.
- There is no **Feedback** tab: the extension has no email or endpoint.
- Notes do not sync between devices and do not move between the embed and the extension.

## Receiver (parked)

A PHP receiver and inbox exist in `receiver/`. The owner parked them on 2026-12-06: v1 is JavaScript only. Setup and tests are in `receiver/README.md`. The widget still posts to `data-endpoint` when it is set, but v1 does not test or support that path. Its browser tests are in `tests/e2e/parked/`. The members hub uses the same folder and has its own tests (`php receiver/tests/run.php`, and `tests/e2e/b11-members.spec.js`, which needs `php` on the machine).

## Members hub

A members hub lets a small review group share notes. It is optional and it is a PHP program that you host (`receiver/`, install steps in `receiver/README.md`). It runs on DreamHost with PHP 8.4 since 2026-12-23.

- The owner adds a member on the hub and gives that person a personal link. A click on the link signs in this browser. There is no password and no e-mail address.
- A member sees the **Shared** tab: the notes of this page or of all pages of the site, with the name of each author. A shared element note has a pin on the page.
- **Send my notes (n)** sends the notes that the hub does not have yet, or that changed after the last send. The **Feedback** form also goes to the board.
- A member can withdraw an own note. Only the owner marks a note as resolved. A project can accept or reject a note from its own server script.
- One hub serves several sites of one domain (for example `*.example.org`). Each site shows its own board.

Forms of the site (since 1.2.0): a page can send its own records to the board. The event `pinz:member` fires when a member signs in or out.

```js
function ready() {
  const m = window.Pinz?.member; // null or undefined for a visitor
  showMyForm(!!m);
}
addEventListener('pinz:member', ready);
ready();

// In the submit handler of the form. Keep the id for a retry.
await Pinz.member.send({ id, note: 'Wrong date: 12 May', app: 'mysite.problem', data: { event_id: 42 } });
```

A record can also stay off the board (since 1.3.0), for example a vote of an editor on a suggestion. The **Shared** tab does not show it. Each member of the project can still read it.

```js
if (Pinz.member.withdraw) { // 1.2.0 has no `withdraw`, and it ignores `board`
  await Pinz.member.send({ id, note: 'Vote: accept', app: 'mysite.vote', data: { target: 42 }, board: false });
  const votes = await Pinz.member.notes(undefined, { app: 'mysite.vote' });
  await Pinz.member.withdraw(id); // only the author
}
```

`note` is the text that members see. `data` is a JSON object of up to 8 KB for your own code. All members can read it. The full contract is in `docs/spec.md`, section 7a. It also has roles, a signed role proof for your server, and an export.

Cookies and browsers:
- The hub sets two cookies for 180 days: the session cookie (on the hub only, scripts cannot read it) and the marker `pinz_m=1` on the common domain. Pinz reads only the marker.
- The hub and the sites must share one domain, so that the cookies are first-party. A hub on another domain does not work.
- A member who clears the cookies, or uses another browser or a private window, opens the personal link again.
- If the site has a Content Security Policy, add `connect-src https://pinz.example.org`.
- Tested on real HTTPS sites with the Playwright builds of Chromium, WebKit and Firefox (2026-12-23). The Safari app itself is not tested.

## Send feedback to a Google Form

Use this when you want feedback in a sheet, with no server and no API key.

1. Make a Google Form with three long-answer questions: **Message**, **Page**, **Details**. Add other questions if you want (for example a hidden **Source**).
2. In the form settings, set: no sign-in required, and do not collect email addresses.
3. Click **Get pre-filled link**. Type the answer `MESSAGE` in the Message question, `PAGE` in Page and `DETAILS` in Details. A question with any other answer (for example `pinz-demo` in Source) is sent with that fixed answer.
4. Click **Get link** and copy the long link. It starts with `https://docs.google.com/forms/d/e/`. Short `forms.gle` links do not work.
5. Set it on the script tag: `data-gform="https://docs.google.com/forms/d/e/…/viewform?usp=pp_url&entry.1=MESSAGE&…"`.

`MESSAGE` is required. `PAGE` gets the page title and link. `DETAILS` gets lines such as `site`, `scope`, `quote`, `element`, `version`, `reply` (the email of the visitor), `pinz` and `submission`. Without a `PAGE` question, the page line goes into `DETAILS`.

Limits:

- The browser cannot read the answer of Google. Pinz shows "Thank you" when the request leaves the browser. It cannot confirm that Google saved the answer. Check the response sheet after you set up the form.
- The form has no spam protection. Pinz has only a hidden honeypot field.
- If your site has a Content Security Policy, add `connect-src https://docs.google.com`.
- The data goes to Google. The visitor sees the line "Pinz sends this to a Google Form of the site owner."
- If the request fails (no network, blocked), the visitor sees an error and an **Open email** button. The button opens the same text in the email app.
- Google does not document this use of `formResponse`. It has worked for many years, but it can change.

## Privacy model

- Private notes and highlights stay in the visitor's browser (IndexedDB, database `pinz`). Saving them sends no request. The browser test checks this.
- Pinz sends data only when the visitor presses **Send** or **Email**, and only to the channel the site set: the email app, a Google Form or an endpoint. The form shows the page link, quote or element that go with the message. The visitor can remove each one.
- A sent item is a snapshot. The private item stays in the browser. The private note of a highlight is never part of a submission to email, a Google Form or an endpoint.
- With a members hub, the rules are different for a member. **Send my notes** and the **Send** of the **Feedback** form publish to the hub. All members then see the note, the quote, the comment of a highlight, the page link and the display name. The text beside each send button says this. Nothing goes to the hub without a click.
- A visitor without a member link causes no request to the hub.
- **Withdraw** removes the content of a note from the hub. It cannot remove what another member already read or copied. **Forget me on this device** ends the session in this browser; the sent notes stay on the board.
- Each script on the site can read the board and send as the member who is signed in. Use a hub only for sites that you trust.
- The feedback draft is kept in `localStorage`.
- Saved page links drop credentials and query parameters that are not in `data-query-keys`.
- Restoring a JSON backup merges by item id. A record deleted after the backup returns on restore (no tombstones yet).

## Licence and credit

Pinz is licensed under the [Apache License 2.0](LICENSE). Commercial use is allowed. When you redistribute Pinz (also the built files), keep the [`NOTICE`](NOTICE) file and the licence text. The bundled libraries (Penciled and Floating UI, both MIT) have their licences in `dist/licenses/`.

Text highlights use [Penciled](https://github.com/marcellosso/penciled) ([penciled.org](https://penciled.org)) by Marcel Losso, under the MIT License, Copyright (c) 2026 Marcel Losso. Pinz bundles Penciled 0.5.3; its licence text is [`dist/licenses/penciled.LICENSE`](dist/licenses/penciled.LICENSE). Pinz also bundles [Floating UI](https://floating-ui.com) (MIT, Copyright (c) 2021-present Floating UI contributors).

The panel footer shows a small "Pinz" link to the short guide for visitors, [`docs/quick-guide.md`](docs/quick-guide.md) on GitHub. When the Pinz language is Romanian, the link goes to the Romanian part (`#ro`). It is a courtesy, not a licence duty. Set `data-credit="false"` (or `PinzConfig.credit = false`) to hide it.

## Known limits

See `docs/verification.md` (upstream limits of Penciled, browser notes) and `docs/backlog.md` (later work: row bookmarks, extension, bookmarklet, sharing links, publisher-content editing).

---

## Origin notes (kept from the first draft)

Lightweight js snippet to allow self-hosted site adnotation / feedback tool.

## Init notes
- as per ins.gov2.ro experiment each page can get a note, render list of notes, export as csv, or email. 
  Saved in browser memory.
- could also attach to page elements, by css/xpath, so more notes per page
- pages can change, what can we do? Is there a last update flag? 
  Compare content version hash? Some site authors could provide a version tag? For projects in development
- extra
    - if page contains list, possible to bookmark elements of list?
    - what if we would allow text/content edit and save changes?
    - one can also share a specific note, with compressed comments?
    - should we also build a browser extension? Bookmarklet wouldn't do, or would it? it wouldn't work between pages.

## Misc notes / See also
- https://github.com/farukak/web-remainder
- https://github.com/marcellosso/penciled / penciled.org
- [Local Web Feedback Widget Tools](docs/reference/Local Web Feedback Widget Tools.md) – Gemini research
- ins.gov2.ro 'dev notes'
    - see commit `87d5a5d` on github.com/gov2-ro/tempo-ins-dump ~/devbox/gov2/tempo-ins-dump
    - or git log --oneline -- app/static/notes.html for the commit;
    - or grep docs/activity-history.md for "DP-04" or "dev notes" for the log entry

### Naming
Codename: pinz.
pwinz, wpins, leaf, igor