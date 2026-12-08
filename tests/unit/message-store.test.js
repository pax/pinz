import { test } from 'node:test';
import assert from 'node:assert/strict';
import { messageStore, handleStoreMessage } from '../../src/store-message.js';
import { STORE_OPS } from '../../src/store.js';

// Node has no global event target: borrow one for dispatchEvent.
const et = new EventTarget();
globalThis.dispatchEvent = (e) => et.dispatchEvent(e);

// Fake chrome.runtime: the "service worker" runs handleStoreMessage on a Map-backed store.
function setup() {
  const m = new Map();
  const sw = {
    putItem: async (i) => { m.set(i.id, i); },
    deleteItem: async (id) => { m.delete(id); },
    getItem: async (id) => m.get(id),
    listItems: async (site) => [...m.values()].filter((i) => i.site === site),
    boom: async () => { throw new Error('nope'); },
  };
  for (const op of STORE_OPS) sw[op] ||= async () => [];
  const sent = [];
  const send = async (msg) => { sent.push(JSON.parse(JSON.stringify(msg))); return handleStoreMessage(sw, msg); };
  return { store: messageStore(send), sent, sw };
}

test('message store: round trip and the pinz:items event after a write', async () => {
  const { store, sent } = setup();
  let events = 0;
  et.addEventListener('pinz:items', () => events++);
  await store.putItem({ id: 'a', site: 's', note: 'x' });
  assert.deepEqual(sent[0], { op: 'putItem', args: [{ id: 'a', site: 's', note: 'x' }] });
  assert.equal(events, 1);
  assert.equal((await store.getItem('a')).note, 'x');
  assert.equal((await store.listItems('s')).length, 1);
  assert.equal(events, 1); // reads fire nothing
  await store.deleteItem('a');
  assert.equal(events, 2);
  assert.equal(await store.getItem('a'), undefined);
});

test('message store: errors come back as rejections; unknown ops are refused', async () => {
  const { sw } = setup();
  assert.deepEqual(await handleStoreMessage(sw, { op: 'boom', args: [] }), { ok: false, error: 'unknown op' });
  assert.deepEqual(await handleStoreMessage({ getItem: async () => { throw new Error('bad'); } }, { op: 'getItem', args: ['x'] }), { ok: false, error: 'bad' });
  const failing = messageStore(async () => ({ ok: false, error: 'bad' }));
  await assert.rejects(() => failing.getItem('x'), /bad/);
});
