/* 田野笔记：世界里唯一的一张纸。每一站都是同一副样子——
 * 一句问题、一句回答、一个主要操作、“再深入一点”，底部是“听这一段”和“下一站”。
 * Station names, order and questions come from PlaceState.PLACES only. Every control writes to the store. */
(() => {
  'use strict';
  const CLAIM = 'OpenAI/math 2026 年声明：Re(s) > 7/8 无零点，不含 7/8 这条线。本项目未复核。';
  const MOCK = '纯假设演示：真实的第一零点没有离开过 1/2 线。';

  function mount({ root, tab, store, explorable, data, zeros, precision, services, waveLab = () => ({}) }) {
    const el = (t, text, parent, cls) => { const n = document.createElement(t); if (text !== null && text !== undefined) n.textContent = text; if (cls) n.className = cls; parent?.append(n); return n; };
    const btn = (text, parent, fn, cls) => { const b = el('button', text, parent, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const seg = (parent, label, items, pick) => { const g = el('div', null, parent, 'wn-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); const bs = items.map(([v, t]) => { const b = btn(t, g, () => pick(v)); b.dataset.value = v; return b; }); return v => bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === String(v)))); };
    const gammas = zeros.map(z => z.gamma), xs = Array.from({ length: 240 }, (_, i) => 2.05 + i * 0.241), exact = explorable.computeExactPsi(xs, 60).psi, rms = k => { const v = explorable.computeExplicitPsi(xs, gammas, k); return explorable.computeRmse(v.approx ?? v.psi ?? v, exact); };
    const PS = window.PlaceState, WHAT = window.RiemannStory.WHAT, isSplit = () => innerWidth <= 1039; let refresh = () => {}, shown = null, layoutTimer = 0, asked = null, brief = false, guardianOpen = false, lastSplit = false;

    function sheet(no, title, question) {
      root.replaceChildren(); const head = el('header', null, root, 'wn-head'), t = el('div', null, head); if (no) el('span', no, t, 'wn-no'); el('h2', title, t); const x = btn('×', head, () => { asked = null; brief = false; store.set({ note: false }); }, 'wn-x'); x.setAttribute('aria-label', '收起面板，查看全屏 3D'); x.title = '收起面板，查看全屏 3D';
      if (question) el('p', question, root, 'wn-q');
      return el('div', null, root, 'wn-body');
    }
    /* The fold builds its widget only when opened. Changes made inside it reach the world through the same store. */
    function deeper(body, label, build) { const d = el('details', null, body, 'wn-deep'); el('summary', label, d); const inner = el('div', null, d, 'wn-inner'); d.addEventListener('toggle', () => { if (d.open && !inner.childElementCount) build(inner); layout(); }); return inner; }
    const link = (parent, text, fn) => btn(text, parent, fn, 'wn-link');
    const sound = parent => { const b = btn('', parent, () => { store.set({ sound: !store.get('sound') }); if (store.get('sound')) services.tone(store.get('zero')); }, 'wn-quiet'); return s => { b.textContent = s.sound ? '声音 · 开' : '声音 · 关'; b.setAttribute('aria-pressed', String(s.sound)); }; };
    /* The same footer on every station: hear this part, or go on to the next lamp.
     * The sound switch lives here only, and its updater is returned so every station keeps it labelled. */
    function footer(body, id, acts) {
      const p = PS.byId(id), next = PS.nextPlace(id), nextPlace = next ? PS.byId(next) : null, f = el('div', null, body, 'wn-acts wn-foot');
      if (id !== 'front') {
        const hear = btn(`听这一段 · ${p.label}`, f, () => services.tell(PS.storyOfPlace(id)), 'wn-quiet');
        hear.dataset.story = String(PS.storyOfPlace(id));
      }
      if (nextPlace) { const go = btn(`下一站：${nextPlace.label} →`, f, () => services.go(next), 'wn-quiet wn-next'); go.dataset.place = next; }
      const snd = sound(f); if (acts) acts.push(snd); return snd;
    }

    const NOTES = {
      waves() {
        const p = PS.byId('waves'), b = sheet(p.no, p.label, p.question);
        el('p', '每盏灯送出一道波。把波一道道加上去，坡就折成了台阶。', b, 'wn-find');
        const row = el('div', null, b, 'wn-row'), r = el('input', null, row, 'wn-range'); r.type = 'range'; r.min = 0; r.max = 100; r.step = 1; r.setAttribute('aria-label', '已叠加的波浪数量'); r.addEventListener('input', () => store.set({ waves: Number(r.value) })); const out = el('output', '', row, 'wn-big');
        const acts = el('div', null, b, 'wn-acts'), play = btn('', acts, () => services.play(), 'wn-main'), say = el('p', '', b, 'wn-say'); let lastK = -1;
        deeper(b, '再深入一点', n => { explorable.renderPrimeWaveLab(n, { data, compact: true, initialMaxX: 60, ...waveLab() }); el('p', '堤道、岛顶石块和这张图用的是同一个公式、同一组 100 个零点。桥的展开倍率统一是艺术处理，波形不变。', n, 'wn-fine'); link(n, '查看前 100 个零点与素数表 →', () => services.openItem('lab:zero-table')); });
        const foot = footer(b, 'waves');
        return s => { r.value = s.waves; out.textContent = `${s.waves} / 100`; play.textContent = s.waves >= 100 ? '从零重新叠一遍' : '继续叠加'; foot(s); if (s.waves !== lastK) { lastK = s.waves; say.textContent = s.waves === 0 ? '还没有波：只剩一条平滑的坡道。' : `和真正的素数阶梯平均相差 ${rms(s.waves).toFixed(2)}。${s.waves >= 100 ? '差距不会到零：有限道波总会留下一点余波。' : ''}`; } };
      },
      sea() {
        const p = PS.byId('sea'), b = sheet(p.no, p.label, p.question);
        el('p', '如果有一盏灯离开红线，整座石阶都会变形。黎曼猜：不会有这样一盏灯。', b, 'wn-find');
        const push = btn('', b, () => store.set({ detuned: !store.get('detuned') }), 'wn-main'), mock = el('p', '', b, 'wn-say');
        const eraSeg = seg(b, '帷幕年代', [['1896', '1896 边界'], ['2026', '2026 · >7/8']], era => store.set({ era }));
        deeper(b, '再深入一点', n => {
          el('p', '这是纯假设演示：真实的零点左右成对，所以推偏一盏，对称的另一边也会多出一盏；被推偏的那一项会按 x 的更高次方增长，所以石阶越往右变形越大。', n, 'wn-fine');
          el('p', `7/8 的帷幕是外部进展：${CLAIM}`, n, 'wn-fine');
          link(n, '7/8 与 2026 在教室第 5 块黑板 →', () => services.openStory('board:2026'));
          link(n, '来源与证明材料在教室里 →', () => services.openTruth());
        });
        const foot = footer(b, 'sea');
        return s => { push.textContent = s.detuned ? '把它放回红线' : '把第一零点推离红线'; push.setAttribute('aria-pressed', String(s.detuned)); mock.textContent = s.detuned ? MOCK : ''; mock.hidden = !s.detuned; eraSeg(s.era); foot(s); };
      },
      lamps() {
        const p = PS.byId('lamps'), b = sheet(p.no, p.label, p.question);
        el('p', '他猜：所有这样的灯，都在同一条直线上。', b, 'wn-find');
        btn('进去找一盏灯', b, () => services.enterInterior?.(), 'wn-main');
        const find = el('p', '', b, 'wn-say'), row = el('div', null, b, 'wn-row'), r = el('input', null, row, 'wn-range'); r.type = 'range'; r.min = 1; r.max = 100; r.step = 1; r.setAttribute('aria-label', '选择零点编号'); r.addEventListener('input', () => store.set({ zero: Number(r.value) }));
        deeper(b, '再深入一点', n => {
          explorable.renderZeroSpacingLab(n, { data, compact: true });
          el('p', '100 个零点由 mpmath.zetazero 给出，它本来就沿 1/2 线寻找，所以这排灯的整齐不是独立验证，更不是证明。光晕大小按残差的对数缩放。', n, 'wn-fine');
          el('p', '前 20 / 40 个零点做过 30 位与 60 位小数精度实验；这一盏来自预置零点表，所以没有刻度环。本项目没有对它做过同样的精度实验。', n, 'wn-fine');
          link(n, '30 位 / 60 位精度实验 →', () => services.openItem?.('deliverable:experiment:openai-7-8', { mode: 'companion', focusScene: false }));
          link(n, '完整数据表在教室里 →', () => services.openRuns());
        });
        const foot = footer(b, 'lamps');
        return s => { r.value = s.zero; find.textContent = `第 ${s.zero} 盏 · 高度 ${gammas[s.zero - 1].toFixed(2)}`; foot(s); };
      },
      isles() {
        const STEPS = [2, 3, 4, 5, 7, 8, 9, 11, 13, 16, 17, 19, 23, 25, 27, 29, 31, 32, 37, 41, 43, 47, 49, 53, 59];
        const POWERS = { 4: '2²', 8: '2³', 9: '3²', 16: '2⁴', 25: '5²', 27: '3³', 32: '2⁵', 49: '7²' };
        const PRIMES = STEPS.filter(n => !POWERS[n]);
        const stepInfo = x => {
          const idx = STEPS.indexOf(x), rank = idx >= 0 ? `（${idx + 1}/${STEPS.length}）` : '';
          const prevP = [...PRIMES].reverse().find(n => n < x), nextP = PRIMES.find(n => n > x);
          if (POWERS[x]) {
            return {
              title: `${x} = ${POWERS[x]} · 素数幂${rank}`,
              desc: `素数的幂也会抬高一级；夹在素数 ${prevP} 与 ${nextP} 之间（隔 ${nextP - prevP}）。`
            };
          }
          const extra = x === 19 ? '门岛' : x === 43 ? '教室' : '';
          const gap = prevP && nextP ? `前 ${prevP}（隔 ${x - prevP}），后 ${nextP}（隔 ${nextP - x}）——步距忽宽忽窄。`
            : !prevP ? `最小素数；下一个是 ${nextP}（隔 ${nextP - x}）。`
            : `前 ${prevP}（隔 ${x - prevP}）；再往后延伸到画面之外。`;
          return { title: `${x} · 素数岛${extra ? `·${extra}` : ''}${rank}`, desc: gap };
        };
        const p = PS.byId('isles'), b = sheet(p.no, p.label, p.question);
        el('p', '每遇到素数就升一级，但相邻间隔忽宽忽窄，没有固定公式。', b, 'wn-find');
        const big = el('p', '', b, 'wn-big'), say = el('p', '', b, 'wn-say');
        const nav = el('div', null, b, 'wn-acts'); nav.style.margin = '8px 0 4px';
        btn('← 上一级', nav, () => {
          const cur = Math.max(0, STEPS.indexOf(store.get('isle')));
          services.go('isles', { isle: STEPS[(cur - 1 + STEPS.length) % STEPS.length], keepNote: true });
        }, 'wn-main');
        btn('下一级 →', nav, () => {
          const cur = Math.max(0, STEPS.indexOf(store.get('isle')));
          services.go('isles', { isle: STEPS[(cur + 1) % STEPS.length], keepNote: true });
        }, 'wn-main');
        const quick = el('div', null, b, 'wn-acts'); quick.style.margin = '2px 0 6px';
        const qBtns = [[2, '2 · 起点'], [19, '19 · 门岛'], [29, '29 · 隔 6 空档']].map(([n, label]) => {
          const qb = btn(label, quick, () => services.go('isles', { isle: n, keepNote: true }), 'wn-quiet');
          qb.dataset.isle = String(n);
          return qb;
        });
        el('p', '石岛＝素数台阶 · 金星＝乌兰螺旋 · 扫光＝对数之钟', b, 'wn-fine');
        let luckyInput = null, luckyBig = null, luckySay = null;
        const paintLucky = s => {
          if (!luckyBig || !luckySay) return;
          if (luckyInput && document.activeElement !== luckyInput) luckyInput.value = String(s.lucky);
          const r = services.analyze(s.lucky), p2 = r.nearestPrime;
          luckyBig.textContent = r.isPrime ? `${r.n} 是素数` : `${r.n} = ${r.factorExpr}`;
          luckySay.textContent = p2 <= 59 ? `守护素数 ${p2}，就是城里的那座岛。` : `守护素数 ${p2}${r.delta ? `，相差 ${r.delta}` : ''}。它远在画面之外，所以在石阶延伸的方向亮起一座灯塔；灯塔的位置是艺术处理。`;
        };
        const guardianInner = deeper(b, '试试你的数字：找守护素数', n => {
          const f = el('form', null, n, 'wn-row');
          luckyInput = el('input', null, f, 'wn-num'); luckyInput.type = 'text'; luckyInput.inputMode = 'numeric'; luckyInput.maxLength = 12; luckyInput.placeholder = '生日或幸运数字'; luckyInput.setAttribute('aria-label', '输入生日或幸运数字');
          const go = btn('点亮', f, () => {}, 'wn-main'); go.type = 'submit';
          f.addEventListener('submit', e => { e.preventDefault(); services.guardian(luckyInput.value); luckyInput.blur(); });
          const presets = el('div', null, n, 'wn-acts'); presets.style.margin = '4px 0 6px';
          btn('17（眼前石阶）', presets, () => services.guardian('17'), 'wn-quiet');
          btn('2026（远方灯塔）', presets, () => services.guardian('2026'), 'wn-quiet');
          luckyBig = el('p', '', n, 'wn-big'); luckySay = el('p', '', n, 'wn-say');
          paintLucky(store.snapshot());
        });
        const guardianDetails = guardianInner.parentElement;
        guardianDetails.addEventListener('toggle', () => { guardianOpen = guardianDetails.open; });
        if (guardianOpen) guardianDetails.open = true;
        deeper(b, '再深入一点', n => { el('p', '夜空是乌兰螺旋：从 1 数到 2,500，一圈圈向外绕，素数亮成金星。斜纹是真的，原因至今没有完全弄清。', n, 'wn-fine'); el('p', '城里还有一口“对数之钟”：光以 ln x 的匀速扫过石阶，每到一个素数的幂就敲一下。2、4、8、16、32 间隔完全相等，3、9、27 也是。', n, 'wn-fine'); link(n, '书与续做指南在教室书架上 →', () => services.go('room', { inside: true })); });
        const foot = footer(b, 'isles');
        let lastIsle = null, lastLucky = null;
        return s => {
          foot(s);
          if (s.isle !== lastIsle) {
            lastIsle = s.isle;
            const info = stepInfo(s.isle);
            big.textContent = info.title;
            say.textContent = info.desc;
            qBtns.forEach(qb => qb.setAttribute('aria-pressed', String(Number(qb.dataset.isle) === s.isle)));
          }
          if (s.lucky !== lastLucky) {
            lastLucky = s.lucky;
            paintLucky(s);
          }
        };
      },
      room() {
        const p = PS.byId('room'), b = sheet(p.no, p.label, p.question);
        el('p', '他没有等到答案。后来的人，在这样的房间里接着找。', b, 'wn-find');
        btn('从高窗飞进去', b, () => services.go('room', { inside: true }), 'wn-main');
        el('p', '桌上还是那张书桌，窗外仍是刚才走过的世界。', b, 'wn-say');
        const foot = footer(b, 'room');
        return s => { foot(s); };
      },
      front() {
        const p = PS.byId('front'), b = sheet('', '自己走走看', '黎曼的灯停在 01 台阶旁。');
        el('p', '从正面看，一百盏灯合成一颗星。从这里开始，一站一站走下去。', b, 'wn-find');
        btn('从台阶开始', b, () => services.go('isles'), 'wn-main');
        const more = btn('从头听黎曼的故事', b, () => services.tell(0), 'wn-quiet'); more.style.marginTop = '8px';
        const foot = footer(b, 'front');
        return s => { foot(s); };
      }
    };

    // ── „what is this“: one plain answer, then one step deeper, then the way to it ──
    const SCENE_OF = { lamp: 4, sea: 4, bridge: 3, isle: 1, line: 4, veil: 7, eclipse: 4, guardian: null };
    function answer() {
      const [name, plain, deep] = WHAT[asked.kind], extra = asked.kind === 'isle' && asked.isle ? ` · ${asked.isle}` : asked.kind === 'lamp' && asked.zero ? ` · 第 ${asked.zero} 盏` : asked.kind === 'guardian' && asked.number ? ` · ${asked.number}` : '', b = sheet('', name + extra, null); el('p', plain, b, 'wn-find');
      deeper(b, '再深入一点', n => { el('p', deep, n, 'wn-fine'); if (asked?.kind === 'eclipse') el('p', '日食和石阶、灯盏不在同一把尺上，它的位置是艺术处理。', n, 'wn-fine'); });
      const acts = el('div', null, b, 'wn-acts'), go = asked.go, sc = SCENE_OF[asked.kind]; if (go) btn('走过去看', acts, () => { asked = null; go(); }, 'wn-main'); if (sc !== null) btn('听这一段故事', acts, () => services.tell(sc), 'wn-quiet'); if (!go && NOTES[store.get('place')] && store.get('place') !== 'front') btn('回到这里的笔记', acts, () => { asked = null; brief = false; render(true); }, 'wn-quiet'); return () => {};
    }
    function what(kind, o = {}) { if (!WHAT[kind]) return false; asked = { ...o, kind }; brief = false; store.set({ note: true }); render(true); return true; }

    // ── paper on, paper off; in half-screen split mode the canvas already owns the top pane, so no shift is needed ──
    function syncSplit(open) {
      const splitOn = Boolean(open && isSplit());
      document.body.classList.toggle('world-split', splitOn);
      if (splitOn !== lastSplit) { lastSplit = splitOn; services.onSplitChange?.(splitOn); }
      return splitOn;
    }
    function layout() {
      clearTimeout(layoutTimer); layoutTimer = setTimeout(() => { const on = !root.hidden && root.classList.contains('is-open') && store.inWorld(); syncSplit(on); if (!on || isSplit()) return services.shift(0, 0); const W = innerWidth, r = root.getBoundingClientRect(); services.shift(Math.min(0.42, (r.width + 24) / W), 0); }, 30);
    }
    function render(force = false) {
      const s = store.snapshot(), world = s.host === 'critical' && !s.inside, id = asked ? `?${asked.kind}` : s.place, open = world && s.note && s.story < 0 && !s.travelling, p = PS.byId(s.place);
      if (open && (force || shown !== id)) { shown = id; refresh = asked ? answer() : NOTES[s.place](); root.scrollTop = 0; const more = null; }
      root.classList.remove('is-brief'); if (open) refresh(s); if (!open) shown = null;
      syncSplit(open);
      root.hidden = false; root.classList.toggle('is-open', open); root.setAttribute('aria-hidden', String(!open)); root.inert = !open;
      const tabOn = world && s.settled && !s.note && !s.travelling && s.story < 0; tab.hidden = !tabOn; if (tabOn) { tab.querySelector('span').textContent = isSplit() ? '展开解说' : (s.place === 'front' ? '从这里开始' : '田野笔记'); tab.querySelector('b').textContent = s.place === 'front' ? '自己走走看' : `${p.no} ${p.label}`; } layout();
    }
    tab.addEventListener('click', () => { asked = null; brief = false; store.set({ note: true }); }); window.addEventListener('resize', () => { render(); });
    // on arrival the paper opens by itself with one plain sentence; the controls unfold on request
    store.subscribe((s, c) => { if ('place' in c) { asked = null; brief = false; guardianOpen = false; } if ('note' in c && !s.note) { asked = null; guardianOpen = false; } render(); });
    render();
    return { render, what, layout };
  }
  window.WorldNotes = Object.freeze({ mount, CLAIM, MOCK });
})();
