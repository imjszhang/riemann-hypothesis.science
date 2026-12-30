/* Shared by the browser, CLI and MCP. A study location describes a public
 * instrument setting. It can neither trigger a request nor carry free text,
 * draft contents, a path, a paper watchlist or an experiment command. */
(function () {
  'use strict';
  const stations = Object.freeze([
    Object.freeze([]),
    Object.freeze(['watch', 'radar', 'inbox', 'history']),
    Object.freeze(['waves', 'zeros', 'experiments', 'replicate']),
    Object.freeze(['compare', 'brief', 'journal', 'library'])
  ]);
  const targets = Object.freeze(['1', '2', '3', '4', ...stations.flat(), 'papers', 'claims', 'terrain']);
  const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
  const choice = (...values) => ({ type: 'string', enum: values });
  const archive = { type: 'string', pattern: '^archive:[a-z0-9-]{1,80}$' };
  const paper = { type: 'string', pattern: '^[0-9]{2}(?:0[1-9]|1[0-2])[.][0-9]{4,5}(?:v[1-9][0-9]{0,5})?$' };
  const stamp = { type: 'string', pattern: '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:[.][0-9]{1,3})?Z$' };
  const properties = {
    paper, against: paper, at: stamp, since: stamp, until: stamp, oldest: stamp,
    k: integer(0, 100), ref: integer(0, 100), sample: integer(1, 1200), pair: integer(1, 99),
    anchor: integer(1, 28), column: integer(0, 64), row: integer(0, 64), zoom: choice('wide', 'near', 'detail'),
    script: choice('zero_calculator', 'zeta_value', 'zero_spacing', 'explore_prime_waves', 'explore_critical_strip_map'),
    view: choice('pending', 'handled', 'papers', 'archive', 'scope', 'checks', 'sources', 'digest', 'topics', 'claims', 'connect', 'write', 'terrain', 'guest'),
    claim: { type: 'string', pattern: '^claim:[a-z0-9-]{1,80}$' },
    citation: { type: 'string', pattern: '^src:[a-z0-9-]{1,80}$' },
    left: archive, right: archive, volume: { type: 'string', pattern: '^[a-z]{2,12}:[a-z0-9-]{1,90}$' },
    source: { type: 'string', pattern: '^[a-z][a-z0-9-]{1,48}$' }
  };
  const allowed = {
    journal: ['view'], brief: ['view'], watch: ['view', 'claim', 'citation'], claims: ['claim', 'citation'],
    waves: ['k', 'ref', 'sample'], zeros: ['pair'],
    experiments: ['script', 'view', 'anchor', 'column', 'row', 'zoom'], terrain: ['anchor', 'column', 'row', 'zoom'],
    compare: ['left', 'right', 'view'], library: ['volume'], history: ['source', 'view', 'at', 'since', 'until', 'oldest'],
    inbox: ['view', 'paper', 'against'], papers: ['paper', 'against']
  };
  const views = {
    compare: ['scope', 'checks', 'sources'], inbox: ['pending', 'handled', 'papers', 'archive'],
    journal: ['guest'], watch: ['topics', 'claims'], history: ['digest'], brief: ['connect', 'write'], experiments: ['terrain']
  };
  function valid(field, value) {
    const rule = properties[field];
    if (rule.type === 'integer') return Number.isInteger(value) && rule.minimum <= value && value <= rule.maximum;
    if (typeof value !== 'string') return false;
    if (rule.enum) return rule.enum.includes(value);
    if (!new RegExp(rule.pattern).test(value)) return false;
    if (rule !== stamp) return true;
    const date = new Date(value);
    return Number.isFinite(+date) && date.toISOString().slice(0, 19) === value.slice(0, 19);
  }
  function parse(target, focus = {}) {
    if (Number.isInteger(target)) target = String(target);
    if (!targets.includes(target) || !focus || typeof focus !== 'object' || Array.isArray(focus)) return null;
    const keys = Object.keys(focus);
    if (keys.some(key => !allowed[target]?.includes(key) || !valid(key, focus[key]))) return null;
    if (focus.left && focus.left === focus.right) return null;
    if (focus.view && (!views[target]?.includes(focus.view) || focus.source)) return null;
    if (target === 'history') {
      const { at, source, view, since, until, oldest } = focus;
      if (at && !source) return null;
      if ((since || until || oldest) && view !== 'digest') return null;
      if (since && until && Date.parse(since) >= Date.parse(until)) return null;
      if (oldest && (!until || Date.parse(oldest) > Date.parse(since || until))) return null;
    }
    if (focus.citation && !focus.claim) return null;
    if (focus.claim && focus.view === 'topics') return null;
    if (target === 'claims' || focus.claim) { target = 'watch'; focus = { view: 'claims', ...focus }; }
    if (focus.against && (!focus.paper || focus.against === focus.paper)) return null;
    if (focus.paper && focus.view && focus.view !== 'papers') return null;
    if (target === 'papers' || focus.paper) { target = 'inbox'; focus = { view: 'papers', ...focus }; }
    if (target === 'terrain') { target = 'experiments'; focus = { view: 'terrain', ...focus }; }
    if (target === 'experiments') {
      if (focus.view && focus.script) return null;
      if (!focus.view && keys.some(key => key !== 'script')) return null;
    }
    const floor = /^[1-4]$/.test(target) ? Number(target) : stations.findIndex(list => list.includes(target)) + 1;
    const station = stations[floor - 1].includes(target) ? target : null;
    return { floor, station, target, focus: { ...focus } };
  }
  // Argument values from query strings and CLI flags are always strings.
  // Reject a partial, duplicate or out-of-range instruction as a whole.
  function fromText(target, entries) {
    const focus = Object.create(null);
    for (const [key, value] of entries) {
      if (!Object.hasOwn(properties, key) || Object.hasOwn(focus, key) || typeof value !== 'string') return null;
      if (properties[key].type === 'integer') {
        if (!/^(?:0|[1-9]\d{0,3})$/.test(value)) return null;
        focus[key] = Number(value);
      } else focus[key] = value;
    }
    return parse(target, focus);
  }
  function fromSearch(params) {
    const stop = parse(params.get('station')), floor = parse(params.get('floor'));
    if (!stop?.station || (floor && floor.floor !== stop.floor)) return floor?.floor || 1;
    // The original story player already owns the "view" query key.
    const entries = [...params].filter(([key]) => key === 'panel' || (key !== 'view' && Object.hasOwn(properties, key)))
      .map(([key, value]) => [key === 'panel' ? 'view' : key, value]);
    if (!entries.length) return params.get('station');
    const value = fromText(params.get('station'), entries);
    return value ? { target: value.target, focus: value.focus } : stop.station;
  }
  function current(target, state) {
    switch (target) {
      case 'journal': return parse(target, state.view === 'guest' ? { view: 'guest' } : {});
      case 'brief': return parse(target, { view: state.view === 'connect' ? 'connect' : 'write' });
      case 'watch': return parse(target, state.view === 'claims'
        ? { view: 'claims', claim: state.claim, citation: state.citation } : { view: 'topics' });
      case 'waves': {
        const { k, reference: ref, sample } = state.waves;
        return parse(target, { k, ref, ...(sample ? { sample: sample.index } : {}) });
      }
      case 'zeros': return parse(target, { pair: state.pair.index });
      case 'compare': return parse(target, { left: state.archives[0], right: state.archives[1], view: state.view });
      case 'experiments': {
        if (state.view !== 'terrain') return parse(target, { script: state.script });
        const { anchor, zoom, column, row } = state.terrain;
        return parse('terrain', { anchor, zoom, column, row });
      }
      case 'inbox': return parse(target, {
        view: state.view, ...(state.paper ? { paper: state.paper } : {}), ...(state.against ? { against: state.against } : {})
      });
      case 'history': {
        const { view, source, at, since, until, oldest } = state;
        if (view === 'digest') return parse(target, { view, ...(since && { since }), ...(until && { until }), ...(oldest && { oldest }) });
        return parse(target, source ? { source, ...(at && { at }) } : {});
      }
      case 'library': return parse(target, { volume: state.volume });
      default: return parse(target);
    }
  }
  function forEntry(entry) {
    if (entry?.type === 'plan') entry = entry.data?.observation;
    const p = entry?.params;
    if (entry?.type === 'lead' && p?.origin === 'local') {
      const at = Array.isArray(p.observations) && p.observations.at(-1)?.at;
      if (p.source && at) return parse('history', { source: p.source, at });
      if (p.until) {
        const oldest = entry.data?.digest?.times?.[0];
        return parse('history', { view: 'digest', ...(p.since && { since: p.since }), until: p.until, ...(oldest && { oldest }) });
      }
    }
    if (entry?.type === 'lead' && p?.paper) return parse('papers', {
      paper: p.paper, ...(p.against ? { against: p.against } : {})
    });
    if (entry?.type === 'lead' && p?.claim && p.citation) return parse('claims', { claim: p.claim, citation: p.citation });
    if (!p || entry?.type !== 'chart') return null;
    if (p.grid === 'zeta-65-v1') {
      const { anchor, zoom, column, row } = p;
      return parse('terrain', { anchor, zoom, column, row });
    }
    if (p.maxX === 60 && p.points === 1200 && Array.isArray(p.ks) && p.ks.length === 2) {
      const [ref, k] = p.ks;
      return parse('waves', { k, ref, ...(p.sample == null ? {} : { sample: p.sample }) });
    }
    if (p.first + 1 === p.last && Number.isFinite(entry.data?.gap)) return parse('zeros', { pair: p.first });
    return null;
  }
  function writeFocus(params, focus) {
    for (const [key, value] of Object.entries(focus)) params.set(key === 'view' ? 'panel' : key, String(value));
  }
  function known(focus, volumes, sources, claims = []) {
    if (focus.claim) {
      const claim = claims.find(c => c.id === focus.claim);
      if (!claim || (focus.citation && !claim.sourceIds.includes(focus.citation))) return false;
    }
    if (focus.source && !sources.includes(focus.source)) return false;
    return [focus.volume, focus.left, focus.right].every(id => !id || volumes.includes(id));
  }
  function route(steps, volumes, sources, claims) {
    if (!Array.isArray(steps) || !steps.length || steps.length > 8) return null;
    const result = [];
    for (const row of steps) {
      if (!row || typeof row !== 'object' || Object.keys(row).some(k => !['target', 'focus', 'caption'].includes(k))) return null;
      const dest = parse(row.target, row.focus);
      if (!dest?.station || !known(dest.focus, volumes, sources, claims)) return null;
      if (typeof row.caption !== 'string' || !row.caption.trim() || row.caption.length > 260 || row.caption.includes('\0')) return null;
      result.push({ target: dest.target, focus: dest.focus, caption: row.caption.trim() });
    }
    return result;
  }
  function paramsFor(destination, lang) {
    const { station, floor, focus } = destination;
    const params = new URLSearchParams({ place: 'room', floor: String(floor) });
    if (station) params.set('station', station);
    writeFocus(params, focus);
    params.set('lang', lang);
    return params;
  }
  const api = Object.freeze({ stations, targets, properties, parse, fromText, fromSearch, current, forEntry, paramsFor, writeFocus, known, route });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.ClassroomLocation = api;
})();
