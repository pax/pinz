# B3 — Penciled integration, My annotations, exports and backup

Read first: `docs/implementation-handoff.md` (sections "Penciled integration", "My annotations" row), `docs/spec.md` (D2–D5, D7, sections 6 and 9), `docs/reports/B2-report.md` (extension points). Penciled API: `node_modules/penciled/dist/*.d.ts` and https://www.penciled.org/reference/options/ , /reference/instance/ , /recipes/export-import/ , /recipes/rest-storage/ .

## Goal
Text highlights and notes through the full Penciled UI build, stored in IndexedDB per record, plus the cross-page **My annotations** list with search, navigation, and all exports and imports.

## Tasks
1. `src/annotate/index.js` → `dist/pinz-annotate.js` (ESM, loaded by `pinz.js` with `import()` relative to the script URL). Load only when annotation is enabled (spec section 3) and `CSS.highlights` exists. Inject `dist/penciled.css` once.
2. Call `annotate(root, options)` with `documentId` from spec section 4, `storage` = the Pinz IndexedDB adapter with `create/update/delete` (spec section 6; `save` must also work, by diffing), the five default colors or `data-colors`, `readOnly` from config, `noteIndicator: 'underline'`, `notePreview: 'hover'`, `theme: 'auto'`, `labels` from i18n (ro and en), actions `['highlight', 'note', 'copy', 'remove', sendFeedbackAction]`. The custom action **Send feedback about this text** calls B2's `openFeedback({ quote })`. The visitor sees and can edit or remove the quote before sending.
3. Keep `text` items (spec section 6) in step with Penciled `create/update/delete` events. Status open/done lives on the Pinz item. Reinitialize (`destroy()` then `annotate()`) when the identity or root changes (B2 navigation event).
4. Orphans: keep them in the list with **Text not found** and the saved quote. Use `getRange()` to decide if a highlight resolves; use `focus(id)` to jump.
5. Tab **My annotations**: scope switch **This page** / **Whole site**; search over note, quote, title, URL, label; per item: kind, status toggle, edit note (text items: through Penciled `update` when the page is open, else directly in IndexedDB), delete, link to the page. Jump: same page → `focus()` or the element target; other page → spec D7. Pages without the Highlight API: show stored highlights in the list with a short notice, and keep page and element notes working.
6. Exports and imports (spec section 9): JSON backup and restore (lossless; restore into a fresh profile must re-anchor highlights with their original anchors), W3C export/import of text annotations (`toW3C`/`fromW3C`), CSV export, Markdown copy, Copy with context for one item (+ `mailto:` when `data-email`), legacy dev-notes CSV import (dedupe by id, keep existing records). CSV parser must handle quoted multiline cells and a BOM.
7. Unit tests with `node --test` for CSV writer/parser, formula neutralization, legacy import mapping, backup merge rules.

## Constraints
- Use the Penciled API only; do not patch its source. Report every upstream limitation you hit (with the version).
- Saving private annotations must cause no network request.
- Do not write in `receiver/`. Stop and ask if a step needs a change to `docs/spec.md`.
- No git commits.

## Done when
- Flows checked in a browser and listed in the report; sizes of `pinz.js`, `pinz-annotate.js`, `penciled.css` (raw and gzip) measured.
- `node --test` passes.
- Backlog, activity-log entries, and `docs/reports/B3-report.md` written.
