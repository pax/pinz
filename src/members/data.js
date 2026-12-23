// Pure functions of the members hub part: note records, batches, sent state, safe links (unit-tested with node --test).
export const MAX_NOTES = 50;
export const MAX_BYTES = 256 * 1024;
const TARGET_KEYS = ['pinzId', 'domId', 'selector', 'container', 'tag', 'label', 'href', 'table'];

const str = (v, max) => String(v ?? '').slice(0, max);
const iso = (v) => new Date(Date.parse(v) || 0).toISOString();
const targetOf = (t) => (t ? Object.fromEntries(TARGET_KEYS.filter((k) => t[k] != null).map((k) => [k, str(t[k], 2000)])) : null);

// A note is unsent when no hub entry has its current updatedAt. A withdrawn note never counts.
export const isUnsent = (item, hub) => item.withdrawn !== hub && !(item.sent || []).some((s) => s && s.hub === hub && s.rev === item.updatedAt);

// Hub record of a local item. `hl`: the highlight record of a `text` item; its comment is the note text.
// Note text is never cut: the hub refuses a text that is too long, and the member sees the reason.
export function toRecord(item, hl) {
  let highlight = null, note = item.note || '';
  if (item.kind === 'text' && hl) {
    const { documentId: _d, site: _s, ...a } = hl;
    highlight = a;
    note = hl.note || '';
  }
  return {
    id: item.id, kind: item.kind, page_key: item.pageKey || '', document_id: item.documentId || '', clean_url: item.cleanUrl,
    title: str(item.title, 1000), version: str(item.version, 100), note, quote: str(item.quote, 2000),
    target: targetOf(item.target), highlight, created_at: iso(item.createdAt), updated_at: iso(item.updatedAt),
  };
}

// Record of a message from the Feedback tab. `p` is the payload of the form. Without a page URL (general feedback,
// or the visitor removed it) nothing names the page: kind `site`, the site root, no page key, title or element.
export function feedbackRecord(p, { id, pageKey, documentId, origin, now }) {
  const page = !!p.page_url;
  return {
    id, kind: page ? 'page' : 'site', page_key: page ? pageKey : '', document_id: page ? documentId : '',
    clean_url: page ? p.page_url : origin + '/', title: page ? str(p.page_title, 1000) : '', version: str(p.version, 100),
    note: p.message, quote: p.context?.quote || '', target: page ? targetOf(p.context?.element) : null, highlight: null,
    created_at: now, updated_at: now,
  };
}

// True when the form holds the local note as it is. Then the hub gets the note itself, not a second copy.
export const sameAsItem = (item, p) => !!item && p.page_url === item.cleanUrl && p.message === String(item.note || '').trim()
  && !!item.note && (!item.target || !!p.context?.element) && (!item.quote || !!p.context?.quote);

const bytes = (v) => new TextEncoder().encode(JSON.stringify(v)).length;

// Splits records into requests of at most 50 notes and 256 KB. A record that cannot fit goes to `tooBig`.
export function batches(records, project) {
  const out = [], tooBig = [];
  const empty = bytes({ project, notes: [] });
  let cur = [], size = empty;
  for (const r of records) {
    const n = bytes(r);
    if (empty + n > MAX_BYTES) { tooBig.push(r); continue; }
    if (cur.length && (cur.length === MAX_NOTES || size + n + 1 > MAX_BYTES)) { out.push(cur); cur = []; size = empty; }
    size += n + (cur.length ? 1 : 0); // the comma
    cur.push(r);
  }
  if (cur.length) out.push(cur);
  return { batches: out, tooBig };
}

// A link from the hub becomes an href only when it is http(s) on the origin of this site.
export function safeLink(url, origin) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) && u.origin === origin ? u.href : '';
  } catch { return ''; }
}
