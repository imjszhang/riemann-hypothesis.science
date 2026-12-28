/* 唯一的全站状态：观众此刻在哪里，以及世界、教室、iPad 共同读取的那几样东西。
 * This is the only place where a station's name, order, question and story acts are written down.
 * Pure logic, no DOM: every surface subscribes here instead of asking "is the classroom open?" on its own. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;

  /* One red line: five lamps in the order of the story. Internal ids never change, so old links keep working. */
  const PLACES = Object.freeze([
    { id: 'front', no: '', get label() { return uiText('world.front'); }, get question() { return uiText('world.frontHint'); }, station: null, story: null },
    { id: 'isles', no: '01', get label() { return uiText('world.isles'); }, get question() { return uiText('world.islesHint'); }, station: 'planetarium', story: Object.freeze([1, 2]) },
    { id: 'waves', no: '02', get label() { return uiText('world.waves'); }, get question() { return uiText('world.wavesHint'); }, station: 'overview', story: Object.freeze([3]) },
    { id: 'lamps', no: '03', get label() { return uiText('world.lamps'); }, get question() { return uiText('world.lampsHint'); }, station: 'labs', story: Object.freeze([4]) },
    { id: 'sea', no: '04', get label() { return uiText('world.sea'); }, get question() { return uiText('world.seaHint'); }, station: 'surface-proof', story: Object.freeze([5]) },
    { id: 'room', no: '05', get label() { return uiText('world.room'); }, get question() { return uiText('world.roomHint'); }, station: 'shelf', story: Object.freeze([6, 7]) }
  ].map(Object.freeze));
  /* The room's five places: each manages one kind of work; 'home' is the entrance landing. */
  const ZONES = Object.freeze([
    { id: 'wall', get label() { return uiText('world.wall'); }, get question() { return uiText('world.wallHint'); }, station: null },
    { id: 'shelf', get label() { return uiText('world.shelf'); }, get question() { return uiText('world.shelfHint'); }, station: 'shelf' },
    { id: 'screen', get label() { return uiText('world.screen'); }, get question() { return uiText('world.screenHint'); }, station: 'media' },
    { id: 'bench', get label() { return uiText('world.bench'); }, get question() { return uiText('world.benchHint'); }, station: 'labs' },
    { id: 'desk', get label() { return uiText('world.desk'); }, get question() { return uiText('world.deskHint'); }, station: null }
  ].map(Object.freeze));
  const ZONE_ALIASES = Object.freeze({ board: 'wall', 黑板: 'wall', 实验台: 'bench', 放映幕: 'screen', 书桌: 'desk' });
  const byId = new Map(PLACES.map(p => [p.id, p])), byStation = new Map(PLACES.filter(p => p.station).map(p => [p.station, p]));
  const STATIONS = Object.freeze(PLACES.filter(p => p.station));
  const zoneById = new Map([{ id: 'home', get label() { return uiText('world.home'); }, get question() { return uiText('world.homeHint'); }, station: null }, ...ZONES].map(z => [z.id, z]));
  const ERAS = Object.freeze(['1859', '1896', '1958', '2026']);
  /* No standalone interiors remain after folding the observatory into 03 灯; kept empty for legacy links and store compatibility. */
  const INTERIORS = Object.freeze([]);
  const interiorById = new Map(INTERIORS.map(i => [i.id, i]));
  const HOSTS = new Set(['critical', 'classroom', 'story', 'editorial']);
  const int = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };

  /* Half-screen split is decided in this one place. A small hysteresis band keeps dragging across 1039 from flickering. */
  const SPLIT_MAX = 1039, SPLIT_HYSTERESIS = 8;
  const isSplit = width => Number(width) <= SPLIT_MAX;
  const splitFor = (width, wasSplit = false) => { const w = Number(width) || 0; return wasSplit ? w <= SPLIT_MAX + SPLIT_HYSTERESIS : w <= SPLIT_MAX; };

  /* Three heights for the stage-front desk. CSS only presents the choice; the choice itself lives here. */
  const PANEL_MODES = Object.freeze(['collapsed', 'operate', 'read']);
  const PANEL_COLLAPSED = 64;
  const PANEL_STORAGE_KEY = 'cl-split-panel';
  const readPanelPref = storage => { try { const v = storage?.getItem?.(PANEL_STORAGE_KEY); return v === 'collapsed' || v === 'operate' ? v : 'operate'; } catch { return 'operate'; } };
  const writePanelPref = (storage, value) => { try { if ((value === 'collapsed' || value === 'operate') && storage?.setItem) storage.setItem(PANEL_STORAGE_KEY, value); return true; } catch { return false; } };
  const resolvePanel = ({ panel = 'auto', place = 'front', height = 900, pref = 'operate' } = {}) => {
    if (panel === 'read' || panel === 'collapsed' || panel === 'operate') return panel;
    if (Number(height) < 620) return 'collapsed';
    if (place === 'front') return 'collapsed';
    return pref === 'collapsed' ? 'collapsed' : 'operate';
  };
  const panelHeight = ({ mode = 'operate', height = 900, content = 220 } = {}) => {
    const h = Math.max(200, Number(height) || 900);
    if (mode === 'collapsed') return PANEL_COLLAPSED;
    if (mode === 'read') return Math.round(Math.min(h * 0.62, h - 160));
    const cap = Math.min(250, Math.floor(h * 0.32));
    return Math.round(Math.min(cap, Math.max(200, Number(content) || 220)));
  };

  /* One normaliser per field, so no caller can store an impossible value. */
  const FIELDS = {
    place: [ 'front', v => (byId.has(v) ? v : undefined) ],
    host: [ null, v => (v === null || HOSTS.has(v) ? v : undefined) ],
    inside: [ null, v => (v === null || interiorById.has(v) ? v : undefined) ],
    beneath: [ null, v => (v === null || v === 'critical' || v === 'classroom' ? v : undefined) ], // what stands behind a held iPad
    travelling: [ false, Boolean ],
    settled: [ false, Boolean ],       // the first arrival is over: navigation may show
    zero: [ 1, v => int(v, 1, 100, 1) ],
    waves: [ 100, v => int(v, 0, 100, 100) ],
    detuned: [ false, Boolean ],
    detune: [ 0, v => int(v, 0, 100, 0) ], // how far the hypothetical lamp is pulled off the line, 0…100
    night: [ false, Boolean ],
    lucky: [ 2026, v => int(v, 2, 999999999999, 2026) ],
    isle: [ 19, v => int(v, 2, 59, 19) ],
    era: [ '2026', v => (ERAS.includes(String(v)) ? String(v) : undefined) ],
    digits: [ 60, v => (Number(v) === 30 ? 30 : 60) ],
    spread: [ false, Boolean ],
    sound: [ true, Boolean ],
    note: [ false, Boolean ],
    panel: [ 'auto', v => (v === 'auto' || PANEL_MODES.includes(v) ? v : undefined) ],
    panelReturn: [ 'operate', v => (v === 'collapsed' || v === 'operate' ? v : undefined) ],
    zone: [ 'home', v => (zoneById.has(v) ? v : undefined) ],
    board: [ 'board:1859', v => (typeof v === 'string' && /^(board:(1859|1896|1932|machine|2026|you)|story:(limits|legacy|precision|continue))$/.test(v) ? v : undefined) ],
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
        /* `detuned` is the yes/no form of `detune`: writing either keeps the other in step. */
        if ('detune' in patch && !('detuned' in patch)) { const b = state.detune > 0; if (b !== state.detuned) { changed.detuned = state.detuned; state.detuned = b; } }
        if ('detuned' in patch && !('detune' in patch)) { const n = state.detuned ? 100 : 0; if (n !== state.detune) { changed.detune = state.detune; state.detune = n; } }
        if (!Object.keys(changed).length) return false;
        if (queue) { queue.push(changed); return true; }
        queue = [changed];
        try { while (queue.length) { const c = queue.shift(); for (const fn of [...listeners]) fn(state, c); } } finally { queue = null; }
        return true;
      },
      subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
      // where the viewer is: the only predicates the page is allowed to branch on
      inRoom: () => state.host === 'classroom',
      inWorld: () => state.host === 'critical' && state.inside === null,
      inInterior: () => state.inside !== null,
      inObservatory: () => state.inside === 'observatory',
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
  const zoneFromSearch = search => { const raw = new URLSearchParams(search).get('zone'); const v = ZONE_ALIASES[raw] || raw; return zoneById.has(v) && v !== 'home' ? v : null; };
  const insideFromSearch = search => { const v = new URLSearchParams(search).get('inside'); return interiorById.has(v) ? v : null; };
  function searchForPlace(id, extra = {}) {
    if (!byId.has(id)) return '';
    const q = new URLSearchParams(); if (id !== 'front') q.set('place', id);
    if (id === 'isles' && extra.isle && extra.isle !== 19) q.set('isle', String(extra.isle));
    if (id === 'lamps' && extra.zero && extra.zero !== 1) q.set('zero', String(extra.zero));
    if (id === 'room' && zoneById.has(extra.zone) && extra.zone !== 'home') q.set('zone', extra.zone);
    if (interiorById.has(extra.inside) && interiorById.get(extra.inside).place === id) q.set('inside', extra.inside);
    const s = q.toString(); return s ? `?${s}` : '';
  }
  /* `?story=0` … `?story=7` opens one scene directly. */
  const storyFromSearch = search => { const v = new URLSearchParams(search).get('story'); return /^[0-7]$/.test(v || '') ? Number(v) : null; };
  const searchForStory = n => (Number.isInteger(n) && n >= 0 && n <= 7 ? `?story=${n}` : '');
  /* Which station a story scene belongs to (prologue joins the first step). */
  const placeForStory = n => { const i = Math.round(Number(n)); if (!Number.isFinite(i) || i < 0) return 'front'; const hit = PLACES.find(p => p.story && p.story.includes(Math.min(7, i))); return hit ? hit.id : 'isles'; };
  /* The first scene of a station, for "听这一段". */
  const storyOfPlace = id => { const p = byId.get(id); return p && p.story ? p.story[0] : 0; };
  /* Neighbours for ← → style travel and "下一站": the front view is the hub between 05 and 01. */
  const step = (id, d) => PLACES[(PLACES.findIndex(p => p.id === id) + d + PLACES.length) % PLACES.length].id;
  const nextPlace = id => { const i = STATIONS.findIndex(p => p.id === id); return i < 0 ? null : STATIONS[(i + 1) % STATIONS.length].id; };

  const api = Object.freeze({ PLACES, STATIONS, ZONES, ZONE_ALIASES, ERAS, INTERIORS, SPLIT_MAX, PANEL_MODES, PANEL_COLLAPSED, PANEL_STORAGE_KEY, isSplit, splitFor, resolvePanel, panelHeight, readPanelPref, writePanelPref, byId: id => byId.get(id) || null, byStation: s => byStation.get(s) || null, zone: id => zoneById.get(id) || null, interior: id => interiorById.get(id) || null, createPlaceState, placeFromSearch, zoneFromSearch, insideFromSearch, searchForPlace, storyFromSearch, searchForStory, placeForStory, storyOfPlace, step, nextPlace });
  if (typeof window !== 'undefined') window.PlaceState = api;
  if (typeof globalThis !== 'undefined') globalThis.PlaceState = api;
})();
