# B6 report — icon launcher, highlights on demand, element markers

Date: 2026-12-07. No git commit made.

## Changes
- Launcher: round icon button (pin SVG), `aria-label` and `title` "Feedback and notes" / "Feedback și notițe". Badge with the count of open items of the page (page, element, text); a dot when all are done. The accessible name carries the count. Updates on `pinz:items` (fired by `store.putItem` and `deleteItem`) and on navigation.
- Highlights on demand (spec D13): `pinz-annotate.js` loads only when annotation mode is on or the page has stored highlights. Penciled starts `readOnly` unless the mode is on, so no toolbar opens on page load. First launcher click turns the mode on (`sessionStorage['pinz.mode.{site}']`). A switch "Highlight text" in the panel header turns it off. Off: read-only, or no Penciled when the page has no highlights. `data-annotate="false"` and the no-API rule unchanged. A cross-page jump needs only read-only.
- Markers: `src/markers.js`, lazy file `pinz-markers.js`, loaded when the page has an element note. Dashed outline through `data-pinz-marked` (one `<style>` in `<head>`), pin in a fixed layer of the shadow root. Pins follow `resize`, `scroll` (rAF) and DOM changes in the content root (`MutationObserver`, 150 ms). A pin opens **This page** and focuses the note (`notes.showNote`). `data-markers="false"` turns it off.
- Feedback form: no reply-email field without `data-endpoint`.
- Tabs: Feedback / This page / All notes (ro: Feedback / Pagina / Toate notițele), one row.
- `renderTabs` now redraws only the list tab (see choices).
- Docs: spec (D13, section 3, new section 4a, D2), README, `docs/verification.md`, activity log, backlog. Demo home text.

## Tests
- `node --test`: 30 pass, 0 fail.
- `npm run test:e2e`: 72 pass, 0 fail (24 per browser): Chromium 159, WebKit 27.2, Firefox 159. 6 new tests in `tests/e2e/check6-launcher.spec.js`: no toolbar and no `pinz-annotate.js` request before the click; mode persistence across pages; read-only paint on load with a note shown on click; no request on a page without highlights; badge (count, name, dot); marker (attribute, outline, pin position after resize and inserted block, pin opens the focused note, removal); pin follows table shuffle; tabs on one row; no email field.
- Older tests: tab names changed; tests that edit highlights call `annotateOn(page)` (sets the session mode).
- One Firefox failure appeared once (keyboard test) and was fixed (see choices); three repeat runs and the full run pass.

## Sizes (gzip -9)
| File | Raw | Gzip |
| --- | --- | --- |
| `pinz.js` | 31,054 | 11,735 (B5: 27,479 / 10,535) |
| `pinz-list.js` | 11,536 | 4,939 |
| `pinz-annotate.js` | 2,701 | 1,431 |
| `pinz-markers.js` | 1,395 | 871 |
| `chunk-TSSTFIJC.js` (Penciled) | 38,097 | 15,993 |
| `chunk-I27HYHB6.js` | 8,349 | 3,555 |
| `chunk-NKQXLIYX.js`, `chunk-LBF2V5LW.js` | 1,138, 977 | 571, 642 |
| `chunk-C2OJXBDT.js` | 103 | 128 |
| `penciled.css` | 8,563 | 2,609 |

## Choices
- Markers are a lazy file. With them inside `pinz.js`, it was 12,224 B gzip (over the 12 kB limit).
- Mode value `on`/`off`, absent = not chosen. The first launcher click sets `on` only when absent.
- `Pinz.renderTabs` redraws only when the list tab is active. Reason: with the module loading after the first click, its redraw dropped the focus in the open panel (Firefox keyboard test).
- One pin per element (first note opens). Marker color `#e8590c`.
- Item changes are signalled by an event from the store, not by each caller.

## Open issues
- Several notes on one element: one pin.
- A pin for an element inside a scrolled container is not clipped by the container.
- No e2e test for `data-markers="false"` (no demo page sets it). Not tested at 320 px width: "Toate notițele" may be cut with an ellipsis.
- The known race (backlog): a note typed in a new highlight is lost when the page changes within about 600 ms. The new test waits for it.
- The spec table lists D13 before D12 (cosmetic).
