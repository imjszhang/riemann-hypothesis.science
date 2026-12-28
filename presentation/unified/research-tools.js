/* 工具台：五件离线工具，共用一套可验证的数学函数、Worker/分段降级、导出与 Python 命令生成。
 * 不依赖网络；不向页面注入外部 HTML；所有数值结果都标明方法与局限。 */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;

  // ───────────────────────── pure math (self-contained for Worker source) ─────────────────────────
  function cadd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function csub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function cdiv(a, b) { const d = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }
  function clog(a) { return [Math.log(Math.hypot(a[0], a[1])), Math.atan2(a[1], a[0])]; }
  function bernoulli2() { return [1 / 6, -1 / 30, 1 / 42, -1 / 30, 5 / 66, -691 / 2730, 7 / 6, -3617 / 510, 43867 / 798, -174611 / 330, 854513 / 138, -236364091 / 2730]; }
  function factorialInt(n) { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; }
  function lgammaComplex(zr, zi) {
    const B = bernoulli2();
    let x = zr, y = zi, cr = 0, ci = 0;
    while (Math.hypot(x, y) < 12) { const l = clog([x, y]); cr -= l[0]; ci -= l[1]; x += 1; }
    const lz = clog([x, y]);
    let rr = (x - 0.5) * lz[0] - y * lz[1] - x + 0.5 * Math.log(2 * Math.PI);
    let ri = (x - 0.5) * lz[1] + y * lz[0] - y;
    const inv = cdiv([1, 0], [x, y]);
    const inv2 = cmul(inv, inv);
    let zp = inv;
    for (let k = 1; k <= 12; k++) {
      const coef = B[k - 1] / (2 * k * (2 * k - 1));
      rr += coef * zp[0]; ri += coef * zp[1];
      zp = cmul(zp, inv2);
    }
    return [rr + cr, ri + ci];
  }
  function thetaRiemannSiegel(t) { const g = lgammaComplex(0.25, t / 2); return g[1] - 0.5 * t * Math.log(Math.PI); }
  function zetaEulerMaclaurin(sigma, t, N, M) {
    const B = bernoulli2();
    let sr = 0, si = 0;
    for (let n = 1; n < N; n++) {
      const ln = Math.log(n), r = Math.pow(n, -sigma), ang = -t * ln;
      sr += r * Math.cos(ang); si += r * Math.sin(ang);
    }
    const s = [sigma, t];
    const Nln = Math.log(N), Nms = Math.exp(-sigma * Nln), ang = -t * Nln;
    const NmsC = [Nms * Math.cos(ang), Nms * Math.sin(ang)];
    const N1msC = [N * NmsC[0], N * NmsC[1]];
    let res = cadd([sr, si], cdiv(N1msC, csub(s, [1, 0])));
    res = cadd(res, [0.5 * NmsC[0], 0.5 * NmsC[1]]);
    let poch = [1, 0], Npow = NmsC;
    const invN2 = 1 / (N * N);
    for (let k = 1; k <= M; k++) {
      if (k === 1) { poch = cadd(s, [0, 0]); Npow = [Npow[0] / N, Npow[1] / N]; }
      else { poch = cmul(poch, cadd(s, [2 * k - 3, 0])); poch = cmul(poch, cadd(s, [2 * k - 2, 0])); Npow = [Npow[0] * invN2, Npow[1] * invN2]; }
      const coef = B[k - 1] / factorialInt(2 * k);
      const term = cmul(poch, Npow);
      res = cadd(res, [coef * term[0], coef * term[1]]);
    }
    return res;
  }
  function zetaValue(sigma, t) {
    const N = Math.max(24, Math.ceil(Math.abs(t) / 2));
    return zetaEulerMaclaurin(sigma, t, N, 12);
  }
  function zOnCriticalLine(t, N, M) {
    const th = thetaRiemannSiegel(t), z = zetaEulerMaclaurin(0.5, t, N, M);
    const er = Math.cos(th), ei = Math.sin(th);
    return er * z[0] - ei * z[1];
  }
  function scanZerosRange(opts, onProgress) {
    const maxHeight = Math.min(1500, Math.max(20, Number(opts.maxHeight) || 1500));
    const maxIndex = Math.min(1000, Math.max(1, Number(opts.maxIndex) || 1000));
    const step = 0.2;
    const zeros = [];
    let prevT = 0.2, prevZ = zOnCriticalLine(prevT, Math.max(24, Math.ceil(prevT / 2)), 12);
    let scanned = 0;
    for (let t = prevT + step; t <= maxHeight + 1e-9; t += step) {
      const N = Math.max(24, Math.ceil(t / 2));
      const z = zOnCriticalLine(t, N, 12);
      if (prevZ * z < 0) {
        let a = prevT, b = t, fa = prevZ;
        for (let i = 0; i < 52; i++) {
          const m = (a + b) / 2;
          const fm = zOnCriticalLine(m, Math.max(24, Math.ceil(m / 2)), 12);
          if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
          if (b - a < 2e-14) break;
        }
        zeros.push((a + b) / 2);
        if (zeros.length >= maxIndex) break;
      }
      prevT = t; prevZ = z;
      scanned++;
      if (onProgress && scanned % 80 === 0) onProgress({ scanned, t, found: zeros.length });
    }
    if (onProgress) onProgress({ scanned, t: maxHeight, found: zeros.length, done: true });
    return zeros;
  }
  function sievePrimes(limit) {
    const n = Math.floor(Number(limit) || 0);
    if (n < 2) return [];
    const flags = new Uint8Array(n + 1); flags.fill(1, 2);
    for (let p = 2; p * p <= n; p++) { if (!flags[p]) continue; for (let m = p * p; m <= n; m += p) flags[m] = 0; }
    const out = []; for (let i = 2; i <= n; i++) if (flags[i]) out.push(i);
    return out;
  }
  function computePsiExact(xs, maxX) {
    const primes = sievePrimes(maxX), jumps = [];
    for (const p of primes) { const lp = Math.log(p); for (let pk = p; pk <= maxX; pk *= p) jumps.push([pk, lp]); }
    jumps.sort((a, b) => a[0] - b[0]);
    const psi = new Float64Array(xs.length); let acc = 0, j = 0;
    for (let i = 0; i < xs.length; i++) { while (j < jumps.length && jumps[j][0] <= xs[i]) { acc += jumps[j][1]; j++; } psi[i] = acc; }
    return { psi, primes };
  }
  function computePsiExplicit(xs, gammas, k) {
    const count = Math.max(0, Math.min(Math.floor(k), gammas.length));
    const out = new Float64Array(xs.length);
    const LOG_TWO_PI = Math.log(2 * Math.PI);
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i], lx = Math.log(x), sx = Math.sqrt(x);
      let wave = 0;
      for (let m = 0; m < count; m++) { const g = gammas[m], th = g * lx; wave += (2 * sx * (0.5 * Math.cos(th) + g * Math.sin(th))) / (0.25 + g * g); }
      out[i] = x - LOG_TWO_PI - 0.5 * Math.log(1 - 1 / (x * x)) - wave;
    }
    return out;
  }
  function rmse(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s / Math.max(1, a.length)); }
  function normalizedSpacings(zeros) {
    const zs = zeros.slice().sort((a, b) => a - b), out = [];
    for (let i = 0; i < zs.length - 1; i++) {
      const g1 = zs[i], g2 = zs[i + 1], mid = (g1 + g2) / 2;
      const density = Math.log(mid / (2 * Math.PI)) / (2 * Math.PI);
      if (Number.isFinite(density) && density > 0) out.push((g2 - g1) * density);
    }
    return out;
  }
  function poissonCurve(s) { return Math.exp(-s); }
  function gueCurve(s) { return (32 / (Math.PI * Math.PI)) * s * s * Math.exp(-(4 / Math.PI) * s * s); }
  function histogramDensity(values, bins, maxS) {
    const step = maxS / bins, counts = new Array(bins).fill(0);
    for (const v of values) { const i = Math.min(bins - 1, Math.max(0, Math.floor(v / step))); counts[i]++; }
    return { step, counts, density: counts.map(c => c / (Math.max(1, values.length) * step)) };
  }
  function curveRms(density, step, fn) {
    let s = 0;
    for (let i = 0; i < density.length; i++) { const x = (i + 0.5) * step, d = density[i] - fn(x); s += d * d; }
    return Math.sqrt(s / density.length);
  }
  function curveRmsContinuous(values, fn, lo, hi) {
    if (!values.length) return 0;
    let s = 0, n = 200;
    const step = (hi - lo) / n;
    for (let i = 0; i < n; i++) { const x = lo + (i + 0.5) * step; const d = fn(x); s += d * d; }
    return Math.sqrt(s / n);
  }
  function cdfDiff(values, fn, lo, hi) {
    // empirical CDF vs model CDF area difference (RMS), used only as a rough comparison
    if (!values.length) return 0;
    const sorted = values.slice().sort((a, b) => a - b);
    const n = 120; let sum = 0;
    for (let i = 0; i < n; i++) {
      const x = lo + ((i + 0.5) / n) * (hi - lo);
      let c = 0; while (c < sorted.length && sorted[c] <= x) c++;
      let model = 0; const steps = 80;
      for (let j = 0; j < steps; j++) { const y = ((j + 0.5) / steps) * x; model += fn(y) * (x / steps); }
      const d = c / sorted.length - model; sum += d * d;
    }
    return Math.sqrt(sum / n);
  }

  // ───────────────────────── limits & metadata ─────────────────────────
  const LIMITS = Object.freeze({
    zeroMaxIndex: 1000,
    zeroMaxHeight: 1500,
    zetaSigmaMin: 0.1,
    zetaSigmaMax: 2.0,
    zetaAbsTMax: 100,
    primeMaxX: 2000,
    spacingMaxIndex: 1000
  });
  // 第 n 个零点的高度上界估计（对渐近公式做保守放大），只用来决定扫描高度；结果以实际扫描为准。
  function heightForIndex(n) {
    const k = Math.max(1, Math.round(Number(n) || 1));
    if (k < 20) return Math.min(LIMITS.zeroMaxHeight, Math.max(60, k * 2 + 40));
    const est = 2 * Math.PI * k / Math.log(k / (2 * Math.PI));
    return Math.min(LIMITS.zeroMaxHeight, Math.ceil(est * 1.25 + 10));
  }
  const TOOL_META = window.ClassroomI18n.table(() => ({
    'zero-calculator': {
      title: uiText('tools.zeros'), question: uiText('tools.zerosHint'),
      method: uiText('tools.zerosMethod'),
      limits: uiText('tools.zerosLimit')
    },
    'zeta-viewer': {
      title: uiText('tools.zeta'), question: uiText('tools.zetaHint'),
      method: uiText('tools.zetaMethod'),
      limits: uiText('tools.zetaLimit', LIMITS.zetaSigmaMin, LIMITS.zetaSigmaMax, LIMITS.zetaAbsTMax)
    },
    'prime-zero-workbench': {
      title: uiText('tools.waves'), question: uiText('tools.wavesHint'),
      method: uiText('tools.wavesMethod'),
      limits: uiText('tools.wavesLimit')
    },
    'spacing-stats': {
      title: uiText('tools.spacing'), question: uiText('tools.spacingHint'),
      method: uiText('tools.spacingMethod'),
      limits: uiText('tools.spacingLimit')
    },
    'data-table': {
      title: uiText('tools.data'), question: uiText('tools.dataHint'),
      method: uiText('tools.dataMethod'),
      limits: uiText('tools.dataLimit')
    }
  }));

  // ───────────────────────── zero computation service (Worker → chunked fallback) ─────────────────────────
  const zeroCache = { zeros: [], coveredIndex: 0, coveredHeight: 0 };
  function buildWorkerSource() {
    const fns = [cadd, csub, cmul, cdiv, clog, bernoulli2, factorialInt, lgammaComplex, thetaRiemannSiegel, zetaEulerMaclaurin, zOnCriticalLine, scanZerosRange];
    return fns.map(f => f.toString()).join('\n') + '\nself.onmessage=function(e){try{var zeros=scanZerosRange(e.data,function(p){self.postMessage({type:"progress",p:p});});self.postMessage({type:"done",zeros:zeros});}catch(err){self.postMessage({type:"error",message:String(err&&err.message||err)});}};';
  }
  function canUseWorker(ctx) {
    if (ctx && ctx.forceNoWorker) return false;
    try { return typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'; } catch { return false; }
  }
  function computeZerosFallback(opts, onProgress, token) {
    return new Promise((resolve, reject) => {
      const maxHeight = Math.min(LIMITS.zeroMaxHeight, Math.max(20, Number(opts.maxHeight) || 1500));
      const maxIndex = Math.min(LIMITS.zeroMaxIndex, Math.max(1, Number(opts.maxIndex) || 1000));
      const step = 0.2, zeros = [];
      let prevT = 0.2, prevZ = zOnCriticalLine(prevT, Math.max(24, Math.ceil(prevT / 2)), 12);
      let t = prevT + step, scanned = 0;
      function chunk() {
        if (token && token.cancelled) { reject(new Error('cancelled')); return; }
        const t0 = Date.now();
        while (t <= maxHeight + 1e-9 && Date.now() - t0 < 22) {
          const N = Math.max(24, Math.ceil(t / 2));
          const z = zOnCriticalLine(t, N, 12);
          if (prevZ * z < 0) {
            let a = prevT, b = t, fa = prevZ;
            for (let i = 0; i < 52; i++) {
              const m = (a + b) / 2, fm = zOnCriticalLine(m, Math.max(24, Math.ceil(m / 2)), 12);
              if (fa * fm <= 0) b = m; else { a = m; fa = fm; }
              if (b - a < 2e-14) break;
            }
            zeros.push((a + b) / 2);
            if (zeros.length >= maxIndex) { onProgress && onProgress({ scanned, t, found: zeros.length, done: true }); resolve(zeros); return; }
          }
          prevT = t; prevZ = z; t += step; scanned++;
          if (scanned % 80 === 0) onProgress && onProgress({ scanned, t, found: zeros.length });
        }
        if (t > maxHeight + 1e-9) { onProgress && onProgress({ scanned, t: maxHeight, found: zeros.length, done: true }); resolve(zeros); return; }
        setTimeout(chunk, 0);
      }
      setTimeout(chunk, 0);
    });
  }
  function computeZerosAsync(opts, ctx, onProgress, token) {
    const maxHeight = Math.min(LIMITS.zeroMaxHeight, Math.max(20, Number(opts.maxHeight) || 1500));
    const maxIndex = Math.min(LIMITS.zeroMaxIndex, Math.max(1, Number(opts.maxIndex) || 1000));
    const request = { maxHeight, maxIndex };
    const covered = zeroCache.coveredIndex >= maxIndex && zeroCache.coveredHeight >= maxHeight;
    if (covered) {
      const z = zeroCache.zeros.filter(v => v <= maxHeight + 1e-9).slice(0, maxIndex);
      onProgress && onProgress({ scanned: 0, t: maxHeight, found: z.length, done: true, cached: true });
      return Promise.resolve(z);
    }
    if (token && token.cancelled) return Promise.reject(new Error('cancelled'));
    if (canUseWorker(ctx)) {
      return new Promise((resolve, reject) => {
        let worker = null, url = null, settled = false;
        const finish = (fn, v) => { if (settled) return; settled = true; try { worker && worker.terminate(); } catch {} try { url && URL.revokeObjectURL(url); } catch {} fn(v); };
        try {
          const blob = new Blob([buildWorkerSource()], { type: 'text/javascript' });
          url = URL.createObjectURL(blob);
          worker = new Worker(url);
          const fallback = () => {
            if (settled) return; settled = true;
            try { worker && worker.terminate(); } catch {} try { url && URL.revokeObjectURL(url); } catch {}
            computeZerosFallback(request, onProgress, token).then(resolve, reject);
          };
          worker.onmessage = e => {
            const d = e.data || {};
            if (d.type === 'progress') onProgress && onProgress(d.p);
            else if (d.type === 'done') {
              zeroCache.zeros = d.zeros.slice(); zeroCache.coveredIndex = Math.max(zeroCache.coveredIndex, Math.min(d.zeros.length, maxIndex)); zeroCache.coveredHeight = Math.max(zeroCache.coveredHeight, maxHeight);
              finish(resolve, d.zeros);
            } else if (d.type === 'error') fallback();
          };
          worker.onerror = fallback;
          worker.postMessage(request);
          if (token) token.onCancel = () => { if (!settled) { settled = true; try { worker.terminate(); } catch {} try { url && URL.revokeObjectURL(url); } catch {} reject(new Error('cancelled')); } };
        } catch { fallback(); }
      });
    }
    return computeZerosFallback(request, onProgress, token).then(z => {
      zeroCache.zeros = z.slice(); zeroCache.coveredIndex = Math.max(zeroCache.coveredIndex, z.length); zeroCache.coveredHeight = Math.max(zeroCache.coveredHeight, maxHeight);
      return z;
    });
  }

  // ───────────────────────── tool state ─────────────────────────
  const defaults = {
    'zero-calculator': { mode: 'index', first: 300, last: 500, tMin: 100, tMax: 200, result: null, previous: null },
    'zeta-viewer': { sigma: 0.5, t: 14.134725, result: null, previous: null },
    'prime-zero-workbench': { maxX: 100, zeroCount: 20, result: null, previous: null },
    'spacing-stats': { first: 300, last: 500, bins: 15, showPoisson: true, showGue: true, result: null, previous: null },
    'data-table': { tab: 'zeros', filter: '' }
  };
  const state = JSON.parse(JSON.stringify(defaults));
  function getParams(id) { return state[id] ? { ...state[id] } : null; }
  function setParams(id, patch) { if (!state[id]) return false; Object.assign(state[id], patch); return true; }

  // ───────────────────────── DOM helpers ─────────────────────────
  const el = (tag, cls, text, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== null && text !== undefined) n.textContent = String(text); if (parent) parent.append(n); return n; };
  const btn = (text, parent, fn, cls) => { const b = el('button', cls || '', text, parent); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const input = (parent, { type = 'number', value = '', min, max, step, label, id, onInput } = {}) => {
    const wrap = el('label', 'rt-field', null, parent);
    if (label) el('span', '', label, wrap);
    const n = el('input', '', null, wrap); n.type = type; if (value !== '' && value !== undefined) n.value = String(value);
    if (min !== undefined) n.min = String(min); if (max !== undefined) n.max = String(max); if (step !== undefined) n.step = String(step);
    if (id) n.id = id;
    if (onInput) n.addEventListener('input', () => onInput(n.value));
    return n;
  };
  const fmt = (v, d = 10) => Number.isFinite(Number(v)) ? Number(v).toFixed(d) : '—';
  function download(ctx, filename, text, mime = 'text/plain;charset=utf-8') {
    if (ctx.download) return ctx.download(filename, text, mime);
    try {
      const blob = new Blob([text], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = filename; a.rel = 'noopener';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 2000);
      ctx.notify && ctx.notify(uiText('tools.exported') + filename);
      return true;
    } catch { ctx.notify && ctx.notify(uiText('tools.manual')); return false; }
  }
  function downloadCanvas(ctx, filename, canvas) {
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a'); a.href = url; a.download = filename; a.rel = 'noopener';
      document.body.append(a); a.click(); a.remove();
      ctx.notify && ctx.notify(uiText('tools.imageSaved') + filename);
      return true;
    } catch { ctx.notify && ctx.notify(uiText('tools.noImages')); return false; }
  }
  function makeCanvas(parent, w = 640, h = 300) {
    const c = el('canvas', 'rt-canvas', null, parent); c.width = w; c.height = h; c.setAttribute('role', 'img'); return c;
  }
  function drawAxes(g, W, H, pad, xTicks, yTicks, xLabel, yLabel, mapX, mapY) {
    g.clearRect(0, 0, W, H);
    g.fillStyle = '#fbf9f3'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(27,51,44,.35)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(pad.l, pad.t); g.lineTo(pad.l, H - pad.b); g.lineTo(W - pad.r, H - pad.b); g.stroke();
    g.fillStyle = '#5a6c64'; g.font = '11px ui-monospace,monospace'; g.textAlign = 'center'; g.textBaseline = 'top';
    for (const t of xTicks) { const x = mapX(t); g.fillText(String(t), x, H - pad.b + 5); }
    g.textAlign = 'right'; g.textBaseline = 'middle';
    for (const t of yTicks) { const y = mapY(t); g.fillText(String(t), pad.l - 5, y); }
    g.textAlign = 'center'; g.textBaseline = 'bottom'; g.fillStyle = '#1b332c';
    if (xLabel) g.fillText(xLabel, (pad.l + W - pad.r) / 2, H - 2);
    if (yLabel) { g.save(); g.translate(12, (pad.t + H - pad.b) / 2); g.rotate(-Math.PI / 2); g.fillText(yLabel, 0, 0); g.restore(); }
  }

  // ───────────────────────── Python commands ─────────────────────────
  function pythonCommand(toolId, params = state[toolId]) {
    return window.ClassroomI18n.scriptCommand(scriptInvocation(toolId, params));
  }
  function scriptInvocation(toolId, params) {
    if (toolId === 'zero-calculator') {
      if (params.mode === 'height') return `python3 research/starters/zero_calculator.py --t-min ${params.tMin} --t-max ${params.tMax} --dps 15`;
      return `python3 research/starters/zero_calculator.py --first ${params.first} --last ${params.last} --dps 15`;
    }
    if (toolId === 'zeta-viewer') return `python3 research/starters/zeta_value.py --sigma ${params.sigma} --t ${params.t} --dps 30`;
    if (toolId === 'prime-zero-workbench') return `python3 research/starters/explore_prime_waves.py --max-x ${params.maxX} --ks 0,${Math.max(1, Math.round(params.zeroCount / 2))},${params.zeroCount} --out-dir explore-prime-waves-out`;
    if (toolId === 'spacing-stats') return `python3 research/starters/zero_spacing.py --first ${params.first} --last ${params.last} --bins ${params.bins} --dps 15`;
    if (toolId === 'data-table') return 'python3 research/starters/zero_calculator.py --first 1 --last 100 --dps 15';
    return '';
  }

  // ───────────────────────── rendering ─────────────────────────
  function toolHeader(container, toolId, ctx) {
    const meta = TOOL_META[toolId];
    const head = el('header', 'rt-head', null, container);
    el('p', 'rt-eyebrow', uiText('tools.bench') + meta.title, head);
    el('h3', 'rt-title', meta.question, head);
    return head;
  }
  function methodsFold(container, toolId) {
    const meta = TOOL_META[toolId];
    const d = el('details', 'rt-fold', null, container);
    el('summary', '', uiText('tools.methods'), d);
    el('p', 'rt-muted', uiText('tools.method') + meta.method, d);
    el('p', 'rt-muted', uiText('tools.limit') + meta.limits, d);
  }
  function commandBlock(container, toolId, ctx, params) {
    const cmd = pythonCommand(toolId, params);
    const wrap = el('div', 'rt-cmd', null, container);
    el('p', 'rt-eyebrow', uiText('tools.python'), wrap);
    const pre = el('pre', 'rt-code', null, wrap); const code = el('code', '', cmd, pre);
    const row = el('div', 'rt-actions', null, wrap);
    btn(uiText('tools.copy'), row, () => { if (ctx.copy) ctx.copy(cmd); ctx.notify && ctx.notify(uiText('tools.copied')); }, 'rt-btn');
    return { cmd, row };
  }
  function actionsRow(container, items) {
    const row = el('div', 'rt-actions', null, container);
    for (const it of items) { if (it) btn(it.label, row, it.fn, it.cls || 'rt-btn'); }
    return row;
  }
  function showBusy(container, text, onCancel) {
    const box = el('div', 'rt-busy', null, container); box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
    el('span', '', text, box);
    const bar = el('div', 'rt-progress', null, box); const fill = el('i', '', null, bar);
    let cancelBtn = null;
    if (onCancel) cancelBtn = btn(uiText('tools.cancel'), box, onCancel, 'rt-btn');
    return { box, fill, cancelBtn, set(t, pct) { const s = box.querySelector('span'); if (s) s.textContent = t; if (fill) fill.style.width = Math.round(Math.max(0, Math.min(1, pct || 0)) * 100) + '%'; }, close() { box.remove(); } };
  }

  // Language changes replace the form, but keep the running job's status node.
  // A closed or different tool must never be overwritten by a late completion.
  function showJobError(container, busy, ctx, error) {
    if (!container.contains(busy.box)) return;
    if (error?.message === 'cancelled') ctx.notify?.(uiText('tools.cancelled'));
    else el('p', 'rt-error', uiText('tools.error') + (error?.message || error), busy.box.parentElement);
  }
  function finishJob(container, busy) {
    if (container.contains(busy.box)) container.querySelector('.rt-primary').disabled = false;
    busy.close();
  }

  // ── 1. zero calculator ──
  function renderZeroCalculator(container, ctx) {
    const st = state['zero-calculator'];
    toolHeader(container, 'zero-calculator', ctx);
    const form = el('div', 'rt-form', null, container);
    const seg = el('div', 'rt-seg', null, form); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', uiText('tools.mode'));
    const bIdx = btn(uiText('tools.byIndex'), seg, () => { st.mode = 'index'; render(container, ctx); }, 'rt-segbtn');
    const bH = btn(uiText('tools.byHeight'), seg, () => { st.mode = 'height'; render(container, ctx); }, 'rt-segbtn');
    bIdx.setAttribute('aria-pressed', String(st.mode === 'index')); bH.setAttribute('aria-pressed', String(st.mode === 'height'));
    let firstIn, lastIn, tMinIn, tMaxIn;
    if (st.mode === 'index') {
      firstIn = input(form, { label: uiText('tools.start'), value: st.first, min: 1, max: LIMITS.zeroMaxIndex, step: 1, id: 'zc-first', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.first = n; } });
      lastIn = input(form, { label: uiText('tools.end'), value: st.last, min: 1, max: LIMITS.zeroMaxIndex, step: 1, id: 'zc-last', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.last = n; } });
    } else {
      tMinIn = input(form, { label: uiText('tools.minHeight'), value: st.tMin, min: 1, max: LIMITS.zeroMaxHeight, step: 0.1, id: 'zc-tmin', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.tMin = n; } });
      tMaxIn = input(form, { label: uiText('tools.maxHeight'), value: st.tMax, min: 1, max: LIMITS.zeroMaxHeight, step: 0.1, id: 'zc-tmax', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.tMax = n; } });
    }
    const presets = el('div', 'rt-presets', null, form);
    const applyPreset = p => { Object.assign(st, p); render(container, ctx); };
    btn(uiText('tools.first100'), presets, () => applyPreset({ mode: 'index', first: 1, last: 100 }), 'rt-chip');
    btn(uiText('tools.mid'), presets, () => applyPreset({ mode: 'index', first: 300, last: 500 }), 'rt-chip');
    btn(uiText('tools.high'), presets, () => applyPreset({ mode: 'index', first: 1000, last: 1000 }), 'rt-chip');
    btn(uiText('tools.heights'), presets, () => applyPreset({ mode: 'height', tMin: 100, tMax: 200 }), 'rt-chip');
    const runRow = el('div', 'rt-actions', null, form);
    const runBtn = btn(uiText('tools.calculate'), runRow, run, 'rt-btn rt-primary');
    const out = el('div', 'rt-out', null, container);
    methodsFold(container, 'zero-calculator');
    commandBlock(container, 'zero-calculator', ctx, st);
    let token = null, busy = null;
    async function run() {
      const p = { ...st };
      if (p.mode === 'index') {
        p.first = Math.max(1, Math.min(LIMITS.zeroMaxIndex, Math.round(Number(firstIn.value) || 1)));
        p.last = Math.max(p.first, Math.min(LIMITS.zeroMaxIndex, Math.round(Number(lastIn.value) || p.first)));
        Object.assign(st, { first: p.first, last: p.last });
      } else {
        p.tMin = Math.max(0.1, Math.min(LIMITS.zeroMaxHeight, Number(tMinIn.value) || 0.1));
        p.tMax = Math.max(p.tMin, Math.min(LIMITS.zeroMaxHeight, Number(tMaxIn.value) || p.tMin));
        Object.assign(st, { tMin: p.tMin, tMax: p.tMax });
      }
      if (busy) { busy.close(); busy = null; }
      token = { cancelled: false };
      runBtn.disabled = true;
      busy = showBusy(out, uiText('tools.calculating'), () => { token.cancelled = true; if (token.onCancel) token.onCancel(); });
      out.querySelector('.rt-busy')?.scrollIntoView?.({ block: 'nearest' });
      try {
        const needHeight = p.mode === 'height' ? Math.min(LIMITS.zeroMaxHeight, p.tMax + 0.2) : heightForIndex(p.last);
        const needIndex = p.mode === 'index' ? p.last : LIMITS.zeroMaxIndex;
        const zeros = await computeZerosAsync({ maxHeight: needHeight, maxIndex: needIndex }, ctx, prog => {
          if (!busy) return;
          const pct = prog.t ? prog.t / needHeight : 0;
          busy.set(uiText('tools.progress', fmt(prog.t, 1), prog.found), pct);
        }, token);
        if (token.cancelled || !container.contains(busy.box)) return;
        const rows = [];
        for (let i = 0; i < zeros.length; i++) {
          const idx = i + 1, h = zeros[i];
          if (p.mode === 'index' && (idx < p.first || idx > p.last)) continue;
          if (p.mode === 'height' && (h < p.tMin || h > p.tMax)) continue;
          rows.push({ index: idx, height: h, gap: i > 0 ? h - zeros[i - 1] : null });
        }
        if (p.mode === 'index' && rows.length < (p.last - p.first + 1)) {
          // height cap reached before the requested index
          ctx.notify && ctx.notify(uiText('tools.reached'));
        }
        const result = { mode: p.mode, params: p, rows, scannedZeros: zeros.length };
        st.previous = st.result; st.result = result;
        render(container, ctx);
      } catch (e) {
        showJobError(container, busy, ctx, e);
      } finally {
        finishJob(container, busy);
        busy = null;
        token = null;
      }
    }
    const r = st.result, prev = st.previous;
    if (r) {
      const card = el('section', 'rt-result', null, out);
      const head = el('div', 'rt-result-head', null, card);
      el('h4', '', uiText('tools.result', r.rows.length), head);
      if (prev) el('span', 'rt-badge', uiText('tools.compare'), head);
      if (prev) {
        const cmp = el('p', 'rt-muted', null, card);
        cmp.textContent = uiText('tools.previous', prev.rows.length) + (prev.rows[0] ? uiText('tools.first', fmt(prev.rows[0].height, 6)) : '') + uiText('tools.now', r.rows.length) + (r.rows[0] ? uiText('tools.first', fmt(r.rows[0].height, 6)) : '');
      }
      if (r.rows.length) {
        el('p', 'rt-readout', uiText('tools.bounds', fmt(r.rows[0].height, 10), fmt(r.rows[r.rows.length - 1].height, 10)), card);
        const canvas = makeCanvas(card, 640, 300);
        const g = canvas.getContext('2d');
        const hs = r.rows.map(x => x.height);
        const lo = Math.min(...hs) - 1, hi = Math.max(...hs) + 1;
        const pad = { l: 64, r: 18, t: 16, b: 34 }, W = canvas.width, H = canvas.height;
        const mapY = v => pad.t + (H - pad.t - pad.b) * (1 - (v - lo) / Math.max(1e-9, hi - lo));
        const mapX = i => pad.l + (W - pad.l - pad.r) * (r.rows.length <= 1 ? 0.5 : i / (r.rows.length - 1));
        const yTicks = [0, 0.25, 0.5, 0.75, 1].map(k => +(lo + (hi - lo) * k).toFixed(1));
        drawAxes(g, W, H, pad, r.rows.length <= 1 ? [r.rows[0].index] : [r.rows[0].index, r.rows[Math.floor(r.rows.length / 2)].index, r.rows[r.rows.length - 1].index], yTicks, uiText('tools.index'), uiText('tools.height'), mapX, mapY);
        g.strokeStyle = '#2a7353'; g.lineWidth = 1.6; g.beginPath();
        r.rows.forEach((row, i) => { const x = mapX(i), y = mapY(row.height); if (i === 0) g.moveTo(x, y); else g.lineTo(x, y); });
        g.stroke();
        g.fillStyle = '#a85030'; r.rows.forEach((row, i) => { if (r.rows.length <= 120 || i % Math.ceil(r.rows.length / 120) === 0) { g.beginPath(); g.arc(mapX(i), mapY(row.height), 2, 0, Math.PI * 2); g.fill(); } });
        canvas.setAttribute('aria-label', uiText('tools.plot', r.rows.length, fmt(r.rows[0].height, 4), fmt(r.rows[r.rows.length - 1].height, 4)));
        const tableWrap = el('div', 'rt-table-wrap', null, card);
        const tbl = el('table', 'rt-table', null, tableWrap);
        const thead = el('thead', '', null, tbl); const trh = el('tr', '', null, thead);
        [uiText('tools.number'), uiText('tools.imaginary'), uiText('tools.gap')].forEach(h => el('th', '', h, trh));
        const tb = el('tbody', '', null, tbl);
        const limitRows = r.rows.length > 200 ? r.rows.slice(0, 100).concat(r.rows.slice(-20)) : r.rows;
        for (const row of limitRows) { const tr = el('tr', '', null, tb); el('td', '', row.index, tr); el('td', '', fmt(row.height, 12), tr); el('td', '', row.gap === null ? '—' : fmt(row.gap, 6), tr); }
        if (limitRows.length < r.rows.length) { const tr = el('tr', '', null, tb); const td = el('td', '', uiText('tools.omitted', r.rows.length - limitRows.length), tr); td.colSpan = 3; }
        actionsRow(card, [
          { label: uiText('tools.export'), fn: () => download(ctx, `zeros-${r.rows[0].index}-${r.rows[r.rows.length - 1].index}.csv`, 'index,height,gap\n' + r.rows.map(x => `${x.index},${x.height.toPrecision(17)},${x.gap === null ? '' : x.gap.toPrecision(17)}`).join('\n') + '\n', 'text/csv') },
          { label: uiText('tools.image'), fn: () => downloadCanvas(ctx, 'zeros-plot.png', canvas) },
          { label: uiText('tools.copyAI'), fn: () => ctx.copy && ctx.copy(uiText('tools.askZeros', r.rows[0].index, r.rows[r.rows.length - 1].index, r.rows.length, fmt(r.rows[0].height, 10), fmt(r.rows[r.rows.length - 1].height, 10)), uiText('tools.copiedAI')) },
          ...(ctx.dossier ? [{ label: uiText('tools.add'), fn: () => ctx.dossier.add({ type: 'result', title: uiText('tools.range', r.rows[0].index, r.rows[r.rows.length - 1].index), source: uiText('tools.zeroTool'), params: r.params, summary: uiText('tools.summary', r.rows.length, fmt(r.rows[0].height, 10), fmt(r.rows[r.rows.length - 1].height, 10)), evidenceStatus: ['project-run'], data: r.rows.map(x => ({ index: x.index, height: x.height, gap: x.gap })) }) }] : [])
        ]);
      } else {
        el('p', 'rt-muted', uiText('tools.noResults'), card);
      }
    } else {
      el('p', 'rt-hint', uiText('tools.instructions'), out);
    }
    function render(c, context) { c.replaceChildren(); renderZeroCalculator(c, context); }
  }

  // Avoid turning a small, nonzero residual into an apparent exact zero.
  function zetaNumber(value, places) {
    if (value !== 0 && Math.abs(value) < 10 ** (1 - places)) return value.toExponential(4);
    return fmt(value, places);
  }
  function complexPoint(sigma, t) {
    return t === 0 ? String(sigma) : `${sigma} ${t < 0 ? '−' : '+'} ${Math.abs(t)}i`;
  }

  // ── 2. zeta viewer ──
  function renderZetaViewer(container, ctx) {
    const st = state['zeta-viewer'];
    toolHeader(container, 'zeta-viewer', ctx);
    const form = el('div', 'rt-form', null, container);
    const sigIn = input(form, { label: uiText('tools.sigma'), value: st.sigma, min: -5, max: 5, step: 0.01, id: 'zv-sigma', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.sigma = n; } });
    const tIn = input(form, { label: uiText('tools.t'), value: st.t, min: -200, max: 200, step: 0.01, id: 'zv-t', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.t = n; } });
    const presets = el('div', 'rt-presets', null, form);
    for (const [label, sig, t] of [[uiText('tools.nearFirst'), 0.5, 14.134725], [uiText('tools.nearSecond'), 0.5, 21.02204], [uiText('tools.boundary'), 0.875, 30], [uiText('tools.left'), 0.25, 5], [uiText('tools.oneHalf'), 1.5, 10]]) {
      btn(label, presets, () => { st.sigma = sig; st.t = t; render(container, ctx); }, 'rt-chip');
    }
    const row = el('div', 'rt-actions', null, form);
    btn(uiText('tools.calculate'), row, () => {
      if (!sigIn.value.trim() || !tIn.value.trim() || !Number.isFinite(Number(sigIn.value)) || !Number.isFinite(Number(tIn.value))) {
        ctx.notify?.(uiText('tools.invalid'));
        return;
      }
      st.sigma = Number(sigIn.value); st.t = Number(tIn.value);
      if (st.sigma === 1 && st.t === 0) {
        st.previous = st.result;
        st.result = { pole: true, sigma: 1, t: 0 };
        render(container, ctx); return;
      }
      const inRange = st.sigma >= LIMITS.zetaSigmaMin - 1e-12 && st.sigma <= LIMITS.zetaSigmaMax + 1e-12 && Math.abs(st.t) <= LIMITS.zetaAbsTMax + 1e-12;
      if (!inRange) {
        st.previous = st.result;
        st.result = { outOfRange: true, sigma: st.sigma, t: st.t };
        render(container, ctx); return;
      }
      const z = zetaValue(st.sigma, st.t);
      const grid = { s0: Math.max(LIMITS.zetaSigmaMin, st.sigma - 0.18), s1: Math.min(LIMITS.zetaSigmaMax, st.sigma + 0.18), t0: Math.max(-LIMITS.zetaAbsTMax, st.t - 3), t1: Math.min(LIMITS.zetaAbsTMax, st.t + 3) };
      const cols = 63, rows = 45, vals = new Float64Array(cols * rows);
      let maxAbs = 0;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const sg = grid.s0 + (grid.s1 - grid.s0) * (i / (cols - 1));
        const tt = grid.t0 + (grid.t1 - grid.t0) * (j / (rows - 1));
        // The map may straddle the pole even when the selected point is regular.
        const v = sg === 1 && tt === 0 ? NaN : Math.hypot(...zetaValue(sg, tt));
        vals[j * cols + i] = v;
        if (Number.isFinite(v) && v > maxAbs) maxAbs = v;
      }
      st.previous = st.result;
      st.result = { sigma: st.sigma, t: st.t, re: z[0], im: z[1], abs: Math.hypot(z[0], z[1]), arg: Math.atan2(z[1], z[0]), grid, cols, rows, vals: Array.from(vals, v => Number.isFinite(v) ? v : null), maxAbs };
      render(container, ctx);
    }, 'rt-btn rt-primary');
    const out = el('div', 'rt-out', null, container);
    methodsFold(container, 'zeta-viewer');
    commandBlock(container, 'zeta-viewer', ctx, st);
    const r = st.result;
    if (r?.pole) {
      const card = el('section', 'rt-result rt-warn', null, out);
      el('h4', '', uiText('tools.pole'), card);
      el('p', '', uiText('tools.poleHint'), card);
    } else if (r && r.outOfRange) {
      const card = el('section', 'rt-result rt-warn', null, out);
      el('h4', '', uiText('tools.outside', r.sigma, r.t), card);
      el('p', '', uiText('tools.outsideHint', LIMITS.zetaSigmaMin, LIMITS.zetaSigmaMax, LIMITS.zetaAbsTMax), card);
    } else if (r) {
      const card = el('section', 'rt-result', null, out);
      const point = complexPoint(r.sigma, r.t);
      const value = `${zetaNumber(r.re, 12)} ${r.im >= 0 ? '+' : '−'} ${zetaNumber(Math.abs(r.im), 12)}i`;
      const magnitude = zetaNumber(r.abs, 12);
      el('h4', '', `ζ(${point})`, card);
      el('p', 'rt-readout', `ζ(s) ≈ ${value}`, card);
      el('p', 'rt-readout', `|ζ(s)| ≈ ${magnitude} · arg ζ(s) ≈ ${fmt(r.arg, 8)} rad`, card);
      const zp = st.previous;
      if (zp && !zp.outOfRange && !zp.pole) {
        const cmp = el('p', 'rt-muted', null, card);
        cmp.textContent = uiText('tools.zetaCompare', complexPoint(zp.sigma, zp.t), zetaNumber(zp.abs, 6), point, zetaNumber(r.abs, 6));
      }
      const canvas = makeCanvas(card, 640, 300); const g = canvas.getContext('2d');
      const W = canvas.width, H = canvas.height, pad = { l: 54, r: 16, t: 16, b: 34 };
      const cw = (W - pad.l - pad.r) / r.cols, ch = (H - pad.t - pad.b) / r.rows;
      const maxLog = Math.log1p(r.maxAbs);
      for (let j = 0; j < r.rows; j++) for (let i = 0; i < r.cols; i++) {
        const sample = r.vals[j * r.cols + i];
        const v = Math.log1p(sample) / Math.max(1e-9, maxLog);
        // Small magnitudes are dark green. White is reserved for the pole.
        g.fillStyle = sample === null ? '#fff' : `rgb(${12 + 240 * v},${48 + 178 * v},${45 + 111 * v})`;
        g.fillRect(pad.l + i * cw, pad.t + (r.rows - 1 - j) * ch, cw + 0.6, ch + 0.6);
      }
      const mapS = v => pad.l + (v - r.grid.s0) / Math.max(1e-9, r.grid.s1 - r.grid.s0) * (W - pad.l - pad.r);
      const mapT = v => pad.t + (r.grid.t1 - v) / Math.max(1e-9, r.grid.t1 - r.grid.t0) * (H - pad.t - pad.b);
      // critical line marker if within view
      if (0.5 >= r.grid.s0 && 0.5 <= r.grid.s1) { g.strokeStyle = 'rgba(255,255,255,.75)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(mapS(0.5), pad.t); g.lineTo(mapS(0.5), H - pad.b); g.stroke(); g.setLineDash([]); }
      g.fillStyle = '#ffdf8a'; g.strokeStyle = '#1b332c'; g.lineWidth = 2; g.beginPath(); g.arc(mapS(r.sigma), mapT(r.t), 5, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#1b332c'; g.font = '11px ui-monospace,monospace'; g.textAlign = 'center'; g.fillText('σ ' + fmt(r.grid.s0, 2), pad.l + 26, H - pad.b + 16); g.fillText('σ ' + fmt(r.grid.s1, 2), W - pad.r - 26, H - pad.b + 16);
      g.save(); g.translate(14, (pad.t + H - pad.b) / 2); g.rotate(-Math.PI / 2); g.fillText('t ' + fmt(r.grid.t0, 1) + ' … ' + fmt(r.grid.t1, 1), 0, 0); g.restore();
      canvas.setAttribute('aria-label', uiText('tools.map', point, magnitude));
      el('p', 'rt-muted', uiText('tools.mapHint'), card);
      if (r.vals.includes(null)) el('p', 'rt-muted', uiText('tools.mapPole'), card);
      actionsRow(card, [
        { label: uiText('tools.mapData'), fn: () => { const lines = ['sigma,t,abs_zeta']; for (let j = 0; j < r.rows; j++) for (let i = 0; i < r.cols; i++) lines.push(`${(r.grid.s0 + (r.grid.s1 - r.grid.s0) * (i / (r.cols - 1))).toFixed(6)},${(r.grid.t0 + (r.grid.t1 - r.grid.t0) * (j / (r.rows - 1))).toFixed(6)},${r.vals[j * r.cols + i]?.toPrecision(10) ?? ''}`); download(ctx, 'zeta-terrain.csv', lines.join('\n') + '\n', 'text/csv'); } },
        { label: uiText('tools.image'), fn: () => downloadCanvas(ctx, 'zeta-terrain.png', canvas) },
        { label: uiText('tools.copyAI'), fn: () => ctx.copy && ctx.copy(uiText('tools.askZeta', point, value, magnitude), uiText('tools.copiedAI')) },
        ...(ctx.dossier ? [{ label: uiText('tools.add'), fn: () => ctx.dossier.add({ type: 'result', title: `ζ(${point})`, source: uiText('tools.zetaTool'), params: { sigma: r.sigma, t: r.t }, summary: `ζ(s) ≈ ${value} · |ζ(s)| ≈ ${magnitude}`, evidenceStatus: ['project-run'], data: { sigma: r.sigma, t: r.t, re: r.re, im: r.im } }) }] : [])
      ]);
    } else el('p', 'rt-hint', uiText('tools.zetaInstructions'), out);
    function render(c, context) { c.replaceChildren(); renderZetaViewer(c, context); }
  }

  // ── 3. prime & zeros workbench ──
  function renderPrimeWorkbench(container, ctx) {
    const st = state['prime-zero-workbench'];
    toolHeader(container, 'prime-zero-workbench', ctx);
    const form = el('div', 'rt-form', null, container);
    const maxXIn = input(form, { label: uiText('tools.maxX'), value: st.maxX, min: 10, max: LIMITS.primeMaxX, step: 10, id: 'pw-maxx', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.maxX = n; } });
    const kIn = input(form, { label: uiText('tools.k'), value: st.zeroCount, min: 0, max: 100, step: 1, id: 'pw-k', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.zeroCount = n; } });
    const presets = el('div', 'rt-presets', null, form);
    for (const [label, mx, k] of [['x=60, K=20', 60, 20], ['x=100, K=50', 100, 50], ['x=200, K=100', 200, 100], ['x=100, K=0', 100, 0]]) btn(label, presets, () => { st.maxX = mx; st.zeroCount = k; render(container, ctx); }, 'rt-chip');
    const row = el('div', 'rt-actions', null, form);
    btn(uiText('tools.calculate'), row, () => {
      st.maxX = Math.max(10, Math.min(LIMITS.primeMaxX, Math.round(Number(maxXIn.value) || 100)));
      st.zeroCount = Math.max(0, Math.min(100, Math.round(Number(kIn.value) || 0)));
      const xs = new Float64Array(360); const start = 2.04, span = st.maxX - start;
      for (let i = 0; i < xs.length; i++) xs[i] = start + span * (i / (xs.length - 1));
      const { psi, primes } = computePsiExact(xs, st.maxX);
      const gammas = (ctx.zeros100 || []).map(z => z.gamma);
      const approx = computePsiExplicit(xs, gammas, st.zeroCount);
      const err = new Float64Array(xs.length); for (let i = 0; i < xs.length; i++) err[i] = approx[i] - psi[i];
      const errRmse = rmse(approx, psi), errMax = Math.max(...Array.from(err, Math.abs));
      st.previous = st.result;
      st.result = { maxX: st.maxX, zeroCount: st.zeroCount, xs: Array.from(xs), psi: Array.from(psi), approx: Array.from(approx), err: Array.from(err), errRmse, errMax, primeCount: primes.length };
      render(container, ctx);
    }, 'rt-btn rt-primary');
    const out = el('div', 'rt-out', null, container);
    methodsFold(container, 'prime-zero-workbench');
    commandBlock(container, 'prime-zero-workbench', ctx, st);
    const r = st.result, prev = st.previous;
    if (r) {
      const card = el('section', 'rt-result', null, out);
      el('h4', '', uiText('tools.psi', r.maxX, r.zeroCount), card);
      if (prev) { const p = el('p', 'rt-muted', null, card); p.textContent = uiText('tools.rmseCompare', fmt(prev.errRmse, 4), fmt(r.errRmse, 4), fmt(prev.errMax, 4), fmt(r.errMax, 4)); }
      el('p', 'rt-readout', uiText('tools.metrics', fmt(r.errRmse, 6), fmt(r.errMax, 6), r.primeCount), card);
      const canvas = makeCanvas(card, 640, 330); const g = canvas.getContext('2d');
      const W = canvas.width, H = canvas.height, pad = { l: 54, r: 16, t: 16, b: 34 };
      const yMax = Math.max(...r.psi, ...r.approx) * 1.06 + 1, yMin = Math.min(...r.psi, ...r.approx, ...r.err) - 1;
      const mapX = x => pad.l + (x - 2) / Math.max(1e-9, r.maxX - 2) * (W - pad.l - pad.r);
      const mapY = y => pad.t + (H - pad.t - pad.b) * (1 - (y - yMin) / Math.max(1e-9, yMax - yMin));
      const xTicks = [2, Math.round(r.maxX / 2), r.maxX].filter((v, i, a) => a.indexOf(v) === i);
      const yTicks = [0, Math.round(yMax / 2), Math.round(yMax)].filter((v, i, a) => a.indexOf(v) === i);
      drawAxes(g, W, H, pad, xTicks, yTicks, 'x', 'ψ(x)', mapX, mapY);
      g.strokeStyle = '#1f3a2e'; g.lineWidth = 2; g.beginPath(); r.psi.forEach((v, i) => { const x = mapX(r.xs[i]), y = mapY(v); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
      g.strokeStyle = '#a85030'; g.lineWidth = 1.6; g.setLineDash([5, 3]); g.beginPath(); r.approx.forEach((v, i) => { const x = mapX(r.xs[i]), y = mapY(v); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#1f3a2e'; g.font = '11px sans-serif'; g.textAlign = 'left'; g.fillText(uiText('tools.exact'), pad.l + 8, pad.t + 12); g.fillStyle = '#a85030'; g.fillText(uiText('tools.partial'), pad.l + 92, pad.t + 12);
      canvas.setAttribute('aria-label', uiText('tools.wavePlot', r.zeroCount, fmt(r.errRmse, 4)));
      // error plot
      const c2 = makeCanvas(card, 640, 190); const g2 = c2.getContext('2d');
      const pad2 = { l: 54, r: 16, t: 14, b: 30 }, eMax = Math.max(0.5, ...Array.from(r.err, Math.abs));
      const mapE = v => pad2.t + (c2.height - pad2.t - pad2.b) * (1 - (v + eMax) / (2 * eMax));
      drawAxes(g2, c2.width, c2.height, pad2, xTicks, [(-eMax).toFixed(1), '0', eMax.toFixed(1)], 'x', uiText('tools.errorAxis'), mapX, mapE);
      g2.strokeStyle = '#8c6e4e'; g2.lineWidth = 1.4; g2.beginPath(); r.err.forEach((v, i) => { const x = mapX(r.xs[i]), y = mapE(v); i ? g2.lineTo(x, y) : g2.moveTo(x, y); }); g2.stroke();
      c2.setAttribute('aria-label', uiText('tools.errorPlot', eMax.toFixed(2)));
      actionsRow(card, [
        { label: uiText('tools.export'), fn: () => download(ctx, `psi-max${r.maxX}-k${r.zeroCount}.csv`, 'x,psi_exact,psi_explicit,error\n' + r.xs.map((x, i) => `${x.toFixed(4)},${r.psi[i].toPrecision(12)},${r.approx[i].toPrecision(12)},${r.err[i].toPrecision(12)}`).join('\n') + '\n', 'text/csv') },
        { label: uiText('tools.image'), fn: () => downloadCanvas(ctx, `psi-plot-max${r.maxX}.png`, canvas) },
        { label: uiText('tools.copyAI'), fn: () => ctx.copy && ctx.copy(uiText('tools.askWaves', r.maxX, r.zeroCount, fmt(r.errRmse, 6), fmt(r.errMax, 6)), uiText('tools.copiedAI')) },
        ...(ctx.dossier ? [{ label: uiText('tools.add'), fn: () => ctx.dossier.add({ type: 'chart', title: uiText('tools.waveRange', r.maxX, r.zeroCount), source: uiText('tools.waveTool'), params: { maxX: r.maxX, zeroCount: r.zeroCount }, summary: uiText('tools.errors', fmt(r.errRmse, 6), fmt(r.errMax, 6)), evidenceStatus: ['project-run'], data: { maxX: r.maxX, zeroCount: r.zeroCount, rmse: r.errRmse, maxError: r.errMax } }) }] : [])
      ]);
    } else el('p', 'rt-hint', uiText('tools.waveInstructions'), out);
    function render(c, context) { c.replaceChildren(); renderPrimeWorkbench(c, context); }
  }

  // ── 4. spacing stats ──
  function renderSpacingStats(container, ctx) {
    const st = state['spacing-stats'];
    toolHeader(container, 'spacing-stats', ctx);
    const form = el('div', 'rt-form', null, container);
    const firstIn = input(form, { label: uiText('tools.firstZero'), value: st.first, min: 1, max: LIMITS.spacingMaxIndex - 1, step: 1, id: 'sp-first', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.first = n; } });
    const lastIn = input(form, { label: uiText('tools.lastZero'), value: st.last, min: 2, max: LIMITS.spacingMaxIndex, step: 1, id: 'sp-last', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.last = n; } });
    const binsIn = input(form, { label: uiText('tools.bins'), value: st.bins, min: 5, max: 30, step: 1, id: 'sp-bins', onInput: v => { const n = Number(v); if (Number.isFinite(n)) st.bins = n; } });
    const toggles = el('div', 'rt-presets', null, form);
    const bP = btn(uiText('tools.poisson'), toggles, () => { st.showPoisson = !st.showPoisson; render(container, ctx); }, 'rt-chip'); bP.setAttribute('aria-pressed', String(st.showPoisson));
    const bG = btn(uiText('tools.gue'), toggles, () => { st.showGue = !st.showGue; render(container, ctx); }, 'rt-chip'); bG.setAttribute('aria-pressed', String(st.showGue));
    const presets = el('div', 'rt-presets', null, form);
    for (const [label, a, b] of [[uiText('tools.reference'), 1, 100], ['101–300', 101, 300], ['300–500', 300, 500], ['1–500', 1, 500]]) btn(label, presets, () => { st.first = a; st.last = b; render(container, ctx); }, 'rt-chip');
    const row = el('div', 'rt-actions', null, form);
    const runBtn = btn(uiText('tools.calculate'), row, run, 'rt-btn rt-primary');
    const out = el('div', 'rt-out', null, container);
    methodsFold(container, 'spacing-stats');
    commandBlock(container, 'spacing-stats', ctx, st);
    let busy = null, token = null;
    async function run() {
      st.first = Math.max(1, Math.min(LIMITS.spacingMaxIndex - 1, Math.round(Number(firstIn.value) || 1)));
      st.last = Math.max(st.first + 1, Math.min(LIMITS.spacingMaxIndex, Math.round(Number(lastIn.value) || (st.first + 1))));
      st.bins = Math.max(5, Math.min(30, Math.round(Number(binsIn.value) || 15)));
      token = { cancelled: false }; runBtn.disabled = true;
      if (busy) busy.close();
      busy = showBusy(out, uiText('tools.scanning'), () => { token.cancelled = true; if (token.onCancel) token.onCancel(); });
      try {
        let zeros;
        if (st.first === 1 && st.last <= 100) zeros = (ctx.zeros100 || []).map(z => z.gamma).slice(0, st.last);
        else {
          const needHeight = heightForIndex(st.last);
          zeros = await computeZerosAsync({ maxHeight: needHeight, maxIndex: st.last }, ctx, prog => { if (busy) busy.set(uiText('tools.scanned', fmt(prog.t, 1), prog.found), prog.t / needHeight); }, token);
        }
        if (token.cancelled || !container.contains(busy.box)) return;
        const slice = zeros.slice(st.first - 1, st.last);
        const spacings = normalizedSpacings(slice);
        const maxS = 3.0, hist = histogramDensity(spacings, st.bins, maxS);
        const rmsPoisson = curveRms(hist.density, hist.step, poissonCurve);
        const rmsGue = curveRms(hist.density, hist.step, gueCurve);
        const mean = spacings.reduce((a, b) => a + b, 0) / Math.max(1, spacings.length);
        const min = Math.min(...spacings), max = Math.max(...spacings);
        const result = { first: st.first, last: st.last, bins: st.bins, zeroCount: slice.length, spacingCount: spacings.length, spacings, hist, maxS, rmsPoisson, rmsGue, mean, min, max, zerosSample: slice.slice(0, 3).concat(slice.slice(-3)) };
        st.previous = st.result; st.result = result;
        render(container, ctx);
      } catch (e) {
        showJobError(container, busy, ctx, e);
      } finally {
        finishJob(container, busy);
        busy = null;
        token = null;
      }
    }
    const r = st.result, prev = st.previous;
    if (r) {
      const card = el('section', 'rt-result', null, out);
      el('h4', '', uiText('tools.normalized', r.first, r.last, r.spacingCount), card);
      if (prev) { const p = el('p', 'rt-muted', null, card); p.textContent = uiText('tools.gapCompare', prev.spacingCount, r.spacingCount, fmt(prev.rmsGue, 4), fmt(r.rmsGue, 4), fmt(prev.rmsPoisson, 4), fmt(r.rmsPoisson, 4)); }
      el('p', 'rt-readout', uiText('tools.stats', fmt(r.mean, 4), fmt(r.min, 4), fmt(r.max, 4), fmt(r.rmsPoisson, 4), fmt(r.rmsGue, 4)), card);
      const canvas = makeCanvas(card, 640, 320); const g = canvas.getContext('2d');
      const W = canvas.width, H = canvas.height, pad = { l: 46, r: 16, t: 36, b: 36 };
      const maxD = Math.max(1.05, ...r.hist.density) * 1.12;
      const mapX = s => pad.l + (s / r.maxS) * (W - pad.l - pad.r);
      const mapY = d => pad.t + (H - pad.t - pad.b) * (1 - d / maxD);
      drawAxes(g, W, H, pad, [0, 0.5, 1, 1.5, 2, 2.5, 3], [0, +(maxD / 2).toFixed(1), +maxD.toFixed(1)], uiText('tools.s'), uiText('tools.density'), mapX, mapY);
      r.hist.density.forEach((d, i) => { const x = mapX(i * r.hist.step) + 2, w = Math.max(3, mapX((i + 1) * r.hist.step) - mapX(i * r.hist.step) - 4), y = mapY(d); g.fillStyle = 'rgba(42,115,83,.72)'; g.fillRect(x, y, w, mapY(0) - y); });
      const plotCurve = (fn, color, dash) => { g.strokeStyle = color; g.lineWidth = 2; g.setLineDash(dash || []); g.beginPath(); for (let i = 0; i <= 120; i++) { const s = (i / 120) * r.maxS, x = mapX(s), y = mapY(fn(s)); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.setLineDash([]); };
      // Only the sample is cached. The export, legend and accessible name
      // must reflect the current switches, including after a language change.
      const legend = [[uiText('tools.measured'), '#2a7353']];
      if (st.showPoisson) {
        plotCurve(poissonCurve, '#8c6e4e', [5, 4]);
        legend.push(['┄ ' + uiText('tools.poisson'), '#8c6e4e']);
      }
      if (st.showGue) {
        plotCurve(gueCurve, '#1f3a2e');
        legend.push(['― ' + uiText('tools.gue'), '#1f3a2e']);
      }
      g.font = '13px sans-serif';
      g.textAlign = 'left';
      let lx = pad.l;
      for (const [label, color] of legend) {
        g.fillStyle = color;
        g.fillText(label, lx, 25);
        lx += g.measureText(label).width + 22;
      }
      const curves = [st.showPoisson && uiText('tools.poisson'), st.showGue && uiText('tools.gue')].filter(Boolean);
      canvas.setAttribute('aria-label', [uiText('tools.histogram', r.first, r.last, r.spacingCount), ...curves].join(' · '));
      el('p', 'rt-muted', uiText('tools.histogramHint'), card);
      if (r.max >= r.maxS) el('p', 'rt-muted', uiText('tools.histogramTail', r.maxS), card);
      actionsRow(card, [
        { label: uiText('tools.exportGaps'), fn: () => download(ctx, `spacings-${r.first}-${r.last}.csv`, 'n,normalized_spacing\n' + r.spacings.map((v, i) => `${r.first + i},${v.toPrecision(12)}`).join('\n') + '\n', 'text/csv') },
        { label: uiText('tools.image'), fn: () => downloadCanvas(ctx, `spacings-${r.first}-${r.last}.png`, canvas) },
        { label: uiText('tools.copyAI'), fn: () => ctx.copy && ctx.copy(uiText('tools.askGaps', r.first, r.last, r.spacingCount, fmt(r.mean, 4), fmt(r.rmsGue, 4), fmt(r.rmsPoisson, 4)), uiText('tools.copiedAI')) },
        ...(ctx.dossier ? [{ label: uiText('tools.add'), fn: () => ctx.dossier.add({ type: 'chart', title: uiText('tools.gaps', r.first, r.last), source: uiText('tools.gapTool'), params: { first: r.first, last: r.last, bins: r.bins }, summary: uiText('tools.gapSummary', r.spacingCount, fmt(r.mean, 4), fmt(r.rmsGue, 4), fmt(r.rmsPoisson, 4)), evidenceStatus: ['project-run'], data: { first: r.first, last: r.last, spacings: r.spacings } }) }] : [])
      ]);
    } else el('p', 'rt-hint', uiText('tools.gapInstructions'), out);
    function render(c, context) { c.replaceChildren(); renderSpacingStats(c, context); }
  }

  // ── 5. data table ──
  function renderDataTable(container, ctx) {
    const st = state['data-table'];
    if (st.tab === 'runs') st.tab = 'zeros';
    toolHeader(container, 'data-table', ctx);
    const tabs = el('div', 'rt-tabs', null, container); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', uiText('tools.table'));
    for (const [id, label] of [['zeros', uiText('tools.tableZeros')], ['primes', uiText('tools.tablePrimes')]]) {
      const b = btn(label, tabs, () => { st.tab = id; render(container, ctx); }, 'rt-tab'); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(st.tab === id));
    }
    const filterWrap = el('div', 'rt-form', null, container);
    const filterIn = input(filterWrap, { type: 'search', label: uiText('tools.filter'), value: st.filter, id: 'dt-filter' });
    filterIn.addEventListener('input', () => { st.filter = filterIn.value; paintRows(); });
    const out = el('div', 'rt-out', null, container);
    const tableWrap = el('div', 'rt-table-wrap', null, out);
    const info = el('p', 'rt-readout', '', out);
    const actRow = el('div', 'rt-actions', null, out);
    let currentRows = [];
    function paintRows() {
      tableWrap.replaceChildren(); actRow.replaceChildren();
      const q = String(st.filter || '').trim().toLowerCase();
      const match = row => !q || row.join(' ').toLowerCase().includes(q);
      const tbl = el('table', 'rt-table', null, tableWrap);
      const thead = el('thead', '', null, tbl); const trh = el('tr', '', null, thead);
      if (st.tab === 'zeros') {
        [uiText('tools.number'), uiText('tools.imaginary')].forEach(h => el('th', '', h, trh));
        currentRows = (ctx.zeros100 || []).map(z => [z.index, z.gamma]).filter(match);
        const tb = el('tbody', '', null, tbl);
        for (const [idx, g] of currentRows) { const tr = el('tr', '', null, tb); el('td', '', idx, tr); el('td', '', Number(g).toFixed(12), tr); }
        info.textContent = uiText('tools.rows', currentRows.length);
        btn(uiText('tools.sendZeros'), actRow, () => { const first = currentRows[0]?.[0] || 1, last = currentRows[currentRows.length - 1]?.[0] || 100; setParams('zero-calculator', { mode: 'index', first, last }); ctx.openTool && ctx.openTool('zero-calculator'); }, 'rt-btn');
        btn(uiText('tools.sendGaps'), actRow, () => { const first = currentRows[0]?.[0] || 1, last = currentRows[currentRows.length - 1]?.[0] || 100; setParams('spacing-stats', { first, last: Math.max(first + 1, last) }); ctx.openTool && ctx.openTool('spacing-stats'); }, 'rt-btn');
        btn(uiText('tools.saveTable'), actRow, () => download(ctx, 'zeros-table.csv', 'index,height\n' + currentRows.map(r => `${r[0]},${Number(r[1]).toPrecision(17)}`).join('\n') + '\n', 'text/csv'), 'rt-btn');
      } else {
        ['x', 'π(x)', 'ψ(x)'].forEach(h => el('th', '', h, trh));
        currentRows = (ctx.primes || []).map(p => Array.isArray(p) ? p : [p.x, p.pi, p.psi]).filter(match);
        const tb = el('tbody', '', null, tbl);
        const step = Math.max(1, Math.ceil(currentRows.length / 200));
        for (let i = 0; i < currentRows.length; i += step) { const r = currentRows[i], tr = el('tr', '', null, tb); r.forEach(v => el('td', '', typeof v === 'number' ? (Number.isInteger(v) ? v : Number(v).toFixed(4)) : v, tr)); }
        info.textContent = uiText('tools.allRows', currentRows.length);
        btn(uiText('tools.sendWaves'), actRow, () => { const mx = Math.max(10, Math.min(LIMITS.primeMaxX, Math.round(Number(currentRows[currentRows.length - 1]?.[0]) || 100))); setParams('prime-zero-workbench', { maxX: mx }); ctx.openTool && ctx.openTool('prime-zero-workbench'); }, 'rt-btn');
        btn(uiText('tools.saveTable'), actRow, () => download(ctx, 'primes-table.csv', 'x,pi,psi\n' + currentRows.map(r => r.map(v => typeof v === 'number' ? v.toPrecision(12) : v).join(',')).join('\n') + '\n', 'text/csv'), 'rt-btn');
      }
    }
    paintRows();
    methodsFold(container, 'data-table');
    commandBlock(container, 'data-table', ctx, st);
    function render(c, context) { c.replaceChildren(); renderDataTable(c, context); }
  }

  const RENDERERS = {
    'zero-calculator': renderZeroCalculator,
    'zeta-viewer': renderZetaViewer,
    'prime-zero-workbench': renderPrimeWorkbench,
    'spacing-stats': renderSpacingStats,
    'data-table': renderDataTable
  };
  function render(container, toolId, ctx = {}) {
    if (!RENDERERS[toolId]) return false;
    container.replaceChildren();
    RENDERERS[toolId](container, ctx);
    return true;
  }
  function resetZeroCache() { zeroCache.zeros = []; zeroCache.coveredIndex = 0; zeroCache.coveredHeight = 0; }

  const api = Object.freeze({
    LIMITS, TOOL_META, getParams, setParams, pythonCommand, render, resetZeroCache, buildWorkerSource,
    math: { zetaValue, thetaRiemannSiegel, scanZerosRange, sievePrimes, computePsiExact, computePsiExplicit, rmse, normalizedSpacings, poissonCurve, gueCurve, histogramDensity, curveRms, zOnCriticalLine }
  });
  if (typeof window !== 'undefined') window.ResearchTools = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchTools = api;
})();
