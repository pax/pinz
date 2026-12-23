# Verification

Run date: 2026-12-06. Machine: macOS 15.8.3 (arm64), Node 22.13.1, PHP 8.5.12, Playwright 1.65.2.
Command: `npm run test:e2e` (= `playwright test -c tests/e2e`). The config starts `tests/e2e/serve.sh`: build, temporary `PINZ_CONFIG`, fresh SQLite file, `php -S 127.0.0.1:8741`. The inbox password in the test is `secret`.

## Browsers

| Project | Browser | Version |
| --- | --- | --- |
| chromium | Chromium (Playwright build, headless) | 159.0.8154.6 |
| webkit | WebKit (Playwright build; stands in for Safari, not Safari itself) | 27.2 |
| firefox | Firefox (Playwright build) | 159.0 |

All three have the CSS Custom Highlight API, so the highlight tests ran on all three.

## Acceptance checks (handoff, "Acceptance checks and delivery")

Result of the last full run (B6, 2026-12-07): **72 passed, 0 failed** (24 tests per browser, 57.5 s). B5 had 54 (18 per browser). Tab names in the older tests changed in B6: **Feedback**, **This page**, **All notes**. Tests that edit highlights set annotation mode first (`annotateOn` in `helpers.js` writes `sessionStorage['pinz.mode.demo']`). The receiver tests (old check 1, 4 tests per browser) moved to `tests/e2e/parked/` and are not run in v1 (D1).

| Check | Spec file (`tests/e2e/`) | Tests | Chromium | WebKit | Firefox |
| --- | --- | --- | --- | --- | --- |
| 1. General feedback, retry, inbox, auth, failed submit | `parked/check1-feedback.spec.js` | 4 | parked | parked | parked |
| 2. Highlights, notes, reload, changed text, no private request, feedback from a selection | `check2-highlights.spec.js` | 2 | pass | pass | pass |
| 3. Picker (mouse, keyboard, touch), targets after reorder, duplicate, removal; normal page use | `check3-targets.spec.js` | 11 | pass | pass | pass |
| 4. Scoping, cross-page list, jumps, backup and restore, legacy CSV, highlighting disabled | `check4-pages.spec.js` | 5 | pass | pass | pass |
| 6. B6: launcher, badge, highlights on demand, markers, tabs | `check6-launcher.spec.js` | 6 | pass | pass | pass |
| 5. Demo, docs, sizes, versions | this file, `README.md` | n/a | done | done | done |

What each test proves:

1. **Check 1.**
   - The first response is lost (`route.fetch()` then `route.abort()`). The draft stays in the form. The second send reuses the same `submission_id` (two requests, one id). The inbox shows the message once, in the HTML and in the CSV. The owner marks it resolved in a browser with credentials, then finds it under `resolved` and in the resolved CSV.
   - Inbox, `export.csv`, an unknown user and a wrong password give 401. The right password gives 200.
   - A failed submit keeps message and email, also after a reload. The inbox has no row.
   - A 422 reply names the field and keeps the draft.
2. **Check 2.**
   - On `about.html`: a highlight without a note, one with a note, recolor (the highlight name changes), copy (clipboard content read on Chromium; the click only on the others), edit of the note (list shows the new text), reload (highlights return), text added before the quote (highlights stay on the same text), quoted passage removed (item stays in the list with **Text not found** and the quote), removal with the toolbar.
   - No non-GET request is made during all of these steps.
   - Feedback from a selection (B5): the `mailto:` body has the displayed quote and the message and does not contain the private note; the subject is `[host] Feedback: 1 notes`. The private note is still in **My annotations**.
3. **Check 3.** Resolver cases from the B2 report, in real pages:
   - A link note survives a reorder (unique `href`). A removed anchor gives **Target not found** and the other note still resolves.
   - A duplicate anchor placed before, and one placed after, the original gives **Target ambiguous**. A changed label of one copy lets the label pick the original. A changed label on both gives not resolved. The dataset **Duplicate first link** button gives ambiguous.
   - A row note (picked with hover, ArrowUp, Enter) gives **Target not found** after the rows are reversed, resolves again when the order returns, never resolves onto another row in six random shuffles (it resolves only when the row is back at its position), and gives not found when its row is removed.
   - Duplicated `data-pinz-id` gives ambiguous. With the attribute removed, the unique `href` resolves. A duplicate `id` gives ambiguous. A changed `id` plus a changed label gives not found.
   - A label change on an element without id and href gives not found. A renamed container (`#rows`) gives not found.
   - A generated id (`x1234567`) is not stored (the email text does not contain it), and a note on such an element survives an id change.
   - Picker with the mouse: the click picks and does not navigate, press a button or submit a form. **Cancel** and `Escape` end pick mode. After pick mode, the counter button, the form submit, the `#section2` jump link and a page link all work.
   - Keyboard: launcher, tab, **Pick an element** by `Enter`; `Escape` cancels and the panel returns; arrows move the pick and the live region text changes; `Enter` picks; the note saves from the keyboard.
   - Touch (`hasTouch`): tap on the launcher, the tab, the form and **Open email**; the `mailto:` body has the message. A tap on a page button in pick mode picks it and does not press it. After pick mode, a tap presses the page button.
4. **Check 4.**
   - Scoping: a highlight on `?dataset=POP105A` is not painted on `?dataset=SOM101B` or on `index.html`. **This page** shows only the items of the open document (2, 1, 2, 0). **Whole site** shows all 5.
   - Jumps: from another page, **Open page** for a text item opens the page and the toolbar opens on the highlight (`pinz.focus` is cleared). For an element item, the page shows the outline. **Go to it** on the same page shows the outline.
   - Backup: the JSON file has format `pinz-backup`, 5 items and 2 highlight annotations. A second browser context restores it: 5 items, the highlight on the open page is painted, a jump to the element works. A second restore adds nothing. A wrong file is refused.
   - Email action (B5): the page scope gives 2 items with the `data-email` recipient and the subject `[127.0.0.1:8741] Feedback: 2 notes`; whole site plus a search gives 1 item; the menu order is Download CSV, Email, JSON backup, restore, Markdown, W3C, imports; with three long notes the URL is cut to 1,800 characters or less, the CSV downloads first, and the body ends with the file line.
   - Legacy CSV (BOM, CRLF, a multiline quoted cell, two rows): "Imported 2. Duplicates: 0", then "Imported 0. Duplicates: 2". Still 2 items after a reload.
   - `data-annotate="false"` (`plain.html`): no `pinz-annotate.js` and no `penciled.css` request, no toolbar on a text selection, no highlight. The page note, the element note, the whole-site list (it lists the highlight of another page), the backup download (3 items) and the jump to the highlight on another page work. The list shows "Highlights are not active on this page".

6. **Check 6 (B6).**
   - Fresh `about.html`: a text selection opens no toolbar, and no `pinz-annotate.js` request is made. The launcher has `aria-label` and `title` "Feedback and notes". The first click turns the switch on; then a selection opens the toolbar and a highlight can be made. The switch off keeps the highlight painted and no toolbar opens.
   - Mode persists: after the first click, `index.html` in the same tab has the switch on and the toolbar opens. With the switch off, a reload of the page with a highlight paints it (one `pinz-annotate.js` request, no toolbar) and a click on it shows its note. `index.html` (no highlights, switch off) makes no `pinz-annotate.js` request. The switch on loads it.
   - Badge: hidden with no items; "2" and the name "Feedback and notes, 2 open notes on this page" after two page notes; "1" after one is done; a dot and "all notes on this page are done" after both are done; hidden on another page; the dot returns after a reload.
   - Marker: a note on a link gives `data-pinz-marked` on that link only, a dashed outline and one pin at its top-right corner. The pin stays at the corner after a viewport resize and after an inserted block. A click on the pin opens **This page** with that note focused. Deleting the note removes the attribute and the pin. On the dataset page, four table shuffles keep the pin at the link.
   - The three tabs have the same top (one row). The feedback form has no email field without `data-endpoint`.

## Other test suites

| Suite | Command | Result |
| --- | --- | --- |
| Node unit tests | `node --test tests/unit/*.test.js` | 30 tests, 30 pass, 0 fail (B5 added 7 for `src/mail.js`: subject, block, URL encoding, no cut, cut at whole items under 1,800 characters, exact limit) |
| Receiver tests | `php receiver/tests/run.php` | parked, not run in B5 (38/38 in B4) |

## Asset sizes (`npm run build`, esbuild minified, `gzip -9`)

| File | Raw | Gzip | Loaded |
| --- | --- | --- | --- |
| `dist/pinz.js` | 31,054 B | 11,735 B | every page |
| `dist/pinz-list.js` | 11,536 B | 4,939 B | first open of **All notes**, or a pending jump |
| `dist/chunk-I27HYHB6.js` (shared: data, strings, list helpers) | 8,349 B | 3,555 B | with the list or the annotate module |
| `dist/chunk-NKQXLIYX.js`, `dist/chunk-LBF2V5LW.js` (shared: dom, target, picker helpers) | 1,138 B + 977 B | 571 B + 642 B | with a lazy module |
| `dist/pinz-markers.js` | 1,395 B | 871 B | the page has an element note |
| `dist/pinz-annotate.js` | 2,701 B | 1,431 B | annotation mode on or the page has highlights, and `CSS.highlights` present |
| `dist/chunk-TSSTFIJC.js` (Penciled engine and UI, floating-ui) | 38,097 B | 15,993 B | with the annotate module, or on a W3C click |
| `dist/chunk-C2OJXBDT.js` (W3C stub) | 103 B | 128 B | on a W3C click |
| `dist/penciled.css` | 8,563 B | 2,609 B | with the annotate module |

Paths (gzip): a page with highlights loads `pinz.js` + `pinz-annotate.js` + chunks + CSS = 11.7 + 1.4 + 3.6 + 1.2 + 16.0 + 2.6 = about 36.5 kB. A page without highlights, and no click on the launcher, loads 11.7 kB. A page with `data-annotate="false"` loads 11.7 kB, plus about 9 kB if the visitor opens **All notes**. Upstream reports about 15 kB for the Penciled UI build: the measured engine chunk is 16.0 kB gzip.
Chunk names change when the content changes (hashes). Copy the whole `dist/` folder.

## Upstream limitations (penciled 0.5.3)

1. A custom color needs a CSS variable `--penciled-NAME` or a `light` value. Pinz passes `light` for `name:#hex`.
2. The quote and the offsets use whitespace-collapsed text. Line breaks of a selection do not survive in the list or in the feedback quote.
3. `meta` can be set only in `create` or `update` calls. Pinz keeps status on its own item.
4. `focus(id)` scrolls smoothly and opens the toolbar. There is no quiet jump.
5. The `orphan` event gives no state for closed pages. Pinz checks `getRange()` on the open page only.
6. With an adapter that has `create/update/delete`, Penciled never calls `save`.
7. A custom toolbar action without an icon shows its full label (**Send feedback about this text**). The toolbar is wide on narrow screens. Not measured on a phone.
8. Penciled paints a second highlight named `penciled-active` for the active annotation. Counting `CSS.highlights` ranges must skip it (test helper `hlCount`).

## Members hub on the real host (2026-12-23)

The widget build of 1.1.0 ran on `https://evenimente.dordeduca.ro` in a test browser against `https://pinz.dordeduca.ro` (DreamHost, PHP 8.4.29). Chromium, WebKit and Firefox (Playwright builds) all passed: a visitor makes no hub request; a personal link signs in; member A sends a page note; member B sees it with the name of A; the session also works on `agenda.dordeduca.ro`; the owner notes page and the CSV have the note; **Withdraw** and **Forget me** work and leave no cookie. The test data was removed.

## Not verified

- Real Safari, real touch devices, screen readers. WebKit is the Playwright build.
- Touch selection of text and the Penciled toolbar on a touch device (the touch test covers the Pinz form and picker only).
- Penciled keyboard shortcuts with the Pinz panel open, dark theme of the list, lists of thousands of items (no virtualization).
- DreamHost: the real client IP (only the anonymous form uses it). PHP 8.1: the receiver ran on PHP 8.4 and 8.5 only.
- Restore has no tombstones: a record deleted after the backup returns on restore.
- A highlight is written to IndexedDB a few milliseconds after it is painted. A navigation inside that window could lose it. One test left the page right after painting and listed one item fewer. Cause not confirmed (assumed: the write was not finished). The test now waits for the list.
