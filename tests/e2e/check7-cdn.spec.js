// CDN delivery: the page is on port 8741, pinz.js and all its lazy files come from port 8742 (like jsDelivr).
import { test, expect } from '@playwright/test';
import { go, openPanel } from './helpers.js';

const CDN = 'http://127.0.0.1:8742';
const PAGE = 'http://127.0.0.1:8741';

test('lazy files, chunks and penciled.css load from the origin of pinz.js; no failures', async ({ page }) => {
  const reqs = [], bad = [], errs = [];
  page.on('request', (q) => { if (/\/pinz\//.test(q.url())) reqs.push(q.url()); });
  page.on('requestfailed', (q) => bad.push('failed ' + q.url()));
  page.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(String(e)));

  await go(page, '/cdn.html');
  await openPanel(page, 'All notes'); // loads pinz-list.js
  await expect(page.locator('.panel')).toBeVisible();
  await page.getByRole('switch', { name: 'Highlight text' }).check(); // loads pinz-annotate.js, chunks, penciled.css
  await page.waitForFunction(() => window.Pinz.annotate?.an());

  const names = reqs.map((u) => new URL(u).pathname.split('/').pop());
  for (const f of ['pinz.js', 'pinz-list.js', 'pinz-annotate.js', 'penciled.css']) expect(names, f).toContain(f);
  expect(names.some((n) => n.startsWith('chunk-'))).toBe(true);
  expect(reqs.filter((u) => !u.startsWith(CDN + '/'))).toEqual([]);
  expect(reqs.filter((u) => u.startsWith(PAGE))).toEqual([]);
  expect(bad).toEqual([]);
  expect(errs).toEqual([]);
});
