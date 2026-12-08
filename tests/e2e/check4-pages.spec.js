// Handoff check 4: document scoping, cross-page list, jumps, backup and restore in another profile, legacy CSV, highlighting disabled.
import { test, expect } from '@playwright/test';
import { annotateOn, go, openPanel, closePanel, selectText, tool, hlCount, notePanel, pickWithMouse, saveNote, addPageNote, captureMail, mails, parseMail } from './helpers.js';
import fs from 'node:fs/promises';

const LEGACY = '﻿id,created,url,title,comment,selection,viewport,status,selector\r\n'
  + 'L1,2026-01-01T10:00:00.000Z,https://127.0.0.1:8741/x?devnotes=1,Old page,"multi\nline ""quoted"" é",sel text,800x600,done,#a\r\n'
  + 'L2,2026-01-02T10:00:00.000Z,http://127.0.0.1:8741/about.html,Old two,second,,1x1,open,\r\n';

async function listCount(page, scope) {
  await openPanel(page, 'All notes');
  await page.getByRole('button', { name: scope === 'site' ? 'Whole site' : 'This page', exact: true }).click();
  await page.waitForTimeout(250);
  return notePanel(page).count();
}
async function seed(page) {
  // text highlight on POP, element note on POP, page note on SOM, text highlight and page note on about
  await go(page, '/dataset.html?dataset=POP105A');
  await selectText(page, '#main', 'Alba county');
  await tool(page, 'color-green').click();
  await pickWithMouse(page, page.getByRole('link', { name: 'Open Cluj county' }));
  await saveNote(page, 'el-pop');
  await go(page, '/dataset.html?dataset=SOM101B');
  await addPageNote(page, 'page-som');
  await go(page, '/about.html');
  await selectText(page, '#main', 'private notes');
  await tool(page, 'note').click();
  await page.keyboard.type('hl-about');
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await addPageNote(page, 'page-about');
}

test('document scoping and cross-page list; jumps back to text and element targets', async ({ page }) => {
  await annotateOn(page);
  await seed(page);
  // about: this page = 2 (highlight + page note), whole site = 5
  expect(await listCount(page, 'page')).toBe(2);
  expect(await listCount(page, 'site')).toBe(5);
  // the highlight of POP does not show on SOM, the page notes do not mix
  await go(page, '/dataset.html?dataset=SOM101B');
  expect(await hlCount(page)).toBe(0);
  expect(await listCount(page, 'page')).toBe(1);
  expect(await listCount(page, 'site')).toBe(5);
  await go(page, '/dataset.html?dataset=POP105A');
  expect(await hlCount(page)).toBe(1);
  expect(await listCount(page, 'page')).toBe(2);
  await go(page, '/index.html');
  expect(await hlCount(page)).toBe(0);
  expect(await listCount(page, 'page')).toBe(0);
  // jump to a text target on another page
  await listCount(page, 'site');
  await notePanel(page).filter({ hasText: 'Alba county' }).getByRole('button', { name: 'Open page' }).click();
  await expect(page).toHaveURL(/dataset\.html\?dataset=POP105A$/);
  await page.waitForSelector('pinz-root', { state: 'attached' });
  await expect(tool(page, 'remove')).toBeVisible(); // the toolbar opens on the highlight
  expect(await page.evaluate(() => sessionStorage.getItem('pinz.focus'))).toBeNull();
  // jump to an element target on another page
  await go(page, '/about.html');
  await listCount(page, 'site');
  await notePanel(page).filter({ hasText: 'el-pop' }).getByRole('button', { name: 'Open page' }).click();
  await expect(page).toHaveURL(/dataset\.html\?dataset=POP105A$/);
  await page.waitForSelector('pinz-root', { state: 'attached' });
  await expect(page.locator('.outline.flash')).toHaveCount(1);
  // jump on the same page
  await listCount(page, 'page');
  await notePanel(page).filter({ hasText: 'el-pop' }).getByRole('button', { name: 'Go to it' }).click();
  await expect(page.locator('.outline.flash')).toHaveCount(1);
});

test('Email action: uses scope and search; recipient from data-email; long list downloads the CSV first', async ({ page }) => {
  await annotateOn(page);
  await captureMail(page);
  await seed(page);
  await openPanel(page, 'All notes');
  await page.locator('summary', { hasText: 'Send / Save' }).click();
  // the menu order
  expect(await page.locator('details .grp').evaluateAll((g) => g.map((x) => x.innerText.replace(/\s+/g, ' ').trim()))).toEqual([
    'Send: Email',
    'Save: Download CSV JSON backup (to restore later) Copy Markdown Export highlights (W3C)',
    'Load: Restore backup Import highlights (W3C) Import old dev notes (CSV)']);
  // scope page (about: 2 items)
  await page.getByRole('button', { name: 'Email', exact: true }).click();
  let m = parseMail((await mails(page))[0]);
  expect(m.to).toBe('feedback@example.org');
  expect(m.subject).toBe('[127.0.0.1:8741] Feedback (2)');
  expect(m.body).toContain('page-about');
  expect(m.body).toContain('hl-about');
  expect(m.body).toContain('http://127.0.0.1:8741/about.html');
  expect(m.body).not.toContain('el-pop');
  // scope site and a search
  await page.getByRole('button', { name: 'Whole site', exact: true }).click();
  await page.getByRole('searchbox').fill('el-pop');
  await page.waitForTimeout(250);
  await page.getByRole('button', { name: 'Email', exact: true }).click();
  m = parseMail((await mails(page))[1]);
  expect(m.subject).toBe('[127.0.0.1:8741] Feedback (1)');
  expect(m.body).toContain('el-pop');
  expect(m.body).toContain('Element note');
  expect(m.body).not.toContain('page-about');
  // long list: the CSV is downloaded and the mail has whole items and the file line
  await page.getByRole('searchbox').fill('');
  for (const n of [1, 2, 3]) await addPageNote(page, `long${n} ` + 'word '.repeat(120));
  await openPanel(page, 'All notes');
  await page.getByRole('button', { name: 'Whole site', exact: true }).click();
  await page.locator('summary', { hasText: 'Send / Save' }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Email', exact: true }).click()]);
  expect(dl.suggestedFilename()).toBe('pinz-demo.csv');
  expect(await fs.readFile(await dl.path(), 'utf8')).toContain('long3');
  const url = (await mails(page))[2];
  expect(url.length).toBeLessThanOrEqual(1800);
  m = parseMail(url);
  expect(m.subject).toBe('[127.0.0.1:8741] Feedback (8)');
  expect(m.body).toContain('The full list is in pinz-demo.csv. Please attach it.');
});

test('JSON backup restores in another browser profile; a second restore adds nothing', async ({ page, browser }) => {
  await annotateOn(page);
  await seed(page);
  await openPanel(page, 'All notes');
  await page.locator('summary', { hasText: 'Send / Save' }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^JSON backup/ }).click()]);
  const path = await dl.path();
  const json = await fs.readFile(path, 'utf8');
  const data = JSON.parse(json);
  expect(data.format).toBe('pinz-backup');
  expect(data.items).toHaveLength(5);
  expect(data.highlights.reduce((n, d) => n + d.annotations.length, 0)).toBe(2);

  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await annotateOn(p2);
  await go(p2, '/about.html');
  expect(await listCount(p2, 'site')).toBe(0);
  await p2.locator('summary', { hasText: 'Send / Save' }).click();
  await p2.locator('input[data-pinz-file=backup]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await expect(p2.locator('[role=status]')).toContainText('Backup restored');
  await expect(notePanel(p2)).toHaveCount(5);
  await expect.poll(() => hlCount(p2)).toBe(1); // the highlight on the open page is painted again
  // the restored highlight keeps its anchor and its note
  await expect(notePanel(p2).filter({ hasText: 'hl-about' })).toHaveCount(1);
  // the restored items work: jump to the POP element
  await notePanel(p2).filter({ hasText: 'el-pop' }).getByRole('button', { name: 'Open page' }).click();
  await expect(p2).toHaveURL(/POP105A$/);
  await p2.waitForSelector('pinz-root', { state: 'attached' });
  await expect(p2.locator('.outline.flash')).toHaveCount(1);
  // second restore: no change
  await go(p2, '/about.html');
  await openPanel(p2, 'All notes');
  await p2.getByRole('button', { name: 'Whole site', exact: true }).click();
  await p2.locator('summary', { hasText: 'Send / Save' }).click();
  await p2.locator('input[data-pinz-file=backup]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(json) });
  await expect(p2.locator('[role=status]')).toContainText('Backup restored');
  await expect(notePanel(p2)).toHaveCount(5);
  // a wrong file is refused
  await p2.locator('input[data-pinz-file=backup]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(p2.locator('[role=status]')).toContainText('not a valid file');
  await ctx2.close();
});

test('legacy dev-notes CSV: import twice gives no duplicates', async ({ page }) => {
  await go(page, '/about.html');
  await openPanel(page, 'All notes');
  await page.getByRole('button', { name: 'Whole site', exact: true }).click();
  await page.locator('summary', { hasText: 'Send / Save' }).click();
  const file = { name: 'dev-notes.csv', mimeType: 'text/csv', buffer: Buffer.from(LEGACY) };
  await page.locator('input[data-pinz-file=legacy]').setInputFiles(file);
  await expect(page.locator('[role=status]')).toContainText('Imported 2. Duplicates: 0');
  await expect(notePanel(page)).toHaveCount(2);
  await expect(page.locator('.panel')).toContainText('multi\nline "quoted" é'.replace('\n', ' ').slice(0, 5));
  await page.locator('input[data-pinz-file=legacy]').setInputFiles(file);
  await expect(page.locator('[role=status]')).toContainText('Imported 0. Duplicates: 2');
  await expect(notePanel(page)).toHaveCount(2);
  await page.reload(); await page.waitForSelector('pinz-root', { state: 'attached' });
  expect(await listCount(page, 'site')).toBe(2);
});

test('text highlighting disabled (data-annotate="false"): list, notes and backup still work', async ({ page }) => {
  await annotateOn(page);
  const reqs = [];
  page.on('request', (r) => reqs.push(new URL(r.url()).pathname));
  // a highlight made earlier on another page stays listed
  await go(page, '/about.html');
  await selectText(page, '#main', 'private notes');
  await tool(page, 'color-yellow').click();
  await expect.poll(() => hlCount(page)).toBe(1);
  expect(await listCount(page, 'page')).toBe(1); // saved before we leave
  reqs.length = 0;
  await go(page, '/plain.html');
  await selectText(page, '#main', 'no text highlights');
  await page.waitForTimeout(300);
  await expect(page.locator('[data-penciled-action]')).toHaveCount(0);
  expect(await page.evaluate(() => CSS.highlights.size)).toBe(0);
  expect(reqs.some((p) => /pinz-annotate|penciled\.css/.test(p))).toBe(false);
  await addPageNote(page, 'plain-note');
  await pickWithMouse(page, page.locator('#main').getByRole('link', { name: 'Home' }));
  await saveNote(page, 'plain-el');
  expect(await listCount(page, 'site')).toBe(3); // highlight from about + two notes here
  await page.locator('summary', { hasText: 'Send / Save' }).click();
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^JSON backup/ }).click()]);
  expect(JSON.parse(await fs.readFile(await dl.path(), 'utf8')).items).toHaveLength(3);
  // jump from the plain page to the element of this page works, and to the highlight on about
  await page.getByRole('button', { name: 'Whole site', exact: true }).click();
  await notePanel(page).filter({ hasText: 'private notes' }).getByRole('button', { name: 'Open page' }).click();
  await expect(page).toHaveURL(/about\.html$/);
  await page.waitForSelector('pinz-root', { state: 'attached' });
  await expect(tool(page, 'remove')).toBeVisible();
  // the shared list on the plain page lists a highlight without painting it
  await go(page, '/plain.html');
  await openPanel(page, 'All notes');
  await expect(page.locator('.panel')).toContainText('Highlights are not active on this page');
});
