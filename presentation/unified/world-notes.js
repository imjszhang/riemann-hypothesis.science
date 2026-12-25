/* 田野笔记：世界里唯一的一张纸。走到哪里先说一句人话，再给一个主要操作和一个“再深入一点”；点一样东西，它先回答“这是什么”。
 * Every control writes to the PlaceState store, so the world answers first and the paper only reports it. */
(() => {
  'use strict';
  const CLAIM = 'OpenAI/math 2026 年声明：Re(s) > 7/8 无零点，不含 7/8 这条线。本项目未复核。';
  const MOCK = '纯假设演示：真实的第一零点没有离开过 1/2 线。';

  function mount({ root, tab, store, explorable, data, zeros, precision, services, waveLab = () => ({}) }) {
    const el = (t, text, parent, cls) => { const n = document.createElement(t); if (text !== null && text !== undefined) n.textContent = text; if (cls) n.className = cls; parent?.append(n); return n; };
    const btn = (text, parent, fn, cls) => { const b = el('button', text, parent, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const seg = (parent, label, items, pick) => { const g = el('div', null, parent, 'wn-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); const bs = items.map(([v, t]) => { const b = btn(t, g, () => pick(v)); b.dataset.value = v; return b; }); return v => bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === String(v)))); };
    const gammas = zeros.map(z => z.gamma), xs = Array.from({ length: 240 }, (_, i) => 2.05 + i * 0.241), exact = explorable.computeExactPsi(xs, 60).psi, rms = k => { const v = explorable.computeExplicitPsi(xs, gammas, k); return explorable.computeRmse(v.approx ?? v.psi ?? v, exact); };
    const PS = window.PlaceState, SAY = window.RiemannStory.CHAPTERS, WHAT = window.RiemannStory.WHAT; let refresh = () => {}, shown = null, layoutTimer = 0, asked = null, brief = false;

    function sheet(no, title) {
      root.replaceChildren(); const head = el('header', null, root, 'wn-head'), t = el('div', null, head); el('span', no, t, 'wn-no'); el('h2', title, t); const x = btn('×', head, () => { asked = null; store.set({ note: false }); }, 'wn-x'); x.setAttribute('aria-label', '收起笔记'); return el('div', null, root, 'wn-body');
    }
    /* The fold builds its widget only when opened. Changes made inside it reach the world through the same store. */
    function deeper(body, label, build) { const d = el('details', null, body, 'wn-deep'); el('summary', label, d); const inner = el('div', null, d, 'wn-inner'); d.addEventListener('toggle', () => { if (d.open && !inner.childElementCount) build(inner); layout(); }); return inner; }
    const link = (parent, text, fn) => btn(text, parent, fn, 'wn-link');
    const sound = parent => { const b = btn('', parent, () => { store.set({ sound: !store.get('sound') }); if (store.get('sound')) services.tone(store.get('zero')); }, 'wn-quiet'); return s => { b.textContent = s.sound ? '声音 · 开' : '声音 · 关'; b.setAttribute('aria-pressed', String(s.sound)); }; };

    const NOTES = {
      waves() {
        const b = sheet('01 声波', SAY.waves); el('p', '每盏灯送出一道波。把波一道道加上去，坡就折成了台阶。', b, 'wn-find');
        const row = el('div', null, b, 'wn-row'), r = el('input', null, row, 'wn-range'); r.type = 'range'; r.min = 0; r.max = 100; r.step = 1; r.setAttribute('aria-label', '已叠加的波浪数量'); r.addEventListener('input', () => store.set({ waves: Number(r.value) })); const out = el('output', '', row, 'wn-big');
        const acts = el('div', null, b, 'wn-acts'), play = btn('', acts, () => services.play(), 'wn-main'), snd = sound(acts), say = el('p', '', b, 'wn-say'); let lastK = -1;
        deeper(b, '再深入一点', n => { explorable.renderPrimeWaveLab(n, { data, compact: true, initialMaxX: 60, ...waveLab() }); el('p', '堤道、岛顶石块和这张图用的是同一个公式、同一组 100 个零点。桥的展开倍率统一是艺术处理，波形不变。', n, 'wn-fine'); link(n, '黎曼的讲义在教室里 →', () => services.openStory('story:strip')); });
        return s => { r.value = s.waves; out.textContent = `${s.waves} / 100`; play.textContent = s.waves >= 100 ? '从零重新叠一遍' : '继续叠加'; snd(s); if (s.waves !== lastK) { lastK = s.waves; say.textContent = s.waves === 0 ? '还没有波：只剩一条平滑的坡道。' : `和真正的素数阶梯平均相差 ${rms(s.waves).toFixed(2)}。${s.waves >= 100 ? '差距不会到零：有限道波总会留下一点余波。' : ''}`; } };
      },
      sea() {
        const b = sheet('02 真相', SAY.sea); el('p', '脚下的红线，就是黎曼猜的那条直线。推偏一盏灯，整座石阶都会变形。', b, 'wn-find');
        const push = btn('', b, () => store.set({ detuned: !store.get('detuned') }), 'wn-main'), mock = el('p', '', b, 'wn-say'); el('h3', '7/8 的帷幕：右边没有灯', b); const set = seg(b, '无零点区的年代', PS.ERAS.map(e => [e, e]), v => store.set({ era: v })), year = el('p', '', b, 'wn-say');
        const TEXT = { 1859: '黎曼提出目标：红线右边整片没有零点。这还只是猜想，所以帷幕是断开的。', 1896: '只排除了最右边 σ = 1 这条线本身，向里推进的宽度是零。', 1958: '在 σ = 1 左侧排除了一条窄带，越往高处越窄。这里的宽度是示意。', 2026: CLAIM };
        deeper(b, '再深入一点', n => { explorable.renderZeroFreeTimeline(n, { data, compact: true, onOpenItem: id => services.openItem(id) }); n.addEventListener('click', e => { const m = e.target.closest?.('[data-milestone]'); if (m) store.set({ era: m.dataset.milestone }); }); link(n, '来源与证明材料在教室里 →', () => services.openTruth()); });
        return s => { push.textContent = s.detuned ? '把它放回红线' : '把第一零点推离红线'; push.setAttribute('aria-pressed', String(s.detuned)); mock.textContent = s.detuned ? MOCK : ''; mock.hidden = !s.detuned; set(s.era); year.textContent = TEXT[s.era]; };
      },
      lamps() {
        const b = sheet('03 实验', SAY.lamps); el('p', '从侧面看，灯有远有近。回到正面，它们会合成一颗星。', b, 'wn-find'); const find = el('p', '', b, 'wn-say'), row = el('div', null, b, 'wn-row'), r = el('input', null, row, 'wn-range'); r.type = 'range'; r.min = 1; r.max = 100; r.step = 1; r.setAttribute('aria-label', '选择零点编号'); r.addEventListener('input', () => store.set({ zero: Number(r.value) })); const big = el('output', '', row, 'wn-big');
        const dgWrap = el('div', null, b), dg = seg(dgWrap, '计算精度', [['30', '30 位'], ['60', '60 位']], v => store.set({ digits: Number(v) })), say = el('p', '', b, 'wn-say'), sp = btn('', b, () => store.set({ spread: !store.get('spread') }), 'wn-main'), spSay = el('p', '', b, 'wn-say');
        deeper(b, '再深入一点', n => { explorable.renderZeroSpacingLab(n, { data, compact: true }); el('p', '100 个零点由 mpmath.zetazero 给出，它本来就沿 1/2 线寻找，所以这排灯的整齐不是独立验证，更不是证明。光晕大小按残差的对数缩放。', n, 'wn-fine'); link(n, '完整数据表在教室里 →', () => services.openRuns()); });
        return s => { r.value = s.zero; big.textContent = `第 ${s.zero} 盏`; const own = precision?.[s.zero - 1]; find.textContent = `这盏灯的高度是 ${gammas[s.zero - 1].toFixed(6)}。`; dgWrap.hidden = !own; dg(s.digits); say.textContent = own ? `本项目实际算过这一个（N${s.zero <= 20 ? '20 与 N40' : '40'}）。用 ${s.digits} 位求出的零点，代回 ζ 后还剩 ${services.sci(own[s.digits === 30 ? 0 : 1])}。` : '这一盏来自继承的历史数据，所以没有刻度环。本项目没有对它做过同样的精度实验。'; sp.textContent = s.spread ? '把间距放回灯列' : '把灯与灯的间距排开看'; sp.setAttribute('aria-pressed', String(s.spread)); spSay.textContent = s.spread ? '99 段间距按长短堆成了柱子。最左边几乎是空的：相邻零点互相排斥。亮线是随机矩阵的规律，暗线是纯随机。' : ''; spSay.hidden = !s.spread; };
      },
      isles() {
        const b = sheet('04 素数', SAY.isles); el('p', '每座大岛是一个素数。所有整数，都由它们相乘得到。输入你的数字，找找离它最近的素数。', b, 'wn-find');
        const f = el('form', null, b, 'wn-row'), i = el('input', null, f, 'wn-num'); i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = 12; i.placeholder = '生日或幸运数字'; i.setAttribute('aria-label', '输入生日或幸运数字'); const go = btn('点亮', f, () => {}, 'wn-main'); go.type = 'submit'; f.addEventListener('submit', e => { e.preventDefault(); services.guardian(i.value); i.blur(); });
        const big = el('p', '', b, 'wn-big'), say = el('p', '', b, 'wn-say'), jump = btn('', b, () => services.guardian(String(store.get('lucky'))), 'wn-quiet'); let last = null;
        deeper(b, '再深入一点', n => { el('p', '夜空是乌兰螺旋：从 1 数到 2,500，一圈圈向外绕，素数亮成金星。斜纹是真的，原因至今没有完全弄清。', n, 'wn-fine'); el('p', '城里还有一口“对数之钟”：光以 ln x 的匀速扫过石阶，每到一个素数的幂就敲一下。2、4、8、16、32 间隔完全相等，3、9、27 也是。', n, 'wn-fine'); const snd = sound(n); store.subscribe(s => snd(s)); snd(store.snapshot()); link(n, '典籍与续做任务在教室里 →', () => services.go('room', { inside: true })); });
        return s => { if (s.lucky === last) return; last = s.lucky; i.value = String(s.lucky); const r = services.analyze(s.lucky), p = r.nearestPrime; big.textContent = r.isPrime ? `${r.n} 是素数` : `${r.n} = ${r.factorExpr}`; say.textContent = p <= 59 ? `守护素数 ${p}，就是城里的那座岛。` : `守护素数 ${p}${r.delta ? `，相差 ${r.delta}` : ''}。它远在画面之外，所以在石阶延伸的方向亮起一座灯塔；灯塔的位置是艺术处理。`; jump.textContent = p <= 59 ? `前往 ${p} 号岛` : '去看那座灯塔'; };
      },
      room() { const b = sheet('05 典籍', SAY.room); el('p', '大殿前摆着一张和 1859 年那晚一样的书桌。窗里是教室：黑板、书架、证明材料，还有可以接着做的研究。', b, 'wn-find'); btn('从高窗飞进去', b, () => services.go('room', { inside: true }), 'wn-main'); el('p', '教室里的实验台，是外面这个世界的缩尺模型。', b, 'wn-say'); return () => {}; },
      front() { const b = sheet('自己走走看', '五个地方，接着看那页纸'); el('p', '从正面看，一百盏灯合成一颗星。想知道哪样东西是什么，点它就好。', b, 'wn-find'); const ul = el('div', null, b, 'wn-list'); for (const p of PS.PLACES) if (SAY[p.id]) { const q = btn('', ul, () => services.go(p.id)); el('b', `${p.no} ${p.label}`, q); el('span', SAY[p.id], q); } btn('从头听黎曼的故事', b, () => services.tell(0), 'wn-main'); return () => {}; }
    };

    // ── „what is this“: one plain answer, then one step deeper, then the way to it ──
    const SCENE_OF = { lamp: 3, sea: 3, bridge: 3, isle: 1, line: 4, veil: 7, eclipse: 4, guardian: null };
    function answer() {
      const [name, plain, deep] = WHAT[asked.kind], extra = asked.kind === 'isle' && asked.isle ? ` · ${asked.isle}` : asked.kind === 'lamp' && asked.zero ? ` · 第 ${asked.zero} 盏` : asked.kind === 'guardian' && asked.number ? ` · ${asked.number}` : '', b = sheet('这是什么', name + extra); el('p', plain, b, 'wn-find');
      deeper(b, '再深入一点', n => { el('p', deep, n, 'wn-fine'); if (asked?.kind === 'eclipse') el('p', '日食和石阶、灯列不在同一把尺上，它的位置是艺术处理。', n, 'wn-fine'); });
      const acts = el('div', null, b, 'wn-acts'), go = asked.go, sc = SCENE_OF[asked.kind]; if (go) btn('走过去看', acts, () => { asked = null; go(); }, 'wn-main'); if (sc !== null) btn('听这一段故事', acts, () => services.tell(sc), 'wn-quiet'); if (!go && NOTES[store.get('place')] && store.get('place') !== 'front') btn('回到这里的笔记', acts, () => { asked = null; brief = false; render(true); }, 'wn-quiet'); return () => {};
    }
    function what(kind, o = {}) { if (!WHAT[kind]) return false; asked = { ...o, kind }; brief = false; store.set({ note: true }); render(true); return true; }

    // ── paper on, paper off; the composition moves over so nothing important is covered ──
    function layout() {
      clearTimeout(layoutTimer); layoutTimer = setTimeout(() => { const on = !root.hidden && root.classList.contains('is-open') && store.inWorld(); if (!on) return services.shift(0, 0); const W = innerWidth, H = innerHeight, r = root.getBoundingClientRect(); if (W <= 680) services.shift(0, -Math.min(0.42, (r.height * 0.86) / H)); else services.shift(Math.min(0.42, (r.width + 24) / W), 0); }, 30);
    }
    function render(force = false) {
      const s = store.snapshot(), world = s.host === 'critical', id = asked ? `?${asked.kind}` : s.place, open = world && s.note && s.story < 0 && !s.travelling;
      if (open && (force || shown !== id)) { shown = id; refresh = asked ? answer() : NOTES[s.place](); root.scrollTop = 0; const more = brief && !asked && s.place !== 'front' ? btn('动手试试', root.querySelector('.wn-body'), () => { brief = false; root.classList.remove('is-brief'); more.remove(); layout(); }, 'wn-quiet wn-more') : null; }
      root.classList.toggle('is-brief', open && brief && !asked && s.place !== 'front'); if (open) refresh(s); if (!open) shown = null;
      root.hidden = false; root.classList.toggle('is-open', open); root.setAttribute('aria-hidden', String(!open)); root.inert = !open;
      const tabOn = world && s.settled && !s.note && !s.travelling && s.story < 0; tab.hidden = !tabOn; if (tabOn) { tab.querySelector('span').textContent = s.place === 'front' ? '自己走走看' : '田野笔记'; tab.querySelector('b').textContent = s.place === 'front' ? '五个地方' : PS.byId(s.place).title; } layout();
    }
    tab.addEventListener('click', () => { asked = null; brief = false; store.set({ note: true }); }); window.addEventListener('resize', layout);
    // on arrival the paper opens by itself with one plain sentence; the controls unfold on request
    store.subscribe((s, c) => { if ('place' in c) { asked = null; brief = true; } if ('note' in c && !s.note) asked = null; render(); });
    render();
    return { render, what, layout };
  }
  window.WorldNotes = Object.freeze({ mount, CLAIM, MOCK });
})();
