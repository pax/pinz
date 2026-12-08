# B7 report — browser extension scaffold (Chromium MV3)

Date: 2026-12-08. Commits on `main`, not pushed.

## What works
- `npm run build:ext` writes the unpacked extension to `build/extension/`. Load it at `chrome://extensions` with **Load unpacked** (steps in the README).
- The content script runs `src/main.js` with the extension config: site = `location.host`, all query parameters except tracking ones, lazy files from `chrome.runtime.getURL('')`.
- Notes live in the IndexedDB of the extension origin. The page talks to the service worker with `{ op, args }` -> `{ ok, result | error }`. The page origin has no `pinz` database (checked in the e2e test).
- The Feedback tab and the per-note "Send" button are hidden: the extension has no email or endpoint.
- SPA navigation: `navigation` `navigatesuccess`, else a 500 ms poll.
- Toolbar button (code written, not machine-tested): on first click it asks for the host permission, registers a content script for `*://<hostname>/*` (`persistAcrossSessions`) and injects it. A second click unregisters and reloads the tab.

## Spike (decision 8)
Pass. On `https://en.wikipedia.org/wiki/Pin`, headless Chromium with `--load-extension`: `CSS.highlights` exists and accepts a Highlight; `attachShadow` works; dynamic `import()` of a web-accessible `chrome-extension://` module works from the content script.

## Measured
- Unit: 33 pass (30 old + 3 new). e2e: 79 pass, 2 skipped (the new test skips on WebKit and Firefox). The flaky marker test passed.
- `content.js` 31.5 kB, `background.js` 2.2 kB (minified).
- Embed `pinz.js` gzip: 11,871 B before, 12,075 B after (+204 B). The store forwarder and the config keys cost it.

## Assumed
- The permission request keeps the user gesture of `action.onClicked` after one awaited call (`getRegisteredContentScripts`). Not tested: the prompt needs a person.
- Chrome match patterns ignore the port, so `*://<hostname>/*` covers `host:port`.
- `minimum_chrome_version` 111 (isolated-world `import()` of web-accessible modules, `CSS.highlights`).
- The test build has a static content script for `127.0.0.1` and `localhost` instead of the toolbar flow.

## Open items
- Test the toolbar flow by hand in Chrome.
- Check the 12 kB gzip budget for `pinz.js` (12,075 B is over 12,000 B, under 12 KiB).
- No toolbar state shows whether a site is on.
- Firefox and Safari ports; store listing; import of embed notes (out of scope).
