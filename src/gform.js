// Google Form send (D14). Pure functions: read a pre-filled form link, build the POST body.
const ID = /^\/forms\/d\/e\/([\w-]+)\/viewform\/?$/;
const SLOTS = ['MESSAGE', 'PAGE', 'DETAILS'];

// Returns { action, fields: { MESSAGE, PAGE?, DETAILS? }, constants: [[name, value], ...] }, or null (with a console.warn).
export function parseGformLink(href) {
  const bad = (why) => { console.warn('Pinz: data-gform is not used. ' + why); return null; };
  let u;
  try { u = new URL(String(href).trim()); } catch { return bad('It is not a link.'); }
  if (u.hostname === 'forms.gle') return bad('Short links (forms.gle) do not work. In Google Forms, use "Get pre-filled link" and paste the long docs.google.com link.');
  const m = u.protocol === 'https:' && u.hostname === 'docs.google.com' && u.pathname.match(ID);
  if (!m) return bad('Use the long link from "Get pre-filled link": https://docs.google.com/forms/d/e/<ID>/viewform?...');
  const fields = {};
  const constants = [];
  for (const [k, v] of u.searchParams) {
    if (!/^entry\.\d+$/.test(k)) continue;
    if (SLOTS.includes(v)) fields[v] ??= k;
    else constants.push([k, v]);
  }
  if (!fields.MESSAGE) return bad('The link needs one question pre-filled with the answer MESSAGE.');
  return { action: `https://docs.google.com/forms/d/e/${m[1]}/formResponse`, fields, constants };
}

// `p` is the feedback payload (site, scope, message, page_url, page_title, context, version, reply_email) plus submission_id.
export function gformBody(parsed, p, pinzVersion) {
  const page = p.page_url ? `${p.page_title || p.page_url} — ${p.page_url}` : '';
  const one = (s) => String(s).replace(/\s+/g, ' ').trim();
  const lines = [
    !parsed.fields.PAGE && page && ['page', page],
    ['site', p.site], ['scope', p.scope],
    p.context?.quote && ['quote', one(p.context.quote)],
    p.context?.element && ['element', `${one(p.context.element.label)} (${p.context.element.selector})`],
    p.version && ['version', p.version], p.reply_email && ['reply', p.reply_email],
    pinzVersion && ['pinz', pinzVersion], p.submission_id && ['submission', p.submission_id],
  ].filter((l) => l && l[1]);
  const b = new URLSearchParams();
  b.set(parsed.fields.MESSAGE, p.message);
  if (parsed.fields.PAGE) b.set(parsed.fields.PAGE, page);
  if (parsed.fields.DETAILS) b.set(parsed.fields.DETAILS, lines.map(([k, v]) => `${k}: ${v}`).join('\n'));
  for (const [k, v] of parsed.constants) b.set(k, v);
  return b;
}
