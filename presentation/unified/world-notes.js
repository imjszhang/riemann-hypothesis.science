/* 田野笔记：世界里唯一的一张纸。宽屏时是右侧卡片；分屏（由 PlaceState 判定）时变成舞台前沿的一张桌面——
 * 上面是舞台，下面是操作台：站名、一句话、一件操作件、一个去向；需要阅读的文字放进暖色纸上的“再深入一点”。
 * Station names, order and questions come from PlaceState.PLACES only. Every control writes to the store. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const claim = () => uiText('world.notes.claim');
  const mockNote = () => uiText('world.notes.mock');
  const STEPS = [2, 3, 4, 5, 7, 8, 9, 11, 13, 16, 17, 19, 23, 25, 27, 29, 31, 32, 37, 41, 43, 47, 49, 53, 59];
  const POWERS = { 4: '2²', 8: '2³', 9: '3²', 16: '2⁴', 25: '5²', 27: '3³', 32: '2⁵', 49: '7²' };
  const PRIMES = STEPS.filter(n => !POWERS[n]);
  const stepInfo = x => {
    const idx = STEPS.indexOf(x), rank = idx >= 0 ? uiText('world.notes.position', idx + 1, STEPS.length) : '';
    const prevP = [...PRIMES].reverse().find(n => n < x), nextP = PRIMES.find(n => n > x);
    if (POWERS[x]) return { title: uiText('world.notes.power', x, POWERS[x], rank), desc: uiText('world.notes.powerGap', prevP, nextP, nextP - prevP) };
    const extra = x === 19 ? uiText('world.notes.gate') : x === 43 ? uiText('world.notes.classroom') : '', gap = prevP && nextP ? uiText('world.notes.neighbors', prevP, x - prevP, nextP, nextP - x) : !prevP ? uiText('world.notes.first', nextP, nextP - x) : uiText('world.notes.last', prevP, x - prevP);
    return { title: uiText('world.notes.island', x, extra ? ` · ${extra}` : '', rank), desc: gap };
  };
  function mount({ root, tab, store, explorable, data, zeros, services, waveLab = () => ({}) }) {
    const el = (t, text, parent, cls) => { const n = document.createElement(t); if (text !== null && text !== undefined) n.textContent = text; if (cls) n.className = cls; parent?.append(n); return n; };
    const btn = (text, parent, fn, cls) => { const b = el('button', text, parent, cls); b.type = 'button'; b.addEventListener('click', fn); return b; };
    const seg = (parent, label, items, pick) => { const g = el('div', null, parent, 'wn-seg'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); const bs = items.map(([v, t]) => { const b = btn(t, g, () => pick(v)); b.dataset.value = v; return b; }); return v => bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.value === String(v)))); };
    const gammas = zeros.map(z => z.gamma), xs = Array.from({ length: 240 }, (_, i) => 2.05 + i * 0.241), exact = explorable.computeExactPsi(xs, 60).psi, rms = k => { const v = explorable.computeExplicitPsi(xs, gammas, k); return explorable.computeRmse(v.approx ?? v.psi ?? v, exact); };
    // Calculate the gap from the unrounded heights. The first lamp has no predecessor.
    function describeLamp(number, forSpeech = false) {
      const i = number - 1;
      const height = gammas[i].toFixed(4);
      const lamp = forSpeech ? uiText('world.notes.lampHeight', number, height) : uiText('world.notes.height', number, height);
      if (i === 0) return lamp;
      const gap = (gammas[i] - gammas[i - 1]).toFixed(4);
      return lamp + ' · ' + (forSpeech ? uiText('world.notes.readGap', gap) : uiText('world.notes.gapFromPrevious', gap));
    }
    const PS = window.PlaceState, WHAT = window.RiemannStory.WHAT;
    let refresh = () => {}, shown = null, layoutTimer = 0, asked = null, brief = false, guardianOpen = false, lastSplit = false;

    /* Embedded in a chat split pane: a mouse press here must not pull focus out of the chat box (typing fields excepted). */
    try {
      if (window.parent && window.parent !== window) document.addEventListener('mousedown', e => {
        if (e.target?.closest?.('input,textarea,select,[contenteditable=""],[contenteditable="true"]')) return;
        e.preventDefault();
      }, true);
    } catch { /* cross-origin parent is fine; the listener still applies inside this frame */ }

    function upperFloors(parent, compact = false) {
      const links = el('div', null, parent, 'wn-floors');
      links.setAttribute('role', 'group');
      links.setAttribute('aria-label', uiText('building.floors'));
      for (const n of [2, 3, 4]) {
        const label = window.ResearchBuilding.floorLabel(n);
        const link = btn(compact ? label : label.replace(' · ', '\n'), links,
          () => services.go('room', { inside: true, floor: n }), compact ? 'desk-step' : 'wn-quiet');
        link.dataset.floor = n;
      }
    }
    // ── wide (≥1040px) ─────────────────────────────────────────
    function sheet(no, title, question) {
      root.replaceChildren(); const head = el('header', null, root, 'wn-head'), t = el('div', null, head); if (no) el('span', no, t, 'wn-no'); el('h2', title, t); const x = btn('×', head, () => { asked = null; brief = false; store.set({ note: false }); }, 'wn-x'); x.setAttribute('aria-label', uiText('world.notes.hide')); x.title = uiText('world.notes.hide');
      if (question) el('p', question, root, 'wn-q');
      return el('div', null, root, 'wn-body');
    }
    /* The fold builds its widget only when opened. Changes made inside it reach the world through the same store. */
    function deeper(body, label, build) { const d = el('details', null, body, 'wn-deep'); el('summary', label, d); const inner = el('div', null, d, 'wn-inner'); d.addEventListener('toggle', () => { if (d.open && !inner.childElementCount) build(inner); layout(); }); return inner; }
    const link = (parent, text, fn) => btn(text, parent, fn, 'wn-link');
    const sound = parent => { const b = btn('', parent, () => { store.set({ sound: !store.get('sound') }); if (store.get('sound')) services.tone(store.get('zero')); }, 'wn-quiet'); return s => { b.textContent = s.sound ? uiText('world.notes.on') : uiText('world.notes.off'); b.setAttribute('aria-pressed', String(s.sound)); }; };
    /* The same footer on every station: hear this part, or go on to the next lamp. */
    function footer(body, id, acts) {
      const p = PS.byId(id), next = PS.nextPlace(id), nextPlace = next ? PS.byId(next) : null, f = el('div', null, body, 'wn-acts wn-foot');
      if (id !== 'front') { const hear = btn(uiText('world.notes.listen', p.label), f, () => services.tell(PS.storyOfPlace(id)), 'wn-quiet'); hear.dataset.story = String(PS.storyOfPlace(id)); if (nextPlace) { const go = btn(uiText('world.notes.next', nextPlace.label), f, () => services.go(next), 'wn-quiet wn-next'); go.dataset.place = next; } }
      else btn(uiText('world.notes.restart'), f, () => services.tell(0), 'wn-quiet');
      const snd = sound(f); if (acts) acts.push(snd); return snd;
    }

    const NOTES = {
      waves() {
        const p = PS.byId('waves'), b = sheet(p.no, p.label, p.question);
        el('p', uiText('world.notes.waves'), b, 'wn-find');
        const row = el('div', null, b, 'wn-row'), r = el('input', null, row, 'wn-range'); r.type = 'range'; r.min = 0; r.max = 100; r.step = 1; r.setAttribute('aria-label', uiText('world.notes.waveCount')); r.addEventListener('input', () => store.set({ waves: Number(r.value) })); const out = el('output', '', row, 'wn-big');
        const acts = el('div', null, b, 'wn-acts'), play = btn('', acts, () => services.play(), 'wn-main'), say = el('p', '', b, 'wn-say'); let lastK = -1;
        deeper(b, uiText('world.notes.more'), n => { explorable.renderPrimeWaveLab(n, { data, compact: true, initialMaxX: 60, ...waveLab() }); el('p', uiText('world.notes.sameData'), n, 'wn-fine'); link(n, uiText('world.notes.showData'), () => services.openItem('lab:zero-table')); });
        const foot = footer(b, 'waves');
        return s => { r.value = s.waves; out.textContent = `${s.waves} / 100`; play.textContent = s.waves >= 100 ? uiText('world.notes.rebuild') : uiText('world.notes.continue'); foot(s); if (s.waves !== lastK) { lastK = s.waves; say.textContent = s.waves === 0 ? uiText('world.notes.noWaves') : uiText('world.notes.error', rms(s.waves).toFixed(2), s.waves >= 100 ? uiText('world.notes.residual') : ''); } };
      },
      sea() {
        const p = PS.byId('sea'), b = sheet(p.no, p.label, p.question);
        el('p', uiText('world.notes.offLine'), b, 'wn-find');
        const push = btn('', b, () => store.set({ detuned: !store.get('detuned') }), 'wn-main'), mock = el('p', '', b, 'wn-say');
        const eraSeg = seg(b, uiText('world.notes.era'), [['1896', uiText('world.notes.boundary')], ['2026', uiText('world.notes.era2026')]], era => store.set({ era }));
        deeper(b, uiText('world.notes.more'), n => {
          el('p', uiText('world.notes.thought'), n, 'wn-fine');
          el('p', uiText('world.notes.curtain', claim()), n, 'wn-fine');
          link(n, uiText('world.notes.families'), () => (services.openRoomView ? services.openRoomView('home') : services.openStory('board:2026')));
          link(n, uiText('world.notes.library'), () => (services.openRoomView ? services.openRoomView('shelf') : services.openTruth()));
        });
        const foot = footer(b, 'sea');
        return s => { push.textContent = s.detuned ? uiText('world.notes.reset') : uiText('world.notes.displace'); push.setAttribute('aria-pressed', String(s.detuned)); mock.textContent = s.detuned ? mockNote() : ''; mock.hidden = !s.detuned; eraSeg(s.era); foot(s); };
      },
      lamps() {
        const p = PS.byId('lamps'), b = sheet(p.no, p.label, p.question);
        el('p', uiText('world.notes.guess'), b, 'wn-find');
        let peeked = false, lastZero = -1;
        const peekSay = el('p', '', b, 'wn-say'); peekSay.hidden = true;
        const peekBtn = btn(uiText('world.notes.peek'), b, () => {
          peeked = true;
          services.peekSide?.();
          peekBtn.textContent = uiText('world.notes.peekAgain');
          peekBtn.setAttribute('aria-pressed', 'true');
          peekSay.textContent = uiText('world.notes.beyond');
          peekSay.hidden = false;
        }, 'wn-main');
        peekBtn.setAttribute('aria-pressed', 'false');
        const find = el('p', '', b, 'wn-say'), row = el('div', null, b, 'wn-row'), r = el('input', null, row, 'wn-range'); r.type = 'range'; r.min = 1; r.max = 100; r.step = 1; r.setAttribute('aria-label', uiText('world.notes.select')); r.addEventListener('input', () => store.set({ zero: Number(r.value) }));
        let spreadBtn = null;
        const syncFoldBtns = s => {
          if (spreadBtn) { spreadBtn.textContent = s.spread ? uiText('world.notes.row') : uiText('world.notes.beads'); spreadBtn.setAttribute('aria-pressed', String(s.spread)); }
        };
        deeper(b, uiText('world.notes.more'), n => {
          const ctlRow = el('div', null, n, 'wn-acts'); ctlRow.style.marginBottom = '10px';
          spreadBtn = btn('', ctlRow, () => store.set({ spread: !store.get('spread') }), 'wn-quiet');
          syncFoldBtns(store.snapshot());
          explorable.renderZeroSpacingLab(n, { data, compact: true });
          el('p', uiText('world.notes.method'), n, 'wn-fine');
          el('p', uiText('world.notes.gaps'), n, 'wn-fine');
          link(n, uiText('world.notes.table'), () => services.openItem('lab:zero-table'));
        });
        const foot = footer(b, 'lamps');
        return s => {
          r.value = s.zero;
          find.textContent = describeLamp(s.zero);
          r.setAttribute('aria-valuetext', describeLamp(s.zero, true));
          if (lastZero !== -1 && s.zero !== lastZero && peeked) {
            peeked = false;
            peekBtn.textContent = uiText('world.notes.peek');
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
        el('p', uiText('world.notes.gapsChange'), b, 'wn-find');
        const big = el('p', '', b, 'wn-big'), say = el('p', '', b, 'wn-say');
        const nav = el('div', null, b, 'wn-acts'); nav.style.margin = '8px 0 4px';
        btn(uiText('world.notes.prevStep'), nav, () => {
          const cur = Math.max(0, STEPS.indexOf(store.get('isle')));
          services.go('isles', { isle: STEPS[(cur - 1 + STEPS.length) % STEPS.length], keepNote: true });
        }, 'wn-main');
        btn(uiText('world.notes.nextStep'), nav, () => {
          const cur = Math.max(0, STEPS.indexOf(store.get('isle')));
          services.go('isles', { isle: STEPS[(cur + 1) % STEPS.length], keepNote: true });
        }, 'wn-main');
        const quick = el('div', null, b, 'wn-acts'); quick.style.margin = '2px 0 6px';
        const qBtns = [[2, uiText('world.notes.firstIsland')], [19, uiText('world.notes.gateIsland')], [29, uiText('world.notes.gapIsland')]].map(([n, label]) => {
          const qb = btn(label, quick, () => services.go('isles', { isle: n, keepNote: true }), 'wn-quiet');
          qb.dataset.isle = String(n);
          return qb;
        });
        el('p', uiText('world.notes.key'), b, 'wn-fine');
        let luckyInput = null, luckyBig = null, luckySay = null;
        const paintLucky = s => {
          if (!luckyBig || !luckySay) return;
          if (luckyInput && document.activeElement !== luckyInput) luckyInput.value = String(s.lucky);
          const r = services.analyze(s.lucky), p2 = r.nearestPrime;
          luckyBig.textContent = r.isPrime ? uiText('world.notes.prime', r.n) : `${r.n} = ${r.factorExpr}`;
          luckySay.textContent = p2 <= 59 ? uiText('world.notes.guardian', p2) : uiText('world.notes.beacon', p2, r.delta ? uiText('world.notes.distance', r.delta) : '');
        };
        const guardianInner = deeper(b, uiText('world.notes.yourNumber'), n => {
          const f = el('form', null, n, 'wn-row');
          luckyInput = el('input', null, f, 'wn-num'); luckyInput.type = 'text'; luckyInput.inputMode = 'numeric'; luckyInput.maxLength = 12; luckyInput.placeholder = uiText('world.notes.birthday'); luckyInput.setAttribute('aria-label', uiText('world.notes.placeholder'));
          const go = btn(uiText('world.notes.light'), f, () => {}, 'wn-main'); go.type = 'submit';
          f.addEventListener('submit', e => { e.preventDefault(); services.guardian(luckyInput.value); luckyInput.blur(); });
          const presets = el('div', null, n, 'wn-acts'); presets.style.margin = '4px 0 6px';
          btn(uiText('world.notes.near'), presets, () => services.guardian('17'), 'wn-quiet');
          btn(uiText('world.notes.far'), presets, () => services.guardian('2026'), 'wn-quiet');
          luckyBig = el('p', '', n, 'wn-big'); luckySay = el('p', '', n, 'wn-say');
          paintLucky(store.snapshot());
        });
        const guardianDetails = guardianInner.parentElement;
        guardianDetails.addEventListener('toggle', () => { guardianOpen = guardianDetails.open; });
        if (guardianOpen) guardianDetails.open = true;
        deeper(b, uiText('world.notes.more'), n => { el('p', uiText('world.notes.spiral'), n, 'wn-fine'); el('p', uiText('world.notes.clock'), n, 'wn-fine'); link(n, uiText('world.notes.books'), () => (services.openRoomView ? services.openRoomView('shelf') : services.go('room', { inside: true }))); });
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
        const p = PS.byId('room'), b = sheet(p.no, uiText('building.exterior'), p.question);
        el('p', uiText('world.notes.successors'), b, 'wn-find');
        btn(uiText('world.notes.fly'), b, () => services.go('room', { inside: true }), 'wn-main');
        el('p', uiText('world.notes.classroomHint'), b, 'wn-say');
        upperFloors(b);
        const foot = footer(b, 'room');
        return s => { foot(s); };
      },
      front() {
        const b = sheet('', uiText('world.notes.world'), uiText('world.notes.tour'));
        el('p', uiText('world.notes.front'), b, 'wn-find');
        const acts = el('div', null, b, 'wn-acts');
        btn(uiText('world.notes.start'), acts, () => services.go('isles'), 'wn-main');
        btn(uiText('world.notes.goRoom'), acts, () => services.go('room', { inside: true, keepNote: true }), 'wn-quiet');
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
      const [name, plain, deep] = WHAT[asked.kind], extra = asked.kind === 'isle' && asked.isle ? ` · ${asked.isle}` : asked.kind === 'lamp' && asked.zero ? uiText('world.notes.lamp', asked.zero) : asked.kind === 'guardian' && asked.number ? ` · ${asked.number}` : '', b = sheet('', name + extra, null); el('p', plain, b, 'wn-find');
      deeper(b, uiText('world.notes.more'), n => { el('p', deep, n, 'wn-fine'); if (asked?.kind === 'eclipse') el('p', uiText('world.notes.eclipse'), n, 'wn-fine'); });
      const acts = el('div', null, b, 'wn-acts'), go = asked.go, sc = SCENE_OF[asked.kind]; if (go) btn(uiText('world.notes.visit'), acts, () => { asked = null; go(); }, 'wn-main'); if (sc !== null) btn(uiText('world.notes.scene'), acts, () => services.tell(sc), 'wn-quiet'); if (!go && NOTES[store.get('place')] && store.get('place') !== 'front') btn(uiText('world.notes.return'), acts, () => { asked = null; brief = false; render(true); }, 'wn-quiet'); return () => {};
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
      // The HUD is briefly hidden while handing off between the two
      // renderers. Keep its previous extent until it can be measured again.
      if (b?.height > 0 && b.bottom > 0) stageTopPx = Math.round(b.bottom);
      else if (!stageTopPx) stageTopPx = mobileBar ? 90 : 56;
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
      if (root.classList.contains('is-room')) {
        return Math.max(114, Math.min(144, Math.ceil(content + 10)));
      }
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
      h.setAttribute('aria-valuetext', mode === 'collapsed' ? uiText('world.notes.collapse') : mode === 'operate' ? uiText('world.notes.controls') : uiText('world.notes.read'));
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
        handle.setAttribute('aria-valuetext', uiText('world.notes.pixels', Math.round(h)));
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
      const back = btn(uiText('world.notes.back'), head, goBackFromRead, 'desk-back');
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
      const more = btn(uiText('world.notes.moreBelow'), row, () => { root.querySelector('.desk-read')?._ensure?.(); goRead(); }, 'desk-more');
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
      const live = deskSentence(main, uiText('world.notes.variableGaps'));
      const ctl = el('div', null, main, 'desk-controls desk-isles');
      const step = d => { const cur = Math.max(0, STEPS.indexOf(store.get('isle'))); const n = STEPS[(cur + d + STEPS.length) % STEPS.length]; services.go('isles', { isle: n, keepNote: true }); };
      btn(uiText('world.notes.prevStep'), ctl, () => step(-1), 'desk-step');
      const ruler = el('div', null, ctl, 'isle-ruler'); ruler.tabIndex = 0; ruler.setAttribute('role', 'slider'); ruler.setAttribute('aria-label', uiText('world.notes.ruler'));
      ruler.setAttribute('aria-valuemin', '0'); ruler.setAttribute('aria-valuemax', String(STEPS.length - 1));
      const xOf = x => ((x - 2) / 57) * 100;
      const tickEls = STEPS.map(x => { const t = el('span', null, ruler, 'isle-tick' + (POWERS[x] ? ' is-power' : '')); t.style.left = `${xOf(x)}%`; el('i', null, t, 'isle-tick-mark'); return t; });
      for (const x of [2, 19, 43, 59]) { const lab = el('span', String(x), ruler, 'isle-tick-label'); lab.style.left = `${xOf(x)}%`; }
      const lamp = el('span', null, ruler, 'isle-lamp'); lamp.setAttribute('aria-hidden', 'true');
      const count = el('span', '', ruler, 'isle-count');
      btn(uiText('world.notes.nextStep'), ctl, () => step(1), 'desk-step is-primary');
      const collapsed = deskCollapsed(main, uiText('world.notes.nextStep'), () => step(1));
      deskMore(main);
      const pick = e => { const r = ruler.getBoundingClientRect(); if (!r.width) return; const posX = 2 + Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * 57; let best = STEPS[0], bd = 1e9; for (const x of STEPS) { const d = Math.abs(x - posX); if (d < bd) { bd = d; best = x; } } if (best !== store.get('isle')) services.go('isles', { isle: best, keepNote: true }); };
      ruler.addEventListener('pointerdown', e => {
        e.preventDefault(); try { ruler.setPointerCapture(e.pointerId); } catch {}
        pick(e);
        const move = ev => pick(ev), up = () => { ruler.removeEventListener('pointermove', move); ruler.removeEventListener('pointerup', up); ruler.removeEventListener('pointercancel', up); };
        ruler.addEventListener('pointermove', move); ruler.addEventListener('pointerup', up); ruler.addEventListener('pointercancel', up);
      });
      ruler.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); step(e.key === 'ArrowLeft' ? -1 : 1); } });
      const { body } = deskRead(read, uiText('world.notes.moreSteps', p.label), n => {
        el('p', uiText('world.notes.primePowers'), n, 'wn-fine');
        const guardian = el('details', null, n, 'wn-deep'); el('summary', uiText('world.notes.yourNumber'), guardian);
        const g = el('div', null, guardian, 'wn-inner');
        const f = el('form', null, g, 'wn-row');
        const luckyInput = el('input', null, f, 'wn-num'); luckyInput.type = 'text'; luckyInput.inputMode = 'numeric'; luckyInput.maxLength = 12; luckyInput.placeholder = uiText('world.notes.birthday'); luckyInput.setAttribute('aria-label', uiText('world.notes.placeholder'));
        const go = btn(uiText('world.notes.light'), f, () => {}, 'wn-main'); go.type = 'submit';
        f.addEventListener('submit', ev => { ev.preventDefault(); services.guardian(luckyInput.value); luckyInput.blur(); });
        const presets = el('div', null, g, 'wn-acts'); presets.style.margin = '4px 0 6px';
        btn(uiText('world.notes.near'), presets, () => services.guardian('17'), 'wn-quiet');
        btn(uiText('world.notes.far'), presets, () => services.guardian('2026'), 'wn-quiet');
        const luckyBig = el('p', '', g, 'wn-big'), luckySay = el('p', '', g, 'wn-say');
        const paintLucky = s => {
          if (document.activeElement !== luckyInput) luckyInput.value = String(s.lucky);
          const r = services.analyze(s.lucky), p2 = r.nearestPrime;
          luckyBig.textContent = r.isPrime ? uiText('world.notes.prime', r.n) : `${r.n} = ${r.factorExpr}`;
          luckySay.textContent = p2 <= 59 ? uiText('world.notes.guardian', p2) : uiText('world.notes.beacon', p2, r.delta ? uiText('world.notes.distance', r.delta) : '');
        };
        paintLucky(store.snapshot());
        el('p', uiText('world.notes.spiral'), n, 'wn-fine');
        el('p', uiText('world.notes.clock'), n, 'wn-fine');
        link(n, uiText('world.notes.shelf'), () => services.go('room', { inside: true, keepNote: true }));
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
      const live = deskSentence(main, uiText('world.notes.add'));
      const ctl = el('div', null, main, 'desk-controls desk-waves');
      const strip = el('div', null, ctl, 'wave-strip'); strip.tabIndex = 0; strip.setAttribute('role', 'slider');
      strip.setAttribute('aria-label', uiText('world.notes.drag')); strip.setAttribute('aria-valuemin', '0'); strip.setAttribute('aria-valuemax', '100');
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
      const play = btn(uiText('world.notes.fromZero'), ctl, () => services.play?.(true), 'desk-primary-inline');
      deskCollapsed(main, uiText('world.notes.fromZero'), () => services.play?.(true));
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
      const { body } = deskRead(read, uiText('world.notes.moreWaves', p.label), n => {
        explorable.renderPrimeWaveLab(n, { data, compact: true, initialMaxX: 60, ...waveLab() });
        el('p', uiText('world.notes.sameData'), n, 'wn-fine');
        link(n, uiText('world.notes.showData'), () => services.openItem('lab:zero-table'));
      });
      return s => {
        const k = s.waves;
        if (k !== lastK) {
          lastK = k;
          const out = draw(k);
          wavePath.setAttribute('d', out.d);
          strip.setAttribute('aria-valuenow', String(k)); strip.setAttribute('aria-valuetext', uiText('world.notes.added', k));
          live.textContent = k === 0 ? uiText('world.notes.noWaves') : uiText('world.notes.average', k, out.rmse.toFixed(2));
          const xsIdx = Math.min(xs.length - 1, Math.round((k / 100) * (xs.length - 1)));
          dot.setAttribute('cx', sx(xs[xsIdx]).toFixed(1)); dot.setAttribute('cy', sy(explorable.computeExplicitPsi([xs[xsIdx]], gammas, k).approx?.[0] ?? 0).toFixed(1));
        }
        if (s.waves >= 100) play.textContent = uiText('world.notes.fromZero');
      };
    }

    function deskLamps(main, read) {
      const p = PS.byId('lamps');
      const DEFAULT_MSG = uiText('world.notes.guess');
      const PEEK_MSG = uiText('world.notes.elsewhere');
      deskHead(main, p.no, p.label);
      const live = deskSentence(main, DEFAULT_MSG);
      const sentenceTxt = live.parentElement?.querySelector('.desk-sentence-txt');
      const ctl = el('div', null, main, 'desk-controls desk-lamps');
      const rail = el('div', null, ctl, 'lamp-rail'); rail.tabIndex = 0; rail.setAttribute('role', 'slider'); rail.setAttribute('aria-label', uiText('world.notes.lampRow')); rail.setAttribute('aria-valuemin', '1'); rail.setAttribute('aria-valuemax', '100');
      el('span', null, rail, 'lamp-redline');
      const gMin = gammas[0], gMax = gammas[gammas.length - 1];
      const pips = gammas.map((g, i) => { const d = el('span', null, rail, 'lamp-pip'); d.style.left = `${(i / (gammas.length - 1)) * 100}%`; d.style.bottom = `${6 + ((g - gMin) / (gMax - gMin)) * 74}%`; return d; });
      const lit = el('span', null, rail, 'lamp-lit'); lit.setAttribute('aria-hidden', 'true');
      let peeked = false;
      const syncPeekUi = () => {
        if (sentenceTxt) sentenceTxt.textContent = peeked ? PEEK_MSG : DEFAULT_MSG;
        peekBtn.textContent = peeked ? uiText('world.notes.again') : uiText('world.notes.peek');
        peekBtn.setAttribute('aria-pressed', String(peeked));
        collapsed.textContent = peeked ? uiText('world.notes.again') : uiText('world.notes.peek');
      };
      const doPeek = () => { peeked = true; syncPeekUi(); services.peekSide?.(); };
      const peekBtn = btn(uiText('world.notes.peek'), ctl, doPeek, 'desk-primary-inline');
      peekBtn.setAttribute('aria-pressed', 'false');
      const collapsed = deskCollapsed(main, uiText('world.notes.peek'), doPeek);
      deskMore(main);
      const pick = e => { const r = rail.getBoundingClientRect(); if (!r.width) return; const n = Math.min(100, Math.max(1, Math.round(((e.clientX - r.left) / r.width) * 99) + 1)); if (peeked) { peeked = false; syncPeekUi(); } if (n !== store.get('zero')) store.set({ zero: n }); };
      rail.addEventListener('pointerdown', e => { e.preventDefault(); try { rail.setPointerCapture(e.pointerId); } catch {} pick(e); const move = ev => pick(ev), up = () => { rail.removeEventListener('pointermove', move); rail.removeEventListener('pointerup', up); rail.removeEventListener('pointercancel', up); }; rail.addEventListener('pointermove', move); rail.addEventListener('pointerup', up); rail.addEventListener('pointercancel', up); });
      rail.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); if (peeked) { peeked = false; syncPeekUi(); } store.set({ zero: Math.min(100, Math.max(1, store.get('zero') + (e.key === 'ArrowRight' ? 1 : -1))) }); } });
      let spreadBtn = null;
      const syncFoldBtns = s => {
        if (spreadBtn) { spreadBtn.textContent = s.spread ? uiText('world.notes.row') : uiText('world.notes.beads'); spreadBtn.setAttribute('aria-pressed', String(s.spread)); }
      };
      const { body } = deskRead(read, uiText('world.notes.moreLamps', p.label), n => {
        const ctlRow = el('div', null, n, 'wn-acts'); ctlRow.style.marginBottom = '10px';
        spreadBtn = btn('', ctlRow, () => store.set({ spread: !store.get('spread') }), 'wn-quiet');
        syncFoldBtns(store.snapshot());
        explorable.renderZeroSpacingLab(n, { data, compact: true });
        el('p', uiText('world.notes.method'), n, 'wn-fine');
        el('p', uiText('world.notes.gaps'), n, 'wn-fine');
        link(n, uiText('world.notes.table'), () => services.openItem('lab:zero-table'));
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
        rail.setAttribute('aria-valuetext', describeLamp(s.zero, true));
        live.textContent = describeLamp(s.zero);
      };
    }

    function deskSea(main, read) {
      const p = PS.byId('sea');
      deskHead(main, p.no, p.label);
      const live = deskSentence(main, uiText('world.notes.dragLamp'));
      const ctl = el('div', null, main, 'desk-controls desk-sea');
      const track = el('div', null, ctl, 'sea-track'); track.tabIndex = 0; track.setAttribute('role', 'slider'); track.setAttribute('aria-label', uiText('world.notes.dragHint')); track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', '100');
      el('span', uiText('world.notes.half'), track, 'sea-line-label');
      el('span', null, track, 'sea-redline');
      const lamp = el('span', null, track, 'sea-lamp'); lamp.setAttribute('aria-hidden', 'true');
      const tag = el('span', uiText('world.notes.simulation'), ctl, 'desk-mock');
      const toggle = () => store.set({ detune: store.get('detune') > 0 ? 0 : 100 });
      const mainBtn = btn(uiText('world.notes.reset'), ctl, toggle, 'desk-primary-inline');
      const collapsed = deskCollapsed(main, uiText('world.notes.pull'), () => store.set({ detune: 60 }));
      deskMore(main);
      const frac = e => { const r = track.getBoundingClientRect(); if (!r.width) return 0; const lineX = r.left + r.width * 0.12; return Math.min(1, Math.max(0, (e.clientX - lineX) / (r.width * 0.8))); };
      const setD = f => { const v = Math.round(f * 100); if (v !== store.get('detune')) store.set({ detune: v }); };
      track.addEventListener('pointerdown', e => { e.preventDefault(); try { track.setPointerCapture(e.pointerId); } catch {} setD(frac(e)); const move = ev => setD(frac(ev)), up = () => { track.removeEventListener('pointermove', move); track.removeEventListener('pointerup', up); track.removeEventListener('pointercancel', up); }; track.addEventListener('pointermove', move); track.addEventListener('pointerup', up); track.addEventListener('pointercancel', up); });
      track.addEventListener('dblclick', () => store.set({ detune: 0 }));
      track.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); store.set({ detune: Math.min(100, Math.max(0, store.get('detune') + (e.key === 'ArrowRight' ? 5 : -5))) }); } });
      const { body } = deskRead(read, uiText('world.notes.moreLine', p.label), n => {
        el('p', uiText('world.notes.thought'), n, 'wn-fine');
        const eraSeg = seg(n, uiText('world.notes.era'), [['1896', uiText('world.notes.boundary')], ['2026', uiText('world.notes.era2026')]], era => store.set({ era }));
        eraSeg(store.get('era'));
        el('p', uiText('world.notes.curtain', claim()), n, 'wn-fine');
        link(n, uiText('world.notes.families'), () => (services.openRoomView ? services.openRoomView('home') : services.openStory('board:2026')));
        link(n, uiText('world.notes.library'), () => (services.openRoomView ? services.openRoomView('shelf') : services.openTruth()));
      });
      let lastDet = -1;
      return s => {
        const d = s.detune;
        if (d === lastDet) return;
        lastDet = d;
        const f = d / 100;
        lamp.style.left = `${12 + f * 80}%`;
        track.setAttribute('aria-valuenow', String(d));
        track.setAttribute('aria-valuetext', d ? uiText('world.notes.offset', d) : uiText('world.notes.aligned'));
        mainBtn.textContent = d > 0 ? uiText('world.notes.reset') : uiText('world.notes.pull');
        mainBtn.setAttribute('aria-pressed', String(d > 0));
        collapsed.textContent = d > 0 ? uiText('world.notes.reset') : uiText('world.notes.pull');
        collapsed.onclick = d > 0 ? () => store.set({ detune: 0 }) : () => store.set({ detune: 60 });
        live.textContent = d > 0 ? mockNote() : '';
      };
    }

    function deskFront(main, read) {
      deskHead(main, '', uiText('world.notes.all'));
      const live = deskSentence(main, uiText('world.notes.overview'));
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
      btn(uiText('world.notes.direct'), moreRow, () => services.go('room', { inside: true, keepNote: true }), 'desk-primary-inline desk-room-enter');
      const acts = el('div', null, main, 'desk-collapsed-acts desk-collapsed-only');
      btn(uiText('world.notes.begin'), acts, () => services.go('isles'), 'desk-primary');
      btn(uiText('world.notes.enter'), acts, () => services.go('room', { inside: true, keepNote: true }), 'desk-step');
      return () => {};
    }

    function buildRoomDesk(main, read, roomHost) {
      const p = PS.byId('room');
      deskHead(main, p.no, roomHost ? p.label : uiText('building.exterior'));
      if (!roomHost) {
        const live = deskSentence(main, uiText('world.notes.inside'));
        live.textContent = '';
        const ctl = el('div', null, main, 'desk-controls desk-room');
        btn(window.ResearchBuilding.floorLabel(1), ctl, () => services.go('room', { inside: true, keepNote: true }), 'desk-step is-primary');
        upperFloors(ctl, true);
        const quick = el('div', null, ctl, 'desk-room-zones');
        for (const [zid, zlabel] of [['home', uiText('world.notes.overviewTab')], ['feed', uiText('world.notes.feed')], ['screen', uiText('world.notes.cinema')], ['shelf', uiText('world.notes.east')]]) {
          btn(zlabel, quick, () => {
            if (services.openRoomView) services.openRoomView(zid, { expandSplit: false });
            else services.go('room', { inside: true, keepNote: true });
          }, 'desk-step');
        }
        deskCollapsed(main, uiText('world.notes.enter'), () => services.go('room', { inside: true, keepNote: true }));
        deskMore(main);
        const { body: readBody } = deskRead(read, uiText('world.notes.brand', p.label), n => {
          el('p', uiText('world.notes.directions'), n, 'wn-fine');
        });
        return () => {};
      }
      const live = deskSentence(main, uiText('world.notes.interact'));
      live.textContent = '';
      const ctl = el('div', null, main, 'desk-controls desk-room');
      const quick = el('div', null, ctl, 'desk-room-zones');
      for (const [zid, zlabel] of [['home', uiText('world.notes.overviewTab')], ['feed', uiText('world.notes.feed')], ['screen', uiText('world.notes.cinema')], ['shelf', uiText('world.notes.east')]]) {
        btn(zlabel, quick, () => services.openRoomView?.(zid), 'desk-step');
      }
      deskCollapsed(main, uiText('world.notes.ipad'), () => services.openRoomView?.('home'));
      let mounted = null;
      deskRead(read, uiText('world.notes.tablet', p.label), n => {
        const host = el('div', null, n, 'room-mount research-room is-desk');
        const ensure = () => {
          if (mounted || !services.mountRoom) return;
          mounted = services.mountRoom(host, {
            isSplit: true,
            isExpanded: () => activePanelMode() === 'read',
            setPanelMode: mode => { commitPanel(mode); setTimeout(() => { try { mounted?.render?.(); } catch {} }, 30); }
          });
        };
        ensure();
      });
      return () => {};
    }

    function buildDeskAnswer(main, read) {
      const kind = asked.kind, [name, plain, deep] = WHAT[kind], extra = kind === 'isle' && asked.isle ? ` · ${asked.isle}` : kind === 'lamp' && asked.zero ? uiText('world.notes.lamp', asked.zero) : kind === 'guardian' && asked.number ? ` · ${asked.number}` : '';
      deskHead(main, '', name + extra);
      const live = deskSentence(main, plain);
      live.textContent = '';
      const ctl = el('div', null, main, 'desk-controls desk-answer');
      const acts = el('div', null, ctl, 'wn-acts');
      const sc = SCENE_OF[kind];
      if (asked.go) btn(uiText('world.notes.visit'), acts, () => { const go = asked.go; asked = null; go(); }, 'desk-primary-inline');
      if (sc !== null) btn(uiText('world.notes.scene'), acts, () => services.tell(sc), 'wn-quiet');
      btn(uiText('world.notes.return'), acts, () => { asked = null; brief = false; render(true); }, 'wn-quiet');
      deskRead(read, name + extra, n => { el('p', deep, n, 'wn-fine'); if (kind === 'eclipse') el('p', uiText('world.notes.eclipse'), n, 'wn-fine'); });
      deskMore(main);
      return () => {};
    }

    const DESK = { waves: deskWaves, sea: deskSea, lamps: deskLamps, isles: deskIsles, room: (main, read) => buildRoomDesk(main, read, false), front: deskFront };

    function buildDesk(s, { roomHost }) {
      root.replaceChildren();
      root.scrollTop = 0;
      root.classList.toggle('is-arriving', Boolean(s.travelling));
      root.classList.toggle('is-room', Boolean(roomHost));
      const handle = el('div', null, root, 'desk-handle');
      handle.tabIndex = 0; handle.setAttribute('role', 'separator'); handle.setAttribute('aria-orientation', 'horizontal');
      handle.setAttribute('aria-label', uiText('world.notes.resize')); handle.setAttribute('aria-valuemin', '0'); handle.setAttribute('aria-valuemax', '2');
      const main = el('div', null, root, 'desk-main');
      const read = el('section', null, root, 'desk-read'); read.setAttribute('aria-label', uiText('world.notes.more'));
      if (asked) refresh = buildDeskAnswer(main, read);
      else if (roomHost) refresh = buildRoomDesk(main, read, true);
      else refresh = (DESK[s.place] || DESK.front)(main, read);
      // fixed quiet icons: listen + sound, with visible names on hover/focus and for screen readers
      const quiet = el('div', null, root, 'desk-quiet');
      const placeId = roomHost ? 'room' : s.place;
      const hear = btn('▶', quiet, () => services.tell(PS.storyOfPlace(placeId)), 'desk-ico');
      hear.title = uiText('world.notes.listen', PS.byId(placeId).label); hear.setAttribute('aria-label', hear.title);
      const snd = btn('♪', quiet, () => { store.set({ sound: !store.get('sound') }); if (store.get('sound')) services.tone(store.get('zero')); }, 'desk-ico desk-snd');
      const sndPaint = st => { snd.setAttribute('aria-pressed', String(st.sound)); snd.classList.toggle('is-on', st.sound); snd.title = st.sound ? uiText('world.notes.mute') : uiText('world.notes.enable'); snd.setAttribute('aria-label', st.sound ? uiText('world.notes.on') : uiText('world.notes.off')); };
      sndPaint(s);
      const next = PS.nextPlace(placeId);
      if (next && !roomHost) { const np = PS.byId(next); const go = btn(uiText('world.notes.next', np.label), root, () => { asked = null; services.go(next, { keepNote: true }); }, 'desk-next'); go.dataset.place = next; }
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
        if (splitNow) {
          measureStageTop();
          document.documentElement.style.setProperty('--stage-top', `${stageTopPx}px`);
          return services.shift(0, 0);
        }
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
      const tabOn = world && s.settled && !s.note && !s.travelling && s.story < 0; tab.hidden = !tabOn; if (tabOn) { tab.querySelector('span').textContent = s.place === 'front' ? uiText('world.notes.firstStop') : uiText('world.notes.fieldNotes'); tab.querySelector('b').textContent = s.place === 'front' ? uiText('world.notes.explore') : `${p.no} ${p.label}`; }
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
    return { render, what, layout, setPanelMode: mode => commitPanel(mode) };
  }
  window.WorldNotes = Object.freeze({ mount, get CLAIM() { return claim(); }, get MOCK() { return mockNote(); } });
})();
