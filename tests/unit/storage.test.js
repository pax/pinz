import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeStorage } from '../../src/annotate/storage.js';

const fake = () => {
  const m = new Map();
  const k = (d, id) => d + '\0' + id;
  return {
    m,
    putHighlight: async (r) => { m.set(k(r.documentId, r.id), r); },
    deleteHighlight: async (d, id) => { m.delete(k(d, id)); },
    listHighlights: async (d) => [...m.values()].filter((r) => r.documentId === d),
  };
};
const A = (id, note) => ({ version: 1, id, quote: 'q' + id, prefix: '', suffix: '', start: 0, end: 1, color: 'yellow', note, createdAt: 'c', updatedAt: 'u' });

test('storage: create, update, delete, load strip and add documentId and site', async () => {
  const st = fake(), s = makeStorage(st, 'demo');
  await s.create('d1', A('a'));
  await s.update('d1', A('a', 'n'));
  await s.create('d2', A('b'));
  assert.deepEqual(await s.load('d1'), [A('a', 'n')]);
  assert.equal(st.m.get('d1\0a').site, 'demo');
  await s.delete('d1', 'a');
  assert.deepEqual(await s.load('d1'), []);
  assert.equal((await s.load('d2')).length, 1);
});

test('storage: save diffs against the stored records of one document only', async () => {
  const st = fake(), s = makeStorage(st, 'demo');
  await s.create('d1', A('a')); await s.create('d1', A('b')); await s.create('d2', A('z'));
  await s.save('d1', [A('b', 'changed'), A('c')]);
  assert.deepEqual((await s.load('d1')).map((a) => a.id).sort(), ['b', 'c']);
  assert.equal((await s.load('d1')).find((a) => a.id === 'b').note, 'changed');
  assert.deepEqual((await s.load('d2')).map((a) => a.id), ['z']);
});
