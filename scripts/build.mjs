// Usage: node scripts/build.mjs [outDir]   (default: build; the release script passes dist)
import { build } from 'esbuild';
import { copyFileSync, mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';

const out = process.argv[2] || 'build';
const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/licenses`, { recursive: true });

const common = {
  bundle: true, minify: true, target: 'es2020', legalComments: 'linked', logLevel: 'info',
  define: { __PINZ_VERSION__: JSON.stringify(version) },
  banner: { js: `/*! Pinz v${version} | Apache-2.0 | https://github.com/pax/pinz */` },
};
await build({ ...common, entryPoints: ['src/main.js'], outfile: `${out}/pinz.js`, format: 'iife' });
// Four lazy ESM entries; shared code goes to chunk-*.js (served from the same folder).
await build({ ...common, entryPoints: { 'pinz-annotate': 'src/annotate/index.js', 'pinz-list': 'src/annotate/list-entry.js', 'pinz-markers': 'src/markers.js', 'pinz-members': 'src/members/index.js' }, outdir: out, splitting: true, format: 'esm', chunkNames: 'chunk-[hash]' });

copyFileSync('node_modules/penciled/dist/styles.css', `${out}/penciled.css`);
// Pinz's own LICENSE and NOTICE travel with every copy of the folder (Apache-2.0 section 4).
const lic = { pinz: 'LICENSE', penciled: 'node_modules/penciled/LICENSE' };
for (const p of ['dom', 'core', 'utils']) lic['floating-ui-' + p] = `node_modules/@floating-ui/${p}/LICENSE`;
for (const [name, file] of Object.entries(lic)) if (existsSync(file)) copyFileSync(file, `${out}/licenses/${name}.LICENSE`);
copyFileSync('NOTICE', `${out}/licenses/pinz.NOTICE`);
