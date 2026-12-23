// "Send feedback" tab (spec section 7).
import { h, uuid } from '../dom.js';
import { t } from '../i18n.js';
import { ctx } from '../context.js';
import { store } from '../store.js';
import * as shell from './shell.js';
import { gformBody } from '../gform.js';
import { mailBlock, mailSubject, mailtoUrl, openMail, siteLabel } from '../mail.js';

const fb = { scope: 'site', message: '', email: '', quote: '', element: null, url: true, id: null, itemId: null, status: 'idle', error: '', receipt: null, last: '', hp: '', mailFallback: false };
const DRAFT = ['scope', 'message', 'email', 'quote', 'element', 'url', 'id', 'itemId'];
// Members hub (D15). pinz-members.js sets this after the hub knows the member:
// { ui(): nodes, send(payload, id, itemId): error text or '', done, other }.
let member = null, skip = false; // skip: the member chose the next channel after a failed hub send
export const setMember = (m) => { member = m; skip = false; };

const dkey = () => 'pinz.draft.' + ctx.cfg.site;

const saveDraft = () => { try { localStorage.setItem(dkey(), JSON.stringify(Object.fromEntries(DRAFT.map((k) => [k, fb[k]])))); } catch {} };
export function loadDraft() {
  try { Object.assign(fb, JSON.parse(localStorage.getItem(dkey()) || '{}')); } catch {}
}

// Extension point for notes and B3: open the form with a visible quote or element.
export function openFeedback({ quote, element, message, itemId } = {}) {
  skip = false;
  if (quote || element || message != null) {
    Object.assign(fb, { quote: quote || '', element: element || null, itemId: itemId || null, receipt: null, status: 'idle', error: '', url: true });
    if (message != null) fb.message = message;
    if (quote || element || (member && itemId)) fb.scope = 'page'; // a member sends the local note itself (D15)
    fb.id = null;
    saveDraft();
  }
  shell.open('feedback');
}

// New page: a quote or element from the old page no longer matches the page URL.
export function onNavigate() {
  if (fb.quote || fb.element) { fb.quote = ''; fb.element = null; fb.itemId = null; saveDraft(); }
  shell.refresh();
}

function payload() {
  const p = { site: ctx.cfg.site, scope: fb.scope, message: fb.message.trim() };
  if (fb.scope === 'page') {
    if (fb.url) { p.page_url = ctx.id.cleanUrl; p.page_title = document.title.slice(0, 300); }
    const c = {};
    if (fb.quote) c.quote = fb.quote.slice(0, 2000);
    if (fb.element) c.element = { label: fb.element.label.slice(0, 200), selector: fb.element.selector.slice(0, 500), tag: fb.element.tag.slice(0, 20) };
    if (c.quote || c.element) p.context = c;
  }
  if (ctx.cfg.version) p.version = ctx.cfg.version;
  if (fb.email.trim()) p.reply_email = fb.email.trim();
  p.website = fb.hp;
  return p;
}

function mailText() {
  const p = payload();
  const item = { title: p.page_title, cleanUrl: p.page_url, quote: p.context?.quote, target: p.context?.element };
  return mailBlock({ item, note: p.message }, t);
}

function sent(receipt) {
  fb.receipt = receipt;
  Object.assign(fb, { message: '', quote: '', element: null, id: null, itemId: null, last: '' });
  saveDraft();
}

// Records the send on the local note, then clears the form.
function markSent(receiptId) {
  const rec = { submissionId: fb.id, receiptId, at: new Date().toISOString() };
  if (fb.itemId) store.getItem(fb.itemId).then((it) => it && store.putItem({ ...it, sent: [...(it.sent || []), rec] })).catch(() => {});
  sent(rec);
}

async function send(draw, hub) {
  if (!fb.message.trim()) { fb.error = t('errEmpty'); return draw(); }
  const p = payload();
  const sig = JSON.stringify(p);
  if (fb.id && fb.last !== sig) fb.id = null; // changed content gets a new id; an unchanged retry keeps it
  fb.id ||= uuid();
  fb.last = sig;
  fb.status = 'sending';
  fb.error = '';
  fb.mailFallback = false;
  saveDraft();
  draw();
  if (hub) {
    fb.error = await hub.send(p, fb.id, fb.itemId);
    if (!fb.error) sent({ text: hub.done });
  } else if (!ctx.cfg.endpoint) { // Google Form (D14): the answer is opaque, so a resolved fetch counts as sent
    if (!fb.hp) {
      try { await fetch(ctx.cfg.gform.action, { method: 'POST', mode: 'no-cors', body: gformBody(ctx.cfg.gform, { ...p, submission_id: fb.id }, window.Pinz?.version) }); }
      catch { fb.error = t('errSend'); fb.mailFallback = true; fb.status = 'idle'; return draw(); }
    }
    markSent(null);
  } else try {
    const r = await fetch(ctx.cfg.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ submission_id: fb.id, ...p }) });
    const data = await r.json().catch(() => ({}));
    if (r.ok) markSent(data.id ?? null);
    else if (r.status === 429) fb.error = t('errRate', { s: r.headers.get('Retry-After') || '60' });
    else fb.error = data.field ? t('errField', { field: data.field }) : t('errServer', { code: data.error || r.status });
  } catch { fb.error = t('errNetwork'); }
  fb.status = 'idle';
  draw();
}

export function render(el) {
  const draw = () => { if (el.isConnected) render(el); };
  el.replaceChildren();
  if (fb.receipt) {
    el.append(h('div', { role: 'status' }, h('p', {}, fb.receipt.text || t(ctx.cfg.endpoint || !ctx.cfg.gform ? 'receipt' : 'receiptSent')), fb.receipt.receiptId != null && h('p', { class: 'mut' }, t('receiptRef', { id: fb.receipt.receiptId }))),
      h('button', { type: 'button', onclick: () => { fb.receipt = null; skip = false; draw(); } }, t('again')));
    return;
  }
  const sum = h('div', { class: 'sum' });
  const drawSum = () => {
    sum.hidden = true;
    sum.replaceChildren();
    if (fb.scope !== 'page') return;
    const rows = [];
    const row = (label, text, small, onrm) => rows.push(h('div', {}, h('span', {}, h('b', {}, label + ': '), text, small && h('small', {}, small)),
      h('button', { type: 'button', 'aria-label': `${t('remove')}: ${label}`, onclick: () => { onrm(); saveDraft(); drawSum(); } }, '×')));
    if (fb.url) row(t('sumPage'), `${document.title} `, ctx.id.cleanUrl, () => { fb.url = false; });
    if (fb.quote) row(t('sumQuote'), `“${fb.quote}”`, '', () => { fb.quote = ''; });
    if (fb.element) row(t('sumElement'), fb.element.label || `<${fb.element.tag}>`, fb.element.selector, () => { fb.element = null; });
    if (rows.length) { sum.hidden = false; sum.append(h('p', {}, t('willSend')), ...rows); }
  };
  const radio = (v, label) => h('label', { class: 'radio' }, h('input', { type: 'radio', name: 'scope', value: v, checked: fb.scope === v, onchange: () => { fb.scope = v; saveDraft(); drawSum(); } }), label);
  const msg = h('textarea', { id: 'pz-msg', maxlength: 5000, required: true, value: fb.message, oninput: (e) => { fb.message = e.target.value; saveDraft(); } });
  const mail = h('input', { id: 'pz-email', type: 'email', autocomplete: 'email', value: fb.email, oninput: (e) => { fb.email = e.target.value; saveDraft(); } });
  const hp = h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true', oninput: (e) => { fb.hp = e.target.value; } });
  const hub = !skip && member; // the channel of this form stays the same until the next draw
  const useApi = !!(hub || ctx.cfg.endpoint);
  const useForm = !useApi && !!ctx.cfg.gform;
  const mailOut = () => openMail(mailtoUrl(ctx.cfg.email, mailSubject(siteLabel(), 1, t), mailText()));
  const go = h('button', { type: 'submit', class: 'pri', disabled: fb.status === 'sending' }, fb.status === 'sending' ? t('sending') : useApi || useForm ? t('send') : t('mailto'));
  const form = h('form', { novalidate: true, onsubmit: (e) => {
    e.preventDefault();
    if (useApi || useForm) return send(draw, hub);
    if (!fb.message.trim()) { fb.error = t('errEmpty'); return draw(); }
    mailOut();
  } },
    h('fieldset', {}, h('legend', {}, t('scope')), radio('site', t('scopeSite')), radio('page', t('scopePage'))),
    sum,
    h('label', { for: 'pz-msg' }, t('message')), msg,
    hub ? hub.ui() : (useApi || useForm) && [h('label', { for: 'pz-email' }, t('email')), mail],
    !hub && h('div', { class: 'hp' }, hp),
    !useApi && h('p', { class: 'mut' }, t(useForm ? 'gformHint' : 'mailtoHint')),
    fb.error && h('p', { class: 'err', role: 'alert' }, fb.error),
    h('div', { class: 'row' }, go, useForm && fb.mailFallback && fb.error && h('button', { type: 'button', onclick: mailOut }, t('mailto')),
      hub && fb.error && (ctx.cfg.endpoint || ctx.cfg.gform || ctx.cfg.email) && h('button', { type: 'button', onclick: () => { skip = true; fb.error = ''; draw(); } }, hub.other)));
  drawSum();
  el.append(form);
  if (fb.error) go.focus({ preventScroll: true });
}

// No send channel in the extension build: hide the tab.
export const canSend = () => !ctx.cfg.ext || !!(ctx.cfg.endpoint || ctx.cfg.email);
export const tab = { id: 'feedback', label: () => t('tabFeedback'), render, hidden: () => !canSend() };
