# B8 report

Date: 2026-12-08. Sonnet. Nothing outside `site/` changed. No commit, no push.

## Done

- `site/index.html` (guide, 12.7 kB, 8 sections in the brief's order), `.nojekyll`, `site/demo/` (index, about, dataset, links, form, plain), `img/01..07`, `media/tour.mp4`, `media/tour.gif`, `tools/` (`capture.mjs`, `record.mjs`, `lib.mjs`, `README.md`).
- Demo pages: relative links (also the links built in the `dataset.html` script), CDN tag `@v0.1.0` with `data-site="pinz-demo"`, `data-annotate="false"` kept on `plain.html`, back link to `../index.html` on each page.
- Coordinator changes after the brief: `data-email="cancelarie@gov2.ro"` on all demo pages and on the Pinz tag of the guide (replaces "stays empty"); the guide says Feedback opens the email app addressed to that address, with GitHub issues as the second option; one sentence near "Try the demo" and one in Privacy say that demo notes stay in this browser only.

## Measured

- PNG (kB): 01 20, 02 35, 03 31, 04 96, 05 73, 06 71, 07 34 (pngquant applied). Pixel sizes: 01/04 2560x1600, 02 2200x560, 03 2200x660, 05/06 1840x1320, 07 1840x820.
- `tour.mp4` 229 kB, 26.3 s, H.264, no audio. `tour.gif` 1.83 MB, 960 px, 12 fps. All of `site/`: 3.0 MB (budget 10 MB). `index.html` 12.7 kB (budget 30 kB).
- Capture run: about 25 s. Record run: about 40 s.

## Checks

1. `capture.mjs` and `record.mjs` ran clean twice in a row, from deleted PNG/MP4/GIF files.
2. Real CDN, `python3 -m http.server 8791`: guide and 7 demo pages: launcher shows, no console error, no failed request or 4xx. 20 internal links return 200. External links (GitHub README anchor, issues) were not fetched.
3. Same at `http://127.0.0.1:8792/pinz/` (copy of `site/` named `pinz/`): same result.
4. Sizes above.
5. I opened every PNG and 3 tour frames (8 s, 18 s, 23 s). Pinz is in color, host text is grey, callouts sit on the targets.

## Hard

- Drag selection with `page.mouse` did nothing in the tour. Cause: fractional mouse coordinates. Whole pixels fix it (`Math.round` in `record.mjs`). I lost time on this.
- First tour was 52 s. Fewer mouse steps and shorter pauses gave 26 s. This is at the low end of the 25-35 s target.
- With `data-email` set, Pinz shows extra buttons: "Send feedback about this text" in the text toolbar, and "Email" on each note. Callouts in 02 and 03 were moved so they do not cover them.

## Decided

- Added `site/tools/lib.mjs` (shared helpers) so the two scripts do not copy code. It is inside `site/`.
- Screenshot 01 uses `about.html` (2 open notes: one highlight note, one page note). Shots 05/06 use the data of three pages, search word "census".
- Callouts for 06 sit left of the panel, because the export buttons are in a collapsed section that I open first.
- The tour ends with "Go to it" on the highlight note of the same page (no other page is visited), so the tour stays short.
- Guide video: `poster` is `img/01-launcher.png` (20 kB).

## UI labels that differ from the brief

- The scope buttons in All notes are "This page" and "Whole site" (the brief says "page or site scope").
- Exports sit under a collapsed section "Export and import". Labels: "Download CSV", "Email", "JSON backup (to restore later)", "Restore backup", "Copy Markdown", plus "Export highlights (W3C)", "Import highlights (W3C)", "Import old dev notes (CSV)".
- Each note has "Copy with context", "Email" (when `data-email` is set), and "Go to it" (same page) or "Open page" (other page).
- The Feedback submit button is "Open email".

## Open

- GitHub Pages is not on. Nothing is pushed.
- The guide links to `README.md#config-reference`; the README heading is "Config reference". Not checked on GitHub itself.
- The extension is not in v0.1.0. The guide says so and says that its toolbar flow had no hand test.
- The guide was not read on a phone. The CSS uses a 16 px gutter and `max-width:100%` images, but I did not test a narrow viewport.

# B8.1 — v0.2.0

Date: 2026-12-09. Sonnet. Only `site/` changed. No commit, no push.

## Done

- One constant: `VERSION` and `CDN_BASE` in `site/tools/lib.mjs` feed `routeCdn`. All `@v0.1.0` in `site/demo/*.html` and `site/index.html` (Pinz tag, install snippet, licence link) are now `@v0.2.0`. `grep -r v0.1.0 site/` finds only `BRIEF.md` and `REPORT.md`.
- Guide text: panel opens on **This page**; tab order **This page**, **All notes**, **Feedback**; **Send / Save** with rows Send, Save, Load; `data-gform` note is "Experimental in v0.2.0" (not checked against a real Google Form, not used on this demo, README link); extension no longer "not in v0.1.0", it is not part of `dist/` and builds with `npm run build:ext` into `build-ext/extension/`; `dist/licenses/` holds `LICENSE` and `NOTICE`; Privacy covers `data-gform`. Known limits re-checked against `docs/backlog.md`: all four still open, so kept. No `data-gform` on any page.
- `capture.mjs`: step 06 now opens **Send / Save** and puts callouts on the three rows (Send, Save, Load). `record.mjs` needed no change: the tab and button roles are the same.
- All media retaken (twice in a row, no errors).

## Measured

- PNG (kB): 01 19, 02 34, 03 30, 04 76, 05 59, 06 68, 07 25.
- `tour.mp4` 222 kB, 26.3 s. `tour.gif` 1.70 MB. `index.html` 17.1 kB (budget 30). All of `site/`: 3.0 MB.
- Checks with the real CDN at `@v0.2.0`, at `http://127.0.0.1:8791/` and `http://127.0.0.1:8792/pinz/`, widths 1440 and 390, 8 pages each: launcher shows, no console error, no failed request, no horizontal overflow. 26 internal links and TOC anchors resolve. I opened all 7 PNG and 3 tour frames (12 s, 18 s, 24 s).

## Hard / Decided

- I did not delete `img/` and `media/` before the second run (the shell blocked `rm site/media/*`). The scripts overwrite every file, so the result is the same.
- No `data-gform` row in the Config table: the brief keeps the 9 rows.
- UI labels in v0.2.0: tabs **This page**, **All notes**, **Feedback**; scope buttons "This page" and "Whole site"; group **Send / Save** with "Send:", "Save:", "Load:"; "Email", "Download CSV", "JSON backup (to restore later)", "Copy Markdown", "Export highlights (W3C)", "Restore backup", "Import highlights (W3C)", "Import old dev notes (CSV)"; per note "Copy with context", "Go to it" / "Open page", and "Email" (still a bordered button when `data-email` is set).

## Open

- Guide not read on a real phone (390 px is only an emulated check). GitHub Pages redeploy (`gh-pages`) is not done.
