// Message store (extension): every call goes to the service worker, which runs the IndexedDB store.
// Message shape: { op, args } -> { ok: true, result } | { ok: false, error }. Neutral on purpose: a shared hub can use it too.
import { STORE_OPS } from './store.js';

const WRITES = new Set(['putItem', 'deleteItem']);

export function messageStore(send) {
  const call = async (op, args) => {
    const r = await send({ op, args });
    if (!r || !r.ok) throw new Error((r && r.error) || 'Pinz: store error');
    return r.result;
  };
  return Object.fromEntries(STORE_OPS.map((op) => [op, async (...args) => {
    const result = await call(op, args);
    if (WRITES.has(op)) dispatchEvent(new Event('pinz:items')); // like the IndexedDB store
    return result;
  }]));
}

// Service worker side: run one message on a store.
export async function handleStoreMessage(store, msg) {
  try {
    if (!msg || !STORE_OPS.includes(msg.op)) throw new Error('unknown op');
    return { ok: true, result: await store[msg.op](...(msg.args || [])) };
  } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
}
