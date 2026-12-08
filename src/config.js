import { parseGformLink } from './gform.js';
// Read the script attributes and window.PinzConfig (spec section 3). Attributes win over PinzConfig.
const list = (v) => (Array.isArray(v) ? v : String(v ?? '').split(',')).map((s) => String(s).trim()).filter(Boolean);

export function readConfig(script, win = globalThis) {
  const d = (script && script.dataset) || {};
  const pc = win.PinzConfig || {};
  const pick = (k) => (d[k] !== undefined ? d[k] : pc[k]);
  return {
    site: pick('site') || '',
    endpoint: pick('endpoint') || '',
    gform: pick('gform') ? parseGformLink(pick('gform')) : null, // parsed link, or null (invalid link: email fallback)
    email: pick('email') || '',
    root: pick('root') || '',
    annotate: String(pick('annotate')) !== 'false',
    markers: String(pick('markers')) !== 'false',
    queryKeys: list(pick('queryKeys')),
    lang: pick('lang') || '',
    base: pc.base || '', // folder URL of the lazy files (extension build)
    ext: pc.ext === true, // extension build
    version: pick('version') || '',
    colors: list(pick('colors')),
    credit: String(pick('credit')) !== 'false',
    readOnly: String(pick('readOnly')) === 'true',
    pageKey: typeof pc.pageKey === 'function' ? pc.pageKey : null,
    routeKey: typeof pc.routeKey === 'function' ? pc.routeKey : null,
  };
}
