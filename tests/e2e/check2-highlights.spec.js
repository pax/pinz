// Handoff check 2: highlights, notes, recolor, edit, copy, remove, reload, changed text, no private requests, feedback from a selection.
import { test, expect } from '@playwright/test';
import { annotateOn, go, openPanel, closePanel, selectText, tool, hlCount, uid, notePanel, captureMail, mails, parseMail } from './helpers.js';

const posts = (page) => { const r = []; page.on('request', (q) => { if (q.method() !== 'GET' && q.method() !== 'HEAD') r.push(q.method() + ' ' + q.url()); }); return r; };
const centerOf = (page, str) => page.evaluate((str) => {
  const w = document.createTreeWalker(document.querySelector('#main'), NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const i = n.data.indexOf(str); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + str.length); const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; } }
}, str);
const clickText = async (page, str) => { const c = await centerOf(page, str); await page.mouse.click(c.x, c.y); await page.waitForTimeout(400); };

test('highlight with and without a note, recolor, edit, copy, remove; no private request; reload; changed text', async ({ page, context, browserName }) => {
  await annotateOn(page);
  if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const sent = posts(page);
  await go(page, '/about.html');
  // 1. highlight without a note
  await selectText(page, '#main', 'private notes');
  await tool(page, 'color-yellow').click();
  await expect.poll(() => hlCount(page)).toBeGreaterThan(0);
  // 2. highlight with a note
  await selectText(page, '#main', 'sends feedback to the site owner');
  await tool(page, 'note').click();
  await page.keyboard.type('my first note');
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await openPanel(page, 'All notes');
  await expect(notePanel(page)).toHaveCount(2);
  await expect(page.locator('.panel')).toContainText('my first note');
  await closePanel(page);
  // 3. recolor
  const before = await page.evaluate(() => [...CSS.highlights.keys()].sort().join());
  await clickText(page, 'private notes');
  await tool(page, 'color-pink').click();
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => [...CSS.highlights.keys()].sort().join());
  expect(after).not.toBe(before);
  // 4. copy (toolbar action works; clipboard content checked on Chromium)
  await clickText(page, 'private notes');
  await tool(page, 'copy').click();
  if (browserName === 'chromium') expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('private notes');
  // 5. edit the note
  await clickText(page, 'sends feedback to the site owner');
  await page.locator('[data-penciled-action="note"], [data-penciled-action="edit-note"]').first().click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.type('edited note');
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await openPanel(page, 'All notes');
  await expect(page.locator('.panel')).toContainText('edited note');
  await expect(page.locator('.panel')).not.toContainText('my first note');
  await closePanel(page);
  // 6. reload: both come back
  await page.reload(); await page.waitForSelector('pinz-root', { state: 'attached' });
  await expect.poll(() => hlCount(page)).toBeGreaterThan(0);
  const n = await hlCount(page);
  // 7. change nearby text: highlights stay in the right place
  await page.evaluate(() => { const p = document.querySelector('#main p'); p.firstChild.data = 'EXTRA words. ' + p.firstChild.data; });
  await page.waitForTimeout(600);
  expect(await hlCount(page)).toBe(n);
  expect(await page.evaluate(() => [...CSS.highlights.values()].flatMap((h) => [...h].map((r) => r.toString())).join('|'))).toContain('private notes');
  // 8. remove the quoted passage: the item stays in the list
  await page.evaluate(() => { const p = document.querySelector('#main p'); p.innerHTML = p.innerHTML.replace('private notes', 'xx'); });
  await page.waitForTimeout(900);
  await openPanel(page, 'All notes');
  const orphan = notePanel(page).filter({ hasText: 'private notes' });
  await expect(orphan).toHaveCount(1);
  await expect(orphan).toContainText('Text not found');
  await closePanel(page);
  // 9. remove the other highlight with the toolbar
  await clickText(page, 'sends feedback to the site owner');
  await tool(page, 'remove').click();
  await page.waitForTimeout(400);
  await openPanel(page, 'All notes');
  await expect(notePanel(page)).toHaveCount(1);
  // nothing was sent at any step
  expect(sent).toEqual([]);
});

test('feedback from a selection: the email holds the quote and message, never the private note', async ({ page }) => {
  await annotateOn(page);
  await captureMail(page);
  const msg = uid('about-text'), secret = uid('PRIVATE');
  await go(page, '/about.html');
  await selectText(page, '#main', 'keeps private notes');
  await tool(page, 'note').click();
  await page.keyboard.type(secret);
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await selectText(page, '#main', 'keeps private notes');
  await tool(page, 'pinz-feedback').click();
  await expect(page.locator('.sum')).toContainText('keeps private notes');
  await page.getByLabel('Message').fill(msg);
  await page.getByRole('button', { name: 'Open email', exact: true }).click();
  const sent = await mails(page);
  expect(sent).toHaveLength(1);
  const m = parseMail(sent[0]);
  expect(m.to).toBe('feedback@example.org');
  expect(m.subject).toBe('[127.0.0.1:8741] Feedback (1)');
  expect(m.body).toContain('keeps private notes');
  expect(m.body).toContain(msg);
  expect(m.body).not.toContain(secret);
  // the private note is still in the browser
  await openPanel(page, 'All notes');
  await expect(page.locator('.panel')).toContainText(secret);
});
