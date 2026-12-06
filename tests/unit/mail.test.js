import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mailBlock, mailSubject, mailtoUrl, buildMail, MAIL_LIMIT } from '../../src/mail.js';

const L = { kindPage: 'Page note', kindElement: 'Element note', kindText: 'Highlight', done: 'Done', statusOpen: 'Open', sumQuote: 'Quote', sumElement: 'Element',
  mailSubject: '[{site}] Feedback ({n})', mailFull: 'The full list is in {file}. Please attach it.' };
const t = (k, v) => (L[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => v?.[n] ?? '');
const entry = (n, note = 'note ' + n) => ({ item: { kind: 'text', status: 'open', title: 'Page ' + n, cleanUrl: 'https://x.org/p' + n, quote: 'quote\n' + n }, note });
const decode = (url) => { const m = url.match(/^mailto:([^?]*)\?subject=([^&]*)&body=(.*)$/); return { to: m[1], subject: decodeURIComponent(m[2]), body: decodeURIComponent(m[3]) }; };

test('subject uses the site label and the count', () => {
  assert.equal(mailSubject('example.org', 3, t), '[example.org] Feedback (3)');
});

test('block lists title, URL, kind and status, quote, element and note', () => {
  const b = mailBlock({ item: { kind: 'element', status: 'done', title: 'T', cleanUrl: 'https://x.org/a', target: { label: 'Save', tag: 'button' } }, note: 'n' }, t);
  assert.equal(b, 'T\nhttps://x.org/a\nElement note · Done\nElement: Save\nn');
  assert.equal(mailBlock(entry(1), t), 'Page 1\nhttps://x.org/p1\nHighlight · Open\nQuote: “quote 1”\nnote 1');
});

test('a block without kind leaves out the kind line and empty fields', () => {
  assert.equal(mailBlock({ item: {}, note: 'hello' }, t), 'hello');
});

test('the URL encodes subject and body; no recipient gives mailto:?', () => {
  const u = mailtoUrl('', 'a&b', 'x y\n&z');
  assert.ok(u.startsWith('mailto:?subject=a%26b&body=x%20y%0A%26z'));
  assert.deepEqual(decode(mailtoUrl('me@x.org', 'S', 'B')), { to: 'me@x.org', subject: 'S', body: 'B' });
});

test('a short list is not cut', () => {
  const m = buildMail({ to: 'me@x.org', subject: 's', entries: [entry(1), entry(2)], t, file: 'f.csv' });
  assert.equal(m.cut, false);
  assert.equal(m.count, 2);
  assert.ok(m.url.length <= MAIL_LIMIT);
  assert.equal(decode(m.url).body, mailBlock(entry(1), t) + '\n\n' + mailBlock(entry(2), t));
});

test('a long list is cut at whole items under 1,800 characters, with the file line', () => {
  const entries = Array.from({ length: 40 }, (_, i) => entry(i + 1, 'a longer note text '.repeat(3)));
  const m = buildMail({ to: 'me@x.org', subject: 'S', entries, t, file: 'pinz-demo.csv' });
  assert.equal(m.cut, true);
  assert.ok(m.url.length <= MAIL_LIMIT, String(m.url.length));
  assert.ok(m.count > 0 && m.count < 40);
  const body = decode(m.url).body;
  assert.ok(body.endsWith('The full list is in pinz-demo.csv. Please attach it.'));
  assert.equal(body.split('\n\n').length, m.count + 1); // whole items only
});

test('the limit is exact: the full URL at the limit is kept, one over is cut', () => {
  const es = [entry(1)];
  const len = buildMail({ to: '', subject: 's', entries: es, t, file: 'f' }).url.length;
  assert.equal(buildMail({ to: '', subject: 's', entries: es, t, file: 'f', limit: len }).cut, false);
  assert.equal(buildMail({ to: '', subject: 's', entries: es, t, file: 'f', limit: len - 1 }).cut, true);
});
