// "Notes on this page" tab: local page and element notes.
import { h, uuid } from '../dom.js';
import { t } from '../i18n.js';
import { ctx, rootEl } from '../context.js';
import { store } from '../store.js';
import { build, resolve } from '../target.js';
import { startPicker, flash } from '../picker.js';
import * as shell from './shell.js';
import { openFeedback, canSend } from './feedback.js';

const view = { el: null, adding: null, editId: null, delId: null, focus: '', show: '' };
const now = () => new Date().toISOString();

function pick(onEl) {
  shell.hide();
  const back = () => shell.open('notes');
  startPicker({ root: shell.shell.root, host: shell.shell.host, t, startEl: shell.shell.prevFocus || rootEl(), onPick: (el) => { back(); onEl(el); }, onCancel: back });
}

const save = (it) => store.putItem({ ...it, updatedAt: now() }).then(draw);

async function draw() {
  const el = view.el;
  if (!el || !el.isConnected) return;
  let items;
  try { items = (await store.listItemsByPage(ctx.cfg.site, ctx.id.pageKey)).filter((i) => i.kind !== 'text'); }
  catch { el.replaceChildren(h('p', { class: 'err', role: 'alert' }, t('storeError'))); return; }
  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const kids = [
    h('div', { class: 'row' },
      h('button', { type: 'button', onclick: () => { view.adding = { kind: 'page' }; draw().then(focusEditor); } }, t('addPage')),
      h('button', { type: 'button', onclick: () => pick((n) => { view.adding = { kind: 'element', target: build(n, ctx.id.rootSel) }; draw().then(focusEditor); }) }, t('addElement'))),
    h('p', { class: 'mut' }, t('privacy')),
  ];
  if (view.adding) kids.push(editor('', view.adding.kind === 'element' && view.adding.target, (text) => {
    const a = view.adding;
    view.adding = null;
    const c = { id: uuid(), site: ctx.cfg.site, pageKey: ctx.id.pageKey, cleanUrl: ctx.id.cleanUrl, title: document.title, version: ctx.cfg.version, kind: a.kind, note: text, status: 'open', createdAt: now(), sent: [] };
    if (a.target) c.target = a.target;
    save(c);
  }, () => { view.adding = null; draw(); }));
  if (!items.length && !view.adding) kids.push(h('p', { class: 'mut' }, t('empty')));
  kids.push(h('ul', { class: 'notes' }, items.map(row)));
  el.replaceChildren(...kids);
  if (view.focus) { el.querySelector(`[data-f="${view.focus}"]`)?.focus(); view.focus = ''; }
  if (view.show) { const li = el.querySelector(`[data-id="${view.show}"]`); li?.scrollIntoView({ block: 'nearest' }); li?.focus(); view.show = ''; }
}

// A marker pin opens the tab, scrolls to the note and focuses it.
export function showNote(id) { view.show = id; shell.open('notes'); }

const focusEditor = () => view.el?.querySelector('textarea')?.focus();

function editor(text, target, onSave, onCancel) {
  const ta = h('textarea', { 'aria-label': t('noteText'), value: text });
  return h('form', { class: 'note', onsubmit: (e) => { e.preventDefault(); if (ta.value.trim()) onSave(ta.value.trim()); } },
    target && h('div', { class: 'meta' }, `${t('kindElement')}: ${target.label || `<${target.tag}>`}`),
    ta, h('div', { class: 'row' }, h('button', { type: 'submit', class: 'pri' }, t('save')), h('button', { type: 'button', onclick: onCancel }, t('cancel'))));
}

function row(it) {
  if (view.editId === it.id) return h('li', {}, editor(it.note, it.kind === 'element' && it.target, (text) => { view.editId = null; save({ ...it, note: text }); }, () => { view.editId = null; draw(); }));
  const isEl = it.kind === 'element';
  const state = isEl ? resolve(it.target).state : '';
  const label = isEl ? it.target.label || `<${it.target.tag}>` : '';
  const acts = [
    h('label', {}, h('input', { type: 'checkbox', checked: it.status === 'done', onchange: (e) => save({ ...it, status: e.target.checked ? 'done' : 'open' }) }), t('done')),
    h('button', { type: 'button', onclick: () => { view.editId = it.id; draw().then(focusEditor); } }, t('edit')),
    view.delId === it.id
      ? [h('button', { type: 'button', class: 'pri', 'data-f': 'yes' + it.id, onclick: () => { view.delId = null; store.deleteItem(it.id).then(draw); } }, t('confirmDel')),
        h('button', { type: 'button', onclick: () => { view.delId = null; view.focus = 'del' + it.id; draw(); } }, t('cancel'))]
      : h('button', { type: 'button', 'data-f': 'del' + it.id, onclick: () => { view.delId = it.id; view.focus = 'yes' + it.id; draw(); } }, t('del')),
    canSend() && h('button', { type: 'button', onclick: () => openFeedback({ message: it.note, element: isEl ? { label: it.target.label, selector: it.target.selector, tag: it.target.tag } : null, itemId: it.id, scope: 'page' }) }, t('sendNote')),
  ];
  if (isEl && state === 'resolved') acts.push(h('button', { type: 'button', onclick: () => {
    const r = resolve(it.target);
    if (r.state !== 'resolved') return draw();
    r.el.scrollIntoView({ block: 'center' });
    flash(shell.shell.root, r.el);
  } }, t('show')));
  if (isEl && state !== 'resolved') acts.push(h('button', { type: 'button', onclick: () => pick((n) => save({ ...it, target: build(n, ctx.id.rootSel) })) }, t('reattach')));
  return h('li', { class: 'note' + (it.status === 'done' ? ' done' : ''), 'data-id': it.id, tabindex: '-1' },
    h('div', { class: 'meta' }, isEl ? `${t('kindElement')}: ${label}` : t('kindPage'), state && state !== 'resolved' && h('span', { class: 'warn' }, ' · ' + t(state === 'ambiguous' ? 'ambiguous' : 'notFound'))),
    h('p', { class: 'txt' }, it.note),
    h('div', { class: 'acts' }, acts.flat().filter(Boolean)),
    it.sent?.length > 0 && h('div', { class: 'meta' }, t('sent', { n: it.sent.length })));
}

export const tab = { id: 'notes', label: () => t('tabNotes'), render: (el) => { view.el = el; view.adding = null; view.editId = null; view.delId = null; draw(); } };
