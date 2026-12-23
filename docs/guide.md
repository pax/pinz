# <img src="../site/img/pinz-icon.svg" alt="" width="36" height="36" align="top"> Pinz guide

> This is the Markdown copy of the live guide at https://pax.github.io/pinz/. The source is `site/index.html`. When you change one, change the other.

Pinz is a small script for a web site. A visitor can send feedback to the site owner, and can keep private highlights and notes in the browser. It is for site owners who want feedback on pages, and for readers who want to mark up what they read.

![Short tour: open the launcher, highlight text, add a note, note an element, search All notes](../site/media/tour.gif)

**[Try the demo](https://pax.github.io/pinz/demo/index.html)**. Notes that you make on the demo stay in your browser only. Nobody else sees them. Clearing the site data deletes them.

## Contents

- [Try it](#try-it)
- [Install on your site](#install-on-your-site)
- [Config](#config)
- [Chrome extension (preview)](#chrome-extension-preview)
- [Privacy](#privacy)
- [Known limits](#known-limits)
- [Credits and licence](#credits-and-licence)
- [Tell us what you found](#tell-us-what-you-found)

## Try it

Open the demo. Follow the steps. The numbers in the images match the numbers in the text.

### 1. Launcher and badge

The round pin button is the launcher. ① The badge counts the open notes of the page. The first click also turns on **Highlight text**. The switch is in the panel header. It stays on for the browser tab. The panel opens on **This page**. The tabs are **This page**, **All notes** and **Feedback**. The **Pinz** link in the panel footer opens a short guide for visitors.

![A demo page in grey with the blue round launcher at the bottom right. A badge on the launcher shows 2 open notes.](../site/img/01-launcher.png)

### 2. Highlight text

Select some text. A toolbar opens. ① Click a color to highlight the text. ② Click the note button to add a note.

Text highlights use [Penciled](https://penciled.org) by Marcel Losso (MIT). See [Credits and licence](#credits-and-licence).

![Selected text on the demo page. Above it a toolbar shows five color dots, a note button and a copy button.](../site/img/02-highlight.png)

### 3. A note on a highlight

Type the note and save it. Later, click the highlight ① to read its note ②. The note is private. It never leaves your browser unless you send it.

![A highlighted phrase. A popup above it shows the note text and the color toolbar.](../site/img/03-highlight-note.png)

### 4. This page

Open the **This page** tab. Use **Add page note** for a note about the whole page. Use **Pick an element** for a note about one element. Click the element on the page. ① A noted element gets a dashed outline and a pin. ③ The pin opens its note. ② The panel lists the notes of the page.

![A demo table with a dashed orange outline and a pin on one link. The Pinz panel on the right lists a page note and an element note.](../site/img/04-this-page.png)

### 5. All notes

The **All notes** tab lists the notes of this page or of the whole site. ① Switch the scope. ② Search the text. ③ Jump back to a note, also on another page.

![The All notes tab with the Whole site scope and the search word census. Matching notes from two demo pages are listed.](../site/img/05-all-notes.png)

Open **Send / Save** at the end of the tab. It has three rows. ① **Send** has **Email**. It opens your email app with the list. ② **Save** has **Download CSV**, **JSON backup** (all notes of the site), **Copy Markdown** and **Export highlights (W3C)**. ③ **Load** has **Restore backup** and the imports of W3C highlights and old dev notes.

![The Send / Save section at the end of All notes, with three rows: Send, Save and Load.](../site/img/06-exports.png)

### 6. Feedback

The **Feedback** tab is a short form for the site owner. ① It opens your email app with the text filled in. There is no server. Pinz sends nothing. On the demo and on the live guide, the email goes to `cancelarie@gov2.ro`.

> **Experimental:** `data-gform` sends Feedback to a Google Form of the site owner, so the answers land in a sheet. It is not checked against a real Google Form yet. The demo does not use it. See the [README](../README.md#send-feedback-to-a-google-form).

![The Feedback tab with a typed message and the Open email button.](../site/img/07-feedback.png)

## Install on your site

Add one script tag. Load Pinz from jsDelivr, in one of two forms:

- **Exact version** (`@v1.0.0`): the site changes only when you change the URL. Use it for your site, and when you want SRI.
- **Major version** (`@1`): the site gets each 1.x release without a change. The sites of the Pinz owner and the demo use it.

```html
<script src="https://cdn.jsdelivr.net/gh/pax/pinz@v1.0.0/dist/pinz.js" defer
  data-site="my-site"
  data-email="feedback@example.org"
  data-root="#main"
  data-query-keys="dataset"
  data-version="2026-12-06"></script>
```

Never use `@latest`: it would also take the next major version, which can break the site.

The promise of 1.x: a 1.x release keeps the stored data and its keys, every `data-*` attribute with its meaning, and the `window.Pinz` functions. A change that breaks one of these is version 2.0.0. UI changes, new options and fixes come in 1.x. With `@1`, a browser can keep its old copy of `pinz.js` for up to 7 days.

**Self-host:** copy all files of `dist/` to one folder of your site, for example `/pinz/`. Use `src="/pinz/pinz.js"`. The folder `dist/licenses/` holds the Pinz `LICENSE` and `NOTICE` and the licences of the bundled libraries. Copy it too. Pinz loads its other files from the folder of `pinz.js`.

**Optional SRI:** add `integrity` and `crossorigin="anonymous"` to the tag. SRI works only with an exact version, because the hash matches one file. It covers only `pinz.js`, not the lazy files. Only the exact version pins those.

> [!WARNING]
> **Do not change `data-site` or `data-root` after launch.** Both are part of the key of each stored note: `pinz:{site}:{pageKey}:{rootId}`. A change orphans the notes of all visitors. The notes stay in the browser, but Pinz no longer finds them. Choose both values before the first visitor uses Pinz.

`data-query-keys="dataset"` makes `?dataset=POP105A` and `?dataset=SOM101B` two separate pages. Pinz drops all other query parameters.

`Pinz.version` is the Pinz release. `data-version` is the content version of your site.

## Config

Set these as `data-*` attributes on the script tag.

| Attribute | Meaning |
| --- | --- |
| `data-site` | Required. Site key for all local data. Do not change it after launch. |
| `data-email` | Recipient of the email from **Feedback** and **Email**. |
| `data-root` | CSS selector of the content root for highlights. Default `main`, else `body`. |
| `data-query-keys` | Query parameters that identify a page. Others are dropped. |
| `data-lang` | `en` or `ro`. |
| `data-annotate` | `false` turns text highlights off. |
| `data-markers` | `false` turns off the outline and the pin on noted elements. |
| `data-read-only` | `true` shows highlights and allows no change. |
| `data-members` | Optional. Address of a members hub for a review group. A form of the site can also send records to the hub. See the [README](../README.md#members-hub). |
| `data-credit` | `false` hides the small "Pinz" link in the panel footer. |

The full table is in the [README](../README.md#config-reference).

## Chrome extension (preview)

The extension runs Pinz on any site, in Chrome, Edge or Brave. It is **not part of `dist/`**. Build it from the source with `npm run build:ext`. Its toolbar flow has had no hand test yet.

1. Run `npm run build:ext`. The build writes the unpacked extension to `build-ext/extension/`.
2. Open `chrome://extensions`. Turn on **Developer mode**.
3. Click **Load unpacked** and choose `build-ext/extension/`.
4. Open a web page. Click the Pinz button in the toolbar. Chrome asks for access to that site. Allow it.
5. Pinz now loads on each page of that site. Click the button again to turn Pinz off for the site.

Differences from the embed:

- The site key is the host. The page key keeps all query parameters, except `utm_*`, `fbclid`, `gclid`, `mc_eid` and `ref`.
- There is no **Feedback** tab. The extension has no email address.
- Notes do not sync between devices. They do not move between the embed and the extension.

## Privacy

- Notes stay in the browser of the visitor (IndexedDB), for each origin.
- There is no sync between devices or browsers. There is no sharing between subdomains yet.
- Clearing the site data deletes the notes. Notes made on the demo stay in your browser only. Nobody else sees them.
- With `data-members`, a member of a review group can send notes to the hub of the site owner. All members then see them with the name of the author. A visitor without a member link sends nothing to the hub.
- By default Pinz sends nothing. The visitor sends the email from their own app.
- With `data-gform`, the site owner chooses to send **Feedback** to a Google Form. Then the message goes to Google. The form says so. Private notes never go with it. The demo does not use `data-gform`.

## Known limits

- Not tested on a real touch device or in real Safari.
- The dark theme of **All notes** is not checked.
- JSON restore has no tombstones. A note deleted after the backup returns on restore.
- One end-to-end test is flaky.

## Credits and licence

Pinz is free software under the [Apache License 2.0](../LICENSE). Commercial use is allowed. Keep the [NOTICE](../NOTICE) file when you redistribute Pinz.

Text highlights use [Penciled](https://github.com/marcellosso/penciled) ([penciled.org](https://penciled.org)) by Marcel Losso. Penciled is under the MIT License, Copyright (c) 2026 Marcel Losso. Pinz bundles Penciled 0.5.3 and ships its [licence text](../dist/licenses/penciled.LICENSE) in `dist/licenses/`.

Pinz also bundles [Floating UI](https://floating-ui.com) (MIT, Copyright (c) 2021-present Floating UI contributors).

## Tell us what you found

Open the [live guide](https://pax.github.io/pinz/) or the [demo](https://pax.github.io/pinz/demo/index.html). Click the launcher and use the **Feedback** tab. It opens your email app with a message addressed to `cancelarie@gov2.ro`. Or open an issue on [GitHub](https://github.com/pax/pinz/issues).
