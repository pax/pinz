// Shared helpers for capture.mjs and record.mjs. Not part of the product.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DIST = path.resolve(ROOT, '..', 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.mp4': 'video/mp4', '.gif': 'image/gif' };

// Static server for site/ on a free port in 8790-8799.
export async function serve() {
  const server = http.createServer(async (req, res) => {
    try {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const file = path.join(ROOT, p);
      if (!file.startsWith(ROOT)) throw new Error('out');
      const data = await fs.readFile(file);
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    } catch { res.writeHead(404); res.end('not found'); }
  });
  for (let port = 8790; port <= 8799; port++) {
    const ok = await new Promise((r) => { server.once('error', () => r(false)); server.listen(port, '127.0.0.1', () => r(true)); });
    if (ok) return { server, base: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) };
  }
  throw new Error('no free port in 8790-8799');
}

// One version constant: the Pinz release that the demo, the guide and the media show.
export const VERSION = '1';
export const CDN_BASE = `https://cdn.jsdelivr.net/gh/pax/pinz@${VERSION}/dist/`;

// Serve the CDN URL of VERSION from the local dist/ (offline, same bytes as the tag once dist/ is that release).
export async function routeCdn(context) {
  // @1 pinz.js loads its lazy files from the exact tag (@vX.Y.Z), so route every version.
  await context.route(/^https:\/\/cdn\.jsdelivr\.net\/gh\/pax\/pinz@[^/]+\/dist\//, async (route) => {
    const rel = new URL(route.request().url()).pathname.split('/dist/')[1];
    try {
      const body = await fs.readFile(path.join(DIST, rel));
      route.fulfill({ status: 200, body, contentType: TYPES[path.extname(rel)] || 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
    } catch { route.fulfill({ status: 404, body: 'no' }); }
  });
}

export const ready = async (page) => {
  await page.waitForSelector('pinz-root', { state: 'attached' });
  await page.locator('.launcher').waitFor();
  await page.waitForTimeout(300);
};
export const go = async (page, url) => { await page.goto(url); await ready(page); };
export const modeOn = (page) => page.addInitScript(() => { try { sessionStorage.setItem('pinz.mode.pinz-demo', 'on'); } catch {} });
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
export async function saveNoteText(page, text) {
  await page.locator('.panel textarea').fill(text);
  await page.locator('.panel').getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('.panel li.note', { hasText: text }).waitFor();
}
export async function addPageNote(page, text) {
  await openPanel(page, 'This page');
  await page.getByRole('button', { name: 'Add page note' }).click();
  await saveNoteText(page, text);
}
export async function pickElement(page, locator, text) {
  await openPanel(page, 'This page');
  await page.getByRole('button', { name: 'Pick an element' }).click();
  await page.locator('.bar').waitFor();
  await page.waitForTimeout(100);
  await locator.click();
  await page.locator('textarea').waitFor();
  await saveNoteText(page, text);
}
export async function highlightWithNote(page, sel, str, note) {
  await selectText(page, sel, str);
  await tool(page, 'note').click();
  await page.keyboard.type(note);
  await page.getByRole('button', { name: /^Save/ }).first().click();
  await page.waitForTimeout(600);
}
