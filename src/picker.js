// Explicit pick mode (spec section 5, handoff "Pick an element").
import { h } from './dom.js';
import { labelOf } from './target.js';

const BLOCK = ['click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'submit', 'keydown'];

export const describe = (el) => `<${el.localName}> ${labelOf(el).slice(0, 60)}`.trim();

function place(o, el) {
  const r = el.getBoundingClientRect();
  Object.assign(o.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
}

// Brief outline on an element ("Show").
export function flash(root, el) {
  const o = h('div', { class: 'outline flash' });
  root.append(o);
  const end = Date.now() + 1600;
  (function f() {
    place(o, el);
    if (Date.now() < end) requestAnimationFrame(f); else o.remove();
  })();
}

export function startPicker({ root, host, t, startEl, onPick, onCancel }) {
  let cur = null;
  const outline = h('div', { class: 'outline' });
  const live = h('span', { class: 'sr', 'aria-live': 'polite' });
  const bar = h('div', { class: 'bar', role: 'group', 'aria-label': t('pickHelp'), tabindex: '-1' },
    h('span', {}, t('pickHelp')), h('button', { type: 'button', onclick: () => end(onCancel) }, t('cancel')), live);
  root.append(outline, bar);

  const usable = (el) => el && el.nodeType === 1 && el !== host && !host.contains(el) && el !== document.documentElement;
  const set = (el, scroll) => {
    if (!usable(el)) return;
    cur = el;
    place(outline, el);
    live.textContent = t('pickCurrent', { label: describe(el) });
    if (scroll) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const sib = (el, dir) => { let n = el[dir]; while (n && n === host) n = n[dir]; return n; };
  const reposition = () => cur && place(outline, cur);

  function end(cb, arg) {
    for (const ev of BLOCK) removeEventListener(ev, onBlock, true);
    removeEventListener('pointerover', onOver, true);
    removeEventListener('focusin', onOver, true);
    removeEventListener('scroll', reposition, true);
    removeEventListener('resize', reposition);
    outline.remove();
    bar.remove();
    cb(arg);
  }

  function onOver(e) { if (!e.composedPath().includes(host)) set(e.target); }

  function onKey(e, inside) {
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return end(onCancel); }
    const move = { ArrowUp: () => cur.parentElement, ArrowDown: () => { let n = cur.firstElementChild; while (n === host) n = n.nextElementSibling; return n; }, ArrowLeft: () => sib(cur, 'previousElementSibling'), ArrowRight: () => sib(cur, 'nextElementSibling') }[k];
    const onButton = inside && e.composedPath()[0].localName === 'button';
    if ((move || k === 'Enter') && !(onButton && k === 'Enter')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (k === 'Enter') return end(onPick, cur);
      if (cur) set(move(), true);
    } else if (!inside) e.stopImmediatePropagation();
  }

  function onBlock(e) {
    const inside = e.composedPath().includes(host);
    if (e.type === 'keydown') return onKey(e, inside);
    if (inside) return; // the instruction bar must keep working
    e.stopImmediatePropagation();
    if (e.type !== 'touchstart' && e.type !== 'touchend') e.preventDefault();
    if (e.type === 'pointerdown') set(e.target);
    if (e.type === 'click' && usable(e.target)) end(onPick, e.target);
  }

  // Add listeners after the gesture that opened the picker has finished.
  setTimeout(() => {
    for (const ev of BLOCK) addEventListener(ev, onBlock, { capture: true, passive: ev.startsWith('touch') });
    addEventListener('pointerover', onOver, true);
    addEventListener('focusin', onOver, true);
    addEventListener('scroll', reposition, true);
    addEventListener('resize', reposition);
  }, 0);
  set(usable(startEl) ? startEl : document.body, true);
  bar.focus({ preventScroll: true });
}
