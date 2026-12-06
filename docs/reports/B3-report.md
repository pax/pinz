# B3 report — Penciled integration, My annotations, exports

## Follow-up (Opus decision, 2026-12-06): list on every page
My annotations, exports, backup and the D7 jump now work on every page, also with `data-annotate="false"` and without `CSS.highlights`.
- `pinz.js` registers the tab (id and label). It loads `pinz-list.js` on the first open of the tab, or at init when `sessionStorage['pinz.focus']` is set.
- `pinz-list.js` (entry `src/annotate/list-entry.js`): tab, exports, imports, D7 jump (text and element). A text item asks `Pinz.annotate` and retries for 3 s.
- `pinz-annotate.js` (entry `src/annotate/index.js`): Penciled, item sync, restart on navigation. It sets `Pinz.annotate = { an, settled, reinit }`. `main.js` loads it only when annotation is on and `CSS.highlights` exists.
- W3C export and import load the Penciled helpers with `import('penciled')` on click (they share a module with the engine).
- `build.mjs`: one esbuild call with `splitting: true`, `chunkNames: 'chunk-[hash]'`. `receiver/router.php` is unchanged: its pattern already serves `chunk-*.js`.
- `data-colors`: `name` or `name:#hex` (`{name, light: hex}` for Penciled). Spec D2, section 2 and the section 3 row are updated.
- Upstream limitation 1 below (custom colors) is solved on the Pinz side by `name:#hex`.

## Built
- `src/annotate/index.js`: Penciled start (`annotate(root, …)`), storage adapter, item sync, restart on `pinz:navigate`, cross-page jump (D7).
- `src/annotate/storage.js`: adapter with `load/create/update/delete/save`. `save` diffs one document.
- `src/annotate/list.js`: tab **My annotations**.
- `src/annotate/data.js` (backup, legacy import, exports, search), `csv.js`, `strings.js` (en, ro; Penciled labels).
- `src/ui/notes.js`: inline two-step delete (**Delete**, **Confirm delete** or **Cancel**). Same pattern in My annotations. No `confirm()` is left.
- Tests: `tests/unit/csv.test.js`, `data.test.js`, `storage.test.js`. `npm test`: 23 pass (8 are from B2).

Penciled options: `documentId` (spec section 4), IndexedDB adapter, `saveDelay: 0`, colors (five defaults or `data-colors`; ro labels for the five), `readOnly`, `noteIndicator: 'underline'`, `notePreview: 'hover'`, `theme: 'auto'`, `labels` (en, ro), actions `highlight, note, copy, remove` and **Send feedback about this text** (only when an endpoint or email exists). The action calls `openFeedback({ quote, itemId })`. The quote is collapsed to single spaces.

List: scope **This page** / **Whole site**, search (all words in note, quote, title, URL, element label), per item kind, status, edit, delete, go or open page, **Copy with context**, `mailto:` link when `data-email` is set. Exports: CSV (shown items), Markdown copy (shown items), JSON backup and restore, W3C export and import, legacy dev-notes CSV import.

## Hook changes outside `src/annotate/` (as the brief allows)
- `src/main.js`: registers the list tab, loads `pinz-list.js` lazily and `pinz-annotate.js` only with `CSS.highlights` (see the follow-up above).
- `src/i18n.js`: `delConfirm` replaced by `confirmDel`; added `tabList`, `errLoad`.
- `docs/spec.md`: D2, section 2, section 3 (`data-colors`), section 10 edited on the coordinator's request. No change in `store.js` or `receiver/`.

## Sizes (`npm run build`; gzip -9; after the follow-up)
| File | Raw | Gzip | Loaded |
|---|---|---|---|
| `dist/pinz.js` | 26,824 B | 10,279 B | every page |
| `dist/pinz-list.js` | 11,368 B | 4,793 B | first open of the list tab, or a pending jump |
| `dist/chunk-L33GHCJK.js` (shared by list and annotate: dom, data, strings, target, picker helpers) | 8,921 B | 3,847 B | with either |
| `dist/pinz-annotate.js` | 2,533 B | 1,361 B | annotation on and `CSS.highlights` |
| `dist/chunk-TSSTFIJC.js` (Penciled engine and UI, floating-ui) | 38,097 B | 15,993 B | with annotate, or on a W3C click |
| `dist/chunk-C2OJXBDT.js` (W3C import stub) | 103 B | 128 B | on a W3C click |
| `dist/penciled.css` | 8,563 B | 2,609 B | with annotate |

Totals: list path 20.3 kB raw, 8.6 kB gzip (without `pinz.js`). Annotate path 49.5 kB raw, 21.2 kB gzip plus the CSS. Before the split: `pinz-annotate.js` 60,313 B raw, 24,065 B gzip.

## Checked (Chromium 159 headless, Playwright 1.65.2; scripts in the session scratchpad, not in the repo; `npm start`-equivalent server with a temporary receiver config outside the repo)
76 checks, all pass, in five scripts (re-run after the follow-up):
- Highlights: with and without a note; recolor; copy action present; remove; reload restores them; text change nearby keeps them; removing the quoted passage leaves the item in the list with **Text not found** and the quote; no `POST` during all private actions (listed requests, one full run with zero POST).
- Feedback from selection: from an existing highlight and from a fresh selection, the form shows the quote and offers to remove it; the POST holds the quote and message, not the private note; the item records the receipt (**Sent 1 time**).
- List: scope switch; search by note, label, URL and quote; edit a text note on another page (direct IndexedDB) and on this page (through Penciled `update`; Penciled shows it); status toggle; two-step delete (focus moves to **Confirm delete**; **Cancel** keeps the item); delete from the list unpaints; removal in Penciled removes the item.
- Jumps: same page (**Go to it**, element flash, panel closes); other page for a text item (the highlight is focused, `pinz.focus` is cleared) and an element item (flash). Element note still resolves after **Shuffle rows**.
- Navigation: `pushState` to another `?dataset=` restarts Penciled with the other document; `history.back()` brings the first highlights back.
- Backup: download, restore in a fresh context (4 items, highlights re-anchored on the open page, **Go to it** works); second restore adds nothing (6 kept); wrong file is refused.
- W3C: export, import in a fresh context (highlights painted), re-import adds no duplicate.
- Legacy CSV (BOM, CRLF, multiline quoted cell, two rows): 2 imported; second import: 0 imported, 2 duplicates.
- Exports: CSV file content and header; Markdown and **Copy with context** read back from the clipboard; `mailto:` link.
- Variants: no `CSS.highlights` (no `penciled.css`, notice, stored highlight listed and editable, page and element notes work); Romanian (`<html lang="ro">`) toolbar and list; `data-read-only` (toolbar: copy and feedback only; list hides Edit and Delete for highlights); `data-colors`; `data-pinz-annotate="false"` on the root (no toolbar, list remains); `data-annotate="false"` (no Penciled file and no CSS requested; the list tab opens and loads `pinz-list.js` only on first use; element note, legacy import twice with a duplicate, backup download, W3C export (helpers load on click), D7 element jump from another page all work). No `CSS.highlights`: `pinz-annotate.js` and `penciled.css` are not requested (checked with `page.on('request')`). `data-colors="yellow,teal:#2aa198"`: the teal swatch and highlight work without page CSS.

## Assumed
- A text item has its own random id and is found by `documentId` + `annotationId`.
- The element and text state (resolved, **Target not found**, **Text not found**) is computed only for the page that is open. Other pages show no state.
- W3C import uses `target.source` (an http or https URL) to pick the page, and the current root id for the `documentId`. A source that is missing or not http(s) maps to the current page.
- A list message (restore, import, copy) shows for 5 seconds, also over a redraw.
- The Penciled toolbar stays in `document.body` (spec D5). Its CSS loads on the page, not in the shadow root.
- The panel scrolls as one block; the list has no own scroll area.

## Not checked
- WebKit, Firefox (not installed), real touch devices, screen readers, Penciled keyboard shortcuts (`Alt+A`, `Alt+[`, `Alt+]`) with the Pinz panel open, dark theme of the new list, very large lists (no virtualization).

## Upstream Penciled limitations (penciled 0.5.3)
1. A custom color needs a CSS variable `--penciled-NAME` or a `light` value. Pinz passes `light` for `name:#hex`.
2. The quote and the offsets use whitespace-collapsed text. Line breaks of a selection do not survive in the list or in the feedback quote.
3. `meta` can only be set in `create` or `update` calls. Pinz does not need it, because status lives on the Pinz item.
4. `focus(id)` scrolls smoothly and opens the toolbar. There is no option for a quiet jump.
5. The `orphan` event does not give the list its state on closed pages. Pinz decides with `getRange()` on the open page only.
6. When a storage adapter has `create/update/delete`, Penciled never calls `save`. The `save` of Pinz is covered by a unit test only.
7. The toolbar shows a custom action without icon as its full label (**Send feedback about this text**). It is wide on narrow screens. Not measured on a phone.

## Open issues for B4
- B4 needs one `data-annotate="false"` demo page. The list works there now.
- E2E: the Pinz host has size zero. Use `waitForSelector('pinz-root', { state: 'attached' })`. Playwright locators pierce the open shadow root. File inputs for restore and imports are hidden: `input[data-pinz-file="backup" | "w3c" | "legacy"]` accept `setInputFiles`.
- WebKit and Firefox: run all flows above.
- The target resolver unit cases from the B2 report still need a real-page test.
- Restore has no tombstones (a deleted record returns on restore).
- Touch: the Penciled toolbar and the feedback action on a touch device are not checked.
