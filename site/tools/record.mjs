// Makes site/media/tour.mp4 and tour.gif. Run: node site/tools/record.mjs
// Chromium 1280x720 with recordVideo, normal colors, fake cursor, caption bar. Needs ffmpeg on PATH.
import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { ROOT, serve, routeCdn, go, tool } from './lib.mjs';

const OUT = path.join(ROOT, 'media');
const W = 1280, H = 720;
await fs.mkdir(OUT, { recursive: true });
const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'pinz-tour-'));

// Fake cursor, click ripple and caption bar. Survives page loads (init script).
const INIT = () => {
  const boot = () => {
    if (document.getElementById('tour-cursor')) return;
    const c = document.createElement('div');
    c.id = 'tour-cursor';
    c.style.cssText = 'position:fixed;left:0;top:0;width:28px;height:28px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px)';
    c.innerHTML = '<svg width="28" height="28" viewBox="0 0 24 24"><path d="M4 2l15 9-6.5 1.5L9 19z" fill="#111" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    const cap = document.createElement('div');
    cap.id = 'tour-cap';
    cap.style.cssText = 'position:fixed;left:24px;bottom:24px;z-index:2147483646;pointer-events:none;background:#111;color:#fff;font:600 22px/1 system-ui,sans-serif;padding:12px 18px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.4)';
    cap.textContent = sessionStorage.getItem('tour.cap') || '';
    cap.style.display = cap.textContent ? 'block' : 'none';
    document.documentElement.append(c, cap);
    const pos = JSON.parse(sessionStorage.getItem('tour.pos') || '[-100,-100]');
    c.style.transform = `translate(${pos[0]}px,${pos[1]}px)`;
    addEventListener('mousemove', (e) => {
      c.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
      try { sessionStorage.setItem('tour.pos', JSON.stringify([e.clientX, e.clientY])); } catch {}
    }, true);
    addEventListener('mousedown', (e) => {
      const r = document.createElement('div');
      r.style.cssText = `position:fixed;left:${e.clientX - 20}px;top:${e.clientY - 20}px;width:40px;height:40px;border-radius:50%;border:3px solid #e8590c;z-index:2147483645;pointer-events:none;opacity:.9;transition:transform .45s ease-out,opacity .45s ease-out`;
      document.documentElement.append(r);
      requestAnimationFrame(() => { r.style.transform = 'scale(1.8)'; r.style.opacity = '0'; });
      setTimeout(() => r.remove(), 600);
    }, true);
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot();
};

const s = await serve();
const browser = await chromium.launch();
let videoPath, offset, len;
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, recordVideo: { dir: tmp, size: { width: W, height: H } } });
  await routeCdn(ctx);
  const page = await ctx.newPage();
  const t0 = Date.now();
  await page.addInitScript(INIT);
  await page.addInitScript(() => { try { sessionStorage.removeItem('tour.cap'); sessionStorage.removeItem('tour.pos'); } catch {} });

  const caption = (text) => page.evaluate((t) => {
    try { sessionStorage.setItem('tour.cap', t); } catch {}
    const c = document.getElementById('tour-cap'); c.textContent = t; c.style.display = t ? 'block' : 'none';
  }, text);
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  let cur = [-100, -100];
  async function moveTo(x, y, ms = 480) {
    const [x0, y0] = cur[0] < 0 ? [x - 200, y + 120] : cur;
    const n = Math.max(8, Math.round(ms / 40));
    for (let i = 1; i <= n; i++) {
      const e = ease(i / n);
      await page.mouse.move(Math.round(x0 + (x - x0) * e), Math.round(y0 + (y - y0) * e)); // whole pixels: fractional coordinates break drag selection
      await page.waitForTimeout(6);
    }
    cur = [x, y];
  }
  const center = async (loc) => { const b = await loc.first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  async function click(loc) {
    await loc.first().scrollIntoViewIfNeeded();
    const [x, y] = await center(loc);
    await moveTo(x, y);
    await page.waitForTimeout(60);
    await page.mouse.down(); await page.waitForTimeout(70); await page.mouse.up();
    await page.waitForTimeout(150);
  }
  const rangeRect = (sel, str) => page.evaluate(([sel, str]) => {
    const w = document.createTreeWalker(document.querySelector(sel), NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      const i = n.data.indexOf(str);
      if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + str.length); const b = r.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }
    }
  }, [sel, str]);
  const pause = (ms = 1500) => page.waitForTimeout(ms);

  await go(page, s.base + '/demo/about.html');
  offset = Math.max(0, (Date.now() - t0) / 1000 - 0.3); // blank lead-in to trim
  await page.waitForTimeout(500);
  const t1 = Date.now();

  // 1 open the launcher (first click also turns on Highlight text)
  await caption('Open the launcher');
  await click(page.locator('.launcher'));
  await pause();
  await click(page.locator('.launcher')); // close the panel
  await page.waitForTimeout(300);

  // 2 select text with the mouse
  await caption('Select text');
  const r = await rangeRect('#main', 'private notes');
  await moveTo(r.x - 2, r.y + r.h / 2);
  await page.mouse.down();
  await moveTo(r.x + r.w + 1, r.y + r.h / 2, 600);
  await page.mouse.up();
  await page.locator('[data-penciled-action="color-yellow"]').waitFor();
  await pause(900);

  // 3 highlight it
  await caption('Highlight it');
  await click(tool(page, 'color-yellow'));
  await pause();

  // 4 add a note
  await caption('Add a note');
  await click(tool(page, 'note'));
  await page.keyboard.type('Check this number against the 2021 census.', { delay: 28 });
  await page.waitForTimeout(500);
  await click(page.getByRole('button', { name: /^Save/ }));
  await pause();

  // 5 This page: pick an element, add a note
  await caption('This page: note an element');
  await click(page.locator('.launcher'));
  await click(page.locator('[role=tab]', { hasText: 'This page' }));
  await page.waitForTimeout(500);
  await click(page.getByRole('button', { name: 'Pick an element' }));
  await page.locator('.bar').waitFor();
  await pause(600);
  await click(page.locator('#main').getByRole('link', { name: 'Back home' }));
  await page.locator('.panel textarea').waitFor();
  await click(page.locator('.panel textarea'));
  await page.keyboard.type('Link text is unclear.', { delay: 28 });
  await page.waitForTimeout(400);
  await click(page.locator('.panel').getByRole('button', { name: 'Save', exact: true }));
  await pause(500);

  // 6 outline and pin
  await caption('Dashed outline and pin');
  await moveTo(560, 330, 600);
  await pause(1800);

  // 7 All notes, search, jump back
  await caption('All notes');
  await click(page.locator('[role=tab]', { hasText: 'All notes' }));
  await page.waitForTimeout(600);
  await click(page.getByRole('button', { name: 'Whole site', exact: true }));
  await pause(800);
  await caption('Search');
  await click(page.getByRole('searchbox'));
  await page.keyboard.type('census', { delay: 70 });
  await pause(1500);
  await caption('Jump back to the item');
  const jump = page.locator('.panel li.note').first().locator('button', { hasText: /Open page|Go to it/ });
  await click(jump);
  await pause(1500);
  await caption('');
  await page.waitForTimeout(300);
  len = (Date.now() - t0) / 1000 - offset;
  console.log('tour length (s):', ((Date.now() - t1) / 1000).toFixed(1));

  await ctx.close();
  videoPath = await page.video().path();
} finally {
  await browser.close();
  await s.close();
}

const mp4 = path.join(OUT, 'tour.mp4');
const gif = path.join(OUT, 'tour.gif');
const ff = (args) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
ff(['-ss', offset.toFixed(2), '-t', len.toFixed(2), '-i', videoPath, '-an', '-c:v', 'libx264', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
ff(['-ss', offset.toFixed(2), '-t', len.toFixed(2), '-i', videoPath, '-vf', 'fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=bayer:bayer_scale=4', '-loop', '0', gif]);
await fs.rm(tmp, { recursive: true, force: true });
const dur = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp4]).toString().trim();
for (const f of [mp4, gif]) console.log(path.basename(f), ((await fs.stat(f)).size / 1024).toFixed(0), 'kB');
console.log('mp4 duration (s):', Number(dur).toFixed(1), 'trim offset (s):', offset.toFixed(1));
