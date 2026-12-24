# Changelog

Each version has one section. The Pinz version is `window.Pinz.version`. It is not the `data-version` of a site.

## 1.3.0 — 2026-12-24

No change for a site without `data-members`. Stored data stays. `pinz.js` has no new code. The hub database upgrades in place at the first request; see the upgrade steps in `receiver/README.md`.

- A page can send a record that is not on the board: `Pinz.member.send({ board: false })`. It needs a type (`app`). Each member can read it with `Pinz.member.notes(pageKey, { app })`.
- `Pinz.member.withdraw(id)`: the author removes a record.
- `Pinz.member.logout()` signs the member out. `Pinz.member.id` is a stable member id. The event `pinz:member` tells a sign-out from an ended session (`event.detail.reason`).
- The hub stores the role of the author at the time of the send. The export has the new fields `sent_role` and `visibility`.
- The owner page shows board notes by default, with a filter for app records. The number of notes of a member counts board notes only.

## 1.2.0 — 2026-12-24

No change for a site without `data-members`. Stored data stays. `pinz.js` has no new code. The hub database upgrades in place at the first request; see the upgrade steps in `receiver/README.md`.

- A page of the site can send its own records to the hub: `Pinz.member` (`name`, `role`, `send`, `notes`, `proof`) and the event `pinz:member`. A record can have a type (`app`) and a JSON object (`data`).
- Roles: `member` or `editor`, for each member and project. The owner sets them on the members page.
- Signed role proof: the server of the site checks the role with no call to the hub.
- Export of all records of a project for a server script, and a status from the project: **Accepted** or **Rejected**, with a reason. The **Shared** tab shows both.
- `receiver/import-tokens.php` imports members from a list of token hashes.

## 1.1.0 — 2026-12-23

No change for a site without `data-members`. Stored data stays; a sent note gets new fields only after a send to a hub.

- Members hub (optional): `data-members` connects a site to a hub for a review group. A member gets a **Shared** tab (**Comune**), **Send my notes**, pins for shared element notes, **Withdraw** and **Forget me on this device**. The **Feedback** form of a member goes to the board. A visitor without a member link sees no change and causes no request to the hub. See the README.
- Server part of the hub in `receiver/`: personal links, shared board, members page and notes inbox. Runs on DreamHost with PHP 8.4.
- New lazy file `pinz-members.js`. `pinz.js` grows by about 0.3 kB gzip.
- The extension build ignores `data-members`.

## 1.0.1 — 2026-12-09

- The badge of the launcher sits at the top left, so it no longer covers the pin head of the new icon.

## 1.0.0 — 2026-12-09

First stable version. Sites can load `@1` and get each 1.x release without a change. The promise of 1.x: the stored data and its keys, every `data-*` attribute with its meaning, and the `window.Pinz` functions stay. No change to stored data: notes from 0.x stay.

- When `pinz.js` loads from a jsDelivr alias (`@1`, `@v0.2`), the lazy files load from the exact tag of that `pinz.js`. A cached old `pinz.js` then never asks for chunk names that only an older tag has.
- New icon: a tilted pin with a pencil tip that draws a stroke. It replaces the plain map pin in the launcher, the markers and the extension.
- The "Pinz" link in the panel footer opens the short guide for visitors (`docs/quick-guide.md`). In Romanian, it opens the Romanian part.
- The **Email** link of each note in **All notes** is a text link like the other actions. The search field has 3 px corners.

## 0.2.0 — 2026-12-08

No change to stored data: notes from 0.1.0 stay as they are. Update a site by changing `@v0.1.0` to `@v0.2.0`.

- Minimal panel: text links instead of buttons, tabs as underlined text, 3 px corners, a light shadow. The panel opens on **This page**; **Feedback** is the last tab. In **All notes**, "Export and import" is now **Send / Save**, with three rows: Send (Email), Save (CSV, JSON backup, Markdown, W3C), Load (restore and imports).
- `data-gform` (experimental): send feedback to a Google Form with **Send**. No server and no API key. If the request fails, **Open email** opens the same text. See the README. Not yet checked against a real Google Form.
- `dist/licenses/` also holds the Pinz `LICENSE` and `NOTICE` (`pinz.LICENSE`, `pinz.NOTICE`), so a self-hosted copy of the folder keeps them.
- Browser extension preview for Chromium (`npm run build:ext`). It is built from the source and is not part of `dist/`.

## 0.1.0 — 2026-12-08

First version. JavaScript only: there is no server part.

- Launcher: a round pin button with a count of the open notes of the page. The first click turns on **Highlight text**.
- Feedback: a short form that opens the visitor's email app with the text filled in.
- Notes and highlights: private, stored in the visitor's browser (IndexedDB). Text highlights use Penciled.
- This page: page notes and element notes. A noted element gets an outline and a pin.
- All notes: one list for the page or the site, with search and jump back to the target. Exports: CSV, email, JSON backup and restore, Markdown.
- English and Romanian interface.
- Licence: Apache-2.0 (`LICENSE`, `NOTICE`). A banner with the version is in each built file.
- A small "Pinz" link in the panel footer. `data-credit="false"` hides it.
- `window.Pinz.version` comes from `package.json` at build time.
- Delivery from a CDN: the lazy files load from the folder of `pinz.js` on any origin (tested with two origins). `dist/` is tracked in git and written only by `npm run release`.
