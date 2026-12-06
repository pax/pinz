# B2 — Widget core: build, page identity, feedback form, local notes, element picker

Read first: `docs/implementation-handoff.md`, `docs/spec.md` (all of it). The spec is the contract. Reference for the existing pilot behavior (read only, do not edit): `/Users/pax/devbox/gov2/tempo-ins-dump/app/static/js/dev-notes.js` and `notes-page.js`.

## Goal
A single-script-tag widget (`dist/pinz.js`) that sends general and page feedback, keeps local page and element notes in IndexedDB, and has an explicit element picker. Text highlights (Penciled), the cross-page list, and the exports are brief B3; leave clean extension points for them.

## Tasks
1. `package.json` (private, `"type": "module"`), devDependencies: `esbuild`, `penciled` at exactly `0.5.3`, `@playwright/test`. Scripts: `build`, `start`, `test:e2e` (placeholder for B4). `scripts/build.mjs` builds `dist/pinz.js` (IIFE, minified, target es2020) from `src/main.js`. Prepare the second entry `src/annotate/index.js` → `dist/pinz-annotate.js` (ESM) as a stub that B3 fills. Copy `node_modules/penciled/dist/styles.css` to `dist/penciled.css` and the licenses of penciled and @floating-ui/dom (and its deps) to `dist/licenses/`. `legalComments: 'linked'` or `'eof'`.
2. `scripts/start.sh` / `npm start`: build, then `php -S 127.0.0.1:8787 -t demo receiver/router.php`. Agent B1 writes `receiver/router.php` in parallel; if it is not there yet, keep the command and test the widget with a static server, then retest when it exists.
3. `src/config.js`: read the script attributes and `window.PinzConfig` (spec section 3). `src/identity.js`: `cleanUrl`, `pageKey`, `rootId`, `documentId` (spec section 4). Unit-test these with plain Node (`node --test`), including `?dataset=POP105A` vs `?devnotes=1`, credentials in the URL, hash routes.
4. `src/store.js`: IndexedDB wrapper for both stores in spec section 6 (B3 uses `highlights`; create it now so the schema version stays 1). Per-record put/delete. List by site and by pageKey.
5. `src/ui/`: Shadow DOM host, a launcher button (bottom-right, keyboard reachable), and a panel with two tabs now: **Send feedback** and **Notes on this page** (B3 adds **My annotations**). Accessible: `role="dialog"`, labelled controls, focus moves into the panel and back to the launcher, `Escape` closes. Strings in `src/i18n.js` (en, ro).
6. **Send feedback** (handoff table, spec section 7): choice **General feedback** / **This page**; message; optional reply email; a visible summary of page URL and any attached quote or element label, each removable before sending. Show the receipt only after a 2xx response. Keep the draft on failure and show the error. A retry reuses the same `submission_id` until a receipt arrives. Export a function `openFeedback({ quote, element, message })` for B3 and the notes. No endpoint → offer `mailto:` with the same text when `data-email` is set; else hide the tab.
7. **Notes on this page**: add a page note; add an element note through the picker; edit; delete; toggle open/done; **Send** opens the feedback form with a snapshot of the note text and its context (the item stays private and editable; record the receipt in `item.sent`). Several notes per page.
8. `src/picker.js` (spec section 5, handoff "Pick an element"): explicit pick mode with an outline overlay and a short instruction bar. Capture-phase listeners stop `click`, `pointerdown/up`, `mousedown/up`, `touchstart/end`, `submit` and `keydown` from reaching the page while picking, so links and form controls do not act. Keyboard: start at the focused element (or the content root); arrow Up = parent, Down = first child, Left/Right = siblings; `Enter` picks; `Escape` cancels. Announce the current element label in a live region. Remove all listeners on close. Ignore the Pinz host itself.
9. `src/target.js`: build the evidence and resolve it exactly by the rules in spec section 5. Unit-test the resolver against jsdom-free fixtures if you can (a tiny DOM via Playwright later is fine; at minimum, write the cases down for B4). For a note whose target resolves, the note row has **Show** (scroll into view + brief outline). Otherwise show **Target not found** / **Target ambiguous** with the saved label, and **Reattach** (opens the picker).
10. Navigation (D8): wrap `history.pushState`/`replaceState`, listen for `popstate`/`hashchange`; recompute identity; refresh the notes tab. Emit an internal event so B3 can reinitialize Penciled.
11. Demo pages in `demo/` (enough for your own checks; B4 extends them): `index.html`, `about.html`, `dataset.html` that reads `?dataset=` and renders a table with a **Shuffle rows** button and links per row, and a page with a form and links. Each page includes the script tag from spec section 3 with `data-site="demo"`.

## Constraints
- Vanilla JS, no runtime dependencies other than Penciled (B3). Keep `dist/pinz.js` small; report its gzip size. A budget guide: under 20 kB gzip without Penciled.
- Do not write in `receiver/` (agent B1 owns it).
- Stop and ask if a step needs a change to `docs/spec.md` (contracts, data model, decisions). Record smaller choices in your report.
- No git commits.

## Done when
- `npm run build` works and `npm start` serves the demo; you checked the flows by hand in a browser (Playwright script or the Chrome tools) and listed what you checked.
- `node --test` passes for identity (and target, if testable in Node).
- Backlog and activity-log entries are written (rules in `~/.claude/CLAUDE.md`, "Process notes"). Report in `docs/reports/B2-report.md`: built, measured (sizes), assumed, open issues, extension points for B3.
