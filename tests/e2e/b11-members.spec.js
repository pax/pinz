// B11: members hub. The site is on port 8741; each worker starts its own hub (php -S) on a free port of 127.0.0.1,
// with a temporary database and config. Both are one "site" for cookies, and two origins for CORS.
import { test, expect } from '@playwright/test';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { createServer as httpServer } from 'node:http';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { go, openPanel, closePanel, addPageNote, pickWithMouse, saveNote, selectText, tool, annotateOn, notePanel } from './helpers.js';

const SITE = 'http://127.0.0.1:8741';
const AUTH = 'Basic ' + Buffer.from('owner:s3cret').toString('base64');
const KEY = 'e2e-secret-0123456789abcdef0123456789';
let hub, php, dir, hubLog = '';

const freePort = () => new Promise((res) => { const s = createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => res(port)); }); });

test.beforeAll(async () => {
  let hash;
  try { hash = execFileSync('php', ['-r', 'echo password_hash("s3cret", PASSWORD_DEFAULT);'], { encoding: 'utf8' }); }
  catch (e) { throw new Error('The members tests need php (with pdo_sqlite) on PATH to run the hub. ' + e.message); }
  const root = resolve(import.meta.dirname, '../..');
  dir = mkdtempSync(join(tmpdir(), 'pinz-hub-'));
  const port = await freePort();
  hub = `http://127.0.0.1:${port}`;
  const q = (s) => `'${String(s).replace(/['\\]/g, '\\$&')}'`;
  writeFileSync(join(dir, 'config.php'), `<?php return ['db_path' => ${q(join(dir, 'hub.sqlite'))}, 'anonymous' => false,
    'admin_user' => 'owner', 'admin_password_hash' => ${q(hash)},
    'family' => ['projects' => ['demo' => [${q(SITE)}]], 'hub_origin' => ${q(hub)}, 'dev' => true,
      'keys' => ['demo' => ['export' => '${KEY}', 'proof' => '${KEY}']]]];`);
  php = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', dir, join(root, 'receiver/router.php')], { env: { ...process.env, PINZ_CONFIG: join(dir, 'config.php') } });
  php.stderr.on('data', (d) => { hubLog += d; });
  for (let i = 0; i < 100; i++) {
    try { await fetch(hub + '/api/me'); return; } catch { await new Promise((r) => setTimeout(r, 100)); }
  }
  throw new Error('The hub did not start: ' + hubLog);
});

test.afterAll(() => {
  php?.kill();
  if (dir) rmSync(dir, { recursive: true, force: true });
});

// --- owner side ---
async function owner(path, fields) {
  const headers = { Authorization: AUTH };
  const page = await (await fetch(`${hub}/pinz/inbox/?view=members`, { headers })).text();
  const csrf = page.match(/name="csrf" value="([0-9a-f]+)"/)[1];
  return fetch(hub + path, { method: 'POST', headers, redirect: 'manual', body: new URLSearchParams({ ...fields, csrf }) });
}
async function addMember(name) {
  const html = await (await owner('/pinz/inbox/', { view: 'members', action: 'add', name })).text();
  return html.match(/\/k\/([0-9a-f]{64})<\/code>/)[1];
}

// --- member side ---
const useHub = (context, origin = hub) => context.addInitScript((o) => { window.PinzConfig = { members: o }; }, origin);
async function member(browser, name, path = '/index.html', opts = {}) {
  const context = await browser.newContext({ baseURL: SITE });
  await useHub(context);
  const page = await context.newPage();
  if (opts.annotate) await annotateOn(page);
  const token = await addMember(name);
  await page.goto(`${hub}/k/${token}?to=${encodeURIComponent(SITE + path)}`);
  await expect(page).toHaveURL(SITE + path);
  await ready(page);
  return { context, page, token };
}
const sharedTab = (page) => page.locator('[role=tab]', { hasText: 'Shared' });
async function ready(page) {
  await page.waitForSelector('pinz-root', { state: 'attached' });
  await page.locator('.launcher').waitFor();
}
async function openShared(page) {
  await openPanel(page);
  await sharedTab(page).click();
  await expect(page.getByRole('button', { name: /^Send my notes \(\d+\)/ })).toBeVisible();
}
const sendBtn = (page) => page.getByRole('button', { name: /^Send my notes/ });
const board = (page) => page.locator('.panel li.note');
const hubRequests = (page) => { const r = []; page.on('request', (q) => { if (q.url().startsWith(hub)) r.push(q.method() + ' ' + new URL(q.url()).pathname); }); return r; };
const memberFiles = (page) => { const r = []; page.on('request', (q) => { if (q.url().includes('pinz-members')) r.push(q.url()); }); return r; };

test('a visitor causes no request to the hub and does not load pinz-members.js', async ({ page, context }) => {
  await useHub(context);
  const reqs = hubRequests(page), files = memberFiles(page);
  await go(page, '/index.html');
  await addPageNote(page, 'visitor note');
  await openPanel(page, 'All notes');
  await openPanel(page, 'Feedback');
  await expect(page.getByRole('button', { name: 'Open email' })).toBeVisible(); // the demo pages have data-email only
  await page.getByRole('link', { name: 'About' }).click();
  await ready(page);
  await page.waitForTimeout(500);
  await expect(sharedTab(page)).toHaveCount(0);
  expect(reqs).toEqual([]);
  expect(files).toEqual([]);
});

test('a marker with an expired session: visitor mode, and the hub clears the marker', async ({ page, context }) => {
  await useHub(context);
  await context.addCookies([{ name: 'pinz_m', value: '1', url: SITE }]);
  const reqs = hubRequests(page);
  await go(page, '/index.html');
  await expect.poll(async () => (await context.cookies(SITE)).filter((c) => c.name === 'pinz_m').length).toBe(0);
  await openPanel(page, 'Feedback');
  await expect(sharedTab(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open email' })).toBeVisible(); // the demo pages have data-email only
  expect(reqs.filter((r) => r !== 'OPTIONS /api/me')).toEqual(['GET /api/me']);
});

test('hub down: the page works as for a visitor', async ({ page, context }) => {
  await useHub(context, `http://127.0.0.1:${await freePort()}`);
  await context.addCookies([{ name: 'pinz_m', value: '1', url: SITE }]);
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await go(page, '/index.html');
  await addPageNote(page, 'works without the hub');
  await openPanel(page, 'Feedback');
  await expect(page.getByRole('button', { name: 'Open email' })).toBeVisible(); // the demo pages have data-email only
  await expect(sharedTab(page)).toHaveCount(0);
  // WebKit reports each failed request as a page error. No other error may occur.
  expect(errors.filter((e) => !e.includes('access control checks'))).toEqual([]);
});

test('hub slow: the widget does not wait for it, and a late answer does not redraw a form in use', async ({ page, context }) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const slow = httpServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', SITE);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'X-Pinz, Content-Type');
    if (req.method === 'OPTIONS') return res.writeHead(204).end();
    await gate;
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(req.url.startsWith('/api/me') ? '{"name":"Slow"}' : '{"notes":[]}');
  });
  await new Promise((r) => slow.listen(0, '127.0.0.1', r));
  try {
    await useHub(context, `http://127.0.0.1:${slow.address().port}`);
    await context.addCookies([{ name: 'pinz_m', value: '1', url: SITE }]);
    await go(page, '/index.html');
    await openPanel(page, 'Feedback');
    await page.getByLabel('Message').fill('typed before the hub answers');
    await page.getByLabel('Message').focus();
    release();
    await page.waitForTimeout(600);
    await expect(page.getByLabel('Message')).toBeFocused();
    await expect(page.getByRole('button', { name: 'Open email' })).toBeVisible(); // the demo pages have data-email only // the form in use does not change its channel
    await openPanel(page, 'This page');
    await expect(sharedTab(page)).toHaveCount(1);
  } finally {
    slow.closeAllConnections();
    slow.close();
  }
});

test('two members: send my notes, board, pin, edit, feedback, withdraw, resolve, forget me', async ({ browser }) => {
  test.setTimeout(120000);
  const a = await member(browser, 'Ana', '/index.html', { annotate: true });
  const A = a.page;
  await expect(A.locator('[role=tab]')).toHaveCount(0); // the panel is closed
  // Three private notes: page, element, highlight with a comment.
  await addPageNote(A, 'page note of Ana <img src=x onerror="window.__xss=1">');
  await pickWithMouse(A, A.locator('main h1'));
  await saveNote(A, 'the title is unclear');
  await closePanel(A);
  await A.waitForFunction(() => window.Pinz.annotate?.an());
  await selectText(A, '#main', 'tests the Pinz widget');
  await tool(A, 'note').click();
  await A.keyboard.type('comment on the highlight');
  await A.getByRole('button', { name: /^Save/ }).first().click();
  await openShared(A);
  await expect(A.locator('.panel')).toContainText('You send as Ana');
  await expect(A.locator('.panel')).toContainText('All members will see this, with your name.');
  await expect(A.locator('.panel ul.notes li')).toHaveText(['No shared notes yet.']); // nothing leaves without a click
  await expect(sendBtn(A)).toHaveText('Send my notes (3)');
  await sendBtn(A).click();
  await expect(A.locator('.panel [role=status]')).toHaveText('Sent: 3.');
  await expect(sendBtn(A)).toHaveText('Send my notes (0)');
  await expect(sendBtn(A)).toBeDisabled();
  await expect(board(A)).toHaveCount(3);
  // An own shared note gets no second pin.
  await expect(A.locator('.mk button')).toHaveCount(1);
  // The "Sent" line of the private note still works.
  await openPanel(A, 'This page');
  await expect(notePanel(A).filter({ hasText: 'the title is unclear' })).toContainText('Sent 1 time(s)');

  // Ben sees the board and the pin. His badge counts private notes only.
  const b = await member(browser, 'Ben');
  const B = b.page;
  await expect(B.locator('.mk button')).toHaveCount(1);
  await expect(B.locator('.badge')).toBeHidden();
  await B.locator('.mk button').click();
  const pinned = board(B).filter({ hasText: 'the title is unclear' });
  await expect(pinned).toBeFocused();
  await expect(pinned).toContainText('Ana');
  await expect(pinned).toContainText('Element note: Pinz demo');
  await expect(pinned.getByRole('button', { name: 'Withdraw' })).toHaveCount(0);
  await expect(board(B)).toHaveCount(3);
  await expect(board(B).filter({ hasText: 'comment on the highlight' })).toContainText('“tests the Pinz widget”');
  await expect(board(B).filter({ hasText: 'page note of Ana' })).toContainText('<img src=x'); // text, not markup
  expect(await B.evaluate(() => window.__xss)).toBeUndefined();

  // Ana edits one note: it counts as unsent again, and the next send updates the same note.
  await openPanel(A, 'This page');
  await notePanel(A).filter({ hasText: 'the title is unclear' }).getByRole('button', { name: 'Edit' }).click();
  await saveNote(A, 'the title is still unclear');
  await openShared(A);
  await expect(sendBtn(A)).toHaveText('Send my notes (1)');
  await sendBtn(A).click();
  await expect(A.locator('.panel [role=status]')).toHaveText('Sent: 1.');
  await expect(board(A)).toHaveCount(3);
  await expect(board(A).filter({ hasText: 'the title is still unclear' })).toHaveCount(1);

  // Ben sends feedback: it goes to the board. No email field, no other channel.
  await openPanel(B, 'Feedback');
  await expect(B.locator('.panel')).toContainText('You send as Ben');
  await expect(B.locator('.panel')).toContainText('All members will see this, with your name.');
  await expect(B.getByLabel('Your email')).toHaveCount(0);
  await B.getByLabel('Message').fill('nice work, Ana');
  await B.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(B.locator('.panel [role=status]')).toContainText('All members can see your message.');

  // Ana sees it under "This page" only as general feedback in "All pages".
  await openShared(A);
  await A.getByRole('button', { name: 'All pages' }).click();
  await expect(board(A).filter({ hasText: 'nice work, Ana' })).toContainText('Whole site');
  await expect(board(A)).toHaveCount(4);

  // Ana withdraws the element note. An edit does not bring it back.
  const own = board(A).filter({ hasText: 'the title is still unclear' });
  await own.getByRole('button', { name: 'Withdraw' }).click();
  await own.getByRole('button', { name: 'Confirm withdraw' }).click();
  await expect(board(A)).toHaveCount(3);
  await openPanel(A, 'This page');
  await notePanel(A).filter({ hasText: 'the title is still unclear' }).getByRole('button', { name: 'Edit' }).click();
  await saveNote(A, 'edited after the withdrawal');
  await openShared(A);
  await expect(sendBtn(A)).toHaveText('Send my notes (0)');
  await expect(A.locator('.panel')).toContainText('Withdrawn: 1. Members do not see these notes.');
  await B.reload();
  await ready(B);
  await openShared(B);
  await expect(board(B)).toHaveCount(2); // this page: the page note and the highlight of Ana
  await expect(B.locator('.mk button')).toHaveCount(0);

  // The owner resolves the page note.
  const inbox = await (await fetch(`${hub}/pinz/inbox/?view=notes`, { headers: { Authorization: AUTH } })).text();
  const id = inbox.split('<article').find((x) => x.includes('page note of Ana')).match(/name="id" value="([^"]+)"/)[1];
  expect((await owner('/pinz/inbox/', { view: 'notes', id, status: 'resolved' })).status).toBe(303);
  await openPanel(B, 'This page');
  await openShared(B);
  await expect(board(B).filter({ hasText: 'page note of Ana' })).toContainText('Resolved');

  // Ben leaves. The tab goes, the marker goes, and the next page is a visitor page.
  await B.getByRole('button', { name: 'Forget me on this device' }).click();
  await expect(sharedTab(B)).toHaveCount(0);
  expect((await b.context.cookies(SITE)).filter((c) => c.name.startsWith('pinz_'))).toEqual([]);
  const reqs = hubRequests(B);
  await B.reload();
  await ready(B);
  await B.waitForTimeout(500);
  expect(reqs).toEqual([]);

  await a.context.close();
  await b.context.close();
});

test('"Send" on a private page note sends that note: no second copy later', async ({ browser }) => {
  const { context, page } = await member(browser, 'Fay', '/about.html');
  await addPageNote(page, 'send me alone');
  await notePanel(page).getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.getByRole('radio', { name: 'This page' })).toBeChecked();
  await expect(page.locator('.panel')).toContainText('You send as Fay');
  await page.locator('.panel').getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('.panel [role=status]')).toContainText('All members can see your message.');
  await openShared(page);
  await expect(sendBtn(page)).toHaveText('Send my notes (0)');
  await expect(board(page).filter({ hasText: 'send me alone' })).toContainText('Page note');
  await expect(board(page)).toHaveCount(1);
  await context.close();
});

test('a failed send keeps the draft and offers the next channel; nothing goes there by itself', async ({ browser }) => {
  const { context, page } = await member(browser, 'Cara');
  const posts = [];
  page.on('request', (q) => { if (q.method() === 'POST') posts.push(q.url()); });
  await page.route(`${hub}/api/notes`, (r) => (r.request().method() === 'POST' ? r.abort() : r.continue()));
  await openPanel(page, 'Feedback');
  await page.getByLabel('Message').fill('keep this text');
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('.panel [role=alert]')).toContainText('no connection to the hub');
  await expect(page.getByLabel('Message')).toHaveValue('keep this text');
  expect(posts).toEqual([`${hub}/api/notes`]);
  await page.getByRole('button', { name: 'Send it another way' }).click();
  await expect(page.getByLabel('Message')).toHaveValue('keep this text');
  await expect(page.getByRole('button', { name: 'Open email' })).toBeVisible(); // the demo page has data-email
  expect(posts).toHaveLength(1);
  await context.close();
});

test('an edit made while the send is in progress survives and stays unsent', async ({ browser }) => {
  const { context, page } = await member(browser, 'Dan');
  await addPageNote(page, 'first text');
  let release, held;
  const gate = new Promise((r) => { release = r; });
  const got = new Promise((r) => { held = r; });
  await page.route(`${hub}/api/notes`, async (r) => {
    if (r.request().method() !== 'POST') return r.continue();
    held();
    await gate;
    await r.continue();
  });
  await openShared(page);
  await sendBtn(page).click();
  await got;
  await openPanel(page, 'This page');
  await notePanel(page).getByRole('button', { name: 'Edit' }).click();
  await saveNote(page, 'second text');
  release();
  await openShared(page);
  await expect(board(page).filter({ hasText: 'first text' })).toHaveCount(1);
  await expect(sendBtn(page)).toHaveText('Send my notes (1)');
  await openPanel(page, 'This page');
  await expect(notePanel(page)).toContainText('second text');
  await context.close();
});

test('a session that ends during a send: visitor mode, and the draft stays', async ({ browser }) => {
  const { context, page, token } = await member(browser, 'Eli');
  await openPanel(page, 'Feedback');
  await expect(page.locator('.panel')).toContainText('You send as Eli');
  await page.getByLabel('Message').fill('draft after revoke');
  const members = await (await fetch(`${hub}/pinz/inbox/?view=members`, { headers: { Authorization: AUTH } })).text();
  const id = members.split('<article').find((x) => x.includes('>Eli<')).match(/name="id" value="(\d+)"/)[1];
  await owner('/pinz/inbox/', { view: 'members', action: 'revoke', id });
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('.panel [role=alert]')).toContainText('your session ended');
  await expect(sharedTab(page)).toHaveCount(0);
  await expect(page.getByLabel('Message')).toHaveValue('draft after revoke');
  await expect(page.getByRole('button', { name: 'Open email' })).toBeVisible(); // the demo pages have data-email only
  expect(token).toHaveLength(64);
  await context.close();
});

test('host page API: Pinz.member sends a record with app and data, reads the board, gives a proof', async ({ browser }) => {
  const { context, page } = await member(browser, 'Gia');
  await page.waitForFunction(() => window.Pinz.member);
  expect(await page.evaluate(() => [Pinz.member.name, Pinz.member.role])).toEqual(['Gia', 'member']);
  const sent = await page.evaluate(() => Pinz.member.send({ note: 'Wrong date: 12 May', app: 'fomo.problem', data: { event_id: 42, value: '<img src=x onerror="window.__xss=1">' } }));
  expect(sent.result).toBe('created');
  await page.evaluate(() => Pinz.member.send({ note: 'A new source', app: 'fomo.new_source', page: false }));
  const notes = await page.evaluate(() => Pinz.member.notes());
  expect(notes.map((n) => [n.app, n.kind, n.mine, n.data?.event_id])).toEqual(expect.arrayContaining([['fomo.new_source', 'site', true, undefined], ['fomo.problem', 'page', true, 42]]));
  // A retry with the same id makes no second record.
  const again = await page.evaluate((id) => Pinz.member.send({ id, note: 'Wrong date: 12 May', app: 'fomo.problem' }), sent.id);
  expect(again).toEqual({ id: sent.id, result: 'updated' });
  expect(await page.evaluate(() => Pinz.member.send({ note: 'x', app: 'not valid' }).catch((e) => e))).toEqual({ code: 'invalid', field: 'app' });
  const { proof } = await page.evaluate(() => Pinz.member.proof());
  expect(JSON.parse(Buffer.from(proof.split('.')[0], 'base64url'))).toMatchObject({ name: 'Gia', role: 'member', project: 'demo' });

  // The project accepts the record; the board shows the decision as text.
  const r = await fetch(`${hub}/api/notes/status`, { method: 'POST', headers: { 'X-Pinz-Key': KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ project: 'demo', id: sent.id, status: 'accepted', reason: 'fixed <b>now</b>' }) });
  expect(r.status).toBe(200);
  await openShared(page);
  const row = board(page).filter({ hasText: 'Wrong date' });
  await expect(row).toContainText('Accepted: fixed <b>now</b>');
  await expect(row).not.toContainText('event_id');
  expect(await page.evaluate(() => window.__xss)).toBeUndefined();

  // Sign-out: the host page gets the event and null.
  await page.evaluate(() => { window.__ev = 0; addEventListener('pinz:member', () => { window.__ev++; }); });
  await page.getByRole('button', { name: 'Forget me on this device' }).click();
  await expect.poll(() => page.evaluate(() => [window.__ev, window.Pinz.member])).toEqual([1, null]);
  await context.close();
});

test('host page API: a record off the board (board: false), read by app, change, withdraw', async ({ browser }) => {
  const { context, page } = await member(browser, 'Hana');
  await page.waitForFunction(() => window.Pinz.member?.withdraw);
  const vote = { note: 'Vote: same event', app: 'fomo.vote', board: false, page: false };
  const sent = await page.evaluate((v) => Pinz.member.send({ ...v, data: { target: 'pair:1-2', vote: 'same' } }), vote);
  expect(sent.result).toBe('created');
  await page.evaluate(() => Pinz.member.send({ note: 'on the board' })); // the default is board: true
  const read = (app) => page.evaluate(async (a) => (await Pinz.member.notes(undefined, { app: a }))
    .map((n) => [n.id, n.visibility, n.mine, n.data?.vote]), app);
  expect(await read('fomo.vote')).toEqual([[sent.id, 'app', true, 'same']]);
  expect(await read(['fomo.comment', 'fomo.vote'])).toEqual([[sent.id, 'app', true, 'same']]);
  // All tests of one worker share the hub, so the board has older notes too.
  const onBoard = await page.evaluate(async () => (await Pinz.member.notes()).map((n) => n.note));
  expect(onBoard).toContain('on the board');
  expect(onBoard).not.toContain('Vote: same event');
  expect(await page.evaluate(() => Pinz.member.notes(null, { app: [] }).catch((e) => e))).toEqual({ code: 'invalid' });
  expect(await page.evaluate(() => Pinz.member.send({ note: 'x', board: false }).catch((e) => e))).toEqual({ code: 'invalid', field: 'visibility' });

  // A changed vote: the same id.
  const changed = await page.evaluate(([v, id]) => Pinz.member.send({ ...v, id, data: { target: 'pair:1-2', vote: 'different' } }), [vote, sent.id]);
  expect(changed).toEqual({ id: sent.id, result: 'updated' });
  expect(await read('fomo.vote')).toEqual([[sent.id, 'app', true, 'different']]);

  // The Shared tab does not show the record, on this page or on all pages.
  await openShared(page);
  for (const scope of ['This page', 'All pages']) {
    await page.getByRole('button', { name: scope }).click();
    await expect(board(page).filter({ hasText: 'on the board' })).toHaveCount(1);
    await expect(board(page).filter({ hasText: 'Vote: same event' })).toHaveCount(0);
  }

  await page.evaluate((id) => Pinz.member.withdraw(id), sent.id);
  expect(await read('fomo.vote')).toEqual([]);
  expect(await page.evaluate(() => Pinz.member.withdraw('note-none-0001').catch((e) => e))).toEqual({ code: 'not_found' });
  await context.close();
});

test('host page API: member id, logout() and the reason in pinz:member', async ({ browser }) => {
  const { context, page } = await member(browser, 'Ivo');
  await page.waitForFunction(() => window.Pinz.member?.logout);
  expect(await page.evaluate(() => Number.isInteger(Pinz.member.id))).toBe(true);
  const watch = () => page.evaluate(() => {
    window.__why = [];
    addEventListener('pinz:member', (e) => window.__why.push([e.detail.reason, Pinz.member]));
  });

  // The hub ends the session: the next call reports it.
  await watch();
  await page.route('**/api/notes?*', (r) => r.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"unauthorized"}',
    headers: { 'Access-Control-Allow-Origin': new URL(page.url()).origin, 'Access-Control-Allow-Credentials': 'true' } }));
  expect(await page.evaluate(() => Pinz.member.notes().catch((e) => e))).toEqual({ code: 'unauthorized' });
  expect(await page.evaluate(() => window.__why)).toEqual([['expired', null]]);
  await page.unroute('**/api/notes?*');

  // A failed sign-out keeps the member. A good one ends the session, also after a reload.
  await page.reload();
  await page.waitForFunction(() => window.Pinz?.member?.logout);
  await watch();
  await page.route('**/api/logout', (r) => r.abort());
  expect(await page.evaluate(() => Pinz.member.logout().catch((e) => e))).toEqual({ code: 'network' });
  expect(await page.evaluate(() => [Pinz.member.name, window.__why])).toEqual(['Ivo', []]);
  await page.unroute('**/api/logout');
  await page.evaluate(() => Pinz.member.logout());
  expect(await page.evaluate(() => window.__why)).toEqual([['logout', null]]);
  expect((await context.cookies()).filter((c) => /pinz/.test(c.name))).toEqual([]);
  await context.close();
});
