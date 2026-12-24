// Members hub (spec D15): the Shared tab, sends and shared pins. pinz.js imports this file only when the
// marker cookie is present. All text from the hub is untrusted: it goes into the page as text only.
import { h, uuid } from '../dom.js';
import { isUnsent, toRecord, feedbackRecord, sameAsItem, batches, safeLink } from './data.js';

const S = {
  en: {
    tab: 'Shared', as: 'You send as {name}', all: 'All members will see this, with your name.',
    lPage: 'This page', lAll: 'All pages', send: 'Send my notes ({n})', sending: 'Sending…', loading: 'Loading…',
    none: 'No shared notes yet.', errLoad: 'The shared notes did not load. Open the tab again.',
    sent: 'Sent: {n}.', notSent: 'Not sent: {n} ({why}).', gone: 'Withdrawn: {n}. Members do not see these notes.',
    withdraw: 'Withdraw', confirm: 'Confirm withdraw', errWithdraw: 'The note was not withdrawn. Try again.',
    forget: 'Forget me on this device', errForget: 'The sign-out failed. Try again.',
    open: 'Open', resolved: 'Resolved', accepted: 'Accepted', rejected: 'Rejected', page: 'Page note', site: 'Whole site', element: 'Element note', text: 'Highlight',
    done: 'Thank you. All members can see your message.', other: 'Send it another way',
    fail: 'The message was not sent: {why}. Your text is kept.',
    network: 'no connection to the hub', unauthorized: 'your session ended', too_long: 'too long', conflict: 'another member has this id',
    withdrawn: 'withdrawn before', rate_limited: 'too many notes in one hour', refused: 'the hub did not accept it',
  },
  ro: {
    tab: 'Comune', as: 'Trimiți ca {name}', all: 'Toți membrii vor vedea asta, cu numele tău.',
    lPage: 'Această pagină', lAll: 'Toate paginile', send: 'Trimite notițele mele ({n})', sending: 'Se trimite…', loading: 'Se încarcă…',
    none: 'Nu există încă notițe comune.', errLoad: 'Notițele comune nu s-au încărcat. Deschide din nou fila.',
    sent: 'Trimise: {n}.', notSent: 'Netrimise: {n} ({why}).', gone: 'Retrase: {n}. Membrii nu văd aceste notițe.',
    withdraw: 'Retrage', confirm: 'Confirmă retragerea', errWithdraw: 'Notița nu a fost retrasă. Încearcă din nou.',
    forget: 'Uită-mă pe acest dispozitiv', errForget: 'Deconectarea nu a reușit. Încearcă din nou.',
    open: 'Deschisă', resolved: 'Rezolvată', accepted: 'Acceptată', rejected: 'Respinsă', page: 'Notiță de pagină', site: 'Tot site-ul', element: 'Notiță de element', text: 'Evidențiere',
    done: 'Mulțumim. Toți membrii văd mesajul tău.', other: 'Trimite pe altă cale',
    fail: 'Mesajul nu a fost trimis: {why}. Textul rămâne salvat.',
    network: 'nu există conexiune cu hubul', unauthorized: 'sesiunea s-a încheiat', too_long: 'prea lung', conflict: 'alt membru are acest id',
    withdrawn: 'retrasă anterior', rate_limited: 'prea multe notițe într-o oră', refused: 'hubul nu a acceptat-o',
  },
};
const lang = () => (document.documentElement.dataset.pinzLang === 'ro' ? 'ro' : 'en');
const t = (k, v) => S[lang()][k].replace(/\{(\w+)\}/g, (_, n) => v[n]);
const REASONS = ['network', 'unauthorized', 'too_long', 'conflict', 'withdrawn', 'rate_limited'];
const reason = (code) => (REASONS.includes(code) ? code : 'refused');
const why = (code) => t(reason(code));
const text = (v) => (typeof v === 'string' ? v : '');
const OK = ['created', 'updated', 'unchanged'];

export default async function init(Pinz, hooks) {
  const hub = Pinz.config.members, project = Pinz.config.site, store = Pinz.store;
  let me = '';
  const view = { el: null, scope: 'page', msg: '', delId: '', show: '', busy: false };
  let seq = 0, pinSeq = 0, pins = [], pinKey = '';
  const pageKey = () => Pinz.context().pageKey;

  // Throws { code }. A 401 ends the member mode.
  async function call(path, body) {
    let r;
    try {
      r = await fetch(hub + path, {
        method: body ? 'POST' : 'GET', credentials: 'include', signal: AbortSignal.timeout?.(15000),
        headers: { 'X-Pinz': '1', ...(body && { 'Content-Type': 'application/json' }) }, body: body && JSON.stringify(body),
      });
    } catch { throw { code: 'network' }; }
    if (r.status === 401) { leave('expired'); throw { code: 'unauthorized' }; }
    const data = await r.json().catch(() => null);
    if (!r.ok || !data) throw { code: data?.error || 'refused' };
    return data;
  }
  const param = (name, v) => (v == null ? '' : `&${name}=${encodeURIComponent(v)}`);
  // Without `app`: the board. With `app` (a name or an array): the records of these types, on the board or not.
  const list = async (key, { app } = {}) => {
    const d = await call(`/api/notes?project=${encodeURIComponent(project)}${param('page_key', key)}${param('app', app)}`);
    return Array.isArray(d.notes) ? d.notes.filter((n) => n && typeof n.id === 'string') : [];
  };

  // `reason`: 'logout' (the member signed out) or 'expired' (the hub ended the session).
  function leave(reason) {
    if (!me) return;
    me = '';
    publish(null, reason);
    pins = [];
    hooks.member(null);
    hooks.pins(() => []);
    hooks.redraw();
  }

  // --- Host page API (spec 7a): window.Pinz.member, null without a session. The event `pinz:member` reports each change. ---
  function publish(api, reason = '') {
    Pinz.member = api;
    window.dispatchEvent(new CustomEvent('pinz:member', { detail: { reason } }));
  }
  const hostApi = (id, role) => ({
    id, name: me, role, notes: list,
    proof: () => call('/api/proof?project=' + encodeURIComponent(project)),
    // `page: false` sends a record about the whole site, without the page link. `board: false` keeps it off the board.
    async send({ note, app = '', data = null, page = true, board = true, id = uuid() }) {
      const c = Pinz.context();
      const p = { message: note, version: Pinz.config.version, ...(page && { page_url: c.cleanUrl, page_title: c.title }) };
      const rec = feedbackRecord(p, { id, pageKey: c.pageKey, documentId: c.documentId, origin: location.origin, now: new Date().toISOString() });
      const r = (await call('/api/notes', { project, notes: [{ ...rec, app, data, ...(!board && { visibility: 'app' }) }] })).results?.[0];
      if (!OK.includes(r?.result)) throw { code: r?.result || 'refused', field: r?.field };
      return { id, result: r.result };
    },
    withdraw: (id) => call('/api/notes/withdraw', { project, id }),
    logout,
  });

  // Changes a local note after a hub answer. It reads the note again, so an edit made during the request stays.
  // `updatedAt` does not change.
  async function mark(id, fn) {
    const item = await store.getItem(id);
    if (item) await store.putItem({ ...item, ...fn(item) });
  }
  const markSent = (id, rev) => mark(id, (i) => ({ sent: [...(i.sent || []), { hub, at: new Date().toISOString(), rev }] }));
  const markGone = (id) => mark(id, () => ({ withdrawn: hub }));

  const highlightOf = async (item) => (item.kind === 'text'
    ? (await store.listHighlights(item.documentId)).find((r) => r.id === item.annotationId) : null);

  // --- Feedback tab ---
  const member = () => ({
    done: t('done'), other: t('other'),
    ui: () => [h('p', { class: 'mut' }, t('as', { name: me })), h('p', { class: 'mut' }, t('all'))],
    async send(p, id, itemId) {
      try {
        const item = itemId && (await store.getItem(itemId));
        const same = sameAsItem(item, p);
        const c = Pinz.context();
        const rec = same ? toRecord(item, await highlightOf(item))
          : feedbackRecord(p, { id, pageKey: c.pageKey, documentId: c.documentId, origin: location.origin, now: new Date().toISOString() });
        const d = await call('/api/notes', { project, notes: [rec] });
        const result = d.results?.[0]?.result;
        if (!OK.includes(result)) {
          if (result === 'withdrawn' && same) await markGone(item.id);
          return t('fail', { why: why(result) });
        }
        if (item) await markSent(item.id, same ? item.updatedAt : undefined);
        loadPins();
        return '';
      } catch (e) { return t('fail', { why: why(e.code) }); }
    },
  });

  // --- Send my notes ---
  async function mine() {
    const items = await store.listItems(project);
    const here = view.scope === 'page' ? items.filter((i) => i.pageKey === pageKey()) : items;
    return { unsent: here.filter((i) => isUnsent(i, hub)), gone: here.filter((i) => i.withdrawn === hub).length };
  }

  async function sendMine() {
    if (view.busy) return;
    view.busy = true;
    view.msg = '';
    draw();
    let ok = 0;
    const bad = {};
    const fail = (code, n = 1) => { bad[code] = (bad[code] || 0) + n; };
    try {
      const { unsent } = await mine();
      const revs = new Map(unsent.map((i) => [i.id, i.updatedAt]));
      const records = [];
      for (const i of unsent) records.push(toRecord(i, await highlightOf(i)));
      const split = batches(records, project);
      split.tooBig.forEach(() => fail('too_long'));
      let stop = '';
      for (const notes of split.batches) {
        if (stop) { fail(stop, notes.length); continue; }
        try {
          const d = await call('/api/notes', { project, notes });
          for (const [i, n] of notes.entries()) {
            const result = d.results?.[i]?.result;
            if (OK.includes(result)) { ok++; await markSent(n.id, revs.get(n.id)); }
            else { fail(reason(result)); if (result === 'withdrawn') await markGone(n.id); }
          }
        } catch (e) { stop = reason(e.code); fail(stop, notes.length); }
      }
    } catch (e) { console.debug('Pinz: notes not sent', e); fail('refused'); }
    const n = Object.values(bad).reduce((a, b) => a + b, 0);
    view.msg = t('sent', { n: ok }) + (n ? ' ' + t('notSent', { n, why: Object.entries(bad).map(([c, k]) => `${why(c)}: ${k}`).join(', ') }) : '');
    view.busy = false;
    loadPins();
    draw();
  }

  async function withdraw(id) {
    view.delId = '';
    try {
      await call('/api/notes/withdraw', { project, id });
      await markGone(id);
      view.msg = '';
    } catch { view.msg = t('errWithdraw'); }
    loadPins();
    draw();
  }

  async function logout() {
    await call('/api/logout', {});
    leave('logout');
  }

  async function forget() {
    try { await logout(); }
    catch { view.msg = t('errForget'); draw(); }
  }

  // --- Shared tab ---
  function row(n) {
    const kind = ['page', 'site', 'element', 'text'].includes(n.kind) ? n.kind : 'page';
    const href = safeLink(n.clean_url, location.origin);
    const date = new Date(n.received_at);
    const label = text(n.target?.label) || text(n.target?.tag);
    return h('li', { class: 'note', 'data-id': n.id, tabindex: '-1' },
      h('div', { class: 'meta' }, h('b', {}, text(n.author)), ' · ', isNaN(date) ? '' : date.toLocaleDateString(lang()), ' · ', t(['resolved', 'accepted', 'rejected'].includes(n.status) ? n.status : 'open'), text(n.reason) && ': ' + n.reason),
      h('div', { class: 'meta' }, kind === 'element' && label ? `${t('element')}: ${label}` : t(kind),
        kind !== 'site' && href && [' · ', h('a', { href }, text(n.title) || new URL(href).pathname)]),
      text(n.quote) && h('p', { class: 'q' }, `“${n.quote}”`),
      h('p', { class: 'txt' }, text(n.note)),
      n.mine === true && h('div', { class: 'acts' }, view.delId === n.id
        ? [h('button', { type: 'button', class: 'pri', onclick: () => withdraw(n.id) }, t('confirm')), h('button', { type: 'button', onclick: () => { view.delId = ''; draw(); } }, Pinz.t('cancel'))]
        : h('button', { type: 'button', onclick: () => { view.delId = n.id; draw(); } }, t('withdraw'))));
  }

  // A later draw wins: a late answer of an old page or request changes nothing.
  async function draw() {
    const el = view.el, mySeq = ++seq;
    if (!me || !el?.isConnected) return;
    const scope = (s, label) => h('button', { type: 'button', 'aria-pressed': String(view.scope === s), onclick: () => { view.scope = s; view.msg = ''; draw(); } }, t(label));
    const send = h('button', { type: 'button', class: 'pri', disabled: true, onclick: sendMine }, t('send', { n: '…' }));
    const gone = h('p', { class: 'mut', hidden: true });
    const ul = h('ul', { class: 'notes' }, h('li', { class: 'mut' }, t('loading')));
    el.replaceChildren(
      h('p', { class: 'mut' }, t('as', { name: me })),
      h('div', { class: 'row' }, scope('page', 'lPage'), scope('all', 'lAll')),
      h('div', { class: 'row' }, send), h('p', { class: 'mut' }, t('all')),
      h('div', { role: 'status', class: 'mut' }, view.busy ? t('sending') : view.msg), gone, ul,
      h('div', { class: 'row' }, h('button', { type: 'button', onclick: forget }, t('forget'))));
    mine().then((m) => {
      if (mySeq !== seq) return;
      send.textContent = t('send', { n: m.unsent.length });
      send.disabled = view.busy || !m.unsent.length;
      gone.hidden = !m.gone;
      gone.textContent = t('gone', { n: m.gone });
    }).catch((e) => console.debug('Pinz: notes not counted', e));
    let notes;
    try { notes = await list(view.scope === 'page' ? pageKey() : null); }
    catch { if (mySeq === seq) ul.replaceChildren(h('li', { class: 'err', role: 'alert' }, t('errLoad'))); return; }
    if (mySeq !== seq) return;
    ul.replaceChildren(...(notes.length ? notes.map(row) : [h('li', { class: 'mut' }, t('none'))]));
    if (view.show) {
      const li = [...ul.children].find((x) => x.dataset.id === view.show);
      view.show = '';
      li?.scrollIntoView({ block: 'nearest' });
      li?.focus();
    }
  }

  // --- Pins of shared element notes ---
  async function loadPins() {
    const mySeq = ++pinSeq, key = pageKey();
    let notes;
    try { notes = await list(key); } catch { return; }
    if (mySeq !== pinSeq || !me) return;
    pinKey = key;
    pins = notes.filter((n) => n.kind === 'element' && n.target && typeof n.target === 'object').map((n) => ({
      id: n.id, kind: 'element', target: n.target,
      open: () => { Object.assign(view, { show: n.id, scope: 'page', msg: '' }); Pinz.open('shared'); },
    }));
    hooks.pins(() => (pinKey === pageKey() ? pins : []));
  }

  let id = null, role = 'member';
  try {
    const d = await call(`/api/me?project=${encodeURIComponent(project)}`);
    me = text(d.name);
    role = text(d.role) || role;
    id = d.id ?? null;
  } catch { return; } // no session, or the hub is down: the page works as for a visitor
  if (!me) return;
  Pinz.shell.root.append(h('style', {}, '[aria-pressed=true]{color:var(--fg);font-weight:600}.q{margin:6px 0;padding:2px 8px;border-left:3px solid var(--bd);color:var(--mut);white-space:pre-wrap;word-break:break-word}.meta a{color:var(--ac)}'));
  Pinz.addTab({ id: 'shared', label: () => t('tab'), hidden: () => !me,
    // An own element per render: after a tab change it leaves the page, so a late draw() cannot cover another tab.
    render: (el) => { view.el = el.appendChild(h('div')); view.delId = ''; draw(); } });
  hooks.member(member());
  addEventListener('pinz:navigate', () => { view.msg = ''; loadPins(); });
  loadPins();
  publish(hostApi(id, role));
  // Show the new tab now, but do not redraw a form while the visitor types in it.
  const focus = Pinz.shell.root.getRootNode().activeElement;
  if (!focus || !/^(INPUT|TEXTAREA)$/.test(focus.tagName)) hooks.redraw();
}
