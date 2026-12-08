// B9: send feedback to a Google Form (data-gform). All requests to docs.google.com are mocked.
import { test, expect } from '@playwright/test';
import { go, openPanel, captureMail, mails, parseMail } from './helpers.js';

const LINK = 'https://docs.google.com/forms/d/e/1FAIpQLSetest/viewform?usp=pp_url&entry.11=MESSAGE&entry.12=PAGE&entry.13=DETAILS&entry.14=pinz-demo';
const withForm = (page, link = LINK) => page.addInitScript((l) => { window.PinzConfig = { gform: l }; }, link);
const posts = (page) => { const r = []; page.route('https://docs.google.com/forms/**', (route) => { r.push({ url: route.request().url(), body: new URLSearchParams(route.request().postData()) }); route.fulfill({ status: 200, body: '' }); }); return r; };
const send = (page) => page.getByRole('button', { name: 'Send', exact: true }).click();

test('page scope: posts MESSAGE, PAGE, DETAILS and the constant; shows the receipt', async ({ page }) => {
  const r = posts(page);
  await withForm(page);
  await go(page, '/index.html');
  await openPanel(page, 'Feedback');
  await expect(page.getByText('Pinz sends this to a Google Form')).toBeVisible();
  await expect(page.getByLabel('Your email')).toBeVisible();
  await page.getByLabel('This page').check();
  await page.getByLabel('Message').fill('Șoarece și țânțar');
  await page.getByLabel('Your email').fill('me@example.org');
  await send(page);
  await expect(page.locator('[role=status]', { hasText: 'Thank you. Your message was sent.' })).toBeVisible();
  expect(r).toHaveLength(1);
  expect(r[0].url).toBe('https://docs.google.com/forms/d/e/1FAIpQLSetest/formResponse');
  expect(r[0].body.get('entry.11')).toBe('Șoarece și țânțar');
  expect(r[0].body.get('entry.12')).toMatch(/ — http:\/\/127\.0\.0\.1:8741\/index\.html$/);
  const d = r[0].body.get('entry.13');
  expect(d).toContain('site: demo\nscope: page');
  expect(d).toContain('version: demo-1');
  expect(d).toContain('reply: me@example.org');
  expect(d).toMatch(/pinz: \d+\.\d+\.\d+/);
  expect(d).toMatch(/submission: [\w-]+/);
  expect(r[0].body.get('entry.14')).toBe('pinz-demo');
});

test('site scope: PAGE is empty; the button never says Open email', async ({ page }) => {
  const r = posts(page);
  await withForm(page);
  await go(page, '/index.html');
  await openPanel(page, 'Feedback');
  await expect(page.getByRole('button', { name: 'Open email' })).toHaveCount(0);
  await page.getByLabel('Message').fill('General');
  await send(page);
  await expect(page.locator('[role=status]')).toContainText('was sent');
  expect(r[0].body.get('entry.12')).toBe('');
  expect(r[0].body.get('entry.13')).toContain('scope: site');
});

test('honeypot filled: receipt, no request', async ({ page }) => {
  const r = posts(page);
  await withForm(page);
  await go(page, '/index.html');
  await openPanel(page, 'Feedback');
  await page.getByLabel('Message').fill('spam');
  await page.locator('input[name=website]').fill('http://spam.test', { force: true });
  await send(page);
  await expect(page.locator('[role=status]')).toContainText('was sent');
  expect(r).toHaveLength(0);
});

test('network failure: error, text kept, Open email opens the same text', async ({ page }) => {
  await page.route('https://docs.google.com/forms/**', (route) => route.abort());
  await captureMail(page);
  await withForm(page);
  await go(page, '/index.html');
  await openPanel(page, 'Feedback');
  await page.getByLabel('Message').fill('Please read');
  await send(page);
  await expect(page.locator('[role=alert]')).toContainText('was not sent');
  await expect(page.getByLabel('Message')).toHaveValue('Please read');
  await page.getByRole('button', { name: 'Open email' }).click();
  const m = parseMail((await mails(page))[0]);
  expect(m.to).toBe('feedback@example.org');
  expect(m.body).toContain('Please read');
});

test('invalid link: warning and the email handoff stays', async ({ page }) => {
  const warns = [];
  page.on('console', (m) => m.type() === 'warning' && warns.push(m.text()));
  await withForm(page, 'https://forms.gle/abc');
  await go(page, '/index.html');
  await openPanel(page, 'Feedback');
  await expect(page.getByRole('button', { name: 'Open email' })).toBeVisible();
  expect(warns.join()).toContain('forms.gle');
});
