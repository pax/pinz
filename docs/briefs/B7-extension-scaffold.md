# B7 — Browser extension scaffold (Chromium first)

Owner request, 2026-12-08: Pinz as a browser extension for any website. Opus brief for a Sonnet build.
Read first: `docs/spec.md`, `README.md`, `scripts/build.mjs`, `src/main.js`, `src/config.js`, `src/store.js`, `src/identity.js`, `src/annotate/index.js`.

## Why an extension and not a bookmarklet (Opus)

A bookmarklet injects `pinz.js` into the page. The notes then go into the IndexedDB of the page origin, so they do persist across pages of the same origin (scheme + host + port), like the embed. But:
- The visitor must click the bookmarklet again after each full page load. Nothing shows notes before that click.
- The page CSP (`script-src`) blocks the load of `pinz.js` and of the lazy files on many sites.
- The notes sit in the storage of the site. "Clear site data" deletes them, and the site scripts can read them.

An extension removes all three problems: it injects on each page load, page CSP does not apply to content scripts, and the notes live in the extension storage (one store for all sites).

## Decisions (Opus)

1. **Chromium MV3 first** (Chrome, Edge, Brave). Firefox and Safari come later; do not add code for them now, but do not use Chromium-only API where a standard one exists.
2. **Source** in `extension/` (manifest, service worker, content-script entry, icons). Reuse `src/` as it is. The build writes an unpacked extension to `build/extension/` (`npm run build:ext`; gitignored like `build/`). No zip, no store listing.
3. **Activation:** the toolbar button turns Pinz on or off for the current site. Use `activeTab` + `scripting` for the first click, then ask for `optional_host_permissions` for that origin and register a content script for it (`chrome.scripting.registerContentScripts`), so Pinz loads on each page of the site after that. No `<all_urls>` permission at install.
4. **Storage in the extension, not in the page.** A content script shares the IndexedDB of the page origin; that is the bookmarklet problem again. So `store` (the 9 methods in `src/store.js`) becomes an interface with two implementations: the current IndexedDB one (embed), and a message one (`chrome.runtime.sendMessage` to the service worker, which runs the same IndexedDB code in the extension origin). Select it at build time or by a config hook; keep the embed path byte-for-byte the same in behavior. Fire `pinz:items` locally after each write. This is the same seam as the planned shared store (`data-hub`, backlog), so keep the message shape neutral: `{ op, args }` → `{ ok, result | error }`.
5. **Config in the extension:** `site` = `location.host`. `queryKeys`: keep all query parameters except a fixed tracking list (`utm_*`, `fbclid`, `gclid`, `mc_eid`, `ref`). That needs a new rule in `identity.js` (for example `queryKeys: ['*']` plus a denylist); the embed default does not change. No `email`, no `endpoint`: hide the **Feedback** tab when both are empty in the extension build (the embed keeps its current behavior). `credit` stays on.
6. **Lazy files:** list `pinz-*.js`, `chunk-*.js` and `penciled.css` in `web_accessible_resources`. The base URL comes from `chrome.runtime.getURL('')`, not from `document.currentScript` (a content script has none). Add a `base` config value and use it in the three `lazy()` calls and for `penciled.css` when it is set.
7. **SPA navigation:** the content script runs in an isolated world, so the `history.pushState` patch in `src/main.js` does not see the page calls. Use the Navigation API (`navigation` `navigatesuccess`) when it exists, else compare `location.href` every 500 ms. Keep `popstate` and `hashchange`.
8. **Risk to check first (spike, 30 minutes at most):** `CSS.highlights`, Shadow DOM and dynamic `import()` of `chrome-extension://` URLs from a content script, on one real site (for example `en.wikipedia.org`). If one of them fails, stop and report before you build more.

## Tasks

1. Spike (decision 8). Record the result in the activity log.
2. `extension/manifest.json`, service worker, content-script entry, a 16/32/48/128 px icon (reuse the launcher SVG), the build step.
3. The store interface and the message implementation (decision 4). Unit-test the message round trip with a fake `chrome.runtime`.
4. Config changes: `base`, query rule, Feedback hidden (decisions 5, 6), navigation (decision 7).
5. One Playwright test that loads the unpacked extension in Chromium (persistent context with `--load-extension`), opens a local demo page, adds a page note, reloads, and sees the note. Check that the page origin IndexedDB has no `pinz` database.
6. All existing tests still pass (`npm test`, `npm run test:e2e`).
7. README: a short section "Browser extension (preview)": how to build and load it unpacked.

## Out of scope
Firefox, Safari, store publishing, sync between devices (`chrome.storage.sync` is too small for highlights), import of notes from embed sites, options page.

## Report
Write `docs/reports/B7-report.md`: what works, the spike result, what you measured, what you assumed, open items. Commit in logical commits on `main`; do not push. Add activity-log and backlog entries.
