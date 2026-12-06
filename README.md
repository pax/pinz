# Pinz

Pinz is a self-hosted JavaScript widget for sites that want general feedback and page annotations.
A visitor can send feedback to the site owner without an account. The same visitor can keep highlights and notes in the browser. The two actions are separate.

- **Launcher**: a round pin button with a count of the open notes of the page. The first click also turns on **Highlight text** (switch in the panel header; it stays on for the browser tab). Before that, Pinz only paints stored highlights and never opens the text toolbar.
- **Feedback**: a short form (general feedback or this page). It opens the visitor's email app with the text filled in. v1 is JavaScript only: there is no server part.
- **Notes and highlights**: private, stored in the visitor's browser (IndexedDB). They never leave the browser unless the visitor sends one.
- **This page**: private page and element notes. A noted element gets a dashed outline and a pin that opens its note.
- **All notes**: one list for the page or the whole site, with search, jump back to the target, **Download CSV**, **Email**, JSON backup and restore, Markdown.

Text highlights use [Penciled](https://github.com/marcellosso/penciled) 0.5.3 (MIT). Design decisions are in `docs/spec.md`. Test results are in `docs/verification.md`.

## Quick start (local demo)

Needs Node (tested with 22). No other runtime.

```
npm install
npm start          # builds dist/, then serves the demo at http://127.0.0.1:8787/
```

The demo has six pages: home, about, two `?dataset=` variants of a dynamic table (shuffle, remove row, duplicate link), a link list, a form page, and a page with `data-annotate="false"`.

Other commands:

| Command | What |
| --- | --- |
| `npm run build` | Build `dist/` with esbuild. |
| `npm test` | Node unit tests. |
| `npm run test:e2e` | Playwright acceptance checks on Chromium, WebKit and Firefox. Install browsers first: `npx playwright install chromium webkit firefox`. |

## Embed

Copy `dist/*` (all files, including `chunk-*.js`, `penciled.css` and `licenses/`) to one folder of your site, for example `/pinz/`. Pinz loads its other files from the folder of `pinz.js`.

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
| `data-site` | yes | Site key. Scopes all local data. |
| `data-endpoint` | no | Parked. URL for a feedback `POST` to the parked receiver (see below). Not used in v1. |
| `data-email` | no | Recipient of the email handoff (**Feedback** and **Email** in All notes). Without it, the email opens with no recipient and the visitor fills it in. |
| `data-root` | no | CSS selector of the content root for highlights. Default `main`, else `body`. |
| `data-annotate` | no | `false` turns text highlights off. All notes, notes and exports still work. A page can also set `data-pinz-annotate="false"` on the root. |
| `data-markers` | no | `false` turns off the outline and the pin on noted elements. |
| `data-query-keys` | no | Comma list of query parameters that identify a page (example `dataset`). Other parameters are dropped from the page key and the saved link. |
| `data-lang` | no | `en` or `ro`. Default: `<html lang>`, else `en`. |
| `data-version` | no | Content or build version, stored with each item and submission. |
| `data-colors` | no | Comma list of `name` or `name:#hex` for the highlight colors. |
| `data-read-only` | no | `true`: show highlights, allow no change. |

`PinzConfig` also takes two functions: `pageKey(location)` and `routeKey(location)` (for hash-routed apps). Global API: `window.Pinz = { open(tab?), close(), refresh(), version }`. Call `Pinz.refresh()` after a client-side route change that Pinz cannot see.

## Email handoff

The visitor shares notes in three ways: **Download CSV**, **Email** (a `mailto:` link with the subject `[site] Feedback: N notes` and the list as plain text), or **JSON backup** (to restore later). When the email text is over 1,800 characters, Pinz first downloads the CSV. Then it opens the email with as many whole items as fit and a line that asks the visitor to attach the file.

## Receiver (parked)

A PHP receiver and inbox exist in `receiver/`. The owner parked them on 2026-12-06: v1 is JavaScript only. Setup and tests are in `receiver/README.md`. The widget still posts to `data-endpoint` when it is set, but v1 does not test or support that path. Its browser tests are in `tests/e2e/parked/`.

## Privacy model

- Private notes and highlights stay in the visitor's browser (IndexedDB, database `pinz`). Saving them sends no request. The browser test checks this.
- Pinz sends no data. The visitor presses **Open email** or **Email** and sends the message from the email app. The form shows the page link, quote or element that go with the message. The visitor can remove each one.
- A sent item is a snapshot. The private item stays in the browser. The private note of a highlight is never part of a submission.
- The feedback draft is kept in `localStorage`.
- Saved page links drop credentials and query parameters that are not in `data-query-keys`.
- Restoring a JSON backup merges by item id. A record deleted after the backup returns on restore (no tombstones yet).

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