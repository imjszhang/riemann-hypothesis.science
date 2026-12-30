/* Read and compare linked outputs. The browser never launches a script.
 * Replies can select known run IDs. Claims and metrics typed by an Agent
 * are not used as measurements. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const verdict = match => match === true ? uiText('building.auditSame') :
    match === false ? uiText('building.auditDifferent') : uiText('building.auditUnknown');
  function planDiff(plan, record) {
    if (!plan || !record?.ok) return null;
    if (record.script !== plan.data?.script) return ['script'];
    const params = record.parameters || {};
    return Object.keys(plan.params || {}).filter(key => {
      const expected = plan.params[key], observed = params[key];
      return key === 'ks' ? String(expected) !== String(observed) : expected !== observed;
    });
  }
  function compareSample(run, table, gammas) {
    const m = run.measurements, params = run.parameters;
    if (!run.ok || !m || !params) return null;
    const deltas = [];
    let tolerance = 1e-9;
    if (run.script === 'zeta_value') {
      const { sigma, t, dps } = params;
      const evaluate = window.ResearchTools?.math?.zetaValue;
      const parts = [m.Re, m.Im, m['|ζ|']];
      if (!evaluate || ![sigma, t, dps].every(Number.isFinite) || sigma < .1 || sigma > .9 ||
          Math.abs(t) > 100 || dps < 10 || !parts.every(v => typeof v === 'string' && v.trim() && Number.isFinite(+v))) return null;
      // The original strings remain visible. These rounded copies are only
      // for a double-precision comparison, never a high-precision verdict.
      const [re, im] = evaluate(sigma, t);
      const differences = [re - Number(m.Re), im - Number(m.Im), Math.hypot(re, im) - Number(m['|ζ|'])];
      if (!differences.every(Number.isFinite)) return null;
      tolerance = Math.max(1, Math.hypot(re, im)) * 1e-10;
      const maximum = Math.max(...differences.map(Math.abs));
      return { count: 3, maximum, tolerance, match: maximum <= tolerance, vector: Math.hypot(...differences.slice(0, 2)) };
    }
    if (run.script === 'explore_prime_waves') {
      if (params.maxX !== 60 || params.points !== 1200 || !m.waves?.length) return null;
      // The Python summary reports six decimal places.
      tolerance = 5.00001e-7;
      for (const { k, rmse, maxAbsError } of m.waves) {
        if (!Number.isInteger(k) || k < 0 || k > gammas.length || !params.ks?.includes(k)) return null;
        const wave = table.wave(k);
        deltas.push(wave.rms - rmse, wave.worst - maxAbsError);
      }
    } else if (run.script === 'zero_spacing') {
      if (params.first < 1 || params.last > gammas.length || m.spacings?.length !== params.last - params.first) return null;
      for (const [i, gap] of m.spacings.entries()) deltas.push(table.gaps[params.first - 1 + i] - gap);
    } else if (run.script === 'zero_calculator') {
      if (!m.heights?.length || m.heights.length !== m.count) return null;
      for (const { index, height } of m.heights) {
        if (index < 1 || index > gammas.length) return null;
        deltas.push(gammas[index - 1] - Number(height));
      }
    }
    if (!deltas.length || !deltas.every(Number.isFinite)) return null;
    const maximum = Math.max(...deltas.map(Math.abs));
    return { count: deltas.length, maximum, tolerance, match: maximum <= tolerance };
  }
  function comparisonText(sample) {
    const tolerance = sample.tolerance.toExponential(4);
    return [
      uiText('building.auditSpot', sample.count, sample.maximum.toExponential(5)),
      ...(sample.vector == null ? [uiText('building.auditTolerance', tolerance)] : [
        uiText('building.auditVector', sample.vector.toExponential(5)),
        uiText('building.auditZetaLimit', tolerance), uiText('building.auditZeta')
      ])
    ];
  }
  function pairLines(record) {
    if (!record?.other) return [];
    const pair = record.comparison;
    if (!pair) return [uiText('building.auditNotAll')];
    if (!pair.sameScript) return [uiText('building.auditNoCompare')];
    return [[uiText('building.auditSource'), verdict(pair.inputsMatch)],
      [uiText('building.auditParameters'), verdict(pair.parametersMatch)],
      [uiText('building.auditNumbers'), verdict(pair.metricsMatch)]].map(parts => parts.join(' · '));
  }
  function create(ctx, table, gammas) {
    const { button, el, dropdown, date, details, stats, refresh } = ctx;
    let a = '', b = '', chosen = '', receipt = null, pending = false, fault = false, serial = 0;
    const pictures = () => ctx.bridgeConnected() ? window.ClassroomLightTable.candidates(receipt) : [];
    const openLightTable = () => ctx.lightTable.open(pictures());
    const visible = () => ctx.isOpen('replicate');
    const cards = () => {
      const seen = new Set();
      return ctx.boardCards().filter(card => {
        if (!card.runId || seen.has(card.runId)) return false;
        seen.add(card.runId);
        return true;
      });
    };
    const plans = () => ctx.dossier.list().filter(entry => entry.type === 'plan' && entry.data?.script);
    const plan = () => chosen && plans().find(row => row.id === chosen) || null;
    function select(first, second = '') {
      serial++;
      a = first;
      b = second;
      fault = pending = false;
      receipt = null;
    }
    function selected() {
      const list = cards();
      if (a && !list.some(card => card.runId === a)) select('');
      if (b && !list.some(card => card.runId === b)) select(a);
      if (!a) a = list[0]?.runId || '';
      return list;
    }
    async function check() {
      if (pending || !ctx.bridgeConnected() || !a) return;
      pending = true;
      receipt = null;
      fault = false;
      const generation = ++serial;
      refresh();
      try {
        const output = await ctx.post('verify', { runId: a, ...(b ? { compare: b } : {}), lang: window.ClassroomI18n.locale });
        if (generation !== serial) return;
        if (output.runId !== a || (b && output.other?.runId !== b) || !Array.isArray(output.files)) throw new Error('mismatch');
        receipt = output;
      } catch { if (generation === serial) fault = true; }
      finally {
        if (generation === serial) {
          pending = false;
          if (visible()) refresh();
          else if (ctx.onFloor(3)) ctx.updateScene();
        }
      }
    }
    function makeEntry() {
      const records = [receipt, receipt?.other].filter(Boolean);
      const selectedPlan = plan();
      const notes = [];
      const inputs = records.map(run => {
        const sample = compareSample(run, table, gammas);
        notes.push([run.runId, run.script, run.ok ? uiText('building.verifyOk', run.files.length) : uiText('building.verifyMismatch')].filter(Boolean).join(' · '));
        if (sample) notes.push([...comparisonText(sample), verdict(sample.match)].join(' · '));
        return { id: run.runId, script: run.script, parameters: run.parameters, sha256: run.recordSha256 };
      });
      notes.push(...pairLines(receipt));
      const diff = planDiff(selectedPlan, receipt);
      if (diff) notes.push(diff.length ? uiText('building.auditDelta', diff.join(', ')) : uiText('building.auditMatch'));
      return {
        type: 'result', title: uiText('building.auditLabel', records.map(v => v.script || v.runId).join(' / ')),
        source: uiText('building.auditSnapshot', receipt.checkedAt),
        params: { inputs, plan: diff && { script: selectedPlan.data.script, parameters: selectedPlan.params } },
        summary: notes.join('\n'), note: uiText('building.auditClarify'), data: { check: receipt }
      };
    }

    function measure(parent, run) {
      const m = run.measurements;
      if (!m) { el(parent, 'p', 'bu-meta', uiText('building.auditNoOutput')); return; }
      if (m.waves) {
        for (const row of m.waves) el(parent, 'p', 'bu-readout', uiText('building.auditK', row.k, row.rmse, row.maxAbsError));
      } else if (m.heights) {
        el(parent, 'p', '', uiText('building.auditZero', m.count));
        const out = details(parent, uiText('building.auditLook'), 'heights-' + run.runId);
        if (m.count > m.heights.length) el(out, 'p', 'bu-meta', uiText('building.auditTruncated', m.heights.length));
        el(out, 'pre', '', m.heights.map(v => 'γ' + v.index + ' = ' + v.height).join('\n'));
      } else if (m.spacings) {
        stats(parent, [[uiText('building.auditMean'), m.mean.toFixed(6)], [uiText('building.auditLow'), m.min.toFixed(6)],
          [uiText('building.auditHigh'), m.max.toFixed(6)]]).classList.add('is-numeric');
      } else if (m.absZeta != null) {
        el(parent, 'p', '', [uiText('building.auditMap'), 'σ = ' + m.sigma, 't = ' + m.t, '|ζ| ≈ ' + m.absZeta.toPrecision(7)].join(' · '));
        el(parent, 'p', 'bu-meta', uiText('building.auditWindow'));
      } else el(parent, 'pre', '', Object.entries(m).map(([key, val]) => key + ' = ' + val).join('\n'));
      const probe = compareSample(run, table, gammas);
      el(parent, 'h4', '', uiText('building.auditProbe'));
      if (probe) {
        for (const text of comparisonText(probe)) el(parent, 'p', 'bu-meta', text);
        el(parent, 'span', 'bu-badge' + (probe.match ? '' : ' bu-warn'), verdict(probe.match));
      } else el(parent, 'p', 'bu-meta', uiText('building.auditGridSkip'));
    }
    function displayRecord(parent, record, nth) {
      const block = el(parent, 'article', 'bu-entry bu-audit');
      el(block, 'h4', '', [nth, record.script].filter(Boolean).join(' · '));
      el(block, 'code', 'bu-mono', record.runId);
      const title = record.ok ? uiText('building.verifyOk', record.files.length) : uiText('building.verifyMismatch');
      el(block, 'p', record.ok ? 'bu-status' : 'bu-error', title);
      if (record.ok) {
        el(block, 'p', 'bu-meta', date(record.completedAt));
        el(block, 'p', 'bu-mono', Object.entries(record.parameters || {}).map(([key, v]) => key + '=' + v).join('  '));
        measure(block, record);
      }
      const files = details(block, uiText('building.auditFiles'), 'files-' + record.runId);
      for (const file of record.files) el(files, 'p', 'bu-mono', (file.match ? '✓ ' : '× ') + file.path);
      if (record.versions) el(files, 'p', 'bu-meta', Object.entries(record.versions).map(v => v.join(' ')).join(' · '));
      if (record.recordSha256) el(files, 'p', 'bu-mono', 'record.json · SHA-256 ' + record.recordSha256);
    }
    function drawReceipt(parent) {
      const summary = el(parent, 'div', 'bu-card is-tinted');
      summary.id = 'auditReceipt';
      summary.setAttribute('role', 'status');
      el(summary, 'h4', '', uiText('building.auditSnapshot', date(receipt.checkedAt)));
      const pair = receipt.comparison;
      if (pair?.sameScript) {
        stats(summary, [[uiText('building.auditSource'), verdict(pair.inputsMatch)],
          [uiText('building.auditParameters'), verdict(pair.parametersMatch)],
          [uiText('building.auditNumbers'), verdict(pair.metricsMatch)]]);
        el(summary, 'p', 'bu-meta', uiText('building.auditByte', pair.files.filter(file => file.match).length, pair.files.length));
      } else for (const text of pairLines(receipt)) el(summary, 'p', 'bu-note', text);
      if (pictures().length) {
        const bar = el(summary, 'div', 'bu-actions');
        button(bar, uiText('building.plateOpen'), openLightTable, 'bu-primary').id = 'auditFigures';
      }
      if (receipt.ok && plans().length) {
        const options = [['', uiText('building.auditSkip')], ...plans().map(row => [row.id, row.title + ' · ' + date(row.createdAt)])];
        if (!plan()) chosen = '';
        dropdown(summary, uiText('building.auditPlan'), 'auditPlan', options, chosen, id => { chosen = id; refresh(); });
        const selectedPlan = plan(), diff = planDiff(selectedPlan, receipt);
        if (diff) {
          el(summary, 'p', diff.length ? 'bu-note' : 'bu-status', diff.length ? uiText('building.auditDelta', diff.join(', ')) : uiText('building.auditMatch'));
          el(summary, 'p', 'bu-meta', uiText('building.auditPlanDetail'));
          el(summary, 'p', 'bu-mono', selectedPlan.data.script + ' ' + JSON.stringify(selectedPlan.params));
          const spot = !diff.length && window.ClassroomLocation.forEntry(selectedPlan);
          if (spot) button(summary, uiText('building.auditPosition'), () => ctx.go(spot)).id = 'auditSample';
        }
      }
      displayRecord(parent, receipt, uiText('building.auditA'));
      if (receipt.other) displayRecord(parent, receipt.other, uiText('building.auditB'));
      el(parent, 'p', 'bu-note', uiText('building.auditClarify'));
      const row = el(parent, 'div', 'bu-actions');
      button(row, uiText('building.auditSave'), () => ctx.save(makeEntry()), 'bu-primary').id = 'auditSave';
      button(row, uiText('building.auditAsk'), () => ctx.openBrief(makeEntry())).id = 'auditBrief';
    }
    function render(parent) {
      const list = selected();
      el(parent, 'p', 'bu-lead', uiText('building.auditLead'));
      if (!ctx.bridgeConnected()) el(parent, 'p', 'bu-note', uiText('building.auditNeedsBridge'));
      if (!list.length) {
        el(parent, 'p', '', uiText('building.auditEmpty'));
        const actions = el(parent, 'div', 'bu-actions');
        button(actions, uiText('building.experiments'), () => ctx.go('experiments'), 'bu-primary');
        button(actions, uiText('building.brief'), () => ctx.go('brief'));
        return;
      }
      const options = list.map(v => [v.runId, v.runId.slice(4,12) + ' · ' + v.title]);
      const first = dropdown(parent, uiText('building.auditA'), 'auditA', options, a, id => {
        select(id, b === id ? '' : b); refresh();
      });
      first.disabled = pending;
      first.title = uiText('building.auditPickCard');
      if (list.length > 1) dropdown(parent, uiText('building.auditB'), 'auditB',
        [['', uiText('building.auditPick')], ...options.filter(([id]) => id !== a)],
        b, id => { select(a, id); refresh(); }).disabled = pending;
      const row = el(parent, 'div', 'bu-actions');
      const verify = button(row, pending ? uiText('building.checking') :
        (b ? uiText('building.auditPair') : uiText('building.auditCheck')), check, 'bu-primary');
      verify.id = 'auditGo';
      verify.title = uiText('building.auditGo');
      verify.disabled = pending || !ctx.bridgeConnected();
      button(row, uiText('building.replies'), () => ctx.showReplies(), 'bu-subtle');
      if (fault) el(parent, 'p', 'bu-error', uiText('building.verifyGone')).setAttribute('role', 'alert');
      if (receipt) drawReceipt(parent);
      else el(parent, 'p', 'bu-meta', uiText('building.verifyLimits'));
    }
    function scene() {
      const list = selected();
      const status = row => row ? row.ok : null;
      return {
        runs: list.length, auditState: pending ? uiText('building.checking') : receipt ?
          uiText('building.auditSnapshot', date(receipt.checkedAt)) : fault ? uiText('building.verifyGone') :
          list.length ? uiText('building.auditWaiting') : uiText('building.auditStep'),
        auditPlots: pictures().length,
        auditResults: [status(receipt), status(receipt?.other)],
        auditChecks: receipt?.comparison?.sameScript ? [receipt.comparison.inputsMatch, receipt.comparison.parametersMatch, receipt.comparison.metricsMatch] : [],
        auditIds: [a,b].map(id => id ? id.slice(4,12) : '—')
      };
    }
    return {
      render, scene, select, check, openLightTable,
      changed() {
        if (!ctx.bridgeConnected() && pending) { pending = false; fault = true; serial++; }
        if (visible()) refresh();
        else if (ctx.onFloor(3)) ctx.updateScene();
      }
    };
  }
  window.ClassroomReplicate = Object.freeze({ create, compareSample, planDiff });
})();
