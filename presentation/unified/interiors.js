/* 室内登记表：每个独立房间只在这里登记一次。新增下一间时，app.js 不需要再写场景分支。 */
(() => {
  'use strict';
  const entries = new Map();
  const api = {
    register(id, def) {
      if (!id || !def || typeof def.create !== 'function') throw new Error('Interior registration needs id and create');
      entries.set(id, Object.freeze({ id, ...def }));
      return entries.get(id);
    },
    get(id) { return entries.get(id) || null; },
    has(id) { return entries.has(id); },
    list() { return [...entries.values()].map(({ id, place, label }) => ({ id, place, label })); }
  };
  if (typeof window !== 'undefined') window.Interiors = Object.freeze(api);
  if (typeof globalThis !== 'undefined') globalThis.Interiors = api;
})();
