// Current page identity. Recomputed on navigation (D8).
import { cleanUrl, pageKey, rootId, documentId } from './identity.js';

export const ctx = { cfg: null, script: null, id: null };

export const rootEl = () => document.querySelector(ctx.id.rootSel) || document.body;

export function compute() {
  const { cfg } = ctx;
  const rootSel = (cfg.root && document.querySelector(cfg.root) && cfg.root) || (document.querySelector('main') ? 'main' : 'body');
  const key = pageKey(location.href, cfg);
  const rid = rootId(document.querySelector(rootSel), rootSel);
  return {
    pageKey: key,
    cleanUrl: cleanUrl(location.href, cfg),
    rootSel,
    rootId: rid,
    documentId: documentId(cfg.site, key, rid),
  };
}

export function recompute() {
  const next = compute();
  const old = ctx.id;
  ctx.id = next;
  return !old || old.pageKey !== next.pageKey || old.rootId !== next.rootId;
}
