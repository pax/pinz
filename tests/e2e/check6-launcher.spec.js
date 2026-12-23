// B6: icon launcher, badge, highlights on demand, element markers, tabs on one row, no reply-email field.
import { test, expect } from '@playwright/test';
import { go, openPanel, closePanel, selectText, tool, hlCount, addPageNote, pickWithMouse, saveNote } from './helpers.js';

const toolbar = (page) => tool(page, 'color-yellow');
const annotateJs = (page) => { const r = []; page.on('request', (q) => { if (q.url().includes('pinz-annotate.js')) r.push(q.url()); }); return r; };
const editing = (page) => page.waitForFunction(() => window.Pinz.annotate?.an());
const launcher = (page) => page.locator('.launcher');
const sw = (page) => page.getByRole('switch', { name: 'Highlight text' });

test('no toolbar and no pinz-annotate.js before the launcher click; the click turns editing on; the switch turns it off', async ({ page }) => {
  const loads = annotateJs(page);
  await go(page, '/about.html');
  await selectText(page, '#main', 'private notes');
  await expect(toolbar(page)).toHaveCount(0);
  expect(loads).toEqual([]);
  await expect(launcher(page)).toHaveAttribute('aria-label', 'Feedback and notes');
  await expect(launcher(page)).toHaveAttribute('title', 'Feedback and notes');
  await launcher(page).click(); // first click: annotation mode on
  await expect(sw(page)).toBeChecked();
  await editing(page);
  await closePanel(page);
  await selectText(page, '#main', 'private notes');
  await expect(toolbar(page)).toBeVisible();
  await tool(page, 'color-yellow').click();
  await expect.poll(() => hlCount(page)).toBeGreaterThan(0);
  // switch off: read-only, the highlight stays, the toolbar does not open
  await openPanel(page);
  await sw(page).uncheck();
  await closePanel(page);
  await selectText(page, '#main', 'sends feedback');
  await expect(toolbar(page)).toHaveCount(0);
  expect(await hlCount(page)).toBeGreaterThan(0);
});

test('mode persists across pages; stored highlights paint read-only on load; a page without highlights loads no pinz-annotate.js', async ({ page }) => {
  await go(page, '/about.html');
  await launcher(page).click();
  await editing(page);
  await closePanel(page);
  await selectText(page, '#main', 'private notes');
  await tool(page, 'note').click();
  await page.keyboard.type('read-only note');
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await expect.poll(() => hlCount(page)).toBeGreaterThan(0);
  await page.waitForTimeout(600); // let the note reach IndexedDB before the page changes
  // other page, same tab session: mode is still on
  await go(page, '/index.html');
  await openPanel(page);
  await expect(sw(page)).toBeChecked();
  await editing(page);
  await closePanel(page);
  await selectText(page, '#main', 'Pinz demo');
  await expect(toolbar(page)).toBeVisible();
  // switch off, then reload the page that has a highlight: painted, no toolbar, a click shows the note
  await go(page, '/about.html');
  await openPanel(page);
  await sw(page).uncheck();
  await closePanel(page);
  const loads = annotateJs(page);
  await page.reload(); await page.waitForSelector('pinz-root', { state: 'attached' });
  await expect.poll(() => hlCount(page)).toBeGreaterThan(0);
  expect(loads.length).toBe(1);
  await selectText(page, '#main', 'sends feedback');
  await expect(toolbar(page)).toHaveCount(0);
  const c = await page.evaluate(() => { const w = document.createTreeWalker(document.querySelector('#main'), NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const i = n.data.indexOf('private notes'); if (i >= 0) { const r = document.createRange(); r.setStart(n, i + 2); r.setEnd(n, i + 6); const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; } } });
  await page.mouse.click(c.x, c.y);
  await expect(page.locator('[data-penciled-note]')).toHaveText('read-only note');
  // a page without highlights, mode off: no request
  loads.length = 0;
  await go(page, '/index.html');
  await page.waitForTimeout(500);
  expect(loads).toEqual([]);
  // the switch turns the editing on again here: the module loads then
  await openPanel(page);
  await sw(page).check();
  await expect.poll(() => loads.length).toBe(1);
});

test('badge counts open items of this page; a dot when all are done; the name has the count', async ({ page }) => {
  await go(page, '/about.html');
  const badge = launcher(page).locator('.badge');
  await expect(badge).toBeHidden();
  await addPageNote(page, 'alpha');
  await addPageNote(page, 'beta');
  await expect(badge).toHaveText('2');
  await expect(launcher(page)).toHaveAttribute('aria-label', 'Feedback and notes, 2 open notes on this page');
  await page.locator('.panel li.note', { hasText: 'alpha' }).getByLabel('Done').check();
  await expect(badge).toHaveText('1');
  await page.locator('.panel li.note', { hasText: 'beta' }).getByLabel('Done').check();
  await expect(badge).toHaveText('');
  await expect(badge).toHaveClass(/dot/);
  await expect(launcher(page)).toHaveAttribute('aria-label', /all notes on this page are done/);
  await go(page, '/index.html');
  await expect(launcher(page).locator('.badge')).toBeHidden();
  await go(page, '/about.html');
  await expect(launcher(page).locator('.badge')).toHaveClass(/dot/);
});

test('element marker: outline attribute, pin at the corner, pin opens the note; removed with the note', async ({ page }) => {
  await go(page, '/links.html');
  const link = page.getByRole('link', { name: 'Form page' });
  await pickWithMouse(page, link);
  await saveNote(page, 'marker note');
  await addPageNote(page, 'other note');
  await closePanel(page);
  await expect(link).toHaveAttribute('data-pinz-marked', '');
  expect(await page.evaluate(() => [...document.querySelectorAll('*')].filter((e) => e.hasAttribute('data-pinz-marked')).length)).toBe(1);
  expect(await link.evaluate((e) => getComputedStyle(e).outlineStyle)).toBe('dashed');
  const pin = page.locator('.mk button');
  await expect(pin).toHaveCount(1);
  const near = async () => { const a = await link.boundingBox(), b = await pin.boundingBox(); return Math.abs(b.x + b.width / 2 - (a.x + a.width)) < 14 && Math.abs(b.y + b.height / 2 - a.y) < 14; };
  expect(await near()).toBe(true);
  // layout change: the pin follows
  await page.setViewportSize({ width: 500, height: 700 });
  await expect.poll(near).toBe(true);
  await page.evaluate(() => { const p = document.createElement('p'); p.style.height = '120px'; p.textContent = 'spacer'; document.querySelector('#main').prepend(p); });
  await expect.poll(near).toBe(true);
  // the pin opens the note list at that note and focuses it
  await pin.click();
  await expect(page.locator('.panel')).toBeVisible();
  await expect(page.locator('[role=tab][aria-selected=true]')).toHaveText('This page');
  const li = page.locator('.panel li.note', { hasText: 'marker note' });
  await expect(li).toBeFocused();
  // delete the note: marker and pin go
  await li.getByRole('button', { name: 'Delete' }).click();
  await li.getByRole('button', { name: 'Confirm delete' }).click();
  await expect(link).not.toHaveAttribute('data-pinz-marked', '');
  await expect(pin).toHaveCount(0);
});

test('tabs fit on one row; no reply-email field without an endpoint', async ({ page }) => {
  await go(page, '/about.html');
  await openPanel(page);
  const ys = await page.locator('[role=tab]').evaluateAll((l) => l.map((b) => Math.round(b.getBoundingClientRect().top)));
  expect(ys).toHaveLength(3);
  expect(new Set(ys).size).toBe(1);
  // order: This page (default), All notes, Feedback (last: sending is one more way out)
  expect(await page.locator('[role=tab]').allTextContents()).toEqual(['This page', 'All notes', 'Feedback']);
  await expect(page.locator('[role=tab][aria-selected=true]')).toHaveText('This page');
  await openPanel(page, 'Feedback');
  await expect(page.getByLabel('Message')).toBeVisible();
  await expect(page.getByLabel(/Your email/)).toHaveCount(0);
});

test('panel footer has the Pinz credit link; PinzConfig.credit=false hides it', async ({ page }) => {
  await go(page, '/about.html');
  await openPanel(page);
  const link = page.locator('.credit a');
  await expect(link).toHaveAttribute('href', 'https://github.com/pax/pinz/blob/main/docs/quick-guide.md');
  await expect(link).toHaveAttribute('rel', 'noopener');
  const off = await page.context().newPage();
  await off.addInitScript(() => { window.PinzConfig = { credit: false }; });
  await go(off, '/about.html');
  await openPanel(off);
  await expect(off.locator('.credit')).toHaveCount(0);
  const ro = await page.context().newPage();
  await ro.addInitScript(() => { window.PinzConfig = { lang: 'ro' }; });
  await go(ro, '/about.html');
  await ro.locator('pinz-root .launcher').click();
  await expect(ro.locator('.credit a')).toHaveAttribute('href', 'https://github.com/pax/pinz/blob/main/docs/quick-guide.md#ro');
});

test('marker pin follows the table shuffle', async ({ page }) => {
  await go(page, '/dataset.html?dataset=POP105A');
  const link = page.getByRole('link', { name: 'Open Cluj county' });
  await pickWithMouse(page, link);
  await saveNote(page, 'row link');
  await closePanel(page);
  const pin = page.locator('.mk button');
  await expect(pin).toHaveCount(1);
  const near = async () => { const a = await link.boundingBox(), b = await pin.boundingBox(); return !!a && !!b && Math.abs(b.x + b.width / 2 - (a.x + a.width)) < 14 && Math.abs(b.y + b.height / 2 - a.y) < 14; };
  for (let i = 0; i < 4; i++) {
    await page.locator('#shuffle').click();
    await expect.poll(near).toBe(true);
    await expect(link).toHaveAttribute('data-pinz-marked', '');
  }
});
