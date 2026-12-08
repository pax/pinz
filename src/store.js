// IndexedDB wrapper (spec section 6). One record per item; per-record writes.
let dbp;
const open = () =>
  (dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open('pinz', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      const hl = d.createObjectStore('highlights', { keyPath: ['documentId', 'id'] });
      hl.createIndex('documentId', 'documentId');
      hl.createIndex('site', 'site');
      const it = d.createObjectStore('items', { keyPath: 'id' });
      it.createIndex('site', 'site');
      it.createIndex('pageKey', 'pageKey');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => { dbp = null; rej(r.error); };
  }));

async function run(store, mode, fn) {
  const d = await open();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req && req.result);
    t.onerror = t.onabort = () => rej(t.error);
  });
}

// Item writes fire 'pinz:items' (badge and markers redraw).
const changed = (r) => (dispatchEvent(new Event('pinz:items')), r);

const idbStore = {
  putItem: (item) => run('items', 'readwrite', (s) => s.put(item)).then(changed),
  deleteItem: (id) => run('items', 'readwrite', (s) => s.delete(id)).then(changed),
  getItem: (id) => run('items', 'readonly', (s) => s.get(id)),
  listItems: (site) => run('items', 'readonly', (s) => s.index('site').getAll(site)),
  listItemsByPage: async (site, key) => (await run('items', 'readonly', (s) => s.index('pageKey').getAll(key))).filter((i) => i.site === site),
  // highlights: Penciled annotation + documentId + site (used by brief B3)
  putHighlight: (rec) => run('highlights', 'readwrite', (s) => s.put(rec)),
  deleteHighlight: (documentId, id) => run('highlights', 'readwrite', (s) => s.delete([documentId, id])),
  listHighlights: (documentId) => run('highlights', 'readonly', (s) => s.index('documentId').getAll(documentId)),
  listSiteHighlights: (site) => run('highlights', 'readonly', (s) => s.index('site').getAll(site)),
};

// The extension swaps the implementation (setStore); the embed keeps the IndexedDB one.
let impl = idbStore;
export const setStore = (s) => { impl = s; };
export const STORE_OPS = Object.keys(idbStore);
export const store = Object.fromEntries(STORE_OPS.map((op) => [op, (...a) => impl[op](...a)]));
export { idbStore };
