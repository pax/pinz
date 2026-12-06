// Penciled storage adapter on the Pinz store: one IndexedDB record per annotation (spec section 6).
// Penciled calls create/update/delete. `save` (a full list) diffs against the stored records.
export function makeStorage(store, site) {
  const record = (d, a) => ({ ...a, documentId: d, site });
  return {
    load: async (d) => (await store.listHighlights(d)).map(({ documentId, site: _s, ...a }) => a),
    create: (d, a) => store.putHighlight(record(d, a)),
    update: (d, a) => store.putHighlight(record(d, a)),
    delete: (d, id) => store.deleteHighlight(d, id),
    async save(d, list) {
      const ids = new Set(list.map((a) => a.id));
      const old = await store.listHighlights(d);
      await Promise.all([...old.filter((r) => !ids.has(r.id)).map((r) => store.deleteHighlight(d, r.id)), ...list.map((a) => store.putHighlight(record(d, a)))]);
    },
  };
}
