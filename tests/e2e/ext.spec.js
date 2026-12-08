// B7: the unpacked extension (test build) stores notes in the extension, not in the page origin. Chromium only.
import { test, expect, chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { openPanel, addPageNote } from './helpers.js';

const PAGE = 'http://127.0.0.1:8741/ext-bare.html';
const HTML = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Bare</title></head><body><main><h1>Bare page</h1><p>Plain text without the embed script.</p></main></body></html>';

test('extension: page note survives a reload; the page origin has no pinz database', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'extension test: Chromium only');
  const root = resolve(import.meta.dirname, '../..');
  execFileSync('node', ['scripts/build-ext.mjs', '--test'], { cwd: root, stdio: 'ignore' });
  const ext = join(root, 'build-ext/extension-test');
  const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'pinz-ext-')), {
    channel: 'chromium', headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  try {
    await ctx.route(PAGE, (r) => r.fulfill({ contentType: 'text/html', body: HTML }));
    const page = await ctx.newPage();
    await page.goto(PAGE);
    await page.locator('.launcher').waitFor();
    await openPanel(page);
    await expect(page.locator('[role=tab]', { hasText: 'Feedback' })).toHaveCount(0); // no send channel
    await addPageNote(page, 'ext-note');
    await page.reload();
    await page.locator('.launcher').waitFor();
    await openPanel(page, 'This page');
    await expect(page.locator('.panel li.note', { hasText: 'ext-note' })).toBeVisible();
    const dbs = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
    expect(dbs).not.toContain('pinz');
  } finally { await ctx.close(); }
});
