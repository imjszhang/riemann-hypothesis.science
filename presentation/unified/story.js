/*
 * Story presentation driver & reusable visual widgets.
 *
 * Exports on window.RiemannStory:
 *   - buildCriticalStripWidget({ latest, chipEl, compact })
 *   - buildPrecisionLadderWidget({ summaries, initialRunIndex, initialZeroIndex, onRunChange, onZeroChange, onResultLine, compact })
 *   - buildForkCommandWidget({ latest, latestRun, scriptPath, chipEl, onViewScript, compact })
 *   - createStoryPresentation({ root, data, services }) — full 4-act 2D view (used as 纯文字版 & No-WebGL fallback)
 *   - formatSci, commonPrefixDigits, summarizeRun, scanText, superscript, BANNED_FIRST_LAYER, FORBIDDEN_CLAIMS
 *
 * All numbers are read from embedded run data at load time; nothing is hand-typed.
 * No WebGL, no network: complete inside a sandboxed iframe.
 */
(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SUPERSCRIPT = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  let hatchSeq = 0;

  // Words that describe the package's internal bookkeeping. They may appear inside an
  // opened original or evidence drawer, never in the first layer.
  const BANNED_FIRST_LAYER = [
    '本包实作', '继承基线', '成果本体', '过程与溯源', 'HONESTY LEDGER', 'ACTUAL RUN SNAPSHOT',
    'dps', 'not-run', 'Claims Register', '核查归档'
  ];
  // Statements that would overstep the claim register (research/CLAIMS.md).
  const FORBIDDEN_CLAIMS = [
    /87\.5\s*%/, /证明了\s*(RH|黎曼猜想)/, /验证了\s*7\/8/, /验证了\s*(RH|黎曼猜想)/,
    /黎曼猜想(已|已经)被?(证明|解决)/, /RH\s*(已|已经)被?(证明|解决)/, /黎曼猜想仍未解决/
  ];

  const LEGACY_SUBTITLES = {
    'critical-strip': '零点住在哪一条带子里',
    'zeta-function': 'ζ 函数怎样延伸到整个平面',
    'zero-ordinates': '前 100 个零点的高度',
    'prime-counts': '零点怎样牵动素数的分布',
    'proof-structure': '形式化证明的骨架',
    'verification': '5 条 Lean 声明的核对记录'
  };

  const PROVENANCE = {
    ours: { label: '本包计算', title: '本项目在旧包的 Fork 中实际运行得到' },
    author: { label: '原作者', title: '旧包原作者的历史快照（2026-11-23）' },
    ext: { label: '外部声明', title: '他人的主张或文献，本项目未复核其证明' }
  };

  // ── Pure helpers (exported for tests & scene.js) ──
  function parseNumber(value) {
    const n = Number(String(value ?? '').trim());
    return Number.isFinite(n) ? n : NaN;
  }

  function superscript(n) {
    return String(n).split('').map(ch => SUPERSCRIPT[ch] ?? ch).join('');
  }

  function formatSci(value, digits = 2) {
    const v = typeof value === 'number' ? value : parseNumber(value);
    if (!Number.isFinite(v) || v === 0) return { mantissa: String(value ?? ''), exponent: 0, text: String(value ?? ''), order: '' };
    const exponent = Math.floor(Math.log10(Math.abs(v)));
    let mantissa = (v / 10 ** exponent).toFixed(Math.max(0, digits - 1));
    let exp = exponent;
    if (Number(mantissa) >= 10) { mantissa = (Number(mantissa) / 10).toFixed(Math.max(0, digits - 1)); exp += 1; }
    return { mantissa, exponent: exp, text: `${mantissa} × 10${superscript(exp)}`, order: `10${superscript(exp)}` };
  }

  function commonPrefixDigits(a, b) {
    const x = String(a ?? ''), y = String(b ?? '');
    let digits = 0;
    for (let i = 0; i < Math.min(x.length, y.length); i++) {
      if (x[i] !== y[i]) break;
      if (/\d/.test(x[i])) digits++;
    }
    return digits;
  }

  function summarizeRun(run) {
    const precisions = (run?.parameters?.precisions || []).slice().sort((a, b) => a - b);
    const byIndex = new Map();
    const maxByPrecision = {};
    for (const row of run?.rows || []) {
      const entry = byIndex.get(row.index) || { index: row.index };
      entry['h' + row.rootDps] = String(row.height);
      entry['r' + row.rootDps] = parseNumber(row.evaluationResidual);
      byIndex.set(row.index, entry);
      const r = parseNumber(row.evaluationResidual);
      if (Number.isFinite(r)) maxByPrecision[row.rootDps] = Math.max(maxByPrecision[row.rootDps] ?? 0, r);
    }
    const zeros = [...byIndex.values()].sort((a, b) => a.index - b.index);
    const [low, high] = [precisions[0], precisions[precisions.length - 1]];
    for (const z of zeros) z.agree = commonPrefixDigits(z['h' + low], z['h' + high]);
    return {
      id: run?.id, label: run?.label, n: run?.parameters?.n ?? zeros.length,
      precisions, low, high, evaluationDps: run?.parameters?.evaluationDps,
      maxByPrecision, zeros,
      improvementOrders: Number.isFinite(maxByPrecision[low] / maxByPrecision[high])
        ? Math.round(Math.log10(maxByPrecision[low] / maxByPrecision[high])) : null
    };
  }

  function scanText(text) {
    const banned = BANNED_FIRST_LAYER.filter(word => {
      if (word === 'dps') return /\bdps\b/i.test(text);
      return text.includes(word);
    });
    const forbidden = FORBIDDEN_CLAIMS.filter(rx => rx.test(text)).map(String);
    return { banned, forbidden };
  }

  // ── DOM helpers ──
  function h(tag, attrs, ...children) {
    const node = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
  }
  function s(tag, attrs, ...children) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null) continue;
      if (k === 'text') node.textContent = v; else node.setAttribute(k, String(v));
    }
    for (const child of children.flat(Infinity)) if (child) node.append(child);
    return node;
  }
  const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Reusable Widget 1: Live Critical Strip (1/2 vs 7/8 open half-plane + rising zeros) ──
  function buildCriticalStripWidget({ latest, chipEl = null, compact = false, startFilled = false } = {}) {
    const hatchId = `stHatch-${++hatchSeq}`;
    const W = 560, H = compact ? 420 : 610, padL = 56, padR = 24, padT = 36, padB = 50;
    const reMin = -0.12, reMax = 1.12;
    const zeros = (latest?.zeros || []).map(z => ({ index: z.index, t: parseNumber(z['h' + latest.high]) })).filter(z => Number.isFinite(z.t));
    const tMax = Math.max(60, Math.ceil(((zeros.at(-1)?.t) || 120) / 25) * 25);
    const x = re => padL + (re - reMin) / (reMax - reMin) * (W - padL - padR);
    const y = t => H - padB - t / tMax * (H - padT - padB);
    const svg = s('svg', { class: `st-strip${compact ? ' is-compact' : ''}`, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': '临界带示意：1/2 临界线、7/8 线及零点' });
    svg.append(s('defs', null,
      s('pattern', { id: hatchId, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' },
        s('line', { x1: 0, y1: 0, x2: 0, y2: 7, stroke: '#B07A1E', 'stroke-width': 1.4, 'stroke-opacity': 0.55 }))));
    svg.append(s('rect', { x: x(0), y: padT, width: x(1) - x(0), height: H - padT - padB, fill: '#1F3A2E', 'fill-opacity': 0.045 }));
    svg.append(s('rect', { x: x(7 / 8), y: padT, width: x(1) - x(7 / 8), height: H - padT - padB, fill: `url(#${hatchId})` }));
    svg.append(s('rect', { x: x(7 / 8), y: padT, width: x(1) - x(7 / 8), height: H - padT - padB, fill: '#B07A1E', 'fill-opacity': 0.07 }));
    for (let t = 0; t <= tMax; t += 25) {
      svg.append(s('line', { x1: padL, x2: W - padR, y1: y(t), y2: y(t), stroke: '#1E2A24', 'stroke-opacity': t === 0 ? 0.28 : 0.07 }));
      svg.append(s('text', { x: padL - 10, y: y(t) + 4, 'text-anchor': 'end', class: 'st-axis', text: String(t) }));
    }
    for (const re of [0, 1]) svg.append(s('line', { x1: x(re), x2: x(re), y1: padT, y2: H - padB, stroke: '#1E2A24', 'stroke-opacity': 0.22 }));
    svg.append(s('line', { x1: x(7 / 8), x2: x(7 / 8), y1: padT, y2: H - padB, stroke: '#B07A1E', 'stroke-width': 1.6, 'stroke-dasharray': '5 4' }));
    svg.append(s('line', { x1: x(0.5), x2: x(0.5), y1: padT, y2: H - padB, stroke: '#C2452D', 'stroke-width': 2.2 }));
    for (const [re, label] of [[0, '0'], [0.5, '1/2'], [7 / 8, '7/8'], [1, '1']]) {
      svg.append(s('text', { x: x(re), y: H - padB + 22, 'text-anchor': 'middle', class: `st-axis st-axis-x${re === 0.5 ? ' is-half' : re === 7 / 8 ? ' is-78' : ''}`, text: label }));
    }
    svg.append(s('text', { x: (x(0) + x(1)) / 2, y: H - 8, 'text-anchor': 'middle', class: 'st-axis-title', text: '实部  Re(s)' }));
    svg.append(s('text', { x: padL - 10, y: 16, 'text-anchor': 'end', class: 'st-axis-title', text: '虚部 t' }));
    const cursorLine = s('line', { x1: padL, x2: W - padR, stroke: '#1E2A24', 'stroke-opacity': 0.35, 'stroke-dasharray': '2 4' });
    svg.append(s('g', { class: 'st-cursor' }, cursorLine));
    const dots = zeros.map(z => {
      const c = s('circle', { cx: x(0.5), cy: y(z.t), r: compact ? 3.8 : 4.6, class: 'st-zero', 'data-index': z.index });
      c.append(s('title', { text: `第 ${z.index} 个零点 · t ≈ ${z.t.toFixed(4)}` }));
      svg.append(c);
      return { z, c };
    });

    let animated = Boolean(startFilled);
    const count = h('strong', { class: 'st-count' });
    const tLabel = h('span', { class: 'st-tlabel' });
    const range = h('input', { type: 'range', min: 0, max: tMax, step: 0.5, value: startFilled ? tMax : 0, class: 'st-range', 'aria-label': '显示到虚部高度 t' });
    range.addEventListener('input', () => { animated = true; setT(Number(range.value)); });
    function setT(t) {
      range.value = String(t);
      let shown = 0;
      for (const { z, c } of dots) {
        const on = z.t <= t;
        c.classList.toggle('is-on', on);
        if (on) shown++;
      }
      cursorLine.setAttribute('y1', y(t)); cursorLine.setAttribute('y2', y(t));
      count.textContent = String(shown);
      tLabel.textContent = `t ≤ ${Math.round(t)}`;
    }
    setT(startFilled ? tMax : 0);
    const figure = h('figure', { class: `st-figure st-figure-strip${compact ? ' is-compact' : ''}` },
      svg,
      h('div', { class: 'st-control' },
        h('div', { class: 'st-control-row' },
          h('label', { class: 'st-control-label' }, '向上拖动，看零点出现'),
          h('span', { class: 'st-control-value' }, tLabel, ' · ', count, ' 个零点')),
        range),
      h('figcaption', { class: 'st-legend' },
        h('span', { class: 'st-key st-key-half' }, '1/2 临界线'),
        h('span', { class: 'st-key st-key-78' }, '7/8 线'),
        h('span', { class: 'st-key st-key-hatch' }, '稿件声称无零的区域'),
        h('span', { class: 'st-key st-key-zero' }, '零点（本包计算）', chipEl)),
      h('p', { class: 'st-footnote' }, '这些点由 zetazero 直接在 1/2 线上算出，只用来示意零点的高度，不能当作“零点都在线上”的证据。')
    );
    return {
      element: figure,
      figure,
      setT,
      tMax,
      animate() {
        if (animated) return;
        animated = true;
        if (reducedMotion()) { setT(tMax); return; }
        const start = performance.now(), dur = 1600;
        const step = now => {
          const k = Math.min(1, (now - start) / dur);
          const eased = 1 - Math.pow(1 - k, 3);
          setT(Math.round(eased * tMax * 2) / 2);
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    };
  }

  // ── Reusable Widget 2: Precision Digit Ladder + Residual Bars (drives 3D instrument cursor) ──
  function buildPrecisionLadderWidget({
    summaries,
    initialRunIndex,
    initialZeroIndex = 1,
    onRunChange = null,
    onZeroChange = null,
    onResultLine = null,
    compact = false
  } = {}) {
    const list = Array.isArray(summaries) ? summaries : [];
    const latest = list[list.length - 1] || null;
    const state = {
      runIndex: Math.min(Math.max(0, initialRunIndex ?? list.length - 1), Math.max(0, list.length - 1)),
      zeroIndex: Math.max(1, Number(initialZeroIndex) || 1)
    };
    const seg = h('div', { class: 'st-seg', role: 'group', 'aria-label': '选择运行' });
    const segButtons = list.map((sm, i) => {
      const b = h('button', {
        type: 'button',
        'aria-pressed': String(i === state.runIndex),
        onclick: () => {
          state.runIndex = i;
          state.zeroIndex = Math.min(state.zeroIndex, sm.n);
          render();
          onRunChange?.(sm, i);
          onZeroChange?.(state.zeroIndex, sm);
        }
      },
      h('strong', { text: `${sm.n} 个零点` }),
      h('span', { text: i === 0 ? '先做' : '续做' }));
      seg.append(b);
      return b;
    });
    const zeroRange = h('input', { type: 'range', min: 1, max: latest?.n ?? 40, step: 1, value: state.zeroIndex, class: 'st-range', 'aria-label': '选择第几个零点' });
    zeroRange.addEventListener('input', () => {
      state.zeroIndex = Number(zeroRange.value);
      render();
      onZeroChange?.(state.zeroIndex, list[state.runIndex]);
    });
    const zeroLabel = h('span', { class: 'st-control-value' });
    const digitsLow = h('div', { class: 'st-digits' });
    const digitsHigh = h('div', { class: 'st-digits' });
    const agreeLine = h('p', { class: 'st-agree' });
    const barTagLow = h('span', { class: 'st-bar-tag is-low', text: `${latest?.low ?? 30} 位` });
    const barTagHigh = h('span', { class: 'st-bar-tag is-high', text: `${latest?.high ?? 60} 位` });
    const barLow = h('div', { class: 'st-bar-fill is-low' });
    const barHigh = h('div', { class: 'st-bar-fill is-high' });
    const barLowVal = h('span', { class: 'st-bar-val' });
    const barHighVal = h('span', { class: 'st-bar-val' });
    const maxLow = h('strong', { class: 'st-stat-num' });
    const maxHigh = h('strong', { class: 'st-stat-num' });
    const maxLowLabel = h('span', { class: 'st-stat-label' });
    const maxHighLabel = h('span', { class: 'st-stat-label' });
    const scaleMax = 64;
    const axis = h('div', { class: 'st-bar-axis', 'aria-hidden': 'true' },
      [0, 16, 32, 48, 64].map(o => h('span', { style: `left:${o / scaleMax * 100}%`, text: o === 0 ? '1' : `10${superscript(-o)}` })));

    function digitsRow(container, label, value, agree, cls) {
      container.replaceChildren();
      container.append(h('span', { class: `st-digits-tag ${cls}`, text: label }));
      const str = String(value || '');
      const shown = str.slice(0, compact ? 54 : 66);
      let digitCount = 0;
      const matched = h('span', { class: 'st-d-match' });
      const rest = h('span', { class: 'st-d-rest' });
      for (const ch of shown) {
        if (/\d/.test(ch)) digitCount++;
        (digitCount <= agree ? matched : rest).append(ch);
      }
      container.append(h('span', { class: 'st-d-value' }, matched, rest, str.length > shown.length ? h('span', { class: 'st-d-more', text: '…' }) : null));
    }

    function render() {
      const sm = list[state.runIndex];
      if (!sm) return;
      segButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === state.runIndex)));
      zeroRange.max = String(sm.n);
      if (state.zeroIndex > sm.n) state.zeroIndex = sm.n;
      zeroRange.value = String(state.zeroIndex);
      const z = sm.zeros[state.zeroIndex - 1];
      if (!z) return;
      zeroLabel.textContent = `第 ${z.index} 个零点（共 ${sm.n} 个）`;
      digitsRow(digitsLow, `${sm.low} 位求根`, z['h' + sm.low], z.agree, 'is-low');
      digitsRow(digitsHigh, `${sm.high} 位求根`, z['h' + sm.high], z.agree, 'is-high');
      agreeLine.replaceChildren('两次分别求根，前 ', h('strong', { text: String(z.agree) }), ' 位数字完全一致（按二进制保存，实际精度会略多于标称位数）。灰色部分超出该次求根的精度，不是有效数字。');
      barTagLow.textContent = `${sm.low} 位`;
      barTagHigh.textContent = `${sm.high} 位`;
      const lo = z['r' + sm.low], hi = z['r' + sm.high];
      const ordersLo = Number.isFinite(lo) && lo > 0 ? -Math.log10(lo) : 0;
      const ordersHi = Number.isFinite(hi) && hi > 0 ? -Math.log10(hi) : 0;
      barLow.style.width = `${Math.min(100, ordersLo / scaleMax * 100)}%`;
      barHigh.style.width = `${Math.min(100, ordersHi / scaleMax * 100)}%`;
      barLowVal.textContent = `≈ ${formatSci(lo).text}`;
      barHighVal.textContent = `≈ ${formatSci(hi).text}`;
      maxLow.textContent = formatSci(sm.maxByPrecision[sm.low]).text;
      maxHigh.textContent = formatSci(sm.maxByPrecision[sm.high]).text;
      maxLowLabel.textContent = `${sm.low} 位求根 · 全部 ${sm.n} 个零点中的最大剩余值`;
      maxHighLabel.textContent = `${sm.high} 位求根 · 全部 ${sm.n} 个零点中的最大剩余值`;
      onResultLine?.(sm);
    }

    const figure = h('figure', { class: `st-figure st-figure-precision${compact ? ' is-compact' : ''}` },
      h('div', { class: 'st-control-row st-precision-head' }, seg, zeroLabel),
      zeroRange,
      h('div', { class: 'st-panel' },
        h('div', { class: 'st-panel-title', text: '同一个零点，两次计算' }),
        digitsLow, digitsHigh, agreeLine),
      h('div', { class: 'st-panel' },
        h('div', { class: 'st-panel-title', text: '把这个零点代回 ζ，还剩多少（条越长，剩下的越小，越准）' }),
        h('div', { class: 'st-bar' }, barTagLow, h('div', { class: 'st-bar-track' }, barLow), barLowVal),
        h('div', { class: 'st-bar' }, barTagHigh, h('div', { class: 'st-bar-track' }, barHigh), barHighVal),
        axis),
      h('div', { class: 'st-stats' },
        h('div', { class: 'st-stat' }, maxLow, maxLowLabel),
        h('div', { class: 'st-stat is-high' }, maxHigh, maxHighLabel)),
      h('figcaption', { class: 'st-footnote' }, 'zetazero（mpmath 的零点函数）本来就在 1/2 线上构造零点；有限次计算证明不了黎曼猜想，也证明不了 7/8 结论。'));
    render();
    return {
      element: figure,
      figure,
      render,
      setZero(index) {
        const sm = list[state.runIndex];
        if (!sm) return;
        state.zeroIndex = Math.min(sm.n, Math.max(1, Number(index) || 1));
        render();
      },
      setRun(idx) {
        state.runIndex = Math.min(Math.max(0, Number(idx) || 0), Math.max(0, list.length - 1));
        render();
      },
      getState: () => ({ ...state })
    };
  }

  // ── Reusable Widget 3: 3-Step Fork Continuation + Copyable Real Script Command ──
  function buildForkCommandWidget({ latest, latestRun, scriptPath = 'run_zero_precision.py', chipEl = null, onViewScript = null, compact = false } = {}) {
    const nextN = (latest?.n ?? 40) + 20;
    const command = `python ${scriptPath} --n ${nextN} --out-dir runs/n${nextN} --execution-context open-science-notebook${latestRun?.id ? ` --previous-run-id ${latestRun.id}` : ''}`;
    const codeEl = h('code', { class: 'st-code-text', text: command });
    const copyState = h('span', { class: 'st-copy-state', 'aria-live': 'polite' });
    const copyBtn = h('button', { type: 'button', class: 'st-copy', onclick: () => copyCommand() }, '复制');
    function copyCommand() {
      const select = () => {
        const range = document.createRange();
        range.selectNodeContents(codeEl);
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
      };
      const done = msg => { copyState.textContent = msg; setTimeout(() => { copyState.textContent = ''; }, 2400); };
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(command).then(() => done('已复制'), () => { select(); done('已选中，按 ⌘C / Ctrl+C 复制'); });
      } else { select(); done('已选中，按 ⌘C / Ctrl+C 复制'); }
    }
    const steps = [
      ['导入并 Fork', '这个页面就在一个 .science 研究包里。用 Open-Science 1.4.5 导入它，点 Fork，得到你的可写副本。'],
      ['改一个参数', `把零点个数从 ${latest?.n ?? 40} 改成 ${nextN}（也可以换一组精度）。`],
      ['运行并重建', '在副本的 Notebook 工作目录里运行下面的命令，结果写进新目录；再按续做指引重建 presentation.html。']
    ];
    const foot = h('p', { class: 'st-footnote' },
      '脚本就是本包实际运行过的那一份',
      chipEl,
      onViewScript ? h('button', { type: 'button', class: 'st-link', style: 'margin-left:8px', onclick: () => onViewScript() }, '看脚本原文') : null);
    const wrap = h('div', { class: `st-figure st-figure-steps${compact ? ' is-compact' : ''}` },
      h('ol', { class: 'st-steps' }, steps.map(([t, d], i) => h('li', { class: 'st-step' },
        h('span', { class: 'st-step-num', text: String(i + 1) }),
        h('div', null, h('strong', { text: t }), h('p', { text: d }))))),
      h('div', { class: 'st-code' },
        h('div', { class: 'st-code-head' }, h('span', { text: '在副本的 Notebook 里运行' }), h('span', { class: 'st-code-actions' }, copyState, copyBtn)),
        h('pre', null, codeEl)),
      foot);
    return { element: wrap, command, nextN };
  }

  function createStoryPresentation({ root, data, services }) {
    const svc = services || {};
    const items = [...(data.catalog?.deliverables || []), ...(data.catalog?.references || [])];
    const itemById = new Map(items.map(it => [it.id, it]));
    const resources = data.resources || {};
    const study = (data.studies || []).find(x => x.kind === 'zero-precision');
    const legacy = (data.studies || []).find(x => x.kind === 'legacy');
    const runs = (study?.runs || []).slice().sort((a, b) => (a.parameters?.n ?? 0) - (b.parameters?.n ?? 0));
    const summaries = runs.map(summarizeRun);
    const latest = summaries[summaries.length - 1] || null;
    const latestRun = runs[runs.length - 1] || null;
    const first = summaries[0] || null;
    const state = { act: 1, evidence: null, observer: null };
    const diagnostics = { acts: 4, runs: summaries.map(r => ({ id: r.id, n: r.n, max: r.maxByPrecision })), errors: [] };

    const pickResource = (run, suffix) => {
      if (!run) return null;
      const id = (run.evidenceIds || []).find(rid => {
        const r = resources[rid];
        return r && (r.paths || [r.path]).some(p => String(p).endsWith(suffix));
      });
      return id || null;
    };
    const displayPath = (resourceId, run) => {
      const r = resources[resourceId];
      if (!r) return '';
      const list = r.storagePaths || [r.storagePath || r.path];
      const key = run?.key ? `/${run.key}/` : null;
      return (key && list.find(p => p.includes(key))) || list[0] || r.path || '';
    };
    const scriptId = pickResource(latestRun, 'code/run_zero_precision.py');
    const reportId = pickResource(latestRun, 'run-report.md');
    const scriptPath = scriptId ? displayPath(scriptId, latestRun) : 'run_zero_precision.py';
    const fmtMax = (summary, precision) => formatSci(summary?.maxByPrecision?.[precision]);

    const EVIDENCE = {
      rh: {
        kind: 'ext', label: '标准表述', claim: '黎曼猜想：ζ 函数的所有非平凡零点，实部都等于 1/2。',
        basis: '千禧年大奖难题的官方问题陈述。', who: 'E. Bombieri · Clay 数学研究所（2000）',
        itemId: 'lit:bombieri-clay-2000'
      },
      seven: {
        kind: 'ext', claim: 'OpenAI/math 稿件声称：在实部大于 7/8 的开半平面内，ζ 没有零点；7/8 这条线本身不在结论之内。',
        basis: '本项目对固定提交稿件 Theorem 1.1 的来源导读。这是阅读记录，不是本项目对证明的复核。',
        who: 'OpenAI/math · Family 003（2026-09-30 稿件）', itemId: 'kb:source-guide'
      },
      zeros: {
        kind: 'ours', claim: `图中的点是本包计算的前 ${latest?.n ?? 40} 个零点近似。`,
        basis: 'zetazero 按定义在 1/2 线上构造零点，所以这些点不是对线外零点的独立搜索，不能用来支持猜想。',
        who: '本项目 · 在旧包的 Fork 中运行', resourceId: latestRun?.recordResourceId, run: latestRun,
        itemId: 'deliverable:experiment:openai-7-8'
      },
      legacy: {
        kind: 'author', claim: '旧包包含六章讲义、21 幅图，以及对 5 条 Lean 声明的阅读与核对记录。',
        basis: '原包历史快照（2026-11-23）。其中“本地审计”“本次重跑”指原作者当时的执行，本项目没有重跑。',
        who: '旧包原作者', itemId: 'deliverable:narrative:legacy-rh'
      },
      legacyRh: {
        kind: 'ext', claim: 'Lean 社区对 Alpöge 的完整 RH 论证发布了验证声明。',
        basis: '原包存档的外部声明快照。本项目没有复核该证明，也不据此判断 RH 的现状。',
        who: 'Lean FRO / Mathlib（原包存档）', itemId: 'reference:source:legacy-rh:source:1'
      },
      precision: {
        kind: 'ours',
        claim: latest ? `${latest.n} 个零点：${latest.low} 位求根时，代回 ζ 的最大剩余值约 ${fmtMax(latest, latest.low).text}；${latest.high} 位约 ${fmtMax(latest, latest.high).text}。` : '精度实验结果。',
        basis: latest ? `运行报告：每个零点在 ${latest.evaluationDps} 位精度下重新计算 |ζ(ρ)|，取全部 ${latest.n} 个零点中的最大值。` : '',
        who: '本项目 · 在旧包的 Fork 中运行', resourceId: reportId, run: latestRun,
        itemId: 'deliverable:experiment:openai-7-8'
      },
      limits: {
        kind: 'ours', claim: '有限次计算证明不了黎曼猜想，也证明不了 7/8 结论。',
        basis: '运行报告的“局限”一节：zetazero 在 1/2 线上构造近似；7/8 边界来自稿件，不是从样本推出的。',
        who: '本项目', resourceId: reportId, run: latestRun
      },
      script: {
        kind: 'ours', claim: '续做用的就是这份实际运行过的脚本。',
        basis: '运行时保存的代码快照，哈希与运行记录一致。', who: '本项目', resourceId: scriptId, run: latestRun
      }
    };

    root.replaceChildren();
    root.classList.add('st-root');
    const actsMeta = [
      { n: 1, key: 'question', label: '问题' },
      { n: 2, key: 'prior', label: '前人' },
      { n: 3, key: 'this', label: '这一次' },
      { n: 4, key: 'you', label: '轮到你' }
    ];
    const navButtons = [];
    const header = h('header', { class: 'st-top' },
      h('button', { class: 'st-brand', type: 'button', title: '回到开头', onclick: () => goToAct(1) },
        brandMark(), h('span', { class: 'st-brand-name', text: data.project?.name || 'Riemann Hypothesis.science' })),
      h('nav', { class: 'st-acts', 'aria-label': '四幕进度' },
        actsMeta.map(a => {
          const b = h('button', { type: 'button', class: 'st-act-tab', 'data-act': a.n, onclick: () => goToAct(a.n) },
            h('span', { class: 'st-act-num', text: String(a.n).padStart(2, '0') }),
            h('span', { class: 'st-act-label', text: a.label }));
          navButtons.push(b);
          return b;
        })),
      h('div', { class: 'st-top-actions' },
        h('button', { type: 'button', class: 'st-btn st-btn-quiet', onclick: () => svc.openLibrary?.() }, '资料库'),
        h('button', { type: 'button', class: 'st-btn st-btn-outline', id: 'storyEnterRoom', onclick: () => svc.enterClassroom?.() }, '走进教室'))
    );
    const notice = h('div', { class: 'st-notice', role: 'status', hidden: true });
    const main = h('main', { class: 'st-main' });
    const evidenceBackdrop = h('div', { class: 'st-ev-backdrop', onclick: () => closeEvidence() });
    const evidenceDrawer = h('aside', { class: 'st-ev', role: 'dialog', 'aria-modal': 'false', 'aria-hidden': 'true', 'aria-label': '证据' });
    root.append(header, notice, main, evidenceBackdrop, evidenceDrawer);

    function brandMark() {
      return s('svg', { class: 'st-mark', viewBox: '0 0 28 28', 'aria-hidden': 'true' },
        s('rect', { x: 1.5, y: 1.5, width: 25, height: 25, rx: 7, fill: '#1F3A2E' }),
        s('line', { x1: 13, y1: 5, x2: 13, y2: 23, stroke: '#C2452D', 'stroke-width': 1.6 }),
        s('line', { x1: 19.5, y1: 5, x2: 19.5, y2: 23, stroke: '#B07A1E', 'stroke-width': 1.2, 'stroke-dasharray': '2 2' }),
        s('circle', { cx: 13, cy: 9, r: 1.9, fill: '#EDE8DA' }),
        s('circle', { cx: 13, cy: 14.5, r: 1.9, fill: '#EDE8DA' }),
        s('circle', { cx: 13, cy: 19.5, r: 1.9, fill: '#EDE8DA' }));
    }

    function chip(key) {
      const ev = EVIDENCE[key];
      if (!ev) return null;
      const p = PROVENANCE[ev.kind];
      return h('button', { type: 'button', class: 'st-chip', 'data-kind': ev.kind, 'data-ev': key, title: `${p.title} · 点开看证据`, onclick: e => openEvidence(key, e.currentTarget) },
        h('span', { class: 'st-chip-dot', 'aria-hidden': 'true' }), ev.label || p.label);
    }

    function act(n, eyebrow, title) {
      const sec = h('section', { class: 'st-act', id: `act-${n}`, 'data-act': n, 'aria-labelledby': `act-${n}-title` });
      const text = h('div', { class: 'st-text' },
        h('div', { class: 'st-eyebrow' }, h('span', { class: 'st-eyebrow-num', text: String(n).padStart(2, '0') }), eyebrow),
        h('h2', { id: `act-${n}-title`, class: 'st-title', text: title }));
      const visual = h('div', { class: 'st-visual' });
      sec.append(text, visual);
      main.append(sec);
      return { sec, text, visual };
    }

    function nextButton(n, label) {
      return h('button', { type: 'button', class: 'st-btn st-btn-primary', onclick: () => goToAct(n) }, label, h('span', { class: 'st-arrow', 'aria-hidden': 'true', text: '→' }));
    }

    // ── Act 1 ──
    const a1 = act(1, '问题', 'ζ 函数的零点，都排在一条线上吗？');
    a1.text.append(
      h('p', { class: 'st-lead' }, '把黎曼 ζ 函数的非平凡零点画在复平面上。黎曼猜想断言：它们全部落在实部等于 1/2 的这条直线上。', chip('rh')),
      h('p', { class: 'st-body' }, '一份 2026 年的 OpenAI/math 稿件声称了一个较弱的结论：实部大于 7/8 的区域里，没有任何零点。', chip('seven')),
      h('p', { class: 'st-take' }, '1/2 到 7/8 之间，这份稿件管不到；那一段要靠黎曼猜想本身来回答。'),
      h('div', { class: 'st-actions' },
        nextButton(2, '前人做到了哪一步'),
        itemById.has('film:classroom-cut') ? h('button', { type: 'button', class: 'st-btn st-btn-quiet', onclick: () => svc.openItem?.('film:classroom-cut') }, '▶ 先看 65 秒短片') : null)
    );
    const strip = buildCriticalStripWidget({ latest, chipEl: chip('zeros') });
    a1.visual.append(strip.element);

    // ── Act 2 ──
    const a2 = act(2, '前人', '前人留下了一间讲 RH 的教室');
    a2.text.append(
      h('p', { class: 'st-lead' }, '这个包继承自上一份研究包（下称旧包），由原作者在 2026 年 11 月完成：六块黑板讲 ζ 函数与零点，配 21 幅图，并逐条阅读了 5 条 Lean（让计算机检查证明的语言）形式化声明。', chip('legacy')),
      h('p', { class: 'st-body' }, '旧包讨论的是 Alpöge 声称证明了完整 RH 的论证，以及 Lean 社区的验证声明。这是外部声明：本项目没有复核，也不据此判断 RH 是否已被证明。', chip('legacyRh')),
      h('div', { class: 'st-actions' },
        h('button', { type: 'button', class: 'st-btn st-btn-primary', onclick: () => svc.enterClassroom?.() }, '走进这间教室', h('span', { class: 'st-arrow', 'aria-hidden': 'true', text: '→' })),
        nextButton(3, '看这一次做了什么'))
    );
    const boards = h('div', { class: 'st-boards' });
    (legacy?.chapters || []).slice(0, 6).forEach((c, i) => {
      const key = String(c.id).split(':').at(-1);
      const fig = (legacy.figures || []).find(f => (c.figureIds || []).includes(f.id));
      const img = h('img', { alt: '', loading: 'lazy', decoding: 'async' });
      if (fig?.resourceId) Promise.resolve(svc.imageUrl?.(fig.resourceId)).then(url => { if (url) img.src = url; }).catch(() => {});
      boards.append(h('button', {
        type: 'button', class: 'st-board', title: `打开第 ${i + 1} 章：${c.title}`,
        onclick: () => svc.openItem?.('deliverable:narrative:legacy-rh', { chapterId: c.id })
      },
      h('span', { class: 'st-board-num', text: String(i + 1).padStart(2, '0') }),
      h('span', { class: 'st-board-title', text: c.title }),
      h('span', { class: 'st-board-sub', text: LEGACY_SUBTITLES[key] || '' }),
      fig ? h('span', { class: 'st-board-fig' }, img) : null));
    });
    a2.visual.append(h('div', { class: 'st-figure st-figure-boards' },
      boards,
      h('div', { class: 'st-board-links' },
        itemById.has('deliverable:gallery:legacy-rh') ? h('button', { type: 'button', class: 'st-link', onclick: () => svc.openItem?.('deliverable:gallery:legacy-rh') }, '看全部 21 幅图') : null,
        itemById.has('deliverable:proof:legacy-rh') ? h('button', { type: 'button', class: 'st-link', onclick: () => svc.openItem?.('deliverable:proof:legacy-rh') }, '读 5 条 Lean 声明') : null,
        h('span', { class: 'st-board-note' }, '以上是原作者的讲义原文（英文），本项目未复核'))));

    // ── Act 3 ──
    const a3 = act(3, '这一次', '这一次：把精度翻一倍');
    const resultLine = h('p', { class: 'st-result' });
    a3.text.append(
      h('p', { class: 'st-lead' }, `我们在旧包的副本里重算临界线上的零点：先算 ${first?.n ?? 20} 个，再续算到 ${latest?.n ?? 40} 个。每个零点分别用 ${latest?.low ?? 30} 位和 ${latest?.high ?? 60} 位精度求根，再用 ${latest?.evaluationDps ?? 80} 位精度检查误差。`, chip('precision')),
      resultLine,
      h('p', { class: 'st-take' }, '这说明计算更准，不证明定理。', chip('limits')),
      h('div', { class: 'st-actions' },
        nextButton(4, '轮到你接着做'),
        itemById.has('deliverable:experiment:openai-7-8') ? h('button', { type: 'button', class: 'st-btn st-btn-quiet', onclick: () => svc.openItem?.('deliverable:experiment:openai-7-8') }, '看完整数据表和图') : null)
    );
    const precisionView = buildPrecisionLadderWidget({
      summaries,
      onResultLine: sm => {
        resultLine.replaceChildren(
          '精度翻倍后，把零点代回 ζ 的最大剩余值从约 ', h('strong', { text: fmtMax(sm, sm.low).order }),
          ' 降到约 ', h('strong', { text: fmtMax(sm, sm.high).order }), '。');
      }
    });
    a3.visual.append(precisionView.element);

    // ── Act 4 ──
    const a4 = act(4, '轮到你', '轮到你：改一个数，跑出自己的结果');
    a4.text.append(
      h('p', { class: 'st-lead' }, '在 Open-Science 里 Fork 这个包，就得到一份可以写的副本；原始记录不会被改动。'),
      h('p', { class: 'st-body' }, '页面上的滑块只是浏览已有结果。只有在副本里真正运行，才算一次新的研究。'),
      h('div', { class: 'st-actions st-actions-wrap' },
        h('button', { type: 'button', class: 'st-btn st-btn-quiet', onclick: () => openEvidence('script') }, '看脚本原文'),
        itemById.has('guide:interactive-research') ? h('button', { type: 'button', class: 'st-btn st-btn-quiet', onclick: () => svc.openItem?.('guide:interactive-research') }, '续做指引全文') : null,
        itemById.has('kb:questions') ? h('button', { type: 'button', class: 'st-btn st-btn-quiet', onclick: () => svc.openItem?.('kb:questions') }, '还能研究什么') : null)
    );
    const forkView = buildForkCommandWidget({ latest, latestRun, scriptPath, chipEl: chip('script') });
    a4.visual.append(forkView.element);

    const bi = data.buildIdentity || {};
    main.append(h('footer', { class: 'st-footer' },
      h('div', null, h('strong', { text: data.project?.name || '' }), ` · v${data.project?.version || ''}`,
        bi.sourceCommit ? ` · 构建 ${String(bi.sourceCommit).slice(0, 7)}${bi.sourceDirty ? '（开发中）' : ''}` : ''),
      h('div', { class: 'st-footer-keys' },
        Object.entries(PROVENANCE).map(([k, p]) => h('span', { class: 'st-key-chip', 'data-kind': k }, h('span', { class: 'st-chip-dot' }), p.label)),
        h('span', { class: 'st-footer-note', text: '每个结论都能点开证据 · 离线可读' }))));

    function openEvidence(key, trigger) {
      const ev = EVIDENCE[key];
      if (!ev) return;
      state.evidence = { key, trigger: trigger || null };
      renderEvidence(ev);
      evidenceDrawer.classList.add('is-open');
      evidenceBackdrop.classList.add('is-visible');
      evidenceDrawer.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => evidenceDrawer.querySelector('.st-ev-close')?.focus({ preventScroll: true }));
    }
    function closeEvidence() {
      if (!state.evidence) return false;
      const trigger = state.evidence.trigger;
      state.evidence = null;
      evidenceDrawer.classList.remove('is-open');
      evidenceBackdrop.classList.remove('is-visible');
      evidenceDrawer.setAttribute('aria-hidden', 'true');
      trigger?.focus?.({ preventScroll: true });
      return true;
    }
    function renderEvidence(ev) {
      const p = PROVENANCE[ev.kind];
      const item = ev.itemId ? itemById.get(ev.itemId) : null;
      const resourceId = ev.resourceId || item?.content?.resourceId || null;
      const res = resourceId ? resources[resourceId] : null;
      const external = item?.content?.access === 'external-link';
      const rows = [
        ['依据', ev.basis],
        ['谁的', ev.who],
        res ? ['文件', displayPath(resourceId, ev.run)] : null,
        res ? ['SHA-256', res.sha256] : null,
        ['访问', res ? '包内原件，离线可读' : external ? '外部链接，需要联网' : '包内内容']
      ].filter(Boolean);
      const body = h('div', { class: 'st-ev-body' },
        h('h3', { class: 'st-ev-claim', text: ev.claim }),
        h('dl', { class: 'st-ev-list' }, rows.map(([k, v]) => [h('dt', { text: k }), h('dd', { class: k === 'SHA-256' || k === '文件' ? 'is-mono' : '', text: v || '—' })])),
        h('div', { class: 'st-ev-actions' },
          res && /^(text\/|application\/json)/.test(res.mimeType || '')
            ? h('button', { type: 'button', class: 'st-btn st-btn-primary', onclick: () => showOriginal(ev, resourceId) }, '打开原件')
            : null,
          item ? h('button', { type: 'button', class: res ? 'st-btn st-btn-quiet' : 'st-btn st-btn-primary', onclick: () => { closeEvidence(); svc.openItem?.(item.id); } }, res ? '在完整视图中看' : (external ? '查看来源与链接' : '打开')) : null));
      evidenceDrawer.replaceChildren(
        h('div', { class: 'st-ev-head' },
          h('span', { class: 'st-chip is-static', 'data-kind': ev.kind }, h('span', { class: 'st-chip-dot' }), ev.label || p.label),
          h('span', { class: 'st-ev-kind', text: p.title }),
          h('button', { type: 'button', class: 'st-ev-close', 'aria-label': '关闭证据', onclick: () => closeEvidence() }, '×')),
        body);
    }
    function showOriginal(ev, resourceId) {
      const res = resources[resourceId];
      const viewer = h('div', { class: 'st-ev-original' }, h('p', { class: 'st-ev-loading', text: '正在读取原件…' }));
      evidenceDrawer.replaceChildren(
        h('div', { class: 'st-ev-head' },
          h('button', { type: 'button', class: 'st-ev-back', onclick: () => renderEvidence(ev) }, '← 返回证据'),
          h('span', { class: 'st-ev-file', text: displayPath(resourceId, ev.run) }),
          h('button', { type: 'button', class: 'st-ev-close', 'aria-label': '关闭证据', onclick: () => closeEvidence() }, '×')),
        viewer);
      Promise.resolve(svc.readText?.(resourceId)).then(text => {
        viewer.replaceChildren();
        if (text === null || text === undefined) { viewer.append(h('p', { class: 'st-ev-loading', text: '当前环境无法读取这份原件。' })); return; }
        if (/markdown/.test(res?.mimeType || '') || /\.md$/i.test(res?.path || '')) {
          const md = h('div', { class: 'st-ev-md' });
          if (svc.renderMarkdown) svc.renderMarkdown(text, md); else md.textContent = text;
          viewer.append(md);
        } else {
          viewer.append(h('pre', { class: 'st-ev-pre', text }));
        }
      }).catch(err => { diagnostics.errors.push(String(err?.message || err)); viewer.replaceChildren(h('p', { class: 'st-ev-loading', text: '读取原件失败。' })); });
    }

    function setActiveAct(n) {
      state.act = n;
      navButtons.forEach(b => {
        const on = Number(b.dataset.act) === n;
        b.classList.toggle('is-active', on);
        if (on) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      });
      if (n === 1) strip.animate();
      svc.onActChange?.(n);
    }
    function goToAct(n, opts = {}) {
      const target = Math.min(4, Math.max(1, Number(n) || 1));
      const sec = root.querySelector(`#act-${target}`);
      if (!sec) return false;
      const top = sec.getBoundingClientRect().top + window.scrollY - (header.offsetHeight || 0) + 1;
      window.scrollTo({ top: target === 1 ? 0 : top, behavior: opts.smooth === false || reducedMotion() ? 'auto' : 'smooth' });
      setActiveAct(target);
      return true;
    }
    function observe() {
      if (state.observer || typeof IntersectionObserver !== 'function') return;
      const ratios = new Map();
      state.observer = new IntersectionObserver(entries => {
        for (const e of entries) ratios.set(Number(e.target.dataset.act), e.intersectionRatio);
        let best = state.act, bestRatio = -1;
        for (const [n, r] of ratios) if (r > bestRatio) { best = n; bestRatio = r; }
        if (bestRatio > 0 && best !== state.act) setActiveAct(best);
        else if (best === 1 && bestRatio > 0) strip.animate();
      }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
      root.querySelectorAll('.st-act').forEach(sec => state.observer.observe(sec));
    }
    function onKey(e) {
      if (root.hidden) return;
      if (e.key === 'Escape' && state.evidence) { e.stopImmediatePropagation(); closeEvidence(); return; }
      if (state.evidence || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (svc.isOverlayOpen?.()) return;
      const tag = document.activeElement?.tagName || '';
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); goToAct(state.act + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); goToAct(state.act - 1); }
    }
    window.addEventListener('keydown', onKey, true);

    setActiveAct(1);

    return {
      show() { root.hidden = false; observe(); },
      hide() { root.hidden = true; closeEvidence(); },
      goToAct,
      getAct: () => state.act,
      openEvidence,
      closeEvidence,
      isEvidenceOpen: () => Boolean(state.evidence),
      showNotice(message) {
        notice.textContent = message || '';
        notice.hidden = !message;
      },
      firstLayerText: () => [...root.querySelectorAll('.st-act .st-text, .st-act .st-visual, .st-top')].map(n => n.innerText || n.textContent || '').join('\n'),
      diagnostics
    };
  }

  const api = {
    createStoryPresentation,
    buildCriticalStripWidget,
    buildPrecisionLadderWidget,
    buildForkCommandWidget,
    formatSci,
    commonPrefixDigits,
    summarizeRun,
    scanText,
    superscript,
    BANNED_FIRST_LAYER,
    FORBIDDEN_CLAIMS
  };
  if (typeof window !== 'undefined') {
    window.createStoryPresentation = createStoryPresentation;
    window.RiemannStory = api;
  }
})();
