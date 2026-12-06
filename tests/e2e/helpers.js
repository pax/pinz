import { expect } from '@playwright/test';

export const AUTH = 'Basic ' + Buffer.from('admin:secret').toString('base64');
export const uid = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

export async function ready(page) {
  await page.waitForSelector('pinz-root', { state: 'attached' });
  await page.locator('.launcher').waitFor();
  await page.waitForTimeout(300);
}
// Annotation mode on for the tab session (the launcher click does the same). Call before go().
export const annotateOn = (page) => page.addInitScript(() => { try { sessionStorage.setItem('pinz.mode.demo', 'on'); } catch {} });
export async function go(page, path) { await page.goto(path); await ready(page); }
export async function openPanel(page, tab) {
  if (!(await page.locator('.panel').isVisible())) await page.locator('.launcher').click();
  if (tab) await page.locator('[role=tab]', { hasText: tab }).click();
}
export async function closePanel(page) { if (await page.locator('.panel').isVisible()) await page.locator('.launcher').click(); }

export async function selectText(page, sel, str) {
  await page.evaluate(([sel, str]) => {
    const w = document.createTreeWalker(document.querySelector(sel), NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      const i = n.data.indexOf(str);
      if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + str.length); const s = getSelection(); s.removeAllRanges(); s.addRange(r); return; }
    }
    throw new Error('text not found: ' + str);
  }, [sel, str]);
  await page.waitForTimeout(500);
}
export const tool = (page, action) => page.locator(`[data-penciled-action="${action}"]`);
export const hlCount = (page) => page.evaluate(() => [...CSS.highlights].filter(([k]) => k !== 'penciled-active').reduce((n, [, h]) => n + h.size, 0));

// Owner side: read the inbox with Basic auth.
export const inboxText = async (request, qs = 'status=all') => (await request.get('/pinz/inbox/?' + qs, { headers: { Authorization: AUTH } })).text();
export const inboxCsv = async (request, qs = 'status=all') => (await request.get('/pinz/inbox/export.csv?' + qs, { headers: { Authorization: AUTH } })).text();
export const countOf = (text, needle) => text.split(needle).length - 1;

// Email handoff: catch the click on a temporary mailto: link instead of opening a mail app. Call before go().
export async function captureMail(page) {
  await page.addInitScript(() => {
    window.__mails = [];
    document.addEventListener('click', (e) => {
      const a = e.composedPath().find((n) => n.tagName === 'A' && /^mailto:/i.test(n.getAttribute('href') || ''));
      if (a) { e.preventDefault(); window.__mails.push(a.getAttribute('href')); }
    }, true);
  });
}
export const mails = (page) => page.evaluate(() => window.__mails);
export function parseMail(url) {
  const m = url.match(/^mailto:([^?]*)\?subject=([^&]*)&body=(.*)$/);
  return { to: decodeURIComponent(m[1]), subject: decodeURIComponent(m[2]), body: decodeURIComponent(m[3]) };
}

export async function sendFeedback(page, message, { scope } = {}) {
  await openPanel(page, 'Feedback');
  if (scope) await page.getByLabel(scope).check();
  await page.getByLabel('Message').fill(message);
  await page.getByRole('button', { name: 'Send', exact: true }).click();
}
export const notePanel = (page) => page.locator('.panel li.note');

export async function addPageNote(page, text) {
  await openPanel(page, 'This page');
  await page.getByRole('button', { name: 'Add page note' }).click();
  await page.locator('.panel textarea').fill(text);
  await page.locator('.panel').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.panel li.note', { hasText: text })).toBeVisible();
}

// Pick an element with the mouse: start the picker, hover the element, click it.
export async function pickWithMouse(page, locator) {
  await openPanel(page, 'This page');
  await page.getByRole('button', { name: 'Pick an element' }).click();
  await page.locator('.bar').waitFor();
  await page.waitForTimeout(100);
  await locator.click();
  await page.locator('textarea').waitFor();
}
export async function saveNote(page, text) {
  await page.locator('.panel textarea').fill(text);
  await page.locator('.panel').getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.panel li.note', { hasText: text })).toBeVisible();
}
