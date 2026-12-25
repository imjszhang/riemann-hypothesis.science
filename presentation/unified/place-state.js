/* 唯一的全站状态：观众此刻在哪里，以及世界、教室、iPad 共同读取的那几样东西。
 * Pure logic, no DOM: every surface subscribes here instead of asking "is the classroom open?" on its own. */
(() => {
  'use strict';

  /* Five places plus the front view. `station` is the classroom's own name for the same chapter. */
  const PLACES = Object.freeze([
    { id: 'front', no: '', label: '正面', title: '正面主视角', station: null },
    { id: 'waves', no: '01', label: '声波', title: '百桥', station: 'overview' },
    { id: 'sea', no: '02', label: '真相', title: '临界海', station: 'surface-proof' },
    { id: 'lamps', no: '03', label: '实验', title: '灯列', station: 'labs' },
    { id: 'isles', no: '04', label: '素数', title: '岛城', station: 'planetarium' },
    { id: 'room', no: '05', label: '典籍', title: '教室', station: 'shelf' }
  ].map(Object.freeze));
  const byId = new Map(PLACES.map(p => [p.id, p])), byStation = new Map(PLACES.filter(p => p.station).map(p => [p.station, p]));
  const ERAS = Object.freeze(['1859', '1896', '1958', '2026']);
  const HOSTS = new Set(['critical', 'classroom', 'story', 'editorial']);
  const int = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };

  /* One normaliser per field, so no caller can store an impossible value. */
  const FIELDS = {
    place: [ 'front', v => (byId.has(v) ? v : undefined) ],
    host: [ null, v => (v === null || HOSTS.has(v) ? v : undefined) ],
    beneath: [ null, v => (v === null || v === 'critical' || v === 'classroom' ? v : undefined) ], // what stands behind a held iPad
    travelling: [ false, Boolean ],
    settled: [ false, Boolean ],       // the first arrival is over: navigation may show
    zero: [ 1, v => int(v, 1, 100, 1) ],
    waves: [ 100, v => int(v, 0, 100, 100) ],
    detuned: [ false, Boolean ],
    night: [ false, Boolean ],
    lucky: [ 2026, v => int(v, 2, 999999999999, 2026) ],
    isle: [ 19, v => int(v, 2, 59, 19) ],
    era: [ '2026', v => (ERAS.includes(String(v)) ? String(v) : undefined) ],
    digits: [ 60, v => (Number(v) === 30 ? 30 : 60) ],
    spread: [ false, Boolean ],
    sound: [ false, Boolean ],
    note: [ false, Boolean ],
    story: [ -1, v => int(v, -1, 7, -1) ] // which of the eight scenes is playing; −1 = the viewer walks alone
  };

  function createPlaceState(initial = {}) {
    const state = Object.fromEntries(Object.entries(FIELDS).map(([k, [d]]) => [k, d])), listeners = new Set();
    let queue = null;
    const api = {
      get: key => state[key],
      snapshot: () => ({ ...state }),
      /* Applies every valid field at once, then notifies; nested sets are folded into the next round. */
      set(patch) {
        const changed = {};
        for (const [k, raw] of Object.entries(patch || {})) {
          if (!FIELDS[k]) throw new Error(`Unknown place state field: ${k}`);
          const v = FIELDS[k][1](raw);
          if (v !== undefined && v !== state[k]) { changed[k] = state[k]; state[k] = v; }
        }
        if (!Object.keys(changed).length) return false;
        if (queue) { queue.push(changed); return true; }
        queue = [changed];
        try { while (queue.length) { const c = queue.shift(); for (const fn of [...listeners]) fn(state, c); } } finally { queue = null; }
        return true;
      },
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      // where the viewer is: the only predicates the page is allowed to branch on
      inRoom: () => state.host === 'classroom',
      inWorld: () => state.host === 'critical',
      onIpad: () => state.host === 'story',
      onPaper: () => state.host === 'editorial',
      onSite: () => state.host === 'classroom' || state.host === 'critical',
      place: () => byId.get(state.place)
    };
    api.set(initial);
    return api;
  }

  /* `?place=` round trip. Anything else in the address belongs to the older deep links. */
  const placeFromSearch = search => { const v = new URLSearchParams(search).get('place'); return byId.has(v) ? v : null; };
  function searchForPlace(id, extra = {}) {
    if (!byId.has(id)) return '';
    const q = new URLSearchParams(); if (id !== 'front') q.set('place', id);
    if (id === 'isles' && extra.isle && extra.isle !== 19) q.set('isle', String(extra.isle));
    if (id === 'lamps' && extra.zero && extra.zero !== 1) q.set('zero', String(extra.zero));
    const s = q.toString(); return s ? `?${s}` : '';
  }
  /* `?story=0` … `?story=7` opens one scene directly. */
  const storyFromSearch = search => { const v = new URLSearchParams(search).get('story'); return /^[0-7]$/.test(v || '') ? Number(v) : null; };
  const searchForStory = n => (Number.isInteger(n) && n >= 0 && n <= 7 ? `?story=${n}` : '');
  /* Neighbours for ← → style travel; the front view is the hub between 05 and 01. */
  const step = (id, d) => PLACES[(PLACES.findIndex(p => p.id === id) + d + PLACES.length) % PLACES.length].id;

  const api = Object.freeze({ PLACES, ERAS, byId: id => byId.get(id) || null, byStation: s => byStation.get(s) || null, createPlaceState, placeFromSearch, searchForPlace, storyFromSearch, searchForStory, step });
  if (typeof window !== 'undefined') window.PlaceState = api;
  if (typeof globalThis !== 'undefined') globalThis.PlaceState = api;
})();
