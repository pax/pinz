import { readConfig, exactCdn } from './config.js';
import { ctx, recompute, rootEl } from './context.js';
import { setLang, t } from './i18n.js';
import { h } from './dom.js';
import { store } from './store.js';
import * as shell from './ui/shell.js';
import * as feedback from './ui/feedback.js';
import * as notes from './ui/notes.js';

const VERSION = __PINZ_VERSION__; // set by esbuild define (scripts/build.mjs)

function init() {
  if (window.Pinz) return;
  const script = document.currentScript || document.querySelector('script[data-site][src*="pinz"]');
  ctx.script = script;
  ctx.cfg = readConfig(script, window);
  if (!ctx.cfg.site) { console.warn('Pinz: data-site is required.'); ctx.cfg.site = location.hostname; }
  setLang(ctx.cfg.lang);
  recompute();
  feedback.loadDraft();
  shell.addTab(notes.tab);
  // The list loads on first use (pinz-list.js, spec D2): it works on every page, with or without highlights.
  const base = ctx.cfg.base || (script && script.src && exactCdn(script.src, VERSION));
  const hasSrc = !!base;
  const lazy = (file) => new URL(file, base).href;
  let listP;
  const loadList = () => (listP ||= import(lazy('pinz-list.js')).then((m) => m.default(window.Pinz)));
  if (hasSrc) {
    shell.addTab({ id: 'annotations', label: () => t('tabList'), render: (el) => loadList().then((r) => r(el)).catch((e) => { listP = null; console.debug('Pinz: list not loaded', e); el.replaceChildren(h('p', { class: 'err', role: 'alert' }, t('errLoad'))); }) });
  }

  shell.addTab(feedback.tab); // last: sending to the site owner is one more way out, not the main task

  // Navigation (D8). Event 'pinz:navigate' fires when the page key or the root changes.
  const check = (force) => {
    if (recompute() || force === true) {
      window.dispatchEvent(new CustomEvent('pinz:navigate', { detail: ctx.id }));
      feedback.onNavigate();
    }
  };
  if (ctx.cfg.ext) {
    // A content script runs in an isolated world: it does not see the page calls to history.pushState.
    if (window.navigation) navigation.addEventListener('navigatesuccess', () => check());
    else setInterval(check, 500);
  } else {
    for (const m of ['pushState', 'replaceState']) {
      const orig = history[m];
      history[m] = function () { const r = orig.apply(this, arguments); setTimeout(check, 0); return r; };
    }
  }
  addEventListener('popstate', () => check());
  addEventListener('hashchange', () => check());

  // Annotation mode (spec D13): kept for the tab session. The first click on the launcher turns it on.
  const mkey = 'pinz.mode.' + ctx.cfg.site;
  let mv = null;
  try { mv = sessionStorage.getItem(mkey); } catch {}
  const mode = {
    avail: () => ctx.cfg.annotate && !!(window.CSS && CSS.highlights) && rootEl().getAttribute('data-pinz-annotate') !== 'false',
    on: () => mv === 'on',
    set(on) {
      mv = on ? 'on' : 'off';
      try { sessionStorage.setItem(mkey, mv); } catch {}
      window.dispatchEvent(new Event('pinz:mode'));
      shell.refresh();
    },
    launch() { if (mv === null && mode.avail()) mode.set(true); },
  };

  shell.mount({ mode, credit: ctx.cfg.credit });
  window.Pinz = {
    mode,
    version: VERSION,
    open: (tab) => shell.open(tab),
    close: shell.close,
    refresh: () => check(true),
    // Extension points for B3 (annotate bundle):
    config: ctx.cfg,
    context: () => ({ ...ctx.id, title: document.title, root: rootEl() }),
    store,
    openFeedback: feedback.openFeedback,
    addTab: (tab) => shell.addTab(tab),
    renderTabs: () => { if (shell.activeId() === 'annotations') shell.refresh(); }, // only the list shows highlight state; other tabs must not redraw under the visitor
    shell: { root: shell.shell.root, host: shell.shell.host },
    t,
  };

  // pinz-annotate.js loads only when annotation mode is on or the page has stored highlights (D13). It handles later mode and page changes itself.
  let annP;
  const ensureAnnotate = async () => {
    if (annP || !hasSrc || !mode.avail()) return;
    try {
      if (!mode.on() && !(await store.listHighlights(ctx.id.documentId)).length) return;
      annP ||= import(lazy('pinz-annotate.js')).then((m) => m.default(window.Pinz));
      await annP;
    } catch (e) { annP = null; console.debug('Pinz: annotate not loaded', e); }
  };
  addEventListener('pinz:navigate', ensureAnnotate);
  addEventListener('pinz:mode', ensureAnnotate);
  ensureAnnotate();

  // Badge and element markers follow the items of this page.
  let seq = 0, shared = () => []; // shared(): element notes of other members (D15)
  // Markers load (pinz-markers.js) only when the page has an element note.
  let mkP;
  const markers = () => (mkP ||= import(lazy('pinz-markers.js')).then((m) => m.start({
    layer: shell.shell.root.appendChild(h('div', { class: 'mk' })),
    onPin: (it) => (it.open ? it.open() : notes.showNote(it.id)), request: () => update(), root: rootEl, t,
  })).catch((e) => { mkP = null; throw e; }));
  const update = async () => {
    const n = ++seq;
    try {
      const items = await store.listItemsByPage(ctx.cfg.site, ctx.id.pageKey);
      if (n !== seq) return;
      shell.setBadge(items.filter((i) => i.status === 'open').length, items.length);
      // Private notes come first, so they win on the same element. A shared copy of a local note gets no second pin.
      const els = items.filter((i) => i.kind === 'element').concat(shared().filter((s) => !items.some((i) => i.id === s.id)));
      if (hasSrc && ctx.cfg.markers && (els.length || mkP)) { const m = await markers(); if (n === seq) m.sync(els); }
    } catch {}
  };
  addEventListener('pinz:items', update);
  addEventListener('pinz:navigate', () => { mkP?.then((m) => m.watch()); update(); });
  update();
  // Members hub (D15): only a browser with the marker cookie loads pinz-members.js and calls the hub.
  if (ctx.cfg.members && hasSrc && document.cookie.split('; ').includes('pinz_m=1')) {
    import(lazy('pinz-members.js')).then((m) => m.default(window.Pinz, { member: feedback.setMember, redraw: shell.refresh, pins: (fn) => { shared = fn; update(); } }))
      .catch((e) => console.debug('Pinz: members not loaded', e));
  }
  try { if (hasSrc && sessionStorage.getItem('pinz.focus')) loadList(); } catch {} // D7: a jump from another page is waiting
}

if (document.body) init(); else document.addEventListener('DOMContentLoaded', init, { once: true });
