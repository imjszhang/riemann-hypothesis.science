/* Rows are public watch sources. Columns are actual batches, oldest to
 * newest. A blank square is distinct from an attempted but failed check. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const registry = window.ClassroomSources;
  const known = new Set(registry.map(s => s.id));
  const glyph = { first: '○', same: '=', changed: 'Δ', failed: '!', missing: '·', unknown: '?' };
  const validTime = value => typeof value === 'string' && value.length <= 35 && Number.isFinite(Date.parse(value));
  const shortId = value => typeof value === 'string' && /^[a-f\d]{40}$/i.test(value) ? value : '';
  function importedBatch(report) {
    if (!window.ClassroomDigest.instant(report?.generatedAt) || !Array.isArray(report.sources) || !report.sources.length ||
        report.sources.length > known.size) return null;
    const ids = new Set(), checks = [];
    for (const src of report.sources) {
      if (!known.has(src?.id) || typeof src.ok !== 'boolean' || ids.has(src.id)) return null;
      ids.add(src.id);
      checks.push({
        id: src.id, ok: src.ok,
        comparison: ['first', 'same', 'changed'].includes(src.comparison) ? src.comparison : 'unknown',
        fingerprint: typeof src.fingerprint === 'string' && /^[a-f\d]{64}$/i.test(src.fingerprint) ? src.fingerprint : '',
        observed: shortId(src.observed),
        observedDate: validTime(src.observedDate) ? src.observedDate : null,
        previousCheckedAt: validTime(src.previousCheckedAt) ? src.previousCheckedAt : null
      });
    }
    return { generatedAt: report.generatedAt, ids: [...ids], checks };
  }
  function gridFor(history) {
    const batches = history.slice(0, 12).reverse();
    return registry.map(def => batches.map(batch => {
      const entry = batch.checks?.find(src => src.id === def.id);
      const at = batch.generatedAt;
      if (!entry) return { at, signal: batch.ids.includes(def.id) ? 'unknown' : 'missing' };
      const signal = !entry.ok ? 'failed' : ['first', 'same', 'changed'].includes(entry.comparison) ? entry.comparison : 'unknown';
      return { at, entry, signal };
    }));
  }
  // A hand-selected column is binding, even for a source skipped in
  // that batch. Only the live position follows the latest attempted read.
  function cursor(row, at) {
    const index = at ? row.findIndex(cell => cell.at === at) : row.findLastIndex(cell => cell.signal !== 'missing');
    return { index, cell: row[index], expired: Boolean(at && index < 0) };
  }
  function compareUrl(id, before, now) {
    return window.ClassroomDigest.compareUrl(registry.find(source => source.id === id)?.url, before, now);
  }
  function create(ctx, tools) {
    const { el, button, date, refresh, bridgeConnected } = ctx;
    const { name, difference, cached, check, busy } = tools;
    const imports = [];
    const bulletin = window.ClassroomDigestPage.create(ctx, name, pick);
    let lane = 'local', active = -1, selected = '', view = 'matrix';
    function remember(report) {
      const row = importedBatch(report);
      if (!row) return false;
      const previous = imports.findIndex(record => Date.parse(record.generatedAt) === Date.parse(row.generatedAt));
      if (previous !== -1) {
        if (JSON.stringify(row) !== JSON.stringify(imports[previous])) return false;
      } else {
        imports.push(row);
        imports.sort((a,b) => Date.parse(b.generatedAt) - Date.parse(a.generatedAt));
        imports.length = Math.min(imports.length, 12);
      }
      lane = 'file';
      view = 'matrix';
      active = registry.findIndex(s => row.ids.includes(s.id));
      selected = row.generatedAt;
      return true;
    }
    const local = () => cached()?.history || [];
    const fixed = () => view === 'digest' ? Object.keys(bulletin.bounds()).length > 0 : !!selected;
    const mode = () => !local().length && imports.length && !fixed() ? 'file' : lane;
    const rows = () => gridFor(mode() === 'file' ? imports : local());
    function source(data) {
      if (active >= 0) return active;
      const changed = data.findIndex(row => row.at(-1)?.signal === 'changed');
      if (changed >= 0) return changed;
      return Math.max(0, data.findIndex(row => row.at(-1)?.entry));
    }
    function pick(index, at = '', preserve = view !== 'digest') {
      if (view === 'digest' && !at) at = bulletin.at(index) || '';
      active = index;
      view = 'matrix';
      selected = at;
      refresh(preserve);
    }
    function select(index, column) {
      if (view === 'digest') return pick(index);
      const row = rows()[index];
      // The physical register uses twelve slots, aligned to the newest on the right.
      const stamp = Number.isInteger(column) ? row[column - 12 + row.length]?.at : '';
      pick(index, stamp || selected);
    }
    function step(delta) {
      const data = rows(), index = source(data), row = data[index];
      const at = cursor(row, selected);
      const dest = row[at.index + delta];
      if (view === 'matrix' && !at.expired && dest) pick(index, dest.at);
    }
    const explain = signal => signal === 'missing' ? uiText('building.historyMissing')
      : signal === 'unknown' ? uiText('building.historyOld')
      : signal === 'failed' ? uiText('building.checkFailed') : difference(signal);
    function record(parent, label, cell) {
      const block = el(parent, 'section', 'bu-history-check');
      const { entry, at, signal } = cell;
      el(block, 'h4', '', label);
      el(block, 'p', 'bu-mono', at);
      el(block, 'span', 'bu-badge' + (signal === 'failed' ? ' bu-warn' : ''), explain(signal));
      if (signal === 'failed' && mode() === 'local') el(block, 'p', 'bu-meta', uiText('building.historyFailure'));
      if (!entry?.ok) return;
      if (entry.observedDate) el(block, 'p', 'bu-meta', uiText('building.historySourceDate') + ' · ' + entry.observedDate);
      for (const [text, value] of [[uiText('building.historyVersion'), entry.observed],
        [uiText('building.historyFingerprint'), entry.fingerprint]]) {
        if (!value) continue;
        el(block, 'p', 'bu-meta', text);
        el(block, 'p', 'bu-mono', value);
      }
    }
    function reportEntry(def, cell, before) {
      const id = def.id;
      const observations = [before, cell].filter(Boolean).map(({ at, signal, entry }) => ({
        at, signal, revision: entry?.observed || null, fingerprint: entry?.fingerprint || null
      }));
      const origin = mode() === 'file' ? uiText('building.historyFiles') : uiText('building.historyCache');
      const note = observations.map(row => [row.at, explain(row.signal), row.revision].filter(Boolean).join(' · '));
      const link = compareUrl(id, before?.entry?.observed, cell.entry?.observed);
      const references = [{ id, title: name(id), url: def.url }];
      if (link) references.push({ id: 'compare', title: uiText('building.historyFull'), url: link });
      return {
        type: 'lead', title: uiText('building.historyTitle', name(id)), source: origin + ' · ' + def.url,
        summary: note.join('\n'), note: uiText('building.historyScan') + ' ' +
          (cell.signal === 'failed' ? uiText('building.historyFailedRepeat') : uiText('building.historyExplain')),
        params: { source: id, origin: mode(), observations }, data: { references }
      };
    }
    function historyTable(parent, data, current, stamp) {
      const chart = el(parent, 'div', 'bu-matrix');
      const n = data[0].length;
      chart.style.setProperty('--columns', n);
      for (const [index, row] of data.entries()) {
        const id = registry[index].id;
        const band = button(chart, null, () => select(index), 'bu-matrix-row');
        band.id = 'historySource-' + id;
        band.setAttribute('aria-pressed', String(index === current));
        const chosen = row.find(c => c.at === stamp);
        if (chosen) band.setAttribute('aria-label', name(id) + ' · ' + explain(chosen.signal));
        el(band, 'span', '', name(id));
        for (const cell of row) {
          const square = el(band, 'i', 'is-' + cell.signal, glyph[cell.signal]);
          square.title = date(cell.at) + ' · ' + explain(cell.signal);
          square.addEventListener('click', event => {
            event.stopPropagation();
            pick(index, cell.at);
          });
          square.setAttribute('aria-hidden', 'true');
          if (cell.at === stamp) square.classList.add(index === current ? 'is-marker' : 'is-column');
        }
      }
      const key = el(parent, 'div', 'bu-history-key');
      for (const signal of ['first', 'same', 'changed', 'failed', 'missing', 'unknown']) {
        if (!data.some(row => row.some(c => c.signal === signal))) continue;
        el(key, 'span', '', glyph[signal] + ' ' + explain(signal));
      }
    }


    function clock(parent, row, slot, index) {
      const control = el(parent, 'section', 'bu-clock');
      const top = el(control, 'div', 'bu-clock-dial');
      const previous = button(top, '‹', () => step(-1), 'bu-clock-turn');
      previous.id = 'historyStepBack';
      previous.disabled = slot <= 0;
      previous.setAttribute('aria-label', uiText('building.clockBack'));
      const face = el(top, 'div');
      const line = el(face, 'b');
      const time = el(face, 'time');
      const next = button(top, '›', () => step(1), 'bu-clock-turn');
      next.id = 'historyStepNext';
      next.disabled = slot >= row.length - 1;
      next.setAttribute('aria-label', uiText('building.clockNext'));
      const bar = el(control, 'input');
      bar.id = 'historyClock';
      bar.type = 'range';
      bar.min = '0';
      bar.max = String(row.length - 1);
      bar.step = '1';
      bar.disabled = row.length < 2;
      bar.value = String(slot);
      bar.setAttribute('aria-label', uiText('building.clockTitle'));
      function preview() {
        const i = Number(bar.value), { at, signal } = row[i];
        time.dateTime = at;
        time.textContent = at.replace('T', ' ');
        line.textContent = uiText('building.clockStep', i + 1, row.length) + '  ·  ' + explain(signal);
        bar.setAttribute('aria-valuetext', line.textContent + ' · ' + time.textContent);
      }
      preview();
      bar.addEventListener('input', preview);
      bar.addEventListener('change', () => pick(index, row[Number(bar.value)].at));
      const lock = button(control, selected ? uiText('building.clockFollow') : uiText('building.clockFreeze'),
        () => pick(index, selected ? '' : row[slot].at), 'bu-clock-lock');
      lock.setAttribute('aria-pressed', String(!!selected));
      lock.id = 'historyFreeze';
    }
    function unavailable(parent, stamps) {
      const panel = el(parent, 'section', 'bu-clock-expired');
      panel.id = 'historyUnavailable';
      el(panel, 'h3', '', tools.loading() ? uiText('building.loading') : uiText('building.clockAbsent'));
      el(panel, 'p', 'bu-mono', stamps.join('  /  '));
      if (tools.loading()) return;
      el(panel, 'p', 'bu-meta', uiText('building.clockAbsentHint'));
      const actions = el(panel, 'div', 'bu-actions');
      if (bridgeConnected()) button(actions, uiText('building.refresh'), tools.reload).id = 'historyReload';
      button(actions, uiText('building.clockReset'), () => {
        selected = '';
        bulletin.useWindow({});
        refresh(false);
      }).id = 'historyReset';
    }
    function render(parent) {
      if (imports.length && local().length) {
        ctx.tabs(parent, [['local', uiText('building.historyCache')], ['file', uiText('building.historyFiles')]],
          mode(), value => { lane = value; selected = ''; active = -1; refresh(false); });
      }
      if (mode() === 'file') el(parent, 'p', 'bu-note', uiText('building.historyOrigins'));
      const data = rows(), index = source(data), def = registry[index];
      const position = cursor(data[index], selected);
      if (mode() === 'local' && fixed() && (!data[0].length || (view === 'matrix' && position.expired))) {
        if (view === 'matrix') el(parent, 'h3', '', name(def.id));
        unavailable(parent, view === 'matrix' ? [selected] : Object.values(bulletin.bounds()));
        return;
      }
      if (!data[0].length) {
        el(parent, 'p', 'bu-lead', uiText('building.historyEmpty'));
        const buttons = el(parent, 'div', 'bu-actions');
        button(buttons, uiText('building.radar'), () => ctx.go('radar'), 'bu-primary');
        button(buttons, uiText('building.inbox'), () => ctx.go('inbox'));
        return;
      }
      ctx.tabs(parent, [['matrix', uiText('building.historyMachine')], ['digest', uiText('building.digest')]],
        view, value => { view = value; refresh(false); });
      if (view === 'digest') return bulletin.render(parent, mode() === 'file' ? imports : local(), mode());
      const readings = data[index].filter(cell => cell.signal !== 'missing');
      const { cell } = position;
      el(parent, 'p', 'bu-lead', uiText('building.historyGuide'));
      clock(parent, data[index], position.index < 0 ? data[index].length - 1 : position.index, index);
      historyTable(parent, data, index, cell?.at);
      el(parent, 'p', 'bu-meta', uiText('building.differentTip'));
      el(parent, 'h3', '', name(def.id));
      el(parent, 'p', 'bu-meta', uiText('building.historyTally', readings.length,
        readings.filter(row => row.signal === 'changed').length, readings.filter(row => row.signal === 'failed').length));
      const links = el(parent, 'div', 'bu-actions');
      ctx.external(links, def.url);
      if (bridgeConnected() && mode() === 'local') {
        const repeat = button(links, busy() ? uiText('building.checking') : uiText('building.historyRecheck'),
          () => { selected = ''; check([def.id]); });
        repeat.id = 'historyRecheck';
        repeat.disabled = busy();
      }
      if (!cell) return;
      if (cell.signal === 'missing') {
        record(parent, uiText('building.historyInspect'), cell);
        return;
      }
      const at = readings.indexOf(cell), priorAt = cell.entry?.previousCheckedAt;
      const prior = priorAt && readings.slice(0,at).find(s => s.at === priorAt && s.entry?.ok);
      if (readings.length > 1) {
        ctx.dropdown(parent, uiText('building.historyInspect'), 'historyBatch',
          readings.map(s => [s.at, s.at + ' · ' + explain(s.signal)]).reverse(),
          cell.at, at => pick(index, at));
        const pager = el(parent, 'div', 'bu-line');
        button(pager, '‹ ' + uiText('building.historyOlder'),
          () => pick(index, readings[at - 1].at), 'bu-subtle').disabled = at === 0;
        el(pager, 'span', 'bu-meta', uiText('building.historyPair', at + 1, readings.length));
        button(pager, uiText('building.historyNewer') + ' ›',
          () => pick(index, readings[at + 1].at), 'bu-subtle').disabled = at === readings.length - 1;
      }
      record(parent, uiText('building.historyWhen'), cell);
      if (prior) {
        record(parent, uiText('building.historyBefore'), prior);
        const link = compareUrl(def.id, prior.entry.observed, cell.entry.observed);
        if (link) ctx.external(parent, link, uiText('building.historyFull') + ' ↗');
      } else if (priorAt) el(parent, 'p', 'bu-meta', uiText('building.historyPrevious') + ' · ' + priorAt);
      else if (cell.entry) el(parent, 'p', 'bu-meta', uiText('building.historyNoBase'));
      if (!cell.entry) return;
      const actions = el(parent, 'div', 'bu-actions');
      const entry = reportEntry(def, cell, prior);
      button(actions, uiText('building.historyAsk'), () => ctx.openBrief(entry), 'bu-primary').id = 'historyBrief';
      button(actions, uiText('building.historySave'), () => ctx.save(entry)).id = 'historySave';
    }
    function scene() {
      const data = rows(), n = data[0].length, row = data[source(data)];
      const { index, expired, cell } = cursor(row, selected);
      const slot = index < 0 && !expired ? n - 1 : index;
      const matrix = view === 'matrix' && ctx.isOpen('history');
      return {
        historySlot: matrix && slot >= 0 ? 12 - n + slot : -1,
        historyAt: matrix ? cell?.at || row[slot]?.at : '',
        historyBack: matrix && slot > 0, historyNext: matrix && slot >= 0 && slot < n - 1,
        edition: !matrix && ctx.isOpen('history') && n ? bulletin.plate() : null,
        historyRows: data.map(row => row.map(c => c.signal)), historyNames: registry.map(s => name(s.id)),
        historyActive: source(data), historyBatch: data[0].at(-1)?.at || '',
        historyOrigin: mode() === 'local' ? uiText('building.historyCache') : uiText('building.historyFiles')
      };
    }
    return {
      remember, scene, select, step, render,
      material: () => view === 'digest' && rows()[0].length ? bulletin.material(mode()) : null,
      useLocal() { lane = 'local'; },
      localEdition(issue) { lane = 'local'; view = 'digest'; bulletin.useWindow(issue); },
      turnPage() { view = view === 'digest' ? 'matrix' : 'digest'; refresh(false); },
      current() {
        const data = rows(), index = source(data);
        const base = view === 'digest' ? { view } : { source: registry[index].id };
        if (mode() !== 'local' || !fixed()) return base;
        const ready = view === 'digest' ? data[0].length && bulletin.available() : !cursor(data[index], selected).expired;
        return { ...base, ...(view === 'digest' ? bulletin.bounds() : { at: selected }),
          availability: tools.loading() ? 'loading' : ready ? 'ready' : 'unavailable' };
      },
      locate({ source: id, view: pane, at, since, until, oldest }) {
        if (pane === 'digest') {
          if (since || until) lane = 'local';
          if (lane === 'local') bulletin.useWindow({ since, until, oldest });
          view = pane;
          return true;
        }
        const index = registry.findIndex(s => s.id === id);
        if (index === -1) return false;
        view = 'matrix';
        active = index;
        if (at) lane = 'local';
        selected = at || '';
        return true;
      }
    };
  }
  window.ClassroomHistory = Object.freeze({ create, importedBatch, gridFor, cursor, compareUrl });
})();
