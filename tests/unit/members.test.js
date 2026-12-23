import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isUnsent, toRecord, feedbackRecord, sameAsItem, batches, safeLink, MAX_BYTES } from '../../src/members/data.js';
import { readConfig } from '../../src/config.js';
import { mergeBackup } from '../../src/annotate/data.js';

const HUB = 'https://pinz.example.ro';
const item = { id: 'item-0001', site: 'demo', pageKey: '/a', cleanUrl: 'https://s.example.ro/a', title: 'T', version: '1', kind: 'page', note: 'hello', status: 'open', createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z', sent: [] };

test('unsent: no hub entry has the current updatedAt', () => {
  assert.equal(isUnsent(item, HUB), true);
  assert.equal(isUnsent({ ...item, sent: undefined }, HUB), true);
  const sent = { ...item, sent: [{ submissionId: 'x', at: '' }, { hub: HUB, at: 'now', rev: item.updatedAt }] };
  assert.equal(isUnsent(sent, HUB), false);
  assert.equal(isUnsent({ ...sent, updatedAt: '2026-12-02T00:00:00.000Z' }, HUB), true);
  assert.equal(isUnsent(sent, 'https://other.example.ro'), true);
  assert.equal(isUnsent({ ...item, sent: [{ hub: HUB, at: 'now' }] }, HUB), true);
  assert.equal(isUnsent({ ...item, withdrawn: HUB, updatedAt: '2026-12-09T00:00:00.000Z' }, HUB), false);
});

test('a record of a text item takes the comment and the record from the highlight', () => {
  const hl = { id: 'a1', quote: 'q', note: 'my comment', color: 'yellow', documentId: 'pinz:demo:/a:main', site: 'demo' };
  const r = toRecord({ ...item, kind: 'text', note: '', quote: 'x'.repeat(2500), documentId: hl.documentId, annotationId: 'a1' }, hl);
  assert.equal(r.note, 'my comment');
  assert.deepEqual(r.highlight, { id: 'a1', quote: 'q', note: 'my comment', color: 'yellow' });
  assert.equal(r.quote.length, 2000);
  assert.equal(r.updated_at, item.updatedAt);
  assert.equal(r.page_key, '/a');
});

test('a record keeps only the target keys of build() and does not cut the note', () => {
  const r = toRecord({ ...item, kind: 'element', note: 'n'.repeat(6000), target: { tag: 'p', label: 'L', extra: 'no' } });
  assert.deepEqual(r.target, { tag: 'p', label: 'L' });
  assert.equal(r.note.length, 6000);
});

test('a feedback message without a page URL names no page', () => {
  const ids = { id: 'fb-000001', pageKey: '/secret', documentId: 'pinz:demo:/secret:main', origin: 'https://s.example.ro', now: item.updatedAt };
  const general = feedbackRecord({ scope: 'site', message: 'm' }, ids);
  const removed = feedbackRecord({ scope: 'page', message: 'm', context: { quote: 'q', element: { selector: '#secret', label: 'l', tag: 'a' } } }, ids);
  for (const r of [general, removed]) {
    assert.deepEqual([r.kind, r.clean_url, r.page_key, r.document_id, r.title, r.target], ['site', 'https://s.example.ro/', '', '', '', null]);
    assert.ok(!JSON.stringify(r).includes('secret'));
  }
  assert.equal(removed.quote, 'q');
  const page = feedbackRecord({ scope: 'page', message: 'm', page_url: 'https://s.example.ro/secret', page_title: 'S' }, ids);
  assert.deepEqual([page.kind, page.clean_url, page.page_key, page.title], ['page', 'https://s.example.ro/secret', '/secret', 'S']);
});

test('a form that holds a local note as it is sends that note', () => {
  const p = { message: 'hello', page_url: item.cleanUrl };
  assert.equal(sameAsItem(item, p), true);
  assert.equal(sameAsItem(item, { ...p, message: 'hello there' }), false);
  assert.equal(sameAsItem(item, { message: 'hello' }), false); // the visitor removed the page
  assert.equal(sameAsItem({ ...item, target: { tag: 'p' } }, p), false); // the visitor removed the element
  assert.equal(sameAsItem(null, p), false);
});

test('batches: at most 50 notes and 256 KB of UTF-8 for each request', () => {
  const rec = (i, note = 'a') => ({ id: 'n' + i, note });
  assert.deepEqual(batches(Array.from({ length: 101 }, (_, i) => rec(i)), 'demo').batches.map((b) => b.length), [50, 50, 1]);
  const big = batches(Array.from({ length: 60 }, (_, i) => rec(i, 'ă'.repeat(5000))), 'demo'); // 10 KB each
  assert.ok(big.batches.length > 2);
  for (const b of big.batches) assert.ok(Buffer.byteLength(JSON.stringify({ project: 'demo', notes: b })) <= MAX_BYTES);
  assert.equal(big.batches.flat().length, 60);
  const huge = batches([rec(1, 'a'.repeat(MAX_BYTES)), rec(2)], 'demo');
  assert.deepEqual([huge.tooBig.map((r) => r.id), huge.batches.flat().map((r) => r.id)], [['n1'], ['n2']]);
});

test('only an http(s) link on the origin of the site becomes an href', () => {
  const o = 'https://s.example.ro';
  assert.equal(safeLink(o + '/a?x=1', o), o + '/a?x=1');
  for (const bad of ['javascript:alert(1)', 'https://evil.example/', o + '.evil.example/', 'data:text/html,x', '/relative', '', null, undefined, {}]) {
    assert.equal(safeLink(bad, o), '', String(bad));
  }
});

test('data-members: https, or http on this machine; the extension ignores it', (t) => {
  const warn = t.mock.method(console, 'warn', () => {});
  const read = (members, pc = {}) => readConfig({ dataset: { members } }, { PinzConfig: pc }).members;
  assert.equal(read('https://pinz.example.ro/'), 'https://pinz.example.ro');
  assert.equal(read('http://127.0.0.1:8743'), 'http://127.0.0.1:8743');
  assert.equal(read('http://localhost:8743'), 'http://localhost:8743');
  assert.equal(warn.mock.callCount(), 0);
  for (const bad of ['http://pinz.example.ro', 'http://127.0.0.1.evil.example', 'ftp://x', 'pinz.example.ro']) assert.equal(read(bad), '', bad);
  assert.equal(warn.mock.callCount(), 4);
  assert.equal(read('https://pinz.example.ro', { ext: true }), '');
  assert.equal(readConfig(null, { PinzConfig: { members: 'https://h.example.ro' } }).members, 'https://h.example.ro');
});

test('a backup restore keeps the sent state and the withdrawn mark', () => {
  const sent = { ...item, withdrawn: HUB, sent: [{ hub: HUB, at: 'x', rev: item.updatedAt }] };
  const m = mergeBackup({ items: [sent], highlights: [] }, 'demo', [], []);
  assert.deepEqual([m.putItems[0].sent, m.putItems[0].withdrawn], [sent.sent, HUB]);
});
