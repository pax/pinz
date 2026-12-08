// Tab "My annotations": cross-page list with search, jump, edit, delete, exports and imports (spec sections 6 and 9).
import { h, uuid } from '../dom.js';
import { resolve } from '../target.js';
import { flash } from '../picker.js';
import { cleanUrl, pageKey, documentId } from '../identity.js';
import { buildMail, mailSubject, openMail, siteLabel } from '../mail.js';
import { newTextItem, makeBackup, parseBackup, mergeBackup, legacyItems, entriesToCsv, toMarkdown, contextText, matches } from './data.js';

const CSS = `
input[type=search]{width:100%;padding:6px 8px;border:1px solid var(--bd);border-radius:3px;background:var(--bg);margin:6px 0}
[aria-pressed=true]{color:var(--fg);font-weight:600;text-decoration:none}
.grp{display:grid;grid-template-columns:auto 1fr;gap:0 10px;align-items:baseline;margin:6px 0}.grp>.mut{margin:0}.links{display:flex;flex-wrap:wrap;gap:0 14px}
.q{margin:6px 0;padding:2px 8px;border-left:3px solid var(--bd);color:var(--mut);white-space:pre-wrap;word-break:break-word}
.acts a{display:inline-flex;align-items:center;min-height:24px;padding:2px 0;color:var(--ac);text-decoration:underline;text-decoration-color:transparent;text-underline-offset:3px}.acts a:hover{text-decoration-color:currentColor}
.meta a{color:var(--ac)}
details{margin:10px 0}summary{cursor:pointer;font-weight:600}
`;
const view = { el: null, list: null, status: null, scope: 'page', q: '', editId: null, delId: null, msg: '', fallback: '', msgAt: 0, focus: '', shown: [] };
const say = (msg, fallback = '') => Object.assign(view, { msg, fallback, msgAt: Date.now() });
let api, Pinz, t, store, seq = 0;
const now = () => new Date().toISOString();
const here = (i) => i.pageKey === Pinz.context().pageKey;
const hlKey = (d, id) => d + '\0' + id;

// api = { an(): annotator or null, settled(): Promise, reinit(), supported }
export function setup(a) {
  api = a; Pinz = a.Pinz; t = a.t; store = Pinz.store;
  Pinz.shell.root.append(h('style', {}, CSS));
}

// Jump to an item on this page (also used by the cross-page jump, spec D7). Returns true when done.
export function focusItem(i) {
  if (i.kind === 'text') {
    const an = api.an();
    if (!an || an.documentId !== i.documentId || !an.getRange(i.annotationId)) return false;
    an.focus(i.annotationId);
    return true;
  }
  if (i.kind === 'element') {
    const r = resolve(i.target);
    if (r.state !== 'resolved') return false;
    r.el.scrollIntoView({ block: 'center' });
    flash(Pinz.shell.root, r.el);
  }
  return true;
}

function go(i) {
  if (here(i)) {
    if (focusItem(i)) { if (i.kind !== 'page') Pinz.close(); return; }
    say(t('goFail'));
    return draw();
  }
  try { sessionStorage.setItem('pinz.focus', JSON.stringify({ itemId: i.id })); } catch {}
  location.href = i.cleanUrl;
}

async function entries() {
  await api.settled();
  const c = Pinz.context(), site = Pinz.config.site, an = api.an();
  const [items, hls] = await Promise.all([view.scope === 'page' ? store.listItemsByPage(site, c.pageKey) : store.listItems(site), store.listSiteHighlights(site)]);
  const byKey = new Map(hls.map((r) => [hlKey(r.documentId, r.id), r]));
  return items.map((item) => {
    const live = an && item.kind === 'text' && item.documentId === an.documentId ? an.get(item.annotationId) : null;
    const hl = live || (item.kind === 'text' && byKey.get(hlKey(item.documentId, item.annotationId))) || null;
    let state = '';
    if (item.kind === 'element' && here(item)) state = resolve(item.target).state;
    else if (live) state = an.getRange(item.annotationId) ? 'ok' : 'orphan';
    return { item, hl, state, color: hl?.color, note: item.kind === 'text' ? hl?.note || '' : item.note };
  }).sort((a, b) => (a.item.createdAt < b.item.createdAt ? 1 : -1));
}

async function draw() {
  const el = view.el, mine = ++seq;
  if (!el || !el.isConnected) return;
  let all;
  try { all = await entries(); } catch { view.status.replaceChildren(h('span', { class: 'err', role: 'alert' }, t('storeFail'))); return; }
  if (mine !== seq || !el.isConnected) return;
  view.shown = all.filter((e) => matches(e, view.q));
  view.status.replaceChildren(view.msg, view.fallback && h('textarea', { readonly: true, 'aria-label': t('copyCtx'), value: view.fallback }));
  view.list.replaceChildren(...(view.shown.length ? view.shown.map(row) : [h('li', { class: 'mut' }, t('emptyList'))]));
  if (view.focus) { view.list.querySelector(`[data-f="${view.focus}"]`)?.focus(); view.focus = ''; }
}

const saveItem = (i) => store.putItem({ ...i, updatedAt: now() }).then(draw);

async function setNote({ item: i, hl }, text) {
  if (i.kind !== 'text') return saveItem({ ...i, note: text });
  const an = api.an();
  if (an && an.documentId === i.documentId && an.get(i.annotationId)) an.update(i.annotationId, { note: text || null }); // Penciled writes the record and fires `update`
  else if (hl) {
    const rec = { ...hl, updatedAt: now() };
    if (text) rec.note = text; else delete rec.note;
    await store.putHighlight(rec);
  }
  return saveItem(i);
}

async function remove({ item: i }) {
  view.delId = null;
  if (i.kind === 'text') {
    const an = api.an();
    if (an && an.documentId === i.documentId && an.get(i.annotationId)) an.remove(i.annotationId);
    else await store.deleteHighlight(i.documentId, i.annotationId);
  }
  await store.deleteItem(i.id);
  draw();
}

async function copy(text) {
  try { await navigator.clipboard.writeText(text); say(t('copied')); }
  catch { say(t('copyFail'), text); }
  draw();
}

function download(name, text, type) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  Pinz.shell.root.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function editor(e) {
  const ta = h('textarea', { 'aria-label': t('noteText'), value: e.note });
  return h('form', { class: 'note', onsubmit: (ev) => { ev.preventDefault(); const v = ta.value.trim(); if (!v && e.item.kind !== 'text') return; view.editId = null; setNote(e, v); } },
    ta, h('div', { class: 'row' }, h('button', { type: 'submit', class: 'pri' }, t('save')), h('button', { type: 'button', onclick: () => { view.editId = null; draw(); } }, t('cancel'))));
}

function row(e) {
  const { item: i, note, state } = e;
  if (view.editId === i.id) return h('li', {}, editor(e));
  const kind = i.kind === 'page' ? t('kindPage') : i.kind === 'element' ? `${t('kindElement')}: ${i.target.label || `<${i.target.tag}>`}` : t('kindText');
  const warn = { notfound: t('notFound'), ambiguous: t('ambiguous'), orphan: t('textNotFound') }[state];
  const ctxTxt = () => contextText(e, t);
  const f = (name) => ({ 'data-f': name + i.id });
  const lock = Pinz.config.readOnly && i.kind === 'text'; // read-only: Penciled highlights cannot change
  const acts = [
    h('label', {}, h('input', { type: 'checkbox', checked: i.status === 'done', onchange: (ev) => saveItem({ ...i, status: ev.target.checked ? 'done' : 'open' }) }), t('done')),
    !lock && h('button', { type: 'button', ...f('edit'), onclick: () => { view.editId = i.id; view.focus = ''; draw().then(() => view.list.querySelector('textarea')?.focus()); } }, t('edit')),
    lock ? null : view.delId === i.id
      ? [h('button', { type: 'button', class: 'pri', ...f('yes'), onclick: () => remove(e) }, t('confirmDel')), h('button', { type: 'button', onclick: () => { view.delId = null; view.focus = 'del' + i.id; draw(); } }, t('cancel'))]
      : h('button', { type: 'button', ...f('del'), onclick: () => { view.delId = i.id; view.focus = 'yes' + i.id; draw(); } }, t('del')),
    here(i) && i.kind !== 'page' && (i.kind === 'element' || api.an()) && h('button', { type: 'button', onclick: () => go(i) }, t('go')),
    !here(i) && h('button', { type: 'button', onclick: () => go(i) }, t('openPage')),
    h('button', { type: 'button', onclick: () => copy(ctxTxt()) }, t('copyCtx')),
    Pinz.config.email && h('a', { href: `mailto:${Pinz.config.email}?subject=${encodeURIComponent(i.title || Pinz.config.site)}&body=${encodeURIComponent(ctxTxt())}` }, t('email')),
  ];
  return h('li', { class: 'note' + (i.status === 'done' ? ' done' : '') },
    h('div', { class: 'meta' }, kind, warn && h('span', { class: 'warn' }, ' · ' + warn)),
    view.scope === 'site' && h('div', { class: 'meta' }, h('a', { href: i.cleanUrl, onclick: (ev) => { ev.preventDefault(); go(i); } }, i.title || i.cleanUrl)),
    i.quote && h('p', { class: 'q' }, `“${i.quote}”`),
    note && h('p', { class: 'txt' }, note),
    h('div', { class: 'acts' }, acts.flat()),
    i.sent?.length > 0 && h('div', { class: 'meta' }, t('sent', { n: i.sent.length })));
}

// ---- exports and imports ----
const siteData = async () => { const s = Pinz.config.site; const [items, hls] = await Promise.all([store.listItems(s), store.listSiteHighlights(s)]); return { items, hls }; };

async function apply({ putItems, putHls }) {
  await Promise.all([...putItems.map((i) => store.putItem(i)), ...putHls.map((r) => store.putHighlight(r))]);
  api.reinit(); // the page re-reads its highlights
}

async function restore(text) {
  const site = Pinz.config.site;
  const p = parseBackup(text, site);
  if (p.error) { say(t(p.error === 'site' ? 'badSite' : 'bad')); return; }
  const { items, hls } = await siteData();
  const m = mergeBackup(p.data, site, items, hls);
  await apply(m);
  say(t('restored', { n: m.putItems.length + m.putHls.length, k: m.kept, s: m.skipped }));
}

async function importW3C(text) {
  const { fromW3C } = await import('penciled'); // loaded on use: the W3C helpers share a module with the Penciled engine
  const raw = JSON.parse(text), c = Pinz.context(), cfg = Pinz.config, site = cfg.site;
  const { items, hls } = await siteData();
  const docs = new Map(), newItems = [];
  for (const w of [].concat(raw)) {
    const [a] = fromW3C(w);
    if (!a) continue;
    let src = [].concat(w.target)[0]?.source;
    try { if (!/^https?:$/.test(new URL(src).protocol)) throw 0; } catch { src = c.cleanUrl; }
    const key = pageKey(src, cfg), doc = documentId(site, key, c.rootId);
    if (!docs.has(doc)) docs.set(doc, []);
    docs.get(doc).push(a);
    if (!items.some((i) => i.documentId === doc && i.annotationId === a.id)) newItems.push(newTextItem(uuid(), { site, documentId: doc, pageKey: key, cleanUrl: cleanUrl(src, cfg), title: '', version: cfg.version }, a));
  }
  const m = mergeBackup({ items: newItems, highlights: [...docs].map(([documentId, annotations]) => ({ documentId, annotations })) }, site, items, hls);
  await apply(m);
  say(t('imported', { n: m.putHls.length, d: m.kept, s: m.skipped }));
}

async function importLegacy(text) {
  const { items } = await siteData();
  const r = legacyItems(text, items.map((i) => i.id), Pinz.config);
  if (!r.header) { say(t('bad')); return; }
  await Promise.all(r.items.map((i) => store.putItem(i)));
  say(t('imported', { n: r.items.length, d: r.dup, s: r.bad }));
}

async function exportW3C() {
  const { toW3C } = await import('penciled');
  const { items, hls } = await siteData(), urls = new Map(items.filter((i) => i.kind === 'text').map((i) => [i.documentId, i.cleanUrl]));
  const by = new Map();
  for (const { documentId: d, site: _s, ...a } of hls) { if (!by.has(d)) by.set(d, []); by.get(d).push(a); }
  const out = [...by].flatMap(([d, list]) => toW3C(list, { source: urls.get(d) }));
  if (!out.length) { say(t('noItems')); return; }
  download(`pinz-${Pinz.config.site}-highlights.w3c.json`, JSON.stringify(out, null, 2), 'application/json');
}

function tools() {
  const act = (fn) => async () => { say(''); try { await fn(); } catch (e) { console.debug('Pinz', e); say(t('bad')); } draw(); };
  const btn = (label, fn) => h('button', { type: 'button', onclick: act(fn) }, label);
  const file = (id, label, accept, fn) => {
    const inp = h('input', { type: 'file', accept, hidden: true, 'data-pinz-file': id, onchange: () => { const f = inp.files[0]; inp.value = ''; if (f) act(async () => fn(await f.text()))(); } });
    return [inp, h('button', { type: 'button', onclick: () => inp.click() }, label)];
  };
  const site = Pinz.config.site;
  const csvOrMd = (fn) => () => { if (!view.shown.length) { say(t('noItems')); return; } return fn(view.shown); };
  const csvName = `pinz-${site}.csv`;
  const emailList = (shown) => {
    const m = buildMail({ to: Pinz.config.email, subject: mailSubject(siteLabel(), shown.length, t), entries: shown, t, file: csvName });
    if (m.cut) download(csvName, entriesToCsv(shown), 'text/csv;charset=utf-8'); // the mail text holds only whole items; the file holds all
    openMail(m.url);
  };
  const grp = (label, ...links) => h('div', { class: 'grp' }, h('span', { class: 'mut' }, label + ':'), h('div', { class: 'links' }, ...links));
  return h('details', {}, h('summary', {}, t('tools')), h('p', { class: 'mut' }, t('toolsHint')),
    grp(t('grpSend'), btn(t('emailList'), csvOrMd(emailList))),
    grp(t('grpSave'),
      btn(t('expCsv'), csvOrMd((s) => download(csvName, entriesToCsv(s), 'text/csv;charset=utf-8'))),
      btn(t('backup'), async () => { const { items, hls } = await siteData(); download(`pinz-${site}-backup-${now().slice(0, 10)}.json`, JSON.stringify(makeBackup(site, items, hls), null, 2), 'application/json'); }),
      btn(t('copyMd'), csvOrMd((s) => copy(toMarkdown(s)))),
      btn(t('expW3c'), exportW3C)),
    grp(t('grpLoad'),
      file('backup', t('restore'), '.json,application/json', restore),
      file('w3c', t('impW3c'), '.json,application/json', importW3C),
      file('legacy', t('impLegacy'), '.csv,text/csv', importLegacy)));
}

// Render function of the tab. pinz.js owns the tab (id and label) and calls this after it loads the chunk.
export const render = (el) => {
  Object.assign(view, { el, editId: null, delId: null, focus: '' });
  if (Date.now() - view.msgAt > 5000) say(''); // a message shows for a few seconds, also over a redraw of the tab
  const scopeBtn = (s, label) => h('button', { type: 'button', 'aria-pressed': String(view.scope === s), onclick: (ev) => {
    view.scope = s;
    for (const b of ev.target.parentNode.children) b.setAttribute('aria-pressed', String(b === ev.target));
    draw();
  } }, label);
  view.list = h('ul', { class: 'notes' });
  view.status = h('div', { role: 'status', class: 'mut' });
  el.replaceChildren(...[
    h('div', { class: 'row' }, scopeBtn('page', t('lPage')), scopeBtn('site', t('lSite'))),
    h('input', { type: 'search', 'aria-label': t('search'), placeholder: t('search'), value: view.q, oninput: (ev) => { view.q = ev.target.value; draw(); } }),
    api.supported ? null : h('p', { class: 'warn' }, t('noHl')),
    view.status, view.list, tools()].filter(Boolean));
  draw();
};
