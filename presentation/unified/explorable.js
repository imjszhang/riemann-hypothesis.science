/* Offline teaching widgets. The wave and spacing plots share the embedded zero
 * table, while the timeline and quiz describe the scope of the cited claims. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const TWO_PI = Math.PI * 2;
  const LOG_TWO_PI = Math.log(TWO_PI);

  const el = (tag, text, parent, className) => {
    const node = document.createElement(tag);
    if (text !== null && text !== undefined) node.textContent = String(text);
    if (className) node.className = className;
    parent?.append(node);
    return node;
  };
  const svgEl = (tag, attrs = {}, parent = null) => {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    parent?.append(node);
    return node;
  };

  // ── Pure Mathematical Helpers (mirroring research/starters/explore_prime_waves.py) ──
  function extractZeros(data) {
    const raw = data?.mathData?.zeros;
    if (!Array.isArray(raw) || !raw.length) return [];
    const parsed = [];
    for (const row of raw) {
      if (!Array.isArray(row) || row.length < 2) continue;
      const index = Number(row[0]);
      const gamma = Number(row[1]);
      if (Number.isFinite(index) && Number.isFinite(gamma) && gamma > 0) {
        parsed.push({ index, gamma, rawHeight: String(row[1]) });
      }
    }
    parsed.sort((a, b) => a.index - b.index);
    return parsed;
  }

  function sievePrimes(limit) {
    const n = Math.floor(Number(limit) || 0);
    if (n < 2) return [];
    const flags = new Uint8Array(n + 1);
    flags.fill(1, 2);
    for (let p = 2; p * p <= n; p++) {
      if (!flags[p]) continue;
      for (let m = p * p; m <= n; m += p) flags[m] = 0;
    }
    const out = [];
    for (let i = 2; i <= n; i++) if (flags[i]) out.push(i);
    return out;
  }

  function buildGrid(maxX, points = 420) {
    const xs = new Float64Array(points);
    const start = 2.04;
    const span = Math.max(1, maxX - start);
    for (let i = 0; i < points; i++) xs[i] = start + (span * i) / (points - 1);
    return xs;
  }

  function computeExactPsi(xs, maxX) {
    const primes = sievePrimes(maxX);
    const jumps = [];
    for (const p of primes) {
      const lp = Math.log(p);
      for (let pk = p; pk <= maxX; pk *= p) jumps.push([pk, lp]);
    }
    jumps.sort((a, b) => a[0] - b[0]);
    const psi = new Float64Array(xs.length);
    let acc = 0;
    let j = 0;
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i];
      while (j < jumps.length && jumps[j][0] <= x) {
        acc += jumps[j][1];
        j++;
      }
      psi[i] = acc;
    }
    return { psi, primes };
  }

  function computeExplicitPsi(xs, gammas, k, counterfactualSigma = 0.5) {
    const count = Math.max(0, Math.min(Math.floor(k), gammas.length));
    const sigma = Math.max(0.5, Math.min(0.95, Number(counterfactualSigma) || 0.5));
    const hasCounterfactual = sigma > 0.5005 && gammas.length > 0;
    const g1 = gammas[0] || 0;
    const approx = new Float64Array(xs.length);
    const cf = hasCounterfactual ? new Float64Array(xs.length) : null;
    const g1DenomHalf = 0.25 + g1 * g1;
    const g1DenomCf = sigma * sigma + g1 * g1;
    let cfMaxDeviation = 0;

    for (let i = 0; i < xs.length; i++) {
      const x = xs[i];
      const lx = Math.log(x);
      const sx = Math.sqrt(x);
      const base = x - LOG_TWO_PI - 0.5 * Math.log(1 - 1 / (x * x));
      let wave = 0;
      let firstTermHalf = 0;
      for (let m = 0; m < count; m++) {
        const g = gammas[m];
        const th = g * lx;
        const term = (2 * sx * (0.5 * Math.cos(th) + g * Math.sin(th))) / (0.25 + g * g);
        wave += term;
        if (m === 0) firstTermHalf = term;
      }
      const val = base - wave;
      approx[i] = val;
      if (hasCounterfactual) {
        const th1 = g1 * lx;
        const shiftedTerm = (2 * Math.pow(x, sigma) * (sigma * Math.cos(th1) + g1 * Math.sin(th1))) / g1DenomCf;
        const delta = count > 0 ? -(shiftedTerm - firstTermHalf) : -shiftedTerm;
        cf[i] = val + delta;
        const absD = Math.abs(delta);
        if (absD > cfMaxDeviation) cfMaxDeviation = absD;
      }
    }

    const maxX = xs.length ? xs[xs.length - 1] : 60;
    const cfAmplitudeRatio = hasCounterfactual
      ? (Math.pow(maxX, sigma) / Math.sqrt(g1DenomCf)) / (Math.sqrt(maxX) / Math.sqrt(g1DenomHalf))
      : 1;

    return { approx, cf, count, sigma, hasCounterfactual, cfAmplitudeRatio, cfMaxDeviation, exceedsSevenEighths: sigma > 0.875 };
  }

  function computeRmse(a, b) {
    if (!a.length || a.length !== b.length) return 0;
    let sum = 0;
    for (let i = 0; i < a.length; i++) {
      const d = a[i] - b[i];
      sum += d * d;
    }
    return Math.sqrt(sum / a.length);
  }

  // ── Widget A: Prime Waves & Counterfactual Lab ──
  function renderPrimeWaveLab(container, { data, compact = false, initialK = 20, initialMaxX = 60, quickDetune = false, onZeroCountChange = null, initialSigma = 0.5, onStateChange = null, bindState = null } = {}) {
    const zeros = extractZeros(data);
    if (!zeros.length) return false;
    const gammas = zeros.map(z => z.gamma);
    const maxK = gammas.length;
    const state = {
      maxX: initialMaxX === 100 ? 100 : 60,
      k: Math.max(0, Math.min(maxK, initialK)),
      sigma: Math.max(0.5, Math.min(0.95, Number(initialSigma) || 0.5))
    };
    const gridCache = new Map();
    const getGridData = maxX => {
      if (!gridCache.has(maxX)) {
        const xs = buildGrid(maxX, compact ? 380 : 540);
        const { psi, primes } = computeExactPsi(xs, maxX);
        gridCache.set(maxX, { xs, psi, primes });
      }
      return gridCache.get(maxX);
    };

    const card = el('section', null, container, compact ? 'expl-card is-compact' : 'expl-card');
    card.dataset.explWidget = 'prime-wave';
    card.dataset.zeroCount = String(maxK);
    card.dataset.firstZero = zeros[0].rawHeight;
    card.dataset.lastZero = zeros[maxK - 1].rawHeight;

    const head = el('div', null, card, 'expl-head');
    const headText = el('div', null, head);
    el('div', compact ? uiText('explore.try') : uiText('explore.lab'), headText, 'eyebrow');
    el('h3', compact ? uiText('explore.waveTitle') : uiText('explore.waveLab'), headText, 'expl-title');
    const rangeGroup = el('div', null, head, 'expl-pills');
    const rangeBtns = [60, 100].map(mx => {
      const b = el('button', `x ≤ ${mx}`, rangeGroup);
      b.type = 'button';
      b.dataset.explMaxX = String(mx);
      b.setAttribute('aria-pressed', String(state.maxX === mx));
      b.addEventListener('click', () => {
        state.maxX = mx;
        rangeBtns.forEach(x => x.setAttribute('aria-pressed', String(Number(x.dataset.explMaxX) === mx)));
        paint();
      });
      return b;
    });

    if (compact) {
      rangeGroup.hidden = true;
      const guide = el('div', null, card, 'look-guide');
      const g1 = el('span', null, guide, 'lg-item');
      el('span', '', g1, 'lg-dot is-step');
      el('strong', uiText('explore.green'), g1);
      g1.append(uiText('explore.greenHint'));
      const g2 = el('span', null, guide, 'lg-item');
      el('span', '', g2, 'lg-dot is-wave');
      el('strong', uiText('explore.cyan'), g2);
      g2.append(uiText('explore.cyanHint'));
    } else {
      el(
        'p',
        uiText('explore.waveInstructions'),
        card,
        'expl-lead'
      );
    }

    const stage = el('div', null, card, 'expl-stage');
    const canvas = el('canvas', null, stage, 'expl-canvas');
    const cssW = compact ? 640 : 880;
    const cssH = compact ? 210 : 300;
    canvas.width = cssW * 2;
    canvas.height = cssH * 2;
    canvas.dataset.explCanvas = 'prime-wave';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', uiText('explore.waveAlt'));

    // Strip indicator: 0 — 1/2 — 7/8 — 1
    const stripSvg = svgEl('svg', {
      viewBox: '0 0 600 54',
      class: 'expl-strip-svg',
      role: 'img',
      'aria-label': uiText('explore.stripAlt')
    }, stage);
    const sx = v => 34 + v * 532;
    svgEl('rect', { x: sx(0), y: 12, width: 532, height: 18, rx: 4, fill: '#ebe6d8', stroke: 'rgba(22,54,45,.28)' }, stripSvg);
    svgEl('rect', { x: sx(7 / 8), y: 12, width: sx(1) - sx(7 / 8), height: 18, rx: 2, fill: 'rgba(168,80,48,.24)' }, stripSvg);
    const stripHighlight = svgEl('rect', { x: sx(7 / 8), y: 11, width: sx(1) - sx(7 / 8), height: 20, rx: 2, fill: 'none', stroke: '#a85030', 'stroke-width': 2, opacity: '0' }, stripSvg);
    svgEl('line', { x1: sx(0.5), y1: 6, x2: sx(0.5), y2: 34, stroke: '#1f624e', 'stroke-width': 2.2, 'stroke-dasharray': '4 3' }, stripSvg);
    svgEl('line', { x1: sx(7 / 8), y1: 6, x2: sx(7 / 8), y2: 34, stroke: '#a85030', 'stroke-width': 1.8, 'stroke-dasharray': '3 3' }, stripSvg);
    const addStripTxt = (v, label, fill = '#5a6c64', weight = '600') => {
      const t = svgEl('text', { x: sx(v), y: 48, 'text-anchor': 'middle', fill, 'font-size': '11', 'font-weight': weight, 'font-family': 'ui-monospace,monospace' }, stripSvg);
      t.textContent = label;
    };
    addStripTxt(0, '0');
    addStripTxt(0.5, uiText('explore.critical'), '#16392f', '700');
    addStripTxt(7 / 8, '7/8', '#a85030', '700');
    addStripTxt(1, '1');
    const stripDot = svgEl('circle', { cx: sx(0.5), cy: 21, r: 6.5, fill: '#1f624e', stroke: '#fff', 'stroke-width': 2 }, stripSvg);

    // Controls
    const ctrlGrid = el('div', null, card, compact ? 'expl-controls is-stack' : 'expl-controls');

    // Control 1: Zero count K (primary first-layer control!)
    const c1 = el('div', null, ctrlGrid, 'expl-ctrl');
    const c1Row = el('div', null, c1, 'expl-ctrl-head');
    const kLabel = el('label', compact ? uiText('explore.waveCount') : uiText('explore.zeroCount'), c1Row);
    const kId = `expl-k-${Math.random().toString(36).slice(2, 7)}`;
    kLabel.htmlFor = kId;
    const kVal = el('span', '', c1Row, 'expl-val');
    const kInput = el('input', null, c1);
    kInput.id = kId; kInput.type = 'range'; kInput.min = '0'; kInput.max = String(maxK); kInput.step = '1'; kInput.value = String(state.k);
    kInput.dataset.explK = 'true';
    const kPresets = el('div', null, c1, 'expl-pills');
    const kPresetBtns = (compact
      ? [
          [0, uiText('explore.smooth')],
          [15, uiText('explore.fifteen')],
          [maxK, uiText('explore.match', maxK)]
        ]
      : [
          [0, uiText('explore.baseline')],
          [15, uiText('explore.outline')],
          [maxK, uiText('explore.fitted', maxK)]
        ]
    ).map(([val, label]) => {
      const b = el('button', label, kPresets);
      b.type = 'button';
      b.dataset.explKPreset = String(val);
      b.addEventListener('click', () => {
        state.k = val;
        kInput.value = String(val);
        paint();
        if (val > 0) onZeroCountChange?.(val);
      });
      return b;
    });
    kInput.addEventListener('input', () => {
      state.k = Number(kInput.value);
      paint();
      if (state.k > 0) onZeroCountChange?.(state.k);
    });
    const liveCallout = compact ? el('div', '', c1, 'live-callout') : null;

    // Advanced container: collapsed by default on compact beginner Board 01!
    let advFold = null;
    let advHost = ctrlGrid;
    if (compact) {
      advFold = el('details', null, card, 'expl-adv-fold');
      advFold.dataset.explAdvanced = 'true';
      el('summary', uiText('explore.more'), advFold);
      advHost = el('div', null, advFold, 'expl-adv-inner');
      const rRow = el('div', null, advHost, 'expl-ctrl-head');
      el('span', uiText('explore.range'), rRow, 'expl-adv-lbl');
      rangeGroup.hidden = false;
      rRow.append(rangeGroup);
      advHost.append(stripSvg);
    }

    // Control 2: Counterfactual sigma (inside advanced fold when compact)
    const c2 = el('div', null, advHost, 'expl-ctrl');
    const c2Row = el('div', null, c2, 'expl-ctrl-head');
    const sLabel = el('label', compact ? uiText('explore.position') : uiText('explore.displacement'), c2Row);
    const sId = `expl-s-${Math.random().toString(36).slice(2, 7)}`;
    sLabel.htmlFor = sId;
    const sVal = el('span', '', c2Row, 'expl-val');
    const sInput = el('input', null, c2);
    sInput.id = sId; sInput.type = 'range'; sInput.min = '0.50'; sInput.max = '0.92'; sInput.step = '0.01'; sInput.value = state.sigma.toFixed(2);
    sInput.dataset.explSigma = 'true';
    const sPresets = el('div', null, c2, 'expl-pills');
    const sPresetBtns = [
      [0.5, uiText('explore.normal')],
      [0.75, uiText('explore.moved')],
      [0.9, uiText('explore.across')]
    ].map(([val, label]) => {
      const b = el('button', label, sPresets);
      b.type = 'button';
      b.dataset.explSigmaPreset = val.toFixed(2);
      b.addEventListener('click', () => {
        state.sigma = val;
        sInput.value = val.toFixed(2);
        paint();
      });
      return b;
    });
    sInput.addEventListener('input', () => {
      state.sigma = Number(sInput.value);
      paint();
    });

    // Offline Web Audio Prime Music Synthesizer (strictly user-triggered)
    const audioBar = el('div', null, card, 'audio-bar');
    if (compact && stage) card.insertBefore(audioBar, stage);
    const playBtn = el('button', uiText('explore.listen'), audioBar, 'audio-play-btn');
    playBtn.type = 'button';
    playBtn.dataset.explAudio = 'true';
    let quickDetuneBtn = null;
    if (quickDetune) {
      quickDetuneBtn = el('button', uiText('explore.detune'), audioBar, 'quick-detune-btn');
      quickDetuneBtn.type = 'button';
      quickDetuneBtn.dataset.explQuickDetune = 'true';
      quickDetuneBtn.setAttribute('aria-pressed', 'false');
    }
    const audioStatus = el('span', compact ? uiText('explore.muted') : uiText('explore.hear'), audioBar, 'audio-status');
    let audioCtx = null, audioRaf = 0, playActive = false, playX = null, playStart = 0, lastPrimeHit = -1;
    const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

    function stopPrimeAudio() {
      playActive = false;
      playX = null;
      lastPrimeHit = -1;
      if (audioRaf) { cancelAnimationFrame(audioRaf); audioRaf = 0; }
      playBtn.textContent = uiText('explore.listen');
      playBtn.setAttribute('aria-pressed', 'false');
      audioStatus.textContent = state.sigma > 0.505
        ? (compact ? uiText('explore.detuned') : uiText('explore.hearDetuned'))
        : uiText('explore.mutedRegular');
      if (canvas.isConnected) paint();
    }

    function ensurePrimeAudioCtx() {
      if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        audioCtx = new AC();
      }
      return audioCtx;
    }

    function playChime(freq, detuneCents, gainLevel = 0.15) {
      try {
        const ctx = ensurePrimeAudioCtx();
        if (!ctx) return;
        const schedule = activeCtx => {
          try {
            const now = activeCtx.currentTime;
            const osc = activeCtx.createOscillator();
            const gain = activeCtx.createGain();
            osc.type = detuneCents > 25 ? 'sawtooth' : 'triangle';
            osc.frequency.setValueAtTime(freq, now);
            if (detuneCents > 1) osc.detune.setValueAtTime((Math.random() > 0.5 ? 1 : -1) * detuneCents, now);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainLevel), now + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
            osc.connect(gain);
            gain.connect(activeCtx.destination);
            osc.start(now);
            osc.stop(now + 0.3);
          } catch {}
        };
        if (ctx.state === 'running') { schedule(ctx); return; }
        if (ctx.state === 'suspended') {
          ctx.resume().then(() => { if (ctx.state === 'running') schedule(ctx); }).catch(() => {});
        }
      } catch {}
    }

    function tickPrimeAudio(ts) {
      if (!playActive || !canvas.isConnected) { stopPrimeAudio(); return; }
      const durationMs = 6400;
      const u = Math.min(1, (ts - playStart) / durationMs);
      playX = 2 + u * (state.maxX - 2);
      const { primes } = getGridData(state.maxX);
      let pIdx = -1;
      for (let i = 0; i < primes.length; i++) {
        if (primes[i] <= playX) pIdx = i; else break;
      }
      if (pIdx > lastPrimeHit && pIdx >= 0) {
        lastPrimeHit = pIdx;
        const p = primes[pIdx];
        const semi = PENTATONIC[pIdx % PENTATONIC.length];
        const detune = state.sigma > 0.505 ? (state.sigma - 0.5) * 420 : 0;
        const freq = 261.63 * Math.pow(2, semi / 12);
        const kFactor = Math.max(0.35, state.k / maxK);
        playChime(freq, detune, 0.11 + 0.08 * kFactor);
        audioStatus.textContent = state.sigma > 0.505
          ? (compact ? uiText('explore.offTune', p) : uiText('explore.pitch', p, state.sigma.toFixed(2)))
          : uiText('explore.real', p, state.k);
      }
      paint();
      if (u >= 1) { stopPrimeAudio(); return; }
      audioRaf = requestAnimationFrame(tickPrimeAudio);
    }

    playBtn.addEventListener('click', () => {
      if (playActive) { stopPrimeAudio(); return; }
      const ctx = ensurePrimeAudioCtx();
      if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
      playActive = true;
      playStart = performance.now();
      playX = 2;
      lastPrimeHit = -1;
      playBtn.textContent = uiText('explore.stop');
      playBtn.setAttribute('aria-pressed', 'true');
      audioRaf = requestAnimationFrame(tickPrimeAudio);
    });
    if (quickDetuneBtn) {
      quickDetuneBtn.addEventListener('click', () => {
        if (state.sigma <= 0.505) {
          state.sigma = 0.78;
          if (state.k < 25) {
            state.k = 30;
            kInput.value = '30';
          }
        } else {
          state.sigma = 0.5;
        }
        sInput.value = state.sigma.toFixed(2);
        paint();
        if (state.sigma > 0.505 && state.k > 0) onZeroCountChange?.(state.k);
      });
    }

    // Metrics readout (placed inside advanced fold when compact)
    const metrics = el('div', null, advFold ? advHost : card, 'expl-metrics');
    metrics.dataset.explMetrics = 'true';
    const mRmse = el('div', null, metrics, 'expl-metric-box');
    const mZero = el('div', null, metrics, 'expl-metric-box');
    const mAmp = el('div', null, metrics, 'expl-metric-box');

    const alertBox = el('div', '', advFold ? advHost : card, 'expl-alert');
    alertBox.dataset.explSevenEighths = 'true';
    alertBox.hidden = true;

    const cfBadge = el('p', '', advFold ? advHost : card, 'expl-cf-note');
    cfBadge.dataset.explCfNote = 'true';
    cfBadge.hidden = true;

    const disclaimer = el(
      'p',
      compact
        ? uiText('explore.limit', maxK)
        : uiText('explore.dataLimit', maxK),
      card,
      'expl-disclaimer'
    );
    disclaimer.dataset.explDisclaimer = 'true';

    function setMetric(box, label, value, tone = '', sub = '') {
      box.replaceChildren();
      box.className = `expl-metric-box${tone ? ' ' + tone : ''}`;
      el('span', label, box, 'expl-metric-lbl');
      el('strong', value, box, 'expl-metric-num');
      if (sub) el('span', sub, box, 'expl-metric-sub');
    }

    let told = '';
    const tell = () => { const v = `${state.k}|${state.sigma}`; if (v === told) return; const first = !told; told = v; if (!first) onStateChange?.({ k: state.k, sigma: state.sigma }); };
    bindState?.(({ k, detuned }) => {
      const sigma = detuned === state.sigma > 0.505 ? state.sigma : detuned ? 0.78 : 0.5;
      if (k === state.k && sigma === state.sigma) return;
      state.k = Math.max(0, Math.min(maxK, k)); state.sigma = sigma; kInput.value = String(state.k); sInput.value = sigma.toFixed(2); told = `${state.k}|${state.sigma}`; paint();
    }, () => card.isConnected || !told);
    function paint() {
      tell();
      const { xs, psi } = getGridData(state.maxX);
      const res = computeExplicitPsi(xs, gammas, state.k, state.sigma);
      const rmse = computeRmse(res.approx, psi);

      card.dataset.currentK = String(state.k);
      card.dataset.currentRmse = rmse.toFixed(4);
      card.dataset.currentSigma = state.sigma.toFixed(2);
      card.dataset.currentAmpRatio = res.cfAmplitudeRatio.toFixed(3);
      card.dataset.exceedsSevenEighths = String(res.exceedsSevenEighths);

      kVal.textContent = compact ? uiText('explore.current', state.k) : `${state.k} / ${maxK}`;
      if (quickDetuneBtn) {
        const detuned = state.sigma > 0.505;
        quickDetuneBtn.setAttribute('aria-pressed', String(detuned));
        quickDetuneBtn.textContent = detuned ? uiText('explore.reset') : uiText('explore.detune');
      }
      if (liveCallout) {
        const detuned = state.sigma > 0.505;
        liveCallout.classList.toggle('is-warn', detuned);
        liveCallout.textContent = detuned
          ? uiText('explore.simulated')
          : state.k === 0
            ? uiText('explore.noWaves')
            : state.k < 30
              ? uiText('explore.fewWaves', state.k)
              : uiText('explore.manyWaves', state.k);
      }
      sVal.textContent = res.hasCounterfactual ? uiText('explore.hypothetical', state.sigma.toFixed(2)) : uiText('explore.onLine');
      kPresetBtns.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.explKPreset) === state.k)));
      sPresetBtns.forEach(b => b.setAttribute('aria-pressed', String(Math.abs(Number(b.dataset.explSigmaPreset) - state.sigma) < 0.005)));

      stripDot.setAttribute('cx', String(sx(state.sigma)));
      stripDot.setAttribute('fill', res.hasCounterfactual ? '#a85030' : '#1f624e');
      stripHighlight.setAttribute('opacity', res.exceedsSevenEighths ? '1' : '0');

      setMetric(mRmse, uiText('explore.distance'), rmse.toFixed(2), '', uiText('explore.smaller'));
      setMetric(
        mZero,
        state.k > 0 ? uiText('explore.zeroHeight', state.k) : uiText('explore.empty'),
        state.k > 0 ? uiText('explore.height', gammas[state.k - 1].toFixed(2)) : uiText('explore.trendOnly'),
        '',
        state.k > 0 ? uiText('explore.denser') : uiText('explore.none')
      );
      setMetric(
        mAmp,
        compact ? uiText('explore.amplification') : uiText('explore.counterfactual'),
        res.hasCounterfactual ? `${res.cfAmplitudeRatio.toFixed(2)}×` : '1.00×',
        res.exceedsSevenEighths ? 'is-warn' : '',
        res.hasCounterfactual ? uiText('explore.relative') : uiText('explore.baselineHalf')
      );

      cfBadge.hidden = !res.hasCounterfactual;
      if (res.hasCounterfactual) {
        cfBadge.textContent = uiText('explore.movedPair', state.sigma.toFixed(2), gammas[0].toFixed(2), state.maxX, res.cfAmplitudeRatio.toFixed(2), res.cfMaxDeviation.toFixed(2));
      }
      alertBox.hidden = !res.exceedsSevenEighths;
      if (res.exceedsSevenEighths) {
        alertBox.textContent = uiText('explore.beyond', state.sigma.toFixed(2));
      }

      // Draw HiDPI canvas
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(2, 2);
      ctx.fillStyle = '#fcfaf3';
      ctx.fillRect(0, 0, cssW, cssH);

      const padL = 42, padR = 16, padT = 32, padB = 28;
      const pw = cssW - padL - padR;
      const ph = cssH - padT - padB;

      let yMin = 0;
      let yMax = state.maxX * 1.08;
      if (res.cf) {
        for (let i = 0; i < res.cf.length; i++) {
          if (res.cf[i] < yMin) yMin = res.cf[i];
          if (res.cf[i] > yMax) yMax = res.cf[i];
        }
        const margin = (yMax - yMin) * 0.06;
        yMin -= margin;
        yMax += margin;
      }
      const px = x => padL + ((x - 2) / (state.maxX - 2)) * pw;
      const py = y => padT + ph * (1 - (y - yMin) / (yMax - yMin || 1));

      // Grid
      ctx.strokeStyle = 'rgba(22,54,45,0.09)';
      ctx.lineWidth = 1;
      ctx.font = '10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#5a6c64';
      const yStep = state.maxX <= 60 ? 15 : 25;
      const firstTick = Math.ceil(yMin / yStep) * yStep;
      for (let v = firstTick; v <= yMax; v += yStep) {
        const y = py(v);
        if (y < padT - 2 || y > padT + ph + 2) continue;
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke();
        ctx.textAlign = 'right';
        ctx.fillText(String(Math.round(v)), padL - 6, y + 3.5);
      }
      const xTicks = state.maxX <= 60 ? [2, 10, 20, 30, 40, 50, 60] : [2, 20, 40, 60, 80, 100];
      ctx.textAlign = 'center';
      for (const xv of xTicks) {
        const x = px(xv);
        ctx.beginPath(); ctx.moveTo(x, padT); ctx.lineTo(x, padT + ph); ctx.stroke();
        ctx.fillText(String(xv), x, padT + ph + 16);
      }
      ctx.strokeStyle = 'rgba(22,54,45,0.28)';
      ctx.strokeRect(padL, padT, pw, ph);

      ctx.save();
      ctx.beginPath(); ctx.rect(padL, padT, pw, ph); ctx.clip();

      // Trend line y = x
      ctx.strokeStyle = 'rgba(90,108,100,0.45)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(px(2), py(2)); ctx.lineTo(px(state.maxX), py(state.maxX)); ctx.stroke();
      ctx.setLineDash([]);

      // Exact Chebyshev psi(x) staircase
      ctx.strokeStyle = '#14352b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < xs.length; i++) {
        const x = px(xs[i]), y = py(psi[i]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Truncated explicit formula wave using real stored zeros
      ctx.strokeStyle = '#2d8a6e';
      ctx.lineWidth = 1.85;
      ctx.beginPath();
      for (let i = 0; i < xs.length; i++) {
        const x = px(xs[i]), y = py(res.approx[i]);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Counterfactual wave & deviation ribbon when sigma > 0.50
      if (res.cf) {
        ctx.fillStyle = 'rgba(196,73,32,0.16)';
        ctx.beginPath();
        for (let i = 0; i < xs.length; i++) {
          const x = px(xs[i]), y = py(res.cf[i]);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        for (let i = xs.length - 1; i >= 0; i--) {
          ctx.lineTo(px(xs[i]), py(res.approx[i]));
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#c44920';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([6, 3.5]);
        ctx.beginPath();
        for (let i = 0; i < xs.length; i++) {
          const x = px(xs[i]), y = py(res.cf[i]);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      if (playX !== null && playX >= 2 && playX <= state.maxX) {
        const sxPos = px(playX);
        ctx.save();
        ctx.strokeStyle = state.sigma > 0.505 ? '#c44920' : '#b07a1e';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(sxPos, padT); ctx.lineTo(sxPos, padT + ph); ctx.stroke();
        ctx.fillStyle = state.sigma > 0.505 ? '#c44920' : '#b07a1e';
        ctx.beginPath(); ctx.arc(sxPos, padT + 4, 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Inline top legend
      ctx.textAlign = 'left';
      ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      const legend = [
        ['#14352b', false, compact ? uiText('explore.stairs') : uiText('explore.exact')],
        ['#2d8a6e', false, compact ? uiText('explore.waves', state.k) : uiText('explore.sum', state.k)],
        ...(res.cf ? [['#a85030', true, compact ? uiText('explore.shifted', state.sigma.toFixed(2)) : uiText('explore.example', state.sigma.toFixed(2))]] : [['rgba(90,108,100,0.65)', true, compact ? uiText('explore.trend') : uiText('explore.reference')]])
      ];
      let lx = padL;
      for (const [color, dashed, label] of legend) {
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        if (dashed) ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(lx, 16); ctx.lineTo(lx + 18, 16); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#1b332c';
        ctx.fillText(label, lx + 23, 20);
        lx += ctx.measureText(label).width + 42;
      }
      ctx.restore();
    }

    paint();
    return true;
  }

  // ── Widget B: 167-Year Zero-Free Region Timeline & Dual-Line Coordinate Map ──
  const MILESTONES = window.ClassroomI18n.table(() => [
    {
      id: '1859',
      year: '1859',
      short: uiText('explore.propose'),
      title: uiText('explore.riemann'),
      tag: uiText('explore.original'),
      widthNote: uiText('explore.target'),
      body: uiText('explore.symmetry'),
      attribution: uiText('explore.ref1859')
    },
    {
      id: '1896',
      year: '1896',
      short: uiText('explore.edge'),
      title: uiText('explore.exclude'),
      tag: uiText('explore.theorem'),
      widthNote: uiText('explore.zeroWidth'),
      body: uiText('explore.pnt'),
      attribution: uiText('explore.ref1896')
    },
    {
      id: '1958',
      year: '1958',
      short: uiText('explore.sliver'),
      title: uiText('explore.narrowing'),
      tag: uiText('explore.result'),
      widthNote: uiText('explore.narrow'),
      body: uiText('explore.asymptotic'),
      attribution: uiText('explore.ref1958')
    },
    {
      id: '2026',
      year: '2026',
      short: uiText('explore.claim'),
      title: uiText('explore.openai'),
      tag: uiText('explore.newPaper'),
      widthNote: uiText('explore.quarter'),
      body: uiText('explore.strict'),
      attribution: uiText('explore.ref2026')
    }
  ]);

  function renderZeroFreeTimeline(container, { compact = false } = {}) {
    if (!container) return false;
    let activeId = '2026';
    const card = el('section', null, container, compact ? 'expl-card is-compact' : 'expl-card');
    card.dataset.explWidget = 'timeline';

    el('div', uiText('explore.ruler'), card, 'eyebrow');
    el('h3', uiText('explore.time'), card, 'expl-title');

    const tabRow = el('div', null, card, 'expl-milestone-tabs');
    tabRow.setAttribute('role', 'group');
    tabRow.setAttribute('aria-label', uiText('explore.date'));
    const btns = MILESTONES.map(m => {
      const b = el('button', null, tabRow);
      b.type = 'button';
      b.dataset.milestone = m.id;
      b.setAttribute('aria-pressed', String(m.id === activeId));
      el('strong', m.year, b);
      el('span', m.short, b);
      b.addEventListener('click', () => {
        activeId = m.id;
        renderState();
      });
      return b;
    });

    const svg = svgEl('svg', {
      viewBox: '0 0 640 164',
      class: 'expl-timeline-svg',
      role: 'img',
      'aria-label': uiText('explore.map')
    }, card);

    const defs = svgEl('defs', {}, svg);
    const pat = svgEl('pattern', { id: `hatch-${Math.random().toString(36).slice(2, 7)}`, width: '8', height: '8', patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    svgEl('line', { x1: 0, y1: 0, x2: 0, y2: 8, stroke: '#a85030', 'stroke-width': 2.2, opacity: '0.42' }, pat);

    const x0 = 46, y0 = 22, pw = 548, ph = 98;
    const sx = v => x0 + v * pw;
    svgEl('rect', { x: x0, y: y0, width: pw, height: ph, fill: '#f3efe3', stroke: 'rgba(22,54,45,.32)', 'stroke-width': 1.5 }, svg);
    // Symmetry hint on [0, 1/2]
    svgEl('rect', { x: sx(0), y: y0, width: pw * 0.5, height: ph, fill: 'rgba(22,54,45,.04)' }, svg);

    const layer1859 = svgEl('rect', { x: sx(0.5), y: y0, width: pw * 0.5, height: ph, fill: 'rgba(31,98,78,.14)' }, svg);
    const layer1958 = svgEl('path', {
      d: `M ${sx(1)} ${y0} L ${sx(0.986)} ${y0} C ${sx(0.976)} ${y0 + 36}, ${sx(0.955)} ${y0 + 70}, ${sx(0.915)} ${y0 + ph} L ${sx(1)} ${y0 + ph} Z`,
      fill: 'rgba(46,96,128,.36)',
      stroke: '#24526e',
      'stroke-width': 1.4
    }, svg);
    const layer2026Bg = svgEl('rect', { x: sx(7 / 8), y: y0, width: pw * 0.125, height: ph, fill: `url(#${pat.id})` }, svg);
    const layer2026Frame = svgEl('rect', { x: sx(7 / 8), y: y0, width: pw * 0.125, height: ph, fill: 'rgba(168,80,48,.16)', stroke: '#a85030', 'stroke-width': 2 }, svg);
    const layer1896 = svgEl('line', { x1: sx(1), y1: y0 - 4, x2: sx(1), y2: y0 + ph + 4, stroke: '#10251f', 'stroke-width': 4.5 }, svg);

    // Reference lines & schematic zero dots on Re(s) = 1/2
    svgEl('line', { x1: sx(0.5), y1: y0 - 5, x2: sx(0.5), y2: y0 + ph + 5, stroke: '#16392f', 'stroke-width': 2.2, 'stroke-dasharray': '5 4' }, svg);
    svgEl('line', { x1: sx(7 / 8), y1: y0 - 4, x2: sx(7 / 8), y2: y0 + ph + 4, stroke: '#a85030', 'stroke-width': 1.8, 'stroke-dasharray': '4 3' }, svg);
    for (let i = 0; i < 5; i++) {
      svgEl('circle', { cx: sx(0.5), cy: y0 + 16 + i * 16.5, r: 3.4, fill: '#16392f' }, svg);
    }

    // Half-width callout bracket for 2026 (1/4 of half-width)
    const bracket2026 = svgEl('g', {}, svg);
    svgEl('line', { x1: sx(7 / 8), y1: y0 - 11, x2: sx(1), y2: y0 - 11, stroke: '#a85030', 'stroke-width': 2 }, bracket2026);
    const bt = svgEl('text', { x: sx(15 / 16), y: y0 - 14, 'text-anchor': 'middle', fill: '#8a3d20', 'font-size': '10', 'font-weight': '700' }, bracket2026);
    bt.textContent = uiText('explore.fraction');

    const txtSym = svgEl('text', { x: sx(0.25), y: y0 + ph / 2 + 4, 'text-anchor': 'middle', fill: '#5a6c64', 'font-size': '11.5' }, svg);
    txtSym.textContent = uiText('explore.reflection');
    const txtY = svgEl('text', { x: 16, y: y0 + ph / 2, 'text-anchor': 'middle', fill: '#5a6c64', 'font-size': '10.5', transform: `rotate(-90 16 ${y0 + ph / 2})` }, svg);
    txtY.textContent = uiText('explore.vertical');

    for (const [v, label, color] of [
      [0, '0', '#5a6c64'],
      [0.5, '1/2 (0.500)', '#16392f'],
      [0.75, '3/4', '#7a8a82'],
      [7 / 8, '7/8 (0.875)', '#a85030'],
      [1, '1', '#10251f']
    ]) {
      const t = svgEl('text', { x: sx(v), y: y0 + ph + 19, 'text-anchor': 'middle', fill: color, 'font-size': '11', 'font-weight': '700', 'font-family': 'ui-monospace,monospace' }, svg);
      t.textContent = label;
    }
    const axisNote = svgEl('text', { x: sx(0.5), y: 156, 'text-anchor': 'middle', fill: '#5a6c64', 'font-size': '10.5' }, svg);
    axisNote.textContent = uiText('explore.horizontal');

    const detail = el('div', null, card, 'expl-milestone-detail');
    detail.dataset.milestoneDetail = 'true';

    function renderState() {
      const m = MILESTONES.find(x => x.id === activeId) || MILESTONES[3];
      card.dataset.activeMilestone = m.id;
      btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.milestone === m.id)));
      layer1859.setAttribute('opacity', m.id === '1859' ? '1' : '0.18');
      layer1896.setAttribute('opacity', m.id === '1896' ? '1' : '0.35');
      layer1958.setAttribute('opacity', m.id === '1958' ? '1' : '0.28');
      layer2026Bg.setAttribute('opacity', m.id === '2026' ? '1' : '0.28');
      layer2026Frame.setAttribute('opacity', m.id === '2026' ? '1' : '0.25');
      bracket2026.setAttribute('opacity', m.id === '2026' ? '1' : '0.35');

      detail.replaceChildren();
      const top = el('div', null, detail, 'expl-detail-top');
      el('strong', m.title, top);
      el('span', m.tag, top, m.id === '2026' ? 'badge is-reference' : 'badge');
      el('div', m.widthNote, detail, 'expl-width-note');
      el('p', m.body, detail);
      el('p', m.attribution, detail, 'expl-disclaimer');
    }
    renderState();

    return true;
  }

  // ── Widget C: 3 Counter-Intuitive Flip Cards + 3-Color Honesty Ledger ──
  const QUIZ_CARDS = window.ClassroomI18n.table(() => [
    {
      id: 'finite-vs-infinite',
      question: uiText('explore.q1'),
      shortAnswer: uiText('explore.a1'),
      detail: uiText('explore.detail1')
    },
    {
      id: 'seven-eighths-ratio',
      question: uiText('explore.q2'),
      shortAnswer: uiText('explore.a2'),
      detail: uiText('explore.detail2')
    },
    {
      id: 'construction-vs-verification',
      question: uiText('explore.q3'),
      shortAnswer: uiText('explore.a3'),
      detail: uiText('explore.detail3')
    }
  ]);

  function renderHonestyStrip(container) {
    const strip = el('div', null, container, 'honesty-strip');
    strip.dataset.honestyStrip = 'true';
    const items = [
      ['is-green', '●', uiText('explore.sample')],
      ['is-amber', '●', uiText('explore.progress')],
      ['is-gray', '○', uiText('explore.checker')]
    ];
    for (const [cls, dot, text] of items) {
      const chip = el('span', null, strip, `honesty-chip ${cls}`);
      el('span', dot, chip, 'honesty-dot');
      el('span', text, chip);
    }
    return strip;
  }

  function renderMisconceptionsAndLedger(container, { showCards = true, showLedger = true, compact = false, onOpenItem = null } = {}) {
    const wrap = el('section', null, container, compact ? 'expl-card is-compact' : 'expl-card');
    wrap.dataset.explWidget = 'honesty';

    if (showCards) {
      el('div', uiText('explore.intuition'), wrap, 'eyebrow');
      el('h3', uiText('explore.quiz'), wrap, 'expl-title');
      const list = el('div', null, wrap, compact ? 'expl-quiz-list is-stack' : 'expl-quiz-list');
      for (const q of QUIZ_CARDS) {
        const item = el('div', null, list, 'expl-quiz-card');
        const btn = el('button', null, item, 'expl-quiz-btn');
        btn.type = 'button';
        btn.dataset.quizId = q.id;
        btn.setAttribute('aria-expanded', 'false');
        el('span', q.question, btn, 'expl-quiz-q');
        const cue = el('span', uiText('explore.reveal'), btn, 'expl-quiz-cue');
        const ans = el('div', null, item, 'expl-quiz-ans');
        ans.hidden = true;
        el('strong', q.shortAnswer, ans);
        el('p', q.detail, ans);
        btn.addEventListener('click', () => {
          const open = btn.getAttribute('aria-expanded') === 'true';
          btn.setAttribute('aria-expanded', String(!open));
          ans.hidden = open;
          cue.textContent = open ? uiText('explore.reveal') : uiText('explore.hide');
          item.classList.toggle('is-open', !open);
        });
      }
    }

    if (showLedger) {
      const ledger = el('div', null, wrap, 'expl-ledger');
      ledger.dataset.honestyLedger = 'true';
      el('div', uiText('explore.limits'), ledger, 'eyebrow');
      const rows = [
        ['is-green', uiText('explore.data'), uiText('explore.finite')],
        ['is-amber', uiText('explore.external'), uiText('explore.separate')],
        ['is-gray', uiText('explore.checker'), uiText('explore.checks')]
      ];
      for (const [cls, title, desc] of rows) {
        const r = el('div', null, ledger, `expl-ledger-row ${cls}`);
        el('span', null, r, 'expl-ledger-lamp');
        const body = el('div', null, r);
        el('strong', title, body);
        el('p', desc, body);
      }
      if (onOpenItem) {
        const acts = el('div', null, ledger, 'expl-pills');
        const b1 = el('button', uiText('explore.readGuide'), acts);
        b1.type = 'button';
        b1.addEventListener('click', () => onOpenItem('kb:source-guide'));
        const b2 = el('button', uiText('explore.readingPath'), acts);
        b2.type = 'button';
        b2.addEventListener('click', () => onOpenItem('guide:resource-roadmap'));
      }
    }
    return true;
  }

  function renderNextStepsCard(container, { onOpenItem = null } = {}) {
    const card = el('section', null, container, 'expl-card is-compact');
    card.dataset.explWidget = 'next-steps';
    el('div', uiText('explore.next'), card, 'eyebrow');
    el('h3', uiText('explore.where'), card, 'expl-title');
    el('p', uiText('explore.shelf'), card, 'expl-lead');

    const grid = el('div', null, card, 'expl-next-list');
    const actions = [
      {
        title: uiText('explore.lecture'),
        desc: uiText('explore.duration'),
        primary: true,
        run: () => onOpenItem?.('course:3b1b-zeta-analytic')
      },
      {
        title: uiText('explore.guide'),
        desc: uiText('explore.tour'),
        run: () => onOpenItem?.('guide:beginner-start')
      },
      {
        title: uiText('explore.table'),
        desc: uiText('explore.lookup'),
        run: () => onOpenItem?.('lab:zero-table')
      },
      {
        title: uiText('explore.resources'),
        desc: uiText('explore.reading'),
        run: () => onOpenItem?.('guide:resource-roadmap')
      }
    ];
    for (const a of actions) {
      const b = el('button', null, grid, a.primary ? 'expl-next-btn is-primary' : 'expl-next-btn');
      b.type = 'button';
      el('strong', a.title, b);
      el('small', a.desc, b);
      b.addEventListener('click', a.run);
    }
    return true;
  }

  // ── Pure Helper & Widget E: Zero-Spacing Quantum-Chaos Repulsion Sandbox ──
  function computeNormalizedSpacings(zeros) {
    if (!Array.isArray(zeros) || zeros.length < 2) return [];
    const sorted = zeros.slice().sort((a, b) => a.index - b.index);
    const out = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const g1 = Number(sorted[i].gamma), g2 = Number(sorted[i + 1].gamma);
      if (!Number.isFinite(g1) || !Number.isFinite(g2) || g2 <= g1) continue;
      const mid = (g1 + g2) * 0.5;
      const density = Math.log(mid / TWO_PI) / TWO_PI;
      if (!Number.isFinite(density) || density <= 0) continue;
      out.push((g2 - g1) * density);
    }
    return out;
  }

  function renderZeroSpacingLab(container, { data, compact = false, onOpenQuest = null } = {}) {
    const zeros = extractZeros(data);
    const spacings = computeNormalizedSpacings(zeros);
    if (spacings.length < 10) return false;

    const bins = 12;
    const maxS = 2.8;
    const step = maxS / bins;
    const counts = new Array(bins).fill(0);
    for (const s of spacings) {
      const idx = Math.min(bins - 1, Math.max(0, Math.floor(s / step)));
      counts[idx]++;
    }
    const densities = counts.map(c => c / (spacings.length * step));
    const maxD = Math.max(1.05, ...densities) * 1.1;

    const card = el('section', null, container, compact ? 'expl-card is-compact spacing-lab' : 'expl-card spacing-lab');
    card.dataset.explWidget = 'zero-spacing';
    card.dataset.spacingCount = String(spacings.length);
    el('div', uiText('explore.tryGaps'), card, 'eyebrow');
    el('h3', uiText('explore.repel'), card, 'expl-title');
    el('p', uiText('explore.rain'), card, 'expl-lead');

    const W = 560, H = 216, pL = 36, pR = 14, pT = 18, pB = 44;
    const pw = W - pL - pR, ph = H - pT - pB;
    const xOf = s => pL + (s / maxS) * pw;
    const yOf = d => pT + ph * (1 - d / maxD);
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'spacing-svg', role: 'img', 'aria-label': uiText('explore.histogram') }, card);

    // Axes
    svgEl('line', { x1: pL, y1: yOf(0), x2: pL + pw, y2: yOf(0), stroke: 'rgba(30,42,36,.3)', 'stroke-width': 1 }, svg);
    svgEl('line', { x1: pL, y1: pT, x2: pL, y2: yOf(0), stroke: 'rgba(30,42,36,.22)', 'stroke-width': 1 }, svg);

    // Histogram bars
    densities.forEach((d, i) => {
      const bx = xOf(i * step) + 2;
      const bw = Math.max(4, xOf((i + 1) * step) - xOf(i * step) - 4);
      const by = yOf(d);
      const bh = Math.max(0, yOf(0) - by);
      const rect = svgEl('rect', { x: bx.toFixed(1), y: by.toFixed(1), width: bw.toFixed(1), height: bh.toFixed(1), rx: 4, fill: 'rgba(42,115,83,.72)' }, svg);
      const title = svgEl('title', {}, rect);
      title.textContent = uiText('explore.bin', (i * step).toFixed(2), ((i + 1) * step).toFixed(2), counts[i]);
    });

    // Poisson e^-s dashed curve
    let dPoisson = '';
    let dGue = '';
    for (let i = 0; i <= 56; i++) {
      const s = (i / 56) * maxS;
      const pVal = Math.exp(-s);
      const gVal = (32 / (Math.PI * Math.PI)) * s * s * Math.exp(-(4 / Math.PI) * s * s);
      dPoisson += `${i === 0 ? 'M' : 'L'}${xOf(s).toFixed(1)},${yOf(pVal).toFixed(1)} `;
      dGue += `${i === 0 ? 'M' : 'L'}${xOf(s).toFixed(1)},${yOf(gVal).toFixed(1)} `;
    }
    svgEl('path', { d: dPoisson.trim(), fill: 'none', stroke: '#8c6e4e', 'stroke-width': 2, 'stroke-dasharray': '5 4' }, svg);
    svgEl('path', { d: dGue.trim(), fill: 'none', stroke: '#1F3A2E', 'stroke-width': 2.5 }, svg);

    [0, 0.5, 1.0, 1.5, 2.0, 2.5].forEach(t => {
      const lbl = svgEl('text', { x: xOf(t), y: H - 24, 'text-anchor': 'middle', fill: '#5E6B64', 'font-size': 11, 'font-family': 'ui-monospace,monospace' }, svg);
      lbl.textContent = t.toFixed(1);
    });
    const xl = svgEl('text', { x: pL + pw / 2, y: H - 5, 'text-anchor': 'middle', fill: '#5E6B64', 'font-size': 10.5 }, svg);
    xl.textContent = uiText('explore.axis');

    const leg = el('div', null, card, 'spacing-legend');
    el('span', uiText('explore.observed'), leg, 'lg-bar');
    el('span', uiText('explore.random'), leg, 'lg-poi');
    el('span', uiText('explore.gue'), leg, 'lg-gue');

    const minGap = Math.min(...spacings);
    const maxGap = Math.max(...spacings);
    el('p', uiText('explore.statistics', minGap.toFixed(2), maxGap.toFixed(2), spacings.length), card, 'expl-disclaimer');
    if (onOpenQuest) {
      const cta = el('button', uiText('explore.ask'), card, 'cc-quest-link');
      cta.type = 'button';
      cta.addEventListener('click', onOpenQuest);
    }
    return true;
  }

  const api = Object.freeze({
    extractZeros,
    sievePrimes,
    buildGrid,
    computeExactPsi,
    computeExplicitPsi,
    computeRmse,
    computeNormalizedSpacings,
    MILESTONES,
    QUIZ_CARDS,
    renderPrimeWaveLab,
    renderZeroFreeTimeline,
    renderZeroSpacingLab,
    renderHonestyStrip,
    renderMisconceptionsAndLedger,
    renderNextStepsCard
  });
  if (typeof window !== 'undefined') window.RiemannExplorable = api;
  if (typeof globalThis !== 'undefined') globalThis.RiemannExplorable = api;
})();
