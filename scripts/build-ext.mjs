// Usage: node scripts/build-ext.mjs [--test]   Writes the unpacked extension to build-ext/extension (build-ext/extension-test with --test).
// --test adds a static content script for 127.0.0.1 and localhost: the e2e test cannot click the toolbar button or accept the permission prompt.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const test = process.argv.includes('--test');
const out = test ? 'build-ext/extension-test' : 'build-ext/extension';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));

execFileSync('node', ['scripts/build.mjs', out], { stdio: 'inherit' }); // lazy files, chunks, penciled.css
rmSync(`${out}/pinz.js`); // the embed bundle is not part of the extension
rmSync(`${out}/pinz-members.js`); // the extension has no members hub
const common = { bundle: true, minify: true, target: 'es2020', logLevel: 'info', format: 'iife', define: { __PINZ_VERSION__: JSON.stringify(version) } };
await build({ ...common, entryPoints: { content: 'extension/content.js', background: 'extension/background.js' }, outdir: out });

const manifest = JSON.parse(readFileSync('extension/manifest.json', 'utf8'));
manifest.version = version;
if (test) manifest.content_scripts = [{ matches: ['http://127.0.0.1/*', 'http://localhost/*'], js: ['content.js'], run_at: 'document_idle' }];
writeFileSync(`${out}/manifest.json`, JSON.stringify(manifest, null, 2));
cpSync('extension/icons', `${out}/icons`, { recursive: true });
