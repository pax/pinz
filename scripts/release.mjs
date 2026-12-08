// Usage: npm run release -- <x.y.z> [--skip-e2e]
// Checks, tests, sets the version, builds dist/, commits and tags locally. It never pushes.
// --skip-e2e is a dry-run aid for the script itself. Do not use it for a real release.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const skipE2e = args.includes('--skip-e2e');
const version = args.find((a) => !a.startsWith('--'));
const run = (cmd, a, opts = {}) => execFileSync(cmd, a, { stdio: 'inherit', ...opts });
const out = (cmd, a) => execFileSync(cmd, a, { encoding: 'utf8' }).trim();
const stop = (msg) => { console.error('release: ' + msg); process.exit(1); };

if (!/^\d+\.\d+\.\d+$/.test(version || '')) stop('give a version like 0.1.0: npm run release -- <x.y.z>');
const tag = 'v' + version;
const major = version.split('.')[0];
if (out('git', ['status', '--porcelain'])) stop('the working tree is not clean. Commit or stash first.');
if (out('git', ['tag', '--list', tag])) stop(`tag ${tag} exists already.`);
if (!existsSync('CHANGELOG.md') || !new RegExp(`^## ${version.replaceAll('.', '\\.')}( |$)`, 'm').test(readFileSync('CHANGELOG.md', 'utf8'))) stop(`CHANGELOG.md has no "## ${version}" section.`);

run('npm', ['test']);
if (skipE2e) console.warn('release: --skip-e2e set. The e2e tests did not run.');
else run('npm', ['run', 'test:e2e']);

const setVersion = (file, fn) => { const j = JSON.parse(readFileSync(file, 'utf8')); fn(j); writeFileSync(file, JSON.stringify(j, null, 2) + '\n'); };
setVersion('package.json', (j) => { j.version = version; });
if (existsSync('package-lock.json')) setVersion('package-lock.json', (j) => { j.version = version; if (j.packages?.['']) j.packages[''].version = version; });

run('node', ['scripts/build.mjs', 'dist']);
run('git', ['add', '-A', 'package.json', 'package-lock.json', 'dist']);
run('git', ['commit', '-m', `release: ${tag}`]);
run('git', ['tag', '-a', tag, '-m', `Pinz ${tag}`]);

console.log(`
Done. Commit and tag ${tag} exist locally. Nothing is pushed.
Next steps:
  git push origin main
  git push origin ${tag}
Then check the CDN (one request makes jsDelivr fetch the tag):
  https://cdn.jsdelivr.net/gh/pax/pinz@${tag}/dist/pinz.js
Then purge the major alias, so that sites on @${major} get ${tag} now and not in 12 hours:
  curl -sS https://purge.jsdelivr.net/gh/pax/pinz@${major}/dist/pinz.js
A new major version (${major} -> ${Number(major) + 1}) is a breaking change: each site must change its URL.
`);
