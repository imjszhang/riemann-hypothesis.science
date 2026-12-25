/* 田野笔记：世界里唯一的一张纸。每个地点一句发现、一个主要操作、一个“再深入一点”；三分钟导览用的也是这张纸。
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
    const PS = window.PlaceState; let refresh = () => {}, shown = null, layoutTimer = 0;

    function sheet(no, title) {
      root.replaceChildren(); const head = el('header', null, root, 'wn-head'), t = el('div', null, head); el('span', no, t, 'wn-no'); el('h2', title, t); const x = btn('×', head, () => (store.get('guide') >= 0 ? services.endGuide() : store.set({ note: false })), 'wn-x'); x.setAttribute('aria-label', store.get('guide') >= 0 ? '结束导览' : '收起笔记'); return el('div', null, root, 'wn-body');
    }
    /* The fold builds its widget only when opened. Changes made inside it reach the world through the same store. */
    function deeper(body, label, build) { const d = el('details', null, body, 'wn-deep'); el('summary', label, d); const inner = el('div', null, d, 'wn-inner'); d.addEventListener('toggle', () => { if (d.open && !inner.childElementCount) build(inner); layout(); }); return inner; }
    const link = (parent, text, fn) => btn(text, parent, fn, 'wn-link');
    const sound = parent => { const b = btn('', parent, () => { store.set({ sound: !store.get('sound') }); if (store.get('sound')) services.tone(store.get('zero')); }, 'wn-quiet'); return s => { b.textContent = s.sound ? '声音 · 开' : '声音 · 关'; b.setAttribute('aria-pressed', String(s.sound)); }; };

    const NOTES = {
      waves() {
        const b = sheet('01 声波', '一百道波，叠成一座石阶'); el('p', '每盏灯生出一道波。单独看都很平滑；一道一道加起来，坡道就折成了石阶。', b, 'wn-find');
        const row = el('div', null, b, 'wn-row'), r = el('input', null, row, 'wn-range'); r.type = 'range'; r.min = 0; r.max = 100; r.step = 1; r.setAttribute('aria-label', '已叠加的波浪数量'); r.addEventListener('input', () => store.set({ waves: Number(r.value) })); const out = el('output', '', row, 'wn-big');
        const acts = el('div', null, b, 'wn-acts'), play = btn('', acts, () => services.play(), 'wn-main'), snd = sound(acts), say = el('p', '', b, 'wn-say'); let lastK = -1;
        deeper(b, '再深入一点', n => { explorable.renderPrimeWaveLab(n, { data, compact: true, initialMaxX: 60, ...waveLab() }); el('p', '堤道、岛顶石块和这张图用的是同一个公式、同一组 100 个零点。桥的展开倍率统一是艺术处理，波形不变。', n, 'wn-fine'); link(n, '黎曼的讲义在教室里 →', () => services.openStory('story:strip')); });
        return s => { r.value = s.waves; out.textContent = `${s.waves} / 100`; play.textContent = s.waves >= 100 ? '从零重新叠一遍' : '继续叠加'; snd(s); if (s.waves !== lastK) { lastK = s.waves; say.textContent = s.waves === 0 ? '还没有波：只剩一条平滑的坡道。' : `和真正的素数阶梯平均相差 ${rms(s.waves).toFixed(2)}。${s.waves >= 100 ? '差距不会到零：有限道波总会留下一点余波。' : ''}`; } };
      },
      sea() {
        const b = sheet('02 真相', '红线，和人类推进到的地方'); el('p', '已知的零点都落在红线上的深井里。推偏一个，整座石阶都会变形。', b, 'wn-find');
        const push = btn('', b, () => store.set({ detuned: !store.get('detuned') }), 'wn-main'), mock = el('p', '', b, 'wn-say'); el('h3', '无零点区推进到哪里', b); const set = seg(b, '无零点区的年代', PS.ERAS.map(e => [e, e]), v => store.set({ era: v })), year = el('p', '', b, 'wn-say');
        const TEXT = { 1859: '黎曼提出目标：红线右边整片没有零点。这还只是猜想，所以帷幕是断开的。', 1896: '只排除了最右边 σ = 1 这条线本身，向里推进的宽度是零。', 1958: '在 σ = 1 左侧排除了一条窄带，越往高处越窄。这里的宽度是示意。', 2026: CLAIM };
        deeper(b, '再深入一点', n => { explorable.renderZeroFreeTimeline(n, { data, compact: true, onOpenItem: id => services.openItem(id) }); n.addEventListener('click', e => { const m = e.target.closest?.('[data-milestone]'); if (m) store.set({ era: m.dataset.milestone }); }); link(n, '来源与证明材料在教室里 →', () => services.openTruth()); });
        return s => { push.textContent = s.detuned ? '把它放回红线' : '把第一零点推离红线'; push.setAttribute('aria-pressed', String(s.detuned)); mock.textContent = s.detuned ? MOCK : ''; mock.hidden = !s.detuned; set(s.era); year.textContent = TEXT[s.era]; };
      },
      lamps() {
        const b = sheet('03 实验', '一百盏灯，一百个高度'); const find = el('p', '', b, 'wn-find'), row = el('div', null, b, 'wn-row'), r = el('input', null, row, 'wn-range'); r.type = 'range'; r.min = 1; r.max = 100; r.step = 1; r.setAttribute('aria-label', '选择零点编号'); r.addEventListener('input', () => store.set({ zero: Number(r.value) })); const big = el('output', '', row, 'wn-big');
        const dgWrap = el('div', null, b), dg = seg(dgWrap, '计算精度', [['30', '30 位'], ['60', '60 位']], v => store.set({ digits: Number(v) })), say = el('p', '', b, 'wn-say'), sp = btn('', b, () => store.set({ spread: !store.get('spread') }), 'wn-main'), spSay = el('p', '', b, 'wn-say');
        deeper(b, '再深入一点', n => { explorable.renderZeroSpacingLab(n, { data, compact: true }); el('p', '100 个零点由 mpmath.zetazero 给出，它本来就沿 1/2 线寻找，所以这排灯的整齐不是独立验证，更不是证明。光晕大小按残差的对数缩放。', n, 'wn-fine'); link(n, '完整数据表在教室里 →', () => services.openRuns()); });
        return s => { r.value = s.zero; big.textContent = `第 ${s.zero} 盏`; const own = precision?.[s.zero - 1]; find.textContent = `高度 ${gammas[s.zero - 1].toFixed(6)}`; dgWrap.hidden = !own; dg(s.digits); say.textContent = own ? `本项目实际算过这一个（N${s.zero <= 20 ? '20 与 N40' : '40'}）。用 ${s.digits} 位求出的零点，代回 ζ 后还剩 ${services.sci(own[s.digits === 30 ? 0 : 1])}。` : '这一盏来自继承的历史数据，所以没有刻度环。本项目没有对它做过同样的精度实验。'; sp.textContent = s.spread ? '把间距放回灯列' : '把灯与灯的间距排开看'; sp.setAttribute('aria-pressed', String(s.spread)); spSay.textContent = s.spread ? '99 段间距按长短堆成了柱子。最左边几乎是空的：相邻零点互相排斥。亮线是随机矩阵的规律，暗线是纯随机。' : ''; spSay.hidden = !s.spread; };
      },
      isles() {
        const b = sheet('04 素数', '找到你的守护素数'); el('p', '每座主岛是一个素数，八处遗迹是素数的幂。每个整数都由它们搭成。', b, 'wn-find');
        const f = el('form', null, b, 'wn-row'), i = el('input', null, f, 'wn-num'); i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = 12; i.placeholder = '生日或幸运数字'; i.setAttribute('aria-label', '输入生日或幸运数字'); const go = btn('点亮', f, () => {}, 'wn-main'); go.type = 'submit'; f.addEventListener('submit', e => { e.preventDefault(); services.guardian(i.value); i.blur(); });
        const big = el('p', '', b, 'wn-big'), say = el('p', '', b, 'wn-say'), jump = btn('', b, () => services.guardian(String(store.get('lucky'))), 'wn-quiet'); let last = null;
        deeper(b, '再深入一点', n => { el('p', '夜空是乌兰螺旋：从 1 数到 2,500，一圈圈向外绕，素数亮成金星。斜纹是真的，原因至今没有完全弄清。', n, 'wn-fine'); el('p', '城里还有一口“对数之钟”：光以 ln x 的匀速扫过石阶，每到一个素数的幂就敲一下。2、4、8、16、32 间隔完全相等，3、9、27 也是。', n, 'wn-fine'); const snd = sound(n); store.subscribe(s => snd(s)); snd(store.snapshot()); link(n, '典籍与续做任务在教室里 →', () => services.go('room', { inside: true })); });
        return s => { if (s.lucky === last) return; last = s.lucky; i.value = String(s.lucky); const r = services.analyze(s.lucky), p = r.nearestPrime; big.textContent = r.isPrime ? `${r.n} 是素数` : `${r.n} = ${r.factorExpr}`; say.textContent = p <= 59 ? `守护素数 ${p}，就是城里的那座岛。` : `守护素数 ${p}${r.delta ? `，相差 ${r.delta}` : ''}。它远在画面之外，所以在石阶延伸的方向亮起一座灯塔；灯塔的位置是艺术处理。`; jump.textContent = p <= 59 ? `前往 ${p} 号岛` : '去看那座灯塔'; };
      },
      room() { const b = sheet('05 典籍', '这个文明的天文台'); el('p', '43 号岛的大殿里，是讲堂和藏书室：黑板、书架、证明材料和可以继续做的研究。', b, 'wn-find'); btn('从高窗飞进去', b, () => services.go('room', { inside: true }), 'wn-main'); el('p', '教室里的实验台，是外面这个世界的缩尺模型。', b, 'wn-say'); return () => {}; }
    };

    // ── three-minute guide: the same places, the same controls, five sentences ──
    const gg = (id, o) => services.go(id, { keepNote: true, ...o });
    const GUIDE = [
      { place: 'front', title: '一颗星，其实是一百盏灯', set: { waves: 100, detuned: false, spread: false }, text: s => (s.place === 'lamps' ? '从侧面看，它们排成一列，疏密各不相同。只有回到正面，才会合成一颗。' : '你看到的孤星，是 100 个已知零点前后排成一线。换个角度，它就散开了。'), act: s => (s.place === 'lamps' ? ['回到正面', () => gg('front')] : ['绕到侧面看', () => gg('lamps', { zero: 1 })]) },
      { place: 'waves', title: '一百道波，叠成一座素数石阶', set: { detuned: false }, enter: () => services.play(true), text: s => (s.waves >= 100 ? '一百道波到齐了。每一级台阶，都落在一个素数或素数的幂上。' : `正在叠第 ${s.waves} 道。看堤道怎样从坡变成阶。`), act: () => ['再叠一遍', () => services.play(true)] },
      { place: 'sea', title: '推偏一盏灯，整座石阶都会响应', set: { waves: 100, era: '2026' }, text: s => (s.detuned ? `星分成两颗，长桥隆起，石阶裂开。${MOCK}` : '假如有一个零点不在红线上，会怎样？亲手推一下。'), act: s => (s.detuned ? ['放回红线', () => store.set({ detuned: false })] : ['推偏第一零点', () => store.set({ detuned: true })]) },
      { place: 'sea', title: '声明推进到了哪里，哪里还不知道', set: { detuned: false, era: '2026' }, text: () => `${CLAIM} 从红线到金色帷幕之间，还没有人知道有没有零点。`, act: s => [`看 ${{ 2026: 1859, 1859: 1896, 1896: 1958, 1958: 2026 }[s.era]} 年`, () => store.set({ era: String({ 2026: 1859, 1859: 1896, 1896: 1958, 1958: 2026 }[store.get('era')]) })] },
      { place: 'isles', title: '找到你的守护素数', set: { detuned: false, waves: 100 }, number: true, text: s => { if (s.place === 'front') return '一百盏灯重新合成一颗星。它从来没有变过，变的是你站的位置。'; const r = services.analyze(s.lucky); return `${r.isPrime ? `${r.n} 本身就是素数` : `${r.n} = ${r.factorExpr}`}，守护素数是 ${r.nearestPrime}。${r.nearestPrime > 59 ? '灯塔的位置是艺术处理。' : ''}`; }, act: s => (s.place === 'front' ? null : ['回到正面', () => gg('front')]) }
    ];
    function guideSheet(i) {
      const g = GUIDE[i], b = sheet(`三分钟导览 · ${i + 1} / 5`, g.title), dots = el('div', null, b, 'wn-dots'); dots.setAttribute('role', 'group'); dots.setAttribute('aria-label', '导览进度'); GUIDE.forEach((q, k) => { const d = btn('', dots, () => goGuide(k)); d.setAttribute('aria-label', `第 ${k + 1} 幕：${q.title}`); if (k === i) d.setAttribute('aria-current', 'step'); if (k < i) d.classList.add('is-done'); });
      const p = el('p', '', b, 'wn-find'); let inp = null, form = null; if (g.number) { form = el('form', null, b, 'wn-row'); inp = el('input', null, form, 'wn-num'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.maxLength = 12; inp.value = String(store.get('lucky')); inp.setAttribute('aria-label', '输入生日或幸运数字'); const s = btn('点亮', form, () => {}, 'wn-main'); s.type = 'submit'; form.addEventListener('submit', e => { e.preventDefault(); services.guardian(inp.value); inp.blur(); }); }
      const acts = el('div', null, b, 'wn-acts'), a = btn('', acts, () => g.act(store.snapshot())?.[1](), g.number ? 'wn-quiet' : 'wn-main'), next = btn('下一幕 →', acts, () => goGuide(i + 1), 'wn-quiet'), stay = btn('继续游历', acts, () => services.endGuide(), 'wn-main'), room = btn('去教室深入', acts, () => { services.endGuide(); services.go('room', { inside: true }); }, 'wn-quiet');
      return s => { p.textContent = g.text(s); const c = g.act(s); a.hidden = !c; if (c) a.textContent = c[0]; const last = i === GUIDE.length - 1, done = last && s.place === 'front'; next.hidden = last; stay.hidden = room.hidden = !done; root.querySelector('h2').textContent = done ? '那颗星，重新合一' : g.title; if (form) form.hidden = done; };
    }
    async function goGuide(i) { if (i < 0 || i >= GUIDE.length) return; const g = GUIDE[i]; store.set({ guide: i, note: true, ...g.set }); render(true); if (store.get('place') !== g.place) await services.go(g.place, { keepNote: true }); if (store.get('guide') === i) g.enter?.(); }

    // ── paper on, paper off; the composition moves over so nothing important is covered ──
    function layout() {
      clearTimeout(layoutTimer); layoutTimer = setTimeout(() => { const on = !root.hidden && root.classList.contains('is-open') && store.inWorld(); if (!on) return services.shift(0, 0); const W = innerWidth, H = innerHeight, r = root.getBoundingClientRect(); if (W <= 680) services.shift(0, -Math.min(0.42, (r.height * 0.86) / H)); else services.shift(Math.min(0.42, (r.width + 24) / W), 0); }, 30);
    }
    function render(force = false) {
      const s = store.snapshot(), world = s.host === 'critical', guide = s.guide >= 0, id = guide ? `g${s.guide}` : s.place, open = world && s.note && (guide || Boolean(NOTES[s.place])) && !(s.travelling && !guide);
      if (open && (force || shown !== id)) { shown = id; refresh = guide ? guideSheet(s.guide) : NOTES[s.place](); root.scrollTop = 0; } if (open) refresh(s); if (!open) shown = null;
      root.hidden = false; root.classList.toggle('is-open', open); root.setAttribute('aria-hidden', String(!open)); root.inert = !open;
      const tabOn = world && s.settled && !s.note && !s.travelling && !guide && Boolean(NOTES[s.place]); tab.hidden = !tabOn; if (tabOn) tab.querySelector('b').textContent = PS.byId(s.place).title; layout();
    }
    tab.addEventListener('click', () => store.set({ note: true })); window.addEventListener('resize', layout);
    // the paper arrives after the first real touch, never before: see, act, then read
    const touched = { waves: ['waves'], sea: ['detuned', 'era'], lamps: ['zero', 'digits', 'spread'], isles: ['lucky'] }, met = new Set();
    store.subscribe((s, c) => { if (s.host === 'critical' && !s.travelling && !('place' in c) && !('travelling' in c) && !s.note && s.guide < 0 && !met.has(s.place) && touched[s.place]?.some(k => k in c)) { met.add(s.place); store.set({ note: true }); return; } render(); });
    render();
    return { render, startGuide: (i = 0) => goGuide(i), GUIDE: GUIDE.map(g => ({ place: g.place, title: g.title })), layout };
  }
  window.WorldNotes = Object.freeze({ mount, CLAIM, MOCK });
})();
