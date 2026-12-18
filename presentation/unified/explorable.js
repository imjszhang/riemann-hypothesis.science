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
    const raw = legacy?.legacyData?.zeros;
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
  function renderPrimeWaveLab(container, { data, compact = false, initialK = 20, initialMaxX = 60, onZeroCountChange = null } = {}) {
    const zeros = extractLegacyZeros(data);
    if (!zeros.length) return false;
    const gammas = zeros.map(z => z.gamma);
    const maxK = gammas.length;
    const state = {
      maxX: initialMaxX === 100 ? 100 : 60,
      k: Math.max(0, Math.min(maxK, initialK)),
      sigma: 0.5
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
    el('div', 'INTERACTIVE LAB · 基于包内已存真实零点', headText, 'eyebrow');
    el('h3', '素数声波 & 反例实验室', headText, 'expl-title');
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

    el(
      'p',
      compact
        ? '拖 K 叠加真实零点看台阶浮现；拖 σ 推离 1/2 看假设误差波放大（全文指引在最下方）。'
        : '先拖动「零点个数 K」，看平滑直线怎样逐步震出踩在素数上的台阶；再试着拖动下方「反例位置 σ」，直观观察一旦出现偏离 1/2 的假设零点，误差波为何会剧烈放大。',
      card,
      'expl-lead'
    );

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

    // Control 1: Zero count K
    const c1 = el('div', null, ctrlGrid, 'expl-ctrl');
    const c1Row = el('div', null, c1, 'expl-ctrl-head');
    const kLabel = el('label', '叠加已存零点个数 K', c1Row);
    const kId = `expl-k-${Math.random().toString(36).slice(2, 7)}`;
    kLabel.htmlFor = kId;
    const kVal = el('span', '', c1Row, 'expl-val');
    const kInput = el('input', null, c1);
    kInput.id = kId; kInput.type = 'range'; kInput.min = '0'; kInput.max = String(maxK); kInput.step = '1'; kInput.value = String(state.k);
    kInput.dataset.explK = 'true';
    const kPresets = el('div', null, c1, 'expl-pills');
    const kPresetBtns = [
      [0, '0 · 平滑线'],
      [15, '15 · 轮廓浮现'],
      [maxK, `${maxK} · 贴合台阶`]
    ].map(([val, label]) => {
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

    // Control 2: Counterfactual sigma
    const c2 = el('div', null, ctrlGrid, 'expl-ctrl');
    const c2Row = el('div', null, c2, 'expl-ctrl-head');
    const sLabel = el('label', '教学反例：把假设零点推离 1/2（σ）', c2Row);
    const sId = `expl-s-${Math.random().toString(36).slice(2, 7)}`;
    sLabel.htmlFor = sId;
    const sVal = el('span', '', c2Row, 'expl-val');
    const sInput = el('input', null, c2);
    sInput.id = sId; sInput.type = 'range'; sInput.min = '0.50'; sInput.max = '0.92'; sInput.step = '0.01'; sInput.value = state.sigma.toFixed(2);
    sInput.dataset.explSigma = 'true';
    const sPresets = el('div', null, c2, 'expl-pills');
    const sPresetBtns = [
      [0.5, '0.50 · 临界线'],
      [0.75, '0.75 · 偏离'],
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

    // Metrics readout
    const metrics = el('div', null, card, 'expl-metrics');
    metrics.dataset.explMetrics = 'true';
    const mRmse = el('div', null, metrics, 'expl-metric-box');
    const mZero = el('div', null, metrics, 'expl-metric-box');
    const mAmp = el('div', null, metrics, 'expl-metric-box');

    const alertBox = el('div', '', card, 'expl-alert');
    alertBox.dataset.explSevenEighths = 'true';
    alertBox.hidden = true;

    const cfBadge = el('p', '', card, 'expl-cf-note');
    cfBadge.dataset.explCfNote = 'true';
    cfBadge.hidden = true;

    const disclaimer = el(
      'p',
      `数据与科学边界：青色曲线 100% 读取包内已保存的前 ${maxK} 个真实临界线零点（results/zeros.csv）做显式公式有限截断演示，不是新的求根运行，也不证明 RH 或 7/8 定理；σ > 0.50 时的赭色虚线为「教学反事实假设」，仅演示若存在一对线外零点 σ ± iγ₁ 时误差振幅 x^σ 的变化，不代表真实存在偏离零点。`,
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

    function paint() {
      const { xs, psi } = getGridData(state.maxX);
      const res = computeExplicitPsi(xs, gammas, state.k, state.sigma);
      const rmse = computeRmse(res.approx, psi);

      card.dataset.currentK = String(state.k);
      card.dataset.currentRmse = rmse.toFixed(4);
      card.dataset.currentSigma = state.sigma.toFixed(2);
      card.dataset.currentAmpRatio = res.cfAmplitudeRatio.toFixed(3);
      card.dataset.exceedsSevenEighths = String(res.exceedsSevenEighths);

      kVal.textContent = `${state.k} / ${maxK}`;
      sVal.textContent = res.hasCounterfactual ? `σ = ${state.sigma.toFixed(2)}（假设偏离）` : 'σ = 0.50（临界线）';
      kPresetBtns.forEach(b => b.setAttribute('aria-pressed', String(Number(b.dataset.explKPreset) === state.k)));
      sPresetBtns.forEach(b => b.setAttribute('aria-pressed', String(Math.abs(Number(b.dataset.explSigmaPreset) - state.sigma) < 0.005)));

      stripDot.setAttribute('cx', String(sx(state.sigma)));
      stripDot.setAttribute('fill', res.hasCounterfactual ? '#a85030' : '#1f624e');
      stripHighlight.setAttribute('opacity', res.exceedsSevenEighths ? '1' : '0');

      setMetric(mRmse, '波形贴合误差 (RMSE)', rmse.toFixed(2), '', '越小越贴近台阶');
      setMetric(
        mZero,
        state.k > 0 ? `第 ${state.k} 个频率高度` : '未叠加零点',
        state.k > 0 ? `γ ≈ ${gammas[state.k - 1].toFixed(2)}` : '仅平滑主项',
        '',
        state.k > 0 ? '零点纵坐标' : '无振荡波'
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
        alertBox.textContent = `已越过 7/8 = 0.875 边界（当前 σ = ${state.sigma.toFixed(2)}）：OpenAI/math Family 003 固定提交主稿（Theorem 1.1）声明 Re(s) > 7/8 开半平面内无此类非平凡零点（上游主稿声明，本项目未重跑 Lean 复核）。`;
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

      // Inline top legend
      ctx.textAlign = 'left';
      ctx.font = '11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      const legend = [
        ['#14352b', false, '真实素数阶梯 ψ(x)'],
        ['#2d8a6e', false, `已存零点波 (K=${state.k})`],
        ...(res.cf ? [['#a85030', true, `假设反例 (σ=${state.sigma.toFixed(2)})`]] : [['rgba(90,108,100,0.65)', true, '趋势线 y=x']])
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
      title: '1859 · 黎曼提出黎曼猜想（目标线 Re(s) = 1/2）',
      tag: '猜想源头 · 原论文',
      widthNote: '目标覆盖全部右侧开半平面 Re(s) > 1/2（半宽 0.500）',
      body: '黎曼在 8 页奠基论文中引入复变量 ζ(s) 与显式公式，提出所有非平凡零点的实部都等于 1/2 的猜想。由于函数方程关于 1/2 对称，“全在 1/2 上”等价于“严格在 1/2 右侧没有任何零点”。',
      attribution: '经典数学史文献（Bernhard Riemann, 1859）；本项目仅提供参考索引与导读。'
    },
    {
      id: '1896',
      year: '1896',
      short: '素数定理',
      title: '1896 · Hadamard 与 de la Vallée Poussin 排除 Re(s) = 1',
      tag: '经典已确立定理',
      widthNote: '仅排除右边界线 Re(s) = 1 本身（固定宽度 = 0）',
      body: '两位数学家各自独立证明 ζ(s) 在竖直线 Re(s) = 1 上没有零点，由此严格证明了素数定理 π(x) ~ x / ln x。这一步说明素数的主趋势是光滑曲线，但尚未给出固定宽度的右侧无零半平面。',
      attribution: '经典解析数论定理（1896）。'
    },
    {
      id: '1958',
      year: '1958',
      short: '经典窄条',
      title: '1958 · Vinogradov–Korobov 经典渐近无零区',
      tag: '经典渐近界',
      widthNote: '随高度 t 增大向 Re(s) = 1 收缩的窄条（非固定宽度半平面）',
      body: '经典方法在 Re(s) = 1 左侧挖出了一条无零区域（宽度约为 c / ((ln t)^(2/3) (ln ln t)^(1/3))），但它会随着纵坐标高度 t 升高而不断贴近 1，无法保证存在某个小于 1 的固定常数 σ₀ 使 Re(s) > σ₀ 全无零点。',
      attribution: '经典解析数论渐近界（1958；详参 Titchmarsh 专著索引）。'
    },
    {
      id: '2026',
      year: '2026',
      short: '7/8 主稿声明',
      title: '2026 · OpenAI/math Family 003 声明 Re(s) > 7/8 无零半平面',
      tag: '上游主稿声明 · 本地 Lean 未重跑',
      widthNote: '推进宽度 1 − 7/8 = 0.125，占半宽 [1/2, 1] 的 1/4（≠ 87.5%）',
      body: 'OpenAI/math 固定提交（2026-09-30 主稿 Theorem 1.1）声明对 ζ(s)、Dirichlet L-函数及一类 Hecke L-函数，在严格大于 7/8 (0.875) 的固定宽度开半平面内无零点（保留 s = 1 极点等前提条件）。',
      attribution: '来源：OpenAI/math 固定提交 3344da59991ed94f9ba711217b29c1d760badfa6；此为上游主稿声明，本项目未在本地重跑 Lean / Comparator 复核，亦与 Alpöge / Lean 社区完整 RH 档案独立归因。'
    }
  ];

  function renderZeroFreeTimeline(container, { data, compact = false, onSwitchDeck = null, onOpenItem = null } = {}) {
    const hasModern = (data?.studies || []).some(s => s.kind === 'zero-precision');
    const hasLegacy = (data?.studies || []).some(s => s.kind === 'legacy');
    if (!hasModern && !hasLegacy) return false;

    let activeId = '2026';
    const card = el('section', null, container, compact ? 'expl-card is-compact' : 'expl-card');
    card.dataset.explWidget = 'timeline';

    el('div', 'FIELD COORDINATES · 临界带无零区历史坐标', card, 'eyebrow');
    el('h3', '167 年无零区推进尺 & 双研究线坐标', card, 'expl-title');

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
    bt.textContent = '半宽 1/4';

    const txtSym = svgEl('text', { x: sx(0.25), y: y0 + ph / 2 + 4, 'text-anchor': 'middle', fill: '#5a6c64', 'font-size': '11.5' }, svg);
    txtSym.textContent = '对称区域（关于 1/2 对称）';
    const txtY = svgEl('text', { x: 16, y: y0 + ph / 2, 'text-anchor': 'middle', fill: '#5a6c64', 'font-size': '10.5', transform: `rotate(-90 16 ${y0 + ph / 2})` }, svg);
    txtY.textContent = '虚部高度 t ↑';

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
    axisNote.textContent = '横轴：实部 Re(s) · 右侧可推进总半宽 = 1 − 1/2 = 0.500（示意图，1958 窄条宽度为概念呈现）';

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

    // Dual independent study lines card (prevents cross-attribution)
    if (hasLegacy && hasModern) {
      const dual = el('div', null, card, 'expl-dual');
      const left = el('div', null, dual, 'expl-dual-box');
      el('span', '来源线 A · 历史快照（独立归因）', left, 'eyebrow');
      el('strong', '原研究 · RH 2026 档案', left);
      el('p', '继承自 2026-11-23 原包（Alpöge / Lean 社区完整 RH 声明快照）：6 章、21 图、100 零点与五条声明阅读器。', left);
      if (onSwitchDeck) {
        const b = el('button', '看原研究黑板', left);
        b.type = 'button';
        b.addEventListener('click', () => onSwitchDeck('legacy-rh'));
      }

      const right = el('div', null, dual, 'expl-dual-box');
      el('span', '来源线 B · 本项目扩展（独立归因）', right, 'eyebrow');
      el('strong', 'OpenAI/math · 7/8 与 N20/N40', right);
      el('p', 'OpenAI Family 003 固定提交 7/8 主稿导读，以及本项目在本机 Fork 实算的 N20 / N40 精度残差对比。', right);
      const rActs = el('div', null, right, 'expl-pills');
      if (onSwitchDeck) {
        const b = el('button', '看 7/8 黑板', rActs);
        b.type = 'button';
        b.addEventListener('click', () => onSwitchDeck('openai-7-8'));
      }
      if (onOpenItem) {
        const b2 = el('button', '打开 N40 仪台', rActs, 'primary');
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
      question: '就算已经算出海量临界线零点（如本包前 100 个，乃至学界检验过的极高高度），为什么还不能替代证明？',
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
      question: '本包 N40 算出的 40 个零点实部全等于 0.5、残差小到 ~10⁻⁵⁹，为什么不能用来验证 RH 或 7/8 定理？',
      shortAnswer: '因为求根函数按构造就在 Re(s) = 1/2 线上找根，并未排查线外区域。',
      detail: '实验脚本调用的 mpmath.zetazero(n) 是在临界线 Re(s) = 1/2 上直接搜索近似零点。80 位重评估残差从 ~10⁻²⁹ 降到 ~10⁻⁵⁹，证明的是“这 40 个近似根的小数精度显著提高了”，而不是对 1/2 < Re(s) < 1 整片区域做过独立排查。'
    }
  ];

  function renderHonestyStrip(container) {
    const strip = el('div', null, container, 'honesty-strip');
    strip.dataset.honestyStrip = 'true';
    const items = [
      ['is-green', '●', '本机已实算：N20 / N40 零点残差 & 127 文件哈希'],
      ['is-amber', '●', '外部声明/历史快照：两线独立归因'],
      ['is-gray', '○', 'Lean / Comparator：not-run（本机未跑证明检查器）']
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
        return rs.length ? `${d} 位求根 → 最大残差 ${Math.max(...rs).toExponential(2)}` : null;
      }).filter(Boolean);
      const snap = el('div', null, wrap, 'expl-n40-snap');
      el('div', 'ACTUAL RUN SNAPSHOT · 左桌 OpenAI N40 实算摘要', snap, 'eyebrow');
      el('p', `${n40Run.label} 共 ${n40Run.rows?.length ?? 0} 行真实记录（80 位重评估）：${summaries.join('；')}（残差指代入后接近 0 的数值误差，如 e-59 ≈ 小数点后 58 个 0，仅反映小数精度，非猜想证明）。`, snap);
      if (onOpenItem) {
        const btn = el('button', '打开完整 N40 交互仪台与图表', snap, 'primary');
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
      el('div', 'HONESTY LEDGER · 一眼看清本包做到了哪一步', ledger, 'eyebrow');
      const rows = [
        ['is-green', '本机已实算并核对', 'OpenAI/math 有限精度实验 N20（40 行）与 N40（80 行，30/60 位求根、80 位重评估），以及旧包 127 份历史文件的逐字节 SHA-256 完整性。'],
        ['is-amber', '继承快照 / 外部来源声明', '原包 2026-11-23 历史归档（Alpöge / Lean 社区完整 RH 声明及五条声明阅读器），以及 OpenAI/math Family 003 固定提交 7/8 主稿声明；两条研究线严格分开归因。'],
        ['is-gray', '尚未本机执行（not-run，未跑证明检查器）', 'Lean 内核重跑与 Comparator 形式化证明复核均为 not-run；阅读文档、匹配文件哈希或查看外部日志不等于本机复核通过。']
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
        const b1 = el('button', '查看完整主张边界', acts);
        b1.type = 'button';
        b1.addEventListener('click', () => onOpenItem('kb:claims'));
        const b2 = el('button', '查看完整来源注册表', acts);
        b2.type = 'button';
        b2.addEventListener('click', () => onOpenItem('kb:sources'));
      }
    }
    return true;
  }

  function renderNextStepsCard(container, { hasInlineFilm = false, onOpenItem = null, onSwitchDeck = null } = {}) {
    const card = el('section', null, container, 'expl-card is-compact');
    card.dataset.explWidget = 'next-steps';
    el('div', 'NEXT STEPS · 按你的兴趣继续探索', card, 'eyebrow');
    el('h3', '这间教室已经逛完一遍，接下来去哪？', card, 'expl-title');
    el('p', '此时左侧 3D 视口正对着教室右侧东墙的放映幕与分级书架。无论你只想再看一段短片，还是想亲手跑代码、深入论文，都可以直接从下面进入：', card, 'expl-lead');

    const grid = el('div', null, card, 'expl-next-list');
    const actions = [
      {
        title: hasInlineFilm ? '▶ 立即观看 89.5 秒研究短片（自动循环）' : '▶ 查看 89.5 秒研究短片与精选视频课',
        desc: '串联问题、7/8 区域、精度残差与局限，同架还收录 3Blue1Brown / Quanta 动画课。',
        primary: true,
        run: () => onOpenItem?.('film:riemann-zeros-residuals', { mode: 'theater' })
      },
      {
        title: '📚 查看新手 Python 探索脚本模板',
        desc: '随包附带「素数声波」与「临界带地形图」两份可运行模板，在本地 Python 或 Open-Science Fork 后即可改参数出图。',
        run: () => onOpenItem?.('guide:starter-templates')
      },
      {
        title: '🧭 如何在 Open-Science 中 Fork 续做',
        desc: '查看 4 步交互上手路线与 AI 协学提问起手话术。',
        run: () => onOpenItem?.('guide:interactive-research')
      },
      {
        title: '🔬 切换硬核黑板墙核对原始细节',
        desc: '随时在「原研究 · RH 2026」与「OpenAI · 7/8」黑板墙间切换，并在详情里打开「过程与溯源」。',
        run: () => onSwitchDeck?.('legacy-rh')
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

  const api = Object.freeze({
    extractLegacyZeros,
    sievePrimes,
    buildGrid,
    computeExactPsi,
    computeExplicitPsi,
    computeRmse,
    MILESTONES,
    QUIZ_CARDS,
    renderPrimeWaveLab,
    renderZeroFreeTimeline,
    renderHonestyStrip,
    renderMisconceptionsAndLedger,
    renderNextStepsCard
  });
  if (typeof window !== 'undefined') window.RiemannExplorable = api;
  if (typeof globalThis !== 'undefined') globalThis.RiemannExplorable = api;
})();
