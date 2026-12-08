# Recipe: Pinz on civtech.gov2.ro

First Pinz instance. Owner request, 2026-12-07. Repository: `~/devbox/gov2/awesome-civetch` (remote `gov2-ro/awesome-civtech-ro`). Hosting: GitHub Pages, deployed from `site/` by `.github/workflows/pages.yml`. Pinz needs no server, so GitHub Pages is enough. Civtech loads Pinz from jsDelivr at the major version `@1` (owner decision, 2026-12-09): each 1.x release arrives without a change.

## Wanted features

| Feature | Pinz part | State in Pinz `v1.0.0` |
|---|---|---|
| Comment on a page | **This page** tab → **Add page note** | works |
| Comment on a page element | **This page** tab → **Pick an element**; marker and pin on the element | works |
| Text highlights and notes (penciled.org) | Penciled 0.5.3; turned on by the first launcher click | works |

**Limit:** Pinz cannot hide its other two tabs yet. These are **Feedback**, which opens the visitor's email app, and **All notes**, which holds the list and the exports. The `data-features` switch is a Pinz backlog item. Until it exists, civtech shows all three tabs (**Feedback** is the last tab). Without `data-email`, **Feedback** opens an email with an empty recipient.

## Steps

1. **Pick the version.** Use the major version `@1`. Never `@latest`: it would also take version 2, which can break the site.
2. **No files to copy.** Pinz loads its other files from the folder of `pinz.js` on jsDelivr. Remove an old `site/pinz/` copy if one exists.
3. **Add the script tag** to every page template, before `</body>`. That means `site/index.html` and the generators of the static pages (`scripts/entry_page.py`, `scripts/render_pages.py`, and others that write HTML). Do not edit the generated pages by hand.

   ```html
   <script src="https://cdn.jsdelivr.net/gh/pax/pinz@1/dist/pinz.js" defer
     data-site="civtech"
     data-root="main:not([hidden])"></script>
   ```

   - `data-site="civtech"` scopes the visitor's local data.
   - `data-root` must select the visible `<main>`. Civtech has two `<main>` elements, `[data-slot="list"]` and `[data-slot="entry"]`, and hides one of them. The default root (`main`) would take the first one, which is hidden on entry pages.
   - Leave out the other attributes:
     - The language comes from `<html lang="ro">`.
     - Without `data-query-keys`, query parameters are not part of the page identity. Add a key only if a parameter selects other content, not a filter.
     - Highlights and element markers are on by default.
4. **SPA navigation.** `site/app.js` changes the page with `history.pushState`, then shows or hides a `<main>`. Pinz recomputes the page and the root on `pushState`. If it reads the root before `app.js` changes `hidden`, it can take the wrong `<main>`. To prevent this, call `window.Pinz && window.Pinz.refresh()` in `app.js` after it shows the slot.
5. **Do not change `data-root` or `data-site` after launch.** Both are part of the Penciled `documentId` (`pinz:{site}:{pageKey}:{rootId}`). A change orphans the stored highlights of every visitor.
6. **Test in a browser** with `python3 -m http.server -d site 8000`. A strict Content Security Policy must allow `https://cdn.jsdelivr.net` in `script-src`.
   - The pin launcher shows, and a page note and an element note save.
   - The badge counts the notes.
   - After the first launcher click, a text selection opens the Penciled toolbar.
   - After a navigation from the list to an entry (pushState) and back, each page shows its own notes, and the highlights paint in the right `<main>`.
   - The browser console shows no errors.
7. **Release.** This follows the civtech release rules, and the push needs the owner's yes.

## Update Pinz later

Nothing to do for 1.x releases. For version 2.0.0, change `@1` to `@2` in the templates and run step 6 again. Pinz keeps its IndexedDB schema at version 1. A new version does not lose visitor data, unless `data-site` or `data-root` changes.
