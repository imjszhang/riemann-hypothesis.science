/* One dated edition for the current interval. Imported observations are
 * isolated. A print edition contains plain text, fixed styles and links to
 * the registry, with no scripts, remote assets or embedded workspace. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const { digest } = window.ClassroomDigest;
  const registry = window.ClassroomSources;
  const format = at => at.replace('T', ' ').replace('.000Z', 'Z');
  function headline(row) {
    if (row.latest === 'missing') return uiText('building.digestMissing');
    if (row.change === 'returned') return uiText('building.digestMoves', row.changes.length) + ' · ' + uiText('building.digestReturn');
    if (row.change === 'changed') return uiText('building.digestMoves', row.changes.length);
    if (row.change === 'unchanged') return uiText('building.digestStable');
    return row.change === 'initial' ? uiText('building.digestInitial') : uiText('building.digestNoSignal');
  }
  function health(row) {
    return row.latest === 'failed' ? uiText('building.digestFailed')
      : row.latest === 'unknown' ? uiText('building.digestNoData') : '';
  }
  function range(issue) {
    const start = issue.since ? uiText('building.digestAfter', format(issue.since)) : uiText('building.digestStart');
    const finish = uiText('building.digestTo', format(issue.until));
    return [start, finish, uiText('building.digestBatchCount', issue.batches)];
  }
  function keyFigures({ counts }) {
    return [[uiText('building.digestChanged'), counts.changes], [uiText('building.digestChecked'), counts.successes],
      [uiText('building.digestFailed'), counts.latestFailed], [uiText('building.digestMissing'), counts.skipped]];
  }
  function order(row) {
    return row.changes.length ? 0 : health(row) ? 1 : row.latest === 'missing' ? 3 : 2;
  }
  const sorted = issue => [...issue.rows].sort((a,b) => order(a) - order(b));
  const origin = lane => lane === 'file' ? uiText('building.historyFiles') : uiText('building.historyCache');
  function lead(issue, lane, name) {
    const references = [], lines = [range(issue).join(' · ')];
    for (const row of sorted(issue)) {
      const { id, url, lastSuccessAt, changes, readings } = row;
      const last = changes.at(-1);
      lines.push([name(id), headline(row), health(row),
        readings.length && lastSuccessAt ? uiText('building.digestLast', lastSuccessAt) : null,
        last ? last.from + ' → ' + last.to : null].filter(Boolean).join(' · '));
      references.push({ id, title: name(id), url });
      if (last?.compare) references.push({ id: id + '-compare', title: uiText('building.digestLinks'), url: last.compare });
    }
    const count = issue.leads.length;
    if (count) lines.push(uiText('building.digestCandidates', count));
    for (const item of issue.leads.slice(0,5)) {
      references.push({ id: item.key, title: item.title, version: item.version, url: item.sourceUrl });
    }
    if (count > 5) lines.push(uiText('building.digestCites', 5, count));
    return {
      type: 'lead', title: uiText('building.digestTitle', issue.until.slice(0,10)), source: origin(lane),
      summary: lines.join('\n'),
      note: [lane === 'file' && uiText('building.digestOrigin'), uiText('building.digestLimit'),
        uiText('building.digestAskHelp')].filter(Boolean).join('\n'),
      params: { origin: lane, since: issue.since, until: issue.until, batches: issue.batches },
      data: { references, digest: issue }
    };
  }
  const sheetCSS = `
    :root { color:#183832; background:#edece5; font:16px/1.6 system-ui,sans-serif }
    * { box-sizing:border-box }
    body { max-width:1050px; margin:3vw auto; background:#fffef7; padding:clamp(22px,5vw,64px); overflow-wrap:anywhere }
    h1,h2,h3 { font-family:Georgia,'Songti SC',serif; line-height:1.18; margin:0 }
    h1 { font-size:clamp(32px,5vw,58px); padding:16px 0 6px; letter-spacing:-.025em }
    h2 { font-size:24px; border-top:3px double; padding:15px 0 }
    h3 { font-size:21px }
    a { color:#075d5c; text-underline-offset:.17em }
    article { break-inside:avoid; border-top:1px solid #b5b4a4; padding:18px 0; min-width:0 }
    header { border-top:6px solid; padding-top:10px }
    header b { letter-spacing:.1em; font-size:12px; text-transform:uppercase }
    p { margin:6px 0 }
    small { font-size:13px; line-height:1.35 }
    main { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr)); gap:0 3em }
    dl { display:grid; gap:8px; grid-template-columns:repeat(4,1fr); border-block:1px solid; padding:13px 0 }
    dt { font-size:13px }
    dd { font:bold 32px Georgia,serif; margin:0 }
    .meta { color:#495a52; font-size:13px; margin-bottom:20px }
    .alert { color:#984318; font-weight:bold }
    .edition { font:13px/1.5 ui-monospace,monospace }
    .stamp { font-size:13px }
    .bulletin { margin-top:2em }
    .bulletin section { border-top:1px solid #b5b4a4; padding:10px 0; break-inside:avoid }
    .links { display:flex; flex-wrap:wrap; gap:1em; font-size:14px }
    code { font:12px/1.4 ui-monospace,monospace; color:#4a5b56; display:block; white-space:pre-wrap }
    @media(max-width:560px) { dl { grid-template-columns:1fr 1fr } }
    @page { margin:14mm; size:A4 }
    @media print {
      :root { font-size:9pt; background:white }
      body { padding:0; margin:0; background:white }
      header b, dt, small, .edition, .meta, .stamp, .links { font-size:8pt }
      code { font-size:7.5pt }
      main { display:block; column-count:2; column-gap:7mm }
      h1 { font-size:25pt; padding:5pt 0 }
      h2 { font-size:14pt; padding:6pt 0 }
      h3 { font-size:12pt }
      article, dl { padding:6pt 0 }
      dd { font-size:16pt }
      .meta { margin-bottom:6pt }
      p { margin:2pt 0 }
    }
  `;
  function candidateList(ctx, parent, issue, name, print) {
    if (!issue.leads.length) return;
    const { el } = ctx;
    const title = uiText('building.digestCandidates', issue.leads.length);
    const list = print ? el(parent, 'div', 'bulletin') : ctx.details(parent, title, 'digestCandidates');
    if (print) el(list, 'h2', '', title);
    el(list, 'p', print ? 'meta' : 'bu-meta', uiText('building.digestLeadsNote'));
    for (const item of issue.leads) {
      const entry = el(list, 'section', 'bu-entry');
      el(entry, 'p', print ? 'stamp' : 'bu-label', [name(item.sourceId), item.date, item.version].filter(Boolean).join('  ·  '));
      el(entry, 'p', '', item.title);
      if (item.assumptionCue) el(entry, 'p', print ? 'alert' : 'bu-note', uiText('building.condition'));
      el(entry, 'p', print ? 'stamp' : 'bu-meta', uiText('building.timeObserved', format(item.observedAt.at(-1))));
      ctx.external(entry, item.sourceUrl, item.key + ' ↗');
    }
  }
  function printEdition(ctx, issue, lane, name) {
    const { el, external, stats } = ctx;
    const title = uiText('building.digestTitle', issue.until.slice(0,10));
    return window.ClassroomDocument.documentText(ctx, title, sheetCSS, body => {
      const header = el(body, 'header');
      el(header, 'b', '', uiText('building.digestDesk') + '   /   2F  ·  ' + origin(lane));
      el(header, 'h1', '', uiText('building.digest'));
      el(header, 'p', 'edition', range(issue).join('  ·  '));
      stats(header, keyFigures(issue));
      if (lane === 'file') el(header, 'p', 'alert', uiText('building.digestOrigin'));
      el(header, 'p', 'meta', uiText('building.digestWindow') + ' ' + uiText('building.digestLimit'));
      el(body, 'h2', '', uiText('building.digestGroup'));
      const main = el(body, 'main');
      for (const row of sorted(issue)) {
        const entry = el(main, 'article');
        el(entry, 'h3', '', name(row.id));
        el(entry, 'p', row.changes.length || health(row) ? 'alert' : '', [headline(row), health(row)].filter(Boolean).join(' · '));
        el(entry, 'small', '', uiText('building.digestStats', row.successes, row.failures, row.unknown));
        if (health(row)) el(entry, 'p', 'stamp', uiText('building.digestAttempt', format(row.readings.at(-1).at)));
        const last = row.readings.findLast(v => v.status === 'ok') || row.baseline;
        if (last) {
          el(entry, 'p', 'stamp', uiText('building.digestLast', format(last.at)));
          el(entry, 'code', '', (last.revision ? 'Git ' + last.revision + '\n' : '') + 'SHA-256 ' + last.fingerprint);
        }
        const links = el(entry, 'p', 'links');
        external(links, row.url, row.id + ' ↗');
        const change = row.changes.at(-1);
        if (change?.compare) external(links, change.compare, uiText('building.digestLinks') + ' ↗');
      }
      candidateList(ctx, body, issue, name, true);
    });
  }
  function create(ctx, name, pick) {
    const { el, button, details, dropdown, refresh, external } = ctx;
    const latest = () => ({ since: undefined, until: undefined });
    const bounds = { file: latest(), local: latest() };
    let displayed;
    const focusAt = row => health(row) ? row.readings.at(-1).at
      : row.changes.at(-1)?.to || row.readings.at(-1)?.at || row.lastSuccessAt;
    // Keep the physical brass selectors in registry order, even though the
    // desk and print edition bring the sources needing attention to the top.
    function plate() {
      if (!displayed) return null;
      return {
        date: displayed.until.slice(0,10), batches: displayed.batches,
        lines: displayed.rows.map(row => [headline(row), health(row)].filter(Boolean).join(' · ')),
        flags: displayed.rows.map(row => health(row) ? '!' : row.changes.length ? 'Δ' : row.latest === 'missing' ? '·' : '○')
      };
    }
    function showSource(parent, row) {
      const box = el(parent, 'article', 'bu-digest-row');
      box.dataset.source = row.id;
      const labels = el(box, 'div', 'bu-line');
      el(labels, 'h4', '', name(row.id));
      if (health(row)) el(labels, 'span', 'bu-badge bu-warn', health(row));
      el(box, 'p', row.changes.length ? 'bu-digest-headline' : 'bu-meta', headline(row));
      if (row.readings.length) {
        el(box, 'p', 'bu-meta', uiText('building.digestStats', row.successes, row.failures, row.unknown));
        if (health(row)) el(box, 'p', 'bu-meta', uiText('building.digestAttempt', format(row.readings.at(-1).at)));
      }
      if (row.lastSuccessAt) el(box, 'p', 'bu-meta', uiText('building.digestLast', format(row.lastSuccessAt)));
      const links = el(box, 'div', 'bu-actions');
      const at = focusAt(row);
      if (at) button(links, uiText('building.digestInspect'),
        () => pick(registry.findIndex(s => s.id === row.id), at, false), 'bu-subtle').dataset.inspect = row.id;
      external(links, row.url);
      if (row.changes.at(-1)?.compare) external(links, row.changes.at(-1).compare, uiText('building.digestLinks') + ' ↗');
      if (!row.lastSuccessAt) return;
      const data = details(box, uiText('building.digestEvidence'), 'digestDetails-' + row.id);
      for (const reading of [row.baseline, ...row.readings].filter(Boolean)) {
        const label = reading === row.baseline ? uiText('building.historyBefore') : reading.status === 'failed'
          ? uiText('building.checkFailed') : reading.status === 'unknown' ? uiText('building.digestNoData') : '';
        el(data, 'p', 'bu-meta', [label, reading.at].filter(Boolean).join(' · '));
        if (reading.revision) el(data, 'p', 'bu-mono', 'Git ' + reading.revision);
        if (reading.fingerprint) el(data, 'p', 'bu-mono', 'SHA-256 ' + reading.fingerprint);
        const change = row.changes.find(item => item.to === reading.at);
        if (change?.compare) external(data, change.compare, uiText('building.historyFull') + ' ↗');
      }
    }
    function render(parent, batches, lane) {
      displayed = null;
      const options = bounds[lane];
      const reset = () => { bounds[lane] = latest(); refresh(false); };
      let issue;
      try {
        issue = digest(batches, registry, options);
        // A saved edition also depends on the earliest retained baseline.
        // Losing that batch could turn a comparison into a new first reading.
        if (options.oldest && options.oldest !== issue.times[0]) throw new Error('invalid-digest-range');
      }
      catch (error) {
        const expired = error.message === 'invalid-digest-range';
        el(parent, 'p', 'bu-note', expired ? uiText('building.digestExpired') : uiText('building.digestInvalid'));
        if (expired) {
          el(parent, 'p', 'bu-mono', [options.oldest, options.since, options.until].filter(Boolean).join('  /  '));
          button(parent, uiText('building.digestReset'), reset).id = 'digestReset';
        }
        return;
      }
      displayed = issue;
      const { times, since, until } = issue;
      const title = el(parent, 'div', 'bu-digest-title');
      el(title, 'span', 'bu-label', uiText('building.digestDesk') + '   /   ' + origin(lane));
      el(title, 'h3', '', uiText('building.digest'));
      el(title, 'p', 'bu-meta', range(issue).join(' · '));
      if (lane === 'file') el(title, 'p', 'bu-note', uiText('building.digestOrigin'));
      const tiles = ctx.stats(title, keyFigures(issue));
      tiles.classList.add('is-pair');
      if (lane === 'local') {
        const fixed = Boolean(options.until && options.oldest);
        const lock = button(title, fixed ? uiText('building.clockRelease') : uiText('building.clockEdition'), () => {
          options.until = fixed ? undefined : until;
          options.oldest = fixed ? undefined : times[0];
          refresh();
        }, 'bu-clock-lock');
        lock.id = 'digestFreeze';
        lock.setAttribute('aria-pressed',String(fixed));
        if (fixed) el(title, 'p', 'bu-meta', uiText('building.clockBound', options.oldest));
      }
      if (times.length > 1) {
        const interval = details(parent, uiText('building.digestChoose'), 'digestRange');
        const choices = values => values.map(at => [at, format(at)]).reverse();
        dropdown(interval, uiText('building.digestBaseline'), 'digestSince',
          [['', uiText('building.digestAll')], ...choices(times.slice(0, times.indexOf(until)))],
          since || '', at => { options.since = at || undefined; refresh(); });
        dropdown(interval, uiText('building.digestThrough'), 'digestUntil',
          [['', uiText('building.digestNewest')], ...choices(times.slice(times.indexOf(since) + 1))],
          options.until || '', at => {
            options.until = at || undefined;
            options.oldest = lane === 'local' && at ? times[0] : undefined;
            refresh();
          });
        const presets = el(interval, 'div', 'bu-actions');
        button(presets, uiText('building.digestCompare'), () => {
          bounds[lane] = { since: times.at(-2) };
          refresh();
        }).id = 'digestLastBatch';
        button(presets, uiText('building.digestReset'), reset, 'bu-subtle').id = 'digestReset';
        el(interval, 'p', 'bu-meta', uiText('building.digestWindow'));
      }
      el(parent, 'p', 'bu-meta', uiText('building.digestLimit'));
      candidateList(ctx, parent, issue, name, false);
      const item = lead(issue, lane, name);
      const actions = el(parent, 'div', 'bu-actions');
      button(actions, uiText('building.digestAsk'), () => ctx.openBrief(item), 'bu-primary').id = 'digestBrief';
      button(actions, uiText('building.digestSave'), () => ctx.save(item)).id = 'digestSave';
      const exports = details(parent, uiText('building.digestExport'), 'digestExports');
      const stem = 'frontier-digest-' + until.slice(0,19).replaceAll(':', '-');
      const row = el(exports, 'div', 'bu-actions');
      button(row, uiText('building.digestPrint'), () => ctx.download(stem + '.html',
        printEdition(ctx, issue, lane, name), 'text/html;charset=utf-8')).id = 'digestPrint';
      button(row, uiText('building.digestJSON'), () => ctx.download(stem + '.json',
        JSON.stringify({ origin: lane, ...issue }, null, 2) + '\n', 'application/json')).id = 'digestJson';
      if (lane === 'local' && ctx.bridgeConnected()) {
        const command = 'node scripts/classroom-cli.mjs frontier digest' + (since ? ' --since ' + since : '')
          + ' --until ' + until + ' --bridge-url ' + location.origin;
        button(row, uiText('building.digestCLI'), () => ctx.copy(command)).id = 'digestCommand';
        el(exports, 'p', 'bu-meta', uiText('building.digestCLIHint'));
      }
      el(parent, 'h3', '', uiText('building.digestGroup'));
      for (const row of sorted(issue)) showSource(parent, row);
    }
    return {
      useWindow({ since, until, oldest, times }) {
        bounds.local = { since: since || undefined, until: until || undefined, oldest: oldest || times?.[0] };
      },
      bounds: () => Object.fromEntries(Object.entries(bounds.local).filter(([,at]) => at)),
      available: () => !!displayed,
      render, plate, at: index => displayed && (focusAt(displayed.rows[index]) || displayed.until),
      material: lane => displayed && lead(displayed, lane, name)
    };
  }
  window.ClassroomDigestPage = Object.freeze({ create, headline, health, lead });
})();
