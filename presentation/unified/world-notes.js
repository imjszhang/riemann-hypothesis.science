/* 田野笔记：世界里唯一的一张纸。宽屏时是右侧卡片；分屏（由 PlaceState 判定）时变成舞台前沿的一张桌面——
 * 上面是舞台，下面是操作台：站名、一句话、一件操作件、一个去向；需要阅读的文字放进暖色纸上的“再深入一点”。
 * Station names, order and questions come from PlaceState.PLACES only. Every control writes to the store. */
(() => {
  'use strict';
  const CLAIM = 'OpenAI/math 2026 年声明：Re(s) > 7/8 无零点，不含 7/8 这条线。本项目未复核。';
  const MOCK = '纯假设演示：真实的第一零点没有离开过 1/2 线。';
  const STEPS = [2, 3, 4, 5, 7, 8, 9, 11, 13, 16, 17, 19, 23, 25, 27, 29, 31, 32, 37, 41, 43, 47, 49, 53, 59];
  const POWERS = { 4: '2²', 8: '2³', 9: '3²', 16: '2⁴', 25: '5²', 27: '3³', 32: '2⁵', 49: '7²' };
  const PRIMES = STEPS.filter(n => !POWERS[n]);
  const stepInfo = x => {
    const idx = STEPS.indexOf(x), rank = idx >= 0 ? `（${idx + 1}/${STEPS.length}）` : '';
    const prevP = [...PRIMES].reverse().find(n => n < x), nextP = PRIMES.find(n => n > x);
    if (POWERS[x]) return { title: `${x} = ${POWERS[x]} · 素数幂${rank}`, desc: `素数的幂也会抬高一级；夹在素数 ${prevP} 与 ${nextP} 之间（隔 ${nextP - prevP}）。` };
    const extra = x === 19 ? '门岛' : x === 43 ? '教室' : '', gap = prevP && nextP ? `前 ${prevP}（隔 ${x - prevP}），后 ${nextP}（隔 ${nextP - x}）——步距忽宽忽窄。` : !prevP ? `最小素数；下一个是 ${nextP}（隔 ${nextP - x}）。` : `前 ${prevP}（隔 ${x - prevP}）；再往后延伸到画面之外。`;
    return { title: `${x} · 素数岛${extra ? `·${extra}` : ''}${rank}`, desc: gap };
  };
  const BENCH = [
    { id: 'story:limits', label: '真假翻牌', q: '哪些直觉会骗人？', body: '几张常见的误解卡：有限计算不是证明，坡度不是猜想，7/8 也不是完整结论。', action: '打开互动实验' },
    { id: 'story:legacy', label: '零点互相排斥', q: '灯会不会挤在一起？', body: '相邻零点的间距实验：它们彼此排斥，但实验只覆盖有限个零点。', action: '打开互动实验' },
    { id: 'story:precision', label: '精度实验', q: '算得更准意味着什么？', body: '前 20 / 40 个零点做过 30 位与 60 位小数精度对比；这仍不证明猜想。', action: '打开互动实验' }
  ];
  const SHELF = [
    { id: 'story:continue', label: '接着做', q: '我想查证，或接着做', body: '一个马上能动手的小问题：把前 100 个零点的间距扩到 500 个，直方图会变吗？', action: '打开研究起点' },
    { id: 'guide:beginner-start', label: '零基础入门与游览地图', q: '从哪里开始？', body: '无需高等数学：3 分钟看懂素数台阶、零点波、1/2 线与 7/8 边界。', action: '打开入门地图' },
    { id: 'guide:resource-roadmap', label: '书目与论文路线', q: '接下来读什么？', body: '按零基础 → 进阶 → 前沿整理的学习资料总表，含原论文与专著说明。', action: '打开书目路线' }
  ];

  function mount({ root, tab, store, explorable, data, zeros, precision, services, waveLab = () => ({}) }) {
    const el = (t, text, parent, cls) => { const n = document.createElement(t); if (text !== null && text !== undefined) n.textContent = text; if (cls) n.className = cls; parent?.append(n); return n; };
    const btn = (text, parent, fn, cls) => { const b = el('button', text, parent, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const seg = (parent, label, items, pick) => { const g = el('div', null, parent, 'wn-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); const bs = items.map(([v, t]) => { const b = btn(t, g, () => pick(v)); b.dataset.value = v; return b; }); return v => bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === String(v)))); };
    const gammas = zeros.map(z => z.gamma), xs = Array.from({ length: 240 }, (_, i) => 2.05 + i * 0.241), exact = explorable.computeExactPsi(xs, 60).psi, rms = k => { const v = explorable.computeExplicitPsi(xs, gammas, k); return explorable.computeRmse(v.approx ?? v.psi ?? v, exact); };
    const PS = window.PlaceState, WHAT = window.RiemannStory.WHAT;
    let refresh = () => {}, shown = null, layoutTimer = 0, asked = null, brief = false, guardianOpen = false, lastSplit = false;

    /* Embedded in a chat split pane: a mouse press here must not pull focus out of the chat box (typing fields excepted). */
    try {
      if (window.parent && window.parent !== window) document.addEventListener('mousedown', e => {
        if (e.target?.closest?.('input,textarea,select,[contenteditable=""],[contenteditable="true"]')) return;
        e.preventDefault();
      }, true);
    } catch { /* cross-origin parent is fine; the listener still applies inside this frame */ }

    // ── wide (≥1040px): the original side card, unchanged ─────────────────────────────────────────
    function sheet(no, title, question) {
      root.replaceChildren(); const head = el('header', null, root, 'wn-head'), t = el('div', null, head); if (no) el('span', no, t, 'wn-no'); el('h2', title, t); const x = btn('×', head, () => { asked = null; brief = false; store.set({ note: false }); }, 'wn-x'); x.setAttribute('aria-label', '收起面板，查看全屏 3D'); x.title = '收起面板，查看全屏 3D';
      if (question) el('p', question, root, 'wn-q');
      return el('div', null, root, 'wn-body');
    }
    /* The fold builds its widget only when opened. Changes made inside it reach the world through the same store. */
    function deeper(body, label, build) { const d = el('details', null, body, 'wn-deep'); el('summary', label, d); const inner = el('div', null, d, 'wn-inner'); d.addEventListener('toggle', () => { if (d.open && !inner.childElementCount) build(inner); layout(); }); return inner; }
    const link = (parent, text, fn) => btn(text, parent, fn, 'wn-link');
    const sound = parent => { const b = btn('', parent, () => { store.set({ sound: !store.get('sound') }); if (store.get('sound')) services.tone(store.get('zero')); }, 'wn-quiet'); return s => { b.textContent = s.sound ? '声音 · 开' : '声音 · 关'; b.setAttribute('aria-pressed', String(s.sound)); }; };
    /* The same footer on every station: hear this part, or go on to the next lamp. */
    function footer(body, id, acts) {
      const p = PS.byId(id), next = PS.nextPlace(id), nextPlace = next ? PS.byId(next) : null, f = el('div', null, body, 'wn-acts wn-foot');
      if (id !== 'front') { const hear = btn(`听这一段 · ${p.label}`, f, () => services.tell(PS.storyOfPlace(id)), 'wn-quiet'); hear.dataset.story = String(PS.storyOfPlace(id)); if (nextPlace) { const go = btn(`下一站：${nextPlace.label} →`, f, () => services.go(next), 'wn-quiet wn-next'); go.dataset.place = next; } }
      else btn('从头听黎曼的故事', f, () => services.tell(0), 'wn-quiet');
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
        let peeked = false, lastZero = -1;
        const peekSay = el('p', '', b, 'wn-say'); peekSay.hidden = true;
        const peekBtn = btn('往旁边看看', b, () => {
          peeked = true;
          services.peekSide?.();
          peekBtn.textContent = '再往旁边看看';
          peekBtn.setAttribute('aria-pressed', 'true');
          peekSay.textContent = '沿线找到再多灯，也回答不了「线外有没有」——要看离线的后果，去 04 红线。';
          peekSay.hidden = false;
        }, 'wn-main');
        peekBtn.setAttribute('aria-pressed', 'false');
        const find = el('p', '', b, 'wn-say'), row = el('div', null, b, 'wn-row'), r = el('input', null, row, 'wn-range'); r.type = 'range'; r.min = 1; r.max = 100; r.step = 1; r.setAttribute('aria-label', '选择零点编号'); r.addEventListener('input', () => store.set({ zero: Number(r.value) }));
        let digBtn = null, spreadBtn = null;
        const syncFoldBtns = s => {
          if (digBtn) { digBtn.textContent = s.digits === 60 ? '精度环：60 位（切回 30 位）' : '精度环：30 位（切到 60 位）'; digBtn.setAttribute('aria-pressed', String(s.digits === 60)); }
          if (spreadBtn) { spreadBtn.textContent = s.spread ? '放回一排灯' : '在 3D 中排开间距珠'; spreadBtn.setAttribute('aria-pressed', String(s.spread)); }
        };
        deeper(b, '再深入一点', n => {
          const ctlRow = el('div', null, n, 'wn-acts'); ctlRow.style.marginBottom = '10px';
          digBtn = btn('', ctlRow, () => store.set({ digits: store.get('digits') === 60 ? 30 : 60 }), 'wn-quiet');
          spreadBtn = btn('', ctlRow, () => store.set({ spread: !store.get('spread') }), 'wn-quiet');
          syncFoldBtns(store.snapshot());
          explorable.renderZeroSpacingLab(n, { data, compact: true });
          el('p', '100 个零点由 mpmath.zetazero 给出，它本来就沿 1/2 线寻找，所以这排灯的整齐不是独立验证，更不是证明。光晕大小按残差的对数缩放。', n, 'wn-fine');
          el('p', '前 20 / 40 个零点做过 30 位与 60 位小数精度实验；第 41–100 盏中，这一盏来自预置零点表，所以没有刻度环。本项目没有对它做过同样的精度实验。', n, 'wn-fine');
          link(n, '30 位 / 60 位精度实验 →', () => services.openItem?.('deliverable:experiment:openai-7-8', { mode: 'companion', focusScene: false }));
          link(n, '完整数据表在教室里 →', () => services.openRuns());
        });
        const foot = footer(b, 'lamps');
        return s => {
          r.value = s.zero;
          find.textContent = `第 ${s.zero} 盏 · 高度 ${gammas[s.zero - 1].toFixed(2)}`;
          if (lastZero !== -1 && s.zero !== lastZero && peeked) {
            peeked = false;
            peekBtn.textContent = '往旁边看看';
            peekBtn.setAttribute('aria-pressed', 'false');
            peekSay.textContent = '';
            peekSay.hidden = true;
          }
          lastZero = s.zero;
          syncFoldBtns(s);
          foot(s);
        };
      },
      isles() {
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
          if (s.lucky !== lastLucky) { lastLucky = s.lucky; paintLucky(s); }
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
        const b = sheet('', '黎曼世界 · 五站总览', '按五站从头走一遍，或直接进教室看黑板与实验。');
        el('p', '从正面看，一百盏灯合成一颗星。你可以按顺序逛完五站，也可以直接穿窗走进教室。', b, 'wn-find');
        const acts = el('div', null, b, 'wn-acts');
        btn('从 01 台阶开始 →', acts, () => services.go('isles'), 'wn-main');
        btn('直接进 05 教室', acts, () => services.go('room', { inside: true, keepNote: true }), 'wn-quiet');
        const list = el('div', null, b, 'wn-list'); list.style.marginTop = '12px';
        PS.STATIONS.forEach(st => {
          const row = btn('', list, () => services.go(st.id));
          el('b', `${st.no} ${st.label}`, row);
          el('span', st.question, row);
        });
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

    // ── split desk: three heights, one handle, one control per station ──────────────────────────
    let storage = null; try { storage = window.localStorage; } catch { storage = null; }
    let panelPref = PS.readPanelPref(storage);
    let splitNow = PS.splitFor(innerWidth, false);
    let lastSplitSig = '', stageTopPx = 0, lastDeskMode = null, deskBusy = false, deskAnimRaf = 0, deskDrag = null, lastDeskOpen = false;

    function measureStageTop() {
      const bar = document.querySelector('#siteChrome .hud-top');
      const b = bar && !bar.hidden ? bar.getBoundingClientRect() : null;
      const mobileBar = innerWidth <= 540;
      stageTopPx = b ? Math.max(0, Math.round(b.bottom)) : (mobileBar ? 90 : 56);
    }
    function applyDeskPx(px, mode) {
      const h = Math.max(0, Math.round(Number(px) || 0));
      document.documentElement.style.setProperty('--desk-h', `${h}px`);
      document.documentElement.style.setProperty('--stage-top', `${stageTopPx}px`);
      if (mode) root.dataset.panel = mode;
    }
    function currentDeskPx() { const v = parseFloat(document.documentElement.style.getPropertyValue('--desk-h')); return Number.isFinite(v) && v > 0 ? v : PS.PANEL_COLLAPSED; }
    function activePanelMode(s = store.snapshot()) { return PS.resolvePanel({ panel: s.panel, place: s.place, height: innerHeight, pref: panelPref }); }
    function measureOperatePx() {
      const main = root.querySelector('.desk-main'); if (!main) return 220;
      const prev = root.dataset.panel, ctl = main.querySelector('.desk-controls'), gf = ctl?.style.flexGrow;
      root.dataset.panel = 'operate'; if (ctl) ctl.style.flexGrow = '0';
      const cs = getComputedStyle(main), pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0), gap = parseFloat(cs.rowGap) || 0;
      const kids = [...main.children].filter(c => getComputedStyle(c).display !== 'none');
      let content = pad;
      kids.forEach((c, i) => { content += c.getBoundingClientRect().height + (i ? gap : 0); });
      if (ctl) ctl.style.flexGrow = gf || '';
      root.dataset.panel = prev;
      /* keep the stage at least ~68% of the window: 32% for the desk, minus the top bar's share */
      const cap = Math.max(200, Math.min(250, Math.floor(innerHeight * 0.32) - stageTopPx));
      return Math.min(cap, PS.panelHeight({ mode: 'operate', height: innerHeight, content: Math.ceil(content + 2) }));
    }
    function modeTargetPx(mode) { return mode === 'operate' ? measureOperatePx() : PS.panelHeight({ mode, height: innerHeight }); }
    function lockStageCanvas(sel, on) {
      const stageEl = document.querySelector(sel); if (!stageEl) return;
      const canvas = stageEl.matches('#presentation-classroom') ? stageEl.querySelector('#sceneStage canvas') : stageEl.querySelector(':scope > canvas');
      if (on) {
        if (canvas && !stageEl.hidden) {
          const r = canvas.getBoundingClientRect();
          if (r.width > 2 && r.height > 2) { canvas.style.width = `${Math.round(r.width)}px`; canvas.style.height = `${Math.round(r.height)}px`; stageEl.classList.add('is-desk-crop'); }
        }
      } else {
        if (canvas) { canvas.style.width = ''; canvas.style.height = ''; }
        stageEl.classList.remove('is-desk-crop');
      }
    }
    function setDeskBusy(v) {
      const on = Boolean(v);
      if (on === deskBusy) return; deskBusy = on;
      lockStageCanvas('#presentation-critical', on);
      lockStageCanvas('#presentation-classroom', on);
      services.deskBusy?.(on);
    }
    function animateDesk(target, from) {
      if (deskAnimRaf) cancelAnimationFrame(deskAnimRaf);
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      const start = Number.isFinite(from) ? from : currentDeskPx();
      if (reduced || Math.abs(target - start) < 1) { applyDeskPx(target); deskAnimRaf = 0; setDeskBusy(false); return; }
      setDeskBusy(true);
      const t0 = performance.now(), dur = 190;
      const step = now => {
        const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k);
        applyDeskPx(start + (target - start) * e);
        if (k < 1) deskAnimRaf = requestAnimationFrame(step);
        else { deskAnimRaf = 0; applyDeskPx(target); setDeskBusy(false); }
      };
      deskAnimRaf = requestAnimationFrame(step);
    }
    function updateHandleAria(mode) {
      const h = root.querySelector('.desk-handle'); if (!h) return;
      h.setAttribute('aria-valuenow', String(Math.max(0, PS.PANEL_MODES.indexOf(mode))));
      h.setAttribute('aria-valuetext', mode === 'collapsed' ? '收起' : mode === 'operate' ? '操作' : '阅读');
    }
    function syncDeskLayout(animate = true) {
      if (!splitNow || !root.classList.contains('is-open') || !root.classList.contains('is-desk')) { lastDeskMode = null; return; }
      if (deskDrag) return;
      const s = store.snapshot(), mode = activePanelMode(s);
      root.dataset.panel = mode; updateHandleAria(mode);
      if (mode === 'read') root.querySelector('.desk-read')?._ensure?.();
      if (deskAnimRaf && lastDeskMode === mode) return;
      const target = modeTargetPx(mode);
      if (lastDeskMode === null || lastDeskMode === mode) {
        lastDeskMode = mode;
        if (!deskAnimRaf) { applyDeskPx(target, mode); setDeskBusy(false); }
      } else {
        lastDeskMode = mode;
        if (animate) animateDesk(target, currentDeskPx()); else { applyDeskPx(target, mode); setDeskBusy(false); }
      }
    }
    function commitPanel(mode) {
      if (!PS.PANEL_MODES.includes(mode)) return;
      if (mode === 'read' && store.get('place') === 'front' && !asked) mode = 'operate';
      if (mode === 'read' && !root.querySelector('.desk-more')) mode = 'operate';
      if (mode === 'read') {
        const cur = activePanelMode();
        const restore = cur === 'read' ? (store.get('panelReturn') || 'operate') : cur;
        store.set({ panel: 'read', panelReturn: restore });
      } else {
        panelPref = mode; PS.writePanelPref(storage, mode);
        if (!store.set({ panel: mode, panelReturn: mode })) syncDeskLayout(false);
      }
    }
    const goRead = () => commitPanel('read');
    const goBackFromRead = () => commitPanel(store.get('panelReturn') || 'operate');

    function bindHandle(handle) {
      handle.addEventListener('pointerdown', e => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        e.preventDefault(); e.stopPropagation();
        try { handle.setPointerCapture(e.pointerId); } catch {}
        deskDrag = { id: e.pointerId, startY: e.clientY, startH: currentDeskPx(), moved: false, startMode: activePanelMode() };
        if (deskAnimRaf) { cancelAnimationFrame(deskAnimRaf); deskAnimRaf = 0; }
        setDeskBusy(true);
        handle.classList.add('is-dragging');
      });
      handle.addEventListener('pointermove', e => {
        if (!deskDrag || deskDrag.id !== e.pointerId) return;
        e.preventDefault();
        const dy = deskDrag.startY - e.clientY;
        if (!deskDrag.moved && Math.abs(dy) < 4) return;
        deskDrag.moved = true;
        const maxH = PS.panelHeight({ mode: 'read', height: innerHeight });
        const h = Math.min(maxH, Math.max(PS.PANEL_COLLAPSED, deskDrag.startH + dy));
        applyDeskPx(h);
        handle.setAttribute('aria-valuetext', `${Math.round(h)} 像素`);
      });
      const finish = e => {
        if (!deskDrag || deskDrag.id !== e.pointerId) return;
        const d = deskDrag; deskDrag = null; handle.classList.remove('is-dragging');
        try { handle.releasePointerCapture(e.pointerId); } catch {}
        if (e.type === 'pointercancel') { const m = activePanelMode(); applyDeskPx(modeTargetPx(m), m); setDeskBusy(false); return; }
        if (!d.moved) {
          const cur = d.startMode;
          commitPanel(cur === 'collapsed' ? 'operate' : cur === 'read' ? 'operate' : 'collapsed');
          return;
        }
        const h = currentDeskPx(), opts = [['collapsed', PS.PANEL_COLLAPSED], ['operate', measureOperatePx()], ['read', PS.panelHeight({ mode: 'read', height: innerHeight })]];
        let best = opts[0], bd = Math.abs(h - opts[0][1]);
        for (const o of opts.slice(1)) { const d2 = Math.abs(h - o[1]); if (d2 < bd) { bd = d2; best = o; } }
        commitPanel(best[0]);
      };
      handle.addEventListener('pointerup', finish);
      handle.addEventListener('pointercancel', finish);
      handle.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const cur = activePanelMode();
        let nextMode = null;
        if (e.key === 'ArrowUp') nextMode = cur === 'collapsed' ? 'operate' : 'read';
        else if (e.key === 'ArrowDown') nextMode = cur === 'read' ? 'operate' : 'collapsed';
        else if (e.key === 'Enter' || e.key === ' ') nextMode = cur === 'collapsed' ? 'operate' : cur === 'read' ? 'operate' : 'collapsed';
        else if (e.key === 'Home') nextMode = 'collapsed';
        else if (e.key === 'End') nextMode = 'read';
        if (!nextMode) return;
        e.preventDefault(); e.stopPropagation(); commitPanel(nextMode);
      });
    }

    function deskHead(main, no, title) {
      const head = el('header', null, main, 'desk-head');
      const id = el('div', null, head, 'desk-id');
      if (no) el('span', no, id, 'desk-no');
      el('h2', title, id, 'desk-title');
      return head;
    }
    function deskRead(read, title, build) {
      read.replaceChildren();
      const head = el('header', null, read, 'desk-read-head');
      el('h2', title, head, 'desk-read-title');
      const back = btn('← 返回操作', head, goBackFromRead, 'desk-back');
      const body = el('div', null, read, 'desk-read-body');
      let built = false;
      read._ensure = () => { if (!built) { built = true; build(body); } };
      return { head, body, back };
    }
    function deskSentence(main, text) {
      const p = el('p', null, main, 'desk-sentence');
      el('span', text, p, 'desk-sentence-txt');
      const live = el('b', '', p, 'desk-live');
      return live;
    }
    function deskMore(main) {
      const row = el('div', null, main, 'desk-more-row');
      const more = btn('再深入一点 ↓', row, () => { root.querySelector('.desk-read')?._ensure?.(); goRead(); }, 'desk-more');
      return { row, more };
    }
    function deskCollapsed(main, label, fn) {
      const b = btn(label, main, fn, 'desk-primary desk-collapsed-only');
      return b;
    }

    // ── each station's single control ─────────────────────────────────────────────────────────────
    function deskIsles(main, read) {
      const p = PS.byId('isles');
      deskHead(main, p.no, p.label);
      const live = deskSentence(main, '素数的间隔忽宽忽窄，没有固定公式。');
      const ctl = el('div', null, main, 'desk-controls desk-isles');
      const step = d => { const cur = Math.max(0, STEPS.indexOf(store.get('isle'))); const n = STEPS[(cur + d + STEPS.length) % STEPS.length]; services.go('isles', { isle: n, keepNote: true }); };
      btn('← 上一级', ctl, () => step(-1), 'desk-step');
      const ruler = el('div', null, ctl, 'isle-ruler'); ruler.tabIndex = 0; ruler.setAttribute('role', 'slider'); ruler.setAttribute('aria-label', '素数尺：拖动或点击刻度，上屏飞到那座岛');
      ruler.setAttribute('aria-valuemin', '0'); ruler.setAttribute('aria-valuemax', String(STEPS.length - 1));
      const xOf = x => ((x - 2) / 57) * 100;
      const tickEls = STEPS.map(x => { const t = el('span', null, ruler, 'isle-tick' + (POWERS[x] ? ' is-power' : '')); t.style.left = `${xOf(x)}%`; el('i', null, t, 'isle-tick-mark'); return t; });
      for (const x of [2, 19, 43, 59]) { const lab = el('span', String(x), ruler, 'isle-tick-label'); lab.style.left = `${xOf(x)}%`; }
      const lamp = el('span', null, ruler, 'isle-lamp'); lamp.setAttribute('aria-hidden', 'true');
      const count = el('span', '', ruler, 'isle-count');
      btn('下一级 →', ctl, () => step(1), 'desk-step is-primary');
      const collapsed = deskCollapsed(main, '下一级 →', () => step(1));
      deskMore(main);
      const pick = e => { const r = ruler.getBoundingClientRect(); if (!r.width) return; const posX = 2 + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 57; let best = STEPS[0], bd = 1e9; for (const x of STEPS) { const d = Math.abs(x - posX); if (d < bd) { bd = d; best = x; } } if (best !== store.get('isle')) services.go('isles', { isle: best, keepNote: true }); };
      ruler.addEventListener('pointerdown', e => {
        e.preventDefault(); try { ruler.setPointerCapture(e.pointerId); } catch {}
        pick(e);
        const move = ev => pick(ev), up = () => { ruler.removeEventListener('pointermove', move); ruler.removeEventListener('pointerup', up); ruler.removeEventListener('pointercancel', up); };
        ruler.addEventListener('pointermove', move); ruler.addEventListener('pointerup', up); ruler.addEventListener('pointercancel', up);
      });
      ruler.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); step(e.key === 'ArrowLeft' ? -1 : 1); } });
      const { body } = deskRead(read, `01 ${p.label} · 再深入一点`, n => {
        el('p', '每遇到素数就升一级，但相邻间隔忽宽忽窄，没有固定公式。素数的幂（如 4 = 2²、25 = 5²）也会抬高一级。', n, 'wn-fine');
        const guardian = el('details', null, n, 'wn-deep'); el('summary', '试试你的数字：找守护素数', guardian);
        const g = el('div', null, guardian, 'wn-inner');
        const f = el('form', null, g, 'wn-row');
        const luckyInput = el('input', null, f, 'wn-num'); luckyInput.type = 'text'; luckyInput.inputMode = 'numeric'; luckyInput.maxLength = 12; luckyInput.placeholder = '生日或幸运数字'; luckyInput.setAttribute('aria-label', '输入生日或幸运数字');
        const go = btn('点亮', f, () => {}, 'wn-main'); go.type = 'submit';
        f.addEventListener('submit', ev => { ev.preventDefault(); services.guardian(luckyInput.value); luckyInput.blur(); });
        const presets = el('div', null, g, 'wn-acts'); presets.style.margin = '4px 0 6px';
        btn('17（眼前石阶）', presets, () => services.guardian('17'), 'wn-quiet');
        btn('2026（远方灯塔）', presets, () => services.guardian('2026'), 'wn-quiet');
        const luckyBig = el('p', '', g, 'wn-big'), luckySay = el('p', '', g, 'wn-say');
        const paintLucky = s => {
          if (document.activeElement !== luckyInput) luckyInput.value = String(s.lucky);
          const r = services.analyze(s.lucky), p2 = r.nearestPrime;
          luckyBig.textContent = r.isPrime ? `${r.n} 是素数` : `${r.n} = ${r.factorExpr}`;
          luckySay.textContent = p2 <= 59 ? `守护素数 ${p2}，就是城里的那座岛。` : `守护素数 ${p2}${r.delta ? `，相差 ${r.delta}` : ''}。它远在画面之外，所以在石阶延伸的方向亮起一座灯塔；灯塔的位置是艺术处理。`;
        };
        paintLucky(store.snapshot());
        el('p', '夜空是乌兰螺旋：从 1 数到 2,500，一圈圈向外绕，素数亮成金星。斜纹是真的，原因至今没有完全弄清。', n, 'wn-fine');
        el('p', '城里还有一口“对数之钟”：光以 ln x 的匀速扫过石阶，每到一个素数的幂就敲一下。2、4、8、16、32 间隔完全相等，3、9、27 也是。', n, 'wn-fine');
        link(n, '书与续做指南在教室书架上 →', () => services.go('room', { inside: true, keepNote: true }));
        n._paintLucky = paintLucky;
      });
      let lastIsle = -1;
      return s => {
        if (s.isle !== lastIsle) {
          lastIsle = s.isle;
          const info = stepInfo(s.isle), idx = Math.max(0, STEPS.indexOf(s.isle));
          lamp.style.left = `${xOf(s.isle)}%`;
          count.style.left = `${Math.min(90, Math.max(10, xOf(s.isle)))}%`;
          count.textContent = `${idx + 1} / ${STEPS.length}`;
          live.textContent = info.title;
          ruler.setAttribute('aria-valuenow', String(idx));
          ruler.setAttribute('aria-valuetext', info.title);
          tickEls.forEach((t, i) => t.classList.toggle('is-current', i === idx));
        }
        if (s.lucky) body._paintLucky?.(s);
      };
    }

    function deskWaves(main, read) {
      const p = PS.byId('waves');
      deskHead(main, p.no, p.label);
      const live = deskSentence(main, '把波一道道叠上去，坡就折成了台阶。');
      const ctl = el('div', null, main, 'desk-controls desk-waves');
      const strip = el('div', null, ctl, 'wave-strip'); strip.tabIndex = 0; strip.setAttribute('role', 'slider');
      strip.setAttribute('aria-label', '已叠加的波浪数量：左右拖动'); strip.setAttribute('aria-valuemin', '0'); strip.setAttribute('aria-valuemax', '100');
      const NS = 'http:' + '//www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', '0 0 600 110'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('aria-hidden', 'true'); strip.append(svg);
      const yv = [...exact].sort((a, b) => a - b), yLo = yv[Math.floor(yv.length * 0.02)] - 2, yHi = yv[Math.floor(yv.length * 0.98)] + 2;
      const sx = x => ((x - 2) / 58) * 600, sy = v => 104 - ((v - yLo) / (yHi - yLo)) * 96;
      // The real staircase ψ(x): one riser at every prime power up to 60.
      let psi = 0, stair = `M ${sx(2).toFixed(1)} ${sy(0).toFixed(1)}`;
      for (let m = 2; m < 60; m++) { let q = m, f = 2; while (q % f) f++; while (q % f === 0) q /= f; if (q !== 1) continue; stair += ` L ${sx(m).toFixed(1)} ${sy(psi).toFixed(1)} L ${sx(m).toFixed(1)} ${sy(psi + Math.log(f)).toFixed(1)}`; psi += Math.log(f); }
      stair += ` L ${sx(60).toFixed(1)} ${sy(psi).toFixed(1)}`;
      const mk = (cls, attrs = {}) => { const n = document.createElementNS(NS, cls); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v)); svg.append(n); return n; };
      const grid = mk('line', { x1: 0, y1: 104, x2: 600, y2: 104, class: 'wave-base' });
      const stairPath = mk('path', { d: stair, class: 'wave-stair' });
      const wavePath = mk('path', { d: '', class: 'wave-curve' });
      const dot = mk('circle', { r: 3.4, cx: 0, cy: 0, class: 'wave-dot' });
      const play = btn('从零叠一遍', ctl, () => services.play?.(true), 'desk-primary-inline');
      deskCollapsed(main, '从零叠一遍', () => services.play?.(true));
      deskMore(main);
      const frac = e => { const r = strip.getBoundingClientRect(); return Math.min(1, Math.max(0, (e.clientX - r.left) / Math.max(1, r.width))); };
      const setW = f => { const k = Math.round(f * 100); if (k !== store.get('waves')) store.set({ waves: k }); };
      strip.addEventListener('pointerdown', e => { e.preventDefault(); try { strip.setPointerCapture(e.pointerId); } catch {} setW(frac(e)); const move = ev => setW(frac(ev)), up = () => { strip.removeEventListener('pointermove', move); strip.removeEventListener('pointerup', up); strip.removeEventListener('pointercancel', up); }; strip.addEventListener('pointermove', move); strip.addEventListener('pointerup', up); strip.addEventListener('pointercancel', up); });
      strip.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); store.set({ waves: Math.min(100, Math.max(0, store.get('waves') + (e.key === 'ArrowRight' ? 1 : -1))) }); } });
      let lastK = -1, drawCache = new Map();
      const draw = k => {
        if (drawCache.has(k)) return drawCache.get(k);
        const res = explorable.computeExplicitPsi(xs, gammas, k), vals = res.approx ?? res.psi ?? res;
        let d = ''; for (let i = 0; i < xs.length; i++) d += `${i ? ' L ' : 'M '}${sx(xs[i]).toFixed(1)} ${sy(vals[i]).toFixed(1)}`;
        const out = { d, rmse: explorable.computeRmse(vals, exact) };
        if (drawCache.size > 400) drawCache.clear(); drawCache.set(k, out); return out;
      };
      const { body } = deskRead(read, `02 ${p.label} · 再深入一点`, n => {
        explorable.renderPrimeWaveLab(n, { data, compact: true, initialMaxX: 60, ...waveLab() });
        el('p', '堤道、岛顶石块和这张图用的是同一个公式、同一组 100 个零点。桥的展开倍率统一是艺术处理，波形不变。', n, 'wn-fine');
        link(n, '查看前 100 个零点与素数表 →', () => services.openItem('lab:zero-table'));
      });
      return s => {
        const k = s.waves;
        if (k !== lastK) {
          lastK = k;
          const out = draw(k);
          wavePath.setAttribute('d', out.d);
          strip.setAttribute('aria-valuenow', String(k)); strip.setAttribute('aria-valuetext', `已叠加 ${k} 道波`);
          live.textContent = k === 0 ? '还没有波：只剩一条平滑的坡道。' : `已叠 ${k}/100 · 平均相差 ${out.rmse.toFixed(2)}`;
          const xsIdx = Math.min(xs.length - 1, Math.round((k / 100) * (xs.length - 1)));
          dot.setAttribute('cx', sx(xs[xsIdx]).toFixed(1)); dot.setAttribute('cy', sy(explorable.computeExplicitPsi([xs[xsIdx]], gammas, k).approx?.[0] ?? 0).toFixed(1));
        }
        if (s.waves >= 100) play.textContent = '从零叠一遍';
      };
    }

    function deskLamps(main, read) {
      const p = PS.byId('lamps');
      const DEFAULT_MSG = '他猜：所有这样的灯，都在同一条直线上。';
      const PEEK_MSG = '沿线找到再多灯，也回答不了「线外有没有」——去 04 红线。';
      deskHead(main, p.no, p.label);
      const live = deskSentence(main, DEFAULT_MSG);
      const sentenceTxt = live.parentElement?.querySelector('.desk-sentence-txt');
      const ctl = el('div', null, main, 'desk-controls desk-lamps');
      const rail = el('div', null, ctl, 'lamp-rail'); rail.tabIndex = 0; rail.setAttribute('role', 'slider'); rail.setAttribute('aria-label', '一百盏灯：按真实高度排开，拖动选择一盏'); rail.setAttribute('aria-valuemin', '1'); rail.setAttribute('aria-valuemax', '100');
      el('span', null, rail, 'lamp-redline');
      const gMin = gammas[0], gMax = gammas[gammas.length - 1];
      const pips = gammas.map((g, i) => { const d = el('span', null, rail, 'lamp-pip'); d.style.left = `${(i / (gammas.length - 1)) * 100}%`; d.style.bottom = `${6 + ((g - gMin) / (gMax - gMin)) * 74}%`; return d; });
      const lit = el('span', null, rail, 'lamp-lit'); lit.setAttribute('aria-hidden', 'true');
      let peeked = false;
      const syncPeekUi = () => {
        if (sentenceTxt) sentenceTxt.textContent = peeked ? PEEK_MSG : DEFAULT_MSG;
        peekBtn.textContent = peeked ? '再看一次' : '往旁边看看';
        peekBtn.setAttribute('aria-pressed', String(peeked));
        collapsed.textContent = peeked ? '再看一次' : '往旁边看看';
      };
      const doPeek = () => { peeked = true; syncPeekUi(); services.peekSide?.(); };
      const peekBtn = btn('往旁边看看', ctl, doPeek, 'desk-primary-inline');
      peekBtn.setAttribute('aria-pressed', 'false');
      const collapsed = deskCollapsed(main, '往旁边看看', doPeek);
      deskMore(main);
      const pick = e => { const r = rail.getBoundingClientRect(); if (!r.width) return; const n = Math.min(100, Math.max(1, Math.round(((e.clientX - r.left) / r.width) * 99) + 1)); if (peeked) { peeked = false; syncPeekUi(); } if (n !== store.get('zero')) store.set({ zero: n }); };
      rail.addEventListener('pointerdown', e => { e.preventDefault(); try { rail.setPointerCapture(e.pointerId); } catch {} pick(e); const move = ev => pick(ev), up = () => { rail.removeEventListener('pointermove', move); rail.removeEventListener('pointerup', up); rail.removeEventListener('pointercancel', up); }; rail.addEventListener('pointermove', move); rail.addEventListener('pointerup', up); rail.addEventListener('pointercancel', up); });
      rail.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); if (peeked) { peeked = false; syncPeekUi(); } store.set({ zero: Math.min(100, Math.max(1, store.get('zero') + (e.key === 'ArrowRight' ? 1 : -1))) }); } });
      let digBtn = null, spreadBtn = null;
      const syncFoldBtns = s => {
        if (digBtn) { digBtn.textContent = s.digits === 60 ? '精度环：60 位（切回 30 位）' : '精度环：30 位（切到 60 位）'; digBtn.setAttribute('aria-pressed', String(s.digits === 60)); }
        if (spreadBtn) { spreadBtn.textContent = s.spread ? '放回一排灯' : '在 3D 中排开间距珠'; spreadBtn.setAttribute('aria-pressed', String(s.spread)); }
      };
      const { body } = deskRead(read, `03 ${p.label} · 再深入一点`, n => {
        const ctlRow = el('div', null, n, 'wn-acts'); ctlRow.style.marginBottom = '10px';
        digBtn = btn('', ctlRow, () => store.set({ digits: store.get('digits') === 60 ? 30 : 60 }), 'wn-quiet');
        spreadBtn = btn('', ctlRow, () => store.set({ spread: !store.get('spread') }), 'wn-quiet');
        syncFoldBtns(store.snapshot());
        explorable.renderZeroSpacingLab(n, { data, compact: true });
        el('p', '100 个零点由 mpmath.zetazero 给出，它本来就沿 1/2 线寻找，所以这排灯的整齐不是独立验证，更不是证明。光晕大小按残差的对数缩放。', n, 'wn-fine');
        el('p', '前 20 / 40 个零点做过 30 位与 60 位小数精度实验；第 41–100 盏中，这一盏来自预置零点表，所以没有刻度环。本项目没有对它做过同样的精度实验。', n, 'wn-fine');
        link(n, '30 位 / 60 位精度实验 →', () => services.openItem?.('deliverable:experiment:openai-7-8', { mode: 'companion', focusScene: false }));
        link(n, '完整数据表在教室里 →', () => services.openRuns());
      });
      let lastZero = -1;
      return s => {
        syncFoldBtns(s);
        if (s.zero === lastZero) return;
        if (lastZero !== -1 && peeked) { peeked = false; syncPeekUi(); }
        lastZero = s.zero;
        const i = Math.min(gammas.length - 1, Math.max(0, s.zero - 1)), g = gammas[i], norm = (g - gMin) / (gMax - gMin);
        pips.forEach((d, j) => d.classList.toggle('is-current', j === i));
        lit.style.left = `${(i / (gammas.length - 1)) * 100}%`;
        lit.style.bottom = `${6 + norm * 74}%`;
        rail.setAttribute('aria-valuenow', String(s.zero));
        rail.setAttribute('aria-valuetext', `第 ${s.zero} 盏，高度 ${g.toFixed(2)}`);
        live.textContent = `第 ${s.zero} 盏 · 高度 ${g.toFixed(2)}`;
      };
    }

    function deskSea(main, read) {
      const p = PS.byId('sea');
      deskHead(main, p.no, p.label);
      const live = deskSentence(main, '把这盏灯从红线上横向拉开，石阶会跟着变形。');
      const ctl = el('div', null, main, 'desk-controls desk-sea');
      const track = el('div', null, ctl, 'sea-track'); track.tabIndex = 0; track.setAttribute('role', 'slider'); track.setAttribute('aria-label', '把一盏灯从红线上横向拉开'); track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', '100');
      el('span', '1/2 线', track, 'sea-line-label');
      el('span', null, track, 'sea-redline');
      const lamp = el('span', null, track, 'sea-lamp'); lamp.setAttribute('aria-hidden', 'true');
      const tag = el('span', '假设演示', ctl, 'desk-mock');
      const toggle = () => store.set({ detune: store.get('detune') > 0 ? 0 : 100 });
      const mainBtn = btn('把它放回红线', ctl, toggle, 'desk-primary-inline');
      const collapsed = deskCollapsed(main, '把灯拉离红线', () => store.set({ detune: 60 }));
      deskMore(main);
      const frac = e => { const r = track.getBoundingClientRect(); if (!r.width) return 0; const lineX = r.left + r.width * 0.12; return Math.min(1, Math.max(0, (e.clientX - lineX) / (r.width * 0.8))); };
      const setD = f => { const v = Math.round(f * 100); if (v !== store.get('detune')) store.set({ detune: v }); };
      track.addEventListener('pointerdown', e => { e.preventDefault(); try { track.setPointerCapture(e.pointerId); } catch {} setD(frac(e)); const move = ev => setD(frac(ev)), up = () => { track.removeEventListener('pointermove', move); track.removeEventListener('pointerup', up); track.removeEventListener('pointercancel', up); }; track.addEventListener('pointermove', move); track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up); });
      track.addEventListener('dblclick', () => store.set({ detune: 0 }));
      track.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); store.set({ detune: Math.min(100, Math.max(0, store.get('detune') + (e.key === 'ArrowRight' ? 5 : -5))) }); } });
      const { body } = deskRead(read, `04 ${p.label} · 再深入一点`, n => {
        el('p', '这是纯假设演示：真实的零点左右成对，所以推偏一盏，对称的另一边也会多出一盏；被推偏的那一项会按 x 的更高次方增长，所以石阶越往右变形越大。', n, 'wn-fine');
        const eraSeg = seg(n, '帷幕年代', [['1896', '1896 边界'], ['2026', '2026 · >7/8']], era => store.set({ era }));
        eraSeg(store.get('era'));
        el('p', `7/8 的帷幕是外部进展：${CLAIM}`, n, 'wn-fine');
        link(n, '7/8 与 2026 在教室第 5 块黑板 →', () => services.openStory('board:2026'));
        link(n, '来源与证明材料在教室里 →', () => services.openTruth());
      });
      let lastDet = -1;
      return s => {
        const d = s.detune;
        if (d === lastDet) return;
        lastDet = d;
        const f = d / 100;
        lamp.style.left = `${12 + f * 80}%`;
        track.setAttribute('aria-valuenow', String(d));
        track.setAttribute('aria-valuetext', d ? `已拉开 ${d}%` : '灯在红线上');
        mainBtn.textContent = d > 0 ? '把它放回红线' : '把灯拉离红线';
        mainBtn.setAttribute('aria-pressed', String(d > 0));
        collapsed.textContent = d > 0 ? '把它放回红线' : '把灯拉离红线';
        collapsed.onclick = d > 0 ? () => store.set({ detune: 0 }) : () => store.set({ detune: 60 });
        live.textContent = d > 0 ? MOCK : '';
      };
    }

    function deskFront(main, read) {
      deskHead(main, '', '五站全景');
      const live = deskSentence(main, '按五站从头走一遍，或直接进教室看黑板与实验。');
      live.textContent = '';
      const ctl = el('div', null, main, 'desk-controls desk-route');
      const line = el('div', null, ctl, 'route-line');
      PS.STATIONS.forEach(st => {
        const b = btn('', line, () => services.go(st.id), 'route-stop');
        el('i', null, b, 'route-dot');
        const t = el('span', null, b, 'route-txt');
        el('b', `${st.no} ${st.label}`, t, 'route-name');
        el('small', st.question, t, 'route-q');
      });
      const moreRow = el('div', null, main, 'desk-more-row');
      btn('直接进 05 教室 →', moreRow, () => services.go('room', { inside: true, keepNote: true }), 'desk-primary-inline desk-room-enter');
      const acts = el('div', null, main, 'desk-collapsed-acts desk-collapsed-only');
      btn('从台阶开始', acts, () => services.go('isles'), 'desk-primary');
      btn('进教室', acts, () => services.go('room', { inside: true, keepNote: true }), 'desk-step');
      return () => {};
    }

    function buildRoomDesk(main, read, roomHost) {
      const p = PS.byId('room');
      const boards = (services.boards?.() || []).filter(c => /^board:/.test(c.id));
      const boardById = new Map(boards.map(c => [c.id, c]));
      deskHead(main, p.no, p.label);
      const live = deskSentence(main, '他没有等到答案。后来的人，在这样的房间里接着找。');
      const ctl = el('div', null, main, 'desk-controls desk-room');
      const tabs = el('div', null, ctl, 'room-tabs'); tabs.setAttribute('role', 'tablist'); tabs.setAttribute('aria-label', '教室分区');
      const zoneBtns = PS.ZONES.map(z => { const b = btn(z.label, tabs, () => chooseZone(z.id), 'room-tab'); b.dataset.zone = z.id; b.setAttribute('role', 'tab'); return b; });
      const thumbs = el('div', null, ctl, 'board-thumbs');
      const thumbBtns = boards.map(ch => { const b = btn('', thumbs, () => chooseCard('board', ch.id), 'board-thumb'); b.dataset.card = ch.id; el('b', ch.eyebrow || '', b, 'board-thumb-no'); el('span', ch.title || '', b, 'board-thumb-t'); return b; });
      const list = el('div', null, ctl, 'room-list');
      const paper = el('article', null, main, 'room-paper');
      const eye = el('span', '', paper, 'room-paper-eye'), title = el('h3', '', paper, 'room-paper-title'), bodyP = el('p', '', paper, 'room-paper-body');
      const paperBtn = btn('', paper, () => {}, 'wn-quiet room-paper-act');
      deskCollapsed(main, roomHost ? '看这块黑板' : '从高窗飞进去', () => { if (!roomHost) services.go('room', { inside: true, keepNote: true }); else services.setRoomZone?.(store.get('zone') || 'board'); });
      const moreRow = deskMore(main);
      if (!roomHost) { const enter = btn('从高窗飞进去', moreRow.row, () => services.go('room', { inside: true, keepNote: true }), 'desk-primary-inline desk-room-enter'); moreRow.row.insertBefore(enter, moreRow.more); }
      let litems = [];
      function chooseZone(zone) { store.set({ zone }); if (store.get('host') === 'classroom') services.setRoomZone?.(zone); }
      function chooseCard(zone, id) {
        const cur = store.snapshot();
        store.set({ zone, board: id });
        if (store.get('host') === 'classroom') {
          if (cur.zone !== zone) services.setRoomZone?.(zone);
          if (zone === 'board') services.focusBoard?.(id);
        } else if (zone === 'board') services.go('room', { inside: true, keepNote: true });
      }
      function activeItem(s) {
        if (s.zone === 'board') { const ch = boardById.get(s.board); return ch || boards[0] || null; }
        const arr = s.zone === 'bench' ? BENCH : SHELF;
        return arr.find(x => x.id === s.board) || arr[0];
      }
      const { body: readBody } = deskRead(read, `05 ${p.label} · 再深入一点`, n => {
        const a = el('p', '', n, 'wn-fine'), b = el('p', '', n, 'wn-fine'), c = el('p', '', n, 'wn-fine');
        link(n, '7/8 与 2026 在教室第 5 块黑板 →', () => services.openStory('board:2026'));
        link(n, '来源与证明材料在教室里 →', () => services.openTruth());
        link(n, '书与续做指南在教室书架上 →', () => { store.set({ zone: 'shelf' }); services.setRoomZone?.('shelf'); goBackFromRead(); });
        n._sync = (s) => { const it = activeItem(s); a.textContent = it ? `${it.eyebrow ? it.eyebrow + ' · ' : ''}${it.title || it.label || ''}` : ''; b.textContent = it?.body || ''; c.textContent = it?.footer ? `${it.footer}。` : ''; };
      });
      let lastKey = '';
      return s => {
        const zone = s.zone;
        zoneBtns.forEach(b => { const on = b.dataset.zone === zone; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-selected', String(on)); });
        const item = activeItem(s);
        thumbs.hidden = zone !== 'board';
        list.hidden = zone === 'board';
        if (zone !== 'board') {
          const arr = zone === 'bench' ? BENCH : SHELF, sig = zone + ':' + arr.map(x => x.id).join(',');
          if (sig !== list.dataset.sig) {
            list.dataset.sig = sig; list.replaceChildren();
            litems = arr.map(x => { const b = btn('', list, () => chooseCard(zone, x.id), 'room-item'); el('b', x.label, b, 'room-item-t'); el('small', x.q, b, 'room-item-q'); b.dataset.card = x.id; return b; });
          }
        }
        if (zone === 'board') thumbBtns.forEach(b => b.classList.toggle('is-current', b.dataset.card === s.board));
        else litems.forEach(b => b.classList.toggle('is-current', b.dataset.card === (item?.id || '')));
        const key = zone + ':' + (item?.id || '');
        if (key !== lastKey) {
          lastKey = key;
          eye.textContent = item?.eyebrow || (zone === 'bench' ? '实验台' : '书架');
          title.textContent = item?.title || item?.label || '';
          bodyP.textContent = item?.body || '';
          if (item?.action) { paperBtn.hidden = false; paperBtn.textContent = item.action + ' ↗'; paperBtn.onclick = () => { if (item.id === 'story:continue') { store.set({ zone: 'shelf' }); services.setRoomZone?.('shelf'); } else if (item.id.startsWith('story:')) services.openStory?.(item.id); else services.openItem?.(item.id, { mode: 'companion', focusScene: false }); }; }
          else paperBtn.hidden = true;
        }
        readBody._sync?.(s);
      };
    }

    function buildDeskAnswer(main, read) {
      const kind = asked.kind, [name, plain, deep] = WHAT[kind], extra = kind === 'isle' && asked.isle ? ` · ${asked.isle}` : kind === 'lamp' && asked.zero ? ` · 第 ${asked.zero} 盏` : kind === 'guardian' && asked.number ? ` · ${asked.number}` : '';
      deskHead(main, '', name + extra);
      const live = deskSentence(main, plain);
      live.textContent = '';
      const ctl = el('div', null, main, 'desk-controls desk-answer');
      const acts = el('div', null, ctl, 'wn-acts');
      const sc = SCENE_OF[kind];
      if (asked.go) btn('走过去看', acts, () => { const go = asked.go; asked = null; go(); }, 'desk-primary-inline');
      if (sc !== null) btn('听这一段故事', acts, () => services.tell(sc), 'wn-quiet');
      btn('回到这里的笔记', acts, () => { asked = null; brief = false; render(true); }, 'wn-quiet');
      deskRead(read, name + extra, n => { el('p', deep, n, 'wn-fine'); if (kind === 'eclipse') el('p', '日食和石阶、灯盏不在同一把尺上，它的位置是艺术处理。', n, 'wn-fine'); });
      deskMore(main);
      return () => {};
    }

    const DESK = { waves: deskWaves, sea: deskSea, lamps: deskLamps, isles: deskIsles, room: (main, read) => buildRoomDesk(main, read, false), front: deskFront };

    function buildDesk(s, { roomHost }) {
      root.replaceChildren();
      root.scrollTop = 0;
      root.classList.toggle('is-arriving', Boolean(s.travelling));
      const handle = el('div', null, root, 'desk-handle');
      handle.tabIndex = 0; handle.setAttribute('role', 'separator'); handle.setAttribute('aria-orientation', 'horizontal');
      handle.setAttribute('aria-label', '调整下屏高度：拖动，或在收起与操作之间切换'); handle.setAttribute('aria-valuemin', '0'); handle.setAttribute('aria-valuemax', '2');
      const main = el('div', null, root, 'desk-main');
      const read = el('section', null, root, 'desk-read'); read.setAttribute('aria-label', '再深入一点');
      if (asked) refresh = buildDeskAnswer(main, read);
      else if (roomHost) refresh = buildRoomDesk(main, read, true);
      else refresh = (DESK[s.place] || DESK.front)(main, read);
      // fixed quiet icons: listen + sound, with visible names on hover/focus and for screen readers
      const quiet = el('div', null, root, 'desk-quiet');
      const placeId = roomHost ? 'room' : s.place;
      const hear = btn('▶', quiet, () => services.tell(PS.storyOfPlace(placeId)), 'desk-ico');
      hear.title = `听这一段 · ${PS.byId(placeId).label}`; hear.setAttribute('aria-label', hear.title);
      const snd = btn('♪', quiet, () => { store.set({ sound: !store.get('sound') }); if (store.get('sound')) services.tone(store.get('zero')); }, 'desk-ico desk-snd');
      const sndPaint = st => { snd.setAttribute('aria-pressed', String(st.sound)); snd.classList.toggle('is-on', st.sound); snd.title = st.sound ? '声音 · 开（点击静音）' : '声音 · 关（点击开启交互音效）'; snd.setAttribute('aria-label', st.sound ? '声音 · 开' : '声音 · 关'); };
      sndPaint(s);
      const next = PS.nextPlace(placeId);
      if (next) { const np = PS.byId(next); const go = btn(`下一站：${np.label} →`, root, () => { asked = null; services.go(next, { keepNote: true }); }, 'desk-next'); go.dataset.place = next; }
      bindHandle(handle);
      const baseRefresh = refresh;
      refresh = st => { baseRefresh(st); sndPaint(st); };
    }

    // ── paper on, paper off; in half-screen split mode the canvas owns the top pane above the desk ──
    function syncSplit(open) {
      const splitOn = Boolean(open && splitNow);
      document.body.classList.toggle('world-split', splitOn);
      const sig = `${splitNow ? 1 : 0}:${splitOn ? 1 : 0}`;
      if (sig !== lastSplitSig) {
        lastSplitSig = sig;
        if (splitOn !== lastSplit || splitNow) services.onSplitChange?.(splitOn);
        lastSplit = splitOn;
      }
      return splitOn;
    }
    function layout() {
      clearTimeout(layoutTimer); layoutTimer = setTimeout(() => {
        if (splitNow) { measureStageTop(); return services.shift(0, 0); }
        const on = !root.hidden && root.classList.contains('is-open') && store.inWorld(); syncSplit(on);
        if (!on) return services.shift(0, 0);
        const W = innerWidth, r = root.getBoundingClientRect(); services.shift(Math.min(0.42, (r.width + 24) / W), 0);
      }, 30);
    }
    function render(force = false) {
      const prevSplit = splitNow;
      splitNow = PS.splitFor(innerWidth, document.body.classList.contains('is-split'));
      document.body.classList.toggle('is-split', splitNow);
      document.documentElement.classList.toggle('is-split', splitNow);
      if (prevSplit !== splitNow) force = true;
      const s = store.snapshot(), split = splitNow, world = s.host === 'critical' && s.inside === null, roomHost = s.host === 'classroom';
      const open = split ? ((world || roomHost) && s.story < 0) : (world && s.note && s.story < 0 && !s.travelling);
      lastDeskOpen = Boolean(split && open);
      if (split && open) {
        root.classList.add('is-desk');
        const id = asked ? `?${asked.kind}` : roomHost ? `room:${s.zone}` : s.place;
        const key = `d:${roomHost ? 'c' : 'w'}:${id}`;
        measureStageTop();
        if (force || shown !== key) { shown = key; buildDesk(s, { roomHost }); root.scrollTop = 0; }
        root.classList.remove('is-brief');
        if (!s.travelling) root.classList.remove('is-arriving');
        refresh(s);
        root.dataset.room = roomHost ? '1' : '0';
        root.dataset.kind = (roomHost || s.place === 'room') ? 'room' : 'place';
        root.hidden = false; root.classList.add('is-open'); root.setAttribute('aria-hidden', 'false'); root.inert = false;
        syncSplit(true);
        root.dataset.travelling = String(Boolean(s.travelling));
        syncDeskLayout(true);
        tab.hidden = true;
        return;
      }
      // wide (≥1040px) behaviour, or a closed desk
      if (split) { root.classList.remove('is-desk'); root.hidden = false; root.classList.toggle('is-open', false); root.setAttribute('aria-hidden', 'true'); root.inert = true; syncSplit(open); lastDeskMode = null; tab.hidden = true; return; }
      root.classList.remove('is-desk');
      lastDeskMode = null;
      const id = asked ? `?${asked.kind}` : s.place;
      if (open && (force || shown !== id)) { shown = id; refresh = asked ? answer() : NOTES[s.place](); root.scrollTop = 0; }
      root.classList.remove('is-brief'); if (open) refresh(s); if (!open) shown = null;
      syncSplit(open);
      root.hidden = false; root.classList.toggle('is-open', open); root.setAttribute('aria-hidden', String(!open)); root.inert = !open;
      const p = PS.byId(s.place);
      const tabOn = world && s.settled && !s.note && !s.travelling && s.story < 0; tab.hidden = !tabOn; if (tabOn) { tab.querySelector('span').textContent = s.place === 'front' ? '从这里开始' : '田野笔记'; tab.querySelector('b').textContent = s.place === 'front' ? '自己走走看' : `${p.no} ${p.label}`; }
      layout();
    }
    tab.addEventListener('click', () => { asked = null; brief = false; store.set({ note: true }); });
    root.addEventListener('pointerdown', () => services.hintDone?.(), { passive: true });
    root.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') services.hintDone?.(); });
    let resizeRaf = 0;
    window.addEventListener('resize', () => {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = 0;
        const was = splitNow;
        render();
        if (was && !splitNow && lastDeskOpen) store.set({ note: true });
      });
    });
    // on arrival the paper opens by itself; crossing stations keeps the chosen desk height and control in place
    store.subscribe((s, c) => {
      if ('place' in c) {
        asked = null; brief = false; guardianOpen = false;
        if (s.place !== 'lamps' && store.get('spread')) store.set({ spread: false });
        if (splitNow && s.place === 'front' && store.get('panel') !== 'auto') store.set({ panel: 'auto' });
      }
      if ('note' in c && !s.note && !splitNow) { asked = null; guardianOpen = false; }
      render();
    });
    render();
    return { render, what, layout };
  }
  window.WorldNotes = Object.freeze({ mount, CLAIM, MOCK });
})();
