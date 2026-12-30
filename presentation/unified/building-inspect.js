/* Fold the desk away without losing its input, selection or scroll.
 * Portrait users can then operate the same 3D instruments as on desktop. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  function readout(i) {
    switch (i.station) {
      case 'watch': {
        const d = i.dial;
        if (!d?.active) return [uiText('building.watchCount', i.following), uiText('building.inspectWatch')];
        const node = d.nodes[d.star];
        return [d.ticks[d.index].title, node.letter + '  ·  ' + node.title, uiText('building.inspectDial')];
      }
      case 'radar': return [i.sourceLabels[i.selectedNode] ||
        uiText('building.inspectOrbit', i.sources.filter(v => v !== null).length, i.sources.length), uiText('building.inspectRadar')];
      case 'inbox': return [i.trayTitle + ' · ' + i.traySize, uiText('building.inspectInbox')];
      case 'history': return [i.edition ? uiText('building.digestTitle', i.historyBatch.slice(0, 10)) :
        i.historyNames[i.historyActive], i.historyBatch ? uiText('building.inspectHistory') : uiText('building.inspectEmpty')];
      case 'waves': {
        const { wave, probe } = i;
        return [wave.xs[probe] === undefined ? 'K = ' + wave.k + '   ·   RMS ' + wave.rms.toFixed(6)
          : uiText('building.inspectSample', wave.k, wave.xs[probe].toFixed(3), wave.diff[probe].toFixed(5)),
        uiText('building.inspectTrace')];
      }
      case 'zeros': return [uiText('building.inspectGap', i.pair.n, i.pair.n + 1, i.pair.gap.toFixed(6)), uiText('building.inspectPair')];
      case 'experiments': {
        if (!i.terrain) return [i.setupLabel, uiText('building.inspectScript')];
        const { sigma, t, abs } = i.terrain.point;
        return [uiText('building.terrainReading',sigma,t,abs.toPrecision(6)), uiText('building.terrainInspect')];
      }
      case 'replicate': return [i.auditState, i.runs ? i.auditIds.join('  ·  ') : uiText('building.verifyLimits')];
      case 'compare': return [i.reading.map(item => item.code).join('   /   '), uiText('building.inspectCompare')];
      case 'brief': return [i.contacting ? uiText('building.linkTitle') : i.connected ? uiText('building.perchLocal') :
        uiText('building.perchOff'), uiText('building.inspectBrief')];
      case 'journal': return [uiText('building.foldersOpen') + ' · ' + i.folders.active, uiText('building.inspectJournal')];
      case 'library': return [i.volumes[i.volume]?.title, uiText('building.inspectLibrary')];
      default: return ['', uiText('building.inspectReading')];
    }
  }
  function create({ el, button, host, info, travel, leave, changed }) {
    const $ = id => document.getElementById(id);
    const upper = $('buildingUpper'), desk = $('buildingDesk');
    const open = $('buildingInspect');
    const strip = el(upper, 'section', 'bu-inspection');
    strip.id = 'buildingInspection';
    strip.hidden = true;
    strip.setAttribute('aria-labelledby', 'inspectionTitle');
    const changeStation = delta => {
      const i = info(), at = i.stops.indexOf(i.station);
      travel(i.stops[(at + delta + i.stops.length) % i.stops.length]);
    };
    const row = el(strip, 'div', 'bu-inspection-row');
    const prev = button(row, '‹', () => changeStation(-1), 'bu-inspect-btn');
    const heading = el(row, 'b', '');
    heading.id = 'inspectionTitle';
    const next = button(row, '›', () => changeStation(1), 'bu-inspect-btn');
    const read = button(row, null, restore, 'bu-inspect-open');
    const close = button(row, '×', leave, 'bu-inspect-btn');
    prev.id = 'inspectPrev'; next.id = 'inspectNext'; read.id = 'inspectRead'; close.id = 'inspectClose';
    const result = el(strip, 'div', 'bu-inspect-body');
    result.setAttribute('aria-live', 'polite');
    result.setAttribute('aria-atomic', 'true');
    const stamp = el(result, 'strong');
    const line = el(result, 'span');
    const hint = el(result, 'small');
    const active = () => !strip.hidden;
    function sync(i) {
      open.title = uiText('building.inspect');
      if (!active() || !i.station) return;
      for (const [b, label] of [[prev, uiText('building.inspectPrev')], [next, uiText('building.inspectNext')],
        [close, uiText('building.home')]]) {
        b.title = label;
        b.setAttribute('aria-label', label);
      }
      const title = i.dial?.active ? uiText('building.claimPlate') : i.terrain ? uiText('building.terrainTitle') : i.label(i.station);
      heading.textContent = i.floor + 'F  ·  ' + title;
      heading.title = uiText('building.inspectStep', i.stops.indexOf(i.station) + 1, i.stops.length);
      read.textContent = uiText('building.inspectRead');
      const [a, b, c] = readout(i);
      const values = [a || i.label(i.station), b, c];
      for (const [index, item] of [stamp, line, hint].entries()) {
        const text = values[index] || '';
        if (item.textContent !== text) item.textContent = text;
        item.hidden = !text;
      }
    }
    function set(value) {
      strip.hidden = !value;
      upper.classList.toggle('is-inspecting', value);
      open.setAttribute('aria-expanded', String(value));
      desk.inert = value;
      if (value) sync(info());
    }
    function restore() {
      if (!active()) return false;
      set(false);
      changed();
      open.focus({ preventScroll: true });
      return true;
    }
    open.addEventListener('click', () => {
      if (!host.driver() || !info().station) return;
      set(true);
      changed();
      read.focus({ preventScroll: true });
    });
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => {
      if (active()) host.driver()?.fitInstrument?.();
    }).observe(strip);
    return { active, restore, sync, reset: () => { if (active()) set(false); } };
  }
  window.ClassroomInspect = Object.freeze({ create });
})();
