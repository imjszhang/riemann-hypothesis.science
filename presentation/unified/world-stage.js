/* 舞台：世界的画布、手势、键盘、休眠，以及地点之间的行程。
 * All viewer-facing state lives in the PlaceState store handed in by the page. This file translates input into store
 * changes and store changes into the world, and never keeps a second copy. */
(() => {
  'use strict';
  const CL = window.CriticalLine; if (!CL) return;
  const { clamp } = CL.math, nextFrame = () => new Promise(r => { let d = false; const f = () => { if (!d) { d = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
  /* Pointer-only guidance is what a reader in a chat split pane needs first; keyboard keys are added only once the page has focus. */
  const KEYS = {
    front: ['拖动环绕', '滚轮走近', '点一处，问它是什么'], waves: ['左右拖动下屏的线', '拖到 0 或 100', '点桥听它的音'],
    sea: ['滚轮沿红线航行', '点帷幕换年代', '拖动下屏的灯'], lamps: ['拖动下屏的灯排', '拖动环顾', '点圆顶或门进去'],
    isles: ['拖动下屏的素数尺', '滚轮走进街道', '点岛直接前往'], room: ['点高窗，进入教室', '点下屏的黑板']
  };
  const KEYBOARD = {
    front: '空格 拆成波浪 · X 推偏一个零点', waves: '空格 逐道叠加 · ← → 增减一道', sea: 'X 推偏第一零点',
    lamps: '← → 换一盏灯 · Enter 进入天文台', isles: '← → 换一座岛', room: 'Enter 穿窗进入教室 · Esc 回到正面'
  };
  const TOUCH = {
    front: ['拖动环绕', '点一处，问它是什么'], waves: ['左右拖动下屏的线', '点桥听它的音'], sea: ['双指沿红线航行', '拖动下屏的灯'],
    lamps: ['拖动下屏的灯排', '点圆顶或门进去'], isles: ['拖动下屏的素数尺', '点岛前往'], room: ['点高窗，进入教室', '点下屏的黑板']
  };

  CL.mount = function mount({ root, THREE, zeros, computeExactPsi, residuals = null, spacings = null, store, services = {}, onState = () => {}, onError = () => {} }) {
    const canvas = root.querySelector('canvas'), hint = root.querySelector('.cl-hint'), cover = root.querySelector('.cl-cover'), tip = root.querySelector('.cl-tip'), dissolve = document.querySelector('.cl-dissolve');
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)'), still = () => Boolean(mq?.matches), coarse = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches), tall = () => window.innerWidth <= 540;
    let world = null, building = null, active = false, busy = false, isTall = null, hintTimer = 0, holdTimer = 0, tapTimer = 0, gen = 0, cv = canvas, hover = null, lastHover = 0, sync = false, dimmed = false, deskBusy = false, pageFocused = false, idleNow = false, idleTimer = 0;
    const pointers = new Map(); let gesture = null, lastTap = 0, moved = 0, lastMove = 0, multi = 0, multiAt = 0, downAt = null, keyFocus = null;

    // ── one line of guidance, once per place ──
    const seen = new Set();
    function showHint(id = store.get('place'), ms = 6800) {
      const lines = coarse ? TOUCH[id] : KEYS[id]; clearTimeout(hintTimer);
      if (!lines || !lines.length) return;
      const kb = !coarse && pageFocused && KEYBOARD[id] ? ` · ${KEYBOARD[id]}` : '';
      hint.textContent = lines.join(' · ') + kb; hint.classList.add('is-on');
      hintTimer = setTimeout(() => hint.classList.remove('is-on'), ms);
    }
    const hideHint = () => { clearTimeout(hintTimer); hint.classList.remove('is-on'); };
    /* A hint disappears for good after the first successful operation in that place. */
    const usedHint = () => { const id = store.get('place'); seen.add(id); hideHint(); };
    const focusedNow = () => { try { return document.hasFocus ? document.hasFocus() : true; } catch { return true; } };
    const onPageFocus = () => { pageFocused = focusedNow(); if (pageFocused && active && !dimmed && !tale() && !seen.has(store.get('place'))) showHint(store.get('place'), 5200); };
    const onPageBlur = () => { pageFocused = false; };
    const tale = () => (services.story?.()?.active ? services.story() : null);
    const settle = () => { if (!store.get('settled')) store.set({ settled: true }); };

    // ── store → world ──
    function apply(s, changed) {
      if (!world) return; const p = world.places;
      if ('night' in changed) world.setNight(s.night, still());
      if ('detuned' in changed) world.setDetuned(s.detuned);
      if ('detune' in changed && !sync) world.setDetune?.(s.detune / 100);
      if ('waves' in changed && !sync) world.setWaves(s.waves);
      if ('zero' in changed) p.setZero(s.zero);
      if ('digits' in changed) p.setDigits(s.digits);
      if ('spread' in changed) p.setSpread(s.spread);
      if ('era' in changed) p.setEra(s.era);
      if ('lucky' in changed) p.setGuardian(services.analyze(s.lucky));
    }
    store.subscribe((s, changed) => { apply(s, changed); });
    const applyAll = () => { const s = store.snapshot(); apply(s, { night: 0, zero: 0, digits: 0, spread: 0, era: 0, lucky: 0 }); world.setDetune?.(s.detune / 100); if (Math.abs(s.waves - world.waveCount()) > 0.01 || world.state.seq === 'stone') world.setWaves(s.waves, { immediate: true }); };

    // ── world → store ──
    function onWorld(type, v) {
      const mirror = patch => { sync = true; try { store.set(patch); } finally { sync = false; } };
      if (type === 'waves') mirror({ waves: v }); else if (type === 'sequence' && (v === 'waves' || v === 'stair')) mirror({ waves: v === 'stair' ? 100 : 0 });
      else if (type === 'detune') mirror({ detuned: Boolean(v) }); else if (type === 'settled') { settle(); showHint('front'); } else if (type === 'bell') services.bell?.(v);
      onState({ type, value: v, state: world?.state ?? null });
    }
    async function ensure() {
      const t = tall(); if (world && t === isTall) return world; if (building) return building;
      if (world) { world.dispose(); world = null; const c = document.createElement('canvas'); c.className = cv.className; c.setAttribute('aria-hidden', 'true'); cv.replaceWith(c); cv = c; }
      isTall = t; const my = ++gen;
      building = CL.createWorld({ THREE, canvas: cv, zeros, computeExactPsi, residuals, spacings, portrait: t, reducedMotion: still(), isCancelled: () => my !== gen, onEvent: onWorld })
        .then(w => { world = w; api.world = w; w.setNight(store.get('night'), true); return w; }).finally(() => { building = null; });
      return building;
    }
    /* Crossing the narrow layout rebuilds the world once, serially: rapid resizes queue one more pass instead of racing. */
    let fitBusy = false, fitAgain = false;
    const fit = () => {
      if (!active || deskBusy) return;
      if (fitBusy || building) { fitAgain = true; return; }
      if (!world) return;
      if (tall() !== isTall) {
        fitBusy = true; const at = store.get('place'); tale()?.detach();
        ensure().then(w => { w.resize(root.clientWidth, root.clientHeight); applyAll(); if (active && w === world) { tale()?.attach(w); w.start(); if (at !== 'front') w.go(at, { ...targets(), quick: true }); wake(); } })
          .catch(onError).finally(() => { fitBusy = false; if (fitAgain || tall() !== isTall) { fitAgain = false; clearTimeout(fitTimer); fitTimer = setTimeout(fit, 30); } });
        return;
      }
      world.resize(root.clientWidth, root.clientHeight);
    };
    let fitTimer = 0; const onResize = () => { clearTimeout(fitTimer); const needTall = Boolean(world) && tall() !== isTall; fitTimer = setTimeout(fit, needTall ? 280 : 90); };
    /* While the desk handle is dragged the canvas is cropped, not resized; resolution returns when the handle rests. */
    const resizeNow = () => { if (deskBusy) return; if (world && active && root.clientWidth > 0 && root.clientHeight > 0) world.resize(root.clientWidth, root.clientHeight); };
    function setDeskBusy(v) { const on = Boolean(v); if (on === deskBusy) return; deskBusy = on; if (!deskBusy) { resizeNow(); wake(); } }
    /* Off to chat: lower the frame rate after a while; any pointer, key or focus brings it straight back. */
    function wake() {
      clearTimeout(idleTimer);
      if (idleNow) { idleNow = false; world?.setIdle?.(false); }
      if (!active || dimmed || tale()) return;
      idleTimer = setTimeout(() => { if (!active || dimmed || tale() || document.hidden) return; idleNow = true; world?.setIdle?.(true); }, 12000);
    }
    const nap = () => { clearTimeout(idleTimer); if (active && !dimmed && !idleNow) { idleNow = true; world?.setIdle?.(true); } };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resizeNow()) : null;
    ro?.observe(root);
    const targets = () => ({ isle: store.get('isle'), zero: store.get('zero') });

    // ── travel ──
    /* With reduced motion the last frame stays on a sheet of its own and thins out over the new view: no flight, no blank. */
    function holdFrame() { if (!dissolve || !world) return; const c = dissolve.querySelector('canvas'); c.width = cv.width; c.height = cv.height; world.stepOnce(0); c.getContext('2d').drawImage(cv, 0, 0); dissolve.classList.remove('is-gone'); dissolve.hidden = false; }
    async function releaseFrame() { if (!dissolve || dissolve.hidden) return; await nextFrame(); await nextFrame(); dissolve.classList.add('is-gone'); await new Promise(r => setTimeout(r, 300)); dissolve.hidden = true; }
    let trip = 0;
    async function travel(id, opts = {}) {
      if (!world || !active) return false; tale()?.finish('leave'); const my = ++trip, from = store.get('place'); tipOff(); settle(); wake(); if (still()) holdFrame(); if (id !== from) hideHint();
      const isle = opts.isle ?? store.get('isle'), zero = opts.zero ?? store.get('zero'), far = opts.isle === 'far'; store.set({ place: id, travelling: true, ...(far ? {} : { isle }), zero });
      const done = await world.go(id, { isle, zero }); if (still()) releaseFrame(); if (my !== trip) return false; store.set({ travelling: false, ...(done !== false && id !== from && id !== 'front' ? { note: true } : {}) });
      if (done !== false && id !== from && !seen.has(id)) showHint(id); return done !== false;
    }

    // ── what the viewer is looking at ──
    const PLACE_OF = { lamp: 'lamps', bridge: 'waves', isle: 'isles', well: 'sea', veil: 'sea', star: 'isles' };
    const placeOf = h => (!h ? null : h.kind === 'place' ? h.place : h.kind === 'isle' && h.isle === 43 ? 'room' : PLACE_OF[h.kind] || null);
    function gaze() { // with nothing under the pointer: the nearest anchor to the middle of the picture
      if (keyFocus) return keyFocus; const h = placeOf(hover); if (h) return h; if (!world) return null; const L = world.layout, at = { lamps: L.lampPos(L.gamma0 || 14.1347), waves: [-120, 96, -339], sea: [12, 30, -330], isles: world.isles.find(j => j.x === 19).world.toArray(), room: world.isles.find(j => j.x === 43).world.toArray() };
      const w = root.clientWidth, hh = root.clientHeight; let best = null, bd = 1e9; for (const [k, p] of Object.entries(at)) { const s = world.screenOf(p); if (s[2] > 1 || k === store.get('place')) continue; const d = Math.hypot((s[0] - w / 2) / w, (s[1] - hh / 2) / hh); if (d < bd) { bd = d; best = k; } } return best;
    }
    /* A click first answers „what is this“ on the paper; if the thing is worked on somewhere else, the paper offers the way there. */
    const WHAT_OF = { eclipse: 'eclipse', bridge: 'bridge', lamp: 'lamp', well: 'sea', veil: 'veil', isle: 'isle', star: 'guardian', line: 'line', sea: 'sea' };
    function use(h) {
      const here = store.get('place'), pl = placeOf(h); if (!h) return false; settle(); if (h.kind === 'riemann') { services.tell?.(h.scene); return true; } if (h.kind === 'door') { services.enterInterior?.(h.door); return true; } const thing = h.kind === 'place' ? { lamps: 'lamp', sea: 'sea' }[h.place] : WHAT_OF[h.kind];
      if (thing && !(h.kind === 'isle' && h.isle === 43)) { const away = pl && pl !== here; if (h.zero) store.set({ zero: h.zero }); if (h.kind === 'bridge') { world.places.pluck(h.zero); services.tone?.(h.zero); } if (h.kind === 'well') services.tone?.(h.zero); if (h.kind === 'star') store.set({ lucky: h.number }); if (h.kind === 'isle' && here === 'isles') services.go('isles', { isle: h.isle, keepNote: true });
        else if (h.kind === 'lamp' && here === 'lamps') services.go('lamps', { zero: h.zero, keepNote: true }); services.what?.(thing, { ...h, go: away ? () => act(h) : null }); return true; }
      return act(h);
    }
    function act(h) { // travel to where it can be acted on
      const here = store.get('place'), pl = placeOf(h); if (!h) return false;
      if (h.kind === 'door') { services.enterInterior?.(h.door); return true; }
      if (h.kind === 'bridge') { store.set({ zero: h.zero }); world.places.pluck(h.zero); services.tone?.(h.zero); if (here !== 'waves') services.go('waves'); return true; }
      if (h.kind === 'lamp' || h.kind === 'well') { store.set({ zero: h.zero }); if (here === 'sea' && h.kind === 'well') { services.tone?.(h.zero); services.note?.(true); } else services.go('lamps', { zero: h.zero }); return true; }
      if (h.kind === 'veil') { if (here !== 'sea') services.go('sea'); else { const E = window.PlaceState.ERAS; store.set({ era: E[(E.indexOf(store.get('era')) + 1) % E.length] }); services.note?.(true); } return true; }
      if (h.kind === 'isle') { if (h.isle === 43 && here !== 'isles') services.go('room'); else services.go('isles', { isle: h.isle }); return true; }
      if (h.kind === 'star') { store.set({ lucky: h.number }); services.note?.(true); return true; }
      if (pl) { services.go(pl); return true; } return false;
    }
    const pickAt = (x, y) => world?.cast.pick(x, y) || world?.pick(x, y) || null;
    const tipOff = () => { hover = null; if (tip) tip.hidden = true; root.style.cursor = ''; };
    function tipAt(x, y) { if (!world || busy || dimmed || tale()) return; const t = performance.now(); if (t - lastHover < 45) return; lastHover = t; const h = pickAt(x, y); hover = h; keyFocus = null; root.style.cursor = h ? 'pointer' : 'grab'; if (!tip) return; if (!h) { tip.hidden = true; return; } tip.textContent = h.label; tip.hidden = false; const w = tip.offsetWidth; tip.style.transform = `translate(${Math.round(clamp(x + 16, 8, root.clientWidth - w - 8))}px,${Math.round(clamp(y - 34, 8, root.clientHeight - 40))}px)`; }

    // ── keyboard ──
    const isControl = el => Boolean(el?.closest?.('input,select,textarea,button,a[href],summary,[contenteditable=""],[contenteditable="true"],[role="button"],[role="slider"],[role="tab"]')), typing = el => /^(INPUT|SELECT|TEXTAREA)$/.test(el?.tagName || '') || el?.isContentEditable;
    const step = d => { const here = store.get('place'); if (here === 'waves') store.set({ waves: clamp(Math.round(world.waveCount()) + d, 0, 100) }); else if (here === 'lamps') store.set({ zero: clamp(store.get('zero') + d, 1, 100) }); else if (here === 'isles') { const X = world.isles.map(j => j.x), i = X.indexOf(store.get('isle')); services.go('isles', { isle: X[(i + d + X.length) % X.length] }); } else { world.drag(-60 * d, 0, 0.12); world.release(); } };
    const onKey = e => {
      if (!active || busy || dimmed || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || services.blocked?.()) return; const el = document.activeElement; if (typing(el) || typing(e.target)) return;
      const k = e.key, held = isControl(el) || isControl(e.target); if (held && (k === ' ' || k === 'Enter' || k.startsWith('Arrow'))) return;
      const t = tale(); if (t) { if (k === ' ' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) t.toggle(); } else if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); if (!e.repeat) t.jump(k === 'ArrowLeft' ? -1 : 1); } else if (k === 'Escape') { e.preventDefault(); t.finish('skip'); } return; }
      if (k === ' ' || e.code === 'Space') { e.preventDefault(); if (!e.repeat) { settle(); world?.toggleWaves(); } return; }
      if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); settle(); step(k === 'ArrowLeft' ? -1 : 1); return; } if (k === 'ArrowUp' || k === 'ArrowDown') { e.preventDefault(); settle(); world?.zoomBy(k === 'ArrowUp' ? 0.35 : -0.35); return; } if (e.repeat) return;
      if (k === 'x' || k === 'X') { settle(); store.set({ detuned: !store.get('detuned') }); } else if (k === 't' || k === 'T') { settle(); services.toggleNight?.(); } else if (k === 'r' || k === 'R') replay();
      else if (k >= '1' && k <= '5') services.go(window.PlaceState.PLACES[Number(k)].id); else if (k === '0' || k === 'Home') services.go('front');
      else if (k === 'Enter' || ((k === 'e' || k === 'E') && store.get('place') === 'lamps')) { e.preventDefault(); const here = store.get('place'); if (here === 'lamps' && services.enterInterior) { services.enterInterior('observatory'); } else if (here === 'front') { const g = gaze(); if (g) services.go(g); } else if (here === 'room') services.go('room', { inside: true }); else if (hover && placeOf(hover) && placeOf(hover) !== here) use(hover); else services.note?.(!store.get('note')); }
      else if (k === 'Escape') { e.preventDefault(); back(); }
    };
    /* Esc climbs one level at a time and always ends at the front view. */
    function back() { settle(); if (store.get('note')) return services.note?.(false); if (store.get('place') !== 'front') return services.go('front'); return world?.faceFront(); }
    /* R: hear it again from the first sentence. */
    function replay() { settle(); services.tell?.(0); }
    function toFront() { store.set({ note: false, place: 'front', detuned: false, travelling: false }); trip++; world?.replay(); sync = true; store.set({ waves: 100 }); sync = false; }

    // ── pointer ──
    const local = e => { const r = root.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, gap = () => { const p = [...pointers.values()]; return p.length < 2 ? 0 : Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); };
    const onDown = e => {
      if (!active || busy || dimmed || isControl(e.target) || (e.pointerType === 'mouse' && e.button !== 0)) return; if (isControl(document.activeElement)) document.activeElement.blur(); try { root.setPointerCapture(e.pointerId); } catch {}
      const p = local(e); pointers.set(e.pointerId, p); lastMove = performance.now(); clearTimeout(holdTimer);
      if (tale()) { moved = 0; multi = 1; downAt = p; gesture = 'tale'; tale().pointer('down'); return; }
      if (pointers.size === 1) { moved = 0; multi = 1; downAt = p; gesture = 'drag'; if (e.pointerType !== 'mouse') holdTimer = setTimeout(() => { if (moved < 9 && multi === 1 && pointers.size === 1) { gesture = 'held'; settle(); navigator.vibrate?.(18); store.set({ detuned: !store.get('detuned') }); } }, 620); }
      else { multi = Math.max(multi, pointers.size); if (pointers.size === 2) { multiAt = performance.now(); gesture = 'pinch'; } }
    };
    const onMove = e => {
      if (!active) return; const p = local(e), q = pointers.get(e.pointerId); if (!q) { if (e.pointerType === 'mouse') tipAt(p[0], p[1]); return; }
      const d0 = gap(); pointers.set(e.pointerId, p); moved += Math.hypot(p[0] - q[0], p[1] - q[1]); const now = performance.now(), dt = (now - lastMove) / 1000; lastMove = now;
      if (gesture === 'tale') { if (moved > 5 && !tale()?.pointer('move', p[0] - q[0], p[1] - q[1], root.clientWidth)) world?.drag(p[0] - q[0], p[1] - q[1], dt); return; }
      if (gesture === 'drag' && moved > 5) { settle(); if (tip) tip.hidden = true; root.style.cursor = 'grabbing'; usedHint(); world?.drag(p[0] - q[0], p[1] - q[1], dt); }
      else if (gesture === 'pinch' && pointers.size === 2) { settle(); const d1 = gap(); if (d0 > 8 && d1 > 8) { const c = [...pointers.values()]; world?.zoomBy(Math.log(d1 / d0) * 2.1, (c[0][0] + c[1][0]) / 2, (c[0][1] + c[1][1]) / 2); } }
    };
    const onUp = e => {
      if (!pointers.has(e.pointerId)) return; const p = local(e); pointers.delete(e.pointerId); clearTimeout(holdTimer); root.style.cursor = ''; if (pointers.size) return; world?.release(); const now = performance.now(); if (gesture === 'tale') { gesture = null; tale()?.pointer('up'); if (e.type !== 'pointercancel' && moved < 6 && tale() && !tale().asking && !tale().ended) tale().toggle(); return; } if (e.type === 'pointercancel') { gesture = null; return; }
      if (multi >= 2) { if (moved < 26 && now - multiAt < 420) { if (multi === 2) services.toggleNight?.(); else replay(); } gesture = null; return; }
      if (gesture === 'drag' && moved < 6 && downAt) {
        if (e.pointerType === 'mouse') { const h = pickAt(p[0], p[1]); if (h) { use(h); usedHint(); } else if (store.get('place') === 'room') { services.go('room', { inside: true }); usedHint(); } }
        else if (now - lastTap < 340) { lastTap = 0; clearTimeout(tapTimer); settle(); world?.toggleWaves(); }
        else { lastTap = now; clearTimeout(tapTimer); tapTimer = setTimeout(() => { if (!active || busy) return; const h = pickAt(p[0], p[1]); if (h) use(h); else if (store.get('place') === 'room') services.go('room', { inside: true }); }, 350); }
      }
      gesture = null;
    };
    const onWheel = e => { if (!active || busy || dimmed) return; e.preventDefault(); if (tale()) return; settle(); usedHint(); const u = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 400 : 1, p = local(e); world?.zoomBy(clamp(-e.deltaY * u, -160, 160) * 0.0021, p[0], p[1]); };
    root.addEventListener('pointerdown', onDown); root.addEventListener('pointermove', onMove); root.addEventListener('pointerup', onUp); root.addEventListener('pointercancel', onUp); root.addEventListener('pointerleave', () => { if (!pointers.size) tipOff(); }); root.addEventListener('wheel', onWheel, { passive: false }); root.addEventListener('contextmenu', e => e.preventDefault()); window.addEventListener('keydown', onKey); window.addEventListener('resize', onResize);
    for (const t of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) window.addEventListener(t, wake, { passive: true });
    window.addEventListener('focus', () => { onPageFocus(); wake(); });
    window.addEventListener('blur', () => { onPageBlur(); clearTimeout(idleTimer); idleTimer = setTimeout(nap, 650); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) nap(); else { pageFocused = focusedNow(); wake(); } });

    const api = {
      world: null, get active() { return active; }, get busy() { return busy; }, showHint, travel, back, replay, toFront, ensure, gaze, use, holdFrame, releaseFrame, resize: resizeNow, deskBusy: setDeskBusy, hintDone: usedHint, quiet(v) { world?.setQuiet?.(Boolean(v)); },
      /* Opens the world. `place` says where the viewer stands; with a story playing, the world joins it in the middle of its sentence. */
      async activate({ place = 'front' } = {}) {
        active = true; dimmed = false; root.hidden = false; root.classList.remove('is-under'); await nextFrame(); const w = await ensure(); if (!active) return; w.resize(root.clientWidth, root.clientHeight);
        applyAll(); w.setQuiet?.(false); pageFocused = focusedNow(); wake(); const t = tale(); if (t) { t.attach(w); w.start(); store.set({ place: 'front', travelling: false }); await nextFrame(); await nextFrame(); cover.classList.add('is-gone'); onState({ type: 'ready', state: w.state }); return; }
        if (place !== 'front') { w.start(); await w.go(place, { ...targets(), quick: true }); } else { w.debug.st.mode = 'free'; w.debug.st.veil = 0; w.start(); }
        store.set({ place, travelling: false, settled: true, ...(place !== 'front' ? { note: true } : {}) }); await nextFrame(); await nextFrame(); cover.classList.add('is-gone'); wake(); if (!seen.has(place)) showHint(place); onState({ type: 'ready', state: w.state });
      },
      /* From anywhere in the open world into the story: the picture dissolves, nothing flies. */
      tell(play) { if (!world || !active) return false; settle(); hideHint(); tipOff(); trip++; if (!tale()) { holdFrame(); store.set({ note: false, detuned: false, spread: false, place: 'front', travelling: false }); play(); services.story().attach(world); releaseFrame(); } else play(); return true; },
      sleep() { tale()?.finish('leave'); active = false; busy = false; pointers.clear(); clearTimeout(holdTimer); clearTimeout(idleTimer); idleNow = false; hideHint(); tipOff(); world?.stop(true); }, hide() { root.hidden = true; },
      /* Behind a held iPad the world stays in sight as one still, softened frame and costs nothing. */
      dim(v) { dimmed = Boolean(v); if (v) tale()?.finish('leave'); if (!world || !active) return; tipOff(); hideHint(); if (v) world.stop(false); else world.start(); },
      setShift(x, y) { world?.setShift(x, y, still()); },

      /* ── The window. `room` is the classroom's side of the opening: begin / frame / end. ── */
      async enterRoom(room) {
        if (!world || busy) return false; busy = true; trip++; tipOff(); hideHint(); const w = world, pl = w.places; w.setShift(0, 0);
        try {
          if (still()) { holdFrame(); await room.begin(); room.frame(null); active = false; w.stop(true); root.hidden = true; await releaseFrame(); return true; }
          await room.begin(); let covered = false;
          w.onFrame = st => { if (!st.track) return; const f = pl.portalFrame(); room.frame(f); if (f.cover && !covered) { covered = true; w.skipRender(true); } };
          await pl.enterRoom(room.pose()); w.onFrame = null; w.skipRender(false); active = false; w.stop(true); root.hidden = true; return true;
        } finally { w.onFrame = null; busy = false; }
      },
      async leaveRoom(room) {
        if (busy) return false; busy = true; root.hidden = false; const w = await ensure(), pl = w.places; w.resize(root.clientWidth, root.clientHeight); active = true; dimmed = false;
        try {
          applyAll(); cover.classList.add('is-gone'); if (still()) { room.end(); w.debug.place('room'); w.start(); return true; }
          let out = false; w.debug.st.veil = 0; pl.enteredFrom = null; const done = pl.leaveRoom(room.pose()); w.debug.st.shift = [0, 0]; w.debug.st.shiftTo = [0, 0]; // hidden behind the room until the opening shows it
          w.onFrame = st => { if (!st.track || out) return; const f = pl.portalFrame(); w.skipRender(f.dist < -1.6); if (f.inside) room.frame(f, true); else { out = true; room.end(); } }; w.start(); w.skipRender(true); await done; w.onFrame = null; if (!out) room.end(); return true;
        } finally { w.onFrame = null; w.skipRender(false); busy = false; store.set({ travelling: false }); }
      },
      /* The same door for any registered interior. */
      async enterDoor(doorId, side) {
        if (!world || busy) return false; busy = true; trip++; tipOff(); hideHint(); const w = world, pl = w.places; w.setShift(0, 0);
        try {
          if (still()) { holdFrame(); await side.begin(); side.frame(null); active = false; w.stop(true); root.hidden = true; await releaseFrame(); return true; }
          await side.begin(); let covered = false;
          w.onFrame = st => { if (!st.track) return; const f = pl.portalFrame(doorId); side.frame(f); if (f.cover && !covered) { covered = true; w.skipRender(true); } };
          await pl.enterDoor(doorId, side.pose()); w.onFrame = null; w.skipRender(false); active = false; w.stop(true); root.hidden = true; return true;
        } finally { w.onFrame = null; busy = false; }
      },
      async leaveDoor(doorId, side) {
        if (busy) return false; busy = true; root.hidden = false; const w = await ensure(), pl = w.places; w.resize(root.clientWidth, root.clientHeight); active = true; dimmed = false;
        try {
          applyAll(); cover.classList.add('is-gone');
          if (still()) { const done = pl.leaveDoor(doorId, side.pose()); side.end(); w.debug.st.veil = 0; w.start(); await done; return true; }
          let out = false; w.debug.st.veil = 0; const done = pl.leaveDoor(doorId, side.pose()); w.debug.st.shift = [0, 0]; w.debug.st.shiftTo = [0, 0];
          w.onFrame = st => { if (!st.track || out) return; const f = pl.portalFrame(doorId); w.skipRender(f.dist < -1.6); if (f.inside) side.frame(f, true); else { out = true; side.end(); } };
          w.start(); w.skipRender(true); await done; w.onFrame = null; if (!out) side.end(); return true;
        } finally { w.onFrame = null; w.skipRender(false); busy = false; store.set({ travelling: false }); }
      }
    };
    return api;
  };
})();
