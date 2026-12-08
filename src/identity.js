// Page identity (spec section 4). `href` is a string; callbacks get a URL object (Location-like).
// queryKeys ['*'] keeps every parameter except tracking ones (extension build).
const TRACKING = /^(utm_.*|fbclid|gclid|mc_eid|ref)$/i;
function parts(href, cfg) {
  const u = new URL(href);
  const p = new URLSearchParams();
  const all = (cfg.queryKeys || []).includes('*');
  const keys = all ? [...new Set(u.searchParams.keys())].filter((k) => !TRACKING.test(k)) : cfg.queryKeys || [];
  for (const k of [...keys].sort()) for (const v of u.searchParams.getAll(k)) p.append(k, v);
  const q = p.toString();
  const rk = cfg.routeKey ? String(cfg.routeKey(u) ?? '') : '';
  return { u, q: q ? '?' + q : '', rk: rk ? '#' + rk : '' };
}

export function cleanUrl(href, cfg = {}) {
  const { u, q, rk } = parts(href, cfg);
  return u.origin + u.pathname + q + rk; // origin has no credentials
}

export function pageKey(href, cfg = {}) {
  const { u, q, rk } = parts(href, cfg);
  return cfg.pageKey ? String(cfg.pageKey(u)) : u.pathname + q + rk;
}

export const rootId = (rootEl, rootSel) => (rootEl && rootEl.id) || rootSel;
export const documentId = (site, key, root) => `pinz:${site}:${key}:${root}`;
