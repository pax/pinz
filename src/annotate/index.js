// Annotate bundle: Penciled + item sync + restart on navigation (spec sections 3, 6, D2). Loaded with import() by pinz.js
// only when annotation is on and CSS.highlights exists. `Pinz` = window.Pinz. The list (pinz-list.js) finds this part in `Pinz.annotate`.
import { annotate } from 'penciled';
import { uuid } from '../dom.js';
import { makeT, penciledLabels } from './strings.js';
import { newTextItem } from './data.js';
import { makeStorage } from './storage.js';

const PRESETS = ['yellow', 'green', 'blue', 'pink', 'purple'];

export default function init(Pinz) {
  const t = makeT(Pinz);
  // `name` or `name:#hex` (spec section 3). A hex value needs no page CSS. Presets get Romanian labels.
  const color = (n) => {
    const [name, hex] = n.split(':');
    if (!/^[\w-]+$/.test(name)) return null;
    const c = { name };
    if (hex && /^#[0-9a-f]{3,8}$/i.test(hex)) c.light = hex;
    if (document.documentElement.dataset.pinzLang === 'ro' && PRESETS.includes(name)) c.label = t(name);
    return c.light || c.label ? c : name;
  };
  const { store, config: cfg } = Pinz;
  const supported = !!(window.CSS && CSS.highlights);
  let an = null;
  let chain = Promise.resolve(); // item writes run one after the other

  const queue = (fn) => (chain = chain.then(fn).catch((e) => console.debug('Pinz: annotate sync', e)));

  const storage = makeStorage(store, cfg.site);

  // Annotation mode on: Penciled edits. Mode off: read-only when the page has stored highlights, else no Penciled at all (spec D13).
  let gen = 0;
  async function start() {
    const g = ++gen;
    if (an) { an.destroy(); an = null; }
    const c = Pinz.context();
    const on = Pinz.mode.on();
    if (!supported || c.root.getAttribute('data-pinz-annotate') === 'false' || (!on && !(await store.listHighlights(c.documentId)).length) || g !== gen) return Pinz.renderTabs();
    const ids = { site: cfg.site, documentId: c.documentId, pageKey: c.pageKey, cleanUrl: c.cleanUrl, title: c.title, version: cfg.version };
    const find = async (a) => (await store.listItemsByPage(cfg.site, c.pageKey)).find((i) => i.kind === 'text' && i.documentId === c.documentId && i.annotationId === a.id);
    const ensure = async (a) => (await find(a)) || (await store.putItem(newTextItem(uuid(), ids, a)));
    const refresh = () => queue(async () => Pinz.renderTabs());
    const colors = (cfg.colors.length ? cfg.colors : PRESETS).map(color).filter(Boolean);
    const actions = ['highlight', 'note', 'copy', 'remove'];
    if (cfg.endpoint || cfg.email) {
      actions.push({
        id: 'pinz-feedback', label: t('sendText'),
        onSelect: async (sel) => {
          const item = sel.annotation && (await find(sel.annotation));
          Pinz.openFeedback({ quote: sel.text.replace(/\s+/g, ' ').trim(), itemId: item?.id });
        },
      });
    }
    const instance = (an = annotate(c.root, {
      documentId: c.documentId, storage, saveDelay: 0, colors, readOnly: cfg.readOnly || !on, noteIndicator: 'underline', notePreview: 'hover', theme: 'auto',
      labels: penciledLabels(), actions,
      onCreate: (a) => { queue(() => ensure(a)); refresh(); },
      onUpdate: (a) => { queue(async () => { const i = await find(a); await store.putItem(i ? { ...i, quote: a.quote, updatedAt: new Date().toISOString() } : newTextItem(uuid(), ids, a)); }); refresh(); },
      onDelete: (a) => { queue(async () => { const i = await find(a); if (i) await store.deleteItem(i.id); }); refresh(); },
      onOrphan: refresh,
      onLoad: (all) => { for (const a of all) queue(() => ensure(a)); refresh(); },
    }));
    Pinz.renderTabs();
    return instance.ready;
  }

  if (supported) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('penciled.css', Pinz.config.base || import.meta.url).href;
    document.head.append(css);
  }
  Pinz.annotate = { an: () => an, settled: () => chain, reinit: start };
  addEventListener('pinz:navigate', () => start());
  addEventListener('pinz:mode', () => start());
  start();
}
