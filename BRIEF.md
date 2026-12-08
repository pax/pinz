# B8 — Soft-launch guide, demo site, screenshots and tour animation

Date: 2026-12-08. From: Opus (session `pinz-docs-demo`). For: Sonnet.
Owner decisions (2026-12-08): English only. Audience: peers who test Pinz as a visitor, on their own site, and with the Chrome extension. Guide in the repo plus a live demo on GitHub Pages.

## Goal

A peer gets one link. The page tells them what Pinz is, lets them try it live, and tells them how to install it. It is short and honest about the limits.

## Hard rules

- Write only inside `site/`. Do not change `src/`, `dist/`, `tests/`, `scripts/`, `extension/`, `README.md`, `docs/` or `package.json`. A README change goes to the session `pinz-0812` (the Opus session relays it).
- Do not push. Do not turn on GitHub Pages. Do not commit. Opus reviews first.
- Do not add npm dependencies. Use the installed Playwright 1.65.2 (`@playwright/test`) and the system `ffmpeg`.
- Ports: use 8790–8799. The e2e tests use 8741/8742; `npm start` uses 8787.
- No personal data in any image. Use the demo pages and fixed demo text only.
- `data-email` stays empty on every page in `site/`. The owner gives the address later (it waits for the owner).
- Text style: Simplified Technical English (short sentences, active voice, one term for each concept). Use the UI terms exactly as the UI shows them: "Highlight text", "This page", "All notes", "Feedback", "Download CSV", "Email".

## Sources of truth (read first)

- `README.md` — the config table, install, extension, privacy. Do not contradict it. Do not copy the full config table: link to it (`https://github.com/pax/pinz#config-reference`).
- `CHANGELOG.md`, `docs/spec.md`, `docs/verification.md`, `docs/backlog.md`.
- `tests/e2e/helpers.js` — `ready()`, `openPanel()`, `selectText()`, `tool()`, `annotateOn()`. Copy what you need into `site/tools/`; do not import from `tests/`.
- `tests/e2e/check6-launcher.spec.js` (launcher, mode, markers), `check2-highlights.spec.js`, `check3-targets.spec.js` (picker), `check4-pages.spec.js` (All notes).

Facts to respect:
- Released: `v0.1.0`. CDN URL: `https://cdn.jsdelivr.net/gh/pax/pinz@v0.1.0/dist/pinz.js`. Always an exact version, never `@latest` or a range.
- `dist/` in git is the v0.1.0 build. The extension (B7) is **not** in v0.1.0: it is on local `main` only. Label it "preview", and say that its toolbar flow has had no hand test yet.
- Do not present as features: `data-endpoint` and the PHP receiver (parked), theming or a customiser, `data-features`, Firefox or Safari extensions.

## Deliverables

```
site/
  index.html            the guide (one page, hand-written HTML + inline CSS, no framework)
  .nojekyll
  demo/                 copies of demo/*.html, except cdn.html
  img/                  screenshots, PNG
  media/tour.mp4        tour animation for the page
  media/tour.gif        same tour, for GitHub markdown
  tools/capture.mjs     makes all screenshots
  tools/record.mjs      makes the tour video, then converts it with ffmpeg
  tools/README.md       how to regenerate the media (2–3 commands)
  REPORT.md             your report (see the end)
```

### 1. Demo pages (`site/demo/`)

- Copy `index, about, dataset, links, form, plain`. Leave out `cdn.html` (it tests a local second origin).
- Change every link to a relative link (`about.html`, `dataset.html?dataset=POP105A`). The site will live under the subpath `/pinz/`, so absolute links (`/about.html`) break.
- Script tag on each demo page:
  `<script src="https://cdn.jsdelivr.net/gh/pax/pinz@v0.1.0/dist/pinz.js" defer data-site="pinz-demo" data-root="#main" data-query-keys="dataset" data-version="demo-1"></script>`
  Keep `data-annotate="false"` on `plain.html` as in the source page.
- Add one line at the top of each demo page: "Pinz demo — back to the guide" with a link to `../index.html`.

### 2. Guide (`site/index.html`)

Sections, in this order. Keep each section short.
1. **Pinz** — 2 sentences: what it is, who it is for. Then `media/tour.mp4` as `<video autoplay muted loop playsinline>` with `poster` = the first screenshot. A "Try the demo" button to `demo/index.html`.
2. **Try it** — 6 numbered steps, each with one screenshot and 1–3 sentences:
   launcher and badge (the first click turns on **Highlight text**); a text highlight with the toolbar and colors; a note on a highlight; **This page** (page note, element note with the picker, dashed outline and pin); **All notes** (page or site scope, search, jump back, also across pages; **Download CSV**, **Email**, JSON backup and restore, Markdown); **Feedback** (opens the email app of the visitor; there is no server).
3. **Install on your site** — the CDN tag with `@v0.1.0`; why an exact version; self-host (copy all of `dist/`); optional SRI (covers only `pinz.js`). A warning box: **do not change `data-site` or `data-root` after launch**, with the reason (`pinz:{site}:{pageKey}:{rootId}`). The `data-query-keys="dataset"` example: `?dataset=POP105A` and `?dataset=SOM101B` are separate pages; other parameters are dropped. One line: `Pinz.version` is the Pinz release, `data-version` is the content version of the site.
4. **Config** — a table with `data-site`, `data-email`, `data-root`, `data-query-keys`, `data-lang`, `data-annotate`, `data-markers`, `data-read-only`, `data-credit`. One line each. Then the link to the full table in the README.
5. **Chrome extension (preview)** — the 5 steps from the README, the 3 differences, and "not in v0.1.0; build it from `main` with `npm run build:ext`". Say that the toolbar flow has had no hand test yet.
6. **Privacy** — notes stay in the browser of the visitor (IndexedDB), per origin. No sync between devices or browsers. No sharing between subdomains yet. Clearing the site data deletes them. Pinz sends nothing: the visitor sends the email from their own app.
7. **Known limits** — not tested on a real touch device or in real Safari; the dark theme of All notes is not checked; JSON restore has no tombstones (a note deleted after the backup returns on restore); one e2e test is flaky.
8. **Tell us what you found** — Pinz runs on this guide page too (same CDN tag, `data-site="pinz-guide"`). Ask testers to use its **Feedback** tab, or to open a GitHub issue at `https://github.com/pax/pinz/issues`.

Look: calm and plain. System font stack, max width about 46rem for text, wider for images. Light theme; respect `prefers-color-scheme: dark` for the page chrome (not the screenshots). Images with `width`/`height`, `loading="lazy"`, and real `alt` text. No external fonts, no external CSS or JS except the Pinz CDN tag. Total page weight without the media: under 30 kB.

### 3. Screenshots (`site/tools/capture.mjs`)

Run: `node site/tools/capture.mjs` (it starts its own static server on a port in 8790–8799 for `site/`, and stops it at the end).

- Chromium, viewport 1280×800, `deviceScaleFactor: 2`.
- `page.route('https://cdn.jsdelivr.net/gh/pax/pinz@v0.1.0/dist/**', …)` serves the files from the local `dist/`. The capture works offline and shows exactly v0.1.0.
- "Wireframe" look: before each shot, add a `<style>` to the host page that makes the host content quiet: grey text (about `#9aa0a6`), grey borders, no color, headings as darker grey. Pinz renders in its shadow root (`pinz-root`), so it keeps its real colors. Check this in the first image before you make the others. If the Penciled highlight paint (CSS Custom Highlight API on host text) turns grey too, keep the highlight colors visible: the highlight must stand out.
- Callouts: add an overlay `<div>` to the host page with numbered circles (accent color, for example `#e8590c`, white digit) and a short label next to each. Compute positions from `getBoundingClientRect()` of the target (inside the shadow root when needed). Keep at most 3 callouts per image. The guide text uses the same numbers.
- Make the data through the UI, as the e2e tests do. Use fixed, neutral demo text (for example a note "Check this number against the 2021 census.").
- Shots (names fixed, the guide uses them):
  1. `01-launcher.png` — page with the launcher and its badge (2 open notes).
  2. `02-highlight.png` — selected text and the Penciled toolbar with colors.
  3. `03-highlight-note.png` — a highlight with its note open.
  4. `04-this-page.png` — **This page** tab with a page note and an element note; the noted element has the dashed outline and the pin.
  5. `05-all-notes.png` — **All notes**, site scope, with items from two pages, a search term in the box.
  6. `06-exports.png` — the export actions of **All notes** (**Download CSV**, **Email**, JSON, Markdown).
  7. `07-feedback.png` — the **Feedback** form.
- Crop to the region that matters when the full viewport is mostly empty (use `clip`). Keep each PNG under 400 kB (`pngquant` if installed; else leave it and report the sizes).

### 4. Tour animation (`site/tools/record.mjs`)

Run: `node site/tools/record.mjs`.

- Chromium, viewport 1280×720, `recordVideo` at the same size, demo pages from the local server with the same `page.route`.
- Normal colors (not the wireframe look): the tour shows the real product.
- Playwright does not draw the mouse. Inject a fake cursor (an SVG arrow in a fixed `<div>`, `pointer-events:none`, top z-index) and move it with eased steps before each click. Show a short click ripple.
- Caption bar at the bottom of the viewport (host page overlay, high contrast): the name of the current step, 2–5 words.
- Steps, 25–35 s in total, pauses long enough to read (about 1.5 s after each result):
  open the launcher → select text → highlight it → add a note → **This page**: pick an element, add a note → the outline and pin show → **All notes** → type a search term → jump back to the item.
- For a mouse-like text selection, `page.mouse` down/move/up over the text works better on video than `selectText()`. Use `selectText()` as a fallback.
- Convert with ffmpeg:
  - `tour.mp4`: H.264, `-pix_fmt yuv420p`, `-movflags +faststart`, CRF about 28, no audio. Target ≤ 2 MB.
  - `tour.gif`: 960 px wide, 12 fps, `palettegen`/`paletteuse`. Target ≤ 4 MB. Lower fps or width if it is over.
- Trim the blank frames at the start (the first page load).

## Checks (do all, report the results)

1. `node site/tools/capture.mjs` and `node site/tools/record.mjs` run clean, twice in a row, from a clean `site/img` and `site/media`.
2. Serve `site/` with `python3 -m http.server -d site 8791`. With Playwright: open `index.html` and each demo page **with the real CDN** (no `page.route`). The launcher shows; the console has no errors; no request fails. Click each link of the guide and the demo nav: no 404.
3. Simulate the `/pinz/` subpath: serve the parent of a temp folder that holds a copy of `site/` named `pinz/`, and repeat check 2 at `http://127.0.0.1:8792/pinz/`.
4. Sizes: each PNG, `tour.mp4`, `tour.gif`, `index.html`, and all of `site/`. Budget: all of `site/` ≤ 10 MB.
5. Open each PNG yourself and confirm: Pinz in color, host content grey, callouts on the right targets, no clipped panels.

## Report (`site/REPORT.md`)

Done / Hard / Decided, as in `docs/activity-log.md`. Include: the measured sizes, the durations, each choice you made and why, what you could not do, and any place where the UI differed from this brief (exact UI labels). Do not edit `docs/backlog.md` or `docs/activity-log.md`: Opus moves the entries there.
Stop and ask if a step needs a change outside `site/`.

---

# B8.1 — Move the guide and the demo to v0.2.0

Date: 2026-12-08. From: Opus (session `pinz-docs-demo`). For: Sonnet.
v0.2.0 is tagged, pushed and served by jsDelivr. `dist/` in git is the v0.2.0 build. Read `CHANGELOG.md` (section 0.2.0) and the current `README.md` first. The hard rules of B8 still apply (only `site/`, no commit, no push, ports 8790–8799).

## Tasks

1. **One version constant.** Put the CDN base URL with `@v0.2.0` in one constant in `site/tools/lib.mjs`, and use it for the `page.route`. Change every `@v0.1.0` in `site/demo/*.html` and `site/index.html` (the Pinz tag, the install snippet, the licence link) to `@v0.2.0`. After the change, `grep -r "v0.1.0" site/` finds only `BRIEF.md` and `REPORT.md`.
2. **Guide text** (`site/index.html`). Use the UI labels exactly as v0.2.0 shows them.
   - Launcher step: the panel opens on **This page**. The tab order is **This page**, **All notes**, **Feedback**.
   - All notes step: "Export and import" is now **Send / Save**, with three rows: **Send** (Email), **Save** (Download CSV, JSON backup, Copy Markdown, Export highlights (W3C)), **Load** (Restore backup, the imports). Check the exact labels in the UI.
   - The `data-gform` note: replace "Coming in the next version" with: experimental in v0.2.0, not checked against a real Google Form yet, not used on this demo, link to the README section. Do **not** set `data-gform` on any page.
   - Chrome extension: remove "not in v0.1.0". Say that the extension is not part of `dist/` and that you build it from the source with `npm run build:ext`. Copy the build folder and the steps from the current README (the output folder changed in `98f392e`).
   - Self-host: `dist/licenses/` now also holds the Pinz `LICENSE` and `NOTICE`.
   - Privacy: align with the current README privacy model. By default Pinz sends nothing; with `data-gform` the site owner chooses to send Feedback to Google.
   - Known limits: re-check against `docs/backlog.md` and `docs/verification.md`. Remove a limit that is fixed; add a new one only if it matters to a tester.
   - Keep the TOC sidebar, the credits section and the step numbering as they are.
3. **Tools.** Fix the selectors in `capture.mjs`, `record.mjs` and `lib.mjs` for the new panel: tab order, tabs as underlined text, **Send / Save**, buttons as text links. Keep the callout style. Update the callout labels of `06-exports.png` to the three rows: Send, Save, Load.
4. **Retake all media.** Run `node site/tools/capture.mjs` and `node site/tools/record.mjs`. Open each PNG and 3–4 tour frames and check them: Pinz in color, host grey, callouts on the right targets, nothing clipped.
5. **Report.** Add a section "B8.1 — v0.2.0" at the end of `site/REPORT.md` (Done / Hard / Decided, sizes). Do not rewrite the B8 part.

## Checks

The B8 checks 1–5 again, now with the real CDN at `@v0.2.0`. Also: the TOC links all resolve, and no console error shows at 1440 px or at 390 px width.
