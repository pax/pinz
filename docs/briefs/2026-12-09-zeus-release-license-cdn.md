# Brief from Zeus: versions, licence and CDN delivery

Date: 2026-12-09. From: Zeus-0512 (Opus). For: a Pinz session (Opus reviews, Sonnet builds).
This brief carries the owner's decisions of 2026-12-09. It is not an approval for a push, a tag push or a release: those need the owner's yes in your session.

## Owner decisions (2026-12-09)

- Pinz is a universal tool, not a gov2 project. The repository stays `github.com/pax/pinz`.
- Delivery to sites: jsDelivr from GitHub tags. Each site pins an exact version.
- Licence: open and reusable, also for commercial use, with credit to the author kept.
- The README must warn: do not change `data-site` or `data-root` after launch.

## Facts at the start (checked by Zeus)

- No licence file. The repository is public, so today the code is "all rights reserved" by default.
- No git tags. `package.json` says `0.1.0` and `"private": true`. `dist/` is in `.gitignore`.
- Bundled dependencies are MIT (penciled, floating-ui; their texts are in `dist/licenses/`). esbuild is MIT. All are compatible with Apache-2.0.
- `dist/pinz.js` (IIFE) loads `pinz-annotate.js`, `pinz-list.js`, `pinz-markers.js` and `chunk-<hash>.js` from its own folder.

## Task 1: licence (Apache-2.0)

Zeus recommends Apache-2.0. It allows commercial use. Section 4(d) obliges each redistribution to keep the attribution notices of the `NOTICE` file. MIT keeps only a copyright line in the source. CC BY is not a software licence.

1. Add `LICENSE` with the full Apache-2.0 text. Copy it from a local file (search `~/` for an existing Apache-2.0 `LICENSE`); do not download it. Check that the text is complete (it ends with the appendix "How to apply").
2. Add `NOTICE`: `Pinz`, `Copyright 2026 <HOLDER>`, `https://github.com/pax/pinz`. **The owner gives `<HOLDER>`** (name as it must appear). Do not guess it. Ask the owner in your session.
3. `package.json`: `"license": "Apache-2.0"`, `"author"`, `"repository"`, `"homepage"`. Keep `"private": true` (it stops an npm publish by mistake).
4. Banner in each built `.js` file: `/*! Pinz vX.Y.Z | Apache-2.0 | https://github.com/pax/pinz */` (esbuild `banner`; `/*!` survives minification).
5. Credit in the UI: a small "Pinz" link to the repository in the panel footer, on by default. Proposal: `data-credit="false"` hides it. The licence does not oblige a visible credit; the link is a courtesy. If the owner wants a credit that cannot be hidden, stop: that needs a non-standard licence, and the owner decides.
6. README section "Licence and credit".

## Task 2: versions

1. `window.Pinz.version` comes from `package.json` at build time (esbuild `define`). Each saved item already stores `data-version` (content version of the site); keep that separate from the Pinz version, and say so in the README.
2. `CHANGELOG.md`: one section for each version. First: `0.1.0`.
3. `scripts/release.mjs` (or `npm run release -- <x.y.z>`): stop if the tree is dirty; run the unit tests and the e2e tests; set the version; build; commit `dist/` with the version change; create the tag `vX.Y.Z`. It does not push.
4. `dist/` becomes tracked (remove it from `.gitignore`), because jsDelivr serves only files that are in git at the tag. Only the release script writes `dist/`. Record this decision and its cost (a large diff for each release) in the activity log.
5. Tag `v0.1.0` locally. The owner pushes the tag.

## Task 3: CDN delivery

URL form: `https://cdn.jsdelivr.net/gh/pax/pinz@v0.1.0/dist/pinz.js`.

1. Check that the lazy entries and `penciled.css` load from the folder of `pinz.js` when that folder is on another origin. Test locally with two servers on two ports: the page on one, `dist/` on the other. Check the console and the network tab.
2. If a file loads from the page origin instead of the script origin, fix the base URL (from `document.currentScript.src`).
3. After the owner pushes the tag: load the jsDelivr URL once, and record the result (status, content type, CORS header) in the activity log.

## Task 4: README

- Section "Install from the CDN": the script tag with an exact version (`@v0.1.0`). Never `@latest` and never a range, because one bad release would then break all sites at once. Optional SRI on `pinz.js`.
- Section "Self-host": copy all of `dist/` (as now).
- **A warning box: do not change `data-site` or `data-root` after launch.** Both are part of the stored key of each highlight (`pinz:{site}:{pageKey}:{rootId}`). A change orphans the notes of all visitors. Choose both before the first visitor uses Pinz. Also put one line about it in the attribute table.
- Section "Versions": how to update a site (change one version string), where the changelog is.

## Report

Tell Zeus-0512 in at most 8 lines: the commits, the local tag, the CDN check result, what waits for the owner (the holder name, the push of `main` and the tag).
