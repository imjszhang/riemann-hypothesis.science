/* Both the 3D apparatus and its controls read these finite samples. The
 * starter scripts are separate runs with separate provenance and evidence. */
(() => {
  'use strict';
  const i18n = window.ClassroomI18n;
  const { t: uiText } = i18n;
  const maxX = 60, points = 1200;
  const maxBars = 13;
  const six = x => x.toFixed(6);
  const clamp = (x, lo, hi) => Math.min(Math.max(x, lo), hi);
  function samples(gammas, math) {
    // Match the grid and endpoint convention in explore_prime_waves.py.
    const xs = Float64Array.from({ length: points }, (_, i) => 2.05 + (maxX - 2.05) * i / (points - 1));
    const { psi } = math.computePsiExact(xs, maxX);
    const gaps = math.normalizedSpacings(gammas);
    const cache = new Map();
    function wave(k) {
      if (!cache.has(k)) {
        const sum = math.computePsiExplicit(xs, gammas, k);
        const diff = sum.map((v, i) => v - psi[i]);
        const worst = Math.max(...diff.map(Math.abs));
        const rms = math.rmse(psi, sum);
        // Keep the working traces bounded even during a long slider drag.
        if (cache.size >= 5) cache.delete(cache.keys().next().value);
        cache.set(k, { xs, psi, sum, diff, rms, worst, k });
      }
      return cache.get(k);
    }
    function pair(index, visibleFrom) {
      const n = clamp(index, 1, gaps.length);
      const start = visibleFrom && n >= visibleFrom && n < visibleFrom + maxBars
        ? visibleFrom : clamp(n - 6, 1, gaps.length - maxBars + 1);
      const a = gammas[n - 1], b = gammas[n];
      return { n, a, b, gap: b - a, normalized: gaps[n - 1], start, slice: gaps.slice(start - 1, start - 1 + maxBars) };
    }
    return { gaps, pair, wave, min: 1 + gaps.indexOf(Math.min(...gaps)), max: 1 + gaps.indexOf(Math.max(...gaps)) };
  }
  function sampleAt(wave, reference, i) {
    if (!Number.isInteger(i) || i < 0 || i >= wave.xs.length) return null;
    return {
      index: i + 1, x: wave.xs[i], psi: wave.psi[i], sum: wave.sum[i],
      difference: wave.diff[i], referenceDifference: reference.diff[i],
      step: i > 0 && wave.psi[i] > wave.psi[i - 1]
    };
  }
  function pointText(sample, k, ref) {
    if (!sample) return '';
    const s = sample;
    const reading = uiText('building.probeLine', six(s.x), six(s.psi), k, six(s.sum), six(s.difference));
    return k === ref ? reading : reading + ' ' + uiText('building.probeRef', ref, six(s.referenceDifference));
  }
  function waveIndex(fraction) {
    return clamp(Math.round((fraction * 720 - 54) * (points - 1) / (720 - 54 - 25)), 0, points - 1);
  }
  function sampleCsv(wave, ref) {
    const rows = ['index,x,psi,k,sum,difference,reference_k,reference_sum,reference_difference'];
    for (let i = 0; i < wave.xs.length; i++) {
      rows.push([i + 1, wave.xs[i], wave.psi[i], wave.k, wave.sum[i], wave.diff[i], ref.k, ref.sum[i], ref.diff[i]].join(','));
    }
    return rows.join('\r\n') + '\r\n';
  }
  function gapCsv(table) {
    const rows = ['index,gamma_n,gamma_next,raw_gap,normalized_gap'];
    for (let i = 1; i <= table.gaps.length; i++) {
      const { n, a, b, gap, normalized } = table.pair(i);
      rows.push([n, a, b, gap, normalized].join(','));
    }
    return rows.join('\r\n') + '\r\n';
  }
  function wavePlot(g, w, h, wave, ref = null, probe = null) {
    const { psi, sum, diff, k } = wave;
    const scale = w / 720, left = 54 * scale, right = w - 25 * scale;
    const xAt = i => left + i * (right - left) / (psi.length - 1);
    const yAt = v => h * (.606 - v / 110);
    const mid = h * .783;
    const peak = Math.max(2, Math.ceil(Math.max(wave.worst, ref?.worst || 0)));
    const errorY = v => mid - v / peak * .123 * h;
    g.fillStyle = '#102e35';
    g.fillRect(0, 0, w, h);
    g.font = `500 ${20 * scale}px system-ui, sans-serif`;
    g.lineJoin = 'round'; g.lineCap = 'round'; g.textAlign = 'right';
    g.fillStyle = '#c5d8ce';
    for (const value of [0, 20, 40, 60]) {
      const y = yAt(value);
      g.fillText(value, left - 9 * scale, y + 6 * scale);
      g.fillStyle = '#b0e7dc29';
      g.fillRect(left, y, right - left, scale);
      g.fillStyle = '#c5d8ce';
    }
    g.textAlign = 'center';
    for (const x of [10, 20, 30, 40, 50, 60]) {
      const px = left + (x - 2.05) * (right - left) / (maxX - 2.05);
      g.fillText(x, px, h - 9 * scale);
      g.fillStyle = '#b0e7dc29';
      g.fillRect(px, h * .059, scale, h * .864);
      g.fillStyle = '#c5d8ce';
    }
    g.fillText('x', left, h - 9 * scale);
    g.fillText('+' + peak, left / 2, errorY(peak) + 7 * scale);
    g.fillText('−' + peak, left / 2, errorY(-peak) + 4 * scale);
    g.fillStyle = '#708e88';
    g.fillRect(left, mid, right - left, scale);
    const trace = (values, y, color, weight, staircase = false) => {
      g.strokeStyle = color;
      g.lineWidth = scale * weight;
      g.beginPath();
      for (let i = 0; i < values.length; i++) {
        const x = xAt(i);
        if (staircase && i) g.lineTo(x, y(values[i - 1]));
        g.lineTo(x, y(values[i]));
      }
      g.stroke();
    };
    g.textAlign = 'left';
    for (const [label, x, c] of [['ψ(x)', 76, '#f4cb83'], ['K = ' + k, 166, '#61e6d1']]) {
      g.fillStyle = c;
      g.fillText(label, x * scale, h * .144);
    }
    trace(psi, yAt, '#f4cb83', 5, true);
    trace(sum, yAt, '#61e6d1', 2.6);
    if (ref && ref.k !== k) {
      g.fillStyle = '#f6a49b';
      g.fillText('K = ' + ref.k, 303 * scale, h * .144);
      trace(ref.diff, errorY, '#efa19abd', 1.9);
    }
    trace(diff, errorY, '#61e6d1', 2.6);
    if (probe != null) {
      const x = xAt(probe);
      g.save();
      g.strokeStyle = '#fff7dcbd'; g.lineWidth = 1.75 * scale;
      g.setLineDash([4 * scale, 3 * scale]);
      g.beginPath();
      g.moveTo(x, h * .172);
      g.lineTo(x, h * .907);
      g.stroke();
      const dot = (y, color) => {
        g.beginPath(); g.arc(x, y, 6 * scale, 0, 2 * Math.PI);
        g.fillStyle = color; g.fill();
        g.strokeStyle = '#092524'; g.setLineDash([]); g.stroke();
      };
      dot(yAt(psi[probe]), '#ffce72');
      dot(yAt(sum[probe]), '#74ffe4');
      if (ref && ref.k !== k) dot(errorY(ref.diff[probe]), '#f2aba3');
      dot(errorY(diff[probe]), '#74ffe4');
      g.restore();
    }
  }
  function gapPlot(g, w, h, sample, pair) {
    g.fillStyle = '#102e35';
    g.fillRect(0, 0, w, h);
    const top = 18, bottom = h - 48, x = i => 31 + i * (w - 56) / sample.gaps.length;
    const step = x(1) - x(0);
    const y = gap => bottom - gap * (bottom - top) / 2.5;
    g.font = '21px system-ui, sans-serif';
    g.fillStyle = '#21494e';
    g.fillRect(x(pair.start - 1), top, 13 * step, bottom - top);
    for (const v of [0, 1, 2]) {
      g.fillStyle = '#6b9d99';
      g.fillRect(x(0), y(v), w - 55, 1);
      g.fillStyle = '#d1e4db';
      g.fillText(v, 8, y(v) + 5);
    }
    sample.gaps.forEach((d, i) => {
      const selected = i === pair.n - 1;
      g.fillStyle = selected ? '#ffca63' : '#64c9b9';
      g.fillRect(x(i), y(d), step - 1.5, bottom - y(d));
      if (selected) {
        g.fillStyle = '#ffe1a5';
        g.beginPath();
        g.arc(x(i) + (step - 1.5) * .5, y(d), 7, 0, Math.PI * 2);
        g.fill();
      }
    });
    g.textAlign = 'center';
    g.fillStyle = '#d1e4db';
    for (const n of [1, 25, 50, 75, 99]) g.fillText(n, x(n - .5), h - 14);
  }

  const choices = {
    zero_calculator: { title: () => uiText('tools.zeros'), question: () => uiText('building.scriptZeros'), fields: ['first', 'last', 'dps'] },
    zero_spacing: { title: () => uiText('tools.spacing'), question: () => uiText('building.scriptGaps'), fields: ['first', 'last', 'bins', 'dps'] },
    zeta_value: { title: () => uiText('tools.zeta'), question: () => uiText('building.scriptZeta'), fields: ['sigma', 't', 'dps'] },
    explore_prime_waves: { title: () => uiText('tools.waves'), question: () => uiText('building.scriptWaves'), fields: ['maxX', 'ks'] },
    explore_critical_strip_map: { title: () => uiText('building.strip'), question: () => uiText('building.scriptMap'), fields: [] }
  };
  const fields = {
    first: [() => uiText('tools.firstZero'), 1, 5000],
    last: [() => uiText('tools.lastZero'), 1, 5000],
    bins: [() => uiText('tools.bins'), 5, 30],
    dps: [() => uiText('building.dps'), 10, 80],
    sigma: [() => 'σ', -5, 5, 'any'],
    t: [() => 't', -10000, 10000, 'any'],
    maxX: [() => uiText('building.maxX'), 10, 500],
    ks: [() => uiText('building.ks')]
  };
  // Build only literal flags and checked numeric values. Free text from
  // research notes, links or the Agent never becomes an executable command.
  function experiment(id, values) {
    if (!Object.hasOwn(choices, id)) throw new Error('unknown-experiment');
    const params = {}, flags = [];
    for (const key of choices[id].fields) {
      const [, min, max, step] = fields[key];
      const raw = String(values[key] ?? '').trim();
      if (key === 'ks') {
        const list = raw.split(/[,，]/).map(n => n.trim());
        if (list.length > 12 || !list.every(n => /^\d{1,3}$/.test(n) && Number(n) <= 100)) {
          return { error: uiText('building.ksError'), field: key };
        }
        params.ks = [...new Set(list.map(Number))].sort((a, b) => a - b).join(',');
      } else {
        const num = Number(raw);
        if (!raw || !Number.isFinite(num) || (step !== 'any' && !Number.isInteger(num)) || num < min || num > max) {
          return { error: uiText('building.studyError'), field: key };
        }
        params[key] = num;
      }
      flags.push('--' + (key === 'maxX' ? 'max-x' : key), params[key]);
    }
    if (id === 'zeta_value' && params.sigma === 1 && params.t === 0) {
      return { error: uiText('building.pole'), field: 'sigma' };
    }
    if (params.first != null) {
      const length = params.last - params.first + 1, min = id === 'zero_spacing' ? 6 : 1;
      if (length < min || length > 2000) return { error: uiText('building.indexError', min), field: 'last' };
    }
    const command = ['node', 'scripts/classroom-cli.mjs', 'run', id, ...flags, '--lang', i18n.locale].join(' ');
    return { id, params, command };
  }

  function create(ctx) {
    const { el, button, stats, store } = ctx;
    const { zeros100 } = ctx.context();
    const gammas = zeros100.map(z => z.gamma);
    const table = samples(gammas, window.ResearchTools.math);
    const review = window.ClassroomReplicate.create(ctx, table, gammas);
    let reference = store.get('waves') === 5 ? 1 : 5;
    let script = 'zero_spacing', linked = null, paint = null;
    const presets = {
      zero_calculator: { first: 1, last: 10, dps: 20 },
      zero_spacing: { first: 1, last: 20, bins: 10, dps: 15 },
      zeta_value: { sigma: .5, t: 14.134725, dps: 30 },
      explore_prime_waves: { maxX, ks: '1,5,20,100' },
      explore_critical_strip_map: {}
    };
    const terrain = window.ClassroomTerrain.create(ctx, gammas, observation => {
      const { sigma, t } = observation.params;
      script = 'zeta_value';
      presets[script] = { sigma, t, dps: 40 };
      linked = { id: 'terrain', script, values: { sigma, t }, observation };
      terrain.close();
      ctx.refresh(false);
    });
    let visibleFrom, probe = null;
    const getPair = () => {
      const pair = table.pair(store.get('zero'), visibleFrom);
      visibleFrom = pair.start;
      return pair;
    };
    const getWave = () => table.wave(store.get('waves'));
    function describeWave(wave) {
      const index = wave.diff.findIndex(v => Math.abs(v) === wave.worst);
      return { k: wave.k, rms: six(wave.rms), worst: six(wave.worst), at: six(wave.xs[index]) };
    }
    function observation(id) {
      if (id === 'zeros') {
        const { n, a, b, gap, normalized } = getPair();
        return {
          type: 'chart', title: uiText('building.pair', n, n + 1), source: uiText('building.studySource'),
          params: { first: n, last: n + 1 },
          summary: uiText('building.gapSummary', n, n + 1, a.toFixed(9), b.toFixed(9), six(gap), six(normalized)),
          data: { a, b, gap, normalized }, note: uiText('tools.spacingLimit')
        };
      }
      const a = describeWave(table.wave(reference)), b = describeWave(getWave());
      const sample = sampleAt(getWave(), table.wave(reference), probe);
      return {
        type: 'chart', title: uiText('building.waveTitle') + ' · K = ' + [a.k, b.k].join(', '),
        source: uiText('building.studySource'), params: { maxX, points, ks: [a.k, b.k], sample: sample?.index },
        summary: [...[a, b].map(v => uiText('building.waveReadout', v.k, v.rms, v.worst, v.at)),
          pointText(sample, b.k, a.k)].filter(Boolean).join('\n'),
        data: { reference: a, current: b, sample }, note: uiText('building.waveGrid') + ' ' + uiText('building.waveLimits')
      };
    }
    function design(id) {
      const { n } = getPair();
      const first = clamp(n - 5, 1, 89);
      script = id === 'zeros' ? 'zero_spacing' : 'explore_prime_waves';
      const values = id === 'zeros' ? { first, last: first + 11, bins: 8, dps: 20 }
        : { maxX, ks: [...new Set([reference, store.get('waves')])].sort((a, b) => a - b).join(',') };
      presets[script] = values;
      terrain.close();
      linked = { id, script, values: { ...values }, observation: observation(id) };
      ctx.go('experiments');
    }
    function studyText() {
      const { id, params, command, error } = experiment(script, presets[script]);
      if (error) return null;
      const base = choices[id];
      const fromDesk = linked && linked.script === id &&
        Object.keys(linked.values).every(key => String(params[key]) === String(linked.values[key]));
      const source = fromDesk ? linked.observation : null;
      const limit = ['zero_spacing', 'zero_calculator'].includes(id)
        ? uiText('building.scriptLimit') : uiText('building.finiteLimits');
      let question = base.question();
      if (source) {
        question = linked.id === 'terrain' ? uiText('building.terrainDesign') : linked.id === 'zeros'
          ? uiText('building.gapExperiment', source.params.first, source.params.last)
          : uiText('building.waveSummary', ...source.params.ks);
      }
      return {
        type: 'plan', title: base.title(), source: 'research/starters/' + id + '.py',
        params, summary: question, note: limit, evidenceStatus: ['project-not-run'],
        data: { script: id, command, observation: source }
      };
    }
    function controls(parent, id, label, min, max, value, callback) {
      const field = el(parent, 'label', 'bu-field bu-range');
      const row = el(field, 'span', 'bu-line');
      el(row, 'span', '', label);
      const output = el(row, 'b');
      const slider = el(field, 'input');
      slider.type = 'range';
      slider.id = id;
      slider.min = min;
      slider.max = max;
      slider.value = value;
      slider.addEventListener('input', () => callback(Number(slider.value)));
      return (v, title) => {
        slider.value = v;
        output.textContent = title || v;
        slider.setAttribute('aria-valuetext', String(title || v));
      };
    }
    function canvas(parent, height) {
      const surface = el(parent, 'canvas', 'bu-plot');
      // Plot on a logical 720-unit grid and keep high-DPI labels crisp.
      surface.width = 1440; surface.height = height * 2;
      surface.getContext('2d').scale(2, 2);
      surface.setAttribute('role', 'img');
      return surface;
    }
    function pointReader(panel, graph, fraction) {
      const move = i => {
        probe = i === null ? null : clamp(i, 0, points - 1);
        paint();
        ctx.updateScene();
      };
      const peak = () => {
        const wave = getWave();
        return wave.diff.findIndex(v => Math.abs(v) === wave.worst);
      };
      const nextRise = () => {
        const { psi } = getWave();
        const start = (probe ?? -1) + 1;
        for (let offset = 0; offset < points; offset++) {
          const i = (start + offset) % points;
          if (i && psi[i] > psi[i - 1]) { move(i); return; }
        }
      };
      graph.classList.add('is-probe');
      graph.addEventListener('click', e => move(waveIndex(fraction(e))));
      graph.addEventListener('pointermove', e => {
        if (e.buttons === 1 && e.pointerType === 'mouse' && waveIndex(fraction(e)) !== probe) move(waveIndex(fraction(e)));
      });
      const row = el(panel, 'div', 'bu-actions');
      const showPeak = button(row, uiText('building.wavePeak'), () => move(peak()));
      showPeak.id = 'wavePeak';
      const jump = button(row, uiText('building.waveJump'), nextRise);
      jump.id = 'waveJump';
      jump.title = uiText('building.probeJump');
      const clear = button(row, uiText('building.waveClear'), () => {
        move(null);
        showPeak.focus({ preventScroll: true });
      }, 'bu-subtle');
      const box = el(panel, 'div', 'bu-probe');
      const select = controls(box, 'labProbe', uiText('building.wavePoint'), 1, points, 1, v => move(v - 1));
      const readout = el(box, 'div', 'bu-probe-data');
      readout.setAttribute('aria-live', 'polite');
      const buttons = el(box, 'div', 'bu-actions');
      const prev = button(buttons, '‹ ' + uiText('building.waveProbePrevious'), () => move(probe - 1));
      const next = button(buttons, uiText('building.waveProbeNext') + ' ›', () => move(probe + 1));
      return (wave, ref) => {
        const sample = sampleAt(wave, ref, probe);
        box.hidden = clear.hidden = !sample;
        showPeak.setAttribute('aria-pressed', String(probe === peak()));
        if (!sample) return;
        select(sample.index, uiText('building.sampleAt', sample.index, points, six(sample.x)));
        readout.replaceChildren();
        stats(readout, [
          [uiText('building.probeExact'), six(sample.psi)],
          [uiText('building.probeSum'), six(sample.sum)],
          [uiText('building.waveSigned'), six(sample.difference)]
        ]).classList.add('is-numeric');
        if (ref.k !== wave.k) el(readout, 'p', 'bu-meta', uiText('building.probeRef', ref.k, six(sample.referenceDifference)));
        if (sample.step) el(readout, 'p', 'bu-meta', uiText('building.probeStep'));
        prev.disabled = probe === 0;
        next.disabled = probe === points - 1;
      };
    }
    function exercise(parent, id) {
      const zeros = id === 'zeros';
      el(parent, 'p', 'bu-lead', zeros ? uiText('building.zeroHint') : uiText('building.waveHint'));
      const w = 720, h = zeros ? 225 : 360;
      const graph = canvas(parent, h);
      const c = graph.getContext('2d');
      const fraction = e => {
        const box = graph.getBoundingClientRect();
        return (e.clientX - box.left) / box.width;
      };
      const description = el(parent, 'p', 'bu-meta');
      const current = el(parent, 'div');
      let relief;
      const set = n => store.set(zeros ? { zero: n } : { waves: n });
      if (zeros) {
        const range = controls(current, 'labPair', uiText('building.pick'), 1, table.gaps.length, getPair().n, set);
        const row = el(current, 'div', 'bu-actions');
        const prev = button(row, '‹ ' + uiText('building.previous'), () => set(getPair().n - 1));
        const next = button(row, uiText('building.next') + ' ›', () => set(getPair().n + 1));
        button(row, uiText('building.low'), () => set(table.min));
        button(row, uiText('building.high'), () => set(table.max));
        const summary = el(current, 'div');
        graph.classList.add('is-gap');
        graph.addEventListener('click', e => {
          const px = fraction(e) * w;
          set(clamp(1 + Math.floor((px - 31) * table.gaps.length / (w - 56)), 1, table.gaps.length));
        });
        paint = () => {
          const pair = getPair(), { n, a, b, gap, normalized } = pair;
          gapPlot(c, w, h, table, pair);
          graph.setAttribute('aria-label', uiText('building.gapsLabel', n));
          description.textContent = uiText('building.gapScaleLabel') + ' · ' + uiText('building.sampleSource');
          range(n, uiText('building.pair', n, n + 1));
          prev.disabled = n <= 1;
          next.disabled = n >= table.gaps.length;
          if (relief) relief.textContent = n <= 28 ? uiText('building.terrainHint') : uiText('building.terrainFirst');
          summary.replaceChildren();
          stats(summary, [
            [uiText('building.rawLabel', n), a.toFixed(8)], [uiText('building.rawLabel', n + 1), b.toFixed(8)],
            [uiText('building.gap'), six(gap)], [uiText('building.scaled'), six(normalized)]
          ]).classList.add('is-numeric', 'is-pair');
        };
      } else {
        const marker = pointReader(current, graph, fraction);
        const range = controls(current, 'labK', uiText('building.waveK'), 0, zeros100.length, store.get('waves'), set);
        const row = el(current, 'div', 'bu-actions');
        const example = button(row, uiText('building.waveExample'), () => {
          reference = 1;
          if (!store.set({ waves: 5 })) { paint(); ctx.updateScene(); }
        });
        const keep = button(row, '', () => { reference = store.get('waves'); paint(); ctx.updateScene(); });
        const summary = el(current, 'div');
        paint = () => {
          const wave = getWave(), ref = table.wave(reference), v = describeWave(wave);
          wavePlot(c, w, h, wave, ref, probe);
          marker(wave, ref);
          graph.setAttribute('aria-label', uiText('building.psiChart', wave.k));
          description.textContent = uiText('building.stepTrace') + ' ψ(x) · ' + uiText('building.sumTrace')
            + ' K · ' + uiText('building.errorTrace') + (wave.k === ref.k ? '' : ' · ' + uiText('building.referenceLegend'));
          range(wave.k);
          example.setAttribute('aria-pressed', String(reference === 1 && wave.k === 5));
          keep.textContent = uiText('building.baseline', wave.k);
          keep.disabled = reference === wave.k;
          example.title = uiText('building.compareErrors');
          if (wave.k !== ref.k) description.textContent += ' · ' + uiText('building.waveReference', ref.k);
          description.textContent += ' · ' + uiText('building.probeHint');
          summary.replaceChildren();
          stats(summary, [[uiText('building.rmse'), v.rms], [uiText('building.maxError'), v.worst]]);
          el(summary, 'p', 'bu-meta', uiText('building.peakAt', v.at));
          if (wave.k !== ref.k) {
            el(summary, 'p', '', uiText('building.waveDiff', ref.k, six(ref.rms), wave.k, v.rms));
            if (wave.rms < ref.rms && wave.worst > ref.worst) el(summary, 'p', 'bu-note', uiText('building.rmsVsPeak'));
          }
        };
      }
      el(parent, 'p', 'bu-meta bu-instrument-tip', zeros ? uiText('building.gapClick') : uiText('building.waveClick'));
      const actions = el(parent, 'div', 'bu-actions');
      button(actions, uiText('building.trySetup'), () => design(id), 'bu-primary');
      button(actions, uiText('building.save'), () => ctx.save(observation(id)));
      const details = el(parent, 'details');
      el(details, 'summary', '', uiText('tools.methods'));
      el(details, 'p', '', zeros ? uiText('building.gapsMethod') : uiText('building.waveGrid'));
      if (!zeros) el(details, 'p', '', uiText('tools.wavesMethod'));
      const data = el(details, 'details');
      el(data, 'summary', '', uiText('building.chartDetails'));
      const readout = el(data, 'p', 'bu-readout');
      const redraw = paint;
      paint = () => {
        redraw();
        readout.textContent = observation(id).summary;
      };
      paint();
      button(details, uiText('building.copyObservation'), () => {
        const obs = observation(id);
        ctx.copy([obs.source, obs.summary, obs.note].join('\n'), uiText('building.copyNumbers'));
      }, 'bu-subtle');
      button(details, uiText('building.exportData'), () => {
        const file = zeros ? 'browser-gaps-1-100' : 'browser-psi-K' + getWave().k + '-vs-' + reference;
        ctx.download(file + '.csv', zeros ? gapCsv(table) : sampleCsv(getWave(), table.wave(reference)), 'text/csv;charset=utf-8');
      }, 'bu-subtle').id = 'labSamples';
      el(details, 'p', 'bu-meta', uiText('building.sampleCsv'));
      el(parent, 'p', 'bu-note', zeros ? uiText('tools.spacingLimit') : uiText('building.waveLimits'));
      if (zeros) {
        const anchor = getPair().n;
        relief = button(parent, '', () => {
          const n = getPair().n;
          ctx.go({ target: 'terrain', focus: { anchor: n <= 28 ? n : 1 } });
        });
        relief.id = 'zeroTerrain';
        relief.textContent = anchor <= 28 ? uiText('building.terrainHint') : uiText('building.terrainFirst');
      }
      if (zeros) button(parent, uiText('building.claimLab'), () =>
        ctx.go({ target: 'claims', focus: { claim: 'claim:finite-not-proof' } }), 'bu-subtle').id = 'finiteLab';
    }

    function setup(parent) {
      paint = null;
      if (terrain.toolbar(parent)) return;
      el(parent, 'p', 'bu-lead', uiText('building.rerun'));
      ctx.dropdown(parent, uiText('building.scriptChoice'), 'labScript',
        Object.entries(choices).map(([id, config]) => [id, config.title()]), script, id => {
          script = id;
          ctx.refresh();
        });
      const values = presets[script], controls = new Map();
      el(parent, 'p', 'bu-meta', uiText('building.scriptPlan'));
      el(parent, 'p', 'bu-meta bu-instrument-tip', uiText('building.scriptClick'));
      const method = el(parent, 'p', '', choices[script].question());
      const form = el(parent, 'div', 'bu-parameters');
      for (const key of choices[script].fields) {
        const [label, min, max, step = 1] = fields[key];
        const row = el(form, 'label', 'bu-field');
        el(row, 'span', '', label());
        const input = el(row, 'input');
        input.type = key === 'ks' ? 'text' : 'number';
        if (key !== 'ks') {
          input.min = min;
          input.max = max;
          input.step = step;
          el(row, 'small', '', min + ' – ' + max);
        } else { input.maxLength = 60; }
        input.value = values[key];
        input.id = 'lab-' + key;
        input.addEventListener('input', () => {
          values[key] = input.value;
          sync();
          ctx.changed();
        });
        controls.set(key, input);
      }
      const caution = el(parent, 'p', 'bu-meta');
      const error = el(parent, 'p', 'bu-error');
      error.id = 'labError'; error.setAttribute('role', 'alert');
      const prior = el(parent, 'div', 'bu-note');
      const command = el(parent, 'pre');
      command.id = 'labCommand';
      command.setAttribute('aria-label', uiText('building.scriptPlan'));
      const actions = el(parent, 'div', 'bu-actions');
      const draft = button(actions, uiText('building.draft'), () => {
        const entry = studyText();
        if (entry) ctx.openBrief(entry);
      }, 'bu-primary');
      const copy = button(actions, uiText('building.copyCmd'), () => {
        const entry = studyText();
        if (entry) ctx.copy(entry.data.command, uiText('building.copiedCmd'));
      });
      const save = button(actions, uiText('building.save'), () => {
        const entry = studyText();
        if (entry) ctx.save(entry);
      });
      const note = el(parent, 'p', 'bu-note');
      button(el(parent, 'div', 'bu-actions'), uiText('building.replicate'), () => ctx.go('replicate'));
      function sync() {
        const result = experiment(script, values);
        const entry = studyText();
        for (const [key, input] of controls) {
          input.setAttribute('aria-invalid', String(result.field === key));
          if (result.field === key) input.setAttribute('aria-describedby', 'labError');
          else input.removeAttribute('aria-describedby');
        }
        caution.hidden = !controls.has('dps');
        caution.textContent = uiText('building.maxDps') + ' ' + uiText('building.longRun');
        copy.disabled = draft.disabled = save.disabled = !entry;
        error.hidden = !!entry;
        error.textContent = result.error || '';
        command.hidden = note.hidden = !entry;
        command.textContent = result.command || '';
        note.textContent = entry?.note || '';
        const obs = entry?.data.observation;
        method.textContent = entry?.summary || choices[script].question();
        prior.hidden = !obs;
        prior.replaceChildren();
        if (obs) {
          el(prior, 'strong', '', uiText('building.setupContext'));
          el(prior, 'p', '', obs.summary);
        }
      }
      sync();
    }
    function render(id, parent) {
      if (id === 'replicate') { paint = null; review.render(parent); }
      else if (id === 'experiments') setup(parent);
      else exercise(parent, id);
    }
    store.subscribe((_, changes) => {
      if (!ctx.onFloor(3) || !('zero' in changes || 'waves' in changes)) return;
      if (ctx.isOpen('zeros') || ctx.isOpen('waves')) paint?.();
      ctx.updateScene();
    });
    function interact({ target, control, value }) {
      if (control?.startsWith('terrain')) return terrain.interact(control, value);
      if (control === 'auditPlots' && ctx.isOpen('replicate')) {
        review.openLightTable();
        return true;
      }
      if (control === 'auditCheck' && ctx.isOpen('replicate')) {
        if (!review.scene().runs) ctx.go('experiments');
        else review.check();
        return true;
      }
      if (control === 'pair') store.set({ zero: clamp(getPair().start + value, 1, table.gaps.length) });
      else if (control === 'probe' && Number.isFinite(value)) {
        probe = waveIndex(value);
        paint?.();
        ctx.updateScene();
      }
      else if (control === 'wave') store.set({ waves: clamp(store.get('waves') + value, 0, 100) });
      else if (control === 'script') {
        const ids = Object.keys(choices);
        script = ids[(ids.indexOf(script) + value + ids.length) % ids.length];
        ctx.refresh();
      } else return false;
      if (!ctx.isOpen(target)) ctx.go(target);
      return true;
    }
    function scene() {
      const pair = getPair(), wave = getWave();
      return {
        ...review.scene(), pair, wave, reference: table.wave(reference), probe, script, terrain: terrain.scene(),
        setupLabel: choices[script].title(), scriptIndex: 1 + Object.keys(choices).indexOf(script)
      };
    }
    function state(id) {
      if (id === 'replicate') return { linkedRuns: review.scene().runs };
      if (id === 'experiments') {
        if (terrain.active()) return { view: 'terrain', terrain: terrain.state(), method: 'browser-euler-maclaurin' };
        const plan = experiment(script, presets[script]);
        return { script, parameters: plan.params || null, valid: !plan.error };
      }
      const { n, a, b, gap, normalized } = getPair();
      return {
        pair: { index: n, heights: [a, b], gap, normalized },
        waves: { ...describeWave(getWave()), reference, points, maxX, sample: sampleAt(getWave(), table.wave(reference), probe) },
        method: 'browser-stored-heights'
      };
    }
    return {
      render, interact, scene, state, selectRun: review.select, boardChanged: review.changed, bridgeChanged: review.changed,
      // Reconstruct the public plot without moving the laboratory or using
      // annotations. A projection is labelled as a fresh browser rendering.
      illustrate(canvas, location) {
        const { focus, target } = location;
        const g = canvas.getContext('2d');
        if (target === 'experiments' && focus.view === 'terrain') terrain.illustrate(canvas, focus);
        else if (target === 'waves') {
          wavePlot(g, canvas.width, canvas.height, table.wave(focus.k), table.wave(focus.ref),
            focus.sample == null ? null : focus.sample - 1);
        } else if (target === 'zeros') {
          g.scale(canvas.width / 720, canvas.height / 356);
          gapPlot(g, 720, 356, table, table.pair(focus.pair));
        }
      },
      locate(id, focus) {
        if (id === 'waves') {
          if (focus.ref != null) reference = focus.ref;
          probe = focus.sample == null ? null : focus.sample - 1;
          if (focus.k != null) store.set({ waves: focus.k });
        } else if (id === 'zeros') {
          visibleFrom = undefined;
          store.set({ zero: focus.pair });
        } else if (id === 'experiments') {
          terrain.locate(focus);
          if (focus.script) script = focus.script;
        }
        return true;
      },
      tipMaterial(id) {
        if (id === 'experiments') return terrain.active() ? terrain.measure() : studyText();
        if (id === 'waves' || id === 'zeros') return observation(id);
        return null;
      }
    };
  }
  window.ClassroomLaboratory = Object.freeze({ create, samples, experiment, wavePlot, sampleAt, waveIndex, sampleCsv, gapCsv });
})();
