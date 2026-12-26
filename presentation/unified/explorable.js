/* Interactive Comprehension Widgets (Phase 1 & 2)
 * - Domain-specific widgets (Prime Wave & Counterfactual Lab, Zero-Free Timeline) read only verified
 *   stored records from `data.studies` and gracefully skip rendering when absent.
 * - Reusable orientation widgets (Misconception Flip Cards, 3-tier Honesty Ledger, Tour Wrap-Up)
 *   separate plain-language intuition from provenance & formal verification status.
 * Strictly offline, zero external dependencies, never fabricates scientific runs or proofs. */
(() => {
  'use strict';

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
  function extractLegacyZeros(data) {
    const legacy = (data?.studies || []).find(s => s.kind === 'legacy');
    const raw = data?.mathData?.zeros || legacy?.legacyData?.zeros;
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
    const zeros = extractLegacyZeros(data);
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
    el('div', compact ? '动手试试 · 10 秒看懂奇迹' : '动手实验 · 用真实零点拼素数', headText, 'eyebrow');
    el('h3', compact ? '用零点波浪拼出素数阶梯' : '素数声波 & 反例实验室', headText, 'expl-title');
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
      el('strong', '深绿折线：', g1);
      g1.append('真实素数（遇到 2,3,5,7… 跳一格）');
      const g2 = el('span', null, guide, 'lg-item');
      el('span', '', g2, 'lg-dot is-wave');
      el('strong', '青色曲线：', g2);
      g2.append('用零点波浪拼出来的近似');
    } else {
      el(
        'p',
        '先拖动「叠加零点个数 K」，看平滑曲线怎样逐步震出踩在素数上的台阶；再拖动下方「假设位置 σ」，感受一旦零点偏离 1/2，误差波会怎样剧烈放大。',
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
    canvas.setAttribute('aria-label', '加权素数阶梯 ψ(x) 与显式公式有限零点截断波及反事实偏离演示图');

    // Strip indicator: 0 — 1/2 — 7/8 — 1
    const stripSvg = svgEl('svg', {
      viewBox: '0 0 600 54',
      class: 'expl-strip-svg',
      role: 'img',
      'aria-label': '临界带实部位置示意：0 到 1，标出 1/2 临界线与 7/8 边界'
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
    addStripTxt(0.5, '1/2 (RH 临界线)', '#16392f', '700');
    addStripTxt(7 / 8, '7/8', '#a85030', '700');
    addStripTxt(1, '1');
    const stripDot = svgEl('circle', { cx: sx(0.5), cy: 21, r: 6.5, fill: '#1f624e', stroke: '#fff', 'stroke-width': 2 }, stripSvg);

    // Controls
    const ctrlGrid = el('div', null, card, compact ? 'expl-controls is-stack' : 'expl-controls');

    // Control 1: Zero count K (primary first-layer control!)
    const c1 = el('div', null, ctrlGrid, 'expl-ctrl');
    const c1Row = el('div', null, c1, 'expl-ctrl-head');
    const kLabel = el('label', compact ? '加入多少个零点波浪' : '叠加已存零点个数 K', c1Row);
    const kId = `expl-k-${Math.random().toString(36).slice(2, 7)}`;
    kLabel.htmlFor = kId;
    const kVal = el('span', '', c1Row, 'expl-val');
    const kInput = el('input', null, c1);
    kInput.id = kId; kInput.type = 'range'; kInput.min = '0'; kInput.max = String(maxK); kInput.step = '1'; kInput.value = String(state.k);
    kInput.dataset.explK = 'true';
    const kPresets = el('div', null, c1, 'expl-pills');
    const kPresetBtns = (compact
      ? [
          [0, '0 个 · 只是斜线'],
          [15, '15 个 · 台阶出来了！'],
          [maxK, `${maxK} 个 · 踩中素数`]
        ]
      : [
          [0, '0 · 平滑线'],
          [15, '15 · 轮廓浮现'],
          [maxK, `${maxK} · 贴合台阶`]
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
      el('summary', '想再深挖一步？试试“如果有一个零点跑偏会怎样”', advFold);
      advHost = el('div', null, advFold, 'expl-adv-inner');
      const rRow = el('div', null, advHost, 'expl-ctrl-head');
      el('span', '换个观察范围', rRow, 'expl-adv-lbl');
      rangeGroup.hidden = false;
      rRow.append(rangeGroup);
      advHost.append(stripSvg);
    }

    // Control 2: Counterfactual sigma (inside advanced fold when compact)
    const c2 = el('div', null, advHost, 'expl-ctrl');
    const c2Row = el('div', null, c2, 'expl-ctrl-head');
    const sLabel = el('label', compact ? '假设有一个零点偏离 1/2 线（σ）' : '教学反例：把假设零点推离 1/2（σ）', c2Row);
    const sId = `expl-s-${Math.random().toString(36).slice(2, 7)}`;
    sLabel.htmlFor = sId;
    const sVal = el('span', '', c2Row, 'expl-val');
    const sInput = el('input', null, c2);
    sInput.id = sId; sInput.type = 'range'; sInput.min = '0.50'; sInput.max = '0.92'; sInput.step = '0.01'; sInput.value = state.sigma.toFixed(2);
    sInput.dataset.explSigma = 'true';
    const sPresets = el('div', null, c2, 'expl-pills');
    const sPresetBtns = [
      [0.5, '0.50 · 正常在 1/2 线'],
      [0.75, '0.75 · 偏离 1/2'],
      [0.9, '0.90 · 越过 7/8']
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
    const playBtn = el('button', '▶ 听素数节拍', audioBar, 'audio-play-btn');
    playBtn.type = 'button';
    playBtn.dataset.explAudio = 'true';
    let quickDetuneBtn = null;
    if (quickDetune) {
      quickDetuneBtn = el('button', '⚠️ 推偏 1 个零点看看', audioBar, 'quick-detune-btn');
      quickDetuneBtn.type = 'button';
      quickDetuneBtn.dataset.explQuickDetune = 'true';
      quickDetuneBtn.setAttribute('aria-pressed', 'false');
    }
    const audioStatus = el('span', compact ? '默认静音 · 点一下听波浪怎样踩中每个素数' : '默认静音 · 点一下听零点如何拼出素数节拍（拖偏 σ 会跑调）', audioBar, 'audio-status');
    let audioCtx = null, audioRaf = 0, playActive = false, playX = null, playStart = 0, lastPrimeHit = -1;
    const PENTATONIC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

    function stopPrimeAudio() {
      playActive = false;
      playX = null;
      lastPrimeHit = -1;
      if (audioRaf) { cancelAnimationFrame(audioRaf); audioRaf = 0; }
      playBtn.textContent = '▶ 听素数节拍';
      playBtn.setAttribute('aria-pressed', 'false');
      audioStatus.textContent = state.sigma > 0.505
        ? (compact ? '当前假设有 1 个零点偏离 1/2 线：点播放听听明显跑调' : '当前 σ 已偏离 1/2：点击播放可听见假设零点引起的跑调与颤音')
        : '默认静音 · 点一下听零点如何拼出素数节拍';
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
          ? (compact ? `扫到素数 ${p} · ⚠️ 零点偏离 1/2 引起走音` : `扫到素数 ${p} · ⚠️ σ = ${state.sigma.toFixed(2)} 引起跑调走音`)
          : `扫到素数 ${p} · 叠加 K=${state.k} 个真实零点`;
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
      playBtn.textContent = '⏹ 停止播放';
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
        ? `数据说明：使用前 ${maxK} 个真实临界线零点做演示，不证明黎曼猜想或 7/8 定理。`
        : `数据说明：青色曲线使用前 ${maxK} 个真实临界线零点做演示（不证明黎曼猜想或 7/8 定理）；把 σ 拖离 0.50 后的赭色虚线只是「如果存在线外零点」的假设演示，不代表真实发现偏离零点。`,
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

      kVal.textContent = compact ? `当前 ${state.k} 个波浪` : `${state.k} / ${maxK}`;
      if (quickDetuneBtn) {
        const detuned = state.sigma > 0.505;
        quickDetuneBtn.setAttribute('aria-pressed', String(detuned));
        quickDetuneBtn.textContent = detuned ? '↺ 放回 1/2 红线' : '⚠️ 推偏 1 个零点看看';
      }
      if (liveCallout) {
        const detuned = state.sigma > 0.505;
        liveCallout.classList.toggle('is-warn', detuned);
        liveCallout.textContent = detuned
          ? '看那条红棕色虚线！只要哪怕有 1 个零点偏离 1/2 线，素数误差波就会越往后晃得越失控——现在点「▶ 听素数节拍」还能听见明显走音！（纯教学假设，不代表存在线外零点）'
          : state.k === 0
            ? '现在只是光滑斜线，完全看不出素数在哪。点一下「15 个 · 台阶出来了！」看看神奇变化 👇'
            : state.k < 30
              ? `已叠加 ${state.k} 个波浪：素数的位置开始鼓起小台阶了！继续往右拖试试，或者点「⚠️ 推偏 1 个零点看看」。`
              : `已叠加 ${state.k} 个波浪：青色曲线几乎踩中了每一个素数台阶——每个波浪的节奏，都藏在一个「零点」里。`;
      }
      sVal.textContent = res.hasCounterfactual ? `σ = ${state.sigma.toFixed(2)}（假设偏离）` : 'σ = 0.50（临界线）';
      kPresetBtns.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.explKPreset) === state.k)));
      sPresetBtns.forEach(b => b.setAttribute('aria-pressed', String(Math.abs(Number(b.dataset.explSigmaPreset) - state.sigma) < 0.005)));

      stripDot.setAttribute('cx', String(sx(state.sigma)));
      stripDot.setAttribute('fill', res.hasCounterfactual ? '#a85030' : '#1f624e');
      stripHighlight.setAttribute('opacity', res.exceedsSevenEighths ? '1' : '0');

      setMetric(mRmse, '和真实阶梯差多远', rmse.toFixed(2), '', '数值越小越贴合');
      setMetric(
        mZero,
        state.k > 0 ? `第 ${state.k} 个零点高度` : '未叠加零点',
        state.k > 0 ? `高度 ≈ ${gammas[state.k - 1].toFixed(2)}` : '仅光滑线',
        '',
        state.k > 0 ? '零点越往上波越密' : '无振荡波'
      );
      setMetric(
        mAmp,
        compact ? '反例振幅倍率' : '教学反例振幅倍率',
        res.hasCounterfactual ? `${res.cfAmplitudeRatio.toFixed(2)}×` : '1.00×',
        res.exceedsSevenEighths ? 'is-warn' : '',
        res.hasCounterfactual ? '相对 1/2 基准' : '1/2 基准'
      );

      cfBadge.hidden = !res.hasCounterfactual;
      if (res.hasCounterfactual) {
        cfBadge.textContent = `教学反事实假设已开启：将第 1 对零点假设移至 ${state.sigma.toFixed(2)} ± ${gammas[0].toFixed(2)}i，在 x = ${state.maxX} 处该项包络放大约 ${res.cfAmplitudeRatio.toFixed(2)} 倍（最大偏离 ±${res.cfMaxDeviation.toFixed(2)}）；此为教学演示，不代表存在偏离临界线的零点。`;
      }
      alertBox.hidden = !res.exceedsSevenEighths;
      if (res.exceedsSevenEighths) {
        alertBox.textContent = `已越过 7/8 = 0.875 边界（当前 σ = ${state.sigma.toFixed(2)}）：2026 年 OpenAI/math 论文声称 Re(s) > 7/8 区域内没有这类非平凡零点（外部论文声明，未在此重跑验证）。`;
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
        ['#14352b', false, compact ? '真实素数阶梯' : '真实素数阶梯 ψ(x)'],
        ['#2d8a6e', false, compact ? `零点波浪拼出 (${state.k} 个)` : `已存零点波 (K=${state.k})`],
        ...(res.cf ? [['#a85030', true, compact ? `假设偏离 (${state.sigma.toFixed(2)})` : `假设反例 (σ=${state.sigma.toFixed(2)})`]] : [['rgba(90,108,100,0.65)', true, compact ? '平均趋势线' : '趋势线 y=x']])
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
  const MILESTONES = [
    {
      id: '1859',
      year: '1859',
      short: '提出猜想',
      title: '1859 · 黎曼提出猜想（目标：正中 1/2 线）',
      tag: '猜想源头 · 原论文',
      widthNote: '目标：确认右边整片 1/2 到 1 之间没有零点',
      body: '黎曼提出所有零点都排在正中 1/2 这条线上。因为地图左右完全对称，只要证明“1/2 右边没有任何零点”，就等于证明了整个猜想。',
      attribution: '经典数学史文献（Bernhard Riemann, 1859）。'
    },
    {
      id: '1896',
      year: '1896',
      short: '排除 1 线',
      title: '1896 · 首次排除最右边的 1 线',
      tag: '经典已确立定理',
      widthNote: '排掉了最右边界 1 本身（向里推进宽度仍为 0）',
      body: '两位数学家独立证明最右边 1 这条线上没有零点，由此解开了素数大体增长规律（素数定理），但还没能往地图内部推进一段固定宽度。',
      attribution: '经典解析数论定理（1896）。'
    },
    {
      id: '1958',
      year: '1958',
      short: '挖出窄条',
      title: '1958 · 靠右边界挖出一条会变窄的安全带',
      tag: '经典已确立结果',
      widthNote: '越往高处越贴近 1，没有固定宽度',
      body: '数学家在 1 的左侧排除了一小条无零区域，可惜这条带子会随着高度升高越缩越窄，没办法一口气圈出一整块固定宽度。',
      attribution: '经典解析数论渐近界（1958，Vinogradov–Korobov；详参 Titchmarsh 专著索引）。'
    },
    {
      id: '2026',
      year: '2026',
      short: '声称 7/8',
      title: '2026 · OpenAI 论文声称排除 7/8 右侧区域',
      tag: '2026 前沿论文（未验证）',
      widthNote: '从 1 排到 7/8，只走了右半边路程的 1/4（≠ 87.5%）',
      body: '2026 年 OpenAI/math 论文声称：在严格大于 7/8 的整片固定宽度区域里没有零点（7/8 这条线本身不在结论之内）。',
      attribution: '来源：OpenAI/math 2026 年 9 月预印本；此处仅客观介绍论文结论，未运行计算机证明验证，且与 Alpöge / Lean 完整猜想进展相互独立。'
    }
  ];

  function renderZeroFreeTimeline(container, { data, compact = false, onSwitchDeck = null, onOpenItem = null } = {}) {
    const hasModern = (data?.studies || []).some(s => s.kind === 'zero-precision');
    const hasLegacy = (data?.studies || []).some(s => s.kind === 'legacy');
    if (!hasModern && !hasLegacy) return false;

    let activeId = '2026';
    const card = el('section', null, container, compact ? 'expl-card is-compact' : 'expl-card');
    card.dataset.explWidget = 'timeline';

    el('div', '1859 — 2026 · 人类把“确定没零点”推进了多远？', card, 'eyebrow');
    el('h3', '167 年无零区推进尺', card, 'expl-title');

    const tabRow = el('div', null, card, 'expl-milestone-tabs');
    tabRow.setAttribute('role', 'group');
    tabRow.setAttribute('aria-label', '选择无零区历史节点');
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
      'aria-label': '临界带 0 到 1 上 1859、1896、1958 与 2026 OpenAI 7/8 无零区域对比图'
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
    bt.textContent = '占右半边 1/4（25%）';

    const txtSym = svgEl('text', { x: sx(0.25), y: y0 + ph / 2 + 4, 'text-anchor': 'middle', fill: '#5a6c64', 'font-size': '11.5' }, svg);
    txtSym.textContent = '对称区域（关于 1/2 对称）';
    const txtY = svgEl('text', { x: 16, y: y0 + ph / 2, 'text-anchor': 'middle', fill: '#5a6c64', 'font-size': '10.5', transform: `rotate(-90 16 ${y0 + ph / 2})` }, svg);
    txtY.textContent = '零点越高 ↑ (t)';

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
    axisNote.textContent = '横向位置（0 到 1，数学上叫实部 Re(s)）· 从 1 推进到 1/2 共 0.500 宽（示意图）';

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

    // Dual independent study lines card (hidden in compact beginner Board 02 view)
    if (!compact && hasLegacy && hasModern) {
      const dual = el('div', null, card, 'expl-dual');
      const left = el('div', null, dual, 'expl-dual-box');
      el('span', '资料线 A · 独立来源', left, 'eyebrow');
      el('strong', '经典英文推导与 5 条形式化声明', left);
      el('p', '收录关于完整黎曼猜想的 6 章推导、21 幅插图、前 100 个零点与 5 条计算机证明声明（外部资料，未在此验证）。', left);
      if (onSwitchDeck) {
        const b = el('button', '看经典推导黑板', left);
        b.type = 'button';
        b.addEventListener('click', () => onSwitchDeck('legacy-rh'));
      }

      const right = el('div', null, dual, 'expl-dual-box');
      el('span', '资料线 B · 独立来源', right, 'eyebrow');
      el('strong', '7/8 无零区专题 & 高精度实验', right);
      el('p', 'OpenAI 2026 年 7/8 无零区主稿导读，以及前 20 / 前 40 个零点的 30 位与 60 位小数精度对比。', right);
      const rActs = el('div', null, right, 'expl-pills');
      if (onSwitchDeck) {
        const b = el('button', '看 7/8 专题黑板', rActs);
        b.type = 'button';
        b.addEventListener('click', () => onSwitchDeck('openai-7-8'));
      }
      if (onOpenItem) {
        const b2 = el('button', '打开高精度实验', rActs, 'primary');
        b2.type = 'button';
        b2.addEventListener('click', () => onOpenItem('deliverable:experiment:openai-7-8'));
      }
    }
    return true;
  }

  // ── Widget C: 3 Counter-Intuitive Flip Cards + 3-Color Honesty Ledger ──
  const QUIZ_CARDS = [
    {
      id: 'finite-vs-infinite',
      question: '就算已经算出很多个零点都在 1/2 线上，为什么还不能算证明？',
      shortAnswer: '因为猜想断言的是「无穷多个」零点，有限检验永远只覆盖零比例。',
      detail: '数值检验非常有用：它能建立直觉、验证计算精度，而且只要找到 1 个偏离临界线的零点就能立刻证伪猜想。但在解析数论历史上，许多规律在极大数值后才首次出现反转（例如著名的 Skewes 数现象），因此无论检验了多少有限个零点，都不能逻辑推出“全部无穷多个都满足”。'
    },
    {
      id: 'seven-eighths-ratio',
      question: 'OpenAI 主稿声明 Re(s) > 7/8 无零点，是不是等于“完成了黎曼猜想的 87.5%”？',
      shortAnswer: '不是。按几何宽度算仅推进了半宽的四分之一（25%）。',
      detail: '所有非平凡零点已知都位于 0 到 1 的临界带内，且关于正中线 1/2 对称。真正需要从右边界 1 向临界线 1/2 清理的半宽只有 0.500。从 1 推进到 7/8（0.875）跨过了 0.125，恰好是这段半宽的 1/4——而且解析数论中越逼近 1/2，技术难度通常越陡峭。'
    },
    {
      id: 'residual-vs-verification',
      question: '把前 40 个零点算到小数点后 60 位、代回检查几乎等于 0，为什么还不能验证猜想？',
      shortAnswer: '因为计算程序按构造就在 1/2 线上找根，并未排查线外区域。',
      detail: '计算程序直接在临界线 Re(s) = 1/2 上构造近似零点。代回检查的误差从约 10⁻²⁹ 降到约 10⁻⁵⁹，只说明这 40 个近似值的小数更准了，并没有对 1/2 < Re(s) < 1 整片区域做独立排查。'
    }
  ];

  function renderHonestyStrip(container) {
    const strip = el('div', null, container, 'honesty-strip');
    strip.dataset.honestyStrip = 'true';
    const items = [
      ['is-green', '●', '已实算：前 20 / 40 个零点高精度误差验证'],
      ['is-amber', '●', '外部进展：7/8 论文与 Alpöge/Lean 独立介绍'],
      ['is-gray', '○', '未运行计算机证明检查器']
    ];
    for (const [cls, dot, text] of items) {
      const chip = el('span', null, strip, `honesty-chip ${cls}`);
      el('span', dot, chip, 'honesty-dot');
      el('span', text, chip);
    }
    return strip;
  }

  function renderMisconceptionsAndLedger(container, { showCards = true, showLedger = true, compact = false, n40Run = null, onOpenItem = null } = {}) {
    const wrap = el('section', null, container, compact ? 'expl-card is-compact' : 'expl-card');
    wrap.dataset.explWidget = 'honesty';

    if (n40Run) {
      const precs = n40Run.parameters?.precisions || [];
      const summaries = precs.map(d => {
        const rs = (n40Run.rows || []).filter(r => r.rootDps === d).map(r => Number(r.evaluationResidual)).filter(Number.isFinite);
        return rs.length ? `${d} 位小数 → 最大验算误差 ${Math.max(...rs).toExponential(2)}` : null;
      }).filter(Boolean);
      const snap = el('div', null, wrap, 'expl-n40-snap');
      el('div', '实验数据概览 · 高精度算零点', snap, 'eyebrow');
      el('p', `共 ${n40Run.rows?.length ?? 0} 行实测记录（80 位高精度验算）：${summaries.join('；')}（误差指代入后接近 0 的数值，如 e-59 ≈ 小数点后 58 个 0，仅反映小数精度，不证明猜想）。`, snap);
      if (onOpenItem) {
        const btn = el('button', '打开高精度算零点实验台', snap, 'primary');
        btn.type = 'button';
        btn.addEventListener('click', () => onOpenItem('deliverable:experiment:openai-7-8'));
      }
    }

    if (showCards) {
      el('div', 'CHECK YOUR INTUITION · 打破“看懂的错觉”', wrap, 'eyebrow');
      el('h3', '先猜一下：3 个最常见的误区', wrap, 'expl-title');
      const list = el('div', null, wrap, compact ? 'expl-quiz-list is-stack' : 'expl-quiz-list');
      for (const q of QUIZ_CARDS) {
        const item = el('div', null, list, 'expl-quiz-card');
        const btn = el('button', null, item, 'expl-quiz-btn');
        btn.type = 'button';
        btn.dataset.quizId = q.id;
        btn.setAttribute('aria-expanded', 'false');
        el('span', q.question, btn, 'expl-quiz-q');
        const cue = el('span', '点击揭晓 ▾', btn, 'expl-quiz-cue');
        const ans = el('div', null, item, 'expl-quiz-ans');
        ans.hidden = true;
        el('strong', q.shortAnswer, ans);
        el('p', q.detail, ans);
        btn.addEventListener('click', () => {
          const open = btn.getAttribute('aria-expanded') === 'true';
          btn.setAttribute('aria-expanded', String(!open));
          ans.hidden = open;
          cue.textContent = open ? '点击揭晓 ▾' : '收起 ▴';
          item.classList.toggle('is-open', !open);
        });
      }
    }

    if (showLedger) {
      const ledger = el('div', null, wrap, 'expl-ledger');
      ledger.dataset.honestyLedger = 'true';
      el('div', '研究边界一览 · 哪些是实算，哪些尚未验证', ledger, 'eyebrow');
      const rows = [
        ['is-green', '已实际计算', '前 20 / 前 40 个零点在 30 位与 60 位小数精度下的验算误差对比。'],
        ['is-amber', '外部进展（未验证）', '分别收录 OpenAI/math 2026 年 7/8 论文介绍与 Alpöge / Lean 完整猜想声明，两条线索彼此独立。'],
        ['is-gray', '未运行计算机证明检查器', 'Lean 等形式化证明检查器未在此运行；阅读资料或查看外部声明不等于已完成证明验证。']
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
        const b1 = el('button', '查看 7/8 与临界线导读', acts);
        b1.type = 'button';
        b1.addEventListener('click', () => onOpenItem('kb:source-guide'));
        const b2 = el('button', '查看书目与论文路线', acts);
        b2.type = 'button';
        b2.addEventListener('click', () => onOpenItem('guide:resource-roadmap'));
      }
    }
    return true;
  }

  function renderNextStepsCard(container, { hasInlineFilm = false, onOpenItem = null, onSwitchDeck = null } = {}) {
    const card = el('section', null, container, 'expl-card is-compact');
    card.dataset.explWidget = 'next-steps';
    el('div', 'NEXT STEPS · 按你的兴趣继续探索', card, 'eyebrow');
    el('h3', '这间教室已经逛完一遍，接下来去哪？', card, 'expl-title');
    el('p', '此时左侧 3D 视口正对着教室右侧东墙的书架。无论你只想再看一段动画课，还是想核对数据与论文，都可以直接从下面进入：', card, 'expl-lead');

    const grid = el('div', null, card, 'expl-next-list');
    const actions = [
      {
        title: '▶ 3Blue1Brown：解析延拓与零点可视化课',
        desc: '约 22 分钟公开视频课（需联网），直观补上复平面几何画面。',
        primary: true,
        run: () => onOpenItem?.('course:3b1b-zeta-analytic')
      },
      {
        title: '🗺 零基础入门与游览地图',
        desc: '三分钟回顾素数阶梯、零点波、1/2 线与 7/8 边界，并规划五站路线。',
        run: () => onOpenItem?.('guide:beginner-start')
      },
      {
        title: '🔬 30 位与 60 位零点精度实验',
        desc: '对比前 20 / 40 个零点在 80 位验算下的误差变化与局限。',
        run: () => onOpenItem?.('deliverable:experiment:openai-7-8')
      },
      {
        title: '📚 书目、课程与论文选读路线',
        desc: '从科普名作、MIT 公开课一路读到 1859 原论文与 2026 前沿文献。',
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
    const zeros = extractLegacyZeros(data);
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
    el('div', '动手看发现 · 前 100 个真实零点', card, 'eyebrow');
    el('h3', '为什么零点像陌生人一样互相躲开？', card, 'expl-title');
    el('p', '如果把雨点随机洒在尺子上，常有两滴紧挨在一起（虚线左边最高）。但把前 100 个零点排上去，0 附近几乎空了——它们像重原子核的能级一样彼此排斥（实线）。', card, 'expl-lead');

    const W = 560, H = 216, pL = 36, pR = 14, pT = 18, pB = 44;
    const pw = W - pL - pR, ph = H - pT - pB;
    const xOf = s => pL + (s / maxS) * pw;
    const yOf = d => pT + ph * (1 - d / maxD);
    const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'spacing-svg', role: 'img', 'aria-label': '99 个标准化零点间距直方图与随机泊松分布、GUE 排斥分布对比' }, card);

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
      title.textContent = `间距 [${(i * step).toFixed(2)}, ${((i + 1) * step).toFixed(2)})：${counts[i]} 个`;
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
    xl.textContent = '相邻零点距离倍数（1.0 = 平均间距；靠近 0 几乎为空说明彼此躲开）';

    const leg = el('div', null, card, 'spacing-legend');
    el('span', '▮ 前 100 个真实零点间距', leg, 'lg-bar');
    el('span', '--- 完全随机（像雨点乱落）', leg, 'lg-poi');
    el('span', '— 互相躲开（像原子核能级）', leg, 'lg-gue');

    const minGap = Math.min(...spacings);
    const maxGap = Math.max(...spacings);
    el('p', `当前最小间距 ${minGap.toFixed(2)}，最大间距 ${maxGap.toFixed(2)}，样本仅 ${spacings.length} 个（不足以证明渐近分布）。想知道算到 500 个零点是不是更像 GUE 曲线？`, card, 'expl-disclaimer');
    if (onOpenQuest) {
      const cta = el('button', '去任务台让 AI 测 500 个零点 →', card, 'cc-quest-link');
      cta.type = 'button';
      cta.addEventListener('click', onOpenQuest);
    }
    return true;
  }

  const api = Object.freeze({
    extractLegacyZeros,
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
