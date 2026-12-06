import { build } from 'esbuild';
import { copyFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/licenses', { recursive: true });

const common = { bundle: true, minify: true, target: 'es2020', legalComments: 'linked', logLevel: 'info' };
await build({ ...common, entryPoints: ['src/main.js'], outfile: 'dist/pinz.js', format: 'iife' });
// Two lazy ESM entries; shared code goes to dist/chunk-*.js (served from the same folder).
await build({ ...common, entryPoints: { 'pinz-annotate': 'src/annotate/index.js', 'pinz-list': 'src/annotate/list-entry.js', 'pinz-markers': 'src/markers.js' }, outdir: 'dist', splitting: true, format: 'esm', chunkNames: 'chunk-[hash]' });

copyFileSync('node_modules/penciled/dist/styles.css', 'dist/penciled.css');
const lic = { penciled: 'node_modules/penciled/LICENSE' };
for (const p of ['dom', 'core', 'utils']) lic['floating-ui-' + p] = `node_modules/@floating-ui/${p}/LICENSE`;
for (const [name, file] of Object.entries(lic)) if (existsSync(file)) copyFileSync(file, `dist/licenses/${name}.LICENSE`);
