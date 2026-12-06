// List bundle (pinz-list.js): the tab "My annotations", exports and imports, and the cross-page jump (spec D7).
// Works on every page. It finds the Penciled part, when it runs, in `Pinz.annotate`.
import { makeT } from './strings.js';
import * as list from './list.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function init(Pinz) {
  const A = () => Pinz.annotate;
  const highlights = !!(Pinz.config.annotate && window.CSS && CSS.highlights); // Penciled can run on this page
  list.setup({ Pinz, t: makeT(Pinz), supported: highlights, an: () => A()?.an() ?? null, settled: () => A()?.settled() ?? Promise.resolve(), reinit: () => A()?.reinit() });

  // D7: jump to the item that the list stored before it navigated here. A text item waits for Penciled.
  async function pendingFocus() {
    let id;
    try { id = JSON.parse(sessionStorage.getItem('pinz.focus') || 'null')?.itemId; sessionStorage.removeItem('pinz.focus'); } catch {}
    if (!id) return;
    const item = await Pinz.store.getItem(id);
    if (!item || item.site !== Pinz.config.site || item.pageKey !== Pinz.context().pageKey) return;
    if (item.kind === 'text' && !highlights) return;
    for (let n = 0; n < 12; n++) { // the page or Penciled may be late
      await A()?.an()?.ready;
      if (list.focusItem(item)) return;
      await sleep(250);
    }
  }

  addEventListener('pinz:navigate', pendingFocus);
  pendingFocus();
  return list.render;
}
