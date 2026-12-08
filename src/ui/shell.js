// Shadow DOM host, launcher, dialog and tab registry. B3 adds its tab with addTab().
import { h, pinIcon } from '../dom.js';
import { t, getLang } from '../i18n.js';
import { CSS_TEXT } from './style.js';

const tabs = [];
let active = '';
let wrap, launcher, badge, panel, tabBar, body, titleEl, modeBox, modeInput, modeApi;
export const shell = { host: null, root: null, prevFocus: null };

const visible = () => tabs.filter((x) => !x.hidden?.());
const current = () => visible().find((x) => x.id === active) || visible()[0];

export function addTab(tab) {
  tabs.push(tab); // { id, label(), render(container), hidden?() }
}

// opts.mode = { avail(), on(), set(on), launch() }: the highlight switch and the first-click hook (spec D13).
export function mount(opts = {}) {
  modeApi = opts.mode;
  const host = (shell.host = document.createElement('pinz-root'));
  const sr = host.attachShadow({ mode: 'open' });
  titleEl = h('h2', { id: 'pz-title' }, t('title'));
  modeInput = h('input', { type: 'checkbox', role: 'switch', onchange: () => modeApi.set(modeInput.checked) });
  modeBox = h('label', { class: 'mode', hidden: true }, modeInput, t('modeLabel'));
  tabBar = h('div', { class: 'tabs', role: 'tablist' });
  body = h('div', { role: 'tabpanel' });
  panel = h('div', { class: 'panel', role: 'dialog', 'aria-labelledby': 'pz-title', tabindex: '-1', hidden: true },
    h('div', { class: 'head' }, titleEl, modeBox, h('button', { type: 'button', onclick: close, 'aria-label': t('close') }, '×')), tabBar, body,
    opts.credit === false ? null : h('p', { class: 'credit' }, h('a', { href: 'https://github.com/pax/pinz/blob/main/docs/quick-guide.md' + (getLang() === 'ro' ? '#ro' : ''), target: '_blank', rel: 'noopener' }, 'Pinz')));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
  badge = h('span', { class: 'badge', 'aria-hidden': 'true', hidden: true });
  launcher = h('button', { type: 'button', class: 'launcher', 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': t('launcher'), title: t('launcher'),
    onclick: () => { if (!panel.hidden) return close(); modeApi?.launch(); open(); } }, pinIcon(), badge);
  wrap = shell.root = h('div', { class: 'pz' }, launcher, panel);
  sr.append(h('style', {}, CSS_TEXT), wrap);
  document.documentElement.append(host);
}

// Badge: n open items on this page; total > 0 with n = 0 shows a dot.
export function setBadge(n, total) {
  const base = t('launcher');
  badge.hidden = !total;
  badge.className = n ? 'badge' : 'badge dot';
  badge.textContent = n ? String(n) : '';
  launcher.setAttribute('aria-label', n ? t('launcherOpen', { base, n }) : total ? t('launcherDone', { base }) : base);
}

export function render() {
  const cur = current();
  if (!cur) return;
  modeBox.hidden = !modeApi?.avail();
  modeInput.checked = !!modeApi?.on();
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
export const activeId = () => active;
export const refresh = () => { if (isOpen()) render(); };
