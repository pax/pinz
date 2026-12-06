import { readConfig } from './config.js';
import { ctx, recompute, rootEl } from './context.js';
import { setLang, t } from './i18n.js';
import { h } from './dom.js';
import { store } from './store.js';
import * as shell from './ui/shell.js';
import * as feedback from './ui/feedback.js';
import * as notes from './ui/notes.js';

const VERSION = '0.1.0';

function init() {
  if (window.Pinz) return;
  const script = document.currentScript || document.querySelector('script[data-site][src*="pinz"]');
  ctx.script = script;
  ctx.cfg = readConfig(script, window);
  if (!ctx.cfg.site) { console.warn('Pinz: data-site is required.'); ctx.cfg.site = location.hostname; }
  setLang(ctx.cfg.lang);
  recompute();
  feedback.loadDraft();
  shell.addTab(feedback.tab);
  shell.addTab(notes.tab);
  // The list loads on first use (pinz-list.js, spec D2): it works on every page, with or without highlights.
  const hasSrc = script && script.src;
  const lazy = (file) => new URL(file, script.src).href;
  let listP;
  const loadList = () => (listP ||= import(lazy('pinz-list.js')).then((m) => m.default(window.Pinz)));
  if (hasSrc) {
    shell.addTab({ id: 'annotations', label: () => t('tabList'), render: (el) => loadList().then((r) => r(el)).catch((e) => { listP = null; console.debug('Pinz: list not loaded', e); el.replaceChildren(h('p', { class: 'err', role: 'alert' }, t('errLoad'))); }) });
  }

  // Navigation (D8). Event 'pinz:navigate' fires when the page key or the root changes.
  const check = (force) => {
    if (recompute() || force === true) {
      window.dispatchEvent(new CustomEvent('pinz:navigate', { detail: ctx.id }));
      feedback.onNavigate();
    }
  };
  for (const m of ['pushState', 'replaceState']) {
    const orig = history[m];
    history[m] = function () { const r = orig.apply(this, arguments); setTimeout(check, 0); return r; };
  }
  addEventListener('popstate', () => check());
  addEventListener('hashchange', () => check());

  shell.mount();
  window.Pinz = {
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
    renderTabs: shell.refresh,
    shell: { root: shell.shell.root, host: shell.shell.host },
    t,
  };

  // pinz-annotate.js: only when annotation is on and the browser has the Highlight API.
  if (hasSrc && ctx.cfg.annotate && window.CSS && CSS.highlights) import(lazy('pinz-annotate.js')).then((m) => m.default(window.Pinz)).catch((e) => console.debug('Pinz: annotate not loaded', e));
  try { if (hasSrc && sessionStorage.getItem('pinz.focus')) loadList(); } catch {} // D7: a jump from another page is waiting
}

if (document.body) init(); else document.addEventListener('DOMContentLoaded', init, { once: true });
