# Regenerate the media

Needs Node with the repo's `node_modules` (Playwright 1.65.2, Chromium), `ffmpeg` and, optionally, `pngquant`. Both scripts start their own server on a port in 8790-8799. Both load Pinz from the local `dist/` (the current release), so they work offline.

```
node site/tools/capture.mjs   # writes site/img/01-launcher.png ... 07-feedback.png
node site/tools/record.mjs    # writes site/media/tour.mp4 and tour.gif
```

`DEBUG=1 node site/tools/capture.mjs` prints the box sizes of the callout targets.
`lib.mjs` holds the shared helpers (static server, CDN route, UI helpers copied from `tests/e2e/helpers.js`).
If the UI labels change, update the button names in both scripts.
