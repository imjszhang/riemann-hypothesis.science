/*
 * Story presentation driver & reusable visual widgets.
 *
 * Exports on window.RiemannStory:
 *   - buildCriticalStripWidget({ latest, chipEl, compact })
 *   - buildPrecisionLadderWidget({ summaries, initialRunIndex, initialZeroIndex, onRunChange, onZeroChange, onResultLine, compact })
 *   - buildForkCommandWidget({ latest, latestRun, scriptPath, chipEl, onViewScript, compact })
 *   - createStoryPresentation({ root, data, services }) — iPad-style 2D App Desktop (2D 版 & No-WebGL fallback)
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
    ours: { label: '实测数据', title: '本教室实际计算得到的结果' },
    author: { label: '经典资料', title: '收录的黎曼猜想经典推导与图表' },
    ext: { label: '外部进展', title: '公开学术文献或外部声明，未在此重跑验证' }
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
        h('span', { class: 'st-key st-key-zero' }, '零点（实测数据）', chipEl)),
      h('p', { class: 'st-footnote' }, '这些点由数值工具直接在 1/2 线上算出，只用来示意零点的高度，不能当作“零点都在线上”的证据。')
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
      h('span', { text: i === 0 ? '前 20 个' : '前 40 个' }));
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
      digitsRow(digitsLow, `算到 ${sm.low} 位小数`, z['h' + sm.low], z.agree, 'is-low');
      digitsRow(digitsHigh, `算到 ${sm.high} 位小数`, z['h' + sm.high], z.agree, 'is-high');
      agreeLine.replaceChildren('两次独立计算，前 ', h('strong', { text: String(z.agree) }), ' 位绿色数字完全一致；后面的灰色数字超出了那次计算的精度。');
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
      maxLowLabel.textContent = `${sm.low} 位小数 · ${sm.n} 个里最大验算误差`;
      maxHighLabel.textContent = `${sm.high} 位小数 · ${sm.n} 个里最大验算误差`;
      onResultLine?.(sm);
    }

    const figure = h('figure', { class: `st-figure st-figure-precision${compact ? ' is-compact' : ''}` },
      h('div', { class: 'st-control-row st-precision-head' }, seg, zeroLabel),
      zeroRange,
      h('div', { class: 'st-panel' },
        h('div', { class: 'st-panel-title', text: '把同一个零点算两遍，看看哪几位靠谱' }),
        digitsLow, digitsHigh, agreeLine),
      h('div', { class: 'st-panel' },
        h('div', { class: 'st-panel-title', text: '把零点代回公式验算：结果离 0 越近越准（条越长 = 越准）' }),
        h('div', { class: 'st-bar' }, barTagLow, h('div', { class: 'st-bar-track' }, barLow), barLowVal),
        h('div', { class: 'st-bar' }, barTagHigh, h('div', { class: 'st-bar-track' }, barHigh), barHighVal),
        axis),
      h('div', { class: 'st-stats' },
        h('div', { class: 'st-stat' }, maxLow, maxLowLabel),
        h('div', { class: 'st-stat is-high' }, maxHigh, maxHighLabel)),
      h('figcaption', { class: 'st-footnote' }, '数值算法本来就在 1/2 线上构造零点；有限次计算证明不了黎曼猜想，也证明不了 7/8 结论。'));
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
      ['复制可写项目', '在 Open-Science 中打开并复制一份属于你的可写副本（Fork），放心改参数，不会改动原有数据。'],
      ['改一个参数', `把零点个数从 ${latest?.n ?? 40} 改成 ${nextN}（也可以换一组小数精度）。`],
      ['运行并出新图', '在工作目录里运行下面命令即可生成新结果，完成后可按指引更新展示页。']
    ];
    const foot = h('p', { class: 'st-footnote' },
      '这就是本次实验实际使用的 Python 计算脚本',
      chipEl,
      onViewScript ? h('button', { type: 'button', class: 'st-link', style: 'margin-left:8px', onclick: () => onViewScript() }, '查看 Python 脚本') : null);
    const wrap = h('div', { class: `st-figure st-figure-steps${compact ? ' is-compact' : ''}` },
      h('ol', { class: 'st-steps' }, steps.map(([t, d], i) => h('li', { class: 'st-step' },
        h('span', { class: 'st-step-num', text: String(i + 1) }),
        h('div', null, h('strong', { text: t }), h('p', { text: d }))))),
      h('div', { class: 'st-code' },
        h('div', { class: 'st-code-head' }, h('span', { text: '在终端里运行' }), h('span', { class: 'st-code-actions' }, copyState, copyBtn)),
        h('pre', null, codeEl)),
      foot);
    return { element: wrap, command, nextN };
  }

  // ── Pure inline fallback for Guardian Prime Widget (used only if svc.analyzeUserNumber is absent) ──
  function isSmallPrime(n) {
    if (n < 2) return false;
    if (n === 2 || n === 3) return true;
    if (n % 2 === 0 || n % 3 === 0) return false;
    for (let i = 5; i * i <= n; i += 6) {
      if (n % i === 0 || n % (i + 2) === 0) return false;
    }
    return true;
  }
  function fallbackAnalyzeNumber(raw) {
    const cleaned = String(raw ?? '').replace(/\D+/g, '').slice(0, 9);
    const num = Number(cleaned);
    const n = Number.isFinite(num) && num >= 2 ? Math.min(999999999, Math.floor(num)) : 2026;
    const factors = [];
    let rem = n;
    for (let p = 2; p * p <= rem && factors.length < 18; p === 2 ? p++ : (p += 2)) {
      while (rem % p === 0) { factors.push(p); rem = Math.floor(rem / p); }
    }
    if (rem > 1) factors.push(rem);
    const isPrime = factors.length === 1 && factors[0] === n;
    let nearest = n;
    let delta = 0;
    if (!isPrime) {
      for (let d = 1; d <= 5000; d++) {
        if (n - d >= 2 && isSmallPrime(n - d)) { nearest = n - d; delta = d; break; }
        if (isSmallPrime(n + d)) { nearest = n + d; delta = d; break; }
      }
    }
    return { n, isPrime, factors, factorExpr: factors.join(' × '), nearestPrime: nearest, delta };
  }


  // ── Awwwards Optical 3D Sculptural Chapters (5 stages, zero clutter, zero internal jargon) ──
  const TRUTH_TABS = [
    {
      key: 'rh',
      label: '1859 猜想',
      chip: '标准表述',
      chipKind: 'author',
      detail: '素数像一首由神秘波浪叠加的合奏。黎曼猜想断言：所有神秘零点（数学上叫非平凡零点）都排在正中 1/2 红线上。就算将来被证明，也不会立刻破解你的银行密码。'
    },
    {
      key: 'openai',
      label: 'OpenAI >7/8',
      chip: '外部进展',
      chipKind: 'ext',
      detail: '2026 年 OpenAI/math 论文声称在严格大于 7/8 的区域内没有零点——注意 7/8 这条线本身不在结论之内，仅推进了右半边的 25%，绝不是“完成了近九成”。此处仅做客观介绍，未运行证明验证。'
    },
    {
      key: 'lean',
      label: 'Alpöge · Lean',
      chip: '外部进展',
      chipKind: 'ext',
      detail: '另一条完全独立的前沿工作，尝试用 Lean 计算机证明助手推进完整证明。两条研究线彼此独立，本项目没有复核完整证明，也未重跑证明检查器。'
    }
  ];

  /* 五站，按故事的顺序：台阶、波、灯、红线、教室。名字、编号和问题只从 PlaceState.PLACES 读取。 */
  const STAGE_CHAPTERS = [
    { id: 'prime', num: '01', nav: '', short: '', glyph: 'p ∈ ℙ', eyebrow: '第一、二幕', headline: '素数为什么难捉摸', lead: '每遇到一个素数，台阶就上一级。看不出规律，对吧？几千年来，大家也看不出。' },
    { id: 'wave', num: '02', nav: '', short: '', glyph: 'ζ(s)', eyebrow: '第三幕', headline: '台阶是怎么叠出来的', lead: '每盏灯送出一道波。把波一道道加上去，坡就折成了台阶。' },
    { id: 'labs', num: '03', nav: '', short: '', glyph: 'Δt', eyebrow: '第四幕', headline: '黎曼猜了什么', lead: '他猜：所有这样的灯，都在同一条直线上。' },
    { id: 'truth', num: '04', nav: '', short: '', glyph: 'Re = ½', eyebrow: '第五幕', headline: '如果有一盏灯不在线上', lead: '哪怕只有一盏灯不在线上，台阶的起伏都会大得多。这只是假设。' },
    { id: 'archive', num: '05', nav: '', short: '', glyph: '∞', eyebrow: '第六、七幕', headline: '后来的人怎样接过这盏灯', lead: '他没有等到答案。后来的人，在这样的房间里接着找。' }
  ];
  if (typeof window !== 'undefined' && window.PlaceState) {
    const stations = window.PlaceState.STATIONS || [];
    STAGE_CHAPTERS.forEach((ch, i) => {
      const p = stations[i];
      if (p) { ch.num = p.no; ch.nav = p.label; ch.short = p.label; ch.question = p.question; ch.story = p.story; }
    });
  }

  // Minimal offline editorial SVG fallback (used ONLY when WebGL is unavailable)
  function renderChapterFallbackSvg(kind, isNight) {
    const ink = isNight ? '#EDE8DA' : '#17221C';
    const pine = isNight ? '#4F9E84' : '#1E463A';
    const terra = isNight ? '#E0624A' : '#B83B28';
    const brass = isNight ? '#E2B968' : '#B88832';
    const soft = isNight ? 'rgba(237,232,218,0.14)' : 'rgba(23,34,28,0.1)';
    const svg = s('svg', { class: 'ipad-sculpture-svg', viewBox: '0 0 560 440', role: 'img', 'aria-label': '章节点缀示意图' });
    if (kind === 'wave') {
      svg.append(
        s('ellipse', { cx: 280, cy: 226, rx: 210, ry: 120, fill: 'none', stroke: soft, 'stroke-width': 1.2, 'stroke-dasharray': '4 6' }),
        s('line', { x1: 68, y1: 282, x2: 492, y2: 162, stroke: terra, 'stroke-width': 2.6, 'stroke-linecap': 'round' }),
        s('path', { d: 'M64 282 C112 162,158 346,208 242 C258 138,308 308,358 200 C408 92,452 246,496 162', fill: 'none', stroke: pine, 'stroke-width': 3.4, 'stroke-linecap': 'round' }),
        s('path', { d: 'M64 294 C112 184,158 332,208 248 C258 164,308 292,358 208 C408 124,452 244,496 174', fill: 'none', stroke: brass, 'stroke-width': 1.8, 'stroke-opacity': 0.8 }),
        ...[142, 208, 280, 358, 424].map((x, i) => {
          const y = 282 + (162 - 282) * ((x - 68) / 424);
          return s('circle', { cx: x, cy: y, r: i === 2 ? 9 : 6.5, fill: brass, stroke: isNight ? '#0E1713' : '#F6F2E9', 'stroke-width': 2.5 });
        })
      );
    } else if (kind === 'truth') {
      svg.append(
        s('polygon', { points: '120,120 390,78 446,312 176,356', fill: pine, 'fill-opacity': 0.08, stroke: soft, 'stroke-width': 1.5 }),
        s('line', { x1: 256, y1: 99, x2: 312, y2: 334, stroke: terra, 'stroke-width': 3 }),
        s('polygon', { points: '356,83 390,78 446,312 412,318', fill: brass, 'fill-opacity': 0.36, stroke: brass, 'stroke-width': 1.6 }),
        s('line', { x1: 356, y1: 83, x2: 412, y2: 318, stroke: brass, 'stroke-width': 2, 'stroke-dasharray': '5 5' }),
        ...[148, 198, 248, 294].map((y, i) => s('circle', { cx: 256 + (i + 1) * 10, cy: y, r: 5.5, fill: terra })),
        s('text', { x: 250, y: 88, fill: terra, 'font-size': 15, 'font-weight': 700, 'font-family': 'Georgia,serif', text: '1/2' }),
        s('text', { x: 354, y: 72, fill: brass, 'font-size': 15, 'font-weight': 700, 'font-family': 'Georgia,serif', text: '>7/8' })
      );
    } else if (kind === 'labs') {
      svg.append(
        s('line', { x1: 92, y1: 184, x2: 468, y2: 184, stroke: brass, 'stroke-width': 5, 'stroke-linecap': 'round' }),
        s('line', { x1: 92, y1: 256, x2: 468, y2: 256, stroke: pine, 'stroke-width': 5, 'stroke-linecap': 'round' }),
        s('rect', { x: 252, y: 158, width: 14, height: 124, rx: 7, fill: terra }),
        ...[132, 168, 212, 298, 344, 384, 428].map(x => s('polygon', { points: `${x},208 ${x + 12},220 ${x},232 ${x - 12},220`, fill: brass, 'fill-opacity': 0.82 }))
      );
    } else if (kind === 'prime') {
      svg.append(
        s('ellipse', { cx: 280, cy: 220, rx: 168, ry: 108, transform: 'rotate(-16 280 220)', fill: 'none', stroke: soft, 'stroke-width': 1.4 }),
        s('ellipse', { cx: 280, cy: 220, rx: 112, ry: 68, transform: 'rotate(20 280 220)', fill: 'none', stroke: brass, 'stroke-opacity': 0.45, 'stroke-width': 1.2 }),
        ...Array.from({ length: 42 }, (_, i) => {
          const a = i * 2.39996;
          const r = 24 + Math.sqrt(i / 42) * 158;
          return s('circle', { cx: 280 + Math.cos(a) * r * 1.15, cy: 220 + Math.sin(a) * r * 0.72, r: i % 7 === 0 ? 4.2 : 2.3, fill: i % 5 === 0 ? brass : (i % 3 === 0 ? pine : ink), 'fill-opacity': 0.75 });
        }),
        s('line', { x1: 280, y1: 220, x2: 392, y2: 148, stroke: brass, 'stroke-width': 1.8, 'stroke-dasharray': '4 4' }),
        s('circle', { cx: 392, cy: 148, r: 11, fill: 'none', stroke: brass, 'stroke-width': 2 }),
        s('circle', { cx: 392, cy: 148, r: 4.5, fill: brass })
      );
    } else {
      svg.append(
        s('path', { d: 'M110 264 L274 294 L274 148 L110 120 Z', fill: pine, 'fill-opacity': 0.16, stroke: pine, 'stroke-width': 2 }),
        s('path', { d: 'M450 264 L286 294 L286 148 L450 120 Z', fill: brass, 'fill-opacity': 0.14, stroke: brass, 'stroke-width': 2 }),
        s('circle', { cx: 280, cy: 126, r: 46, fill: 'none', stroke: brass, 'stroke-width': 1.6, 'stroke-dasharray': '4 5' }),
        s('text', { x: 280, y: 138, 'text-anchor': 'middle', fill: ink, 'font-size': 42, 'font-style': 'italic', 'font-family': 'Georgia,serif', text: 'ζ' })
      );
    }
    return svg;
  }

  // ── Full-Bleed Optical Shader Three.js r160 Sculpture Stage ──
  function createIpadSculptureStage(container, { getNight, getSafeBox, dragSurface, onLayout } = {}) {
    const diag = { mode: 'svg-fallback', active: false, chapter: 0, frameCount: 0, webglOk: false };
    let isNight = Boolean(getNight?.());
    let chapterIdx = 0;
    let truthSubIdx = 0;
    let active = false;
    let disposed = false;
    let rafId = null;

    // No-WebGL path: place the editorial SVG inside the same sculpture zone the 3D plinth would use
    const fallbackResize = () => {
      const svg = container.querySelector('.ipad-sculpture-svg');
      const rect = container.getBoundingClientRect();
      if (!svg || rect.width < 4 || rect.height < 4) return;
      const box = (typeof getSafeBox === 'function' && getSafeBox(rect)) || { x0: 0.34, x1: 0.74, y0: 0.12, y1: 0.9 };
      const w = (box.x1 - box.x0) * rect.width;
      const hh = (box.y1 - box.y0) * rect.height;
      Object.assign(svg.style, {
        position: 'absolute', left: `${(box.x0 * rect.width).toFixed(1)}px`, top: `${(box.y0 * rect.height).toFixed(1)}px`,
        width: `${w.toFixed(1)}px`, height: `${hh.toFixed(1)}px`, right: 'auto', transform: 'none', maxHeight: 'none'
      });
      onLayout?.({ x: (box.x0 + box.x1) * 0.5 * rect.width, y: (box.y0 + (box.y1 - box.y0) * 0.74) * rect.height, r: Math.min(w, hh) * 0.46 });
    };
    const mountSvg = () => {
      container.replaceChildren(renderChapterFallbackSvg(STAGE_CHAPTERS[chapterIdx].id, isNight));
      requestAnimationFrame(fallbackResize);
    };

    if (typeof THREE === 'undefined') {
      mountSvg();
      return {
        setChapter(i) { chapterIdx = Math.max(0, Math.min(STAGE_CHAPTERS.length - 1, i)); diag.chapter = chapterIdx; mountSvg(); },
        setSubFocus(i) { truthSubIdx = i; },
        triggerPrimeLock() {},
        setNight(n) { isNight = Boolean(n); mountSvg(); },
        setActive(a) { active = Boolean(a); diag.active = active; if (active) fallbackResize(); },
        resize: fallbackResize,
        pulse() {},
        getDiagnostics: () => ({ ...diag }),
        dispose() { disposed = true; }
      };
    }

    let renderer = null;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      mountSvg();
      return {
        setChapter(i) { chapterIdx = Math.max(0, Math.min(STAGE_CHAPTERS.length - 1, i)); diag.chapter = chapterIdx; mountSvg(); },
        setSubFocus(i) { truthSubIdx = i; },
        triggerPrimeLock() {},
        setNight(n) { isNight = Boolean(n); mountSvg(); },
        setActive(a) { active = Boolean(a); diag.active = active; if (active) fallbackResize(); },
        resize: fallbackResize,
        pulse() {},
        getDiagnostics: () => ({ ...diag }),
        dispose() { disposed = true; }
      };
    }

    diag.mode = 'three-webgl';
    diag.webglOk = true;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    if ('toneMapping' in renderer && THREE.ACESFilmicToneMapping) {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
    }
    const canvas = renderer.domElement;
    canvas.className = 'ipad-sculpture-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    container.replaceChildren(canvas);

    const scene = new THREE.Scene();
    // Aerial perspective: far geometry dissolves toward the lit air of the screen, never toward black
    const FOG_DAY = 0xe6e1d6, FOG_NIGHT = 0x111619;
    scene.fog = new THREE.Fog(isNight ? FOG_NIGHT : FOG_DAY, 7.2, 15.5);
    const cameraZ = 6.6;
    const camera = new THREE.PerspectiveCamera(36, 1.5, 0.1, 48);
    camera.position.set(0, 0, cameraZ);
    camera.lookAt(0, 0, 0);

    // High-resolution procedural studio HDR-like reflection map (512×256)
    if (THREE.PMREMGenerator && THREE.EquirectangularReflectionMapping) {
      try {
        const ec = document.createElement('canvas');
        ec.width = 512; ec.height = 256;
        const ex = ec.getContext('2d');
        const eg = ex.createLinearGradient(0, 0, 0, 256);
        eg.addColorStop(0.0, '#FFFDF7');
        eg.addColorStop(0.28, '#F7EFE0');
        eg.addColorStop(0.52, '#D9D1BF');
        eg.addColorStop(0.76, '#2F4D40');
        eg.addColorStop(1.0, '#121C17');
        ex.fillStyle = eg; ex.fillRect(0, 0, 512, 256);
        const softBox = (x, y, rx, ry, col) => {
          ex.save(); ex.translate(x, y); ex.scale(rx, ry);
          const rg = ex.createRadialGradient(0, 0, 0, 0, 0, 1);
          rg.addColorStop(0, col); rg.addColorStop(1, 'rgba(255,255,255,0)');
          ex.fillStyle = rg; ex.beginPath(); ex.arc(0, 0, 1, 0, Math.PI * 2); ex.fill(); ex.restore();
        };
        softBox(128, 52, 118, 28, 'rgba(255,253,246,0.98)');   // Overhead warm daylight strip
        softBox(392, 92, 94, 48, 'rgba(186,232,212,0.82)');    // Cool sage architectural fill
        softBox(256, 178, 128, 30, 'rgba(242,198,108,0.62)');  // Warm champagne floor bounce
        softBox(64, 134, 48, 38, 'rgba(232,126,96,0.34)');     // Subtle terracotta accent rim
        const envTex = new THREE.CanvasTexture(ec);
        envTex.mapping = THREE.EquirectangularReflectionMapping;
        if ('colorSpace' in envTex && THREE.SRGBColorSpace) envTex.colorSpace = THREE.SRGBColorSpace;
        const pmrem = new THREE.PMREMGenerator(renderer);
        scene.environment = pmrem.fromEquirectangular(envTex).texture;
        envTex.dispose();
        pmrem.dispose();
      } catch {}
    }

    // Gallery 3-point lighting rig + cursor-tracking specular key light (Lusion-style live sheen)
    const hemi = new THREE.HemisphereLight(0xfffaf0, 0xd8d0c0, 1.25);
    const keyLight = new THREE.DirectionalLight(0xfff6e2, 1.95);
    keyLight.position.set(4.8, 5.4, 6.0);
    const rimLight = new THREE.DirectionalLight(0x88c7ad, 1.08);
    rimLight.position.set(-4.8, 2.4, -3.5);
    const warmAccent = new THREE.PointLight(0xedc36a, 1.25, 16);
    warmAccent.position.set(-0.6, -1.6, 3.8);
    const cursorLight = new THREE.PointLight(0xfff2d2, 2.2, 14);
    cursorLight.position.set(1.8, 0.8, 3.2);
    scene.add(hemi, keyLight, rimLight, warmAccent, cursorLight);

    // Shared sculptural PBR materials (Editorial Monograph 5-color palette)
    const pineMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e463a, roughness: 0.3, metalness: 0.25, clearcoat: 0.65, clearcoatRoughness: 0.16, envMapIntensity: 1.05
    });
    const brassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdfb154, roughness: 0.19, metalness: 0.92, clearcoat: 0.45, iridescence: 0.28, iridescenceIOR: 1.35, envMapIntensity: 1.5
    });
    const terraMat = new THREE.MeshPhysicalMaterial({
      color: 0xc9482e, roughness: 0.22, metalness: 0.2, emissive: 0x822210, emissiveIntensity: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.12, envMapIntensity: 1.05
    });
    const ivoryMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f2e7, roughness: 0.48, metalness: 0.04, sheen: 0.55, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff3d4)
    });
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbe0d6, transmission: 0.64, transparent: true, opacity: 0.88,
      thickness: 1.45, ior: 1.54, roughness: 0.08, metalness: 0.04,
      attenuationColor: new THREE.Color(0x1e463a), attenuationDistance: 2.6,
      iridescence: 0.95, iridescenceIOR: 1.34, iridescenceThicknessRange: [150, 440],
      clearcoat: 1.0, clearcoatRoughness: 0.05, envMapIntensity: 1.45, side: THREE.DoubleSide
    });
    const lineSoftMat = new THREE.LineBasicMaterial({ color: 0x28352e, transparent: true, opacity: 0.42 });
    const lineBrassMat = new THREE.LineBasicMaterial({ color: 0xc89638, transparent: true, opacity: 0.78 });

    // Chapter accent colors for subtle plinth light-ring & volumetric spotlight tint
    const CHAPTER_ACCENTS = [
      { day: 0x245e4b, night: 0x5ec7a2 },
      { day: 0xc2492d, night: 0xe87b5e },
      { day: 0xb2822e, night: 0xe8c06e },
      { day: 0xc6963a, night: 0xf2cf7e },
      { day: 0x326a58, night: 0xdcb96c }
    ];
    const currentAccent = new THREE.Color(isNight ? CHAPTER_ACCENTS[0].night : CHAPTER_ACCENTS[0].day);
    const targetAccent = currentAccent.clone();

    // ── Full-Bleed Ambient Light Motes (airiness & gallery depth across 100% viewport) ──
    const moteCount = 130;
    const motePos = new Float32Array(moteCount * 3);
    const moteSeed = new Float32Array(moteCount);
    const moteCol = new Float32Array(moteCount * 3);
    const mcBrass = new THREE.Color(0xdcb056), mcPine = new THREE.Color(0x4c9a80), mcIvory = new THREE.Color(0xf6eedb);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 11.5;
      motePos[i * 3 + 1] = (Math.random() - 0.5) * 6.4;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 5.2 - 1.2;
      moteSeed[i] = Math.random() * Math.PI * 2;
      const mc = i % 3 === 0 ? mcBrass : (i % 3 === 1 ? mcPine : mcIvory);
      moteCol[i * 3] = mc.r; moteCol[i * 3 + 1] = mc.g; moteCol[i * 3 + 2] = mc.b;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeed, 1));
    moteGeo.setAttribute('aColor', new THREE.BufferAttribute(moteCol, 3));
    const moteMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uNight: { value: isNight ? 1 : 0 }, uPR: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute float aSeed;
        attribute vec3 aColor;
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uTime;
        uniform float uPR;
        void main() {
          vColor = aColor;
          vec3 p = position;
          p.y += sin(uTime * 0.35 + aSeed * 2.0) * 0.22;
          p.x += cos(uTime * 0.24 + aSeed * 1.4) * 0.16;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (2.8 + sin(uTime * 0.8 + aSeed * 3.0) * 1.2) * uPR * (6.0 / max(1.0, -mv.z));
          vAlpha = 0.28 + 0.24 * sin(uTime * 0.9 + aSeed * 4.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        uniform float uNight;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vColor, glow * vAlpha * mix(0.65, 1.0, uNight));
        }
      `,
      transparent: true, depthWrite: false
    });
    scene.add(new THREE.Points(moteGeo, moteMat));

    // ── Architectural Stepped Museum Plinth (The Extraordinary Lab × Status Co.) ──
    const plinthGroup = new THREE.Group();
    const plinthTurnGroup = new THREE.Group();
    plinthGroup.add(plinthTurnGroup);

    const plinthStoneMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2dbd0, roughness: 0.56, metalness: 0.04, clearcoat: 0.18, clearcoatRoughness: 0.42
    });
    const plinthTierMat = new THREE.MeshPhysicalMaterial({
      color: 0xc9c0b1, roughness: 0.68, metalness: 0.05
    });
    const plinthUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.48, 0.14, 64), plinthStoneMat);
    const plinthLower = new THREE.Mesh(new THREE.CylinderGeometry(1.76, 1.84, 0.12, 64), plinthTierMat);
    plinthLower.position.y = -0.13;
    const plinthCollar = new THREE.Mesh(new THREE.TorusGeometry(1.43, 0.015, 12, 96), brassMat);
    plinthCollar.rotation.x = Math.PI / 2;
    plinthCollar.position.y = 0.068;
    plinthTurnGroup.add(plinthUpper, plinthLower, plinthCollar);

    // 24 machined horology dial ticks around the upper plinth rim (tracks turntable rotation)
    const tickGeo = new THREE.BoxGeometry(0.012, 0.008, 0.075);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, brassMat);
      tick.position.set(Math.sin(a) * 1.28, 0.073, Math.cos(a) * 1.28);
      tick.rotation.y = a;
      plinthTurnGroup.add(tick);
    }

    // Recessed glowing optical ring & central light pool on the plinth surface
    const plinthRingMat = new THREE.ShaderMaterial({
      uniforms: {
        uAccent: { value: currentAccent.clone() },
        uNight: { value: isNight ? 1 : 0 },
        uPulse: { value: 0 },
        uTime: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uAccent;
        uniform float uNight;
        uniform float uPulse;
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float r = length(vUv - vec2(0.5)) * 2.0;
          float ring = smoothstep(0.045, 0.0, abs(r - 0.71));
          float ringFine = smoothstep(0.018, 0.0, abs(r - 0.86));
          float pool = smoothstep(0.95, 0.0, r) * 0.24;
          float pulse = 0.88 + 0.12 * sin(uTime * 1.35);
          float alpha = (ring * (0.48 + uPulse * 0.36) + ringFine * 0.24 + pool * (0.55 + uPulse * 0.35)) * pulse * mix(0.68, 1.0, uNight);
          vec3 col = mix(uAccent, vec3(0.98, 0.94, 0.84), ring * 0.42 + pool * 0.22);
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
        }
      `,
      transparent: true, depthWrite: false
    });
    const plinthRingMesh = new THREE.Mesh(new THREE.RingGeometry(0.01, 1.22, 72), plinthRingMat);
    plinthRingMesh.rotation.x = -Math.PI / 2;
    plinthRingMesh.position.y = 0.072;
    plinthGroup.add(plinthRingMesh);

    // Radial-fade etched architectural gallery floor beneath the plinth (zero hard square edges)
    const galleryFloorMat = new THREE.ShaderMaterial({
      uniforms: {
        uNight: { value: isNight ? 1 : 0 },
        uAccent: { value: currentAccent.clone() }
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uNight;
        uniform vec3 uAccent;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv - vec2(0.5);
          float r = length(p);
          float edgeFade = smoothstep(0.49, 0.18, r);
          float shadow = smoothstep(0.32, 0.05, r) * mix(0.24, 0.48, uNight);
          float arc1 = smoothstep(0.004, 0.0, abs(r - 0.28));
          float arc2 = smoothstep(0.003, 0.0, abs(r - 0.36));
          float arc3 = smoothstep(0.003, 0.0, abs(r - 0.44));
          float crossX = smoothstep(0.0022, 0.0, abs(p.x)) * smoothstep(0.22, 0.26, r);
          float crossY = smoothstep(0.0022, 0.0, abs(p.y)) * smoothstep(0.22, 0.26, r);
          float lines = clamp(arc1 * 0.65 + arc2 * 0.45 + arc3 * 0.28 + (crossX + crossY) * 0.22, 0.0, 1.0);
          vec3 shadowCol = mix(vec3(0.09, 0.13, 0.11), vec3(0.01, 0.02, 0.03), uNight);
          vec3 lineCol = mix(vec3(0.20, 0.26, 0.23), uAccent, 0.42);
          float aShadow = shadow * edgeFade;
          float aLine = lines * edgeFade * mix(0.26, 0.36, uNight);
          vec3 col = mix(shadowCol, lineCol, clamp(aLine / max(0.001, aShadow + aLine), 0.0, 1.0));
          gl_FragColor = vec4(col, clamp(aShadow + aLine, 0.0, 0.62));
        }
      `,
      transparent: true, depthWrite: false
    });
    const galleryFloor = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), galleryFloorMat);
    galleryFloor.rotation.x = -Math.PI / 2;
    galleryFloor.position.y = -0.195;
    plinthGroup.add(galleryFloor);

    // ── Seeded procedural micro-structure: a "tuning-reed meadow" growing on the plinth tiers ──
    // One tapered blade, thousands of instances: growth, sway, pointer parting and the chapter
    // "survey pulse" all run on the GPU, so the whole meadow costs a single draw call.
    const mulberry32 = seed => () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const rng = mulberry32(1859);
    const smallScreen = Math.min(window.innerWidth || 1200, window.innerHeight || 800) < 640;
    const REED_COUNT = smallScreen ? 700 : 1500;
    const reedBase = new THREE.PlaneGeometry(0.011, 1, 1, 5);
    reedBase.translate(0, 0.5, 0);
    const reedGeo = new THREE.InstancedBufferGeometry();
    reedGeo.index = reedBase.index;
    reedGeo.setAttribute('position', reedBase.getAttribute('position'));
    const reedRoot = new Float32Array(REED_COUNT * 3);
    const reedP = new Float32Array(REED_COUNT * 4);
    const clumps = [];
    for (let c = 0; c < 46; c++) {
      const r = 1.12 + rng() * 0.26;
      const a = rng() * Math.PI * 2;
      clumps.push({
        x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.07,
        rMin: 1.1, rMax: 1.39,
        scale: 0.55 + rng() * 0.6,
        spread: 0.04 + rng() * 0.06
      });
    }
    for (let i = 0; i < REED_COUNT; i++) {
      const cl = clumps[i % clumps.length];
      const ga = rng() * Math.PI * 2;
      const gr = Math.sqrt(-2 * Math.log(Math.max(1e-4, rng()))) * cl.spread * 0.6;
      let x = cl.x + Math.cos(ga) * gr;
      let z = cl.z + Math.sin(ga) * gr;
      const rr = Math.hypot(x, z) || 1;
      const rc = Math.max(cl.rMin, Math.min(cl.rMax, rr));
      x *= rc / rr; z *= rc / rr;
      reedRoot.set([x, cl.y, z], i * 3);
      reedP.set([(0.05 + rng() * 0.11) * cl.scale, rng() * Math.PI * 2, rng() * Math.PI, rng()], i * 4);
    }
    reedGeo.setAttribute('aRoot', new THREE.InstancedBufferAttribute(reedRoot, 3));
    reedGeo.setAttribute('aP', new THREE.InstancedBufferAttribute(reedP, 4));
    reedGeo.instanceCount = REED_COUNT;
    diag.reeds = REED_COUNT;
    const reedMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uGrow: { value: reducedMotion() ? 1 : 0 },
        uPulseR: { value: 0 }, uPulseA: { value: 0 },
        uPointer: { value: new THREE.Vector3(9, 0.07, 9) }, uPointerOn: { value: 0 },
        uBase: { value: new THREE.Color(0x1e463a) }, uTip: { value: new THREE.Color(0xb8913f) },
        uAccent: { value: currentAccent.clone() }, uNight: { value: isNight ? 1 : 0 }
      },
      vertexShader: `
        attribute vec3 aRoot;
        attribute vec4 aP;
        uniform float uTime;
        uniform float uGrow;
        uniform float uPulseR;
        uniform float uPulseA;
        uniform float uPointerOn;
        uniform vec3 uPointer;
        varying float vH;
        varying float vTint;
        varying float vLit;
        void main() {
          float h = position.y;
          float r = length(aRoot.xz);
          float grow = smoothstep(r - 0.3, r + 0.05, uGrow * 2.1);
          float height = aP.x * grow;
          float w = position.x * (1.0 - h * 0.88);
          float c = cos(aP.z);
          float s = sin(aP.z);
          vec3 p = vec3(w * c, h * height, w * s);
          vec2 radial = normalize(aRoot.xz + vec2(1e-4));
          float sway = sin(uTime * 1.25 + aP.y + aRoot.x * 2.3) * 0.14 + sin(uTime * 2.3 + aP.y * 1.7 + aRoot.z * 3.1) * 0.06;
          vec2 bend = vec2(sway, sway * 0.55);
          vec2 away = aRoot.xz - uPointer.xz;
          float part = uPointerOn * smoothstep(0.44, 0.02, length(away));
          bend += normalize(away + vec2(1e-4)) * part * 0.9;
          float kick = uPulseA * smoothstep(0.2, 0.0, abs(r - uPulseR));
          bend += radial * kick * 0.75;
          float k = h * h;
          p.xz += bend * k * height;
          p.y *= 1.0 - min(0.5, length(bend) * k * 0.45);
          vH = h;
          vTint = aP.w;
          vLit = clamp(part * 0.9 + kick * 1.2, 0.0, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(aRoot + p, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uBase;
        uniform vec3 uTip;
        uniform vec3 uAccent;
        uniform float uNight;
        varying float vH;
        varying float vTint;
        varying float vLit;
        void main() {
          vec3 col = mix(uBase, uTip, smoothstep(0.05, 1.0, vH));
          col = mix(col, uAccent, vTint * 0.32 * vH);
          col += vLit * mix(vec3(0.95, 0.80, 0.48), vec3(1.0, 0.86, 0.56), uNight) * 0.6 * vH;
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
      side: THREE.DoubleSide
    });
    const reeds = new THREE.Mesh(reedGeo, reedMat);
    reeds.frustumCulled = false;
    plinthTurnGroup.add(reeds);

    // Pollen trail: a small CPU-updated pool, emitted where the pointer brushes the meadow
    const POLLEN = smallScreen ? 90 : 200;
    const pollenPos = new Float32Array(POLLEN * 3);
    const pollenVel = new Float32Array(POLLEN * 3);
    const pollenLife = new Float32Array(POLLEN);
    const pollenMax = new Float32Array(POLLEN);
    const pollenSize = new Float32Array(POLLEN);
    let pollenCursor = 0;
    let pollenAlive = 0;
    const pollenGeo = new THREE.BufferGeometry();
    pollenGeo.setAttribute('position', new THREE.BufferAttribute(pollenPos, 3));
    pollenGeo.setAttribute('aLife', new THREE.BufferAttribute(pollenLife, 1));
    pollenGeo.setAttribute('aSize', new THREE.BufferAttribute(pollenSize, 1));
    const pollenMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x9c6f21) },
        uPR: { value: Math.min(window.devicePixelRatio || 1, 2) },
        uScale: { value: 1 }
      },
      vertexShader: `
        attribute float aLife;
        attribute float aSize;
        uniform float uPR;
        uniform float uScale;
        varying float vLife;
        void main() {
          vLife = aLife;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aLife > 0.0 ? aSize * uPR * uScale * (6.6 / max(0.5, -mv.z)) * (0.55 + 0.45 * aLife) : 0.0;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying float vLife;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5 || vLife <= 0.0) discard;
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(uColor, a * a * min(1.0, vLife * 2.2) * 0.92);
          #include <colorspace_fragment>
        }
      `,
      transparent: true, depthWrite: false
    });
    const pollen = new THREE.Points(pollenGeo, pollenMat);
    pollen.frustumCulled = false;
    plinthTurnGroup.add(pollen);
    function emitPollen(x, y, z, spread, up, life) {
      const i = pollenCursor;
      pollenCursor = (pollenCursor + 1) % POLLEN;
      pollenPos[i * 3] = x + (Math.random() - 0.5) * spread;
      pollenPos[i * 3 + 1] = y + Math.random() * 0.05;
      pollenPos[i * 3 + 2] = z + (Math.random() - 0.5) * spread;
      pollenVel[i * 3] = (Math.random() - 0.5) * 0.16;
      pollenVel[i * 3 + 1] = up * (0.6 + Math.random() * 0.6);
      pollenVel[i * 3 + 2] = (Math.random() - 0.5) * 0.16;
      pollenMax[i] = life * (0.7 + Math.random() * 0.6);
      pollenLife[i] = 1;
      pollenSize[i] = 2.2 + Math.random() * 3.2;
    }
    function updatePollen(dt, t) {
      let alive = 0;
      for (let i = 0; i < POLLEN; i++) {
        if (pollenLife[i] <= 0) continue;
        pollenLife[i] = Math.max(0, pollenLife[i] - dt / Math.max(0.2, pollenMax[i]));
        if (pollenLife[i] <= 0) continue;
        alive++;
        const j = i * 3;
        pollenVel[j] += Math.sin(t * 1.7 + i) * 0.06 * dt;
        pollenVel[j + 2] += Math.cos(t * 1.3 + i * 0.7) * 0.06 * dt;
        pollenVel[j + 1] *= 1 - Math.min(0.9, dt * 0.9);
        pollenPos[j] += pollenVel[j] * dt;
        pollenPos[j + 1] += pollenVel[j + 1] * dt;
        pollenPos[j + 2] += pollenVel[j + 2] * dt;
      }
      if (alive || pollenAlive) {
        pollenGeo.attributes.position.needsUpdate = true;
        pollenGeo.attributes.aLife.needsUpdate = true;
        pollenGeo.attributes.aSize.needsUpdate = true;
      }
      pollenAlive = alive;
    }

    // Survey pulse: an accent ring that sweeps the plinth on every chapter change and combs the reeds
    const pulseMat = new THREE.MeshBasicMaterial({ color: currentAccent.clone(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const pulseRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1.0, 120), pulseMat);
    pulseRing.rotation.x = -Math.PI / 2;
    pulseRing.position.y = 0.076;
    pulseRing.visible = false;
    plinthTurnGroup.add(pulseRing);
    let pulseStart = -1;
    let growStart = -1;
    let burstQueued = 0;
    function triggerPulse(burst = true) {
      if (reducedMotion()) return;
      pulseStart = performance.now();
      if (burst) burstQueued = 40;
    }

    // Pointer → plinth-local hit point (for parting the meadow and leaving a pollen trail)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerInside = false;
    const plinthPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.07);
    const invTurn = new THREE.Matrix4();
    const localRay = new THREE.Ray();
    const hitLocal = new THREE.Vector3();
    const lastPollenAt = new THREE.Vector3(9, 0.07, 9);
    const pollenStep = new THREE.Vector3();
    let pointerOn = 0;
    scene.add(plinthGroup);

    // ── Custom GLSL Volumetric Overhead Spotlight Beam (soft Fresnel edges, zero cone seams) ──
    const spotBeamMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uNight: { value: isNight ? 1 : 0 },
        uAccent: { value: currentAccent.clone() },
        uBreath: { value: 0 }
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          vUv = uv;
          vNormalV = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uNight;
        uniform vec3 uAccent;
        uniform float uBreath;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        void main() {
          float ndv = abs(dot(normalize(vNormalV), normalize(vViewPos)));
          float softEdge = pow(ndv, 1.75);
          float vertFade = smoothstep(0.0, 0.26, vUv.y) * smoothstep(1.0, 0.06, vUv.y);
          float shimmer = 0.90 + 0.10 * sin(vUv.y * 14.0 - uTime * 0.45 + vUv.x * 6.2831);
          float strength = mix(0.11, 0.21, uNight) + uBreath * 0.08;
          vec3 beamDay = mix(vec3(1.0, 0.98, 0.93), uAccent, 0.16);
          vec3 beamNight = mix(vec3(0.96, 0.85, 0.62), uAccent, 0.22);
          vec3 col = mix(beamDay, beamNight, uNight);
          gl_FragColor = vec4(col, softEdge * vertFade * shimmer * strength);
        }
      `,
      transparent: true, depthWrite: false, side: THREE.DoubleSide
    });
    const spotBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 2.32, 5.1, 48, 1, true), spotBeamMat);
    spotBeam.rotation.z = -0.09;
    scene.add(spotBeam);

    let plinthYaw = 0;
    let plinthYawTarget = 0;
    let spotBreath = 0;

    const stagePivot = new THREE.Group();
    stagePivot.position.set(1.62, 0.14, 0);
    scene.add(stagePivot);

    const groups = [];
    const groupState = STAGE_CHAPTERS.map((_, i) => ({ scale: i === 0 ? 1 : 0.001, rotOffset: i === 0 ? 0 : 0.55, lift: 0 }));

    // ── Sculpture 01: GLSL Harmonic Silk Ribbon + Fresnel Glow + Iridescent 1/2 Rod ──
    const gWave = new THREE.Group();
    const ribbonGeo = new THREE.PlaneGeometry(4.35, 1.75, 112, 26);
    const ribbonMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uNight: { value: isNight ? 1 : 0 }
      },
      vertexShader: `
        uniform float uTime;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        varying float vCrest;
        float evalWave(vec2 uv, float t) {
          float env = sin(uv.x * 3.14159265) * sin(uv.y * 3.14159265 * 0.92 + 0.12);
          float x = (uv.x - 0.5) * 4.35;
          float y = (uv.y - 0.5) * 1.75;
          float w = sin(x * 2.15 - t * 1.1) * 0.42
                  + sin(x * 4.2 + y * 1.6 + t * 0.75) * 0.18
                  + cos(x * 6.8 - t * 1.35) * 0.07;
          return w * env;
        }
        void main() {
          vUv = uv;
          float h = evalWave(uv, uTime);
          float hx = evalWave(uv + vec2(0.012, 0.0), uTime);
          float hy = evalWave(uv + vec2(0.0, 0.02), uTime);
          vec3 p = position + vec3(0.0, 0.0, h * 1.15);
          vec3 tx = vec3(0.052, 0.0, (hx - h) * 1.15);
          vec3 ty = vec3(0.0, 0.035, (hy - h) * 1.15);
          vec3 n = normalize(cross(tx, ty));
          vCrest = h;
          vNormalV = normalize(normalMatrix * n);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uNight;
        varying vec2 vUv;
        varying vec3 vNormalV;
        varying vec3 vViewPos;
        varying float vCrest;
        void main() {
          vec3 N = normalize(vNormalV);
          vec3 V = normalize(vViewPos);
          float fres = pow(1.0 - abs(dot(N, V)), 2.2);
          float lines = smoothstep(0.92, 0.99, abs(sin(vUv.y * 3.14159 * 10.0)));
          vec3 cPine = mix(vec3(0.11, 0.28, 0.23), vec3(0.22, 0.56, 0.45), uNight);
          vec3 cBrass = mix(vec3(0.84, 0.65, 0.26), vec3(0.92, 0.76, 0.42), uNight);
          vec3 cIvory = mix(vec3(0.96, 0.93, 0.87), vec3(0.75, 0.88, 0.82), uNight);
          vec3 col = mix(cPine, cBrass, smoothstep(-0.22, 0.34, vCrest));
          col = mix(col, cIvory, fres * 0.65 + lines * 0.35);
          float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x)
                         * smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
          float alpha = (0.34 + fres * 0.48 + lines * 0.28) * edgeFade;
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true, side: THREE.DoubleSide, depthWrite: false
    });
    const silkRibbon = new THREE.Mesh(ribbonGeo, ribbonMat);
    silkRibbon.rotation.x = -0.34;
    gWave.add(silkRibbon);

    // Secondary crisp brushed-brass & deep-pine harmonic tube threads weaving through silk
    const waveTubeData = [
      { z: -0.18, amp: 0.44, freq: 2.35, phase: 0.35, r: 0.022, mat: brassMat },
      { z: 0.06, amp: 0.58, freq: 2.85, phase: 0.0, r: 0.036, mat: pineMat }
    ];
    waveTubeData.forEach(cfg => {
      const pts = [];
      for (let i = 0; i <= 72; i++) {
        const u = i / 72;
        pts.push(new THREE.Vector3((u - 0.5) * 4.35, Math.sin(u * Math.PI * cfg.freq + cfg.phase) * cfg.amp * Math.sin(u * Math.PI), cfg.z));
      }
      gWave.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, cfg.r, 12, false), cfg.mat));
    });

    // Iridescent glass-sheathed terracotta 1/2 meridian rod
    const meridianRod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 4.7, 16), terraMat);
    meridianRod.rotation.z = Math.PI / 2;
    const meridianSheath = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.056, 4.62, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xf7e6d6, transparent: true, opacity: 0.24, roughness: 0.08, iridescence: 0.96, clearcoat: 1.0, depthWrite: false })
    );
    meridianSheath.rotation.z = Math.PI / 2;
    gWave.add(meridianRod, meridianSheath);

    const waveNodes = [];
    [-1.42, -0.71, 0.0, 0.71, 1.42].forEach((xPos, i) => {
      const node = new THREE.Group();
      node.position.set(xPos, 0, 0);
      node.add(new THREE.Mesh(new THREE.SphereGeometry(i === 2 ? 0.145 : 0.105, 28, 28), brassMat));
      const gyro = new THREE.Mesh(new THREE.TorusGeometry(i === 2 ? 0.24 : 0.185, 0.011, 10, 40), new THREE.MeshBasicMaterial({ color: 0xc9482e, transparent: true, opacity: 0.58 }));
      gyro.rotation.y = Math.PI / 2 + i * 0.25;
      node.add(gyro);
      const pulse = new THREE.Mesh(new THREE.TorusGeometry(i === 2 ? 0.31 : 0.24, 0.008, 8, 40), new THREE.MeshBasicMaterial({ color: 0xdfb154, transparent: true, opacity: 0.36 }));
      pulse.rotation.x = Math.PI / 2;
      node.add(pulse);
      gWave.add(node);
      waveNodes.push({ node, gyro, pulse, phase: i * 1.15 });
    });

    // Double architectural meridian halo framing the sculpture
    const backRing1 = new THREE.Mesh(new THREE.TorusGeometry(1.76, 0.008, 8, 120), new THREE.MeshBasicMaterial({ color: 0x1e463a, transparent: true, opacity: 0.2 }));
    const backRing2 = new THREE.Mesh(new THREE.TorusGeometry(1.94, 0.005, 8, 120), new THREE.MeshBasicMaterial({ color: 0xc89638, transparent: true, opacity: 0.32 }));
    backRing1.position.z = -0.45;
    backRing2.position.z = -0.55;
    backRing2.rotation.x = 0.28;
    gWave.add(backRing1, backRing2);
    gWave.rotation.set(0.18, -0.24, 0.08);
    stagePivot.add(gWave);
    groups.push(gWave);

    // ── Sculpture 02: Igloo-Style Transmissive Iridescent Crystal Monolith (1/2 vs >7/8) ──
    const gTruth = new THREE.Group();
    const stripGeo = new THREE.BoxGeometry(2.55, 2.48, 0.82);
    const stripMesh = new THREE.Mesh(stripGeo, crystalMat);
    gTruth.add(stripMesh);
    gTruth.add(new THREE.LineSegments(new THREE.EdgesGeometry(stripGeo), lineSoftMat));
    // 8 subtle machined corner brass studs
    [-1.275, 1.275].forEach(cx => [-1.24, 1.24].forEach(cy => [-0.41, 0.41].forEach(cz => {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), brassMat);
      stud.position.set(cx, cy, cz);
      gTruth.add(stud);
    })));
    // Internal luminous terracotta 1/2 optical core blade + 6 ivory-gold pearls (opaque so transmission refracts them crisply!)
    const halfPlaneMat = new THREE.MeshPhysicalMaterial({
      color: 0xc9482e, roughness: 0.18, emissive: 0xa42b14, emissiveIntensity: 0.56, clearcoat: 1.0, side: THREE.DoubleSide
    });
    const halfPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 2.4), halfPlaneMat);
    halfPlane.rotation.y = Math.PI / 2;
    const halfEdge = new THREE.Mesh(new THREE.BoxGeometry(0.028, 2.52, 0.84), terraMat);
    gTruth.add(halfPlane, halfEdge);
    const truthPearls = [-0.95, -0.56, -0.18, 0.2, 0.58, 0.94].map(y => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.068, 20, 20), ivoryMat);
      m.position.set(0, y, 0);
      gTruth.add(m);
      return m;
    });
    // Beveled molten-brass iridescent >7/8 exclusion wedge (OPAQUE so Three.js r160 transmission refracts it brightly!)
    const wedgeMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0aa40, roughness: 0.18, metalness: 0.82,
      emissive: 0x7a5006, emissiveIntensity: 0.34, iridescence: 0.82, clearcoat: 0.85
    });
    const wedgeGeo = new THREE.BoxGeometry(0.28, 2.44, 0.74);
    const wedgeMesh = new THREE.Mesh(wedgeGeo, wedgeMat);
    wedgeMesh.position.set(1.135, 0, 0);
    gTruth.add(wedgeMesh);
    const wedgeWire = new THREE.LineSegments(new THREE.EdgesGeometry(wedgeGeo), lineBrassMat);
    wedgeWire.position.copy(wedgeMesh.position);
    gTruth.add(wedgeWire);
    // Dashed brass tick column along the 7/8 boundary
    for (let i = -5; i <= 5; i++) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.08, 0.018), brassMat);
      tick.position.set(0.955, i * 0.21, 0.415);
      gTruth.add(tick);
    }
    // Twin orbiting precision brass/pine calibration rings (independent Alpöge · Lean line)
    const leanRingMat = new THREE.MeshPhysicalMaterial({
      color: 0x265e4d, roughness: 0.22, metalness: 0.78, emissive: 0x0e2a20, emissiveIntensity: 0.2, transparent: true, opacity: 0.85, iridescence: 0.45
    });
    const leanRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.024, 14, 96), leanRingMat);
    leanRing.rotation.set(Math.PI * 0.43, -0.22, 0.18);
    const leanRingFine = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.01, 10, 96), brassMat);
    leanRingFine.rotation.set(Math.PI * 0.46, 0.28, -0.14);
    gTruth.add(leanRing, leanRingFine);
    // Crisp high-DPI floating 3D optical coordinate markers above the crystal monolith (0 / 1/2 / >7/8 / 1)
    const make3dLabel = (text, kind) => {
      const lc = document.createElement('canvas');
      lc.width = 256; lc.height = 104;
      const mat = new THREE.SpriteMaterial({
        map: new THREE.CanvasTexture(lc), transparent: true, depthTest: false, depthWrite: false
      });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(kind === 'half' || kind === 'w78' ? 0.68 : 0.44, kind === 'half' || kind === 'w78' ? 0.275 : 0.18, 1);
      sp.renderOrder = 20;
      const paint = (night) => {
        const ctx = lc.getContext('2d');
        ctx.clearRect(0, 0, 256, 104);
        const bg = kind === 'half'
          ? (night ? 'rgba(226,101,76,0.94)' : 'rgba(184,59,40,0.94)')
          : kind === 'w78'
            ? (night ? 'rgba(228,189,108,0.96)' : 'rgba(184,136,50,0.95)')
            : (night ? 'rgba(20,32,26,0.88)' : 'rgba(250,247,239,0.94)');
        const fg = (kind === 'half') ? '#FAF6EE'
          : (kind === 'w78') ? '#1A1304'
          : (night ? '#EDE8DA' : '#17221C');
        const bd = night ? 'rgba(237,232,218,0.34)' : 'rgba(23,34,28,0.22)';
        ctx.beginPath();
        ctx.roundRect(14, 12, 228, 80, 40);
        ctx.fillStyle = bg; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = bd; ctx.stroke();
        ctx.fillStyle = fg;
        ctx.font = '700 42px Georgia, "Times New Roman", serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(text, 128, 54);
        mat.map.needsUpdate = true;
      };
      paint(isNight);
      return { sprite: sp, paint, kind };
    };
    const truthLabels = [
      { obj: make3dLabel('0', 'edge'), x: -1.275, y: 1.48 },
      { obj: make3dLabel('1/2', 'half'), x: 0, y: 1.52 },
      { obj: make3dLabel('>7/8', 'w78'), x: 0.94, y: 1.56 },
      { obj: make3dLabel('1', 'edge'), x: 1.56, y: 1.44 }
    ];
    truthLabels.forEach(({ obj, x, y }) => {
      obj.sprite.position.set(x, y, 0.42);
      gTruth.add(obj.sprite);
    });
    gTruth.rotation.set(0.16, -0.44, 0.02);
    stagePivot.add(gTruth);
    groups.push(gTruth);

    // ── Sculpture 03: Swiss Horology Dual-Rail Caliper + Optical Lens + Repelling Crystals ──
    const gLabs = new THREE.Group();
    const railTop = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 4.08, 24), brassMat);
    railTop.rotation.z = Math.PI / 2;
    railTop.position.set(0, 0.64, -0.18);
    const railBot = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 4.08, 24), pineMat);
    railBot.rotation.z = Math.PI / 2;
    railBot.position.set(0, -0.64, 0.18);
    gLabs.add(railTop, railBot);
    // Machined circular beveled end-rings (precision instrument craft, zero boxy slabs)
    [-2.04, 2.04].forEach(x => {
      const endPlate = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.055, 16, 48), pineMat);
      endPlate.position.set(x, 0, 0);
      endPlate.rotation.y = Math.PI / 2;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.016, 10, 48), brassMat);
      collar.position.set(x, 0, 0);
      collar.rotation.y = Math.PI / 2;
      gLabs.add(endPlate, collar);
    });
    // Gliding terracotta-lacquer & optical lens vernier carriage
    const vernier = new THREE.Group();
    const lensRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.036, 16, 48), terraMat);
    const lensOuter = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.014, 10, 48), brassMat);
    const lensGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 36), crystalMat);
    lensGlass.rotation.x = Math.PI / 2;
    const pointerTop = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 12), brassMat);
    pointerTop.position.set(0, 0.62, 0);
    const pointerBot = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 12), brassMat);
    pointerBot.position.set(0, -0.62, 0);
    vernier.add(lensRing, lensOuter, lensGlass, pointerTop, pointerBot);
    gLabs.add(vernier);
    // 11 faceted physical-crystal octahedrons (glow + gently repel as lens passes!)
    const labCrystals = [];
    for (let i = 0; i < 11; i++) {
      const xBase = -1.6 + i * 0.32;
      const cMat = new THREE.MeshPhysicalMaterial({
        color: i % 3 === 0 ? 0xf0c975 : (i % 3 === 1 ? 0x62b093 : 0xf5efe3),
        transmission: 0.45, transparent: true, opacity: 0.9,
        roughness: 0.09, metalness: 0.14, iridescence: 0.92, clearcoat: 1.0,
        emissive: 0xdca942, emissiveIntensity: 0.05
      });
      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(0.145, 0), cMat);
      cry.position.set(xBase, Math.sin(i * 1.1) * 0.2, Math.cos(i * 0.8) * 0.12);
      gLabs.add(cry);
      labCrystals.push({ mesh: cry, mat: cMat, xBase, phase: i * 0.72 });
    }
    gLabs.rotation.set(0.18, -0.28, -0.04);
    stagePivot.add(gLabs);
    groups.push(gLabs);

    // ── Sculpture 04: 2,200-Star GLSL Ulam Nebula + Armillary Rings + Volumetric Lock Cone ──
    const gPrime = new THREE.Group();
    const starCount = 2200;
    const starPos = new Float32Array(starCount * 3);
    const starCol = new Float32Array(starCount * 3);
    const starSize = new Float32Array(starCount);
    const starPhase = new Float32Array(starCount);
    const cBrass = new THREE.Color(0xe6be62), cPine = new THREE.Color(0x3a8a6e), cInk = new THREE.Color(0x4f5f58);
    for (let i = 0; i < starCount; i++) {
      const u = i / starCount;
      const angle = i * 2.3999632;
      const R = 1.56;
      const rTube = 0.08 + Math.pow(u, 0.72) * 0.62;
      const twist = angle * 0.35 + u * Math.PI * 8;
      starPos[i * 3] = (R + Math.cos(twist) * rTube) * Math.cos(angle);
      starPos[i * 3 + 1] = (R + Math.cos(twist) * rTube) * Math.sin(angle);
      starPos[i * 3 + 2] = Math.sin(twist) * rTube * 0.72;
      const c = i % 5 === 0 ? cBrass : (i % 2 === 0 ? cPine : cInk);
      starCol[i * 3] = c.r; starCol[i * 3 + 1] = c.g; starCol[i * 3 + 2] = c.b;
      starSize[i] = i % 11 === 0 ? 11.5 : (i % 4 === 0 ? 6.8 : 4.2);
      starPhase[i] = Math.random() * Math.PI * 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starCol, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSize, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
    const starMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uPR: { value: Math.min(window.devicePixelRatio || 1, 2) } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        varying vec3 vColor;
        varying float vTwinkle;
        uniform float uTime;
        uniform float uPR;
        void main() {
          vColor = aColor;
          vTwinkle = 0.55 + 0.45 * sin(uTime * 1.9 + aPhase * 3.0);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPR * (0.82 + 0.28 * vTwinkle) * (5.2 / max(1.0, -mv.z));
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float core = smoothstep(0.18, 0.0, d);
          float halo = smoothstep(0.5, 0.0, d);
          vec3 col = mix(vColor, vec3(1.0, 0.96, 0.86), core * 0.65);
          gl_FragColor = vec4(col, halo * (0.35 + 0.65 * vTwinkle));
        }
      `,
      transparent: true, depthWrite: false
    });
    const starCloud = new THREE.Points(starGeo, starMat);
    gPrime.add(starCloud);
    // Twin delicate golden spiral filament curves threading the nebula
    [0, Math.PI].forEach(offset => {
      const pts = [];
      for (let i = 0; i <= 140; i++) {
        const u = i / 140;
        const a = u * Math.PI * 4 + offset;
        const rad = 1.08 + u * 0.92;
        pts.push(new THREE.Vector3(Math.cos(a) * rad, Math.sin(a) * rad, Math.sin(u * Math.PI * 6) * 0.22));
      }
      gPrime.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xd9a94c, transparent: true, opacity: 0.34 })));
    });
    // Two counter-rotating brushed-brass armillary meridian rings
    const armillary1 = new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.012, 10, 120), brassMat);
    const armillary2 = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.008, 10, 120), new THREE.MeshBasicMaterial({ color: 0x3a8a6e, transparent: true, opacity: 0.42 }));
    armillary2.rotation.x = 0.65;
    gPrime.add(armillary1, armillary2);
    // Volumetric translucent golden lock-on light cone + dual precision reticle
    const lockTarget = new THREE.Vector3(1.48, 0.52, 0.14);
    const lockTargetGoal = lockTarget.clone();
    const reticle = new THREE.Group();
    const lockRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.02, 12, 48), terraMat);
    const lockRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.01, 10, 36), brassMat);
    const lockCore = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 24), brassMat);
    reticle.add(lockRingOuter, lockRingInner, lockCore);
    reticle.position.copy(lockTarget);
    gPrime.add(reticle);
    const coneMat = new THREE.ShaderMaterial({
      uniforms: { uPulse: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform float uPulse;
        void main(){
          float fade = smoothstep(0.0, 0.9, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
          gl_FragColor = vec4(0.92, 0.75, 0.36, fade * (0.28 + uPulse * 0.45));
        }
      `,
      transparent: true, side: THREE.DoubleSide, depthWrite: false
    });
    const lockCone = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.19, 1.0, 20, 1, true), coneMat);
    gPrime.add(lockCone);
    const coreOrigin = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), pineMat);
    gPrime.add(coreOrigin);
    const orientCone = () => {
      const len = lockTarget.length();
      lockCone.scale.set(1, Math.max(0.1, len), 1);
      lockCone.position.copy(lockTarget).multiplyScalar(0.5);
      lockCone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), lockTarget.clone().normalize());
    };
    orientCone();
    gPrime.rotation.set(0.54, -0.22, 0.14);
    stagePivot.add(gPrime);
    groups.push(gPrime);

    // ── Sculpture 05: Arched Open Linen Monograph + 3D Extruded Brass ζ + Armillary Rings ──
    const gArchive = new THREE.Group();
    const makeArchedPage = (side) => {
      const geo = new THREE.PlaneGeometry(1.48, 2.04, 24, 6);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const px = pos.getX(i);
        const u = side > 0 ? (px + 0.74) / 1.48 : (0.74 - px) / 1.48;
        const arch = Math.sin(u * Math.PI * 0.92) * 0.22 - u * 0.08;
        pos.setZ(i, arch);
      }
      geo.computeVertexNormals();
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, ivoryMat);
      mesh.position.set(side * 0.76, 0.06, 0);
      return mesh;
    };
    const leftCover = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.065, 2.2), pineMat);
    leftCover.position.set(-0.82, -0.02, 0);
    leftCover.rotation.z = 0.08;
    const rightCover = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.065, 2.2), pineMat);
    rightCover.position.set(0.82, -0.02, 0);
    rightCover.rotation.z = -0.08;
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 18, 1, false, 0, Math.PI), brassMat);
    spine.rotation.x = Math.PI / 2;
    spine.position.set(0, -0.1, 0);
    const leftPage = makeArchedPage(-1);
    const rightPage = makeArchedPage(1);
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.018, 2.52), terraMat);
    ribbon.position.set(0.16, 0.08, 0.18);
    ribbon.rotation.x = 0.04;
    // Ruled gilded lines seated delicately along the page arches
    for (let i = 0; i < 6; i++) {
      const zLine = -0.66 + i * 0.25;
      const rL = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.01, 0.032), brassMat);
      rL.position.set(-0.76, 0.24, zLine);
      rL.rotation.z = 0.06;
      const rR = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.01, 0.032), pineMat);
      rR.position.set(0.76, 0.24, zLine);
      rR.rotation.z = -0.06;
      gArchive.add(rL, rR);
    }
    // Authentic upright italic-serif 3D ζ (zeta) brushed-brass sculptural monogram
    const zetaShape = new THREE.Shape();
    zetaShape.moveTo(-0.22, 0.68);
    zetaShape.bezierCurveTo(-0.08, 0.72, 0.14, 0.62, 0.34, 0.64);
    zetaShape.lineTo(0.32, 0.50);
    zetaShape.bezierCurveTo(0.18, 0.46, 0.06, 0.42, -0.04, 0.24);
    zetaShape.bezierCurveTo(-0.18, -0.02, -0.26, -0.22, -0.22, -0.34);
    zetaShape.bezierCurveTo(-0.17, -0.46, 0.02, -0.44, 0.18, -0.44);
    zetaShape.bezierCurveTo(0.34, -0.44, 0.38, -0.60, 0.28, -0.76);
    zetaShape.bezierCurveTo(0.22, -0.84, 0.08, -0.84, 0.06, -0.76);
    zetaShape.bezierCurveTo(0.14, -0.72, 0.20, -0.66, 0.18, -0.58);
    zetaShape.bezierCurveTo(0.16, -0.52, -0.04, -0.56, -0.22, -0.52);
    zetaShape.bezierCurveTo(-0.42, -0.46, -0.44, -0.20, -0.28, 0.10);
    zetaShape.bezierCurveTo(-0.14, 0.36, -0.02, 0.48, 0.08, 0.54);
    zetaShape.bezierCurveTo(-0.04, 0.56, -0.18, 0.54, -0.28, 0.50);
    zetaShape.bezierCurveTo(-0.34, 0.52, -0.30, 0.65, -0.22, 0.68);
    const zetaGeo = new THREE.ExtrudeGeometry(zetaShape, {
      depth: 0.12, bevelEnabled: true, bevelThickness: 0.036, bevelSize: 0.026, bevelSegments: 4, curveSegments: 28
    });
    zetaGeo.center();
    const zetaGroup = new THREE.Group();
    zetaGroup.position.set(0, 0.9, -0.05);
    const zetaMesh = new THREE.Mesh(zetaGeo, brassMat);
    zetaMesh.scale.setScalar(0.86);
    zetaGroup.add(zetaMesh);
    const sealOuter = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.018, 12, 96), brassMat);
    const sealMid = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.01, 10, 80), terraMat);
    sealMid.rotation.x = 0.72;
    const sealInner = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.008, 10, 64), pineMat);
    sealInner.rotation.y = 0.65;
    zetaGroup.add(sealOuter, sealMid, sealInner);
    gArchive.add(leftCover, rightCover, spine, leftPage, rightPage, ribbon, zetaGroup);
    gArchive.rotation.set(0.38, -0.28, 0.02);
    stagePivot.add(gArchive);
    groups.push(gArchive);

    // Drag-to-orbit across the whole screen surface (the canvas itself is pointer-transparent so the
    // card behind it stays clickable) + smooth cursor-tracking specular key light
    let dragging = false, lastX = 0, lastY = 0;
    let userYaw = 0, userPitch = 0, targetYaw = 0, targetPitch = 0;
    let hoverX = 0, hoverY = 0;
    let lockPulse = 0;
    const cursorLightGoal = new THREE.Vector3(1.8, 0.8, 3.2);
    const dragEl = dragSurface || canvas;
    const NO_DRAG = 'button, a, input, select, textarea, label, .ipad-card, .ipad-chapter-rail, .ipad-minimal-top, [data-no-drag]';

    function updatePointer(e) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      hoverX = Math.max(-1, Math.min(1, (nx - 0.5) * 2));
      hoverY = Math.max(-1, Math.min(1, (ny - 0.5) * 2));
      cursorLightGoal.set(hoverX * 3.8 + 0.8, -hoverY * 2.4 + 0.6, 3.2);
      pointerNdc.set(nx * 2 - 1, -(ny * 2 - 1));
      pointerInside = nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1;
    }
    function onDown(e) {
      if (e.button > 0 || e.target?.closest?.(NO_DRAG)) return;
      dragging = true;
      lastX = e.clientX; lastY = e.clientY;
      try { dragEl.setPointerCapture?.(e.pointerId); } catch {}
      dragEl.classList.add('is-dragging');
    }
    function onMove(e) {
      updatePointer(e);
      if (!dragging) return;
      targetYaw += (e.clientX - lastX) * 0.0085;
      targetPitch = Math.max(-0.55, Math.min(0.55, targetPitch + (e.clientY - lastY) * 0.0065));
      lastX = e.clientX; lastY = e.clientY;
    }
    function onUp(e) {
      if (!dragging) return;
      dragging = false;
      try { dragEl.releasePointerCapture?.(e.pointerId); } catch {}
      dragEl.classList.remove('is-dragging');
    }
    function onLeave() { if (!dragging) pointerInside = false; }
    dragEl.addEventListener('pointerdown', onDown);
    dragEl.addEventListener('pointermove', onMove);
    dragEl.addEventListener('pointerup', onUp);
    dragEl.addEventListener('pointercancel', onUp);
    dragEl.addEventListener('pointerleave', onLeave);

    function applyAtmosphere(night) {
      isNight = Boolean(night);
      scene.fog.color.setHex(isNight ? FOG_NIGHT : FOG_DAY);
      reedMat.uniforms.uNight.value = isNight ? 1 : 0;
      reedMat.uniforms.uBase.value.setHex(isNight ? 0x2f6e5a : 0x1e463a);
      reedMat.uniforms.uTip.value.setHex(isNight ? 0xe8c67a : 0xb8913f);
      pollenMat.uniforms.uColor.value.setHex(isNight ? 0xf0cf84 : 0x9c6f21);
      pollenMat.blending = isNight ? THREE.AdditiveBlending : THREE.NormalBlending;
      pollenMat.needsUpdate = true;
      ribbonMat.uniforms.uNight.value = isNight ? 1 : 0;
      moteMat.uniforms.uNight.value = isNight ? 1 : 0;
      plinthRingMat.uniforms.uNight.value = isNight ? 1 : 0;
      galleryFloorMat.uniforms.uNight.value = isNight ? 1 : 0;
      spotBeamMat.uniforms.uNight.value = isNight ? 1 : 0;
      targetAccent.setHex(isNight ? CHAPTER_ACCENTS[chapterIdx].night : CHAPTER_ACCENTS[chapterIdx].day);
      if (isNight) {
        hemi.color.setHex(0xd9e8df); hemi.groundColor.setHex(0x0b120f); hemi.intensity = 0.88;
        keyLight.color.setHex(0xf6dda0); keyLight.intensity = 2.05;
        rimLight.color.setHex(0x58bd96); rimLight.intensity = 1.5;
        warmAccent.intensity = 1.45; cursorLight.color.setHex(0xf4d898); cursorLight.intensity = 2.6;
        pineMat.color.setHex(0x31755f); pineMat.emissive.setHex(0x0e2a20); pineMat.emissiveIntensity = 0.34;
        ivoryMat.color.setHex(0xe9e2d2);
        crystalMat.color.setHex(0x6eb8a0); crystalMat.opacity = 0.84;
        lineSoftMat.color.setHex(0xf0e9d8); lineSoftMat.opacity = 0.34;
        terraMat.emissiveIntensity = 0.62;
        plinthStoneMat.color.setHex(0xece5d8); plinthStoneMat.roughness = 0.52; plinthStoneMat.clearcoat = 0.22;
        plinthStoneMat.emissive.setHex(0x262119); plinthStoneMat.emissiveIntensity = 0.18;
        plinthTierMat.color.setHex(0x1c2227); plinthTierMat.roughness = 0.58; plinthTierMat.metalness = 0.22;
        cPine.setHex(0x52b695); cInk.setHex(0xd8d3c4);
      } else {
        hemi.color.setHex(0xfffaf0); hemi.groundColor.setHex(0xd4cbb8); hemi.intensity = 1.24;
        keyLight.color.setHex(0xfff6e2); keyLight.intensity = 1.98;
        rimLight.color.setHex(0x74b59a); rimLight.intensity = 1.08;
        warmAccent.intensity = 1.15; cursorLight.color.setHex(0xfff2d2); cursorLight.intensity = 2.05;
        pineMat.color.setHex(0x1e463a); pineMat.emissive.setHex(0x000000); pineMat.emissiveIntensity = 0;
        ivoryMat.color.setHex(0xf7f2e7);
        crystalMat.color.setHex(0xcbe0d6); crystalMat.opacity = 0.88;
        lineSoftMat.color.setHex(0x28352e); lineSoftMat.opacity = 0.42;
        terraMat.emissiveIntensity = 0.28;
        plinthStoneMat.color.setHex(0xe2dbd0); plinthStoneMat.roughness = 0.56; plinthStoneMat.clearcoat = 0.18;
        plinthStoneMat.emissive.setHex(0x000000); plinthStoneMat.emissiveIntensity = 0;
        plinthTierMat.color.setHex(0xc9c0b1); plinthTierMat.roughness = 0.68; plinthTierMat.metalness = 0.05;
        cPine.setHex(0x1e463a); cInk.setHex(0x43524b);
      }
      const colAttr = starGeo.attributes.aColor;
      for (let i = 0; i < starCount; i++) {
        const c = i % 5 === 0 ? cBrass : (i % 2 === 0 ? cPine : cInk);
        colAttr.setXYZ(i, c.r, c.g, c.b);
      }
      colAttr.needsUpdate = true;
      truthLabels.forEach(({ obj }) => obj.paint(isNight));
    }
    applyAtmosphere(isNight);

    let isStackedLayout = false;
    let pivotBaseX = 1.4;
    let pivotBaseY = 0;
    let baseScale = 0.78;
    function resize() {
      if (disposed || !renderer) return;
      const rect = container.getBoundingClientRect();
      if (rect.width < 4 || rect.height < 4) return;
      renderer.setSize(rect.width, rect.height, false);
      camera.aspect = rect.width / rect.height;
      const box = typeof getSafeBox === 'function'
        ? (getSafeBox(rect) || { x0: 0.46, x1: 0.975, y0: 0.11, y1: 0.84, stacked: rect.width < 780 })
        : { x0: 0.46, x1: 0.975, y0: 0.11, y1: 0.84, stacked: rect.width < 780 };
      isStackedLayout = Boolean(box.stacked);
      const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
      const visH = 2 * tanHalf * cameraZ;
      const visW = visH * camera.aspect;
      pivotBaseX = ((box.x0 + box.x1) * 0.5 - 0.5) * visW;
      pivotBaseY = (0.5 - (box.y0 + box.y1) * 0.5) * visH;
      const availW = Math.max(0.5, (box.x1 - box.x0) * visW);
      const availH = Math.max(0.5, (box.y1 - box.y0) * visH);
      baseScale = Math.max(0.26, Math.min(0.95, Math.min(availW / 4.65, availH / 4.55)));
      stagePivot.position.set(pivotBaseX, pivotBaseY + 0.14 * baseScale, 0);
      plinthGroup.position.set(pivotBaseX, pivotBaseY - 1.54 * baseScale, 0);
      plinthGroup.scale.setScalar(baseScale);
      plinthGroup.rotation.x = isStackedLayout ? 0.34 : 0.1;
      spotBeam.position.set(pivotBaseX - 0.18 * baseScale, pivotBaseY + 0.92 * baseScale, -0.25);
      spotBeam.scale.setScalar(baseScale);
      camera.position.set(0, 0, cameraZ);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      diag.stacked = isStackedLayout;
      diag.baseScale = Number(baseScale.toFixed(3));
      diag.safeBox = box;
      pollenMat.uniforms.uScale.value = Math.max(0.6, Math.min(1.3, baseScale / 0.7));
      if (typeof onLayout === 'function') {
        camera.updateMatrixWorld();
        plinthGroup.updateMatrixWorld(true);
        const c = new THREE.Vector3(0, 0, 0).applyMatrix4(plinthGroup.matrixWorld).project(camera);
        const e = new THREE.Vector3(1.84, 0, 0).applyMatrix4(plinthGroup.matrixWorld).project(camera);
        const px = (c.x * 0.5 + 0.5) * rect.width;
        const py = (-c.y * 0.5 + 0.5) * rect.height;
        onLayout({ x: px, y: py, r: Math.abs((e.x * 0.5 + 0.5) * rect.width - px) });
      }
    }

    let lastTime = performance.now();
    function tick(now) {
      if (disposed || !active) { rafId = null; return; }
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000 || 0.016);
      lastTime = now;
      const t = now * 0.001;
      const reduce = reducedMotion();

      if (!reduce) {
        moteMat.uniforms.uTime.value = t;
        ribbonMat.uniforms.uTime.value = t;
        starMat.uniforms.uTime.value = t;
        plinthRingMat.uniforms.uTime.value = t;
        spotBeamMat.uniforms.uTime.value = t;
      }
      currentAccent.lerp(targetAccent, Math.min(1, dt * 4.5));
      plinthRingMat.uniforms.uAccent.value.copy(currentAccent);
      galleryFloorMat.uniforms.uAccent.value.copy(currentAccent);
      spotBeamMat.uniforms.uAccent.value.copy(currentAccent);
      spotBreath = Math.max(0, spotBreath - dt * 1.45);
      spotBeamMat.uniforms.uBreath.value = spotBreath;
      plinthRingMat.uniforms.uPulse.value = spotBreath;
      if (!reduce) {
        plinthYaw += (plinthYawTarget - plinthYaw) * Math.min(1, dt * 5.2);
        plinthTurnGroup.rotation.y = plinthYaw + hoverX * 0.045;
        spotBeam.rotation.z = -0.09 + hoverX * 0.045;
      }
      cursorLight.position.lerp(cursorLightGoal, Math.min(1, dt * 4.5));

      // Meadow growth, survey pulse, pointer parting and pollen
      if (!reduce) reedMat.uniforms.uTime.value = t;
      reedMat.uniforms.uGrow.value = reduce ? 1 : (growStart < 0 ? 0 : Math.min(1, (now - growStart) / 1700));
      reedMat.uniforms.uAccent.value.copy(currentAccent);
      pulseMat.color.copy(currentAccent);
      if (pulseStart >= 0) {
        const tp = (now - pulseStart) / 1150;
        if (tp >= 1) {
          pulseStart = -1;
          pulseRing.visible = false;
          reedMat.uniforms.uPulseA.value = 0;
        } else {
          const e = 1 - Math.pow(1 - tp, 3);
          const R = 0.18 + e * 1.72;
          reedMat.uniforms.uPulseR.value = R;
          reedMat.uniforms.uPulseA.value = 1 - tp;
          pulseRing.visible = true;
          pulseRing.scale.setScalar(Math.min(R, 1.42));
          pulseMat.opacity = (1 - tp) * 0.62 * Math.max(0, Math.min(1, (1.46 - R) / 0.16));
        }
      }
      let onPlinth = false;
      if (pointerInside && !reduce) {
        raycaster.setFromCamera(pointerNdc, camera);
        invTurn.copy(plinthTurnGroup.matrixWorld).invert();
        localRay.copy(raycaster.ray).applyMatrix4(invTurn);
        if (localRay.intersectPlane(plinthPlane, hitLocal) && Math.hypot(hitLocal.x, hitLocal.z) < 2.1) onPlinth = true;
      }
      pointerOn += ((onPlinth ? 1 : 0) - pointerOn) * Math.min(1, dt * 6);
      reedMat.uniforms.uPointerOn.value = pointerOn;
      if (onPlinth) {
        reedMat.uniforms.uPointer.value.lerp(hitLocal, Math.min(1, dt * 12));
        const dist = hitLocal.distanceTo(lastPollenAt);
        if (dist > 0.7) lastPollenAt.copy(hitLocal);
        else if (dist > 0.03) {
          const n = Math.min(6, Math.floor(dist / 0.03));
          for (let k = 1; k <= n; k++) {
            pollenStep.lerpVectors(lastPollenAt, hitLocal, k / n);
            emitPollen(pollenStep.x, pollenStep.y + 0.04, pollenStep.z, 0.08, 0.22, 1.5);
          }
          lastPollenAt.copy(hitLocal);
        }
      }
      if (!reduce && active) {
        if (Math.random() < dt * 1.4) {
          const a = Math.random() * Math.PI * 2;
          const r = 1.1 + Math.random() * 0.28;
          emitPollen(Math.cos(a) * r, 0.16, Math.sin(a) * r, 0.04, 0.12, 2.6);
        }
        if (burstQueued > 0) {
          for (let k = 0; k < 8 && burstQueued > 0; k++, burstQueued--) {
            const a = Math.random() * Math.PI * 2;
            const r = 1.05 + Math.random() * 0.25;
            emitPollen(Math.cos(a) * r, 0.12, Math.sin(a) * r, 0.05, 0.42, 1.9);
          }
        }
      }
      updatePollen(dt, t);

      groups.forEach((g, i) => {
        const isCurrent = i === chapterIdx;
        const st = groupState[i];
        const targetS = isCurrent ? baseScale : 0.001;
        const targetR = isCurrent ? 0 : (i < chapterIdx ? -0.68 : 0.68);
        st.scale += (targetS - st.scale) * Math.min(1, dt * 8.5);
        st.rotOffset += (targetR - st.rotOffset) * Math.min(1, dt * 7.5);
        st.lift *= Math.exp(-dt * 5.6);
        g.visible = st.scale > 0.018;
        if (g.visible) {
          g.scale.setScalar(st.scale);
          g.position.y = reduce ? 0 : -st.lift * 0.28;
        }
      });

      if (!dragging) {
        targetYaw += (0 - targetYaw) * Math.min(1, dt * 0.55);
        targetPitch += (0 - targetPitch) * Math.min(1, dt * 0.55);
      }
      userYaw += (targetYaw - userYaw) * Math.min(1, dt * 8);
      userPitch += (targetPitch - userPitch) * Math.min(1, dt * 8);
      const idleSway = reduce ? 0 : Math.sin(t * 0.48) * 0.13;
      const idleBob = reduce ? 0 : Math.sin(t * 0.85) * 0.065;
      stagePivot.rotation.y = userYaw + hoverX * 0.08 + idleSway + groupState[chapterIdx].rotOffset;
      stagePivot.rotation.x = userPitch + hoverY * 0.055;
      stagePivot.position.x = pivotBaseX;
      stagePivot.position.y = pivotBaseY + (0.14 + idleBob) * baseScale;

      if (gWave.visible && !reduce) {
        waveNodes.forEach(({ node, gyro, pulse, phase }) => {
          gyro.rotation.x += dt * 0.65;
          const p = (t * 0.55 + phase * 0.25) % 1;
          pulse.scale.setScalar(0.85 + p * 0.9);
          pulse.material.opacity = (1 - p) * 0.48;
          node.position.y = Math.sin(t * 1.4 + phase) * 0.035;
        });
        backRing2.rotation.z += dt * 0.08;
      }
      if (gTruth.visible) {
        const hlHalf = truthSubIdx === 0, hlWedge = truthSubIdx === 1, hlLean = truthSubIdx === 2;
        halfPlaneMat.emissiveIntensity += ((hlHalf ? 0.85 : 0.34) - halfPlaneMat.emissiveIntensity) * Math.min(1, dt * 7);
        wedgeMat.emissiveIntensity += ((hlWedge ? 0.72 : 0.22) - wedgeMat.emissiveIntensity) * Math.min(1, dt * 7);
        leanRingMat.opacity += ((hlLean ? 0.96 : 0.42) - leanRingMat.opacity) * Math.min(1, dt * 7);
        truthLabels.forEach(({ obj }) => {
          const boost = (obj.kind === 'half' && hlHalf) || (obj.kind === 'w78' && hlWedge) ? 1.1 : 1.0;
          const bw = (obj.kind === 'half' || obj.kind === 'w78') ? 0.6 : 0.4;
          const bh = (obj.kind === 'half' || obj.kind === 'w78') ? 0.245 : 0.165;
          obj.sprite.scale.set(bw * boost, bh * boost, 1);
        });
        if (!reduce) {
          leanRing.rotation.z += dt * (hlLean ? 0.55 : 0.14);
          leanRingFine.rotation.z -= dt * 0.11;
          truthPearls.forEach((p, idx) => { p.position.z = Math.sin(t * 1.25 + idx * 0.85) * 0.14; });
        }
      }
      if (gLabs.visible && !reduce) {
        vernier.position.x = Math.sin(t * 0.68) * 1.28;
        labCrystals.forEach(({ mesh, mat, xBase, phase }) => {
          const dist = Math.abs(vernier.position.x - xBase);
          const near = Math.max(0, 1 - dist / 0.65);
          mesh.rotation.y += dt * (0.75 + near * 1.8);
          mesh.rotation.x += dt * 0.4;
          const push = (xBase >= vernier.position.x ? 1 : -1) * near * 0.12;
          mesh.position.x = xBase + push;
          mesh.position.y = Math.sin(t * 1.05 + phase) * 0.2;
          mat.emissiveIntensity = 0.05 + near * 0.72;
        });
      }
      if (gPrime.visible) {
        if (!reduce) {
          starCloud.rotation.z += dt * 0.09;
          armillary1.rotation.y += dt * 0.18;
          armillary2.rotation.z -= dt * 0.14;
        }
        lockTarget.lerp(lockTargetGoal, Math.min(1, dt * 6));
        reticle.position.copy(lockTarget);
        lockRingOuter.rotation.z += dt * 1.2;
        lockRingInner.rotation.x += dt * 1.5;
        orientCone();
        if (lockPulse > 0) {
          lockPulse = Math.max(0, lockPulse - dt * 1.7);
          reticle.scale.setScalar(1 + Math.sin(lockPulse * Math.PI) * 0.48);
          coneMat.uniforms.uPulse.value = Math.sin(lockPulse * Math.PI);
        } else {
          reticle.scale.setScalar(1);
          coneMat.uniforms.uPulse.value = 0;
        }
      }
      if (gArchive.visible && !reduce) {
        zetaGroup.position.y = 0.9 + Math.sin(t * 1.15) * 0.055;
        sealOuter.rotation.y += dt * 0.4;
        sealOuter.rotation.x = Math.sin(t * 0.55) * 0.22;
        sealMid.rotation.z -= dt * 0.52;
        sealInner.rotation.y += dt * 0.65;
      }

      renderer.render(scene, camera);
      diag.frameCount++;
    }

    function setActive(nextActive) {
      active = Boolean(nextActive);
      diag.active = active;
      if (active) {
        resize();
        lastTime = performance.now();
        if (!rafId) rafId = requestAnimationFrame(tick);
        if (growStart < 0) { growStart = performance.now(); triggerPulse(false); }
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(container);
    window.addEventListener('resize', resize);

    return {
      setChapter(idx) {
        const prevIdx = chapterIdx;
        const nextIdx = Math.max(0, Math.min(STAGE_CHAPTERS.length - 1, idx));
        const dir = nextIdx >= prevIdx ? 1 : -1;
        chapterIdx = nextIdx;
        diag.chapter = chapterIdx;
        targetYaw = 0; targetPitch = 0;
        if (nextIdx !== prevIdx) {
          plinthYawTarget += dir * (Math.PI * 0.16);
          spotBreath = 1.0;
          groupState[chapterIdx].lift = 1.0;
          triggerPulse(true);
        }
        targetAccent.setHex(isNight ? CHAPTER_ACCENTS[chapterIdx].night : CHAPTER_ACCENTS[chapterIdx].day);
      },
      setSubFocus(idx) { truthSubIdx = idx; },
      pulse() { triggerPulse(true); },
      triggerPrimeLock(guardianPrime) {
        const seed = Math.abs(Number(guardianPrime) || 2027);
        const angle = (seed * 0.6180339887) * Math.PI * 2;
        const rad = 1.45 + (seed % 7) * 0.06;
        lockTargetGoal.set(Math.cos(angle) * rad, Math.sin(angle) * rad, Math.sin(seed * 0.31) * 0.34);
        lockPulse = 1;
      },
      setNight: applyAtmosphere,
      setActive,
      resize,
      getDiagnostics: () => ({ ...diag }),
      dispose() {
        disposed = true;
        if (rafId) cancelAnimationFrame(rafId);
        ro?.disconnect();
        window.removeEventListener('resize', resize);
        dragEl.removeEventListener('pointerdown', onDown);
        dragEl.removeEventListener('pointermove', onMove);
        dragEl.removeEventListener('pointerup', onUp);
        dragEl.removeEventListener('pointercancel', onUp);
        dragEl.removeEventListener('pointerleave', onLeave);
        renderer.dispose();
      }
    };
  }

  // ── Handheld iPad driver: frame-scaled field-note layout · floating top dock · interleaved depth ──
  // Layer order inside the screen (back → front): lit background + floor light pool, field-note card,
  // transparent 3D canvas, editorial typography, top dock. The sculpture therefore sits *between*
  // the card and the words, and one shared UI loop drives parallax, dock springs and the specular rims.
  const DOCK_GLYPHS = {
    wave: [['path', { d: 'M2.5 12c1.6-5.2 3.4-5.2 5 0s3.4 5.2 5 0 3.4-5.2 5 0 2.4 3.6 4 2.2' }]],
    truth: [['rect', { x: 3.5, y: 4.5, width: 17, height: 15, rx: 2.5 }], ['path', { d: 'M12 4.5v15' }], ['path', { d: 'M17.2 4.5v15', 'stroke-dasharray': '1.4 2.2' }]],
    labs: [['path', { d: 'M9.5 3.5h5M10.5 3.5v5.6L5.4 17.6a2 2 0 0 0 1.7 3h9.8a2 2 0 0 0 1.7-3l-5.1-8.5V3.5' }], ['path', { d: 'M7.4 14.6h9.2' }]],
    prime: [['circle', { cx: 12, cy: 12, r: 7.5 }], ['circle', { cx: 12, cy: 12, r: 1.9 }], ['circle', { cx: 17.3, cy: 6.7, r: 1.6, fill: 'currentColor', stroke: 'none' }]],
    archive: [['path', { d: 'M3 6c3-1.3 6-1.1 9 1 3-2.1 6-2.3 9-1v12.5c-3-1.3-6-1.1-9 1-3-2.1-6-2.3-9-1z' }], ['path', { d: 'M12 7v12.5' }]],
    arrow: [['path', { d: 'M7 17 17 7M9.5 7H17v7.5' }]]
  };
  const dockGlyph = (key, cls = 'ipad-glyph') => s('svg', {
    class: cls, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5,
    'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true'
  }, ...(DOCK_GLYPHS[key] || []).map(([tag, attrs]) => s(tag, attrs)));

  const CHAPTER_CARDS = [
    { label: '第一、二幕', title: '素数为什么难捉摸', text: '每遇到一个素数，台阶就上一级。', go: null, goLabel: '' },
    { label: '第三幕', title: '台阶是怎么叠出来的', text: '每盏灯送出一道波。把波一道道加上去，坡就折成了台阶。', go: 'wave', goLabel: '打开素数声波' },
    { label: '第四幕', title: '黎曼猜了什么', text: '他猜：所有这样的灯，都在同一条直线上。', go: 'gauge', goLabel: '打开 60 位验算台' },
    { label: '第五幕', title: '如果有一盏灯不在线上', text: '', go: 'map78', goLabel: '打开 7/8 排雷图' },
    { label: '第六、七幕', title: '后来的人怎样接过这盏灯', text: '从 1859 到 2026，人们怎样算、怎样证、怎样查。', go: null, goLabel: '' }
  ];

  function createStoryPresentation({ root, data, services }) {
    const svc = services || {};
    const run = (data?.studies || []).find(st => st.id === 'openai-7-8')?.runs?.at?.(-1) || null;
    const latest = run ? summarizeRun(run) : null;
    const zeroCount = latest?.n || 40;
    const lowDigits = latest?.low || 30;
    const highDigits = latest?.high || 60;
    const catalogCount = typeof svc.libraryTotal === 'function' ? svc.libraryTotal() : (((data?.catalog?.deliverables?.length || 0) + (data?.catalog?.references?.length || 0)) || 39);
    const state = {
      act: 1,
      chapter: 0,
      roomZone: 'board',
      truthTab: 0,
      mood: svc.getAtmosphere?.() || 'day',
      primeResult: null,
      evidence: null,
      stacked: false,
      u: 1
    };
    const diagnostics = {
      driver: 'ipad-sculpture',
      layout: 'field-note-dock',
      chapters: STAGE_CHAPTERS.length,
      apps: 10,
      acts: STAGE_CHAPTERS.length,
      latestRunId: latest?.id || null,
      sculpture: null
    };
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const coarsePointer = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

    const resolvePrime = raw => {
      if (typeof svc.analyzeUserNumber === 'function') {
        try {
          const r = svc.analyzeUserNumber(raw);
          if (r && r.nearestPrime) return r;
        } catch {}
      }
      return fallbackAnalyzeNumber(raw);
    };
    state.primeResult = resolvePrime(2026);

    function launchDestination(id, ev) {
      if (ev?.currentTarget?.getBoundingClientRect && typeof svc.setLaunchOrigin === 'function') {
        const r = ev.currentTarget.getBoundingClientRect();
        svc.setLaunchOrigin(r.left + r.width / 2, r.top + r.height / 2);
      }
      switch (id) {
        case 'wave': return svc.openStoryBoard?.('story:strip');
        case 'film': {
          const mediaItem = [...(data?.catalog?.deliverables || []), ...(data?.catalog?.references || [])]
            .find(it => it.kind === 'native-film' || it.kind === 'html-video');
          if (mediaItem) return svc.openItem?.(mediaItem.id);
          return svc.openLibrary?.();
        }
        case 'map78': return svc.openStoryBoard?.('story:seven-eighths');
        case 'quiz': return svc.openStoryBoard?.('story:limits');
        case 'repel': return svc.openStoryBoard?.('story:legacy');
        case 'gauge': return svc.openItem?.('deliverable:experiment:openai-7-8');
        case 'ruler': return svc.openItem?.('deliverable:experiment:legacy-rh');
        case 'gallery': return svc.openItem?.('deliverable:gallery:legacy-rh');
        case 'lean': return svc.openItem?.('deliverable:proof:legacy-rh');
        case 'spark': return svc.openShelfHub?.();
        case 'guides': return svc.openShelfHub?.();
        case 'sources': return svc.openItem?.('kb:sources');
        case 'board:1859': case 'board:1896': case 'board:1932': case 'board:machine': case 'board:2026': case 'board:you':
          return svc.openStoryBoard?.(id);
        default: return svc.openLibrary?.();
      }
    }

    root.innerHTML = '';
    root.className = 'ipad-root';
    root.classList.toggle('is-night', state.mood === 'night');

    // Blurred live 3D classroom backdrop (click outside bezel to put iPad back down)
    const onOutsideClick = e => {
      if (e.target === backdrop || e.target === root) svc.enterClassroom?.();
    };
    const backdrop = h('div', { class: 'ipad-stage-backdrop', title: '点击收起 iPad' });
    root.addEventListener('click', onOutsideClick);

    const device = h('div', { class: 'ipad-device' },
      h('span', { class: 'ipad-hw-btn is-power', 'aria-hidden': 'true' }),
      h('span', { class: 'ipad-hw-btn is-vol-up', 'aria-hidden': 'true' }),
      h('span', { class: 'ipad-hw-btn is-vol-dn', 'aria-hidden': 'true' }),
      h('span', { class: 'ipad-hw-cam', 'aria-hidden': 'true' })
    );
    const screenEl = h('div', { class: 'ipad-screen' });
    const homeBar = h('span', { class: 'ipad-home-bar', 'aria-hidden': 'true' });
    const glareLayer = h('span', { class: 'ipad-hw-glare', 'aria-hidden': 'true' });

    // ── Layer 0: near-flat lit air, one floor light pool under the plinth, quiet guides & watermark ──
    const pool = h('div', { class: 'ipad-pool', 'aria-hidden': 'true' });
    const wmNum = h('span', { class: 'ipad-wm-num', text: '01' });
    const wmGlyph = h('span', { class: 'ipad-wm-glyph', text: 'ζ(s)' });
    const watermark = h('div', { class: 'ipad-watermark', 'aria-hidden': 'true' }, wmNum, wmGlyph);
    const guides = h('div', { class: 'ipad-guides', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
    const bgLayer = h('div', { class: 'ipad-bg', 'aria-hidden': 'true' }, pool, guides, watermark);

    // ── Layer 1: field-note card (behind the sculpture) ──
    const cardSpineLbl = h('span', { class: 'ipad-card-spine-lbl', text: '图版 · 01' });
    const cardBody = h('div', { class: 'ipad-card-body' });
    const cardKnob = h('button', {
      type: 'button', class: 'ipad-card-knob', 'aria-label': '打开',
      onclick: ev => {
        const go = CHAPTER_CARDS[state.chapter]?.go;
        if (go) { spark(ev); launchDestination(go, ev); }
      }
    }, dockGlyph('arrow'));
    const card = h('section', { class: 'ipad-card', 'data-spec': '' },
      h('div', { class: 'ipad-card-spine', 'aria-hidden': 'true' }, cardSpineLbl),
      cardBody,
      cardKnob
    );
    const backFrame = h('div', { class: 'ipad-frame is-back' }, card);

    // ── Layer 2: full-screen transparent Three.js canvas ──
    const sculptureMount = h('div', { class: 'ipad-sculpture-mount' });
    const sculptureStage = h('div', { class: 'ipad-sculpture-stage' }, sculptureMount);

    // ── Layer 3: editorial typography, stats, page cue ──
    const editorialPanel = h('div', { class: 'ipad-editorial' });
    const statsEl = h('div', { class: 'ipad-stats' });
    const stepCounter = h('span', { class: 'ipad-step-counter', text: '01 / 05' });
    const vTicks = STAGE_CHAPTERS.map((_, i) => h('i', { class: `ipad-vcue-tick${i === 0 ? ' is-on' : ''}` }));
    const vcue = h('div', { class: 'ipad-vcue' },
      stepCounter,
      h('span', { class: 'ipad-vcue-track', 'aria-hidden': 'true' }, vTicks),
      h('span', { class: 'ipad-vcue-hint', text: '滚轮翻页 · 拖拽旋转' })
    );
    const statsWrap = h('div', { class: 'ipad-foot' },
      statsEl,
      h('p', { class: 'ipad-micro-note', text: '有限计算不证明定理 · 离线可用' })
    );
    const heroStage = h('main', { class: 'ipad-frame is-front ipad-hero-stage', id: 'act-1' }, editorialPanel, statsWrap, vcue);

    // ── Layer 4: header with wordmark, floating top dock and actions ──
    const moodIcon = h('span', { class: 'ipad-mood-ico', text: state.mood === 'night' ? '☾' : '☀' });
    const moodBtn = h('button', {
      type: 'button',
      id: 'storyMoodBtn',
      class: 'ipad-icon-pill',
      title: '切换昼夜（世界与教室同步）',
      'aria-label': '切换浅色或深色氛围',
      'aria-pressed': String(state.mood === 'night'),
      onclick: () => {
        if (typeof svc.toggleAtmosphere === 'function') {
          const next = svc.toggleAtmosphere();
          if (next) setAtmosphere(next);
        } else {
          setAtmosphere(state.mood === 'night' ? 'day' : 'night');
        }
      }
    }, moodIcon);
    const putdownSvg = s('svg', { viewBox: '0 0 20 20', width: 17, height: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      s('rect', { x: 3.2, y: 2.8, width: 13.6, height: 9.4, rx: 2.1 }),
      s('path', { d: 'M10 12.2v4.6M7.4 14.5 10 17.1l2.6-2.6' })
    );
    const enterRoomBtn = h('button', {
      type: 'button',
      id: 'storyEnterRoom',
      class: 'ipad-icon-pill is-putdown',
      title: '收起 iPad',
      'aria-label': '放下 iPad',
      onclick: () => svc.enterClassroom?.()
    }, putdownSvg);

    const dockMark = h('button', {
      type: 'button', class: 'ipad-dock-mark', title: '回到开头', 'aria-label': '回到第一章',
      onclick: ev => dockGo(0, ev)
    }, h('span', { text: 'ζ', 'aria-hidden': 'true' }));
    const railButtons = STAGE_CHAPTERS.map((ch, i) => h('button', {
      type: 'button',
      class: `ipad-rail-item${i === 0 ? ' is-active' : ''}`,
      'data-chapter': String(i),
      'aria-pressed': String(i === 0),
      'aria-label': `${ch.num} ${ch.nav}`,
      title: ch.nav,
      onclick: ev => dockGo(i, ev)
    },
      dockGlyph(ch.id),
      h('span', { class: 'ipad-rail-num', text: ch.num, 'aria-hidden': 'true' }),
      h('span', { class: 'ipad-rail-lbl', text: ch.short, 'aria-hidden': 'true' })
    ));
    const libraryBtn = h('button', {
      type: 'button',
      id: 'ipadLibraryBtn',
      class: 'ipad-rail-lib',
      title: '全部资料',
      'aria-label': `全部资料 ${catalogCount}`,
      onclick: ev => { spark(ev); svc.openLibrary?.(); }
    },
      h('span', { class: 'ipad-lib-lbl', text: '资料', 'aria-hidden': 'true' }),
      h('span', { class: 'ipad-lib-count', text: String(catalogCount), 'aria-hidden': 'true' }),
      dockGlyph('arrow', 'ipad-lib-arrow')
    );
    const dockItems = [dockMark, ...railButtons, libraryBtn];
    dockItems.forEach((el, i) => el.style.setProperty('--i', String(i)));
    const chapterRail = h('nav', { class: 'ipad-chapter-rail', 'data-spec': '', 'aria-label': '章节导航' },
      dockMark,
      h('span', { class: 'ipad-rail-sep', 'aria-hidden': 'true' }),
      railButtons,
      h('span', { class: 'ipad-rail-sep', 'aria-hidden': 'true' }),
      libraryBtn
    );
    const dockWrap = h('div', { class: 'ipad-dock-wrap' }, chapterRail);
    const header = h('header', { class: 'ipad-minimal-top' },
      h('div', { class: 'ipad-brand-lockup' },
        h('span', { class: 'ipad-brand-name', 'aria-label': '黎曼猜想.science' },
          h('b', { text: '黎曼猜想', 'aria-hidden': 'true' }),
          h('span', { text: '.science', 'aria-hidden': 'true' })
        )
      ),
      dockWrap,
      h('div', { class: 'ipad-top-actions' }, moodBtn, enterRoomBtn)
    );

    const notice = h('div', { class: 'ipad-notice', role: 'status', hidden: true });
    const sparkLayer = h('div', { class: 'ipad-sparks', 'aria-hidden': 'true' });

    screenEl.append(bgLayer, backFrame, sculptureStage, heroStage, header, notice, sparkLayer, glareLayer);
    device.append(screenEl, homeBar);
    root.append(backdrop, device);

    // ── Frame scaling: --u = one design-frame unit (1316 × 828) in CSS px; stacked column when narrow ──
    const FRAME_W = 1316, FRAME_H = 828;
    function syncLayoutClasses(rect) {
      const r = rect || screenEl.getBoundingClientRect();
      const scrW = r.width, scrH = r.height;
      if (scrW < 4 || scrH < 4) return null;
      const aspect = scrW / scrH;
      const stacked = scrW < 900 || aspect < 1.08;
      const u = stacked ? clamp(scrW / 720, 0.6, 0.92) : Math.min(scrW / FRAME_W, scrH / FRAME_H);
      const phoneRail = scrW < 560;
      root.classList.toggle('is-stacked', stacked);
      root.classList.toggle('is-compact-w', !stacked && u < 0.84);
      root.classList.toggle('is-short-h', !stacked && scrH < 690);
      root.classList.toggle('is-phone-rail', phoneRail);
      screenEl.style.setProperty('--u', `${u.toFixed(4)}px`);
      const wantParent = stacked ? heroStage : backFrame;
      if (card.parentNode !== wantParent) {
        if (stacked) heroStage.insertBefore(card, statsWrap);
        else backFrame.append(card);
      }
      if (stacked) {
        screenEl.style.setProperty('--stk-top', `${Math.round(header.offsetHeight)}px`);
        screenEl.style.setProperty('--stk-stage', `${Math.round(clamp(scrH * 0.32, phoneRail ? 180 : 210, 360))}px`);
      }
      const changed = state.stacked !== stacked || Math.abs(state.u - u) > 0.002;
      state.stacked = stacked;
      state.u = u;
      if (changed) requestAnimationFrame(measureDock);
      return { stacked, scrW, scrH, aspect, u };
    }

    function getSafeBox(rect) {
      const layout = syncLayoutClasses(rect);
      if (!layout) return { x0: 0.34, x1: 0.76, y0: 0.12, y1: 0.95, stacked: false };
      const R = rect;
      const hdrR = header.getBoundingClientRect();
      if (!layout.stacked) {
        const edR = editorialPanel.getBoundingClientRect();
        const cdR = card.getBoundingClientRect();
        const x0 = clamp((edR.right - R.left) / R.width + 0.004, 0.26, 0.5);
        const x1 = clamp((cdR.left - R.left) / R.width - 0.012, x0 + 0.22, 0.82);
        const y0 = clamp((hdrR.bottom - R.top) / R.height + 0.015, 0.07, 0.2);
        return { x0, x1, y0, y1: 0.94, stacked: false };
      }
      const frR = heroStage.getBoundingClientRect();
      const y0 = clamp((hdrR.bottom - R.top) / R.height + 0.005, 0.05, 0.32);
      const y1 = clamp((frR.top - R.top) / R.height - 0.005, y0 + 0.12, 0.72);
      return { x0: 0.06, x1: 0.94, y0, y1, stacked: true };
    }

    const stage = createIpadSculptureStage(sculptureMount, {
      getNight: () => state.mood === 'night',
      getSafeBox,
      dragSurface: screenEl,
      onLayout: ({ x, y, r }) => {
        screenEl.style.setProperty('--pool-x', `${Math.round(x)}px`);
        screenEl.style.setProperty('--pool-y', `${Math.round(y)}px`);
        screenEl.style.setProperty('--pool-r', `${Math.round(clamp(r, 60, 900))}px`);
      }
    });
    diagnostics.sculpture = stage.getDiagnostics();

    // ── Brass spark burst (DOM) for dock / knob presses ──
    function spark(ev) {
      if (reducedMotion()) return;
      const sr = screenEl.getBoundingClientRect();
      if (sr.width < 4) return;
      const tr = ev?.currentTarget?.getBoundingClientRect?.();
      const hasPointer = ev && ev.clientX > 0 && ev.clientY > 0;
      const x = (hasPointer ? ev.clientX : (tr ? tr.left + tr.width / 2 : sr.left + sr.width / 2)) - sr.left;
      const y = (hasPointer ? ev.clientY : (tr ? tr.top + tr.height / 2 : sr.top + 40)) - sr.top;
      const batch = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + Math.random() * 0.45;
        const d = 16 + Math.random() * 28;
        const sp = h('i', { class: 'ipad-spark' });
        sp.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d).toFixed(1)}px;--s:${(0.55 + Math.random() * 0.8).toFixed(2)}`;
        batch.push(sp);
      }
      sparkLayer.append(...batch);
      setTimeout(() => batch.forEach(n => n.remove()), 800);
    }
    function dockGo(i, ev) {
      spark(ev);
      if (i === state.chapter) { stage.pulse?.(); return; }
      setChapter(i);
    }

    // ── Per-chapter content ──
    const restartAnim = (el, cls = 'is-enter') => {
      el.classList.remove(cls);
      void el.offsetWidth;
      el.classList.add(cls);
    };
    const btn = (cls, text, onclick, extra = {}) => h('button', { type: 'button', class: cls, onclick, ...extra }, text);

    function chapterStats(idx) {
      switch (idx) {
        case 0: return [[String(state.primeResult?.n ?? '—'), '你输入的数字'], [String(state.primeResult?.nearestPrime ?? '—'), '离它最近的素数']];
        case 1: return [['½', '零点都该站的那条红线'], [String(zeroCount), '个零点，用两种精度各算一遍']];
        case 2: return [['3', '个点开就能玩的实验'], ['100', '个零点排成的音阶尺']];
        case 3: return [['7/8', '外部论文声明的边界'], ['25%', '右半边被推进的部分']];
        default: return [['6', '块从 1859 到 2026 的黑板'], ['3', '个区：黑板、实验台、书架']];
      }
    }
    function renderStats(idx) {
      statsEl.replaceChildren(...chapterStats(idx).map(([value, label], si) => h('div', { class: 'ipad-stat', style: `--si:${si}` },
        h('strong', { class: 'ipad-stat-val', text: value, 'data-long': value.length > 5 ? '' : null }),
        h('span', { class: 'ipad-stat-lbl', text: label })
      )));
    }

    const launchList = rows => h('div', { class: 'ipad-launch-list' },
      rows.map(([roman, id, title, sub]) => h('button', {
        type: 'button', class: 'ipad-launch-item', 'data-app-id': id,
        onclick: ev => { spark(ev); launchDestination(id, ev); }
      },
        h('span', { class: 'ipad-launch-roman', text: roman, 'aria-hidden': 'true' }),
        h('span', { class: 'ipad-launch-copy' },
          h('strong', { text: title }),
          h('small', { text: sub })
        ),
        h('span', { class: 'ipad-launch-arrow', 'aria-hidden': 'true' }, dockGlyph('arrow'))
      ))
    );

    let primeUpdater = null;
    function renderCard(idx) {
      const ch = STAGE_CHAPTERS[idx];
      const meta = CHAPTER_CARDS[idx];
      primeUpdater = null;
      cardSpineLbl.textContent = `图版 · ${ch.num}`;
      cardKnob.hidden = !meta.go;
      if (meta.go) cardKnob.setAttribute('aria-label', meta.goLabel);
      const head = [
        h('span', { class: 'ipad-card-label', text: meta.label }),
        h('h2', { class: 'ipad-card-title', text: meta.title })
      ];
      if (meta.text) head.push(h('p', { class: 'ipad-card-text', text: meta.text }));
      cardBody.replaceChildren(...head);

      if (ch.id === 'wave') {
        cardBody.append(
          h('div', { class: 'ipad-card-figure', 'aria-hidden': 'true' }, waveFigure()),
          h('p', { class: 'ipad-card-meta' },
            h('i', { class: 'ipad-dot' }),
            `前 ${zeroCount} 个零点 · ${lowDigits} 位与 ${highDigits} 位精度对照`
          )
        );
      } else if (ch.id === 'truth') {
        const detailEl = h('p', { class: 'ipad-truth-detail' });
        const chipEl = h('span', { class: 'ipad-prov-chip' });
        const tabsWrap = h('div', { class: 'ipad-truth-tabs', role: 'tablist', 'aria-label': '热点三件事切换' });
        const updateTruthTab = ti => {
          state.truthTab = ti;
          stage.setSubFocus(ti);
          const item = TRUTH_TABS[ti];
          detailEl.textContent = item.detail;
          chipEl.textContent = item.chip;
          chipEl.className = `ipad-prov-chip is-${item.chipKind}`;
          tabsWrap.querySelectorAll('.ipad-truth-tab').forEach((b, bi) => {
            b.classList.toggle('is-active', bi === ti);
            b.setAttribute('aria-selected', String(bi === ti));
          });
          restartAnim(detailEl, 'is-swap');
        };
        TRUTH_TABS.forEach((tab, ti) => {
          tabsWrap.append(h('button', {
            type: 'button', role: 'tab', class: 'ipad-truth-tab',
            text: tab.label, onclick: () => updateTruthTab(ti)
          }));
        });
        updateTruthTab(state.truthTab);
        cardBody.append(tabsWrap, h('div', { class: 'ipad-truth-box' }, chipEl, detailEl));
      } else if (ch.id === 'labs') {
        cardBody.append(launchList([
          ['I', 'gauge', '60位验算台', `前 ${zeroCount} 个零点，两种精度对比`],
          ['II', 'ruler', '百点音阶尺', '前 100 个零点和素数表'],
          ['III', 'repel', '零点排斥', '像原子核一样彼此躲开']
        ]));
      } else if (ch.id === 'prime') {
        const bigEl = h('span', { class: 'ipad-prime-big' });
        const distEl = h('span', { class: 'ipad-prime-dist' });
        const facEl = h('div', { class: 'ipad-prime-factors' });
        const inputEl = h('input', {
          type: 'text', inputmode: 'numeric', class: 'ipad-prime-input',
          value: String(state.primeResult.n), placeholder: '输入生日或数字', 'aria-label': '输入任意数字锁定守护素数'
        });
        const applyPrime = (raw, silent = false) => {
          const r = resolvePrime(raw);
          state.primeResult = r;
          inputEl.value = String(r.n);
          bigEl.textContent = String(r.nearestPrime);
          distEl.textContent = r.isPrime ? '本身就是素数' : `只差 ${r.delta} 步`;
          facEl.textContent = r.isPrime ? `${r.n} 无法再拆分` : `${r.n} = ${r.factorExpr}`;
          stage.triggerPrimeLock(r.nearestPrime);
          if (state.chapter === 0) renderStats(0);
          restartAnim(bigEl, 'is-swap');
          if (!silent) svc.onPrimeChange?.(r);
        };
        primeUpdater = raw => applyPrime(raw, true);
        inputEl.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); applyPrime(inputEl.value); }
        });
        const lockBtn = h('button', {
          type: 'button', id: 'ipadPrimeLockBtn', class: 'ipad-btn is-primary is-compact',
          text: '锁定', onclick: ev => { spark(ev); applyPrime(inputEl.value); }
        });
        cardBody.append(
          h('div', { class: 'ipad-prime-readout' }, bigEl, distEl),
          facEl,
          h('div', { class: 'ipad-prime-form' }, inputEl, lockBtn),
          h('div', { class: 'ipad-prime-presets' },
            ['2026', '520', '19990101'].map(p => h('button', {
              type: 'button', class: 'ipad-preset-chip', text: p, onclick: () => applyPrime(p)
            }))
          )
        );
        applyPrime(state.primeResult.n, true);
      } else {
        const zoneLabels = (window.PlaceState?.ZONES || [{ id: 'board', label: '黑板' }, { id: 'bench', label: '实验台' }, { id: 'shelf', label: '书架' }]);
        const zoneRow = h('div', { class: 'ipad-room-zones', role: 'tablist', 'aria-label': '教室三区' });
        zoneLabels.forEach(z => {
          const b = h('button', {
            type: 'button', role: 'tab', class: 'ipad-room-zone', text: z.label,
            'aria-selected': String((state.roomZone || 'board') === z.id),
            onclick: () => { state.roomZone = z.id; renderCard(state.chapter); }
          });
          zoneRow.append(b);
        });
        const z = state.roomZone || 'board';
        cardBody.append(zoneRow);
        if (z === 'board') {
          cardBody.append(launchList([
            ['I', 'board:1859', '1859 · 很有可能', '论文原话与未完成的证明'],
            ['II', 'board:1896', '1896 · 坡度被证明了', '素数定理不是黎曼猜想'],
            ['III', 'board:1932', '1932 · 旧稿里的算法', 'Riemann–Siegel 公式'],
            ['IV', 'board:machine', '机器点亮更多的灯', '算得再多也不等于证明'],
            ['V', 'board:2026', '2026 · 两项独立的成果', 'OpenAI 的 7/8 与 Alpöge / Lean'],
            ['VI', 'board:you', '你也可以接过这盏灯', '一个小问题与续做指南']
          ]));
        } else if (z === 'bench') {
          cardBody.append(launchList([
            ['I', 'ruler', '前 100 盏灯的尺子', '前 100 个零点与素数计数'],
            ['II', 'gauge', '30 位与 60 位精度实验', '误差缩小，但不证明'],
            ['III', 'repel', '灯的间距', '相邻零点互相排斥'],
            ['IV', 'gallery', '海面地形模型', '每个深谷就是一个零点']
          ]));
        } else {
          cardBody.append(launchList([
            ['I', 'lean', '证明阅读', '5 条 Lean 声明速览'],
            ['II', 'guides', '两套讲义', '经典推导与 7/8 前沿专题'],
            ['III', 'film', '短片', '65 秒科普与 89.5 秒讲解'],
            ['IV', 'sources', '来源与续做指南', '查证来源，接着做']
          ]));
        }
      }
      restartAnim(card);
    }

    // Small original line figure for chapter 01: three waves summing into a prime staircase
    function waveFigure() {
      const W = 280, H = 74;
      const stair = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29];
      let d = `M0 ${H - 6}`;
      stair.forEach((p, i) => {
        const x = (p / 31) * W;
        const y = H - 6 - (i + 1) * ((H - 16) / stair.length);
        d += ` H${x.toFixed(1)} V${y.toFixed(1)}`;
      });
      d += ` H${W}`;
      const wave = (amp, freq, phase) => {
        let pts = '';
        for (let x = 0; x <= W; x += 7) {
          const base = H - 6 - (x / W) * (H - 16);
          pts += `${x === 0 ? 'M' : 'L'}${x} ${(base + Math.sin(x * freq + phase) * amp).toFixed(1)} `;
        }
        return pts;
      };
      return s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'ipad-wave-fig', preserveAspectRatio: 'none' },
        s('path', { d: wave(9, 0.07, 0.4), class: 'is-w1' }),
        s('path', { d: wave(5, 0.13, 1.9), class: 'is-w2' }),
        s('path', { d, class: 'is-stair' })
      );
    }

    function renderEditorial(idx) {
      const ch = STAGE_CHAPTERS[idx];
      const headline = h('h1', { class: 'ipad-headline', 'aria-label': ch.headline });
      let ci = 0;
      ch.headline.split(/(?<=，)/).forEach(phrase => {
        const word = h('span', { class: 'ipad-hw', 'aria-hidden': 'true' });
        [...phrase].forEach(c => {
          const sp = h('span', { class: 'ipad-ch', text: c });
          sp.style.setProperty('--ci', String(ci++));
          word.append(sp);
        });
        headline.append(word);
      });
      editorialPanel.replaceChildren(
        h('div', { class: 'ipad-eyebrow' },
          h('span', { class: 'ipad-eyebrow-coord', text: ch.num }),
          h('span', { class: 'ipad-eyebrow-rule', 'aria-hidden': 'true' }),
          h('span', { class: 'ipad-eyebrow-zh', text: ch.eyebrow })
        ),
        headline,
        h('p', { class: 'ipad-lead', text: ch.lead })
      );
      const row = h('div', { class: 'ipad-cta-row' });
      if (ch.id === 'wave') {
        row.append(
          btn('ipad-btn is-primary', '听素数合奏 →', ev => launchDestination('wave', ev), { 'data-app-id': 'wave', 'data-spec': '' }),
          h('button', {
            type: 'button', class: 'ipad-play', 'data-app-id': 'film', title: '观看 65 秒中文速览短片',
            onclick: ev => launchDestination('film', ev)
          },
            h('span', { class: 'ipad-play-disc', 'aria-hidden': 'true' }, h('i')),
            h('span', { class: 'ipad-play-lbl', text: '65秒短片' })
          )
        );
      } else if (ch.id === 'truth') {
        row.append(
          btn('ipad-btn is-primary', '7/8 排雷图 →', ev => launchDestination('map78', ev), { 'data-app-id': 'map78', 'data-spec': '' }),
          btn('ipad-btn is-ghost', '真假翻牌', ev => launchDestination('quiz', ev), { 'data-app-id': 'quiz' })
        );
      } else if (ch.id === 'labs') {
        row.append(btn('ipad-btn is-primary', '从验算台开始 →', ev => launchDestination('gauge', ev), { 'data-spec': '' }));
      } else if (ch.id === 'prime') {
        row.append(btn('ipad-btn is-ghost', '✦ 去台阶上看它', () => svc.enterPlanetarium?.()));
      } else {
        row.append(btn('ipad-btn is-ghost', `全部资料 ${catalogCount} ↗`, () => svc.openLibrary?.()));
      }
      editorialPanel.append(row);
      restartAnim(editorialPanel);
    }

    function renderChapter(idx) {
      const ch = STAGE_CHAPTERS[idx];
      stepCounter.textContent = `${ch.num} / 0${STAGE_CHAPTERS.length}`;
      wmNum.textContent = ch.num;
      wmGlyph.textContent = ch.glyph;
      restartAnim(watermark, 'is-swap');
      vTicks.forEach((t, ti) => t.classList.toggle('is-on', ti === idx));
      renderEditorial(idx);
      renderCard(idx);
      renderStats(idx);
      restartAnim(statsEl);
      refreshSpecTargets();
    }

    function setChapter(idx) {
      const clamped = Math.max(0, Math.min(STAGE_CHAPTERS.length - 1, Number(idx) || 0));
      state.chapter = clamped;
      state.act = clamped + 1;
      heroStage.id = `act-${state.act}`;
      railButtons.forEach((b, bi) => {
        b.classList.toggle('is-active', bi === clamped);
        b.setAttribute('aria-pressed', String(bi === clamped));
      });
      if (heroStage.scrollTop) heroStage.scrollTop = 0;
      stage.setChapter(clamped);
      renderChapter(clamped);
      requestAnimationFrame(() => stage.resize());
      svc.onActChange?.(state.act);
      return true;
    }

    // ── One shared UI loop: pointer parallax, dock springs, specular rims, bezel tilt ──
    const ptr = { cx: -9999, cy: -9999, nx: 0, ny: 0, sx: 0, sy: 0, inside: false };
    const dockState = dockItems.map(() => ({ m: 0, v: 0, rest: 0 }));
    let focusIdx = -1;
    let specEls = [];
    const specState = new Map();
    function refreshSpecTargets() {
      specEls = [...screenEl.querySelectorAll('[data-spec]')];
    }
    function measureDock() {
      if (dockState.some(d => d.m > 0.01)) return;
      const r = chapterRail.getBoundingClientRect();
      const center = r.left + r.width / 2;
      dockItems.forEach((el, i) => {
        const ir = el.getBoundingClientRect();
        dockState[i].rest = ir.left + ir.width / 2 - center;
      });
    }
    let uiRaf = null;
    let lastUi = 0;
    function kickUi() {
      if (uiRaf || root.hidden) return;
      lastUi = performance.now();
      uiRaf = requestAnimationFrame(uiTick);
    }
    function uiTick(now) {
      uiRaf = null;
      const dt = Math.min(0.05, (now - lastUi) / 1000 || 0.016);
      lastUi = now;
      const reduce = reducedMotion();
      let busy = false;

      // Layered parallax (each layer multiplies --px/--py by its own depth in CSS)
      const overlay = Boolean(svc.isOverlayOpen?.());
      const tx = ptr.inside && !reduce && !state.stacked && !overlay ? ptr.nx : 0;
      const ty = ptr.inside && !reduce && !state.stacked && !overlay ? ptr.ny : 0;
      ptr.sx += (tx - ptr.sx) * Math.min(1, dt * 4.5);
      ptr.sy += (ty - ptr.sy) * Math.min(1, dt * 4.5);
      if (Math.abs(tx - ptr.sx) > 0.002 || Math.abs(ty - ptr.sy) > 0.002) busy = true;
      screenEl.style.setProperty('--px', ptr.sx.toFixed(4));
      screenEl.style.setProperty('--py', ptr.sy.toFixed(4));
      if (!reduce && !state.stacked && !overlay) {
        device.style.setProperty('--ipad-rx', `${(ptr.sy * -1.1).toFixed(2)}deg`);
        device.style.setProperty('--ipad-ry', `${(ptr.sx * 1.45).toFixed(2)}deg`);
      } else {
        device.style.setProperty('--ipad-rx', '0deg');
        device.style.setProperty('--ipad-ry', '0deg');
      }

      // Dock magnification springs (grow downward from the top edge)
      const magOn = !reduce && !coarsePointer() && !state.stacked;
      const dr = chapterRail.getBoundingClientRect();
      const center = dr.left + dr.width / 2;
      const u = state.u || 1;
      const near = magOn && ptr.inside && ptr.cy > dr.top - 24 * u && ptr.cy < dr.top + 120 * u && ptr.cx > dr.left - 90 * u && ptr.cx < dr.right + 90 * u;
      const sigma = 74 * u;
      dockItems.forEach((el, i) => {
        const st = dockState[i];
        let target = 0;
        if (near) {
          const d = (ptr.cx - center) - st.rest;
          target = Math.exp(-(d * d) / (2 * sigma * sigma));
        }
        if (magOn && focusIdx === i) target = Math.max(target, 0.85);
        st.v += (300 * (target - st.m) - 26 * st.v) * dt;
        st.m += st.v * dt;
        if (Math.abs(target - st.m) < 0.002 && Math.abs(st.v) < 0.004) { st.m = target; st.v = 0; } else busy = true;
        el.style.setProperty('--m', Math.max(0, st.m).toFixed(3));
        el.toggleAttribute('data-near', st.m > 0.38);
      });

      // Specular rim: a brass glint on the border that faces the pointer
      specEls.forEach(el => {
        if (!el.isConnected) return;
        const r = el.getBoundingClientRect();
        if (r.width < 2) return;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const ang = Math.atan2(ptr.cx - cx, -(ptr.cy - cy)) * 180 / Math.PI;
        const ex = Math.max(r.left - ptr.cx, 0, ptr.cx - r.right);
        const ey = Math.max(r.top - ptr.cy, 0, ptr.cy - r.bottom);
        const goal = ptr.inside && !reduce ? Math.max(0, 1 - Math.hypot(ex, ey) / (220 * u)) : 0;
        const prev = specState.get(el) ?? 0;
        const val = prev + (goal - prev) * Math.min(1, dt * 7);
        if (Math.abs(goal - val) > 0.004) busy = true;
        specState.set(el, val);
        el.style.setProperty('--spec-a', `${(ang - 40).toFixed(1)}deg`);
        el.style.setProperty('--spec-o', (0.12 + val * 0.88).toFixed(3));
      });

      if (busy) uiRaf = requestAnimationFrame(uiTick);
    }

    screenEl.addEventListener('pointermove', e => {
      const r = screenEl.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      ptr.cx = e.clientX; ptr.cy = e.clientY;
      ptr.nx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
      ptr.ny = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
      ptr.inside = true;
      kickUi();
    });
    screenEl.addEventListener('pointerleave', () => {
      ptr.inside = false;
      kickUi();
    });
    chapterRail.addEventListener('focusin', e => {
      const item = e.target.closest?.('button');
      let visible = false;
      try { visible = Boolean(item?.matches(':focus-visible')); } catch {}
      focusIdx = visible ? dockItems.indexOf(item) : -1;
      kickUi();
    });
    chapterRail.addEventListener('focusout', () => { focusIdx = -1; kickUi(); });

    let lastWheel = 0;
    screenEl.addEventListener('wheel', e => {
      if (svc.isOverlayOpen?.()) return;
      const scroller = e.target.closest?.('.ipad-hero-stage, .ipad-card-body');
      if (scroller && scroller.scrollHeight > scroller.clientHeight + 2) return;
      const absX = Math.abs(e.deltaX), absY = Math.abs(e.deltaY);
      const delta = absX > absY ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 18) return;
      const now = performance.now();
      if (now - lastWheel < 520) return;
      lastWheel = now;
      if (delta > 0 && state.chapter < STAGE_CHAPTERS.length - 1) setChapter(state.chapter + 1);
      else if (delta < 0 && state.chapter > 0) setChapter(state.chapter - 1);
    }, { passive: true });

    let touchStartX = null, touchStartY = null;
    screenEl.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
    }, { passive: true });
    screenEl.addEventListener('touchend', e => {
      if (touchStartX === null || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - touchStartX;
      const dy = e.changedTouches[0].clientY - touchStartY;
      touchStartX = null; touchStartY = null;
      if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      if (dx < 0 && state.chapter < STAGE_CHAPTERS.length - 1) setChapter(state.chapter + 1);
      else if (dx > 0 && state.chapter > 0) setChapter(state.chapter - 1);
    }, { passive: true });

    function onKey(e) {
      if (root.hidden || svc.isOverlayOpen?.()) return;
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); setChapter((state.chapter + 1) % STAGE_CHAPTERS.length); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); setChapter((state.chapter - 1 + STAGE_CHAPTERS.length) % STAGE_CHAPTERS.length); }
      else if (e.key === 'Escape' && state.evidence) { e.stopImmediatePropagation(); closeEvidence(); }
    }
    window.addEventListener('keydown', onKey, true);

    function setAtmosphere(mode) {
      const next = mode === 'night' ? 'night' : 'day';
      state.mood = next;
      root.classList.toggle('is-night', next === 'night');
      moodIcon.textContent = next === 'night' ? '☾' : '☀';
      moodBtn.setAttribute('aria-pressed', String(next === 'night'));
      stage.setNight(next === 'night');
      return next;
    }

    function openEvidence() { state.evidence = true; svc.openLibrary?.(); }
    function closeEvidence() { state.evidence = null; }
    function goToAct(n) {
      const target = Math.max(1, Math.min(STAGE_CHAPTERS.length, Number(n) || 1));
      return setChapter(target - 1);
    }
    function setRoomZone(zone) {
      if (['board', 'bench', 'shelf'].includes(zone)) state.roomZone = zone;
      if (state.chapter === STAGE_CHAPTERS.length - 1) renderCard(state.chapter);
      return state.roomZone;
    }

    renderChapter(0);
    setAtmosphere(state.mood);
    let introDone = false;

    return {
      show() {
        root.hidden = false;
        requestAnimationFrame(() => {
          syncLayoutClasses();
          stage.setActive(true);
          stage.resize();
          if (!introDone) {
            introDone = true;
            root.classList.add('is-intro');
            setTimeout(() => root.classList.remove('is-intro'), 1600);
            renderChapter(state.chapter);
          }
          requestAnimationFrame(measureDock);
          kickUi();
          diagnostics.sculpture = stage.getDiagnostics();
        });
      },
      hide() {
        stage.setActive(false);
        if (uiRaf) { cancelAnimationFrame(uiRaf); uiRaf = null; }
        root.hidden = true;
        closeEvidence();
      },
      goToAct,
      setRoomZone,
      getAct: () => state.act,
      getRoomZone: () => state.roomZone,
      setChapter,
      setPrimeNumber(raw) {
        const r = resolvePrime(raw);
        state.primeResult = r;
        if (state.chapter === 0) {
          if (primeUpdater) primeUpdater(r.n);
          else renderStats(3);
        }
        return r;
      },
      setAtmosphere,
      openEvidence,
      closeEvidence,
      isEvidenceOpen: () => Boolean(state.evidence),
      showNotice(message) {
        notice.textContent = message || '';
        notice.hidden = !message;
      },
      firstLayerText: () => [...root.querySelectorAll('.ipad-minimal-top, .ipad-editorial, .ipad-card, .ipad-foot, .ipad-vcue')].map(n => n.innerText || n.textContent || '').join('\n'),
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
