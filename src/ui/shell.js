// Shadow DOM host, launcher, dialog and tab registry. B3 adds its tab with addTab().
import { h } from '../dom.js';
import { t } from '../i18n.js';
import { CSS_TEXT } from './style.js';

const tabs = [];
let active = '';
let wrap, launcher, panel, tabBar, body, titleEl;
export const shell = { host: null, root: null, prevFocus: null };

const visible = () => tabs.filter((x) => !x.hidden?.());
const current = () => visible().find((x) => x.id === active) || visible()[0];

export function addTab(tab) {
  tabs.push(tab); // { id, label(), render(container), hidden?() }
}

export function mount() {
  const host = (shell.host = document.createElement('pinz-root'));
  const sr = host.attachShadow({ mode: 'open' });
  titleEl = h('h2', { id: 'pz-title' }, t('title'));
  tabBar = h('div', { class: 'tabs', role: 'tablist' });
  body = h('div', { role: 'tabpanel' });
  panel = h('div', { class: 'panel', role: 'dialog', 'aria-labelledby': 'pz-title', tabindex: '-1', hidden: true },
    h('div', { class: 'head' }, titleEl, h('button', { type: 'button', onclick: close, 'aria-label': t('close') }, '×')), tabBar, body);
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  launcher = h('button', { type: 'button', class: 'launcher', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', onclick: () => (panel.hidden ? open() : close()) }, t('launcher'));
  wrap = shell.root = h('div', { class: 'pz' }, launcher, panel);
  sr.append(h('style', {}, CSS_TEXT), wrap);
  document.documentElement.append(host);
}

export function render() {
  const cur = current();
  if (!cur) return;
  active = cur.id;
  tabBar.replaceChildren(...visible().map((x) =>
    h('button', { type: 'button', role: 'tab', 'aria-selected': String(x.id === active), onclick: () => open(x.id) }, x.label())));
  body.replaceChildren();
  cur.render(body);
}

export function open(id) {
  if (id) active = id;
  const a = document.activeElement;
  if (a && a !== shell.host && a !== document.body) shell.prevFocus = a;
  panel.hidden = false;
  launcher.hidden = false;
  launcher.setAttribute('aria-expanded', 'true');
  render();
  panel.focus({ preventScroll: true });
}

export function close() {
  panel.hidden = true;
  launcher.setAttribute('aria-expanded', 'false');
  launcher.focus({ preventScroll: true });
}

// Hide the panel while the picker runs; open() brings it back.
export function hide() {
  panel.hidden = true;
  launcher.hidden = true;
}

export const isOpen = () => !panel.hidden;
export const refresh = () => { if (isOpen()) render(); };
