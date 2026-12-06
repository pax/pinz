// Pure data functions of the list: backup, legacy import, exports, search. No DOM (unit-tested with node --test).
import { toCsv, parseCsv } from './csv.js';
import { cleanUrl, pageKey } from '../identity.js';

const ts = (s) => Date.parse(s) || 0;
const KINDS = ['page', 'element', 'text'];
const httpUrl = (s) => { try { return /^https?:$/.test(new URL(s).protocol); } catch { return false; } };
const oneLine = (s) => String(s || '').replace(/\s+/g, ' ').trim();

// Text item (spec section 6). `ids` = { site, documentId, pageKey, cleanUrl, title, version }.
export const newTextItem = (id, ids, a, now = new Date().toISOString()) => ({
  id, ...ids, kind: 'text', note: '', status: 'open', annotationId: a.id, quote: a.quote, createdAt: a.createdAt || now, updatedAt: now, sent: [],
});

// ---- JSON backup (spec section 9) ----
export function makeBackup(site, items, hls, now = new Date().toISOString()) {
  const by = new Map();
  for (const { documentId, site: _s, ...a } of hls) {
    if (!by.has(documentId)) by.set(documentId, []);
    by.get(documentId).push(a);
  }
  return { format: 'pinz-backup', version: 1, exportedAt: now, site, items, highlights: [...by].map(([documentId, annotations]) => ({ documentId, annotations })) };
}

// Returns { data } or { error: 'format' | 'site' }.
export function parseBackup(text, site) {
  let data;
  try { data = JSON.parse(text); } catch { return { error: 'format' }; }
  if (!data || data.format !== 'pinz-backup' || data.version !== 1) return { error: 'format' };
  if (data.site !== site) return { error: 'site' };
  return { data };
}

// Merge rule: new id is added; same id: the record with the newer `updatedAt` wins; a tie keeps the existing record.
export function mergeBackup(data, site, items, hls) {
  const have = new Map(items.map((i) => [i.id, i]));
  const putItems = [], putHls = [];
  let kept = 0, skipped = 0;
  for (const i of data.items || []) {
    if (!i || typeof i.id !== 'string' || !i.id || !KINDS.includes(i.kind) || !httpUrl(i.cleanUrl) || (i.kind === 'text' && !(i.documentId && i.annotationId))) { skipped++; continue; }
    const old = have.get(i.id);
    if (old && ts(i.updatedAt) <= ts(old.updatedAt)) { kept++; continue; }
    putItems.push({ ...i, site });
  }
  const hhave = new Map(hls.map((r) => [r.documentId + '\0' + r.id, r]));
  for (const d of data.highlights || []) {
    if (!d || typeof d.documentId !== 'string' || !d.documentId.startsWith(`pinz:${site}:`)) { skipped++; continue; }
    for (const a of d.annotations || []) {
      if (!a || typeof a.id !== 'string' || typeof a.quote !== 'string') { skipped++; continue; }
      const old = hhave.get(d.documentId + '\0' + a.id);
      if (old && ts(a.updatedAt) <= ts(old.updatedAt)) { kept++; continue; }
      putHls.push({ ...a, documentId: d.documentId, site });
    }
  }
  return { putItems, putHls, kept, skipped };
}

// ---- Legacy dev-notes CSV: id, created, url, title, comment, selection, viewport, status, selector ----
// Each valid row with a new id becomes a `page` item. An existing id is kept unchanged. Only http(s) URLs.
export function legacyItems(text, existingIds, cfg, now = new Date().toISOString()) {
  const [head = [], ...rows] = parseCsv(text);
  const col = Object.fromEntries(head.map((n, i) => [n.trim(), i]));
  const out = { items: [], dup: 0, bad: 0 };
  if (col.id == null || col.url == null) return { ...out, bad: rows.length, header: false };
  const seen = new Set(existingIds);
  for (const r of rows) {
    const g = (k) => (col[k] == null ? '' : r[col[k]] ?? '');
    const id = g('id').trim();
    const url = g('url').trim();
    if (!id || !httpUrl(url) || !(g('comment') || g('selection'))) { out.bad++; continue; }
    if (seen.has(id)) { out.dup++; continue; }
    seen.add(id);
    out.items.push({
      id, site: cfg.site, pageKey: pageKey(url, cfg), cleanUrl: cleanUrl(url, cfg), title: g('title'), version: '',
      kind: 'page', note: g('comment'), status: g('status') === 'done' ? 'done' : 'open', quote: g('selection'),
      createdAt: ts(g('created')) ? new Date(ts(g('created'))).toISOString() : now, updatedAt: now, sent: [],
      legacy: { viewport: g('viewport'), selector: g('selector') },
    });
  }
  return { ...out, header: true };
}

// ---- List exports. An entry is { item, note, color, state } (see list.js). ----
const HEAD = ['id', 'kind', 'status', 'created', 'updated', 'page_url', 'page_title', 'quote', 'note', 'element_label', 'selector', 'target_state'];
export const entriesToCsv = (entries) => toCsv(HEAD, entries.map(({ item: i, note, state }) =>
  [i.id, i.kind, i.status, i.createdAt, i.updatedAt, i.cleanUrl, i.title, i.quote || '', note || '', i.target?.label || '', i.target?.selector || '', state || '']));

export const toMarkdown = (entries) => entries.map(({ item: i, note, state }) => {
  const text = [i.target && `[${i.target.label || '<' + i.target.tag + '>'}]`, note, i.quote && `“${i.quote}”`].filter(Boolean).map(oneLine).join(' ');
  return `- [${i.status === 'done' ? 'x' : ' '}] ${text} (${i.cleanUrl})${state === 'orphan' ? ' [text not found]' : ''}`;
}).join('\n');

// Plain text for one item. `t` gives the labels.
export function contextText({ item: i, note }, t) {
  const L = [note || ''];
  if (i.quote) L.push(`${t('sumQuote')}: “${oneLine(i.quote)}”`);
  if (i.target) L.push(`${t('sumElement')}: ${i.target.label || '<' + i.target.tag + '>'} (${i.target.selector})`);
  L.push(`${t('sumPage')}: ${i.title || ''}`.trim(), i.cleanUrl);
  return L.join('\n').trim();
}

// All words must occur in the note, quote, title, URL or element label.
export const matches = ({ item: i, note }, q) => {
  const hay = [note, i.quote, i.title, i.cleanUrl, i.target?.label].join('\n').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
};
