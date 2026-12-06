import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toCsv } from '../../src/annotate/csv.js';
import { legacyItems, mergeBackup, makeBackup, parseBackup, entriesToCsv, toMarkdown, contextText, matches } from '../../src/annotate/data.js';

const cfg = { site: 'demo', queryKeys: ['dataset'] };
const LEG = ['id', 'created', 'url', 'title', 'comment', 'selection', 'viewport', 'status', 'selector'];
const legacyCsv = (rows) => toCsv(LEG, rows);

test('legacy import maps rows to page items', () => {
  const csv = legacyCsv([['a1', '2026-01-02T03:04:05.000Z', 'https://x.org/t?dataset=POP105A&devnotes=1', 'T', 'a "note"\nline2', 'quoted', '800×600', 'done', '#x']]);
  const r = legacyItems(csv, [], cfg, '2026-12-06T00:00:00.000Z');
  assert.equal(r.items.length, 1);
  const i = r.items[0];
  assert.deepEqual([i.id, i.kind, i.status, i.note, i.quote, i.pageKey, i.cleanUrl, i.createdAt, i.site],
    ['a1', 'page', 'done', 'a "note"\nline2', 'quoted', '/t?dataset=POP105A', 'https://x.org/t?dataset=POP105A', '2026-01-02T03:04:05.000Z', 'demo']);
  assert.deepEqual(i.legacy, { viewport: '800×600', selector: '#x' });
});

test('legacy import: duplicates and bad rows are not added; a second run adds nothing', () => {
  const csv = legacyCsv([
    ['a1', '', 'https://x.org/p', 'T', 'one', '', '', 'open', ''],
    ['a1', '', 'https://x.org/p', 'T', 'same id in the file', '', '', 'open', ''],
    ['a2', '', 'javascript:alert(1)', 'T', 'bad url', '', '', 'open', ''],
    ['a3', '', 'https://x.org/p', 'T', '', '', '', 'open', ''],
    ['', '', 'https://x.org/p', 'T', 'no id', '', '', 'open', ''],
    ['a4', 'not a date', 'http://x.org/q', 'T', 'two', '', '', 'weird', ''],
  ]);
  const r = legacyItems(csv, ['kept'], cfg, 'NOW');
  assert.deepEqual(r.items.map((i) => i.id), ['a1', 'a4']);
  assert.equal(r.dup, 1);
  assert.equal(r.bad, 3);
  assert.equal(r.items[1].status, 'open');
  assert.equal(r.items[1].createdAt, 'NOW');
  assert.equal(legacyItems(csv, ['a1', 'a4'], cfg).items.length, 0);
  assert.equal(legacyItems(csv, ['a1'], cfg).items[0].id, 'a4');
});

test('legacy import: a file without the header is refused', () => {
  assert.equal(legacyItems('foo,bar\n1,2\n', [], cfg).header, false);
});

const item = (id, updatedAt, extra) => ({ id, kind: 'page', site: 'demo', cleanUrl: 'https://x.org/p', pageKey: '/p', note: id, status: 'open', createdAt: '2026-01-01T00:00:00Z', updatedAt, ...extra });
const hl = (documentId, id, updatedAt) => ({ documentId, site: 'demo', id, quote: 'q', prefix: '', suffix: '', start: 0, end: 1, color: 'yellow', createdAt: '2026-01-01T00:00:00Z', updatedAt });
const D = 'pinz:demo:/p:main';

test('backup merge: new id added, newer wins, tie and older keep the existing record', () => {
  const have = [item('a', '2026-02-01T00:00:00Z', { note: 'mine' }), item('b', '2026-02-01T00:00:00Z', { note: 'mine' }), item('c', '2026-02-01T00:00:00Z', { note: 'mine' })];
  const data = { items: [item('a', '2026-03-01T00:00:00Z', { note: 'newer' }), item('b', '2026-02-01T00:00:00Z', { note: 'tie' }), item('c', '2026-01-01T00:00:00Z', { note: 'older' }), item('d', '2026-01-01T00:00:00Z')], highlights: [] };
  const m = mergeBackup(data, 'demo', have, []);
  assert.deepEqual(m.putItems.map((i) => [i.id, i.note]), [['a', 'newer'], ['d', 'd']]);
  assert.equal(m.kept, 2);
});

test('backup merge: highlights by document and id; wrong site documents and bad records are skipped', () => {
  const data = {
    items: [item('x', '2026-01-01T00:00:00Z', { kind: 'text' }), item('y', '2026-01-01T00:00:00Z', { cleanUrl: 'javascript:1' }), item('t', '2026-01-01T00:00:00Z', { kind: 'text', documentId: D, annotationId: 'h1' })],
    highlights: [{ documentId: D, annotations: [hl(D, 'h1', '2026-03-01T00:00:00Z'), hl(D, 'h2', '2026-01-01T00:00:00Z'), { id: 5 }] }, { documentId: 'pinz:other:/p:main', annotations: [hl(D, 'h9', '')] }],
  };
  const m = mergeBackup(data, 'demo', [], [hl(D, 'h2', '2026-02-01T00:00:00Z')]);
  assert.deepEqual(m.putItems.map((i) => i.id), ['t']);
  assert.deepEqual(m.putHls.map((r) => [r.documentId, r.id]), [[D, 'h1']]);
  assert.equal(m.kept, 1);
  assert.equal(m.skipped, 4);
});

test('backup: format, version and site checks; round trip keeps the native annotation', () => {
  const rec = { ...hl(D, 'h1', '2026-03-01T00:00:00Z'), prefix: 'pre', suffix: 'suf', start: 4, end: 9, note: 'n' };
  const text = JSON.stringify(makeBackup('demo', [item('a', '2026-01-01T00:00:00Z')], [rec], 'NOW'));
  const p = parseBackup(text, 'demo');
  assert.equal(p.data.format, 'pinz-backup');
  assert.deepEqual(p.data.highlights, [{ documentId: D, annotations: [(({ documentId, site, ...a }) => a)(rec)] }]);
  const m = mergeBackup(p.data, 'demo', [], []);
  assert.deepEqual(m.putHls, [rec]);
  assert.equal(parseBackup(text, 'other').error, 'site');
  assert.equal(parseBackup('{"format":"x"}', 'demo').error, 'format');
  assert.equal(parseBackup('not json', 'demo').error, 'format');
});

const E = (o, extra) => ({ item: item('i1', '2026-01-01T00:00:00Z', { title: 'Page', ...o }), note: 'hello', state: '', ...extra });

test('CSV export: header, neutralized cells, multiline', () => {
  const csv = entriesToCsv([E({ quote: '=SUM(1)', kind: 'element', target: { label: 'Open', selector: '#a > b', tag: 'a' } }, { note: 'a\nb', state: 'resolved' })]);
  const lines = csv.replace(/^﻿/, '').split('\r\n');
  assert.equal(lines[0], 'id,kind,status,created,updated,page_url,page_title,quote,note,element_label,selector,target_state');
  assert.equal(lines[1], `i1,element,open,2026-01-01T00:00:00Z,2026-01-01T00:00:00Z,https://x.org/p,Page,'=SUM(1),"a\nb",Open,#a > b,resolved`);
});

test('Markdown, context text and search', () => {
  assert.equal(toMarkdown([E({ status: 'done', quote: 'qq' }, { state: 'orphan' })]), '- [x] hello “qq” (https://x.org/p) [text not found]');
  const t = (k) => k;
  assert.equal(contextText(E({ quote: 'q  q', target: { label: 'L', selector: 's', tag: 'a' } }), t), 'hello\nsumQuote: “q q”\nsumElement: L (s)\nsumPage: Page\nhttps://x.org/p');
  assert.ok(matches(E({ quote: 'Alpha Beta' }), 'beta alpha'));
  assert.ok(matches(E({ title: 'Țară' }), 'țară'));
  assert.ok(!matches(E(), 'zzz'));
  assert.ok(matches(E(), ''));
});
