# B6 — Icon launcher, highlights on demand, note markers

Owner requests, 2026-12-06, after a test in Chrome. Read first: `docs/spec.md`, `docs/reports/B3-report.md`, `docs/reports/B5-report.md`, and the code in `src/main.js`, `src/ui/shell.js`, `src/annotate/index.js`, `src/target.js`.

## Problems seen in Chrome (Opus)
- The Penciled toolbar opens on every text selection when the page loads, before the visitor clicks Pinz.
- The launcher is a text button ("Feedback").
- Nothing shows that a page has notes, and nothing marks the noted elements.
- In email mode, the field "Your email (optional, for a reply)" has no use: the visitor sends from their own mail app.
- The three tabs wrap onto two rows in the panel.

## Tasks
1. **Launcher as an icon.** Use a round button with an inline SVG symbol (a pin or a speech bubble with a pin; your choice, simple and clear at 20 px). It has `aria-label` "Feedback and notes" (en) / "Feedback și notițe" (ro) and a `title` with the same text.
2. **Badge.** When the current page has items (page, element and text items for the current `pageKey`), show a small count badge on the launcher. Count only items with status `open`; when all items are done, show a small dot with no number. The badge is in the accessible name, for example "Feedback and notes, 3 open notes on this page". Update it after each change and after navigation.
3. **Highlights on demand.**
   - On page load, Penciled must not open its toolbar on a text selection.
   - If the page has stored highlights, load `pinz-annotate.js` and start Penciled with `readOnly: true`, so the highlights are painted and a click on one shows its note.
   - If the page has no stored highlights, do not load `pinz-annotate.js` at all.
   - The first click on the launcher turns on **annotation mode**: restart Penciled with editing on. Store the mode in `sessionStorage['pinz.mode.{site}']`, so it stays on for the tab session on other pages.
   - Add a switch in the panel header, "Highlight text" on/off, to turn annotation mode off again. When it is off, Penciled returns to `readOnly` mode, or is destroyed when the page has no highlights.
   - Keep `data-annotate="false"` and the no-API rule as they are.
   - The cross-page jump (D7) to a text item turns annotation mode on only when it must; read-only is enough to focus.
4. **Element markers.**
   - Each element note whose target resolves gets a marker: a dashed outline on the element (`outline: 2px dashed`; use a color that reads on light and dark pages, with `outline-offset: 2px`).
   - It also gets a small pin button at the element's top-right corner, drawn in a Pinz overlay layer, not inside the page element.
   - A click on the pin opens the panel on **Notes on this page**, scrolls to that note, and gives it focus.
   - The pins follow layout changes: reposition on `resize`, on `scroll` (throttled with `requestAnimationFrame`), and after DOM changes in the content root (`MutationObserver`, throttled). They also follow the table shuffle in the demo.
   - Do not change page element attributes other than one marker attribute (`data-pinz-marked`) used for the outline style. Remove it when the note is deleted or the target no longer resolves.
   - Text highlights that have a note already show the Penciled underline (`noteIndicator: 'underline'`). Keep it.
   - Config: `data-markers="false"` turns element markers off.
5. **Email-mode form.** Remove the reply-email field when there is no endpoint. Keep it when `data-endpoint` is set (the parked receiver path).
6. **Tabs on one row.** Make the three tabs fit on one row at the panel's width. Use shorter labels if needed ("Feedback", "This page", "All notes" / "Feedback", "Pagina", "Toate notițele"), or a segmented control.
7. **Tests.** Update the e2e tests for these flows:
   - no toolbar before the launcher click
   - the badge count
   - read-only painting on load
   - mode persistence across pages
   - the marker pin opens the note
   - no `pinz-annotate.js` request on a page without highlights
   Run the suite on all three browsers, and run `node --test`.
8. **Docs.** Update the spec (section 3 attributes; a new decision D13 for highlights on demand, with rationale), `docs/verification.md`, the activity log, and the backlog. Write `docs/reports/B6-report.md` with the new sizes.

## Constraints
- Minimal code; no new dependencies. Keep `pinz.js` under 12 kB gzip.
- Do not change `receiver/`.
- No git commits (Opus commits after review).
- Stop and ask if a step needs a change to the data model or to the target-resolution rules.
