// PARKED (B5, 2026-12-06): needs the PHP receiver (`receiver/`). Not in the default run. Run it with a receiver server on 127.0.0.1:8741.
// Handoff check 1: general feedback, retry, owner inbox, auth, failed submit.
import { test, expect } from '@playwright/test';
import { go, openPanel, uid, inboxText, inboxCsv, countOf, sendFeedback, AUTH } from '../helpers.js';

test('general feedback: retry after a lost response gives one inbox row; owner resolves and exports', async ({ page, browser, request }) => {
  const msg = uid('general');
  const bodies = [];
  let first = true;
  await page.route('**/pinz/api/submit', async (route) => {
    bodies.push(route.request().postDataJSON());
    if (first) { first = false; await route.fetch(); await route.abort('failed'); } // the server saves; the client never sees the receipt
    else await route.continue();
  });
  await go(page, '/index.html');
  await sendFeedback(page, msg);
  await expect(page.locator('.err, [role=alert]').first()).toBeVisible();
  await expect(page.getByLabel('Message')).toHaveValue(msg); // the draft is kept
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('[role=status]', { hasText: 'Thank you' })).toBeVisible();
  expect(bodies).toHaveLength(2);
  expect(bodies[1].submission_id).toBe(bodies[0].submission_id);
  expect(bodies[0].scope).toBe('site');
  expect(bodies[0].page_url).toBeUndefined();
  // owner: once in the inbox
  expect(countOf(await inboxText(request), msg)).toBe(1);
  expect(countOf(await inboxCsv(request), msg)).toBe(1);
  // owner resolves in a browser with credentials
  const ctx = await browser.newContext({ httpCredentials: { username: 'admin', password: 'secret' }, baseURL: 'http://127.0.0.1:8741' });
  const owner = await ctx.newPage();
  await owner.goto('/pinz/inbox/?status=open');
  const art = owner.locator('article.item', { hasText: msg });
  await expect(art).toHaveCount(1);
  await art.getByRole('button', { name: 'Mark resolved' }).click();
  await owner.goto('/pinz/inbox/?status=open');
  await expect(owner.locator('article.item', { hasText: msg })).toHaveCount(0);
  await owner.goto('/pinz/inbox/?status=resolved');
  await expect(owner.locator('article.item', { hasText: msg })).toHaveCount(1);
  const csv = await inboxCsv(request, 'status=resolved');
  expect(csv).toContain(msg);
  await ctx.close();
});

test('unauthenticated visitor cannot read the inbox', async ({ request }) => {
  for (const p of ['/pinz/inbox/', '/pinz/inbox/export.csv', '/pinz/inbox/?status=all']) {
    expect((await request.get(p)).status(), p).toBe(401);
  }
  expect((await request.get('/pinz/inbox/', { headers: { Authorization: 'Basic ' + Buffer.from('admin:wrong').toString('base64') } })).status()).toBe(401);
  expect((await request.get('/pinz/inbox/', { headers: { Authorization: AUTH } })).status()).toBe(200);
});

test('failed submit keeps the draft, also after a reload; no inbox row', async ({ page, request }) => {
  const msg = uid('draft');
  await page.route('**/pinz/api/submit', (r) => r.abort('failed'));
  await go(page, '/about.html');
  await openPanel(page, 'Send feedback');
  await page.getByLabel('Your email').fill('visitor@example.org');
  await page.getByLabel('Message').fill(msg);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
  await expect(page.locator('.err, [role=alert]').first()).toContainText('not sent');
  await expect(page.getByLabel('Message')).toHaveValue(msg);
  await page.reload();
  await page.waitForSelector('pinz-root', { state: 'attached' });
  await openPanel(page, 'Send feedback');
  await expect(page.getByLabel('Message')).toHaveValue(msg);
  await expect(page.getByLabel('Your email')).toHaveValue('visitor@example.org');
  expect(countOf(await inboxText(request), msg)).toBe(0);
});

test('server validation error keeps the draft and names the field', async ({ page }) => {
  await page.route('**/pinz/api/submit', (r) => r.fulfill({ status: 422, contentType: 'application/json', body: '{"error":"invalid","field":"reply_email"}' }));
  await go(page, '/about.html');
  const msg = uid('invalid');
  await sendFeedback(page, msg);
  await expect(page.locator('.err, [role=alert]').first()).toContainText('reply_email');
  await expect(page.getByLabel('Message')).toHaveValue(msg);
});
