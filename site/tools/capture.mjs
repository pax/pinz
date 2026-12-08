// Makes site/img/*.png. Run: node site/tools/capture.mjs
// Chromium, 1280x800 @2x, v0.1.0 from local dist/, "wireframe" host page, numbered callouts.
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, serve, routeCdn, go, modeOn, openPanel, closePanel, selectText, tool, addPageNote, pickElement, highlightWithNote } from './lib.mjs';

const OUT = path.join(ROOT, 'img');
const DEBUG = !!process.env.DEBUG;
const log = (...a) => DEBUG && console.log(...a);
const ACCENT = '#e8590c';

// Host content goes quiet. Pinz (shadow root) and the Penciled toolbar and highlights keep their colors.
const WIRE = `
nav, nav *, #main, #main *, .back, .back * { color:#9aa0a6 !important; background-color:transparent !important; border-color:#d2d5d8 !important; box-shadow:none !important; }
#main h1, #main h2 { color:#6b7075 !important; }
nav a, #main a, .back a { text-decoration-color:#c9cdd1 !important; }
#main button { border:1px solid #d2d5d8 !important; }`;
const wire = (page) => page.addStyleTag({ content: WIRE });

// items: { n, label, x, y, rtl, to? } in viewport px. `to` draws a leader line to a target point. The circle sits at (x,y); the label goes right, or left when rtl.
async function callouts(page, items) {
  await page.evaluate(({ items, ACCENT }) => {
    document.getElementById('pz-callouts')?.remove();
    const o = document.createElement('div');
    o.id = 'pz-callouts';
    o.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;font:600 13px/1.2 system-ui,sans-serif';
    for (const it of items) {
      const c = document.createElement('div');
      c.style.cssText = `position:absolute;left:${it.x}px;top:${it.y}px;display:flex;align-items:center;gap:6px;flex-direction:${it.rtl ? 'row-reverse' : 'row'};transform:translate(${it.rtl ? '-100%' : '0'},-50%)`;
      if (it.to) { // optional leader line from the circle to the target point
        const cx = it.rtl ? it.x - 12 : it.x + 12, l = document.createElement('div');
        const dx = it.to.x - cx, dy = it.to.y - it.y, len = Math.hypot(dx, dy);
        l.style.cssText = `position:absolute;left:${cx}px;top:${it.y}px;width:${len}px;height:2px;background:${ACCENT};transform-origin:0 50%;transform:rotate(${Math.atan2(dy, dx)}rad)`;
        o.append(l);
      }
      c.innerHTML = `<span style="width:24px;height:24px;border-radius:50%;background:${ACCENT};color:#fff;display:grid;place-items:center;font-size:13px;flex:none;box-shadow:0 1px 3px rgba(0,0,0,.3)">${it.n}</span><span style="background:#fff;color:#2b2f33;border:1px solid ${ACCENT};border-radius:4px;padding:3px 7px;white-space:nowrap">${it.label}</span>`;
      o.append(c);
    }
    document.body.append(o);
  }, { items, ACCENT });
}
const box = async (loc) => { const b = await loc.first().boundingBox(); if (!b) throw new Error('no box'); return b; };

async function shot(page, name, clip) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, clip });
  try { execFileSync('pngquant', ['--force', '--quality=60-90', '--skip-if-larger', '--output', file, file]); } catch (e) { if (e.status !== 99 && e.status !== 98 && e.code !== 'ENOENT') throw e; }
  const st = await fs.stat(file);
  console.log(`${name} ${(st.size / 1024).toFixed(0)} kB`);
}

async function seed(page, base) {
  const u = (p) => base + '/demo/' + p;
  // about: a highlight with a note + a page note (2 open notes: the badge shows 2)
  await go(page, u('about.html'));
  await highlightWithNote(page, '#main', 'private notes', 'Check this number against the 2021 census.');
  await addPageNote(page, 'Add a source for this claim.');
  // dataset POP105A: highlight, element note, page note
  await go(page, u('dataset.html?dataset=POP105A'));
  await selectText(page, '#main', 'Alba county');
  await tool(page, 'color-green').click();
  await page.waitForTimeout(500);
  await pickElement(page, page.getByRole('link', { name: 'Open Cluj county' }), 'The census year differs on this row.');
  await addPageNote(page, 'The census base of this table is unclear.');
  // dataset SOM101B: page note
  await go(page, u('dataset.html?dataset=SOM101B'));
  await addPageNote(page, 'Confirm the census base for unemployment.');
  await page.waitForTimeout(500);
}

await fs.mkdir(OUT, { recursive: true });
const s = await serve();
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await routeCdn(ctx);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await modeOn(page);
  await seed(page, s.base);
  const u = (p) => s.base + '/demo/' + p;

  // 01 launcher + badge (about: 2 open notes). Panel closed.
  await go(page, u('about.html'));
  await page.mouse.move(5, 5);
  await page.waitForTimeout(600);
  await wire(page);
  const lb = await box(page.locator('.launcher'));
  await callouts(page, [{ n: 1, label: 'Launcher with a badge: 2 open notes', x: lb.x - 14, y: lb.y + lb.height / 2, rtl: true }]);
  await shot(page, '01-launcher.png', { x: 0, y: 0, width: 1280, height: 800 });

  // 02 select text: the Penciled toolbar with colors
  await go(page, u('index.html'));
  await wire(page);
  await selectText(page, '#main', 'tests the Pinz widget');
  const tb = await box(tool(page, 'color-yellow'));
  const nb = await box(tool(page, 'note'));
  const sf = await box(page.getByText('Send feedback about this text'));
  const tbr = sf.x + sf.width + 24;
  await callouts(page, [
    { n: 1, label: 'Pick a color to highlight', x: tbr, y: tb.y + tb.height / 2 - 18 },
    { n: 2, label: 'Add a note to the highlight', x: tbr, y: tb.y + tb.height / 2 + 18 },
  ]);
  await shot(page, '02-highlight.png', { x: 0, y: 0, width: 1100, height: 280 });

  // 03 highlight with its note open (about)
  await go(page, u('about.html'));
  await wire(page);
  const c = await page.evaluate(() => { const w = document.createTreeWalker(document.querySelector('#main'), NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) { const i = n.data.indexOf('private notes'); if (i >= 0) { const r = document.createRange(); r.setStart(n, i + 2); r.setEnd(n, i + 6); const b = r.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; } } });
  await page.mouse.click(c.x, c.y);
  await page.waitForTimeout(600);
  const nbx = await box(page.locator('[data-penciled-note]'));
  await callouts(page, [
    { n: 1, label: 'The highlight', x: c.x - 12, y: c.y + 74, to: { x: c.x, y: c.y + 12 } },
    { n: 2, label: 'Its note', x: nbx.x + nbx.width + 10, y: nbx.y + nbx.height / 2 },
  ]);
  await shot(page, '03-highlight-note.png', { x: 0, y: 0, width: 1100, height: 330 });

  // 04 This page: a page note and an element note, with outline and pin
  await go(page, u('dataset.html?dataset=POP105A'));
  await wire(page);
  await openPanel(page, 'This page');
  await page.waitForTimeout(600);
  const clb = await box(page.getByRole('link', { name: 'Open Cluj county' }));
  const pinb = await page.locator('[aria-label^="Open note"][aria-label*="Cluj"]').first().boundingBox().catch(() => null);
  const pb = await box(page.locator('.panel'));
  log('panel', pb, 'pin', pinb, 'link', clb);
  const items = [
    { n: 1, label: 'Noted element: dashed outline', x: clb.x - 10, y: clb.y + clb.height / 2, rtl: true },
    { n: 2, label: 'Page note and element note', x: pb.x - 12, y: pb.y + 150, rtl: true },
  ];
  if (pinb) items.push({ n: 3, label: 'Pin: opens the note', x: pinb.x + pinb.width + 8, y: pinb.y - 42, to: { x: pinb.x + pinb.width / 2, y: pinb.y + 2 } });
  await callouts(page, items);
  await shot(page, '04-this-page.png', { x: 0, y: 0, width: 1280, height: 800 });

  // 05 All notes, whole site, search
  await closePanel(page);
  await go(page, u('index.html'));
  await wire(page);
  await openPanel(page, 'All notes');
  await page.getByRole('button', { name: 'Whole site', exact: true }).click();
  await page.getByRole('searchbox').fill('census');
  await page.waitForTimeout(500);
  const p5 = await box(page.locator('.panel'));
  const sb = await box(page.getByRole('searchbox'));
  const sc = await box(page.getByRole('button', { name: 'Whole site', exact: true }));
  const opb = await box(page.locator('.panel li.note').first().getByRole('button', { name: 'Open page' }));
  await callouts(page, [
    { n: 1, label: 'Page or whole site', x: p5.x - 12, y: sc.y + sc.height / 2, rtl: true },
    { n: 2, label: 'Search', x: p5.x - 12, y: sb.y + sb.height / 2, rtl: true },
    { n: 3, label: 'Jump back to the note', x: p5.x - 12, y: opb.y + opb.height / 2, rtl: true },
  ]);
  await shot(page, '05-all-notes.png', { x: 360, y: Math.max(0, p5.y - 10), width: 920, height: Math.min(800, p5.height + 20) });

  // 06 export actions
  await page.getByRole('searchbox').fill('');
  await page.waitForTimeout(300);
  await page.getByText('Export and import', { exact: true }).click();
  await page.waitForTimeout(400);
  await page.getByRole('button', { name: /^Import old dev notes/ }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const bx = async (re, exact) => box(page.getByRole('button', exact ? { name: re, exact: true } : { name: re }));
  const [bc, be, bj, bm] = [await bx(/Download CSV/), await bx('Email', true), await bx(/^JSON backup/), await bx(/^Copy Markdown/)];
  const p6 = await box(page.locator('.panel'));
  await callouts(page, [
    { n: 1, label: 'Download CSV', x: p6.x - 12, y: bc.y + bc.height / 2 - 18, rtl: true },
    { n: 2, label: 'Email: opens your email app', x: p6.x - 12, y: be.y + be.height / 2 + 18, rtl: true },
    { n: 3, label: 'JSON backup, Markdown', x: p6.x - 12, y: (bj.y + bm.y) / 2 + bj.height / 2, rtl: true },
  ]);
  await shot(page, '06-exports.png', { x: 360, y: Math.max(0, p6.y - 10), width: 920, height: Math.min(800, p6.height + 20) });

  // 07 Feedback
  await closePanel(page);
  await go(page, u('index.html'));
  await wire(page);
  await openPanel(page, 'Feedback');
  await page.getByLabel('Message').fill('The tables are clear. The column names could be shorter.');
  await page.waitForTimeout(400);
  const p7 = await box(page.locator('.panel'));
  await callouts(page, [{ n: 1, label: 'Opens your email app. Pinz sends nothing.', x: p7.x - 12, y: (await box(page.getByRole('button', { name: 'Open email' }))).y + 18, rtl: true }]);
  await shot(page, '07-feedback.png', { x: 360, y: Math.max(0, p7.y - 10), width: 920, height: Math.min(800, p7.height + 20) });
} finally {
  await browser.close();
  await s.close();
}
