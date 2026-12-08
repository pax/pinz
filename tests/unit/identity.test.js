import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanUrl, pageKey, rootId, documentId } from '../../src/identity.js';
import { readConfig } from '../../src/config.js';

const cfg = { queryKeys: ['dataset'] };

test('dataset query identifies a page, devnotes does not', () => {
  const a = 'https://x.org/t/page?dataset=POP105A';
  assert.equal(pageKey(a, cfg), '/t/page?dataset=POP105A');
  assert.equal(pageKey(a + '&devnotes=1', cfg), '/t/page?dataset=POP105A');
  assert.equal(pageKey('https://x.org/t/page?devnotes=1', cfg), '/t/page');
  assert.notEqual(pageKey('https://x.org/t/page?dataset=A', cfg), pageKey('https://x.org/t/page?dataset=B', cfg));
});

test('without queryKeys all parameters are dropped', () => {
  assert.equal(pageKey('https://x.org/p?dataset=A', {}), '/p');
  assert.equal(cleanUrl('https://x.org/p?dataset=A#x', {}), 'https://x.org/p');
});

test('allowed parameters are sorted and encoded', () => {
  const c = { queryKeys: ['b', 'a'] };
  assert.equal(pageKey('https://x.org/p?b=2&a=x y&z=1', c), '/p?a=x+y&b=2');
  assert.equal(cleanUrl('https://x.org/p?b=2&a=1', c), 'https://x.org/p?a=1&b=2');
});

test('credentials and fragments are removed', () => {
  assert.equal(cleanUrl('https://user:secret@x.org:8080/p?dataset=A#frag', cfg), 'https://x.org:8080/p?dataset=A');
  assert.ok(!cleanUrl('https://user:secret@x.org/p', cfg).includes('secret'));
});

test('hash route only with routeKey', () => {
  const href = 'https://x.org/app/#/items/7?tab=1';
  assert.equal(cleanUrl(href, cfg), 'https://x.org/app/');
  assert.equal(pageKey(href, cfg), '/app/');
  const rc = { ...cfg, routeKey: (l) => l.hash.replace(/^#/, '').split('?')[0] };
  assert.equal(cleanUrl(href, rc), 'https://x.org/app/#/items/7');
  assert.equal(pageKey(href, rc), '/app/#/items/7');
});

test('host pageKey function wins', () => {
  assert.equal(pageKey('https://x.org/a?b=1', { pageKey: (l) => 'k:' + l.pathname }), 'k:/a');
});

test('rootId and documentId', () => {
  assert.equal(rootId({ id: 'main' }, 'main'), 'main');
  assert.equal(rootId({ id: '' }, '.content'), '.content');
  assert.equal(documentId('ins', '/p?dataset=A', 'main'), 'pinz:ins:/p?dataset=A:main');
});

test('config: attributes win over PinzConfig', () => {
  const c = readConfig({ dataset: { site: 'a', queryKeys: 'dataset, x', annotate: 'false' } }, { PinzConfig: { site: 'b', email: 'e@x.org', routeKey: () => 'r' } });
  assert.equal(c.site, 'a');
  assert.deepEqual(c.queryKeys, ['dataset', 'x']);
  assert.equal(c.annotate, false);
  assert.equal(c.email, 'e@x.org');
  assert.equal(typeof c.routeKey, 'function');
  assert.equal(readConfig(null, {}).annotate, true);
  assert.equal(readConfig(null, {}).credit, true);
  assert.equal(readConfig({ dataset: { credit: 'false' } }, {}).credit, false);
  assert.equal(readConfig(null, { PinzConfig: { credit: false } }).credit, false);
});

test("queryKeys ['*'] keeps all parameters except tracking ones", () => {
  const c = { queryKeys: ['*'] };
  assert.equal(pageKey('https://x.org/p?b=2&a=1&utm_source=n&fbclid=z&gclid=g&mc_eid=m&ref=r&UTM_x=1', c), '/p?a=1&b=2');
  assert.equal(pageKey('https://x.org/p?utm_medium=a', c), '/p');
  assert.equal(cleanUrl('https://x.org/p?q=1&gclid=g', c), 'https://x.org/p?q=1');
  assert.equal(pageKey('https://x.org/p?a=1', { queryKeys: [] }), '/p'); // the embed default does not change
});
