/* 室内登记表：每个独立房间只在这里登记一次。新增下一间时，app.js 不需要再写场景分支。
 * Each entry supplies the room id, its station (place) and the world door that opens it. */
(() => {
  'use strict';
  const entries = new Map();
  const api = {
    register(id, def) {
      if (!id || !def || typeof def.create !== 'function') throw new Error('Interior registration needs id and create');
      const entry = Object.freeze({ place: def.place || null, door: def.door || id, label: def.label || '', ...def, id });
      entries.set(id, entry);
      return entry;
    },
    get(id) { return entries.get(id) || null; },
    has(id) { return entries.has(id); },
    list() { return [...entries.values()].map(({ id, place, label, door }) => ({ id, place, label, door })); },
    resolve(id) {
      const e = entries.get(id);
      return e ? { id: e.id, place: e.place, door: e.door, label: e.label, pinLabel: e.pinLabel || '', focusLinks: e.focusLinks || {}, deeper: e.deeper || [], deeperNotes: e.deeperNotes || [] } : null;
    }
  };
  if (typeof window !== 'undefined') window.Interiors = Object.freeze(api);
  if (typeof globalThis !== 'undefined') globalThis.Interiors = api;
})();
