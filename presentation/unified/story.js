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

  const STAGE_CHAPTERS = [
    {
      id: 'wave',
      num: '01',
      glyph: 'ζ(s)',
      nav: '素数声波',
      short: '声波',
      eyebrow: '素数谐波',
      headline: '素数会唱歌吗',
      lead: '每个零点像一颗定音叉：全排在正中 1/2 红线上时，素数台阶的波浪最平稳。一旦推偏，立刻失控走音。'
    },
    {
      id: 'truth',
      num: '02',
      glyph: 'Re = ½',
      nav: '热搜真相',
      short: '真相',
      eyebrow: '2026 热搜',
      headline: '三件事，一眼分清',
      lead: '别被热搜标题吓住。把 1859 年的百年猜想和 2026 年两条独立进展摆进同一个透明立体带子里看。'
    },
    {
      id: 'labs',
      num: '03',
      glyph: 'Δt',
      nav: '亲手实验',
      short: '实验',
      eyebrow: '实测规律',
      headline: '自己拨开黑盒',
      lead: '换一位计算精度、数一遍零点间距，亲眼看清有限实验到底验证了什么，又停在哪一步。'
    },
    {
      id: 'prime',
      num: '04',
      glyph: 'p ∈ ℙ',
      nav: '守护素数',
      short: '素数',
      eyebrow: '专属坐标',
      headline: '找到你的素数',
      lead: '输入生日或任意幸运数字，右侧星环立刻旋转锁定离它最近的专属守护素数。'
    },
    {
      id: 'archive',
      num: '05',
      glyph: '∞',
      nav: '典籍续做',
      short: '典籍',
      eyebrow: '典籍续做',
      headline: '读懂，再出发',
      lead: '21 幅经典插图、5 条电脑逐行检查的证明声明（Lean），和零代码就能交给 AI 的下一步探索任务。'
    }
  ];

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
  function createIpadSculptureStage(container, { getNight, getSafeBox } = {}) {
    const diag = { mode: 'svg-fallback', active: false, chapter: 0, frameCount: 0, webglOk: false };
    let isNight = Boolean(getNight?.());
    let chapterIdx = 0;
    let truthSubIdx = 0;
    let active = false;
    let disposed = false;
    let rafId = null;

    const mountSvg = () => {
      container.replaceChildren(renderChapterFallbackSvg(STAGE_CHAPTERS[chapterIdx].id, isNight));
    };

    if (typeof THREE === 'undefined') {
      mountSvg();
      return {
        setChapter(i) { chapterIdx = Math.max(0, Math.min(STAGE_CHAPTERS.length - 1, i)); diag.chapter = chapterIdx; mountSvg(); },
        setSubFocus(i) { truthSubIdx = i; },
        triggerPrimeLock() {},
        setNight(n) { isNight = Boolean(n); mountSvg(); },
        setActive(a) { active = Boolean(a); diag.active = active; },
        resize() {},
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
        setActive(a) { active = Boolean(a); diag.active = active; },
        resize() {},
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

    // Drag-to-orbit + smooth cursor-tracking specular key light
    let dragging = false, lastX = 0, lastY = 0;
    let userYaw = 0, userPitch = 0, targetYaw = 0, targetPitch = 0;
    let hoverX = 0, hoverY = 0;
    let lockPulse = 0;
    const cursorLightGoal = new THREE.Vector3(1.8, 0.8, 3.2);

    function onDown(e) {
      dragging = true;
      lastX = e.clientX; lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    }
    function onMove(e) {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        hoverX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        hoverY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
        cursorLightGoal.set(hoverX * 3.8 + 0.8, -hoverY * 2.4 + 0.6, 3.2);
      }
      if (!dragging) return;
      targetYaw += (e.clientX - lastX) * 0.0085;
      targetPitch = Math.max(-0.55, Math.min(0.55, targetPitch + (e.clientY - lastY) * 0.0065));
      lastX = e.clientX; lastY = e.clientY;
    }
    function onUp(e) {
      dragging = false;
      canvas.releasePointerCapture?.(e.pointerId);
    }
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);

    function applyAtmosphere(night) {
      isNight = Boolean(night);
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
      baseScale = Math.max(0.26, Math.min(0.95, Math.min(availW / 4.65, availH / 3.98)));
      stagePivot.position.set(pivotBaseX, pivotBaseY + 0.14 * baseScale, 0);
      plinthGroup.position.set(pivotBaseX, pivotBaseY - 1.54 * baseScale, 0);
      plinthGroup.scale.setScalar(baseScale);
      plinthGroup.rotation.x = isStackedLayout ? 0.34 : 0;
      spotBeam.position.set(pivotBaseX - 0.18 * baseScale, pivotBaseY + 0.92 * baseScale, -0.25);
      spotBeam.scale.setScalar(baseScale);
      camera.position.set(0, 0, cameraZ);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      diag.stacked = isStackedLayout;
      diag.baseScale = Number(baseScale.toFixed(3));
      diag.safeBox = box;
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
        }
        targetAccent.setHex(isNight ? CHAPTER_ACCENTS[chapterIdx].night : CHAPTER_ACCENTS[chapterIdx].day);
      },
      setSubFocus(idx) { truthSubIdx = idx; },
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
        canvas.removeEventListener('pointerdown', onDown);
        canvas.removeEventListener('pointermove', onMove);
        canvas.removeEventListener('pointerup', onUp);
        canvas.removeEventListener('pointercancel', onUp);
        renderer.dispose();
      }
    };
  }

  // ── Handheld 3D Sculptural iPad Presentation Driver ──
  function createStoryPresentation({ root, data, services }) {
    const svc = services || {};
    const run = (data?.studies || []).find(st => st.id === 'openai-7-8')?.runs?.at?.(-1) || null;
    const latest = run ? summarizeRun(run) : null;
    const catalogCount = ((data?.catalog?.deliverables?.length || 0) + (data?.catalog?.references?.length || 0)) || 39;
    const state = {
      act: 1,
      chapter: 0,
      truthTab: 0,
      mood: svc.getAtmosphere?.() || 'day',
      primeResult: null,
      evidence: null
    };
    const diagnostics = {
      driver: 'ipad-sculpture',
      chapters: STAGE_CHAPTERS.length,
      apps: 10,
      acts: STAGE_CHAPTERS.length,
      latestRunId: latest?.id || null,
      sculpture: null
    };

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
    const backdrop = h('div', { class: 'ipad-stage-backdrop', title: '点击放回教室桌面' });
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

    // Subtle monumental editorial watermark layer behind 3D sculpture & foreground typography
    const wmNum = h('span', { class: 'ipad-wm-num', text: '01' });
    const wmGlyph = h('span', { class: 'ipad-wm-glyph', text: 'ζ(s)' });
    const watermark = h('div', { class: 'ipad-watermark', 'aria-hidden': 'true' }, wmNum, wmGlyph);

    // Full-bleed Three.js 3D optical canvas layer (pointer drag works across the entire stage!)
    const sculptureMount = h('div', { class: 'ipad-sculpture-mount' });
    const stageReg = h('div', { class: 'ipad-stage-reg', 'aria-hidden': 'true' },
      h('span'), h('span'), h('span'), h('span')
    );
    const sculptureHint = h('span', { class: 'ipad-sculpture-hint', text: '拖拽旋转 · 滚轮翻页', 'aria-hidden': 'true' });
    const sculptureStage = h('div', { class: 'ipad-sculpture-stage' }, sculptureMount, stageReg, sculptureHint);

    // ── Layer 1: Ultra-Minimal Top Bar ──
    const stepCounter = h('span', { class: 'ipad-step-counter', text: '01 / 05' });
    const moodIcon = h('span', { class: 'ipad-mood-ico', text: state.mood === 'night' ? '☾' : '☀' });
    const moodBtn = h('button', {
      type: 'button',
      id: 'storyMoodBtn',
      class: 'ipad-icon-pill',
      title: '切换浅色 / 深色氛围（同步 3D 教室）',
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

    const putdownSvg = s('svg', { viewBox: '0 0 20 20', width: 17, height: 17, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
      s('rect', { x: 3.2, y: 2.8, width: 13.6, height: 9.4, rx: 2.1 }),
      s('path', { d: 'M10 12.2v4.6M7.4 14.5 10 17.1l2.6-2.6' })
    );
    const enterRoomBtn = h('button', {
      type: 'button',
      id: 'storyEnterRoom',
      class: 'ipad-icon-pill is-putdown',
      title: '放回教室桌面',
      'aria-label': '放下 iPad',
      onclick: () => svc.enterClassroom?.()
    }, putdownSvg);

    const header = h('header', { class: 'ipad-minimal-top' },
      h('div', { class: 'ipad-brand-lockup' },
        h('span', { class: 'ipad-brand-mark', text: 'ζ', 'aria-hidden': 'true' }),
        h('strong', { class: 'ipad-brand-name', text: '黎曼猜想.science' }),
        stepCounter
      ),
      h('div', { class: 'ipad-top-actions' }, moodBtn, enterRoomBtn)
    );

    const notice = h('div', { class: 'ipad-notice', role: 'status', hidden: true });

    // ── Layer 2: Floating Editorial Overlay (pointer-events pass-through to full-bleed 3D canvas) ──
    const editorialPanel = h('div', { class: 'ipad-editorial' });
    const heroStage = h('main', { class: 'ipad-hero-stage', id: 'act-1' }, editorialPanel);

    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    function syncLayoutClasses(rect) {
      const r = rect || screenEl.getBoundingClientRect();
      const scrW = r.width, scrH = r.height;
      if (scrW < 4 || scrH < 4) return null;
      const aspect = scrW / scrH;
      const stacked = scrW < 780 || aspect < 1.08;
      const compactW = !stacked && scrW < 1040;
      const shortH = !stacked && scrH < 690;
      const phoneRail = scrW < 560;
      const midRail = !phoneRail && scrW < 880;
      root.classList.toggle('is-stacked', stacked);
      root.classList.toggle('is-compact-w', compactW);
      root.classList.toggle('is-short-h', shortH);
      root.classList.toggle('is-mid-rail', midRail);
      root.classList.toggle('is-phone-rail', phoneRail);
      return { stacked, compactW, shortH, scrW, scrH, aspect };
    }

    function getSafeBox(rect) {
      const layout = syncLayoutClasses(rect);
      if (!layout) return { x0: 0.46, x1: 0.975, y0: 0.11, y1: 0.84, stacked: false };
      const hdrR = header.getBoundingClientRect();
      const railR = railWrap.getBoundingClientRect();
      const edR = editorialPanel.getBoundingClientRect();
      const heroR = heroStage.getBoundingClientRect();
      if (!layout.stacked) {
        const edRightFrac = clamp((edR.right - rect.left) / rect.width, 0.39, 0.49);
        const x0 = edRightFrac + 0.028;
        const x1 = 0.975;
        const y0 = clamp((hdrR.bottom - rect.top) / rect.height + 0.018, 0.09, 0.17);
        const y1 = clamp((railR.top - rect.top) / rect.height - 0.025, 0.77, 0.87);
        return { x0, x1, y0, y1, stacked: false };
      }
      const x0 = 0.055;
      const x1 = 0.945;
      const y0 = clamp((hdrR.bottom - rect.top) / rect.height + 0.015, 0.06, 0.15);
      const y1 = clamp((heroR.top - rect.top) / rect.height - 0.015, 0.27, 0.52);
      return { x0, x1, y0, y1, stacked: true };
    }

    const stage = createIpadSculptureStage(sculptureMount, {
      getNight: () => state.mood === 'night',
      getSafeBox
    });
    diagnostics.sculpture = stage.getDiagnostics();

    const maskLine = (node, delayMs = 0) => {
      node.classList.add('ipad-mask-inner');
      if (delayMs) node.style.animationDelay = `${delayMs}ms`;
      return h('span', { class: 'ipad-mask-line' }, node);
    };

    function renderEditorial(idx) {
      const ch = STAGE_CHAPTERS[idx];
      stepCounter.textContent = `${ch.num} / 0${STAGE_CHAPTERS.length}`;
      wmNum.textContent = ch.num;
      wmGlyph.textContent = ch.glyph;
      watermark.classList.remove('is-swap');
      void watermark.offsetWidth;
      watermark.classList.add('is-swap');

      editorialPanel.replaceChildren();
      editorialPanel.classList.remove('is-enter');
      void editorialPanel.offsetWidth;
      editorialPanel.classList.add('is-enter');

      editorialPanel.append(
        maskLine(h('div', { class: 'ipad-eyebrow' },
          h('span', { class: 'ipad-eyebrow-rule', 'aria-hidden': 'true' }),
          h('span', { class: 'ipad-eyebrow-coord', text: ch.num }),
          h('span', { class: 'ipad-eyebrow-sep', text: '·' }),
          h('span', { class: 'ipad-eyebrow-zh', text: ch.eyebrow })
        ), 0),
        maskLine(h('h1', { class: 'ipad-headline', text: ch.headline }), 55),
        maskLine(h('p', { class: 'ipad-lead', text: ch.lead }), 115),
        h('div', { class: 'ipad-editorial-rule', 'aria-hidden': 'true' })
      );

      if (ch.id === 'wave') {
        editorialPanel.append(
          h('div', { class: 'ipad-cta-row' },
            h('button', { type: 'button', class: 'ipad-btn is-primary', 'data-app-id': 'wave', onclick: ev => launchDestination('wave', ev) }, '听素数合奏 →'),
            h('button', { type: 'button', class: 'ipad-btn is-ghost', 'data-app-id': 'film', title: '观看 65 秒中文速览短片', onclick: ev => launchDestination('film', ev) }, '▶ 65秒短片')
          )
        );
      } else if (ch.id === 'truth') {
        const detailEl = h('p', { class: 'ipad-truth-detail' });
        const chipEl = h('span', { class: 'ipad-prov-chip' });
        const tabsWrap = h('div', { class: 'ipad-truth-tabs', role: 'tablist', 'aria-label': '热点三件事切换' });
        const updateTruthTab = (ti) => {
          state.truthTab = ti;
          stage.setSubFocus(ti);
          const item = TRUTH_TABS[ti];
          detailEl.textContent = item.detail;
          chipEl.textContent = item.chip;
          chipEl.className = `ipad-prov-chip is-${item.chipKind}`;
          tabsWrap.querySelectorAll('.ipad-truth-tab').forEach((btn, bi) => {
            btn.classList.toggle('is-active', bi === ti);
            btn.setAttribute('aria-selected', String(bi === ti));
          });
        };
        TRUTH_TABS.forEach((tab, ti) => {
          tabsWrap.append(h('button', {
            type: 'button', role: 'tab', class: 'ipad-truth-tab',
            text: tab.label, onclick: () => updateTruthTab(ti)
          }));
        });
        updateTruthTab(state.truthTab);
        editorialPanel.append(
          tabsWrap,
          h('div', { class: 'ipad-truth-box' }, detailEl, chipEl),
          h('div', { class: 'ipad-cta-row' },
            h('button', { type: 'button', class: 'ipad-btn is-primary', 'data-app-id': 'map78', onclick: ev => launchDestination('map78', ev) }, '7/8 排雷图 →'),
            h('button', { type: 'button', class: 'ipad-btn is-ghost', 'data-app-id': 'quiz', onclick: ev => launchDestination('quiz', ev) }, '真假翻牌')
          )
        );
      } else if (ch.id === 'labs') {
        const pills = [
          ['I', 'gauge', '60位验算台', '前 40 零点精度对比'],
          ['II', 'ruler', '百点音阶尺', '前 100 零点与素数表'],
          ['III', 'repel', '零点排斥', '像原子核一样彼此躲避']
        ];
        editorialPanel.append(
          h('div', { class: 'ipad-launch-list' },
            pills.map(([roman, id, title, sub]) => h('button', {
              type: 'button', class: 'ipad-launch-item', 'data-app-id': id,
              onclick: ev => launchDestination(id, ev)
            },
              h('span', { class: 'ipad-launch-roman', text: roman, 'aria-hidden': 'true' }),
              h('span', { class: 'ipad-launch-copy' },
                h('strong', { text: title }),
                h('small', { text: sub })
              ),
              h('span', { class: 'ipad-launch-arrow', text: '↗', 'aria-hidden': 'true' })
            ))
          )
        );
      } else if (ch.id === 'prime') {
        const bigEl = h('span', { class: 'ipad-prime-big' });
        const distEl = h('span', { class: 'ipad-prime-dist' });
        const facEl = h('div', { class: 'ipad-prime-factors' });
        const inputEl = h('input', {
          type: 'text', inputmode: 'numeric', class: 'ipad-prime-input',
          value: String(state.primeResult.n), placeholder: '输入生日或数字', 'aria-label': '输入任意数字锁定守护素数'
        });
        const applyPrime = raw => {
          const r = resolvePrime(raw);
          state.primeResult = r;
          inputEl.value = String(r.n);
          bigEl.textContent = String(r.nearestPrime);
          distEl.textContent = r.isPrime ? '本身就是素数' : `只差 ${r.delta} 步`;
          facEl.textContent = r.isPrime ? `${r.n} 无法再拆分` : `${r.n} = ${r.factorExpr}`;
          stage.triggerPrimeLock(r.nearestPrime);
        };
        applyPrime(state.primeResult.n);
        inputEl.addEventListener('keydown', e => {
          if (e.key === 'Enter') { e.preventDefault(); applyPrime(inputEl.value); }
        });
        const lockBtn = h('button', {
          type: 'button', id: 'ipadPrimeLockBtn', class: 'ipad-btn is-primary is-compact',
          text: '锁定', onclick: () => applyPrime(inputEl.value)
        });
        const presets = h('div', { class: 'ipad-prime-presets' },
          ['2026', '520', '19990101'].map(p => h('button', {
            type: 'button', class: 'ipad-preset-chip', text: p, onclick: () => applyPrime(p)
          }))
        );
        editorialPanel.append(
          h('div', { class: 'ipad-prime-readout' }, bigEl, distEl),
          facEl,
          h('div', { class: 'ipad-prime-form' }, inputEl, lockBtn),
          presets,
          h('button', {
            type: 'button', class: 'ipad-text-link',
            text: '✦ 在 3D 星象剧场里看它 →',
            onclick: () => svc.enterPlanetarium?.()
          })
        );
      } else {
        const pills = [
          ['I', 'gallery', '经典图集', '21 幅中文展签插图'],
          ['II', 'lean', '计算机证明', '5 条 Lean 声明速览'],
          ['III', 'spark', 'AI 小实验', '零代码发给 AI 探索']
        ];
        editorialPanel.append(
          h('div', { class: 'ipad-launch-list' },
            pills.map(([roman, id, title, sub]) => h('button', {
              type: 'button', class: 'ipad-launch-item', 'data-app-id': id,
              onclick: ev => launchDestination(id, ev)
            },
              h('span', { class: 'ipad-launch-roman', text: roman, 'aria-hidden': 'true' }),
              h('span', { class: 'ipad-launch-copy' },
                h('strong', { text: title }),
                h('small', { text: sub })
              ),
              h('span', { class: 'ipad-launch-arrow', text: '↗', 'aria-hidden': 'true' })
            ))
          )
        );
      }
    }

    // ── Layer 3: Bottom Ultra-Slim Floating Chapter Rail ──
    const railButtons = STAGE_CHAPTERS.map((ch, i) => h('button', {
      type: 'button',
      class: `ipad-rail-item${i === 0 ? ' is-active' : ''}`,
      'data-chapter': String(i),
      'aria-pressed': String(i === 0),
      onclick: () => setChapter(i)
    },
      h('span', { class: 'ipad-rail-num', text: ch.num }),
      h('span', { class: 'ipad-rail-lbl', text: ch.nav }),
      h('span', { class: 'ipad-rail-short', text: ch.short, 'aria-hidden': 'true' })
    ));
    const libraryBtn = h('button', {
      type: 'button',
      id: 'ipadLibraryBtn',
      class: 'ipad-rail-lib',
      onclick: () => svc.openLibrary?.()
    },
      h('span', { class: 'ipad-lib-full', text: `全部资料 ${catalogCount}` }),
      h('span', { class: 'ipad-lib-short', text: `资料 ${catalogCount}`, 'aria-hidden': 'true' })
    );

    const chapterRail = h('nav', { class: 'ipad-chapter-rail', 'aria-label': '章节导航' },
      railButtons,
      h('span', { class: 'ipad-rail-sep', 'aria-hidden': 'true' }),
      libraryBtn
    );
    const railProgressBar = h('span', { class: 'ipad-rail-progress-bar' });
    const railProgress = h('div', { class: 'ipad-rail-progress', 'aria-hidden': 'true' }, railProgressBar);
    const railWrap = h('footer', { class: 'ipad-rail-wrap' },
      chapterRail,
      railProgress,
      h('p', { class: 'ipad-micro-note', text: '有限计算不证明定理 · 离线可用' })
    );

    screenEl.append(watermark, sculptureStage, glareLayer, header, notice, heroStage, railWrap);
    device.append(screenEl, homeBar);
    root.append(backdrop, device);

    function setChapter(idx) {
      const clamped = Math.max(0, Math.min(STAGE_CHAPTERS.length - 1, Number(idx) || 0));
      state.chapter = clamped;
      state.act = clamped + 1;
      heroStage.id = `act-${state.act}`;
      railButtons.forEach((b, bi) => {
        b.classList.toggle('is-active', bi === clamped);
        b.setAttribute('aria-pressed', String(bi === clamped));
      });
      railProgressBar.style.setProperty('--ip-prog', String(clamped));
      stage.setChapter(clamped);
      renderEditorial(clamped);
      requestAnimationFrame(() => stage.resize());
      svc.onActChange?.(state.act);
      return true;
    }

    let tiltRaf = null, tiltX = 0, tiltY = 0;
    function applyTilt() {
      tiltRaf = null;
      if (reducedMotion() || root.classList.contains('is-stacked')) {
        device.style.setProperty('--ipad-rx', '0deg');
        device.style.setProperty('--ipad-ry', '0deg');
        return;
      }
      device.style.setProperty('--ipad-rx', `${(tiltY * -1.1).toFixed(2)}deg`);
      device.style.setProperty('--ipad-ry', `${(tiltX * 1.45).toFixed(2)}deg`);
    }
    screenEl.addEventListener('pointermove', e => {
      const r = screenEl.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      tiltX = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      tiltY = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 2));
      if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt);
    });
    screenEl.addEventListener('pointerleave', () => {
      tiltX = 0; tiltY = 0;
      if (!tiltRaf) tiltRaf = requestAnimationFrame(applyTilt);
    });

    let lastWheel = 0;
    screenEl.addEventListener('wheel', e => {
      if (svc.isOverlayOpen?.()) return;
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

    renderEditorial(0);
    setAtmosphere(state.mood);

    return {
      show() {
        root.hidden = false;
        requestAnimationFrame(() => {
          syncLayoutClasses();
          stage.setActive(true);
          stage.resize();
          diagnostics.sculpture = stage.getDiagnostics();
        });
      },
      hide() { stage.setActive(false); root.hidden = true; closeEvidence(); },
      goToAct,
      getAct: () => state.act,
      setChapter,
      setAtmosphere,
      openEvidence,
      closeEvidence,
      isEvidenceOpen: () => Boolean(state.evidence),
      showNotice(message) {
        notice.textContent = message || '';
        notice.hidden = !message;
      },
      firstLayerText: () => [...root.querySelectorAll('.ipad-minimal-top, .ipad-editorial, .ipad-chapter-rail')].map(n => n.innerText || n.textContent || '').join('\n'),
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
