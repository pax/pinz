// Element markers (spec D13): a dashed outline through one attribute on the element, and a pin button in the Pinz layer.
import { h, pinIcon } from './dom.js';
import { resolve } from './target.js';

const MARK = 'data-pinz-marked';
const STYLE = `[${MARK}]{outline:2px dashed #e8590c;outline-offset:2px}`;

// layer: element in the Pinz shadow root. onPin(item). request(): ask the caller to run sync() again. root(): content root.
export function start({ layer, onPin, request, root, t }) {
  let pins = new Map(); // item id -> { el, btn }
  let raf = 0, timer = 0, mo;
  document.head.append(h('style', { 'data-pinz-style': '' }, STYLE));

  function place() {
    raf = 0;
    for (const { el, btn } of pins.values()) {
      const r = el.getBoundingClientRect();
      btn.hidden = !r.width && !r.height;
      btn.style.left = Math.max(0, Math.min(r.right - 12, innerWidth - 26)) + 'px';
      btn.style.top = Math.max(0, r.top - 12) + 'px';
    }
  }
  const later = () => { raf ||= requestAnimationFrame(place); };
  addEventListener('resize', later);
  addEventListener('scroll', later, true);

  // Watch the content root; the observer is throttled.
  function watch() {
    mo?.disconnect();
    mo ||= new MutationObserver(() => { timer ||= setTimeout(() => { timer = 0; request(); }, 150); });
    mo.observe(root(), { childList: true, subtree: true, characterData: true });
  }
  watch();

  return {
    watch,
    // items: element items of this page (empty when markers are off).
    sync(items) {
      const next = new Map();
      for (const it of items) {
        const r = resolve(it.target);
        if (r.state !== 'resolved' || [...next.values()].some((n) => n.el === r.el)) continue;
        const old = pins.get(it.id);
        const btn = old && old.el === r.el ? old.btn : h('button', { type: 'button', 'aria-label': t('pinNote', { label: it.target.label || `<${it.target.tag}>` }), onclick: () => onPin(it) }, pinIcon(14));
        next.set(it.id, { el: r.el, btn });
      }
      for (const [id, p] of pins) if (next.get(id)?.btn !== p.btn) p.btn.remove();
      const els = new Set([...next.values()].map((n) => n.el));
      for (const e of document.querySelectorAll(`[${MARK}]`)) if (!els.has(e)) e.removeAttribute(MARK);
      for (const { el, btn } of next.values()) { el.setAttribute(MARK, ''); layer.append(btn); }
      pins = next;
      place();
    },
  };
}
