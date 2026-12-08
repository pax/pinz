import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exactCdn } from '../../src/config.js';

const gh = 'https://cdn.jsdelivr.net/gh/pax/pinz';
test('exactCdn pins a jsDelivr alias to the exact tag of the running pinz.js', () => {
  for (const a of ['1', 'v1', '1.2', 'v0.2', 'latest', 'v0.2.0']) assert.equal(exactCdn(`${gh}@${a}/dist/pinz.js`, '1.2.3'), `${gh}@v1.2.3/dist/pinz.js`);
});
test('exactCdn leaves branches, other hosts and self-hosted paths alone', () => {
  for (const u of [`${gh}@main/dist/pinz.js`, 'https://example.org/pinz/pinz.js', 'http://127.0.0.1:8787/pinz/pinz.js', 'https://cdn.jsdelivr.net/npm/pinz@1/dist/pinz.js']) assert.equal(exactCdn(u, '1.2.3'), u);
});
