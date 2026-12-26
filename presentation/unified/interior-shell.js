/* 共用室内底座：一个渲染器、一间室内、一扇门。
 * Every interior only supplies space, light, exhibits, camera poses, copy and its door; this file owns the renderer,
 * canvas, camera input, hotspots, keyboard/touch, quality, sound, reduced motion, loading and release. */
(() => {
  'use strict';

  let shared = null;

  function getSharedRenderer(THREE) {
    if (shared) return shared;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const canvas = renderer.domElement;
    canvas.className = 'interior-canvas';
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', '室内场景：拖动、滚轮或方向键操作，Esc 回到外面');
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';
    shared = { renderer, canvas };
    return shared;
  }

  function attachCanvasTo(container) {
    if (!shared) return null;
    const { canvas, renderer } = shared;
    if (container && canvas.parentElement !== container) container.append(canvas);
    if (container) container.hidden = false;
    return renderer;
  }

  function detachCanvas(container) {
    if (!shared) return;
    if (container && shared.canvas.parentElement !== container) container.append(shared.canvas);
    else if (!container && shared.canvas.parentElement) shared.canvas.parentElement.removeChild(shared.canvas);
  }

  function create({ stage, ui, store, services = {}, zeros = [], precision = [], data = null, reducedMotion = () => false, onError = () => {} }) {
    const THREE = globalThis.THREE;
    if (!THREE) throw new Error('THREE is required for the interior shell');
    const $ = id => document.getElementById(id);
    const captionEl = $('interiorCaption'), statusEl = $('interiorStatus'), actionsEl = $('interiorActions');
    const fineEl = $('interiorFine'), tipEl = $('interiorTip'), backEl = $('interiorBack');
    const raycaster = new THREE.Raycaster();
    const pointerV = new THREE.Vector2();
    const motionQuery = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') || null;
    let activeId = null, activeDef = null, instance = null, prepared = null, preparedPromise = null;
    let raf = 0, last = 0, portal = false, paused = false, disposed = false;
    let pointer = null, lastHoverAt = 0, lastUiSig = '', renderCount = 0, contextCount = 0;
    let audio = null;
    const listeners = [];

    function on(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      listeners.push([target, type, fn, opts]);
    }
    function offAll() { while (listeners.length) { const [t, ty, fn, o] = listeners.pop(); t.removeEventListener(ty, fn, o); } }

    function sound(kind) {
      if (!store.get('sound')) return;
      try {
        audio ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)();
        if (audio.state === 'suspended') audio.resume?.();
        const t = audio.currentTime, g = audio.createGain(), o = audio.createOscillator();
        g.connect(audio.destination); o.connect(g);
        if (kind === 'gear') {
          o.type = 'triangle'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(72, t + 0.09);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.075, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
          o.start(t); o.stop(t + 0.14);
        } else if (kind === 'limit') {
          o.type = 'triangle'; o.frequency.setValueAtTime(88, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.22);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
          o.start(t); o.stop(t + 0.32);
        } else {
          o.type = 'sine'; o.frequency.setValueAtTime(660, t); o.frequency.exponentialRampToValueAtTime(990, t + 0.18);
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.07, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
          o.start(t); o.stop(t + 0.58);
        }
      } catch { /* audio is optional */ }
    }

    function ensureRenderer() {
      if (!shared) { getSharedRenderer(THREE); contextCount++; }
      return shared;
    }

    function disposeInstance() {
      if (instance) {
        try { instance.dispose?.(); } catch (err) { onError(err); }
      }
      instance = null; activeId = null; activeDef = null; portal = false;
    }
    function releasePrepared() {
      if (prepared && !instance) {
        try { prepared.instance?.dispose?.(); } catch (err) { onError(err); }
      }
      prepared = null; preparedPromise = null;
    }

    async function prepare(id) {
      if (instance && activeId === id) return instance;
      if (prepared && prepared.id === id) return preparedPromise;
      if (instance) disposeInstance();
      releasePrepared();
      const def = window.Interiors?.get?.(id);
      if (!def || typeof def.create !== 'function') throw new Error('未登记的室内场景：' + id);
      const { renderer } = ensureRenderer();
      const build = Promise.resolve().then(() => def.create({
        THREE, renderer, zeros, precision, data, store, sound,
        reducedMotion: () => Boolean(motionQuery?.matches || reducedMotion()),
        services
      })).then(inst => {
        if (!inst || !inst.scene || !inst.camera) throw new Error('室内场景缺少 scene / camera：' + id);
        if (!inst.camera.isPerspectiveCamera) throw new Error('室内场景 camera 不是透视相机');
        prepared = { id, def, instance: inst };
        preparedPromise = Promise.resolve(inst);
        return inst;
      }).catch(err => { preparedPromise = null; throw err; });
      prepared = { id, def, instance: null };
      preparedPromise = build;
      return build;
    }

    function showStage(on) {
      if (stage) stage.hidden = !on;
      if (stage?.parentElement) stage.parentElement.hidden = !on;
    }

    function buildUi() {
      if (captionEl) captionEl.textContent = '';
      if (statusEl) statusEl.textContent = '';
      if (fineEl) fineEl.textContent = '';
      if (actionsEl) actionsEl.replaceChildren();
      if (tipEl) { tipEl.hidden = true; tipEl.textContent = ''; }
      lastUiSig = '';
    }

    function hitTest(x, y) {
      if (!instance) return null;
      const rect = stage.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return null;
      pointerV.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointerV, instance.camera);
      let objects = instance.hitObjects || null;
      if (!objects) {
        objects = [];
        instance.scene.traverse(o => { if (o.visible && o.userData?.interior) objects.push(o); });
      }
      if (!objects.length) return null;
      const hits = raycaster.intersectObjects(objects, true);
      if (!hits.length) return null;
      const hit = hits[0];
      let info = hit.object?.userData?.interior || hit.object?.parent?.userData?.interior || null;
      if (typeof instance.describeHit === 'function') info = instance.describeHit({ ...hit, interior: info }) || info;
      if (!info) return null;
      return { ...info, point: hit.point, instanceId: hit.instanceId ?? null, object: hit.object };
    }

    function updateTip(hit, x, y) {
      if (!tipEl) return;
      if (!hit?.label) { tipEl.hidden = true; return; }
      tipEl.textContent = hit.label;
      tipEl.hidden = false;
      const rect = stage.getBoundingClientRect();
      const tw = tipEl.offsetWidth || 120;
      tipEl.style.left = `${Math.round(Math.min(rect.right - tw - 8, Math.max(rect.left + 8, x + 14)))}px`;
      tipEl.style.top = `${Math.round(Math.max(rect.top + 8, y - 34))}px`;
    }

    function localXY(e) {
      const r = stage.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top, e.clientX, e.clientY];
    }

    function bindInput() {
      offAll();
      const canvas = shared.canvas;
      on(canvas, 'pointerdown', e => {
        if (portal || paused || !instance) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        canvas.focus?.({ preventScroll: true });
        try { canvas.setPointerCapture(e.pointerId); } catch {}
        const [x, y] = localXY(e);
        pointer = { id: e.pointerId, x, y, lastX: x, lastY: y, t: performance.now(), moved: false };
        canvas.style.cursor = 'grabbing';
        instance.onPointerDown?.(x, y, e);
      });
      on(canvas, 'pointermove', e => {
        if (portal || paused || !instance) return;
        const [x, y, cx, cy] = localXY(e);
        if (pointer && pointer.id === e.pointerId) {
          const dx = x - pointer.lastX, dy = y - pointer.lastY, dt = Math.max(0.008, (performance.now() - pointer.t) / 1000);
          if (Math.hypot(x - pointer.x, y - pointer.y) > 4) pointer.moved = true;
          if (pointer.moved) instance.onDrag?.(dx, dy, dt, x, y, e);
          pointer.lastX = x; pointer.lastY = y; pointer.t = performance.now();
          return;
        }
        const now = performance.now();
        if (now - lastHoverAt < 40) return;
        lastHoverAt = now;
        const hit = hitTest(cx, cy);
        canvas.style.cursor = hit ? 'pointer' : 'grab';
        updateTip(hit, cx, cy);
        instance.onHover?.(hit);
      });
      on(canvas, 'pointerup', e => {
        if (!instance) return;
        const [x, y, cx, cy] = localXY(e);
        const p = pointer; pointer = null; canvas.style.cursor = 'grab';
        if (!p || p.id !== e.pointerId) return;
        instance.onPointerUp?.(x, y, e);
        if (!p.moved && !portal && !paused) {
          const hit = hitTest(cx, cy);
          if (hit) instance.onClick?.(hit);
          else instance.onTap?.(x, y, e);
        }
      });
      on(canvas, 'pointercancel', () => { pointer = null; if (shared?.canvas) shared.canvas.style.cursor = 'grab'; instance?.onPointerUp?.(); });
      on(canvas, 'pointerleave', () => { if (tipEl) tipEl.hidden = true; });
      on(canvas, 'wheel', e => {
        if (portal || paused || !instance) return;
        e.preventDefault();
        instance.onWheel?.(e.deltaY, ...localXY(e));
      }, { passive: false });
      on(globalThis, 'keydown', e => {
        if (!activeId || portal || paused || !instance || disposed) return;
        if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
        if (/^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable) return;
        if (e.key === 'Escape') {
          e.preventDefault(); e.stopPropagation();
          services.exitInterior?.();
          return;
        }
        if (instance.onKey?.(e.key, e)) { e.preventDefault(); e.stopPropagation(); }
      }, true);
      on(globalThis, 'resize', resize);
    }

    function syncUi() {
      if (!instance) return;
      const caption = String(instance.getCaption?.() || '');
      if (captionEl && captionEl.textContent !== caption) captionEl.textContent = caption;
      if (captionEl) captionEl.hidden = !caption;
      const status = String(instance.getStatus?.() || '');
      if (statusEl && statusEl.textContent !== status) statusEl.textContent = status;
      if (statusEl) statusEl.hidden = !status;
      const fine = String(instance.getFinePrint?.() || '');
      if (fineEl && fineEl.textContent !== fine) fineEl.textContent = fine;
      if (fineEl) fineEl.hidden = !fine;
      const actions = (instance.getActions?.() || []).filter(Boolean);
      const sig = JSON.stringify(actions.map(a => [a.id, a.label, a.primary ? 1 : 0, a.quiet ? 1 : 0, a.pressed ? 1 : 0]));
      if (sig !== lastUiSig && actionsEl) {
        lastUiSig = sig;
        actionsEl.replaceChildren();
        for (const a of actions) {
          const b = document.createElement('button');
          b.type = 'button';
          b.textContent = a.label;
          b.className = 'interior-btn' + (a.primary ? ' is-primary' : '') + (a.quiet ? ' is-quiet' : '');
          if (a.pressed !== undefined) b.setAttribute('aria-pressed', String(Boolean(a.pressed)));
          b.addEventListener('click', () => { instance?.onAction?.(a.id); });
          actionsEl.append(b);
        }
      }
    }

    function resize() {
      if (!shared || !instance || !stage || stage.hidden) return;
      const r = stage.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) return;
      const dpr = Math.min(globalThis.devicePixelRatio || 1, globalThis.innerWidth < 700 ? 2 : 1.75);
      shared.renderer.setPixelRatio(dpr);
      shared.renderer.setSize(r.width, r.height, false);
      instance.camera.aspect = r.width / r.height;
      instance.resize?.(r.width, r.height, instance.camera.aspect);
      instance.camera.updateProjectionMatrix();
    }

    function frame(now) {
      if (!instance || paused || disposed) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      if (portal) return;
      try {
        instance.update?.(dt, now * 0.001, { reducedMotion: Boolean(motionQuery?.matches || reducedMotion()) });
        syncUi();
        shared.renderer.render(instance.scene, instance.camera);
        renderCount++;
      } catch (err) { onError(err); }
    }

    function startLoop() {
      if (raf) cancelAnimationFrame(raf);
      last = 0;
      raf = requestAnimationFrame(frame);
    }
    function stopLoop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

    function bindUi() {
      if (backEl && !backEl.dataset.bound) {
        backEl.dataset.bound = '1';
        backEl.addEventListener('click', () => services.exitInterior?.());
      }
    }

    const controller = {
      get activeId() { return activeId; },
      get portal() { return portal; },
      prepare,
      releasePrepared,
      async beginPortal(id) {
        const inst = await prepare(id);
        activeId = id; activeDef = prepared.def; instance = inst;
        portal = true;
        showStage(true);
        attachCanvasTo(stage);
        buildUi();
        bindUi();
        bindInput();
        resize();
        if (inst.camera) { inst.camera.updateMatrixWorld(true); }
        return true;
      },
      framePortal(f) {
        if (!instance || !f) return;
        instance.camera.position.copy(f.pos);
        instance.camera.quaternion.copy(f.quat);
        instance.camera.fov = f.fov;
        instance.camera.updateProjectionMatrix();
        instance.camera.updateMatrixWorld(true);
        shared.renderer.render(instance.scene, instance.camera);
        renderCount++;
      },
      async enter(id, { direct = false } = {}) {
        const inst = await prepare(id);
        if (!inst) return false;
        activeId = id; activeDef = prepared.def; instance = inst;
        portal = false; paused = false;
        showStage(true);
        attachCanvasTo(stage);
        buildUi();
        bindUi();
        bindInput();
        resize();
        instance.onEnter?.({ direct });
        startLoop();
        return true;
      },
      finishPortal() {
        if (!instance) return;
        portal = false; paused = false;
        showStage(true);
        attachCanvasTo(stage);
        buildUi();
        bindUi();
        bindInput();
        resize();
        instance.onEnter?.({ direct: false });
        startLoop();
      },
      endPortal() {
        portal = false;
        if (!instance) showStage(false);
      },
      pose() {
        if (!instance) return null;
        const d = new THREE.Vector3(0, 0, -1).applyQuaternion(instance.camera.quaternion);
        return { pos: instance.camera.position.toArray(), dir: d.toArray(), fov: (instance.camera.fov * Math.PI) / 180 };
      },
      setPaused(v) {
        paused = Boolean(v);
        if (paused) { stopLoop(); if (instance) instance.onPause?.(); }
        else if (activeId && instance && !portal) { last = 0; startLoop(); instance.onResume?.(); }
      },
      async leave() {
        stopLoop();
        offAll();
        disposeInstance();
        releasePrepared();
        paused = false; portal = false;
        if (actionsEl) actionsEl.replaceChildren();
        if (captionEl) captionEl.textContent = '';
        if (statusEl) statusEl.textContent = '';
        if (fineEl) fineEl.textContent = '';
        if (tipEl) tipEl.hidden = true;
        showStage(false);
        detachCanvas(stage);
      },
      resize,
      sound,
      debug() { return { instance, shared }; },
      action(id) { instance?.onAction?.(id); },
      focus(name) { instance?.focus?.(name); },
      diagnostics() {
        const info = shared?.renderer?.info;
        return {
          activeId, portal, paused, renderCount, contextCount,
          rendererCount: shared ? 1 : 0,
          geometries: info?.memory?.geometries ?? 0,
          textures: info?.memory?.textures ?? 0,
          calls: info?.render?.calls ?? 0,
          triangles: info?.render?.triangles ?? 0,
          sceneLoaded: Boolean(instance)
        };
      },
      dispose() {
        if (disposed) return;
        disposed = true; stopLoop(); offAll(); disposeInstance(); releasePrepared();
        showStage(false);
      }
    };
    return controller;
  }

  window.InteriorShell = Object.freeze({
    getSharedRenderer,
    getRenderer: THREE => getSharedRenderer(THREE).renderer,
    attachCanvasTo,
    detachCanvas,
    create
  });
})();
