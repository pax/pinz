// Element evidence and exact resolution (spec section 5).
const GEN = /\d{4,}|[0-9a-f]{8,}/i;
const clean = (s) => (s || '').replace(/\s+/g, ' ').trim();
const esc = (s) => CSS.escape(s);

export const labelOf = (el) =>
  clean(el.getAttribute('aria-label') || el.getAttribute('alt') || el.getAttribute('title') || el.textContent || el.getAttribute('placeholder') || el.getAttribute('name')).slice(0, 120);

export function normHref(href, doc = document) {
  try {
    const u = new URL(href, doc.baseURI);
    return u.origin + u.pathname + u.search;
  } catch { return ''; }
}

const stable = (el, doc) => !!el.id && !GEN.test(el.id) && doc.querySelectorAll('#' + esc(el.id)).length === 1;

function pathOf(el, rootSel, doc) {
  const rootEl = doc.querySelector(rootSel);
  const anchor = (a) => a === rootEl || a === doc.body || stable(a, doc);
  const base = (a) => (a === rootEl ? rootSel : a === doc.body ? 'body' : '#' + esc(a.id));
  let a = el.parentElement;
  while (a && !anchor(a)) a = a.parentElement;
  a = a || doc.body;
  const container = base(a);
  if (anchor(el)) return { selector: base(el), container };
  const steps = [];
  for (let n = el; n && n !== a; n = n.parentElement) {
    const tag = n.localName;
    const idx = [...n.parentElement.children].filter((c) => c.localName === tag).indexOf(n) + 1;
    steps.unshift(`${tag}:nth-of-type(${idx})`);
  }
  return { selector: container + ' > ' + steps.join(' > '), container };
}

export function build(el, rootSel = 'body', doc = document) {
  const { selector, container } = pathOf(el, rootSel, doc);
  const t = {
    pinzId: el.getAttribute('data-pinz-id') || '',
    domId: stable(el, doc) ? el.id : '',
    selector,
    container,
    tag: el.localName,
    label: labelOf(el),
    href: el.getAttribute('href') != null ? normHref(el.getAttribute('href'), doc) : '',
    table: '',
  };
  const table = el.localName === 'tr' && el.closest('table');
  if (table) t.table = pathOf(table, rootSel, doc).selector;
  return t;
}

export function resolve(t, doc = document) {
  const q = (s) => { try { return [...doc.querySelectorAll(s)]; } catch { return []; } };
  const ok = (el) => ({ state: 'resolved', el });
  const bad = (state) => ({ state, el: null });
  if (t.pinzId) {
    const m = q(`[data-pinz-id="${t.pinzId.replace(/["\\]/g, '\\$&')}"]`);
    if (m.length === 1) return ok(m[0]);
    if (m.length > 1) return bad('ambiguous');
  }
  if (t.domId) {
    const m = q('#' + esc(t.domId));
    if (m.length > 1) return bad('ambiguous');
    if (m.length === 1 && m[0].localName === t.tag) return ok(m[0]);
  }
  if (t.href && t.container) {
    const m = q(`${t.container} ${t.tag}`).filter((e) => e.getAttribute('href') != null && normHref(e.getAttribute('href'), doc) === t.href);
    if (m.length === 1) return ok(m[0]);
    if (m.length > 1) {
      // Several links to the same place: only the label can tell them apart; never the position.
      const same = m.filter((e) => labelOf(e) === t.label);
      return same.length === 1 ? ok(same[0]) : bad('ambiguous');
    }
  }
  const m = q(t.selector);
  if (m.length === 1 && m[0].localName === t.tag && labelOf(m[0]) === t.label) return ok(m[0]);
  return bad('notfound');
}
