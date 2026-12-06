# B2 report — widget core

## Built
- `package.json`, `scripts/build.mjs`, `scripts/start.sh` (`npm start` builds, then `php -S 127.0.0.1:8787 -t demo receiver/router.php`; without the router it serves the demo only). `dist/` added to `.gitignore`.
- `src/`: `config.js`, `identity.js`, `store.js`, `target.js`, `picker.js`, `context.js`, `i18n.js` (en, ro), `dom.js`, `ui/shell.js`, `ui/feedback.js`, `ui/notes.js`, `main.js`; stub `annotate/index.js`.
- `demo/`: `index.html`, `about.html`, `dataset.html` (`?dataset=`, **Shuffle rows**, link per row), `form.html`. Router serves `/pinz/pinz.js` from `dist/`.
- `tests/unit/identity.test.js` (8 tests).
- Penciled 0.5.3, esbuild 0.28.2, Playwright 1.65.2 installed (exact versions pinned for penciled).

## Sizes
| File | Raw | Gzip |
|---|---|---|
| `dist/pinz.js` | 25,823 B | 9,957 B |
| `dist/pinz-annotate.js` (stub) | 37 B | - |
| `dist/penciled.css` | 8,563 B | 2,612 B |

`pinz.js` is under the 20 kB gzip budget. No legal comments exist in it, so esbuild writes no `.LEGAL.txt`. Licenses of penciled and the three `@floating-ui` packages are in `dist/licenses/`.

## Checked (Chromium 159 headless via Playwright; scripts in the session scratchpad, not in the repo)
- Launcher reachable by keyboard; dialog opens, focus enters it, `Escape` closes, focus returns to the launcher.
- Feedback: network failure keeps the draft and shows an error; a 422 shows the field; retries reuse one `submission_id` (3 posts, 1 id); the receipt shows only after 201; draft cleared after the receipt; page scope with a removable URL; payload fields. Real receiver (B1) answered 201 with a temporary config (`site_origin` = `http://127.0.0.1:8787`).
- No endpoint and no email: the feedback tab is hidden. Email only: **Open email** (`mailto:`). Romanian UI through `<html lang="ro">`.
- Notes: two page notes, edit, done, delete, reload (IndexedDB), per-page scope, **Send** opens the form with the note text and records `sent`.
- Picker: click on a link does not navigate; arrow keys (up, down, left, right), `Enter`, `Escape`; live region text; touch tap on a form button picks it and does not submit; page buttons and forms work after pick mode closes.
- Targets: link note resolves after row shuffle (unique href, **Show**); row note never resolved onto another row in 8 shuffles; **Reattach** works.
- Navigation: `pushState` with a changed `dataset` fires one event; a changed `devnotes` does not; the notes tab refreshes.
- `node --test`: pass.

## Assumed
- `data-site` missing: warn and use `location.hostname`.
- IDs "look generated" if they contain 4 or more digits or 8 or more hex characters.
- Link `href` evidence is `origin + path + all query parameters` (fragment dropped).
- The picker listens on `window` in the capture phase. A page listener on `window` registered earlier still runs.
- Not verified in this run: WebKit and Firefox (browsers not installed), real touch devices, screen readers.
- Sending a note replaces an unsent draft message. After navigation, an attached quote or element is cleared (it belongs to the old page).

## Open issues
- WebKit and Firefox runs: brief B4.
- `confirm()` is used for note deletion: tests must handle the dialog.
- Target resolver has no Node unit test (needs a DOM). Cases for B4, run in a real page:
  1. `data-pinz-id` unique resolves; duplicated gives ambiguous; removed falls to the next rule.
  2. Stable `id` with the same tag resolves; duplicate `id` gives ambiguous; generated `id` (`x12345`) is not stored.
  3. Link moved within the same container (reorder) resolves by `href`; two links with the same `href` fall to the selector rule.
  4. Row note after shuffle: selector matches a row with another label gives not found.
  5. Label changed on the same selector gives not found. Element removed gives not found.
  6. Container id missing gives not found.

## Extension points for B3
- `window.Pinz` (in `src/main.js`): `config`, `context()` (`pageKey`, `cleanUrl`, `rootSel`, `rootId`, `documentId`, `title`, `root`), `store`, `openFeedback`, `addTab`, `renderTabs`, `shell` (`root`, `host`), `t`, `open`, `close`, `refresh`, `version`. The annotate bundle is a separate file and cannot import `src/`; it must use this object.
- `openFeedback({ quote, element: {label, selector, tag}, message, itemId })`: opens the form with a visible, removable quote or element. `itemId` records the receipt in `item.sent`. Returns false when no endpoint or email exists.
- Navigation: `window` event `pinz:navigate`, `detail` = the new identity. It fires when the page key or the root id changes (history wrap, `popstate`, `hashchange`, `Pinz.refresh()`).
- Store (`Pinz.store`): `putItem`, `deleteItem`, `getItem`, `listItems(site)`, `listItemsByPage(site, pageKey)`, `putHighlight(rec)`, `deleteHighlight(documentId, id)`, `listHighlights(documentId)`, `listSiteHighlights(site)`. DB `pinz` v1 has both stores.
- Annotate entry: `main.js` calls `import(<script dir>/pinz-annotate.js)` when `data-annotate` is not `false` and `CSS.highlights` exists, then `module.default(window.Pinz)`. Load `penciled.css` from the same folder in that module. Cross-page jump (D7, `sessionStorage['pinz.focus']`) is not read yet.
- Tabs: `Pinz.addTab({ id, label(), render(container), hidden?() })` before or after load; call `Pinz.renderTabs()` to redraw. Notes tab skips items with `kind: 'text'`.
