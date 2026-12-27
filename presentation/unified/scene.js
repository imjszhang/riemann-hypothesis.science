/* Classroom Presentation Driver: maps semantic .science deliverables & references onto a coexisting 3D classroom. */
(() => {
  'use strict';

  // Semantic -> Classroom spatial classification (kept strictly inside the Classroom driver, never in catalog.json).
  function classifyClassroomResources(data) {
    const catalog = data.catalog || { deliverables: [], references: [] };
    const deliverables = catalog.deliverables || [];
    const references = catalog.references || [];
    const mediaKinds = new Set(['native-film', 'html-video', 'course-video']);
    const shelfKinds = new Set(['guide', 'book', 'literature', 'knowledge', 'source-snapshot']);

    const narratives = deliverables.filter(d => d.kind === 'study-narrative');
    const legacyExperiment = deliverables.find(d => d.kind === 'experiment' && d.meta?.studyKind === 'legacy') || null;
    const modernExperiment = deliverables.find(d => d.kind === 'experiment' && d.meta?.studyKind === 'zero-precision') || null;
    const galleryDeliverable = deliverables.find(d => d.kind === 'gallery') || null;
    const proofDeliverable = deliverables.find(d => d.kind === 'proof-reader' || d.kind === 'document') || null;
    const mediaItems = [...deliverables, ...references].filter(item => mediaKinds.has(item.kind));
    const shelfItems = [...references, ...deliverables].filter(item => shelfKinds.has(item.kind));

    return { narratives, legacyExperiment, modernExperiment, galleryDeliverable, proofDeliverable, mediaItems, shelfItems };
  }

  window.createClassroomPresentation = async function createClassroomPresentation({
    element,
    data,
    hostBridge = null,
    initialBoardDeck = null,
    background = false,
    onOpenItem = () => {},
    onOpenChapter = () => {},
    onZeroPick = () => {},
    onExhibitAction = () => {},
    onHover = () => {},
    onVistaChange = () => {},
    onUserNavigate = () => {},
    onFrame = null,
    onError = () => {},
    renderer: sharedRenderer = null
  }) {
    if (!element) throw new Error('A classroom container element is required');
    const mapped = classifyClassroomResources(data);
    const diagnostics = {
      driver: 'classroom',
      loaded: false,
      visible: true,
      coexistingRoom: true,
      boardStudyId: null,
      boardCount: 0,
      legacyZeroCount: 0,
      dynamicZeroCount: 0,
      mediaItemCount: mapped.mediaItems.length,
      shelfItemCount: mapped.shelfItems.length,
      selectedZero: null,
      chapterId: null,
      surfaceTurns: 0,
      surface78Visible: true,
      surfaceHighlightZero: null,
      surfaceTheaterMode: false,
      surfaceHeartbeatActive: false,
      surfaceHeartbeatDetuned: false,
      surfaceProbeSigma: 0.5,
      surfaceProbeActive: false,
      surfaceHistoryYear: '2026',
      primeGalaxyVisible: false,
      primeGalaxyMode: 'spiral',
      primeGalaxyLock: null,
      atmosphere: 'day',
      orbitActive: false,
      rendererCount: 1,
      renderCount: 0,
      renderMode: 'standard',
      requestedQuality: 'auto',
      fallbackReason: null,
      isWebGL2: false,
      msaaSamples: 0,
      passes: [],
      shadowBakeCount: 0,
      dpr: 1,
      boardMappings: [],
      errors: []
    };

    const fxApi = window.ClassroomStageFX || null;
    const motionQuery = typeof globalThis.matchMedia === 'function'
      ? globalThis.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    const isReducedMotion = () => Boolean(motionQuery?.matches);
    const requestedQuality = fxApi
      ? fxApi.parseRequestedQuality(globalThis.location?.search || '')
      : 'standard';
    diagnostics.requestedQuality = requestedQuality;

    const controller = new AbortController(), signal = controller.signal;
    const keys = new Set(), legacyTicks = new Map(), modernTicks = new Map();
    const boards = [], originalBoardMaterials = [], legacyExhibits = [];
    const dynamicMaterials = new Set(), interactiveGroups = [], proceduralTextures = new Set();
    let room, renderer, camera, world, observer, stageFx = null, animation = 0, lastFrame = 0;
    const externalRenderer = Boolean(sharedRenderer);
    let hemiLight = null, sunLight = null, fillLight = null, focusSpot = null, focusSpotTarget = null;
    let nightLightsGroup = null, skyMeshes = [], westWindow = null, portalOn = false;
    const diffuserMats = [], sconceMats = [], shelfBookEntries = [];
    let atmosphere = 'day', targetSpotIntensity = 0;
    const spotTargetGoal = new THREE.Vector3(0, 1.4, 1.5);
    let surfaceHalfMat = null, surfaceZoneGlassMat = null, surface78LineMat = null;
    let terminalFaceMat = null, modernJewelMat = null;
    let modernDialCtx = null, modernDialTex = null;
    let modernFrontTicks = new Map();
    let boardStudy = null, boardRun = null, boardChapters = [];
    let modernRun = null, modernRulerGroup = null, modernCursor = null;
    let mediaScreenGroup = null, shelfGroup = null, legacyPlaquesGroup = null;
    let mediaScreenCanvas = null, mediaScreenCtx = null, mediaScreenTex = null, mediaScreenMat = null;
    let legacyCursor = null, surface = null;
    let surfaceOverlayGroup = null, surfaceZone78Mesh = null;
    let surfaceWall1896Mesh = null, surfaceWall1958Mesh = null;
    let surfaceBounds = null, surfaceProbeGroup = null, surfaceProbeOrbMat = null, surfaceProbeRingMesh = null, surfaceProbeRingMat = null, surfaceProbeBeamMat = null;
    let surfaceProbeActive = false, surfaceProbeTargetSigma = 0.5, surfaceProbeCurrentSigma = 0.5, surfaceProbeBounceFlash = 0, surfaceHistoryYear = '2026';
    let surfaceTheaterMode = false, surfaceHeartbeatActive = false, surfaceHeartbeatDetuned = false;
    let surfaceBeaconPulse = { idx: null, time: 0 };
    const surfaceZeroBeacons = new Map();
    const surfaceLightColumns = [], surfaceRippleRings = [];
    let primeGalaxyGroup = null, primeGalaxyPoints = null, primeGalaxyGeo = null;
    let galaxySpiralPos = null, galaxyWavePos = null, galaxyCurPos = null;
    let galaxySpiralCol = null, galaxyWaveCol = null, galaxyCurCol = null;
    let galaxyLockGroup = null, galaxyLockTargetPos = new THREE.Vector3(0, 0, 0.06), galaxyHaloMat = null;
    let galaxyMode = 'spiral', galaxyVisible = false, galaxyLockNum = null, galaxyLockCoords = new Map();
    let surface78Visible = true;
    let surfaceTargetRotY = 0;
    let legacyCursorTargetX = null;
    let modernCursorTargetPos = null;
    let activeModernZeroIdx = 1;
    let hoverBoardFrame = null, hoverBoardTargetOpacity = 0, hoverShelfBookId = null, openShelfBookId = null, hoverDeskIpad = false;
    let deskIpadGroup = null, deskIpadTablet = null, deskIpadScreenMat = null;
    let backgroundIdle = false, lastIdleRender = 0, forceIdleFrame = false;
    const ipadProp = {
      state: 'desk',
      t: 0,
      hover: 0,
      basePos: new THREE.Vector3(2.68, 0.863, 4.56),
      baseRot: new THREE.Euler(0, -0.24, 0),
      tabletRestPos: new THREE.Vector3(2.68, 0.863 + 0.093, 4.56),
      tabletRestQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.24, 0))
        .multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.34, 0, 0))),
      startPos: new THREE.Vector3(),
      startQuat: new THREE.Quaternion(),
      baseQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -0.24, 0)),
      heldOffsetQuat: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)),
      tmpQuat: new THREE.Quaternion(),
      tmpPos: new THREE.Vector3()
    };
    let pointer = null, tween = null, chalk = null, boardPulse = null;
    let visible = true, disposed = false, overviewActive = true, yaw = 0, pitch = 0, targetYaw = 0, targetPitch = 0;
    let viewOffsetX = 0, targetViewOffsetX = 0;
    let parallaxX = 0, parallaxY = 0, targetParallaxX = 0, targetParallaxY = 0;
    const orbit = {
      active: false, pending: null,
      target: new THREE.Vector3(),
      radius: 3.4, theta: 0, phi: 0.78,
      targetRadius: 3.4, targetTheta: 0, targetPhi: 0.78,
      minR: 1.45, maxR: 5.2
    };
    let lastHoverKey = '';
    const raycaster = new THREE.Raycaster();
    const savedCamPos = new THREE.Vector3();

    function syncFxDiagnostics() {
      if (!stageFx?.state) {
        diagnostics.dpr = renderer?.getPixelRatio?.() ?? 1;
        diagnostics.isWebGL2 = Boolean(renderer?.capabilities?.isWebGL2);
        return;
      }
      const st = stageFx.state;
      diagnostics.renderMode = st.renderMode;
      diagnostics.requestedQuality = st.requestedQuality;
      diagnostics.fallbackReason = st.fallbackReason;
      diagnostics.isWebGL2 = st.isWebGL2;
      diagnostics.msaaSamples = st.msaaSamples;
      diagnostics.passes = st.passes.slice();
      diagnostics.shadowBakeCount = st.shadowBakeCount;
      diagnostics.dpr = st.dpr;
    }

    const vec = (x, y, z) => new THREE.Vector3(x, y, z);
    const report = err => {
      const msg = String(err?.message ?? err);
      diagnostics.errors.push(msg);
      onError(msg);
    };
    const listen = (target, type, handler, options = {}) => target.addEventListener(type, handler, { ...options, signal });

    function angles() {
      const d = camera.getWorldDirection(vec(0, 0, 0));
      yaw = Math.atan2(d.x, -d.z);
      pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
      targetYaw = yaw;
      targetPitch = pitch;
    }
    function setOrbitMode(cfg) {
      if (!cfg) {
        orbit.active = false;
        orbit.pending = null;
        diagnostics.orbitActive = false;
        return;
      }
      const target = vec(cfg.target[0], cfg.target[1], cfg.target[2]);
      const pos = cfg.pos ? vec(cfg.pos[0], cfg.pos[1], cfg.pos[2]) : camera.position.clone();
      const offset = pos.clone().sub(target);
      const radius = Math.max(cfg.minR || 1.45, Math.min(cfg.maxR || 5.2, offset.length() || 3.2));
      const phi = THREE.MathUtils.clamp(Math.acos(THREE.MathUtils.clamp(offset.y / radius, -1, 1)), 0.18, 1.44);
      const theta = Math.atan2(offset.x, offset.z);
      orbit.target.copy(target);
      orbit.radius = orbit.targetRadius = radius;
      orbit.phi = orbit.targetPhi = phi;
      orbit.theta = orbit.targetTheta = theta;
      orbit.minR = cfg.minR || 1.45;
      orbit.maxR = cfg.maxR || 5.2;
      orbit.active = true;
      orbit.pending = null;
      diagnostics.orbitActive = true;
    }
    function setFocusSpot(targetArr, active = true) {
      if (targetArr) spotTargetGoal.set(targetArr[0], targetArr[1], targetArr[2]);
      targetSpotIntensity = active ? (atmosphere === 'night' ? 2.85 : 1.55) : 0;
    }
    function look() {
      camera.lookAt(camera.position.clone().add(vec(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))));
    }
    function fly(position, target, fov = 52) {
      if (disposed) return;
      const toPos = vec(position[0], position[1], position[2]);
      const probe = camera.clone();
      probe.fov = fov;
      probe.position.copy(toPos);
      probe.lookAt(...target);
      const distance = camera.position.distanceTo(toPos);
      const angleRad = camera.quaternion.angleTo(probe.quaternion);
      const duration = fxApi
        ? fxApi.computeFlightDuration(distance, angleRad, isReducedMotion())
        : (isReducedMotion() ? 0 : 680);
      if (duration <= 0) {
        tween = null;
        camera.fov = fov;
        camera.position.copy(toPos);
        camera.quaternion.copy(probe.quaternion);
        applyViewOffset();
        angles();
        return;
      }
      tween = {
        from: camera.position.clone(),
        to: toPos,
        q1: camera.quaternion.clone(),
        q2: probe.quaternion.clone(),
        fovFrom: camera.fov,
        fovTo: fov,
        arcLift: distance > 1.8 ? Math.min(0.065, (distance - 1.8) * 0.011) : 0,
        duration,
        started: performance.now()
      };
    }
    function clearBoardPulse() {
      if (!boardPulse) return;
      disposeGroup(boardPulse);
      boardPulse = null;
    }
    function clearChalk() {
      clearBoardPulse();
      if (!chalk) return;
      world.remove(chalk);
      chalk.geometry.dispose();
      chalk.material.dispose();
      chalk = null;
    }
    function disposeGroup(group) {
      if (!group) return;
      world.remove(group);
      const geoms = new Set(), mats = new Set();
      group.traverse(node => {
        if (node.geometry) geoms.add(node.geometry);
        for (const m of Array.isArray(node.material) ? node.material : [node.material]) if (m) mats.add(m);
      });
      geoms.forEach(g => g.dispose());
      mats.forEach(m => { m.map?.dispose(); m.dispose(); });
    }
    function clearBoardMaterials() {
      dynamicMaterials.forEach(m => { m.map?.dispose(); m.dispose(); });
      dynamicMaterials.clear();
    }
    function clearHover() {
      hoverBoardTargetOpacity = 0;
      hoverShelfBookId = null;
      hoverDeskIpad = false;
      if (!lastHoverKey) return;
      lastHoverKey = '';
      if (renderer?.domElement) renderer.domElement.style.cursor = pointer ? 'grabbing' : 'grab';
      onHover(null);
    }

    function fitOverview(immediate = false) {
      const box = new THREE.Box3();
      boards.filter(b => b.visible).forEach(b => box.expandByObject(b));
      if (box.isEmpty()) boards.forEach(b => box.expandByObject(b));
      if (box.isEmpty()) box.set(vec(-5.4, 1.3, -0.2), vec(5.4, 4.1, 0.2));
      const size = box.getSize(vec(0, 0, 0)), center = box.getCenter(vec(0, 0, 0));
      orbit.active = false;
      orbit.pending = null;
      diagnostics.orbitActive = false;
      setFocusSpot(null, false);
      // Subtle architectural 3/4 perspective on desktop framing West sun depth, 6 boards, all benches & foreground comparator.
      // Tighter vertical framing on mobile portrait removes excess ceiling space.
      const narrowPortrait = camera.aspect < 0.72;
      const compact = camera.aspect < 1.25;
      const distance = narrowPortrait ? 8.35 : (compact ? 11.1 : 10.65);
      const halfWidth = size.x * (compact ? 0.54 : 0.56);
      const halfHeight = Math.max(narrowPortrait ? 2.35 : 2.38, size.y * 0.72);
      const fov = narrowPortrait
        ? Math.max(56, Math.min(68, THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(size.x * 0.38 / (distance * camera.aspect), halfHeight / distance)))))
        : compact
          ? Math.max(52, Math.min(74, THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(halfWidth / (distance * camera.aspect), halfHeight / distance)))))
          : Math.max(50, Math.min(65, THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(halfWidth / (distance * camera.aspect), halfHeight / distance)))));
      const target = narrowPortrait ? [center.x, center.y - 0.56, center.z + 0.60] : [center.x + 0.04, center.y - 0.54, center.z + 0.72];
      const position = narrowPortrait ? [center.x, center.y - 0.16, center.z + distance] : [center.x - 0.42, center.y - 0.16, center.z + distance];
      if (immediate) {
        camera.fov = fov;
        applyViewOffset();
        tween = null;
        camera.position.fromArray(position);
        camera.lookAt(...target);
        angles();
      } else {
        fly(position, target, fov);
      }
    }

    function focusVista(name) {
      keys.clear();
      if (name === 'overview') {
        overviewActive = true;
        fitOverview(false);
      } else if (name === 'labs') {
        overviewActive = false;
        const f = { pos: [-1.0, 2.2, 4.6], tgt: [-2.5, 1.58, 1.45], spot: [-2.5, 1.58, 1.45] };
        fly(f.pos, f.tgt, 50);
        orbit.pending = { target: f.tgt, pos: f.pos, minR: 1.8, maxR: 5.8 };
        setFocusSpot(f.spot, true);
      } else if (name === 'surface-proof') {
        overviewActive = false;
        const pos = [0.75, 2.22, 3.92], tgt = [0.05, 1.44, 1.47];
        fly(pos, tgt, 48);
        orbit.pending = { target: tgt, pos, minR: 1.5, maxR: 4.9 };
        setFocusSpot([0.05, 1.45, 1.47], true);
      } else if (name === 'media') {
        overviewActive = false;
        orbit.active = false; orbit.pending = null; diagnostics.orbitActive = false;
        if (camera.aspect < 0.75) fly([0, 3.00, 3.85], [0, 2.86, 12.30], 78);
        else if (camera.aspect < 1.25) fly([0, 3.00, 4.75], [0, 2.92, 12.30], 60);
        else fly([0, 3.02, 5.20], [0, 2.96, 12.30], 48);
        setFocusSpot([0, 3.22, 12.20], true);
      } else if (name === 'shelf') {
        overviewActive = false;
        orbit.active = false; orbit.pending = null; diagnostics.orbitActive = false;
        if (camera.aspect < 0.75) fly([1.40, 2.22, 4.90], [7.36, 2.18, 4.90], 74);
        else if (camera.aspect < 1.25) fly([2.15, 2.22, 4.90], [7.36, 2.22, 4.90], 54);
        else fly([3.12, 2.26, 4.90], [7.36, 2.26, 4.90], 45);
        setFocusSpot([7.25, 2.20, 4.90], true);
      }
      onVistaChange(name);
    }

    function focusPrimeGalaxy() {
      keys.clear();
      overviewActive = false;
      const portrait = camera.aspect < 0.85;
      const pos = portrait ? [0.0, 2.52, 7.85] : [0.0, 2.48, 6.85];
      const tgt = [0.0, 2.28, 3.85];
      fly(pos, tgt, portrait ? 56 : 50);
      orbit.pending = { target: tgt, pos, minR: 2.0, maxR: 6.2 };
      setFocusSpot(tgt, true);
      onVistaChange('');
    }

    function focusEastWall() {
      keys.clear();
      overviewActive = false;
      fly([0.95, 2.38, 3.12], [7.42, 2.12, 3.10], 54);
      onVistaChange('');
    }

    function focusSurfaceAndBoard() {
      keys.clear();
      overviewActive = false;
      fly([0.18, 2.48, 6.25], [0.0, 2.32, 0.45], 54);
      onVistaChange('');
    }

    function home() { focusVista('overview'); }
    // ── The tall west window as a way in and out: the page drives this camera together with the world's own ──
    let warmed = false, lastPortalW = 0, lastPortalH = 0;
    const syncPortalSize = () => { const cw = element.clientWidth, ch = element.clientHeight; if (cw > 1 && ch > 1 && (cw !== lastPortalW || ch !== lastPortalH)) { lastPortalW = cw; lastPortalH = ch; resize(); } };
    const portal = {
      begin() { portalOn = true; tween = null; orbit.active = false; orbit.pending = null; diagnostics.orbitActive = false; keys.clear(); pointer = null; clearHover(); parallaxX = parallaxY = 0; syncPortalSize(); },
      frame(f) {
        syncPortalSize();
        if (f) {
          westWindow?.show(f.inside); // from outside, the open sash
          camera.position.copy(f.pos); camera.quaternion.copy(f.quat); camera.fov = f.fov; camera.clearViewOffset(); camera.updateProjectionMatrix();
          camera.projectionMatrix.elements[8] = f.shiftX || 0;
          camera.projectionMatrix.elements[9] = f.shiftY || 0;
          camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        } else { westWindow?.show(true); overviewActive = true; fitOverview(true); }
        if (stageFx?.state?.active) stageFx.render(camera, performance.now() * 0.001, true); else renderer.render(world, camera);
        diagnostics.renderCount++;
      },
      end() { portalOn = false; lastPortalW = 0; lastPortalH = 0; westWindow?.show(true); applyViewOffset(); angles(); },
      /* Entering ends exactly on the overview; leaving starts from wherever the visitor stands. */
      pose() {
        const read = () => { const d = camera.getWorldDirection(vec(0, 0, 0)); return { pos: camera.position.toArray(), dir: d.toArray(), fov: (camera.fov * Math.PI) / 180 }; };
        if (visible && !portalOn) return read();
        const keep = [camera.position.clone(), camera.quaternion.clone(), camera.fov]; const { width, height } = element.getBoundingClientRect(); if (height > 1) camera.aspect = width / height;
        fitOverview(true); overviewActive = true; const p = read(); camera.position.copy(keep[0]); camera.quaternion.copy(keep[1]); camera.fov = keep[2]; return p;
      },
      async toWindow() { targetViewOffsetX = 0; const t0 = performance.now(); while (Math.abs(viewOffsetX) > 0.4 && performance.now() - t0 < 420) await new Promise(r => setTimeout(r, 16)); viewOffsetX = 0; applyViewOffset(); },
      /* Compiles every program and uploads every texture before anyone walks in: a few milliseconds per frame, never one long stall. */
      async warm() {
        if (warmed) return;
        warmed = true;
        resize();
        const breathe = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))), probe = new THREE.WebGLRenderTarget(4, 4), textures = new Set();
        const compile = async target => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); let job = null; try { job = renderer.compileAsync?.(world, camera); } catch {} renderer.setRenderTarget(was); try { await job; } catch {} };
        world.traverse(o => { for (const m of [].concat(o.material || [])) for (const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture && v.image) textures.add(v); });
        let t0 = performance.now(); await breathe();
        for (const t of textures) { if (disposed) return; try { renderer.initTexture(t); } catch {} if (performance.now() - t0 > 5) { await breathe(); t0 = performance.now(); } }
        await compile(probe); probe.dispose(); await breathe(); // the effect chain draws into linear targets, so its programs differ from direct ones
        if (!disposed) portal.frame(null);
      }
    };
    function setWorldView(v) { westWindow?.setView(v); forceIdleFrame = true; }

    function applyViewOffset() {
      if (disposed || !renderer || !camera) return;
      const { width, height } = element.getBoundingClientRect();
      if (width < 1 || height < 1) return;
      if (viewOffsetX > 0.5 && width > 880) {
        // Shift camera projection center left by half the right-side panel width so focused 3D exhibits center in the open left canvas.
        camera.setViewOffset(width, height, viewOffsetX * 0.5, 0, width, height);
      } else {
        camera.clearViewOffset();
      }
      camera.updateProjectionMatrix();
    }

    function setPanelOffset(px = 0) {
      targetViewOffsetX = Math.max(0, Number(px) || 0);
    }

    function resize() {
      if (disposed || !renderer || (!visible && diagnostics.loaded)) return;
      if (element.closest('#presentation-classroom')?.classList.contains('is-desk-crop')) return;
      const { width, height } = element.getBoundingClientRect();
      if (width < 1 || height < 1) return;
      if (stageFx?.state?.active) {
        stageFx.resize(width, height);
      } else {
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
        renderer.setSize(width, height, false);
      }
      camera.aspect = width / height;
      applyViewOffset();
      if (overviewActive) fitOverview(true);
      forceIdleFrame = true;
      syncFxDiagnostics();
    }

    function wrap(context, text, x, y, width, lineHeight, maxLines) {
      const tokens = String(text || '').match(/[A-Za-z0-9._/:+-]+|\s+|./gu) || [];
      const lines = [];
      let line = '';
      for (const token of tokens) {
        if (/^\s+$/.test(token)) {
          if (line && !line.endsWith(' ')) line += ' ';
          continue;
        }
        const candidate = line + token;
        if (context.measureText(candidate).width > width && line.trim()) {
          lines.push(line.trimEnd());
          line = token;
        } else {
          line = candidate;
        }
      }
      if (line.trim()) lines.push(line.trimEnd());
      const shown = lines.slice(0, maxLines);
      if (lines.length > maxLines && shown.length) {
        shown[shown.length - 1] = shown[shown.length - 1].replace(/[.,;:\s，。；]*$/, '') + '…';
      }
      shown.forEach((s, i) => context.fillText(s, x, y + i * lineHeight));
      return shown.length;
    }

    function drawChalkDiagram(ctx, chapter, index, study, run) {
      const x0 = 835, y0 = 96, w = 545, h = 326;
      const key = chapter.diagram || String(chapter.id || '').split(':').at(-1);
      ctx.save();
      ctx.strokeStyle = 'rgba(232,226,204,0.22)';
      ctx.fillStyle = 'rgba(13,34,27,0.34)';
      ctx.lineWidth = 2;
      ctx.fillRect(x0, y0, w, h);
      ctx.strokeRect(x0, y0, w, h);

      if (key === 'story-strip-half') {
        // Chalk diagram: Prime Staircase (2, 3, 5, 7, 11...) + hidden frequency wave from 1/2 line
        const px = x0 + 52, py = y0 + 36, pw = w - 104, ph = h - 94;
        ctx.fillStyle = 'rgba(232,226,204,0.04)';
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = 'rgba(215,224,207,0.42)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.stroke();
        // Smooth approximation wave (gold dashed)
        ctx.strokeStyle = 'rgba(229,184,109,0.75)'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 6]);
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const u = i / 40;
          const xx = px + u * pw;
          const yy = py + ph - u * (ph * 0.78) - 8 + Math.sin(u * Math.PI * 5) * 9;
          if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
        }
        ctx.stroke(); ctx.setLineDash([]);
        // Prime staircase steps
        const primes = [2, 3, 5, 7, 11, 13, 17, 19];
        ctx.strokeStyle = '#9fe2c2'; ctx.lineWidth = 4;
        ctx.beginPath();
        let prevX = px, prevY = py + ph - 8;
        ctx.moveTo(prevX, prevY);
        primes.forEach((p, idx) => {
          const nx = px + (p / 21) * pw;
          const ny = py + ph - 12 - ((idx + 1) / primes.length) * (ph * 0.76);
          ctx.lineTo(nx, prevY); ctx.lineTo(nx, ny);
          prevX = nx; prevY = ny;
        });
        ctx.lineTo(px + pw, prevY); ctx.stroke();
        ctx.font = 'bold 18px ui-monospace, monospace'; ctx.fillStyle = '#d8f3e4';
        [2, 3, 5, 7, 11, 13].forEach((p, idx) => {
          const nx = px + (p / 21) * pw;
          ctx.fillText(String(p), nx - 6, py + ph + 24);
        });
        ctx.font = 'bold 19px "PingFang SC", sans-serif';
        ctx.fillStyle = '#9fe2c2'; ctx.fillText('素数台阶', px + 18, py + 32);
        ctx.fillStyle = '#e5b86d'; ctx.fillText('1/2 线零点波', px + pw - 140, py + ph - 18);
      } else if (key === 'story-strip-78') {
        const px = x0 + 64, py = y0 + 38, pw = w - 128, ph = h - 98;
        const sx = v => px + v * pw;
        ctx.fillStyle = 'rgba(229,184,109,0.22)';
        ctx.fillRect(sx(7 / 8), py, sx(1) - sx(7 / 8), ph);
        ctx.strokeStyle = 'rgba(229,184,109,0.52)'; ctx.lineWidth = 1.6;
        for (let d = 0; d < ph + 70; d += 18) {
          ctx.beginPath();
          ctx.moveTo(sx(7 / 8), py + Math.min(ph, d));
          ctx.lineTo(sx(1), py + Math.max(0, d - 60));
          ctx.stroke();
        }
        ctx.strokeStyle = '#d7e0cf'; ctx.lineWidth = 2.2;
        ctx.strokeRect(px, py, pw, ph);
        // Solid 1/2 line
        ctx.strokeStyle = '#e07b67'; ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.moveTo(sx(0.5), py); ctx.lineTo(sx(0.5), py + ph); ctx.stroke();
        // Dashed 7/8 line (open half-plane boundary)
        ctx.strokeStyle = '#e5b86d'; ctx.lineWidth = 2.8; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(sx(7 / 8), py); ctx.lineTo(sx(7 / 8), py + ph); ctx.stroke();
        ctx.setLineDash([]);
        // Gap bracket between 1/2 and 7/8
        const by = py + ph * 0.56;
        ctx.strokeStyle = '#f5efdb'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx(0.5) + 6, by - 8); ctx.lineTo(sx(0.5) + 6, by); ctx.lineTo(sx(7 / 8) - 6, by); ctx.lineTo(sx(7 / 8) - 6, by - 8);
        ctx.stroke();
        ctx.font = 'bold 20px "PingFang SC", sans-serif';
        ctx.fillStyle = '#f5efdb'; ctx.textAlign = 'center';
        ctx.fillText('管不到', (sx(0.5) + sx(7 / 8)) / 2, by + 28);
        ctx.fillStyle = '#e5b86d'; ctx.font = '18px "PingFang SC", sans-serif';
        ctx.fillText('声称无零', (sx(7 / 8) + sx(1)) / 2 + 26, py - 10);
        ctx.textAlign = 'left';
        ctx.font = 'bold 22px ui-monospace, monospace';
        ctx.fillStyle = '#c5d6c5'; ctx.fillText('0', sx(0) - 6, py + ph + 32);
        ctx.fillStyle = '#e8907d'; ctx.fillText('1/2', sx(0.5) - 18, py + ph + 32);
        ctx.fillStyle = '#e5b86d'; ctx.fillText('7/8', sx(7 / 8) - 18, py + ph + 32);
        ctx.fillStyle = '#c5d6c5'; ctx.fillText('1', sx(1) - 6, py + ph + 32);
        ctx.font = '18px "PingFang SC", sans-serif';
        ctx.fillStyle = '#d7e0cf'; ctx.fillText('≠ 87.5%', sx(0.5) + 18, by - 16);
      } else if (key === 'story-legacy') {
        // Chalk zero-spacing level-repulsion histogram (pure RH math discovery, zero packaging jargon)
        const px = x0 + 52, py = y0 + 54, pw = w - 104, ph = h - 112;
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px "PingFang SC", sans-serif';
        ctx.fillText('零点互相排斥 · 前 100 个零点', x0 + 36, y0 + 34);
        ctx.strokeStyle = 'rgba(215,224,207,0.45)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();
        // Schematic normalized gap bars peaking near s = 1.0, empty near s = 0
        const bars = [0.02, 0.14, 0.42, 0.78, 0.96, 0.84, 0.56, 0.30, 0.14, 0.06];
        const slot = pw / bars.length;
        bars.forEach((v, i) => {
          const bw = slot - 10;
          const bx = px + i * slot + 5;
          const bh = v * (ph - 18);
          ctx.fillStyle = 'rgba(128,204,180,0.72)';
          ctx.fillRect(bx, py + ph - bh, bw, bh);
        });
        // Dashed random Poisson curve (peaks at s = 0)
        ctx.strokeStyle = 'rgba(229,184,109,0.85)'; ctx.lineWidth = 2.6; ctx.setLineDash([8, 6]);
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const u = i / 50;
          const s = u * 2.5;
          const val = Math.exp(-s);
          const x = px + u * pw;
          const y = py + ph - val * (ph - 14);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke(); ctx.setLineDash([]);
        // Solid repulsion curve (GUE)
        ctx.strokeStyle = '#f7f2df'; ctx.lineWidth = 2.8;
        ctx.beginPath();
        for (let i = 0; i <= 50; i++) {
          const u = i / 50;
          const s = u * 2.5;
          const val = (32 / (Math.PI * Math.PI)) * s * s * Math.exp(-(4 / Math.PI) * s * s);
          const x = px + u * pw;
          const y = py + ph - val * (ph - 14);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.font = '15px "PingFang SC", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillStyle = '#f3cf8e'; ctx.fillText('--- 随机分布（易挤在一起）', px + pw - 12, py + 24);
        ctx.fillStyle = '#f7f2df'; ctx.fillText('— 互相避开（像原子能级）', px + pw - 12, py + 48);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#c5d6c5'; ctx.font = '16px ui-monospace, monospace';
        ctx.fillText('0', px - 4, py + ph + 24);
        ctx.fillText('1.0（平均间距）', px + pw * 0.4 - 52, py + ph + 24);
        ctx.fillText('2.5', px + pw - 22, py + ph + 24);
      } else if (key === 'story-precision' && run?.rows?.length) {
        const precs = (run.parameters?.precisions || []).slice().sort((a, b) => a - b);
        const storyApi = window.RiemannStory;
        const stats = precs.map(d => {
          const vals = run.rows.filter(r => r.rootDps === d).map(r => Number(r.evaluationResidual)).filter(v => v > 0);
          const maxV = vals.length ? Math.max(...vals) : 1e-1;
          const logV = Math.log10(maxV);
          const label = storyApi?.formatSci ? storyApi.formatSci(maxV).text : maxV.toExponential(1);
          return { d, maxV, logV, label };
        });
        const px = x0 + 50, py = y0 + 74, pw = w - 100, ph = h - 150;
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px "PingFang SC", sans-serif';
        ctx.fillText(`代回公式的最大误差（共 ${run.parameters?.n ?? run.rows.length / 2} 个零点）`, x0 + 36, y0 + 42);
        ctx.strokeStyle = 'rgba(215,224,207,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();
        stats.forEach((st, i) => {
          const barW = 152, bx = px + 46 + i * 210;
          const depth = Math.min(1, Math.max(0.18, Math.abs(st.logV) / 68));
          const bh = depth * (ph - 22);
          ctx.fillStyle = i === 0 ? 'rgba(229,184,109,0.72)' : 'rgba(128,204,180,0.82)';
          ctx.fillRect(bx, py + ph - bh, barW, bh);
          ctx.strokeStyle = '#f2ebd4'; ctx.lineWidth = 2; ctx.strokeRect(bx, py + ph - bh, barW, bh);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px "PingFang SC", sans-serif';
          ctx.fillText(`${st.d} 位小数`, bx + barW / 2, py + ph + 30);
          ctx.font = 'bold 20px ui-monospace, monospace';
          ctx.fillStyle = i === 0 ? '#f3cf8e' : '#a8e6d1';
          ctx.fillText(st.label, bx + barW / 2, py + ph - bh - 12);
          ctx.textAlign = 'left';
        });
        ctx.textAlign = 'center';
        ctx.font = '15px "PingFang SC", sans-serif'; ctx.fillStyle = 'rgba(215,224,207,0.72)';
        ctx.fillText('柱子越高 → 误差越小 → 算得越准', px + pw / 2, y0 + h - 10);
        ctx.textAlign = 'left';
      } else if (key === 'story-limits') {
        const cy = y0 + h / 2 - 4;
        ctx.strokeStyle = '#8ad1bb'; ctx.lineWidth = 2.5;
        ctx.strokeRect(x0 + 28, cy - 86, 200, 172);
        ctx.strokeStyle = '#e5b86d';
        ctx.strokeRect(x0 + w - 228, cy - 86, 200, 172);
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px "PingFang SC", sans-serif';
        ctx.fillText('有限数值计算', x0 + 52, cy - 36);
        ctx.font = '18px "PingFang SC", sans-serif'; ctx.fillStyle = '#c9dac8';
        ctx.fillText(`仅 ${run?.parameters?.n ?? 40} 个零点`, x0 + 52, cy + 4);
        ctx.fillText('在 1/2 线上构造', x0 + 52, cy + 36);
        ctx.fillStyle = '#e5b86d'; ctx.font = 'bold 58px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('⇏', x0 + w / 2, cy + 16);
        ctx.font = '15px "PingFang SC", sans-serif'; ctx.fillText('不证明定理', x0 + w / 2, cy + 52);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px "PingFang SC", sans-serif';
        ctx.fillText('全平面定理', x0 + w - 188, cy - 36);
        ctx.font = '18px "PingFang SC", sans-serif'; ctx.fillStyle = '#e5b86d';
        ctx.fillText('所有无穷个零点', x0 + w - 188, cy + 4);
        ctx.fillText('未运行证明检查器', x0 + w - 188, cy + 36);
      } else if (key === 'story-continue') {
        const nextN = (run?.parameters?.n ?? 40) + 20;
        const steps = [
          ['1. 挑一个好奇问题', '书架里有 5 个入门小实验'],
          ['2. 复制给 AI 的指令', `比如试试前 ${nextN} 个零点`],
          ['3. 改参数跑出你的新图', '不怕改坏原有结果']
        ];
        steps.forEach(([t, sub], i) => {
          const bx = x0 + 44, by = y0 + 24 + i * 100, bw = w - 88, bh = 74;
          ctx.strokeStyle = i === 1 ? '#e5b86d' : '#8ad1bb'; ctx.lineWidth = 2.5;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px "PingFang SC", sans-serif';
          ctx.fillText(t, bx + 22, by + 32);
          ctx.fillStyle = '#c5d6c5'; ctx.font = '17px "PingFang SC", sans-serif';
          ctx.fillText(sub, bx + 22, by + 58);
          if (i < 2) {
            ctx.strokeStyle = '#d7e0cf';
            ctx.beginPath(); ctx.moveTo(bx + bw / 2, by + bh + 4); ctx.lineTo(bx + bw / 2, by + bh + 22); ctx.stroke();
          }
        });
      } else if (key === 'intro-primes') {
        const px = x0 + 48, py = y0 + 36, pw = w - 92, ph = h - 118;
        ctx.strokeStyle = 'rgba(215,224,207,0.5)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();
        // Smooth curve Li(x)
        ctx.strokeStyle = 'rgba(229,184,109,0.75)'; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const u = i / 40;
          const x = px + u * pw;
          const y = py + ph - Math.pow(u, 0.72) * (ph - 18) - 4;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        // Prime staircase π(x)
        ctx.strokeStyle = '#8ad1bb'; ctx.lineWidth = 3;
        const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31];
        ctx.beginPath();
        let prevX = px, prevY = py + ph;
        ctx.moveTo(prevX, prevY);
        primes.forEach((p, idx) => {
          const nx = px + (p / 33) * pw;
          const ny = py + ph - ((idx + 1) / primes.length) * (ph - 18) - 2;
          ctx.lineTo(nx, prevY);
          ctx.lineTo(nx, ny);
          prevX = nx; prevY = ny;
        });
        ctx.lineTo(px + pw, prevY);
        ctx.stroke();
        // Zero frequency wave underneath
        const wy = y0 + h - 40;
        ctx.strokeStyle = 'rgba(138,209,187,0.68)'; ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const u = i / 90;
          const x = px + u * pw;
          const y = wy + Math.sin(u * 19) * 11 * Math.cos(u * 5);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 20px sans-serif';
        ctx.fillText('素数阶梯 π(x)', px + 14, py + 28);
        ctx.fillStyle = '#e5b86d'; ctx.font = '18px sans-serif';
        ctx.fillText('光滑主趋势 Li(x)', px + 14, py + 54);
        ctx.fillStyle = '#9dd8c4'; ctx.font = '18px sans-serif';
        ctx.fillText('零点频率波叠加 → 阶梯起伏', px + 88, y0 + h - 12);
      } else if (key === 'intro-strip') {
        const px = x0 + 52, py = y0 + 44, pw = w - 104, ph = h - 118;
        const sx = v => px + v * pw;
        ctx.fillStyle = 'rgba(229,184,109,0.24)';
        ctx.fillRect(sx(7 / 8), py, sx(1) - sx(7 / 8), ph);
        ctx.strokeStyle = 'rgba(229,184,109,0.45)'; ctx.lineWidth = 1.5;
        for (let d = 0; d < ph + 70; d += 22) {
          ctx.beginPath();
          ctx.moveTo(sx(7 / 8), py + Math.min(ph, d));
          ctx.lineTo(sx(1), py + Math.max(0, d - 65));
          ctx.stroke();
        }
        ctx.strokeStyle = '#d7e0cf'; ctx.lineWidth = 2.5;
        ctx.strokeRect(px, py, pw, ph);
        ctx.strokeStyle = '#8ad1bb'; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(sx(0.5), py); ctx.lineTo(sx(0.5), py + ph); ctx.stroke();
        ctx.strokeStyle = '#e5b86d'; ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(sx(7 / 8), py); ctx.lineTo(sx(7 / 8), py + ph); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#f2ebd4';
        for (let k = 0; k < 6; k++) {
          ctx.beginPath(); ctx.arc(sx(0.5), py + 28 + k * 30, 5.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px Georgia, serif';
        ctx.fillText('0', sx(0) - 6, py + ph + 30);
        ctx.fillStyle = '#8ad1bb'; ctx.fillText('1/2 · RH', sx(0.5) - 42, py + ph + 30);
        ctx.fillStyle = '#e5b86d'; ctx.fillText('7/8', sx(7 / 8) - 18, py + ph + 30);
        ctx.fillStyle = '#f2ebd4'; ctx.fillText('1', sx(1) - 6, py + ph + 30);
        ctx.fillStyle = '#8ad1bb'; ctx.font = '18px sans-serif';
        ctx.fillText('完整 RH 猜想线', sx(0.11), py + 34);
        ctx.fillStyle = '#e5b86d'; ctx.fillText('OpenAI 无零区', sx(0.56), py + 34);
        ctx.fillStyle = '#f2ebd4'; ctx.font = '17px sans-serif';
        ctx.fillText('只推进半宽 1/4，≠ 87.5%', sx(0.45), py + 62);
      } else if (key === 'intro-honesty') {
        const cy = y0 + h / 2;
        ctx.strokeStyle = '#8ad1bb'; ctx.lineWidth = 2.5;
        ctx.strokeRect(x0 + 28, cy - 86, 200, 172);
        ctx.strokeStyle = '#e5b86d';
        ctx.strokeRect(x0 + w - 228, cy - 86, 200, 172);
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px sans-serif';
        ctx.fillText('有限数值实验', x0 + 48, cy - 42);
        ctx.font = '18px sans-serif'; ctx.fillStyle = '#c9dac8';
        ctx.fillText('N = 40 / 100 零点', x0 + 48, cy + 0);
        ctx.fillText('看懂素数与误差', x0 + 48, cy + 32);
        ctx.fillStyle = '#e5b86d'; ctx.font = 'bold 58px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('⇏', x0 + w / 2, cy + 16);
        ctx.font = '18px sans-serif'; ctx.fillText('不等于证明', x0 + w / 2, cy + 52);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px sans-serif';
        ctx.fillText('全平面定理', x0 + w - 208, cy - 42);
        ctx.font = '18px sans-serif'; ctx.fillStyle = '#e5b86d';
        ctx.fillText('无穷多个零点 ∀ρ', x0 + w - 208, cy + 0);
        ctx.fillText('本地 Lean 未运行', x0 + w - 208, cy + 32);
      } else if (key === 'intro-route-labs') {
        const px = x0 + 40, py = y0 + 44, pw = w - 80;
        ctx.strokeStyle = '#c9dac8'; ctx.lineWidth = 2.5;
        ctx.strokeRect(px, py, pw, 92);
        ctx.fillStyle = '#e5b86d';
        for (let i = 0; i < 14; i++) {
          const tx = px + 26 + i * ((pw - 52) / 13);
          ctx.fillRect(tx - 2, py + 22, 4, 46);
        }
        ctx.fillStyle = '#b65430';
        ctx.beginPath(); ctx.arc(px + 26 + 5 * ((pw - 52) / 13), py + 20, 10, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 19px sans-serif';
        ctx.fillText('零点音阶尺 · 高精度实验台 · 3D 零点地形', px + 4, py + 132);
        ctx.fillStyle = '#8ad1bb'; ctx.font = '19px sans-serif';
        ctx.fillText('↙ 点击此板：飞往左侧实验台拖动零点滑块', px + 4, py + 186);
      } else if (key === 'intro-route-east') {
        // Cinema play icon + 3-tier bookshelf sketch
        const cx = x0 + 132, cy = y0 + 124;
        ctx.strokeStyle = '#e5b86d'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(cx, cy, 52, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = 'rgba(229,184,109,0.18)'; ctx.fill();
        ctx.fillStyle = '#f2ebd4';
        ctx.beginPath(); ctx.moveTo(cx - 15, cy - 24); ctx.lineTo(cx - 15, cy + 24); ctx.lineTo(cx + 26, cy); ctx.closePath(); ctx.fill();
        ctx.font = '17px sans-serif'; ctx.fillStyle = '#c9dac8';
        ctx.fillText('放映幕自动循环播放', cx - 76, cy + 82);
        const bx = x0 + 278, by = y0 + 36;
        ctx.strokeStyle = '#8ad1bb'; ctx.lineWidth = 2.5;
        ctx.strokeRect(bx, by, 224, 144);
        for (let r = 0; r < 3; r++) {
          const sy = by + 48 * (r + 1);
          if (r < 2) {
            ctx.beginPath(); ctx.moveTo(bx, sy); ctx.lineTo(bx + 224, sy); ctx.stroke();
          }
          for (let b = 0; b < 6; b++) {
            ctx.fillStyle = ['#d4844a', '#8ad1bb', '#e5b86d'][r];
            ctx.fillRect(bx + 18 + b * 32, sy - 32, 18, 28);
          }
        }
        ctx.fillStyle = '#f2ebd4'; ctx.font = '17px sans-serif';
        ctx.fillText('零基础 / 进阶 / 前沿书架', bx + 14, by + 170);
        ctx.fillStyle = '#8ad1bb'; ctx.font = 'bold 19px sans-serif';
        ctx.fillText('点击转向东墙放映幕与书架 →', x0 + 136, y0 + h - 18);
      } else if (key === 'intro-route-archive') {
        const steps = [
          ['1. 看懂概念', '入门导览 · 书课选读'],
          ['2. 核对严谨资料', '底部可切「经典推导」或「7/8 专题」'],
          ['3. 亲手续做实验', '改参数跑出你的新图']
        ];
        steps.forEach(([t, sub], i) => {
          const bx = x0 + 44, by = y0 + 24 + i * 100, bw = w - 88, bh = 74;
          ctx.strokeStyle = i === 2 ? '#e5b86d' : '#8ad1bb'; ctx.lineWidth = 2.5;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px sans-serif';
          ctx.fillText(t, bx + 20, by + 32);
          ctx.fillStyle = '#c5d6c5'; ctx.font = '18px sans-serif';
          ctx.fillText(sub, bx + 20, by + 58);
          if (i < 2) {
            ctx.strokeStyle = '#d7e0cf';
            ctx.beginPath(); ctx.moveTo(bx + bw / 2, by + bh + 4); ctx.lineTo(bx + bw / 2, by + bh + 22); ctx.stroke();
          }
        });
      } else if (key === 'question') {
        const px = x0 + 55, py = y0 + 36, pw = w - 105, ph = h - 92;
        const sx = v => px + v * pw;
        ctx.fillStyle = 'rgba(223,186,120,0.22)';
        ctx.fillRect(sx(7 / 8), py, sx(1) - sx(7 / 8), ph);
        ctx.strokeStyle = 'rgba(223,186,120,0.45)';
        ctx.lineWidth = 1.5;
        for (let d = 0; d < ph + 70; d += 22) {
          ctx.beginPath();
          ctx.moveTo(sx(7 / 8), py + Math.min(ph, d));
          ctx.lineTo(sx(1), py + Math.max(0, d - 65));
          ctx.stroke();
        }
        ctx.strokeStyle = '#d7e0cf';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(px, py, pw, ph);
        ctx.strokeStyle = '#8ad1bb';
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(sx(0.5), py); ctx.lineTo(sx(0.5), py + ph); ctx.stroke();
        ctx.strokeStyle = '#e5b86d';
        ctx.setLineDash([5, 5]);
        ctx.beginPath(); ctx.moveTo(sx(7 / 8), py); ctx.lineTo(sx(7 / 8), py + ph); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#f2ebd4';
        for (let k = 0; k < 7; k++) {
          ctx.beginPath(); ctx.arc(sx(0.5), py + 28 + k * 31, 5.5, 0, Math.PI * 2); ctx.fill();
        }
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 20px "PingFang SC", Georgia, serif';
        ctx.fillText('0', sx(0) - 6, py + ph + 32);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#8ad1bb'; ctx.fillText('1/2（猜想）', sx(0.5), py + ph + 32);
        ctx.fillStyle = '#e5b86d'; ctx.fillText('7/8', sx(7 / 8), py + ph + 32);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f2ebd4'; ctx.fillText('1', sx(1) - 6, py + ph + 32);
        ctx.textAlign = 'right';
        ctx.font = 'bold 19px "PingFang SC", sans-serif'; ctx.fillStyle = '#e5b86d'; ctx.fillText('实部 > 7/8 声称无零', px + pw - 8, py + 42);
        ctx.font = '16px "PingFang SC", sans-serif'; ctx.fillStyle = '#d7e0cf'; ctx.fillText('不含 7/8 线 · ≠ 87.5%', px + pw - 8, py + 68);
        ctx.textAlign = 'left';
      } else if (key === 'zeros' && run?.rows?.length) {
        const dps = run.parameters?.precisions?.at(-1);
        const rows = run.rows.filter(r => dps === undefined || r.rootDps === dps).sort((a, b) => a.index - b.index);
        const px = x0 + 68, py = y0 + 34, pw = w - 102, ph = h - 86;
        const maxT = Number(rows.at(-1)?.height || 100);
        ctx.strokeStyle = '#a8bea9'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();
        ctx.strokeStyle = 'rgba(138,209,187,0.55)'; ctx.lineWidth = 2.5;
        ctx.beginPath();
        rows.forEach((r, i) => {
          const rx = px + (i / Math.max(1, rows.length - 1)) * pw;
          const ry = py + ph - (Number(r.height) / (maxT || 1)) * (ph - 16) - 6;
          if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
        });
        ctx.stroke();
        ctx.fillStyle = '#e5b86d';
        rows.forEach((r, i) => {
          const rx = px + (i / Math.max(1, rows.length - 1)) * pw;
          const ry = py + ph - (Number(r.height) / (maxT || 1)) * (ph - 16) - 6;
          ctx.beginPath(); ctx.arc(rx, ry, rows.length > 25 ? 4 : 5.5, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px "PingFang SC", sans-serif';
        ctx.fillText(`已保存前 ${rows.length} 个零点`, px + 14, py + 26);
        ctx.font = '18px "PingFang SC", sans-serif'; ctx.fillStyle = '#b9cbb8';
        ctx.fillText(`第 1 个 ≈ ${Number(rows[0].height).toFixed(2)}`, px + 14, py + 56);
        ctx.fillText(`第 ${rows.length} 个 ≈ ${maxT.toFixed(2)}`, px + 14, py + 84);
        ctx.textAlign = 'right';
        ctx.fillText('零点序号', px + pw, py + ph + 32);
        ctx.textAlign = 'left';
      } else if (key === 'precision' && run?.rows?.length) {
        const precs = run.parameters?.precisions || [];
        const stats = precs.map(d => {
          const vals = run.rows.filter(r => r.rootDps === d).map(r => Number(r.evaluationResidual)).filter(v => v > 0);
          const maxV = vals.length ? Math.max(...vals) : 1e-1;
          return { d, maxV, logV: Math.log10(maxV) };
        });
        const px = x0 + 54, py = y0 + 54, pw = w - 108, ph = h - 102;
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 20px "PingFang SC", sans-serif';
        ctx.fillText('80 位高精度验算最大误差', px, y0 + 36);
        ctx.strokeStyle = 'rgba(215,224,207,0.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();
        stats.forEach((s, i) => {
          const barW = 148, bx = px + 36 + i * 215;
          const depth = Math.min(1, Math.max(0.14, Math.abs(s.logV) / 68));
          const bh = depth * (ph - 26);
          ctx.fillStyle = i === 0 ? 'rgba(229,184,109,0.78)' : 'rgba(128,204,180,0.82)';
          ctx.fillRect(bx, py + ph - bh, barW, bh);
          ctx.strokeStyle = '#f2ebd4'; ctx.lineWidth = 2; ctx.strokeRect(bx, py + ph - bh, barW, bh);
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px "PingFang SC", sans-serif';
          ctx.fillText(`${s.d} 位小数`, bx + barW / 2, py + ph + 32);
          ctx.font = '18px "PingFang SC", sans-serif';
          ctx.fillText(`约 10^${Math.round(s.logV)}`, bx + barW / 2, py + ph - bh - 10);
          ctx.textAlign = 'left';
        });
      } else if (key === 'evidence') {
        const boxes = [
          ['计算参数与运行环境', run ? `前 ${run.parameters?.n ?? '—'} 个零点 · ${run.rows?.length ?? 0} 条记录` : '完整参数记录'],
          ['高精度零点数值表', '精确小数位 · 文件校验指纹'],
          ['可核查来源档案', '区分实算与浏览 · 未运行证明检查']
        ];
        boxes.forEach(([title, sub], i) => {
          const bx = x0 + 48, by = y0 + 26 + i * 100, bw = w - 96, bh = 72;
          ctx.strokeStyle = i === 2 ? '#e5b86d' : '#8ad1bb'; ctx.lineWidth = 2.5;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px "PingFang SC", sans-serif';
          ctx.fillText(title, bx + 20, by + 32);
          ctx.fillStyle = '#c5d6c5'; ctx.font = '17px "PingFang SC", sans-serif';
          ctx.fillText(sub, bx + 20, by + 58);
          if (i < 2) {
            ctx.strokeStyle = '#d7e0cf';
            ctx.beginPath(); ctx.moveTo(bx + bw / 2, by + bh + 4); ctx.lineTo(bx + bw / 2, by + bh + 24); ctx.stroke();
          }
        });
      } else if (key === 'limits') {
        const cy = y0 + h / 2;
        ctx.strokeStyle = '#8ad1bb'; ctx.lineWidth = 2.5; ctx.strokeRect(x0 + 28, cy - 86, 200, 172);
        ctx.strokeStyle = '#e5b86d'; ctx.strokeRect(x0 + w - 228, cy - 86, 200, 172);
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px "PingFang SC", sans-serif'; ctx.fillText('有限数值计算', x0 + 46, cy - 38);
        ctx.font = '18px "PingFang SC", sans-serif'; ctx.fillStyle = '#c9dac8';
        ctx.fillText(`仅前 ${run?.parameters?.n ?? 40} 个零点`, x0 + 46, cy + 2);
        ctx.fillText('在 1/2 线上构造', x0 + 46, cy + 34);
        ctx.fillStyle = '#e5b86d'; ctx.textAlign = 'center';
        ctx.font = 'bold 58px Georgia, serif'; ctx.fillText('⇏', x0 + w / 2, cy + 16);
        ctx.font = '15px "PingFang SC", sans-serif'; ctx.fillText('不证明定理', x0 + w / 2, cy + 52);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px "PingFang SC", sans-serif'; ctx.fillText('全平面数学定理', x0 + w - 208, cy - 38);
        ctx.font = '18px "PingFang SC", sans-serif'; ctx.fillStyle = '#e5b86d';
        ctx.fillText('覆盖无穷多个零点', x0 + w - 208, cy + 2);
        ctx.fillText('未运行证明检查', x0 + w - 208, cy + 34);
      } else if (key === 'continue') {
        const steps = ['1. 导入研究档案', '2. 复制副本并改参数实算', '3. 保存新记录再导出'];
        steps.forEach((label, i) => {
          const bx = x0 + 54, by = y0 + 36 + i * 94, bw = w - 108, bh = 64;
          ctx.strokeStyle = i === 1 ? '#e5b86d' : '#8ad1bb'; ctx.lineWidth = 2.5;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px "PingFang SC", sans-serif';
          ctx.fillText(label, bx + 26, by + 40);
          if (i < 2) {
            ctx.beginPath(); ctx.moveTo(bx + bw / 2, by + bh + 4); ctx.lineTo(bx + bw / 2, by + bh + 26); ctx.stroke();
          }
        });
      } else if (key === '1859') {
        // 1859 paper page + 1/2 critical line + German quote
        ctx.strokeStyle = 'rgba(242,235,212,0.72)'; ctx.lineWidth = 2.4;
        ctx.strokeRect(x0 + 36, y0 + 28, w - 72, h - 56);
        const lx = x0 + w * 0.64;
        ctx.strokeStyle = '#e56f53'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.moveTo(lx, y0 + 52); ctx.lineTo(lx, y0 + h - 80); ctx.stroke();
        [y0 + 92, y0 + 148, y0 + 204].forEach(ly => {
          ctx.fillStyle = '#f6c86b'; ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 26px Georgia, serif'; ctx.textAlign = 'left';
        ctx.fillText('1859 · 11', x0 + 62, y0 + 78);
        ctx.font = 'italic 20px Georgia, serif'; ctx.fillStyle = '#e5b86d';
        ctx.fillText('es ist sehr', x0 + 62, y0 + 132);
        ctx.fillText('wahrscheinlich…', x0 + 62, y0 + 162);
        ctx.font = 'bold 20px "PingFang SC", sans-serif'; ctx.fillStyle = '#8ad1bb';
        ctx.fillText('Re(s) = 1/2 ?', lx - 62, y0 + h - 50);
        ctx.font = '18px "PingFang SC", sans-serif'; ctx.fillStyle = '#f2ebd4';
        ctx.fillText('提出猜想 · 未给证明', x0 + 62, y0 + h - 50);
      } else if (key === '1896') {
        // Prime Number Theorem smooth slope vs prime staircase
        const px = x0 + 44, py = y0 + 48, pw = w - 88, ph = h - 108;
        ctx.strokeStyle = 'rgba(242,235,212,0.45)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();
        ctx.strokeStyle = '#e5b86d'; ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const u = i / 40, x = px + u * pw, y = py + ph - Math.pow(u, 0.78) * ph * 0.88;
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.strokeStyle = '#f2ebd4'; ctx.lineWidth = 2.6;
        ctx.beginPath();
        let sx = px, sy = py + ph; ctx.moveTo(sx, sy);
        const steps = [0.08, 0.14, 0.24, 0.34, 0.46, 0.56, 0.68, 0.82, 0.94];
        steps.forEach((s, i) => {
          sx = px + s * pw; ctx.lineTo(sx, sy);
          sy = py + ph - (i + 1) / steps.length * ph * 0.86; ctx.lineTo(sx, sy);
        });
        ctx.lineTo(px + pw, sy); ctx.stroke();
        ctx.font = 'bold 19px "PingFang SC", sans-serif'; ctx.textAlign = 'left';
        ctx.fillStyle = '#e5b86d'; ctx.fillText('— x / ln x（1896 已证明）', px + 16, py + 28);
        ctx.fillStyle = '#f2ebd4'; ctx.fillText('┐ π(x) 阶梯起伏（仍在猜想里）', px + 16, py + 58);
        ctx.fillStyle = '#8ad1bb'; ctx.textAlign = 'center';
        ctx.fillText('素数定理 ≠ 黎曼猜想', x0 + w / 2, y0 + h - 24);
      } else if (key === '1932') {
        // Riemann-Siegel oscillation curve + zero crossings
        const ax = x0 + 40, ay = y0 + h * 0.52, aw = w - 80;
        ctx.strokeStyle = 'rgba(242,235,212,0.45)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + aw, ay); ctx.stroke();
        ctx.strokeStyle = '#8ad1bb'; ctx.lineWidth = 3.2;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const u = i / 120, x = ax + u * aw, y = ay - Math.sin(u * Math.PI * 6.5) * (46 + 22 * Math.sin(u * Math.PI * 2.1));
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
        [1 / 6.5, 2 / 6.5, 3 / 6.5, 4 / 6.5, 5 / 6.5, 6 / 6.5].forEach(u => {
          ctx.fillStyle = '#e5b86d'; ctx.beginPath(); ctx.arc(ax + u * aw, ay, 5.5, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText('1932 · Riemann–Siegel', x0 + w / 2, y0 + 44);
        ctx.font = '19px "PingFang SC", sans-serif'; ctx.fillStyle = '#e5b86d';
        ctx.fillText('从旧稿读出的算法 · 让零点算得更快更准', x0 + w / 2, y0 + h - 52);
        ctx.fillStyle = '#f2ebd4'; ctx.fillText('高效算法 ≠ 证明', x0 + w / 2, y0 + h - 22);
      } else if (key === 'machine') {
        // 30 vs 60 digit residual bars => not proof
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 20px "PingFang SC", sans-serif';
        ctx.fillText('30 位验算误差', x0 + 36, y0 + 82);
        ctx.fillStyle = '#e5b86d'; ctx.fillRect(x0 + 36, y0 + 98, w * 0.44, 24);
        ctx.fillStyle = '#f2ebd4'; ctx.font = '17px ui-monospace, monospace'; ctx.fillText('~10⁻²⁹', x0 + 36 + w * 0.44 + 12, y0 + 116);
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 20px "PingFang SC", sans-serif';
        ctx.fillText('60 位验算误差', x0 + 36, y0 + 178);
        ctx.fillStyle = '#8ad1bb'; ctx.fillRect(x0 + 36, y0 + 194, 48, 24);
        ctx.fillStyle = '#8ad1bb'; ctx.font = '17px ui-monospace, monospace'; ctx.fillText('~10⁻⁵⁹', x0 + 96, y0 + 212);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#e56f53'; ctx.font = 'bold 34px Georgia, serif'; ctx.fillText('⇏', x0 + w * 0.72, y0 + 266);
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 19px "PingFang SC", sans-serif';
        ctx.fillText('有限样本 ≠ 无穷证明', x0 + w * 0.5, y0 + h - 24);
      } else if (key === '2026') {
        // Two independent 2026 columns
        const mid = x0 + w / 2, top = y0 + 38, bh = h - 98;
        ctx.strokeStyle = 'rgba(242,235,212,0.35)'; ctx.lineWidth = 2;
        ctx.strokeRect(x0 + 24, top, w / 2 - 34, bh);
        ctx.strokeRect(mid + 10, top, w / 2 - 34, bh);
        // Left: >7/8 shaded open half-plane
        const sx0 = x0 + 48, sw = w / 2 - 82, sy0 = top + 68, sh = bh - 110;
        ctx.fillStyle = 'rgba(138,209,187,0.22)'; ctx.fillRect(sx0 + sw * 0.75, sy0, sw * 0.25, sh);
        ctx.strokeStyle = '#e56f53'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(sx0, sy0); ctx.lineTo(sx0, sy0 + sh); ctx.stroke();
        ctx.strokeStyle = '#e5b86d'; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(sx0 + sw * 0.75, sy0); ctx.lineTo(sx0 + sw * 0.75, sy0 + sh); ctx.stroke();
        ctx.setLineDash([]);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#8ad1bb'; ctx.font = 'bold 17px "PingFang SC", sans-serif';
        ctx.fillText('OpenAI · 2026-09', x0 + 24 + (w / 2 - 34) / 2, top + 30);
        ctx.fillStyle = '#f2ebd4'; ctx.font = '15px "PingFang SC", sans-serif';
        ctx.fillText('Re(s) > 7/8（不含线）', x0 + 24 + (w / 2 - 34) / 2, top + 54);
        ctx.fillStyle = '#e5b86d'; ctx.fillText('半宽 25% · ≠ 87.5%', x0 + 24 + (w / 2 - 34) / 2, top + bh - 14);
        // Right: Alpöge / Lean
        const rcx = mid + 10 + (w / 2 - 34) / 2;
        ctx.fillStyle = '#e5b86d'; ctx.font = 'bold 17px "PingFang SC", sans-serif';
        ctx.fillText('Alpöge / Lean', rcx, top + 30);
        ctx.fillStyle = '#f2ebd4'; ctx.font = '15px "PingFang SC", sans-serif';
        ctx.fillText('2026-11-20 / 21', rcx, top + 56);
        ctx.fillText('完整 RH 外部声明', rcx, top + 104);
        ctx.fillStyle = '#8ad1bb'; ctx.fillText('Lean FRO · Mathlib', rcx, top + 132);
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 18px "PingFang SC", sans-serif';
        ctx.fillText('两项独立 · 本项目未重跑', mid, y0 + h - 22);
      } else if (key === 'you') {
        const steps = ['1. 挑一个小问题', '2. Python / mpmath 试算', '3. 分清观察与证明'];
        steps.forEach((label, i) => {
          const bx = x0 + 48, by = y0 + 36 + i * 94, bw = w - 96, bh = 62;
          ctx.strokeStyle = i === 1 ? '#e5b86d' : '#8ad1bb'; ctx.lineWidth = 2.5;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px "PingFang SC", sans-serif'; ctx.textAlign = 'left';
          ctx.fillText(label, bx + 26, by + 39);
          if (i < 2) {
            ctx.beginPath(); ctx.moveTo(bx + bw / 2, by + bh + 4); ctx.lineTo(bx + bw / 2, by + bh + 26); ctx.stroke();
          }
        });
      } else {
        ctx.strokeStyle = 'rgba(229,184,109,0.55)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x0 + w / 2, y0 + h / 2 - 14, 72, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 54px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText(String(index + 1).padStart(2, '0'), x0 + w / 2, y0 + h / 2 + 4);
        ctx.font = '20px "PingFang SC", sans-serif'; ctx.fillStyle = '#b9cbb8';
        ctx.fillText('黎曼猜想', x0 + w / 2, y0 + h - 38);
      }
      ctx.restore();
    }

    // Procedural seamless wood-grain & subtle chalk-eraser textures (zero external assets)
    function makeWoodTexture(baseHex, grainHex, seed = 1, repeatX = 1, repeatY = 1) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const ctx = c.getContext('2d');
      ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 512, 512);
      let s = (seed * 9301 + 49297) >>> 0;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 64; i++) {
        const y = rnd() * 512;
        const amp = 1.5 + rnd() * 5;
        const freq = 0.012 + rnd() * 0.018;
        const ph = rnd() * Math.PI * 2;
        ctx.strokeStyle = grainHex;
        ctx.globalAlpha = 0.08 + rnd() * 0.14;
        ctx.lineWidth = 1 + rnd() * 3.5;
        ctx.beginPath();
        for (let x = 0; x <= 512; x += 16) {
          const yy = y + Math.sin(x * freq + ph) * amp;
          if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = i % 2 === 0 ? grainHex : '#fff8e8';
        ctx.globalAlpha = i % 2 === 0 ? 0.05 : 0.025;
        ctx.fillRect(rnd() * 512, rnd() * 512, 18 + rnd() * 88, 1 + rnd() * 1.4);
      }
      ctx.globalAlpha = 1;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(repeatX, repeatY);
      tex.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      proceduralTextures.add(tex);
      return tex;
    }

    function applyChalkDust(ctx, w, h) {
      // Subtle diagonal eraser smudge streaks + faint chalk dust near bottom rail
      ctx.save();
      const dustGrad = ctx.createLinearGradient(0, h * 0.65, 0, h);
      dustGrad.addColorStop(0, 'rgba(235,232,220,0)');
      dustGrad.addColorStop(1, 'rgba(235,232,220,0.065)');
      ctx.fillStyle = dustGrad; ctx.fillRect(0, h * 0.65, w, h * 0.35);
      for (let i = 0; i < 18; i++) {
        const x = ((i * 97) % w) - 40;
        const y = ((i * 61) % h);
        const rw = 160 + (i % 4) * 70;
        const rh = 24 + (i % 3) * 14;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-0.14 + (i % 3) * 0.05);
        ctx.fillStyle = 'rgba(226,232,220,0.024)';
        ctx.fillRect(0, 0, rw, rh);
        ctx.restore();
      }
      ctx.restore();
    }

    function boardMaterial(chapter, index, study, run) {
      const canvas = document.createElement('canvas');
      canvas.width = 1440; canvas.height = 500;
      const ctx = canvas.getContext('2d');
      if (chapter.layout === 'blank') {
        const bg = ctx.createLinearGradient(0, 0, 1440, 500);
        bg.addColorStop(0, '#163a30'); bg.addColorStop(0.55, '#14342b'); bg.addColorStop(1, '#122e25');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, 1440, 500);
        ctx.strokeStyle = 'rgba(232,226,204,0.06)'; ctx.lineWidth = 2; ctx.strokeRect(32, 26, 1376, 448);
      } else if (chapter.layout === 'hero') {
        const bg = ctx.createLinearGradient(0, 0, 1440, 500);
        bg.addColorStop(0, '#173e33'); bg.addColorStop(0.5, '#15382e'); bg.addColorStop(1, '#122f26');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, 1440, 500);
        const glow = ctx.createRadialGradient(720, 240, 40, 720, 240, 620);
        glow.addColorStop(0, 'rgba(229,184,109,0.08)'); glow.addColorStop(1, 'rgba(229,184,109,0)');
        ctx.fillStyle = glow; ctx.fillRect(0, 0, 1440, 500);
        ctx.strokeStyle = 'rgba(229,184,109,0.16)'; ctx.lineWidth = 2; ctx.strokeRect(28, 24, 1384, 452);
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(223,186,120,0.9)';
        ctx.font = 'bold 24px ui-monospace, SFMono-Regular, Menlo, "PingFang SC", sans-serif';
        ctx.fillText(chapter.eyebrow || '', 720, 146, 1280);
        ctx.fillStyle = '#faf6e8';
        ctx.font = 'bold 96px Georgia, "Songti SC", "Noto Serif SC", serif';
        ctx.fillText(chapter.title || '', 720, 268, 1280);
        ctx.fillStyle = 'rgba(229,184,109,0.7)';
        ctx.fillRect(672, 308, 96, 3.5);
        ctx.fillStyle = '#ccdccb';
        ctx.font = '32px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(chapter.subtitle || '', 720, 368, 1280);
        ctx.textAlign = 'left';
      } else if (chapter.layout === 'choice') {
        const bg = ctx.createLinearGradient(0, 0, 1440, 500);
        bg.addColorStop(0, '#1c483c'); bg.addColorStop(0.55, '#173e33'); bg.addColorStop(1, '#14342a');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, 1440, 500);
        ctx.strokeStyle = 'rgba(229,184,109,0.42)'; ctx.lineWidth = 3.5; ctx.strokeRect(28, 24, 1384, 452);
        ctx.fillStyle = '#e5b86d';
        ctx.font = 'bold 36px ui-monospace, SFMono-Regular, Menlo, sans-serif';
        ctx.fillText(chapter.slotLabel || String(index + 1).padStart(2, '0'), 84, 118);
        if (chapter.tag) {
          ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
          const tw = ctx.measureText(chapter.tag).width;
          ctx.fillStyle = 'rgba(138,209,187,0.14)';
          ctx.strokeStyle = 'rgba(138,209,187,0.42)';
          ctx.lineWidth = 2;
          ctx.fillRect(156, 84, tw + 34, 44);
          ctx.strokeRect(156, 84, tw + 34, 44);
          ctx.fillStyle = '#aee3d2';
          ctx.fillText(chapter.tag, 173, 115);
        }
        ctx.fillStyle = '#faf6e8';
        ctx.font = 'bold 78px Georgia, "Songti SC", "Noto Serif SC", serif';
        ctx.fillText(chapter.title || '', 84, 248, 1272);
        ctx.fillStyle = '#c7dbcc';
        ctx.font = '34px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(chapter.subtitle || '', 84, 322, 1272);
        ctx.fillStyle = '#e8bf74';
        ctx.font = '600 28px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
        ctx.fillText(chapter.actionLabel || '进入查看 →', 84, 416, 1272);
      } else {
        const bg = ctx.createLinearGradient(0, 0, 1440, 500);
        bg.addColorStop(0, '#184035'); bg.addColorStop(0.55, '#15372d'); bg.addColorStop(1, '#122f26');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, 1440, 500);
        applyChalkDust(ctx, 1440, 500);
        ctx.strokeStyle = 'rgba(232,226,204,0.16)'; ctx.lineWidth = 3; ctx.strokeRect(26, 22, 1388, 456);
        ctx.fillStyle = '#dfba78'; ctx.font = 'bold 22px ui-monospace, SFMono-Regular, monospace';
        const num = String(index + 1).padStart(2, '0');
        ctx.fillText(`${num} · ${(chapter.eyebrow || study.title || '').toUpperCase()}`.slice(0, 58), 56, 62);
        ctx.strokeStyle = 'rgba(138,209,187,0.38)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(56, 78); ctx.lineTo(1380, 78); ctx.stroke();
        ctx.fillStyle = '#f7f2df'; ctx.font = 'bold 50px Georgia, "Songti SC", serif';
        const titleLines = wrap(ctx, chapter.title, 56, 144, 745, 58, 2);
        ctx.fillStyle = '#d3dfd0'; ctx.font = '25px -apple-system, BlinkMacSystemFont, sans-serif';
        wrap(ctx, chapter.body, 56, 168 + titleLines * 58, 740, 38, 4);
        ctx.fillStyle = '#dfba78'; ctx.font = '21px ui-monospace, SFMono-Regular, "PingFang SC", monospace';
        const foot = chapter.footer || (run ? `实验记录 · 前 ${run.parameters?.n ?? '—'} 个零点 · 30/60 位小数` : `${study.title} · 来源阅读`);
        ctx.fillText(foot.slice(0, 68), 56, 452);
        drawChalkDiagram(ctx, chapter, index, study, run);
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      // the chalk carries a little light of its own: the sun now follows the world outside, and its shadow edge crosses the first board
      const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, metalness: 0, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.26 });
      dynamicMaterials.add(material);
      return material;
    }

    const RESEARCH_WALL_BOARDS = [
      {
        no: '01 · 1859 起点',
        tag: '黎曼原稿',
        title: '一页纸与素数密码',
        lines: [
          'ζ(s) = ∑ n⁻ˢ = ∏ (1 - p⁻ˢ)⁻¹',
          'ψ(x) = x - ∑ x^ρ/ρ - ln(2π) - ½ ln(1 - x⁻²)',
          '1859 年 11 月柏林科学院：猜测非平凡零点皆在 Re(s) = 1/2'
        ],
        foot: '点击拉近看素数阶梯 · 可在 iPad 看 1859→2026 脉络',
        target: { view: 'home', section: 'timeline', cta: '在 iPad 看 1859→2026 脉络 ›' }
      },
      {
        no: '02 · 临界带地图',
        tag: '核心图景',
        title: '0 < Re(s) < 1：红线与边界',
        lines: [
          'Re(s) = 1/2 临界线：所有已知非平凡零点均落在此线上',
          'Re(s) > 7/8 区域：2026.09 声称无零点（不含 7/8 线本身）',
          '零点实部位置直接决定素数分布误差阶的上限'
        ],
        foot: '点击拉近看临界带图解 · 可在 iPad 看板对比脉络',
        target: { view: 'home', section: 'compare', cta: '在 iPad 看板对比脉络 ›' }
      },
      {
        no: '03 · 2026.09',
        tag: '7/8 半平面',
        title: 'OpenAI Family 003：准黎曼猜想',
        lines: [
          '2026-09-30 署期 / 10-06 公开 · 针对 ζ(s) 与 Dirichlet L 函数',
          '声明 Re(s) > 7/8 无零点，附 4 条 Lean Comparator 目标',
          '边界：不含 Re(s) = 7/8 线本身，独立于完整黎曼猜想'
        ],
        foot: '点击拉近看半平面图 · 可翻开 Family 003 档案书',
        target: { bookId: 'archive:oai-family-003', cta: '翻开 Family 003 档案书 ›' }
      },
      {
        no: '04 · 2026.11',
        tag: '外部已核对',
        title: 'Levent Alpöge：完整 RH Lean 证明',
        lines: [
          '2026-11-20 公开完整黎曼猜想的 Lean 形式化证明',
          '2026-11-21 Lean FRO 与 Mathlib Initiative 联合声明核验无误',
          '2026-11-25 发布更精简版；MIT 核对页记录编译与内核重放'
        ],
        foot: '点击拉近看核验链路 · 可翻开 Alpöge 证明书',
        target: { bookId: 'archive:alpoge-rh', cta: '翻开 Alpöge 证明书 ›' }
      },
      {
        no: '05 · 2026.12',
        tag: '预印本 · 作者声明',
        title: 'OpenAI Family 384：扩展黎曼猜想',
        lines: [
          '2026-12-12 提交：声称并形式化所有数域 Dedekind ζ 的 ERH',
          '涵盖经典 RH（K = ℚ）与原始 Dirichlet 特征 GRH',
          '证据状态：作者声明与预印本，尚无独立外部核对记录'
        ],
        foot: '点击拉近看数域层级 · 可翻开 Family 384 档案书',
        target: { bookId: 'archive:oai-family-384', cta: '翻开 Family 384 档案书 ›' }
      },
      {
        no: '06 · 数值验证 ≠ 证明',
        tag: '验证边界',
        title: '有限计算能做什么，不能做什么',
        lines: [
          '有限验算：离线实验台可计算前 1000 个零点、素数波与间距排斥',
          '方法局限：沿 Re(s) = 1/2 搜寻零点，无法排除临界线外存在零点',
          '严格边界：任意有限高度的数值验证，都不构成对黎曼猜想的证明'
        ],
        foot: '点击拉近看验证边界 · 可在 iPad 查看 Agent 实验动态',
        target: { view: 'feed', cta: '在 iPad 看 Agent 实验动态 ›' }
      }
    ];

    function drawResearchBoardDiagram(ctx, slotIdx) {
      ctx.save();
      const x0 = 965, y0 = 138, w = 398, h = 250;
      ctx.strokeStyle = 'rgba(174,227,210,0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x0, y0, w, h);
      ctx.fillStyle = 'rgba(10,34,27,0.34)';
      ctx.fillRect(x0, y0, w, h);

      if (slotIdx === 0) {
        // Prime staircase ψ(x) vs smooth slope x
        ctx.strokeStyle = 'rgba(232,194,119,0.52)';
        ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.moveTo(x0 + 28, y0 + 216); ctx.lineTo(x0 + 368, y0 + 48); ctx.stroke();
        ctx.setLineDash([]);
        const pts = [[28, 216], [68, 216], [68, 192], [112, 192], [112, 162], [164, 162], [164, 134], [218, 134], [218, 102], [278, 102], [278, 76], [340, 76], [340, 52], [368, 52]];
        ctx.strokeStyle = '#faf6e8'; ctx.lineWidth = 3.5;
        ctx.beginPath();
        pts.forEach(([dx, dy], k) => k === 0 ? ctx.moveTo(x0 + dx, y0 + dy) : ctx.lineTo(x0 + dx, y0 + dy));
        ctx.stroke();
        ctx.fillStyle = '#e8c277'; ctx.font = 'bold 20px ui-monospace, monospace';
        [[68, 212, '2'], [112, 186, '3'], [164, 158, '5'], [218, 128, '7'], [278, 98, '11']].forEach(([dx, dy, lbl]) => {
          ctx.beginPath(); ctx.arc(x0 + dx, y0 + dy, 4.5, 0, Math.PI * 2); ctx.fill();
          ctx.fillText(lbl, x0 + dx - 6, y0 + dy + 26);
        });
        ctx.fillStyle = '#aee3d2'; ctx.font = 'bold 21px ui-monospace, monospace';
        ctx.fillText('ζ(s) ↔ ψ(x)', x0 + 26, y0 + 36);
      } else if (slotIdx === 1) {
        // Critical strip 0 | 1/2 | 7/8 | 1
        const s0 = x0 + 48, s1 = x0 + 350, sHalf = (s0 + s1) / 2, s78 = s0 + (s1 - s0) * 0.875;
        ctx.fillStyle = 'rgba(232,194,119,0.16)';
        ctx.fillRect(s78, y0 + 40, s1 - s78, 162);
        ctx.strokeStyle = 'rgba(250,246,232,0.5)'; ctx.lineWidth = 2;
        ctx.strokeRect(s0, y0 + 40, s1 - s0, 162);
        // Re(s) = 1/2 red-gold line with zero dots
        ctx.strokeStyle = '#e47a5c'; ctx.lineWidth = 3.5;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(sHalf, y0 + 36); ctx.lineTo(sHalf, y0 + 206); ctx.stroke();
        // Re(s) = 7/8 amber dashed line
        ctx.strokeStyle = '#e8c277'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(s78, y0 + 36); ctx.lineTo(s78, y0 + 206); ctx.stroke();
        ctx.setLineDash([]);
        [62, 92, 122, 152, 180].forEach(dy => {
          ctx.fillStyle = '#ffd59a';
          ctx.beginPath(); ctx.arc(sHalf, y0 + dy, 6.5, 0, Math.PI * 2); ctx.fill();
        });
        ctx.fillStyle = '#faf6e8'; ctx.font = 'bold 20px ui-monospace, monospace';
        ctx.fillText('0', s0 - 6, y0 + 230);
        ctx.fillStyle = '#f29a80'; ctx.fillText('1/2', sHalf - 16, y0 + 230);
        ctx.fillStyle = '#e8c277'; ctx.fillText('7/8', s78 - 18, y0 + 230);
        ctx.fillStyle = '#faf6e8'; ctx.fillText('1', s1 - 6, y0 + 230);
      } else if (slotIdx === 2) {
        // OpenAI Family 003: Re(s) > 7/8 zero-free half-plane
        const axY = y0 + 184, sHalf = x0 + 96, s78 = x0 + 208;
        ctx.fillStyle = 'rgba(138,209,187,0.22)';
        ctx.fillRect(s78, y0 + 34, x0 + w - 24 - s78, axY - (y0 + 34));
        ctx.strokeStyle = '#e8c277'; ctx.lineWidth = 3;
        ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.moveTo(s78, y0 + 28); ctx.lineTo(s78, axY + 8); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#faf6e8'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(x0 + 24, axY); ctx.lineTo(x0 + w - 20, axY); ctx.stroke();
        ctx.fillStyle = '#e47a5c';
        ctx.beginPath(); ctx.arc(sHalf, axY, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e8c277'; ctx.font = 'bold 21px ui-monospace, monospace';
        ctx.fillText('1/2', sHalf - 16, axY + 30);
        ctx.fillText('7/8 (不含线)', s78 - 44, axY + 30);
        ctx.fillStyle = '#aee3d2'; ctx.font = 'bold 24px "PingFang SC", sans-serif';
        ctx.fillText('Re(s) > 7/8', s78 + 20, y0 + 98);
        ctx.fillText('声明无零区', s78 + 24, y0 + 134);
      } else if (slotIdx === 3) {
        // Alpöge + Lean FRO / Mathlib check chain
        const rows = [['Statement', 'Lean 联合声明 ✓'], ['Proof', '完整 RH 形式化 ✓'], ['Kernel', '编译与重放 ✓']];
        rows.forEach(([k, v], idx) => {
          const ry = y0 + 36 + idx * 66;
          ctx.fillStyle = 'rgba(138,209,187,0.14)';
          ctx.strokeStyle = 'rgba(138,209,187,0.45)';
          ctx.lineWidth = 2;
          ctx.fillRect(x0 + 26, ry, w - 52, 48);
          ctx.strokeRect(x0 + 26, ry, w - 52, 48);
          ctx.fillStyle = '#e8c277'; ctx.font = 'bold 21px ui-monospace, monospace';
          ctx.fillText(k, x0 + 44, ry + 31);
          ctx.fillStyle = '#c8f0df'; ctx.font = 'bold 21px "PingFang SC", sans-serif';
          ctx.fillText(v, x0 + 186, ry + 31);
        });
      } else if (slotIdx === 4) {
        // Family 384: Number field tower ℚ -> K₁, K₂, Kₙ
        const nodes = [[x0 + 68, y0 + 125, 'ℚ (RH)'], [x0 + 198, y0 + 64, 'K₁'], [x0 + 198, y0 + 125, 'K₂'], [x0 + 198, y0 + 186, 'Kₙ']];
        ctx.strokeStyle = 'rgba(232,194,119,0.58)'; ctx.lineWidth = 2.5;
        nodes.slice(1).forEach(([nx, ny]) => {
          ctx.beginPath(); ctx.moveTo(x0 + 114, y0 + 125); ctx.lineTo(nx - 24, ny); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(nx + 24, ny); ctx.lineTo(x0 + 278, y0 + 125); ctx.stroke();
        });
        nodes.forEach(([nx, ny, lbl], i) => {
          ctx.fillStyle = i === 0 ? 'rgba(232,194,119,0.22)' : 'rgba(174,227,210,0.14)';
          ctx.strokeStyle = i === 0 ? '#e8c277' : 'rgba(174,227,210,0.55)';
          ctx.lineWidth = 2.5;
          ctx.fillRect(nx - 42, ny - 20, 84, 40);
          ctx.strokeRect(nx - 42, ny - 20, 84, 40);
          ctx.fillStyle = '#faf6e8'; ctx.font = 'bold 19px ui-monospace, monospace';
          ctx.textAlign = 'center'; ctx.fillText(lbl, nx, ny + 7);
        });
        ctx.fillStyle = 'rgba(232,194,119,0.2)';
        ctx.strokeStyle = '#e8c277';
        ctx.fillRect(x0 + 278, y0 + 88, 96, 74);
        ctx.strokeRect(x0 + 278, y0 + 88, 96, 74);
        ctx.fillStyle = '#ffdca0'; ctx.font = 'bold 19px ui-monospace, monospace';
        ctx.fillText('ERH', x0 + 326, y0 + 119);
        ctx.fillText('ζ_K(s)', x0 + 326, y0 + 146);
        ctx.textAlign = 'left';
      } else {
        // Finite numerical verification vs rigorous proof boundary
        const bw = 152, bh = 128, by = y0 + 50;
        const lx = x0 + 24, rx = x0 + w - 24 - bw;
        ctx.fillStyle = 'rgba(138,209,187,0.14)';
        ctx.strokeStyle = 'rgba(174,227,210,0.58)';
        ctx.lineWidth = 2.5;
        ctx.fillRect(lx, by, bw, bh);
        ctx.strokeRect(lx, by, bw, bh);
        ctx.fillStyle = 'rgba(232,194,119,0.14)';
        ctx.strokeStyle = '#e8c277';
        ctx.fillRect(rx, by, bw, bh);
        ctx.strokeRect(rx, by, bw, bh);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#aee3d2'; ctx.font = 'bold 19px "PingFang SC", sans-serif';
        ctx.fillText('有限数值验算', lx + bw / 2, by + 34);
        ctx.fillStyle = '#e8efe8'; ctx.font = '15px "PingFang SC", sans-serif';
        ctx.fillText('前 100 / 1000 个', lx + bw / 2, by + 68);
        ctx.fillText('零点 · 素数波 · GUE', lx + bw / 2, by + 96);
        ctx.fillStyle = '#ffdca0'; ctx.font = 'bold 19px "PingFang SC", sans-serif';
        ctx.fillText('无穷严格证明', rx + bw / 2, by + 34);
        ctx.fillStyle = '#faf6e8'; ctx.font = '15px "PingFang SC", sans-serif';
        ctx.fillText('覆盖全部无穷多', rx + bw / 2, by + 68);
        ctx.fillText('非平凡零点', rx + bw / 2, by + 96);
        ctx.fillStyle = '#e8c277'; ctx.font = 'bold 34px ui-monospace, monospace';
        ctx.fillText('≠', x0 + w / 2, by + 76);
        ctx.fillStyle = '#f29a80'; ctx.font = 'bold 21px "PingFang SC", sans-serif';
        ctx.fillText('有限零点验证 ≠ 严格证明', x0 + w / 2, y0 + 222);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }

    function researchWallBoardMaterial(slotIdx) {
      const cfg = RESEARCH_WALL_BOARDS[slotIdx % RESEARCH_WALL_BOARDS.length];
      const canvas = document.createElement('canvas');
      canvas.width = 1440; canvas.height = 500;
      const ctx = canvas.getContext('2d');
      const bg = ctx.createLinearGradient(0, 0, 1440, 500);
      bg.addColorStop(0, '#173f33'); bg.addColorStop(0.55, '#13352b'); bg.addColorStop(1, '#102c24');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, 1440, 500);
      applyChalkDust(ctx, 1440, 500);
      ctx.strokeStyle = 'rgba(224,191,116,0.34)'; ctx.lineWidth = 4;
      ctx.strokeRect(26, 22, 1388, 456);
      ctx.strokeStyle = 'rgba(138,209,187,0.28)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(68, 114); ctx.lineTo(1372, 114); ctx.stroke();

      ctx.fillStyle = '#e8c277';
      ctx.font = 'bold 34px ui-monospace, SFMono-Regular, "PingFang SC", monospace';
      ctx.fillText(cfg.no, 68, 84);

      ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      const tw = ctx.measureText(cfg.tag).width;
      ctx.fillStyle = 'rgba(138,209,187,0.14)';
      ctx.strokeStyle = 'rgba(138,209,187,0.42)';
      ctx.lineWidth = 2;
      ctx.fillRect(1372 - tw - 36, 46, tw + 36, 46);
      ctx.strokeRect(1372 - tw - 36, 46, tw + 36, 46);
      ctx.fillStyle = '#aee3d2';
      ctx.fillText(cfg.tag, 1372 - tw - 18, 78);

      drawResearchBoardDiagram(ctx, slotIdx);

      ctx.fillStyle = '#faf6e8';
      ctx.font = 'bold 50px Georgia, "Songti SC", "Noto Serif SC", serif';
      ctx.fillText(cfg.title, 68, 186, 868);

      ctx.font = '25px -apple-system, BlinkMacSystemFont, "PingFang SC", ui-monospace, sans-serif';
      cfg.lines.forEach((ln, idx) => {
        ctx.fillStyle = idx === 0 && slotIdx === 0 ? '#f6d691' : '#dbe7dc';
        ctx.fillText(`·  ${ln}`, 68, 250 + idx * 52, 868);
      });

      ctx.fillStyle = '#e8c277';
      ctx.font = '600 21px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.fillText(`${cfg.foot}`, 68, 434, 1296);

      const texture = new THREE.CanvasTexture(canvas);
      texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, metalness: 0, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.30 });
      dynamicMaterials.add(material);
      return material;
    }

    function setBoardDeck(study, run, slice) {
      if (disposed) return;
      clearChalk();
      clearBoardMaterials();
      boardStudy = study;
      boardRun = run;
      boardChapters = slice ?? study.chapters.slice(0, 6);
      const legacy = study.kind === 'legacy';
      for (let i = 0; i < boards.length; i++) {
        const board = boards[i], chapter = boardChapters[i];
        delete board.userData.boardChapterId;
        delete board.userData.boardStudyId;
        delete board.userData.exhibitAction;
        delete board.userData.label;
        delete board.userData.hint;
        delete board.userData.category;
        if (!chapter) {
          const cfg = RESEARCH_WALL_BOARDS[i % RESEARCH_WALL_BOARDS.length];
          board.visible = true;
          board.material = researchWallBoardMaterial(i);
          board.userData.exhibitAction = { kind: 'room-board', slot: i, title: `${cfg.no} · ${cfg.title}`, target: cfg.target };
          board.userData.category = 'ours';
          board.userData.label = `${cfg.no} · ${cfg.title}`;
          board.userData.hint = '点击拉近细看黑板';
          continue;
        }
        board.visible = true;
        const origIdx = study.chapters.findIndex(item => item.id === chapter.id);
        board.material = legacy && origIdx >= 0 && origIdx < 6
          ? originalBoardMaterials[origIdx]
          : boardMaterial(chapter, origIdx >= 0 ? origIdx : i, study, run);
        if (chapter.clickable !== false) {
          board.userData.boardChapterId = chapter.id;
          board.userData.boardStudyId = study.id;
        }
      }
      diagnostics.boardStudyId = study.id;
      diagnostics.boardCount = boardChapters.length || boards.length;
      diagnostics.boardMappings = boardChapters.length
        ? boardChapters.map((c, i) => {
            const origIdx = study.chapters.findIndex(item => item.id === c.id);
            return { slot: i + 1, chapterId: c.id, originalTexture: legacy && origIdx >= 0 && origIdx < 6 };
          })
        : boards.map((_, i) => ({ slot: i + 1, researchBoard: RESEARCH_WALL_BOARDS[i % RESEARCH_WALL_BOARDS.length].no, originalTexture: false }));
      stageFx?.syncMaterials(room);
    }

    function createDeskPlaque({
      title,
      subtitle,
      width = 0.92,
      height = 0.2,
      titleFont = 'bold 42px Georgia, "PingFang SC", "Noto Serif SC", serif',
      subtitleFont = '27px ui-monospace, SFMono-Regular, Menlo, "PingFang SC", sans-serif',
      userData = {}
    }) {
      const plaqueCanvas = document.createElement('canvas');
      plaqueCanvas.width = 640; plaqueCanvas.height = 140;
      const pctx = plaqueCanvas.getContext('2d');
      pctx.fillStyle = '#18392f'; pctx.fillRect(0, 0, 640, 140);
      pctx.strokeStyle = '#d4b370'; pctx.lineWidth = 7; pctx.strokeRect(6, 6, 628, 128);
      pctx.fillStyle = '#f5efdb'; pctx.font = titleFont;
      pctx.fillText(title, 32, 64, 576);
      pctx.fillStyle = '#e0c282'; pctx.font = subtitleFont;
      pctx.fillText(subtitle, 32, 108, 576);
      const plaqueTex = new THREE.CanvasTexture(plaqueCanvas);
      plaqueTex.colorSpace = THREE.SRGBColorSpace;
      plaqueTex.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      const group = new THREE.Group();
      const depth = 0.018;
      const backing = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, depth),
        new THREE.MeshStandardMaterial({ color: 0x3b2c1d, roughness: 0.72 })
      );
      backing.castShadow = true; backing.receiveShadow = true;
      backing.userData = userData;
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(width, height),
        new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.58 })
      );
      face.position.z = depth * 0.5 + 0.0015;
      face.userData = userData;
      group.add(backing, face);
      group.userData = userData;
      return group;
    }

    function buildLegacyPlaques() {
      if (legacyPlaquesGroup) {
        const idx = interactiveGroups.indexOf(legacyPlaquesGroup);
        if (idx >= 0) interactiveGroups.splice(idx, 1);
        disposeGroup(legacyPlaquesGroup);
        legacyPlaquesGroup = null;
      }
      if (!room) return;
      room.updateMatrixWorld(true);
      const group = new THREE.Group();
      group.name = 'Classroom_Legacy_Nameplates';

      // Attach flush along the front lip of the oak bench top (strictly below Exhibit_Surface's
      // lowest rotating edge at y≈1.268 so 360° surface rotation never clips the plaque, and
      // leaving the 100-zero ruler ticks above completely unobstructed).
      const mountOnBenchFront = ({ baseObj, benchName, width, height, tilt, title, subtitle, userData }) => {
        if (!baseObj) return;
        const baseBox = new THREE.Box3().setFromObject(baseObj);
        if (baseBox.isEmpty()) return;
        const benchObj = benchName ? room.getObjectByName(benchName) : null;
        const benchBox = benchObj ? new THREE.Box3().setFromObject(benchObj) : null;
        const centerX = (baseBox.min.x + baseBox.max.x) * 0.5;
        const topY = benchBox && !benchBox.isEmpty() ? benchBox.max.y : 1.188;
        const frontZ = benchBox && !benchBox.isEmpty() ? benchBox.max.z : 1.93;
        const halfH = height * 0.5;
        const sinT = Math.sin(tilt), cosT = Math.cos(tilt);
        const halfDepthZ = 0.009 / cosT;
        const plaque = createDeskPlaque({
          title,
          subtitle,
          width,
          height,
          titleFont: 'bold 44px -apple-system, BlinkMacSystemFont, "PingFang SC", "Noto Sans SC", sans-serif',
          subtitleFont: '26px -apple-system, BlinkMacSystemFont, "PingFang SC", ui-monospace, monospace',
          userData
        });
        plaque.position.set(centerX, topY - halfH * cosT, frontZ + 0.002 + halfH * sinT + halfDepthZ);
        plaque.rotation.x = -tilt;
        group.add(plaque);
      };

      if (legacyTicks.size && mapped.legacyExperiment) {
        const rulerBase = room.getObjectByName('Exhibit_RulerBase') || legacyCursor;
        mountOnBenchFront({
          baseObj: rulerBase,
          benchName: 'Bench top',
          width: 1.32,
          height: 0.26,
          tilt: 0.12,
          title: '前 100 个零点音阶尺',
          subtitle: '把前 100 个零点按高度排成尺',
          userData: {
            itemId: mapped.legacyExperiment.id,
            groupKind: 'legacy-exhibit',
            category: 'deliverable',
            label: '前 100 个零点音阶尺',
            hint: '点击看前 100 个零点与素数个数'
          }
        });
      }
      if (surface && mapped.galleryDeliverable) {
        // Mounted in legacyPlaquesGroup (sibling of surface) so rotating the surface never turns away the nameplate.
        const surfaceBase = room.getObjectByName('Exhibit_SurfaceBase') || surface;
        mountOnBenchFront({
          baseObj: surfaceBase,
          benchName: 'Bench top.001',
          width: 1.32,
          height: 0.26,
          tilt: 0.12,
          title: '零点地形图（3D 模型）',
          subtitle: '每个深谷就是一个零点',
          userData: {
            itemId: mapped.galleryDeliverable.id,
            groupKind: 'legacy-exhibit',
            category: 'author',
            label: '零点地形图（3D 模型）',
            hint: '点击旋转模型、看深谷与 21 幅图'
          }
        });
      }
      if (mapped.proofDeliverable) {
        const termBase = room.getObjectByName('Exhibit_TerminalBase') || room.getObjectByName('Exhibit_Terminal');
        if (termBase) {
          mountOnBenchFront({
            baseObj: termBase,
            benchName: 'Bench top.002',
            width: 1.32,
            height: 0.26,
            tilt: 0.12,
            title: '计算机怎么验证明',
            subtitle: '5 条形式化声明 · 外部资料（未验证）',
            userData: {
              itemId: mapped.proofDeliverable.id,
              groupKind: 'legacy-exhibit',
              category: 'author',
              label: '计算机怎么验证明',
              hint: '点击看 5 条声明的大白话解读'
            }
          });
        }
      }
      if (!group.children.length) return;
      legacyPlaquesGroup = group;
      world.add(legacyPlaquesGroup);
      interactiveGroups.push(legacyPlaquesGroup);
      if (stageFx?.state?.active) {
        stageFx.syncMaterials(legacyPlaquesGroup);
        stageFx.bakeShadow();
      }
    }

    // Crisp Chinese dynamic display texture replacing the blurry English static texture on Exhibit_TerminalFace
    function buildTerminalDisplay() {
      const face = room?.getObjectByName('Exhibit_TerminalFace');
      if (!face?.isMesh) return;
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 640;
      const ctx = c.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 1024, 640);
      g.addColorStop(0, '#0f2720'); g.addColorStop(1, '#091813');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, 640);
      ctx.strokeStyle = 'rgba(229,184,109,0.45)'; ctx.lineWidth = 6; ctx.strokeRect(18, 18, 988, 604);
      ctx.fillStyle = '#e5b86d'; ctx.font = 'bold 26px "PingFang SC", sans-serif';
      ctx.fillText('● 计算机形式化验证 · 外部声明速览', 52, 76);
      ctx.strokeStyle = 'rgba(138,209,187,0.32)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(52, 102); ctx.lineTo(972, 102); ctx.stroke();

      const rows = [
        ['声明 01', '核心零点定理入口', '外部声明（未验证）'],
        ['声明 02', '临界带对称性与函数方程', '外部声明（未验证）'],
        ['声明 03', '零点计数与增长估计', '外部声明（未验证）'],
        ['声明 04', '文件导入与依赖链边界', '外部声明（未验证）'],
        ['声明 05', '结论适用范围声明', '外部声明（未验证）']
      ];
      rows.forEach(([tag, desc, status], i) => {
        const y = 148 + i * 82;
        ctx.fillStyle = 'rgba(255,255,255,0.04)';
        ctx.fillRect(52, y - 26, 920, 62);
        ctx.fillStyle = '#e5b86d';
        ctx.beginPath(); ctx.arc(82, y + 5, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9fe2c2'; ctx.font = 'bold 24px ui-monospace, "PingFang SC", monospace';
        ctx.fillText(tag, 108, y + 13);
        ctx.fillStyle = '#f5efdb'; ctx.font = '26px "PingFang SC", sans-serif';
        ctx.fillText(desc, 232, y + 13);
        ctx.fillStyle = '#dfba78'; ctx.font = '22px "PingFang SC", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(status, 948, y + 13);
        ctx.textAlign = 'left';
      });

      ctx.fillStyle = 'rgba(229,184,109,0.92)'; ctx.font = 'bold 24px "PingFang SC", sans-serif';
      ctx.fillText('提示：点击此屏幕，查看 5 条计算机证明声明的大白话解读（未重跑验证）', 52, 586);

      const tex = new THREE.CanvasTexture(c);
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      proceduralTextures.add(tex);
      terminalFaceMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: atmosphere === 'night' ? 0.62 : 0.24,
        roughness: 0.42,
        metalness: 0.05
      });
      face.material = terminalFaceMat;
    }

    function updateModernDial(zeroIndex = activeModernZeroIdx) {
      if (!modernDialCtx || !modernDialTex || !modernRun?.rows?.length) return;
      const ctx = modernDialCtx;
      const precs = (modernRun.parameters?.precisions || [30, 60]).slice().sort((a, b) => a - b);
      const lo = precs[0] ?? 30, hi = precs.at(-1) ?? 60;
      const rowLo = modernRun.rows.find(r => r.index === zeroIndex && r.rootDps === lo);
      const rowHi = modernRun.rows.find(r => r.index === zeroIndex && r.rootDps === hi);
      const fmtExp = r => {
        const v = Number(r?.evaluationResidual);
        if (!Number.isFinite(v) || v <= 0) return '—';
        const e = Math.round(Math.log10(v));
        return `10^${e}`;
      };
      ctx.fillStyle = '#122a22'; ctx.fillRect(0, 0, 384, 192);
      ctx.strokeStyle = '#d4b370'; ctx.lineWidth = 6; ctx.strokeRect(5, 5, 374, 182);
      ctx.fillStyle = '#f5efdb'; ctx.font = 'bold 30px "PingFang SC", sans-serif';
      ctx.fillText(`第 #${zeroIndex} 个零点`, 22, 46);
      ctx.fillStyle = '#d8b66f'; ctx.font = '22px "PingFang SC", sans-serif';
      ctx.fillText(`${lo} 位`, 22, 100);
      ctx.fillStyle = 'rgba(216,168,85,0.22)'; ctx.fillRect(92, 80, 178, 22);
      ctx.fillStyle = '#d8a855'; ctx.fillRect(92, 80, 82, 22);
      ctx.fillStyle = '#f3cf8e'; ctx.font = 'bold 20px ui-monospace, monospace';
      ctx.fillText(fmtExp(rowLo), 282, 99);

      ctx.fillStyle = '#9fe2c2'; ctx.font = '22px "PingFang SC", sans-serif';
      ctx.fillText(`${hi} 位`, 22, 148);
      ctx.fillStyle = 'rgba(78,163,135,0.22)'; ctx.fillRect(92, 128, 178, 22);
      ctx.fillStyle = '#4ea387'; ctx.fillRect(92, 128, 168, 22);
      ctx.fillStyle = '#a8e6d1'; ctx.font = 'bold 20px ui-monospace, monospace';
      ctx.fillText(fmtExp(rowHi), 282, 147);
      modernDialTex.needsUpdate = true;
    }

    // 旧真假翻牌展台已移除：工具台与书桌接管了这些用途。

    function buildModernInstrument(study, run) {
      if (modernRulerGroup) {
        const idx = interactiveGroups.indexOf(modernRulerGroup);
        if (idx >= 0) interactiveGroups.splice(idx, 1);
        disposeGroup(modernRulerGroup);
        modernRulerGroup = null;
        modernCursor = null;
        modernCursorTargetPos = null;
        modernJewelMat = null;
        modernDialCtx = null;
        modernDialTex = null;
        modernTicks.clear();
        modernFrontTicks.clear();
      }
      modernRun = run;
      if (!run?.rows?.length || !Number.isInteger(run.parameters?.n)) {
        diagnostics.dynamicZeroCount = 0;
        return;
      }
      const dps = run.parameters.precisions?.at(-1);
      const rows = run.rows.filter(r => dps === undefined || r.rootDps === dps).sort((a, b) => a.index - b.index);
      if (!rows.length) return;
      const first = Number(rows[0].height), last = Number(rows.at(-1).height);
      const width = 1.92, ox = -3.28, oy = 1.07, oz = 4.55;
      const itemId = mapped.modernExperiment?.id || `deliverable:experiment:${study.id}`;

      modernRulerGroup = new THREE.Group();
      modernRulerGroup.name = 'Classroom_OpenAI_PrecisionLab';

      // Procedural smoked-walnut plinth with brass trim rails (Modern Mathematical Museum palette)
      const walnutTex = makeWoodTexture('#4a3e33', '#2e251e', 11, 2, 1);
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.36, 0.085, 0.56),
        new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.62, metalness: 0.05 })
      );
      plinth.position.set(ox, 0.87, oz);
      plinth.castShadow = true; plinth.receiveShadow = true;
      plinth.userData = { itemId, category: 'ours', label: `高精度算零点实验（前 ${run.parameters.n} 个）`, hint: '点击对比 30 位与 60 位小数精度' };
      modernRulerGroup.add(plinth);

      const brass = new THREE.MeshStandardMaterial({ color: 0xcab072, metalness: 0.62, roughness: 0.34 });
      // Side & rear brushed-brass trim (front kept flush so slanted plaque & dial sit cleanly without overlap)
      const rearTrim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.38, 0.02, 0.016), brass);
      rearTrim.position.set(ox, 0.905, oz - 0.28);
      rearTrim.userData = plinth.userData;
      modernRulerGroup.add(rearTrim);
      for (const s of [-1, 1]) {
        const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.56), brass);
        sideTrim.position.set(ox + s * (width / 2 + 0.18), 0.905, oz);
        sideTrim.userData = plinth.userData;
        modernRulerGroup.add(sideTrim);
      }

      // Dual parallel brass rails: front gold track (30 digits) + rear emerald track (60 digits)
      const zFront = oz + 0.04, zRear = oz - 0.11;
      for (const rz of [zFront, zRear]) {
        for (const side of [-1, 1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, rz === zRear ? 0.24 : 0.17, 12), brass);
          post.position.set(ox + side * (width / 2 + 0.06), 0.91 + (rz === zRear ? 0.12 : 0.085), rz);
          post.userData = plinth.userData;
          modernRulerGroup.add(post);
        }
        const rail = new THREE.Mesh(new THREE.BoxGeometry(width + 0.12, 0.022, 0.022), brass);
        rail.position.set(ox, rz === zRear ? 1.11 : 1.03, rz);
        rail.userData = plinth.userData;
        modernRulerGroup.add(rail);
      }

      const rearMat = new THREE.MeshStandardMaterial({ color: 0x4ea387, roughness: 0.34, metalness: 0.22 });
      const frontMat = new THREE.MeshStandardMaterial({ color: 0xd8a855, roughness: 0.36, metalness: 0.38 });
      for (const row of rows) {
        const tx = ox - width / 2 + width * (Number(row.height) - first) / (last - first || 1);
        const meta = {
          itemId,
          studyId: study.id,
          zeroIndex: row.index,
          category: 'ours',
          label: `高精度实验 · 第 ${row.index} 个零点`,
          hint: '点击看小数精度对比'
        };
        const rTick = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.19, 0.028), rearMat);
        rTick.name = `Unified_Zero_${row.index}`;
        rTick.position.set(tx, 1.01, zRear);
        rTick.userData = meta;
        rTick.userData.baseY = 1.01;
        modernRulerGroup.add(rTick);
        modernTicks.set(row.index, rTick);

        const fTick = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.12, 0.028), frontMat);
        fTick.position.set(tx, 0.975, zFront);
        fTick.userData = { ...meta, baseY: 0.975 };
        modernRulerGroup.add(fTick);
        modernFrontTicks.set(row.index, fTick);
      }

      // Precision bridging caliper yoke + glowing ruby jewel cursor
      modernCursor = new THREE.Group();
      modernCursor.name = 'Unified_ZeroCursor';
      const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.22), brass);
      yoke.position.set(0, 0.14, (zFront + zRear) * 0.5 - zRear);
      yoke.userData = plinth.userData;
      modernJewelMat = new THREE.MeshStandardMaterial({ color: 0xd94b34, emissive: 0x992616, emissiveIntensity: atmosphere === 'night' ? 1.5 : 0.45, roughness: 0.22 });
      const jewel = new THREE.Mesh(new THREE.SphereGeometry(0.044, 18, 12), modernJewelMat);
      jewel.position.set(0, 0.19, (zFront + zRear) * 0.5 - zRear);
      jewel.userData = plinth.userData;
      modernCursor.add(yoke, jewel);
      modernCursor.userData = plinth.userData;
      modernRulerGroup.add(modernCursor);

      // Slanted dark-slate brass nameplate on left-front edge
      const plaque = createDeskPlaque({
        title: '高精度算零点实验',
        subtitle: `前 ${run.parameters.n} 个零点 · 30 位 vs 60 位小数`,
        width: 0.92,
        height: 0.2,
        userData: plinth.userData
      });
      plaque.position.set(ox - 0.36, 0.97, oz + 0.24);
      plaque.rotation.x = -0.52;
      modernRulerGroup.add(plaque);

      // Live 3D Readout Dial sitting on right-front edge of the walnut plinth
      const dc = document.createElement('canvas');
      dc.width = 384; dc.height = 192;
      modernDialCtx = dc.getContext('2d');
      modernDialTex = new THREE.CanvasTexture(dc);
      modernDialTex.colorSpace = THREE.SRGBColorSpace;
      const dialBack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.28, 0.022), brass);
      dialBack.position.set(ox + 0.62, 1.00, oz + 0.22);
      dialBack.rotation.x = -0.48;
      dialBack.userData = plinth.userData;
      const dialFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.53, 0.26),
        new THREE.MeshStandardMaterial({ map: modernDialTex, emissiveMap: modernDialTex, emissive: 0xffffff, emissiveIntensity: 0.18, roughness: 0.35 })
      );
      dialFace.position.set(ox + 0.62, 1.004, oz + 0.233);
      dialFace.rotation.x = -0.48;
      dialFace.userData = plinth.userData;
      modernRulerGroup.add(dialBack, dialFace);

      world.add(modernRulerGroup);
      interactiveGroups.push(modernRulerGroup);
      diagnostics.dynamicZeroCount = modernTicks.size;
      selectZero(study.id, activeModernZeroIdx || 1, false);
      updateModernDial(activeModernZeroIdx || 1);
      if (stageFx?.state?.active) {
        stageFx.syncMaterials(modernRulerGroup);
        stageFx.bakeShadow();
        syncFxDiagnostics();
      }
    }

    // Rear-Wall Walnut-Framed Cinema Screen (centered on blank white rear wall z=12.37, facing -Z).
    // Uses exhibitAction: { kind: 'room-cinema' } so clicking plays directly in 3D without opening the iPad.
    function drawMediaScreenPoster() {
      if (!mediaScreenCtx || !mediaScreenCanvas) return;
      const ctx = mediaScreenCtx, W = 1280, H = 720;
      ctx.save();
      ctx.scale(mediaScreenCanvas.width / W, mediaScreenCanvas.height / H);
      const g = ctx.createRadialGradient(900, 320, 60, 640, 360, 820);
      g.addColorStop(0, '#215444'); g.addColorStop(0.55, '#15372d'); g.addColorStop(1, '#0b1e18');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(229,184,109,0.34)'; ctx.lineWidth = 4; ctx.strokeRect(28, 28, W - 56, H - 56);

      ctx.strokeStyle = 'rgba(138,209,187,0.18)'; ctx.lineWidth = 3;
      const pts = [2, 3, 5, 7, 11, 13, 17, 19];
      ctx.beginPath();
      let px0 = 60, py0 = 540;
      ctx.moveTo(px0, py0);
      pts.forEach((p, idx) => {
        const nx = 60 + (p / 21) * 520;
        const ny = 540 - (idx + 1) * 34;
        ctx.lineTo(nx, py0); ctx.lineTo(nx, ny); px0 = nx; py0 = ny;
      });
      ctx.stroke();

      ctx.strokeStyle = 'rgba(229,184,109,0.22)'; ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        const wx = 60 + u * 1160;
        const wy = 510 + Math.sin(u * 18) * 26 * Math.cos(u * 3.5);
        if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();

      ctx.fillStyle = '#e5b86d'; ctx.font = 'bold 26px "PingFang SC", sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('● 教室后墙放映厅 · 离线数学短片', 74, 98);

      ctx.strokeStyle = '#e5b86d'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(1035, 345, 76, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(229,184,109,0.18)'; ctx.fill();
      ctx.fillStyle = '#f8f3df';
      ctx.beginPath(); ctx.moveTo(1014, 308); ctx.lineTo(1014, 382); ctx.lineTo(1078, 345); ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#f8f3df'; ctx.font = 'bold 62px Georgia, "Songti SC", "PingFang SC", serif';
      ctx.fillText('从 7/8 到完整黎曼猜想', 74, 248);
      ctx.fillStyle = '#d3dfd0'; ctx.font = '30px "PingFang SC", sans-serif';
      wrap(ctx, '3 段可视化数学短片 · 直接在后墙大幕放映，对照讲解理解 2026 核心进展与边界。', 74, 330, 810, 48, 2);

      ctx.fillStyle = '#e5b86d'; ctx.font = 'bold 26px "PingFang SC", sans-serif';
      ctx.fillText('▶ 点击幕布开始放映 · 无需打开 iPad', 74, 622);
      ctx.restore();
    }

    function buildMediaScreen() {
      mediaScreenGroup = new THREE.Group();
      mediaScreenGroup.name = 'Classroom_RearWall_MediaScreen';
      mediaScreenGroup.position.set(0, 3.22, 12.30);
      mediaScreenGroup.rotation.y = Math.PI;

      const meta = {
        exhibitAction: { kind: 'room-cinema' },
        groupKind: 'media',
        category: 'ours',
        label: '教室后墙放映厅',
        hint: '点击拉近后墙大幕直接放映'
      };

      const walnutTex = makeWoodTexture('#463a30', '#2b231c', 22, 2, 1);
      const frameMat = new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.68 });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(5.56, 3.24, 0.09), frameMat);
      frame.castShadow = true; frame.receiveShadow = true;
      frame.userData = meta;
      mediaScreenGroup.add(frame);

      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb79658, metalness: 0.62, roughness: 0.34 });
      const rollBox = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 5.64, 18), bronzeMat);
      rollBox.rotation.z = Math.PI / 2;
      rollBox.position.set(0, 1.67, 0.045);
      rollBox.userData = meta;
      mediaScreenGroup.add(rollBox);

      // Three miniature brass gallery picture-light sconces across the rear cinema screen
      for (const sx of [-1.85, 0, 1.85]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.18), bronzeMat);
        arm.position.set(sx, 1.76, 0.09);
        const shade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.09), bronzeMat);
        shade.position.set(sx, 1.75, 0.18);
        const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffcf7d, emissiveIntensity: 0.65, roughness: 0.3 });
        sconceMats.push(bulbMat);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.022, 0.055), bulbMat);
        bulb.position.set(sx, 1.72, 0.18);
        mediaScreenGroup.add(arm, shade, bulb);
      }

      mediaScreenCanvas = document.createElement('canvas');
      mediaScreenCanvas.width = 1920; mediaScreenCanvas.height = 1080;
      mediaScreenCtx = mediaScreenCanvas.getContext('2d');
      drawMediaScreenPoster();

      mediaScreenTex = new THREE.CanvasTexture(mediaScreenCanvas);
      mediaScreenTex.colorSpace = THREE.SRGBColorSpace;
      mediaScreenTex.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      proceduralTextures.add(mediaScreenTex);
      mediaScreenMat = new THREE.MeshStandardMaterial({ map: mediaScreenTex, emissiveMap: mediaScreenTex, emissive: 0xffffff, emissiveIntensity: 0.18, roughness: 0.72, metalness: 0.02 });
      const screenFace = new THREE.Mesh(new THREE.PlaneGeometry(5.28, 2.97), mediaScreenMat);
      screenFace.position.set(0, 0, 0.052);
      screenFace.userData = meta;
      mediaScreenGroup.add(screenFace);

      world.add(mediaScreenGroup);
      interactiveGroups.push(mediaScreenGroup);
    }

    function drawMediaScreenFrame(drawFn) {
      if (!mediaScreenCtx || !mediaScreenTex || !mediaScreenMat) return;
      mediaScreenCtx.save();
      drawFn(mediaScreenCtx, mediaScreenCanvas.width, mediaScreenCanvas.height);
      mediaScreenCtx.restore();
      mediaScreenTex.needsUpdate = true;
      mediaScreenMat.color.setHex(0x282828);
      mediaScreenMat.emissiveIntensity = 0.96;
      forceIdleFrame = true;
    }

    function resetMediaScreen() {
      if (!mediaScreenCtx || !mediaScreenTex || !mediaScreenMat) return;
      drawMediaScreenPoster();
      mediaScreenTex.needsUpdate = true;
      mediaScreenMat.color.setHex(0xffffff);
      mediaScreenMat.emissiveIntensity = 0.18;
      forceIdleFrame = true;
    }

    function getMediaScreenInfo() {
      return {
        wall: 'rear',
        name: mediaScreenGroup?.name || '',
        position: [0, 3.22, 12.30]
      };
    }

    // East-Wall Walnut/Oak Library Bookshelf framed squarely in Bay 2 (z=4.90, between pilasters at z=3.0 and z=6.8).
    // Every book carries a high-contrast printed cover or wide vertical Chinese spine title readable without hovering.
    function makeBookCoverTexture(entry) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 640;
      const g = c.getContext('2d');
      const base = entry.color || '#1d4e3f';
      const acc = entry.accent || '#f0ca82';
      g.fillStyle = base; g.fillRect(0, 0, 512, 640);
      // Subtle woven linen grain
      const grad = g.createLinearGradient(0, 0, 512, 640);
      grad.addColorStop(0, 'rgba(255,255,255,0.12)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.03)');
      grad.addColorStop(1, 'rgba(0,0,0,0.22)');
      g.fillStyle = grad; g.fillRect(0, 0, 512, 640);
      // Left binding groove
      g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, 0, 26, 640);
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(26, 0, 4, 640);
      // Double gold frame
      g.strokeStyle = acc; g.lineWidth = 4; g.strokeRect(46, 36, 434, 568);
      g.globalAlpha = 0.45; g.lineWidth = 1.5; g.strokeRect(58, 48, 410, 544); g.globalAlpha = 1;
      // Top label
      g.fillStyle = acc; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '600 22px -apple-system, "PingFang SC", sans-serif';
      g.fillText(entry.tier === 0 ? '2026 研究档案' : entry.tier === 1 ? '导读与藏书' : '复现代码手册', 263, 98);
      // Title
      g.fillStyle = '#fbf6e8';
      const title = entry.coverTitle || entry.shortTitle || '';
      g.font = title.length > 8 ? 'bold 54px Georgia, "Songti SC", "PingFang SC", serif' : 'bold 64px Georgia, "Songti SC", "PingFang SC", serif';
      g.fillText(title, 263, 198, 390);
      // Subtitle
      if (entry.coverSub) {
        g.fillStyle = acc;
        g.font = '600 32px -apple-system, "PingFang SC", sans-serif';
        g.fillText(entry.coverSub, 263, 276, 380);
      }
      // Minimalist geometric motif
      g.save();
      g.strokeStyle = acc; g.fillStyle = acc; g.globalAlpha = 0.78;
      if (entry.motif === 'half-plane') {
        g.strokeRect(138, 344, 250, 130);
        g.globalAlpha = 0.24; g.fillRect(326, 344, 62, 130); g.globalAlpha = 0.9;
        g.lineWidth = 4; g.beginPath(); g.moveTo(263, 336); g.lineTo(263, 482); g.stroke();
        g.setLineDash([7, 6]); g.beginPath(); g.moveTo(326, 336); g.lineTo(326, 482); g.stroke(); g.setLineDash([]);
      } else if (entry.motif === 'critical-line') {
        g.lineWidth = 4; g.beginPath(); g.moveTo(263, 336); g.lineTo(263, 486); g.stroke();
        [356, 388, 420, 452].forEach(y => { g.beginPath(); g.arc(263, y, 8, 0, Math.PI * 2); g.fill(); });
      } else if (entry.motif === 'staircase') {
        g.lineWidth = 5; g.beginPath();
        [[148, 470], [202, 470], [202, 434], [258, 434], [258, 398], [322, 398], [322, 360], [378, 360]].forEach(([px, py], i) => i ? g.lineTo(px, py) : g.moveTo(px, py));
        g.stroke();
      } else if (entry.motif === 'code') {
        g.font = 'bold 62px ui-monospace, Menlo, monospace';
        g.fillText('ζ(s) · py', 263, 412);
      } else {
        g.lineWidth = 3;
        g.strokeRect(156, 356, 90, 96); g.strokeRect(278, 356, 90, 96);
        g.beginPath(); g.moveTo(246, 404); g.lineTo(278, 404); g.stroke();
        g.font = 'bold 34px Georgia, serif'; g.fillText('ℚ', 201, 404); g.fillText('K', 323, 404);
      }
      g.restore();
      // Footer author/year
      g.fillStyle = '#efe6d0'; g.font = '500 24px -apple-system, "PingFang SC", sans-serif';
      g.fillText(entry.authorHint || '点击翻开阅读', 263, 548, 380);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      proceduralTextures.add(tex);
      return tex;
    }

    function tokenizeSpineLabel(text) {
      const s = String(text || '').trim();
      const tokens = [];
      let i = 0;
      while (i < s.length) {
        const ch = s[i];
        if (ch === ' ' || ch === '·') { i++; continue; }
        if (/[A-Za-z0-9/ζℚ-]/.test(ch)) {
          let word = ch;
          i++;
          while (i < s.length && /[A-Za-z0-9/ζℚ.-]/.test(s[i])) { word += s[i]; i++; }
          tokens.push({ text: word, latin: true });
        } else {
          tokens.push({ text: ch, latin: false });
          i++;
        }
      }
      return tokens;
    }

    function makeBookSpineTexture(entry) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 720;
      const g = c.getContext('2d');
      const base = entry.color || '#2c4969';
      const acc = entry.accent || '#f0ca82';
      g.fillStyle = base; g.fillRect(0, 0, 256, 720);
      // Curved spine lighting gradient
      const lg = g.createLinearGradient(0, 0, 256, 0);
      lg.addColorStop(0, 'rgba(0,0,0,0.28)');
      lg.addColorStop(0.22, 'rgba(255,255,255,0.12)');
      lg.addColorStop(0.78, 'rgba(255,255,255,0.03)');
      lg.addColorStop(1, 'rgba(0,0,0,0.30)');
      g.fillStyle = lg; g.fillRect(0, 0, 256, 720);
      // Gold horizontal craft bands
      g.fillStyle = acc;
      g.fillRect(10, 44, 236, 12);
      g.fillRect(10, 68, 236, 4);
      g.fillRect(10, 646, 236, 4);
      g.fillRect(10, 662, 236, 12);

      // Vertical Chinese + horizontal compact Latin tokens (always razor-legible without hovering)
      const tokens = tokenizeSpineLabel(entry.shortTitle);
      const topY = 104, botY = 626, availH = botY - topY;
      const step = Math.min(82, availH / Math.max(1, tokens.length));
      const startY = topY + (availH - step * tokens.length) * 0.5 + step * 0.5;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      tokens.forEach((tk, idx) => {
        const y = startY + idx * step;
        if (tk.latin) {
          const fs = tk.text.length >= 7 ? 38 : tk.text.length >= 5 ? 44 : 50;
          g.font = `bold ${fs}px ui-monospace, -apple-system, "PingFang SC", sans-serif`;
          g.fillStyle = acc;
          g.fillText(tk.text, 128, y, 224);
        } else {
          const fs = Math.min(68, Math.max(46, Math.round(step * 0.84)));
          g.font = `bold ${fs}px "PingFang SC", "Songti SC", Georgia, serif`;
          g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,0.34)';
          g.strokeText(tk.text, 128, y);
          g.fillStyle = '#fbf6e8';
          g.fillText(tk.text, 128, y);
        }
      });

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      proceduralTextures.add(tex);
      return tex;
    }

    function makeTierPlaqueTexture(text) {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 68;
      const g = c.getContext('2d');
      g.fillStyle = '#14332a'; g.fillRect(0, 0, 1024, 68);
      g.strokeStyle = '#d4b370'; g.lineWidth = 3; g.strokeRect(4, 4, 1016, 60);
      g.fillStyle = '#f7e7bf';
      g.font = 'bold 31px "PingFang SC", "Songti SC", Georgia, serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text, 512, 35);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      proceduralTextures.add(tex);
      return tex;
    }

    function setOpenBookId(bookId) {
      openShelfBookId = bookId || null;
      forceIdleFrame = true;
    }

    function buildReferenceShelf() {
      shelfGroup = new THREE.Group();
      shelfGroup.name = 'Classroom_EastWall_ReferenceShelf';
      const x = 7.36, z = 4.90;
      shelfGroup.position.set(x, 0, z);
      shelfGroup.rotation.y = -Math.PI / 2;

      const catalog = (window.BookReader && window.BookReader.SHELF_CATALOG) || [];
      const tierLabels = (window.BookReader && window.BookReader.TIER_LABELS) || [
        '一 · 核心档案与 2026 进展',
        '二 · 入门导读与经典书目',
        '三 · 综述论文与复现代码'
      ];
      const shelfMeta = {
        exhibitAction: { kind: 'room-shelf' },
        groupKind: 'shelf',
        isShelfFrame: true,
        category: 'ours',
        label: `东墙书架（${catalog.length} 册藏书）`,
        hint: '点击拉近看书架，点任意书本直接翻开阅读'
      };

      const oakTex = makeWoodTexture('#7c6e5c', '#574b3d', 33, 2, 1);
      const walnutTex = makeWoodTexture('#4a3e33', '#2e251e', 44, 2, 2);
      const oakMat = new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.72 });
      const oakDark = new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.78 });
      const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb79658, metalness: 0.62, roughness: 0.34 });
      const W = 3.44, H = 3.38, D = 0.40;

      // Solid lower cabinet credenza (y=0..1.02)
      const credenza = new THREE.Mesh(new THREE.BoxGeometry(W, 1.02, D), oakDark);
      credenza.position.set(0, 0.51, 0); credenza.receiveShadow = true; credenza.userData = shelfMeta;
      shelfGroup.add(credenza);

      const back = new THREE.Mesh(new THREE.BoxGeometry(W - 0.08, H - 1.04, 0.04), oakDark);
      back.position.set(0, 1.02 + (H - 1.04) / 2, -D / 2 + 0.03); back.userData = shelfMeta; shelfGroup.add(back);
      for (const s of [-1, 1]) {
        const side = new THREE.Mesh(new THREE.BoxGeometry(0.08, H - 1.02, D), oakMat);
        side.position.set(s * (W / 2 - 0.04), 1.02 + (H - 1.02) / 2, 0);
        side.castShadow = true; side.receiveShadow = true; side.userData = shelfMeta;
        shelfGroup.add(side);
      }
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(W + 0.12, 0.09, D + 0.06), oakDark);
      cornice.position.set(0, H + 0.03, 0.02); cornice.userData = shelfMeta; shelfGroup.add(cornice);

      // Two miniature brass gallery sconces flanking the top emerald library plaque cleanly
      for (const sx of [-1.28, 1.28]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.18), bronzeMat);
        arm.position.set(sx, H + 0.15, 0.10);
        const shade = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.048, 0.08), bronzeMat);
        shade.position.set(sx, H + 0.14, 0.19);
        const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff0cc, emissive: 0xffcf7d, emissiveIntensity: 0.65, roughness: 0.3 });
        sconceMats.push(bulbMat);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.018, 0.045), bulbMat);
        bulb.position.set(sx, H + 0.118, 0.19);
        shelfGroup.add(arm, shade, bulb);
      }

      // Top dark-emerald brass header plaque
      const hCanvas = document.createElement('canvas');
      hCanvas.width = 960; hCanvas.height = 104;
      const hctx = hCanvas.getContext('2d');
      hctx.fillStyle = '#14332a'; hctx.fillRect(0, 0, 960, 104);
      hctx.strokeStyle = '#d4b370'; hctx.lineWidth = 4; hctx.strokeRect(5, 5, 950, 94);
      hctx.fillStyle = '#f8f0d8'; hctx.font = 'bold 38px Georgia, "Songti SC", "PingFang SC", serif';
      hctx.textAlign = 'center'; hctx.textBaseline = 'middle';
      hctx.fillText(`黎曼猜想图书馆 · ${catalog.length} 册藏书`, 480, 54);
      const hTex = new THREE.CanvasTexture(hCanvas); hTex.colorSpace = THREE.SRGBColorSpace;
      proceduralTextures.add(hTex);
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 0.25), new THREE.MeshStandardMaterial({ map: hTex, emissiveMap: hTex, emissive: 0xffffff, emissiveIntensity: 0.24, roughness: 0.55 }));
      plaque.position.set(0, H + 0.24, 0.08);
      plaque.userData = shelfMeta;
      shelfGroup.add(plaque);

      // 3 spacious open display tiers (top→bottom: tier 0 y=2.52, tier 1 y=1.78, tier 2 y=1.04)
      const tierYs = [2.52, 1.78, 1.04];
      const plankAllYs = [1.04, 1.78, 2.52, 3.30];
      for (const sy of plankAllYs) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, 0.075, D - 0.02), oakMat);
        plank.position.set(0, sy, 0); plank.receiveShadow = true; plank.userData = shelfMeta;
        shelfGroup.add(plank);
      }
      tierYs.forEach((sy, tIdx) => {
        const lblTex = makeTierPlaqueTexture(tierLabels[tIdx] || '');
        const strip = new THREE.Mesh(
          new THREE.PlaneGeometry(1.78, 0.068),
          new THREE.MeshStandardMaterial({ map: lblTex, emissiveMap: lblTex, emissive: 0xffffff, emissiveIntensity: 0.22, roughness: 0.55 })
        );
        strip.position.set(0, sy, D / 2 - 0.006);
        strip.userData = shelfMeta;
        shelfGroup.add(strip);
      });

      // Populate books tier-by-tier: face-out covers + wide vertical Chinese spine titles
      shelfBookEntries.length = 0;
      const innerLeft = -(W / 2 - 0.22);
      const innerRight = W / 2 - 0.22;
      const usableW = innerRight - innerLeft;
      const coverW = 0.42, coverH = 0.56, coverD = 0.055;
      const spineW = 0.195, spineD = 0.27;
      const gap = 0.052;

      [0, 1, 2].forEach(tierIdx => {
        const rowBooks = catalog.filter(e => e.tier === tierIdx);
        if (!rowBooks.length) return;
        const widths = rowBooks.map(e => e.display === 'cover' ? coverW : spineW);
        const totalW = widths.reduce((a, b) => a + b, 0) + gap * (rowBooks.length - 1);
        const actualGap = totalW > usableW ? Math.max(0.02, (usableW - widths.reduce((a, b) => a + b, 0)) / Math.max(1, rowBooks.length - 1)) : gap;
        const usedW = widths.reduce((a, b) => a + b, 0) + actualGap * (rowBooks.length - 1);
        let cursorX = -usedW / 2;
        const floorY = tierYs[tierIdx] + 0.038;

        rowBooks.forEach((entry, i) => {
          const isCover = entry.display === 'cover';
          const bw = widths[i];
          const bh = isCover ? coverH : (0.50 + ((tierIdx * 3 + i) % 3) * 0.024);
          const bd = isCover ? coverD : spineD;
          const cx = cursorX + bw / 2;
          cursorX += bw + actualGap;

          const bookGrp = new THREE.Group();
          const baseZ = isCover ? 0.05 : 0.03;
          bookGrp.position.set(cx, floorY + bh / 2, baseZ);

          const bMeta = {
            exhibitAction: { kind: 'room-book', bookId: entry.id },
            groupKind: 'shelf',
            category: entry.tier === 0 ? 'ours' : 'reference',
            label: `《${entry.shortTitle}》`,
            hint: '点击抽出并翻开阅读'
          };

          const bodyMat = new THREE.MeshStandardMaterial({ color: entry.color || '#2c4969', roughness: 0.72 });
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bodyMat);
          mesh.castShadow = true;
          mesh.userData = bMeta;
          bookGrp.add(mesh);

          if (isCover) {
            const covTex = makeBookCoverTexture(entry);
            const face = new THREE.Mesh(
              new THREE.PlaneGeometry(bw - 0.008, bh - 0.008),
              new THREE.MeshStandardMaterial({ map: covTex, emissiveMap: covTex, emissive: 0xffffff, emissiveIntensity: 0.24, roughness: 0.58 })
            );
            face.position.set(0, 0, bd / 2 + 0.003);
            face.userData = bMeta;
            bookGrp.add(face);
            bookGrp.rotation.x = -0.14;
            // Subtle brass display cradle lip
            const lip = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.62, 0.022, 0.08), bronzeMat);
            lip.position.set(cx, floorY + 0.011, baseZ + 0.02);
            shelfGroup.add(lip);
          } else {
            const spTex = makeBookSpineTexture(entry);
            const spFace = new THREE.Mesh(
              new THREE.PlaneGeometry(bw - 0.006, bh - 0.008),
              new THREE.MeshStandardMaterial({ map: spTex, emissiveMap: spTex, emissive: 0xffffff, emissiveIntensity: 0.26, roughness: 0.62 })
            );
            spFace.position.set(0, 0, bd / 2 + 0.003);
            spFace.userData = bMeta;
            bookGrp.add(spFace);
          }

          shelfGroup.add(bookGrp);
          shelfBookEntries.push({ itemId: entry.id, group: bookGrp, baseZ });
        });
      });

      world.add(shelfGroup);
      interactiveGroups.push(shelfGroup);
    }

    function selectZero(studyId, index, focus = false) {
      index = Number(index);
      const isLegacy = data.studies.find(s => s.id === studyId)?.kind === 'legacy';
      const tick = (isLegacy ? legacyTicks : modernTicks).get(index);
      if (!tick) return;
      if (isLegacy && legacyCursor) {
        legacyCursorTargetX = tick.position.x;
        if (isReducedMotion()) legacyCursor.position.x = tick.position.x;
      } else if (modernCursor) {
        activeModernZeroIdx = index;
        const targetPos = tick.position.clone();
        modernCursorTargetPos = targetPos;
        if (isReducedMotion()) modernCursor.position.copy(targetPos);
        updateModernDial(index);
      }
      diagnostics.selectedZero = index;
      if (focus) {
        const ticks = [...(isLegacy ? legacyTicks : modernTicks).values()];
        if (ticks.length) {
          const first = ticks[0].getWorldPosition(vec(0, 0, 0));
          const last = ticks.at(-1).getWorldPosition(vec(0, 0, 0));
          const target = tick.getWorldPosition(vec(0, 0, 0));
          target.x = (first.x + last.x) / 2;
          overviewActive = false;
          const dist = isLegacy ? 2.3 : 2.1;
          const pos = [target.x, target.y + 0.65, target.z + dist];
          const tgt = [target.x, target.y, target.z];
          fly(pos, tgt, 50);
          orbit.pending = { target: tgt, pos, minR: 1.5, maxR: 4.8 };
          setFocusSpot(tgt, true);
        }
      }
    }

    function focusBoard(chapterId) {
      const idx = boardChapters.findIndex(c => c.id === chapterId);
      if (idx < 0 || !boards[idx]) return;
      clearBoardPulse();
      diagnostics.chapterId = chapterId;
      overviewActive = false;
      orbit.active = false; orbit.pending = null; diagnostics.orbitActive = false;
      const p = boards[idx].getWorldPosition(vec(0, 0, 0));
      fly([p.x, p.y, 4.45], [p.x, p.y, p.z], 50);
      setFocusSpot([p.x, p.y, p.z], true);
    }

    function focusBoardSlot(slotIdx) {
      const board = boards[slotIdx];
      if (!board) return false;
      clearBoardPulse();
      overviewActive = false;
      orbit.active = false; orbit.pending = null; diagnostics.orbitActive = false;
      const b = new THREE.Box3().setFromObject(board);
      const sz = b.getSize(vec(0, 0, 0)), ctr = b.getCenter(vec(0, 0, 0));
      const narrow = (camera.aspect || 1.4) < 0.75;
      const fov = narrow ? 66 : 46;
      const tanV = Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
      const tanH = tanV * Math.max(0.42, camera.aspect || 1.4);
      const dist = Math.max(2.6, Math.min(8.6, Math.max((sz.y * 0.72) / tanV, (sz.x * 0.56) / tanH)));
      fly([ctr.x, ctr.y, ctr.z + dist], [ctr.x, ctr.y, ctr.z], fov);
      setFocusSpot([ctr.x, ctr.y, ctr.z], true);
      diagnostics.focusedBoardSlot = slotIdx;
      return true;
    }

    function getResearchBoards() {
      return RESEARCH_WALL_BOARDS.map((b, i) => ({ slot: i, no: b.no, title: b.title, target: b.target }));
    }

    function focusItem(item) {
      if (!item) return;
      if (item.kind === 'study-narrative') {
        overviewActive = false;
        orbit.active = false; orbit.pending = null; diagnostics.orbitActive = false;
        fly([0, 3.05, 7.6], [0, 3.05, -0.13], 52);
        setFocusSpot(null, false);
        onVistaChange('');
      } else if ((item.kind === 'experiment' && (item.meta?.studyKind === 'legacy' || item.meta?.studyKind === 'zero-precision')) || item.kind === 'gallery') {
        // Old classroom exhibits were removed; keep a neutral bench view for legacy links.
        overviewActive = false;
        const f = { pos: [-1.0, 2.2, 4.6], tgt: [-2.5, 1.58, 1.45], spot: [-2.5, 1.58, 1.45] };
        if (f) {
          fly(f.pos, f.tgt, 50);
          orbit.pending = { target: f.tgt, pos: f.pos, minR: 1.6, maxR: 4.8 };
          setFocusSpot(f.spot, true);
        }
        onVistaChange('labs');
      } else if (item.kind === 'proof-reader' || item.kind === 'document') {
        overviewActive = false;
        const pos = [3.75, 2.02, 3.65], tgt = [3.65, 1.46, 1.47];
        fly(pos, tgt, 50);
        orbit.pending = { target: tgt, pos, minR: 1.6, maxR: 4.6 };
        setFocusSpot(tgt, true);
        onVistaChange('');
      } else if (['native-film', 'html-video', 'course-video'].includes(item.kind)) {
        focusVista('media');
      } else if (['guide', 'book', 'literature', 'knowledge', 'source-snapshot'].includes(item.kind)) {
        focusVista('shelf');
      }
    }

    function buildSurfaceOverlays() {
      if (!surface?.geometry) return;
      if (surfaceOverlayGroup) { surface.remove(surfaceOverlayGroup); surfaceOverlayGroup = null; }
      surfaceZeroBeacons.clear();
      surface.geometry.computeBoundingBox();
      const bb = surface.geometry.boundingBox;
      if (!bb) return;

      const xMin = bb.min.x, xMax = bb.max.x, xSpan = xMax - xMin || 1.79;
      const yMin = bb.min.y, yMax = bb.max.y, ySpan = Math.max(0.28, yMax - yMin);
      const zMin = bb.min.z, zMax = bb.max.z, zSpan = zMax - zMin || 0.67;
      const zHalf = (zMin + zMax) * 0.5;
      const z78 = zMin + 0.875 * zSpan;
      surfaceBounds = { xMin, xMax, xSpan, yMin, yMax, ySpan, zMin, zMax, zSpan, zHalf, z78 };

      surfaceOverlayGroup = new THREE.Group();
      surfaceOverlayGroup.name = 'Surface_TeachingOverlays';

      // Red Re(s) = 1/2 critical line meridian running right through the zero valleys
      surfaceHalfMat = new THREE.MeshStandardMaterial({ color: 0xc2452d, emissive: 0x7a2112, emissiveIntensity: 0.75, roughness: 0.35 });
      const halfLine = new THREE.Mesh(
        new THREE.BoxGeometry(xSpan + 0.04, 0.018, 0.022),
        surfaceHalfMat
      );
      halfLine.position.set((xMin + xMax) * 0.5, yMin + 0.016, zHalf);
      halfLine.userData = { itemId: mapped.galleryDeliverable?.id, category: 'ext', label: '临界中轴线 Re(s) = 1/2', hint: '黎曼猜想断言所有深谷都在这条线上' };
      surfaceOverlayGroup.add(halfLine);

      // Toggleable golden translucent glass slab for Re(s) > 7/8 OpenAI claim zone
      surfaceZone78Mesh = new THREE.Group();
      const zoneW = Math.max(0.05, zMax - z78);
      const glassH = ySpan * 0.62;
      surfaceZoneGlassMat = new THREE.MeshStandardMaterial({ color: 0xd49b35, emissive: 0x6b4a0d, emissiveIntensity: 0.35, transparent: true, opacity: 0.28, depthWrite: false, roughness: 0.25 });
      const glass = new THREE.Mesh(
        new THREE.BoxGeometry(xSpan, glassH, zoneW),
        surfaceZoneGlassMat
      );
      glass.position.set((xMin + xMax) * 0.5, yMin + glassH * 0.5, z78 + zoneW * 0.5);
      glass.userData = { itemId: mapped.galleryDeliverable?.id, category: 'ext', label: 'Re(s) > 7/8 声明无零区', hint: 'OpenAI 稿件声称这 1/8 区域无零（外部声明）' };
      surfaceZone78Mesh.add(glass);

      surface78LineMat = new THREE.MeshStandardMaterial({ color: 0xe5b86d, emissive: 0x8b6216, emissiveIntensity: 0.65, roughness: 0.3 });
      const line78 = new THREE.Mesh(
        new THREE.BoxGeometry(xSpan + 0.04, 0.018, 0.016),
        surface78LineMat
      );
      line78.position.set((xMin + xMax) * 0.5, yMin + 0.016, z78);
      line78.userData = glass.userData;
      surfaceZone78Mesh.add(line78);
      surfaceZone78Mesh.visible = surface78Visible;
      surfaceOverlayGroup.add(surfaceZone78Mesh);

      // Historical 1896 wall (line σ = 1) & 1958 narrowing blue wedge
      surfaceWall1896Mesh = new THREE.Mesh(
        new THREE.BoxGeometry(xSpan + 0.03, glassH * 1.05, 0.018),
        new THREE.MeshStandardMaterial({ color: 0x162a23, emissive: 0x2e4a3d, emissiveIntensity: 0.5, transparent: true, opacity: 0.72, roughness: 0.35 })
      );
      surfaceWall1896Mesh.position.set((xMin + xMax) * 0.5, yMin + glassH * 0.525, zMax);
      surfaceWall1896Mesh.visible = false;
      surfaceOverlayGroup.add(surfaceWall1896Mesh);

      {
        const wGeo = new THREE.BufferGeometry();
        const segs = 12, verts = [], idxs = [];
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const x = xMin + u * xSpan;
          const wFrac = 0.095 * (1 - 0.72 * Math.pow(u, 0.8));
          const zInner = zMax - wFrac * zSpan;
          verts.push(x, yMin + 0.015, zInner, x, yMin + glassH * 0.88, zInner, x, yMin + glassH * 0.88, zMax, x, yMin + 0.015, zMax);
        }
        for (let i = 0; i < segs; i++) {
          const a = i * 4, b = (i + 1) * 4;
          idxs.push(a, a + 1, b, a + 1, b + 1, b);
          idxs.push(a + 1, a + 2, b + 1, a + 2, b + 2, b + 1);
        }
        wGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
        wGeo.setIndex(idxs);
        wGeo.computeVertexNormals();
        surfaceWall1958Mesh = new THREE.Mesh(
          wGeo,
          new THREE.MeshStandardMaterial({ color: 0x3b86b0, emissive: 0x1e6c96, emissiveIntensity: 0.72, transparent: true, opacity: 0.48, side: THREE.DoubleSide, depthWrite: false, roughness: 0.25 })
        );
        surfaceWall1958Mesh.visible = false;
        surfaceOverlayGroup.add(surfaceWall1958Mesh);
      }

      // Movable 3D Zero-Hunter Probe (bounces off the 7/8 golden energy shield!)
      surfaceProbeGroup = new THREE.Group();
      surfaceProbeOrbMat = new THREE.MeshStandardMaterial({ color: 0xfff4d0, emissive: 0x2aa87c, emissiveIntensity: 1.45, roughness: 0.16 });
      const pOrb = new THREE.Mesh(new THREE.SphereGeometry(0.056, 18, 14), surfaceProbeOrbMat);
      pOrb.position.set(0, 0.22, 0);
      surfaceProbeBeamMat = new THREE.MeshBasicMaterial({ color: 0x5be8b5, transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false });
      const pBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.026, 0.54, 12), surfaceProbeBeamMat);
      pBeam.position.set(0, 0.27, 0);
      surfaceProbeRingMat = new THREE.MeshBasicMaterial({ color: 0xe85a3c, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
      surfaceProbeRingMesh = new THREE.Mesh(new THREE.RingGeometry(0.055, 0.098, 24), surfaceProbeRingMat);
      surfaceProbeRingMesh.rotation.x = -Math.PI / 2;
      surfaceProbeRingMesh.position.set(0, 0.028, 0);
      surfaceProbeGroup.add(pBeam, pOrb, surfaceProbeRingMesh);
      const getMathZeros = () => data.mathData?.zeros || data.studies.find(s => s.kind === 'legacy')?.legacyData?.zeros || [];
      const firstZ = getMathZeros()[0];
      const probeX = firstZ ? (xMin + ((Number(firstZ[1]) - 10) / 26) * xSpan) : (xMin + xSpan * 0.16);
      surfaceProbeGroup.position.set(probeX, yMin, zHalf);
      surfaceProbeGroup.visible = false;
      surfaceOverlayGroup.add(surfaceProbeGroup);

      // 3 concentric expanding resonance ripple rings around the central 1/2 meridian
      surfaceRippleRings.length = 0;
      for (let r = 0; r < 3; r++) {
        const rMat = new THREE.MeshBasicMaterial({ color: 0x4be3ad, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
        const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.215, 48), rMat);
        rMesh.rotation.x = -Math.PI / 2;
        rMesh.position.set((xMin + xMax) * 0.5, yMin + 0.032 + r * 0.004, zHalf);
        rMesh.visible = false;
        surfaceOverlayGroup.add(rMesh);
        surfaceRippleRings.push({ mesh: rMesh, mat: rMat, phase: r / 3 });
      }

      // Engraved brass/slate coordinate strip along the right side edge showing 0 / 1/2 / 7/8 / 1
      const coordC = document.createElement('canvas');
      coordC.width = 512; coordC.height = 96;
      const cctx = coordC.getContext('2d');
      cctx.fillStyle = '#142f26'; cctx.fillRect(0, 0, 512, 96);
      cctx.strokeStyle = '#d4b370'; cctx.lineWidth = 4; cctx.strokeRect(2, 2, 508, 92);
      const ticks = [[0, '0', '#d3dfd0'], [0.5, '1/2', '#e88a76'], [0.875, '7/8', '#f0c472'], [1, '1', '#d3dfd0']];
      cctx.font = 'bold 30px ui-monospace, monospace';
      ticks.forEach(([u, lbl, col]) => {
        const tx = 28 + u * 456;
        cctx.fillStyle = col; cctx.fillRect(tx - 2, 6, 4, 24);
        cctx.textAlign = u === 0 ? 'left' : u === 1 ? 'right' : 'center';
        cctx.fillText(lbl, u === 0 ? tx - 6 : u === 1 ? tx + 6 : tx, 72);
      });
      const coordTex = new THREE.CanvasTexture(coordC);
      coordTex.colorSpace = THREE.SRGBColorSpace;
      proceduralTextures.add(coordTex);
      const coordStrip = new THREE.Mesh(
        new THREE.PlaneGeometry(zSpan, 0.19),
        new THREE.MeshStandardMaterial({ map: coordTex, roughness: 0.48, metalness: 0.15 })
      );
      coordStrip.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
      coordStrip.position.set(xMax + 0.12, yMin + 0.014, (zMin + zMax) * 0.5);
      coordStrip.userData = { exhibitAction: { kind: 'truth-hub' }, category: 'ext', label: '临界带实部坐标 0 → 1/2 → 7/8 → 1', hint: '俯视即可看清 1/2 线与 7/8 区域宽度' };
      surfaceOverlayGroup.add(coordStrip);

      // Glowing zero-valley beacons at the real stored zeros inside t ∈ [10, 36]
      const legacyZeros = (data.mathData?.zeros || data.studies.find(s => s.kind === 'legacy')?.legacyData?.zeros || [])
        .map(r => ({ index: Number(r[0]), t: Number(r[1]) }))
        .filter(z => Number.isFinite(z.index) && Number.isFinite(z.t) && z.t >= 10 && z.t <= 36);

      for (const z of legacyZeros) {
        const bx = xMin + ((z.t - 10) / 26) * xSpan;
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.008, 0.008, 0.16, 10),
          new THREE.MeshStandardMaterial({ color: 0xf4e8c4, emissive: 0x8c6e2f, emissiveIntensity: 0.45, roughness: 0.35 })
        );
        stem.position.set(bx, yMin + 0.08, zHalf);
        const beadMat = new THREE.MeshStandardMaterial({ color: 0xfff0c2, emissive: 0xd96b43, emissiveIntensity: 0.8, roughness: 0.25 });
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), beadMat);
        bead.position.set(bx, yMin + 0.165, zHalf);
        const meta = {
          exhibitAction: { kind: 'truth-hub' },
          surfaceZeroIndex: z.index,
          category: 'author',
          label: `零点深谷 #${z.index} · t ≈ ${z.t.toFixed(2)}`,
          hint: '点击定位此零点深谷'
        };
        stem.userData = meta;
        bead.userData = meta;
        surfaceOverlayGroup.add(stem, bead);
        surfaceZeroBeacons.set(z.index, { bead, stem, mat: beadMat });

        // Sky-piercing additive golden-emerald light column (activated in Planetarium Theater mode!)
        const colMat = new THREE.MeshBasicMaterial({
          color: 0xf0c975,
          transparent: true,
          opacity: 0.28,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        const colMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.044, 2.35, 14, 1, true), colMat);
        colMesh.position.set(bx, yMin + 1.18, zHalf);
        colMesh.visible = false;
        surfaceOverlayGroup.add(colMesh);
        surfaceLightColumns.push({ idx: z.index, mesh: colMesh, mat: colMat, baseOpacity: 0.28 });
      }

      surface.add(surfaceOverlayGroup);
      interactiveGroups.push(surfaceOverlayGroup);
    }

    // ── Holographic 3D Wonder ①: Floating 2,500-Star Prime Galaxy (Ulam Spiral ↔ Resonance Wave Ring) ──
    function isPrimeFast(n) {
      if (n < 2) return false;
      if (n % 2 === 0) return n === 2;
      if (n % 3 === 0) return n === 3;
      for (let d = 5; d * d <= n; d += 6) {
        if (n % d === 0 || n % (d + 2) === 0) return false;
      }
      return true;
    }

    function makeStarGlowTexture() {
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.24, 'rgba(255,244,205,0.92)');
      g.addColorStop(0.55, 'rgba(255,214,120,0.28)');
      g.addColorStop(1, 'rgba(255,200,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      proceduralTextures.add(tex);
      return tex;
    }

    function buildPrimeGalaxyHologram() {
      if (primeGalaxyGroup) return;
      const N = 2500;
      primeGalaxyGroup = new THREE.Group();
      primeGalaxyGroup.name = 'Hologram_PrimeGalaxy_2500';
      primeGalaxyGroup.position.set(0.0, 2.38, 3.85);
      primeGalaxyGroup.rotation.x = 0.24;
      primeGalaxyGroup.visible = false;

      galaxySpiralPos = new Float32Array(N * 3);
      galaxyWavePos = new Float32Array(N * 3);
      galaxyCurPos = new Float32Array(N * 3);
      galaxySpiralCol = new Float32Array(N * 3);
      galaxyWaveCol = new Float32Array(N * 3);
      galaxyCurCol = new Float32Array(N * 3);

      // Exact Ulam spiral coords for 1..2500 (50×50 grid mapped to ±1.48m)
      let ux = 0, uy = 0;
      const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      let dir = 0, stepLen = 1, stepCount = 0, turns = 0;
      const scale = 2.96 / 50;
      const gold = new THREE.Color(0xffe084);
      const ivory = new THREE.Color(0xfff7df);
      const dust = new THREE.Color(0x1f5c4e);
      const cyan = new THREE.Color(0x5be8c2);

      for (let n = 1; n <= N; n++) {
        const i3 = (n - 1) * 3;
        const prime = isPrimeFast(n);
        const sx = ux * scale;
        const sy = uy * scale;
        const sz = prime ? (0.055 + Math.sin(n * 0.13) * 0.02) : (-0.045 - ((n * 17) % 10) * 0.005);
        galaxySpiralPos[i3] = sx;
        galaxySpiralPos[i3 + 1] = sy;
        galaxySpiralPos[i3 + 2] = sz;
        galaxyLockCoords.set(n, [sx, sy, sz]);

        // Secondary morph target: Concentric Prime Resonance Wave Ring
        const theta = Math.sqrt(n) * 2.3999632; // golden angle phyllotaxis
        const rad = 0.14 + 1.38 * Math.sqrt(n / N);
        const waveZ = (prime ? 0.14 : -0.04) + Math.cos(rad * 12.5) * 0.14;
        galaxyWavePos[i3] = Math.cos(theta) * rad;
        galaxyWavePos[i3 + 1] = Math.sin(theta) * rad * 0.88;
        galaxyWavePos[i3 + 2] = waveZ;

        galaxyCurPos[i3] = sx;
        galaxyCurPos[i3 + 1] = sy;
        galaxyCurPos[i3 + 2] = sz;

        const cSp = prime ? (n % 3 === 1 ? gold : ivory) : dust;
        galaxySpiralCol[i3] = cSp.r; galaxySpiralCol[i3 + 1] = cSp.g; galaxySpiralCol[i3 + 2] = cSp.b;
        const cWv = prime ? cyan : dust;
        galaxyWaveCol[i3] = cWv.r; galaxyWaveCol[i3 + 1] = cWv.g; galaxyWaveCol[i3 + 2] = cWv.b;
        galaxyCurCol[i3] = cSp.r; galaxyCurCol[i3 + 1] = cSp.g; galaxyCurCol[i3 + 2] = cSp.b;

        ux += dirs[dir][0]; uy += dirs[dir][1];
        stepCount++;
        if (stepCount === stepLen) {
          stepCount = 0;
          dir = (dir + 1) % 4;
          turns++;
          if (turns % 2 === 0) stepLen++;
        }
      }

      primeGalaxyGeo = new THREE.BufferGeometry();
      primeGalaxyGeo.setAttribute('position', new THREE.BufferAttribute(galaxyCurPos, 3));
      primeGalaxyGeo.setAttribute('color', new THREE.BufferAttribute(galaxyCurCol, 3));

      const starTex = makeStarGlowTexture();
      const pMat = new THREE.PointsMaterial({
        map: starTex,
        size: 0.105,
        vertexColors: true,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true
      });
      primeGalaxyPoints = new THREE.Points(primeGalaxyGeo, pMat);
      primeGalaxyGroup.add(primeGalaxyPoints);

      // Delicate armillary brass-gold halo rings framing the holographic galaxy
      galaxyHaloMat = new THREE.MeshBasicMaterial({ color: 0xe5b86d, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      const ringOuter = new THREE.Mesh(new THREE.RingGeometry(1.56, 1.585, 72), galaxyHaloMat);
      const ringMid = new THREE.Mesh(new THREE.RingGeometry(0.92, 0.934, 64), galaxyHaloMat);
      ringOuter.position.z = -0.02; ringMid.position.z = -0.02;
      primeGalaxyGroup.add(ringOuter, ringMid);

      // Target Lock Reticle + Starlight Beam for birthday/lucky-number lock-on!
      galaxyLockGroup = new THREE.Group();
      const reticleMat = new THREE.MeshBasicMaterial({ color: 0xffe49c, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
      const r1 = new THREE.Mesh(new THREE.RingGeometry(0.085, 0.115, 32), reticleMat);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.026, 1.35, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffd272, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
      );
      beam.rotation.x = Math.PI / 2;
      beam.position.z = 0.68;
      galaxyLockGroup.add(r1, beam);
      galaxyLockGroup.visible = false;
      primeGalaxyGroup.add(galaxyLockGroup);

      world.add(primeGalaxyGroup);
    }

    function setPrimeGalaxyState({ visible = false, mode = 'spiral', lockNumber = null } = {}) {
      galaxyVisible = Boolean(visible);
      galaxyMode = mode === 'wave' ? 'wave' : 'spiral';
      diagnostics.primeGalaxyVisible = galaxyVisible;
      diagnostics.primeGalaxyMode = galaxyMode;
      if (primeGalaxyGroup) primeGalaxyGroup.visible = galaxyVisible;
      if (lockNumber !== null && lockNumber !== undefined) {
        const num = Math.max(1, Math.floor(Number(lockNumber) || 1));
        galaxyLockNum = num;
        diagnostics.primeGalaxyLock = num;
        if (num <= 2500 && galaxyLockCoords.has(num)) {
          const [lx, ly, lz] = galaxyLockCoords.get(num);
          galaxyLockTargetPos.set(lx, ly, lz + 0.03);
        } else {
          // Graceful deterministic projection onto the glowing golden outer halo for large birthdays (e.g. 19980520)
          const ang = (num * 2.3999632) % (Math.PI * 2);
          galaxyLockTargetPos.set(Math.cos(ang) * 1.38, Math.sin(ang) * 1.38, 0.08);
        }
        if (galaxyLockGroup) {
          galaxyLockGroup.visible = galaxyVisible;
          if (isReducedMotion()) galaxyLockGroup.position.copy(galaxyLockTargetPos);
        }
      } else if (galaxyLockGroup) {
        galaxyLockGroup.visible = false;
        galaxyLockNum = null;
        diagnostics.primeGalaxyLock = null;
      }
      return { visible: galaxyVisible, mode: galaxyMode, lockNumber: galaxyLockNum };
    }

    function setSurfaceTheaterMode(active = false) {
      surfaceTheaterMode = Boolean(active);
      diagnostics.surfaceTheaterMode = surfaceTheaterMode;
      for (const col of surfaceLightColumns) col.mesh.visible = surfaceTheaterMode;
      if (surfaceHalfMat) surfaceHalfMat.emissiveIntensity = surfaceTheaterMode ? 2.15 : (atmosphere === 'night' ? 1.65 : 0.75);
      if (surfaceZoneGlassMat) surfaceZoneGlassMat.opacity = surfaceTheaterMode ? 0.34 : 0.28;
      if (surface78LineMat) surface78LineMat.emissiveIntensity = surfaceTheaterMode ? 1.85 : (atmosphere === 'night' ? 1.55 : 0.65);
      if (deskIpadScreenMat) deskIpadScreenMat.emissiveIntensity = surfaceTheaterMode ? 0.16 : (atmosphere === 'night' ? 0.72 : 0.44);
      return surfaceTheaterMode;
    }

    // Physical 3D Space-Black Titanium iPad Pro + Apple Pencil on the right-front oak student desk
    function makeIpadMiniScreenTexture() {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 360;
      const ctx = c.getContext('2d');
      const bg = ctx.createLinearGradient(0, 0, 512, 360);
      bg.addColorStop(0, '#F5F1E8');
      bg.addColorStop(0.55, '#F0EAE0');
      bg.addColorStop(1, '#E9E2D4');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 512, 360);
      const glow = ctx.createRadialGradient(348, 178, 18, 348, 178, 165);
      glow.addColorStop(0, 'rgba(30,70,58,0.12)');
      glow.addColorStop(0.55, 'rgba(184,136,50,0.08)');
      glow.addColorStop(1, 'rgba(245,241,232,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 512, 360);
      const roundRect = (x, y, w, h, r, fill) => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, r);
        ctx.fillStyle = fill;
        ctx.fill();
      };
      // Minimal top bar: ζ mark + 01 / 05 + icon pills
      roundRect(24, 18, 20, 20, 6, '#1E463A');
      ctx.fillStyle = '#F5F1E8';
      ctx.font = 'italic 700 13px Georgia,serif';
      ctx.fillText('ζ', 30, 32);
      ctx.fillStyle = '#17221C';
      ctx.font = '700 11px Georgia,serif';
      ctx.fillText('黎曼猜想', 50, 32);
      ctx.fillStyle = 'rgba(23,34,28,0.45)';
      ctx.font = '10px ui-monospace,monospace';
      ctx.fillText('01 / 05', 108, 32);
      roundRect(436, 18, 22, 20, 10, 'rgba(23,34,28,0.08)');
      roundRect(464, 18, 24, 20, 10, '#1E463A');
      // Left Swiss editorial column
      ctx.fillStyle = '#946519';
      ctx.font = '700 9px -apple-system,sans-serif';
      ctx.fillText('台阶与波 · 声学直觉', 34, 118);
      ctx.fillStyle = '#17221C';
      ctx.font = '700 30px Georgia,serif';
      ctx.fillText('素数会唱歌吗', 34, 158);
      ctx.fillStyle = 'rgba(23,34,28,0.52)';
      ctx.fillRect(34, 178, 152, 5);
      ctx.fillStyle = 'rgba(23,34,28,0.32)';
      ctx.fillRect(34, 191, 126, 5);
      roundRect(34, 214, 86, 26, 13, '#1E463A');
      ctx.fillStyle = '#F5F1E8';
      ctx.font = '600 10px -apple-system,sans-serif';
      ctx.fillText('听素数合奏', 50, 231);
      roundRect(128, 214, 64, 26, 13, 'rgba(23,34,28,0.08)');
      // Right 3D sculptural harmonic ribbon + terracotta 1/2 meridian
      ctx.strokeStyle = 'rgba(184,59,40,0.82)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(240, 245);
      ctx.lineTo(476, 116);
      ctx.stroke();
      for (let strand = 0; strand < 3; strand++) {
        ctx.strokeStyle = strand === 1 ? '#1E463A' : 'rgba(30,70,58,0.42)';
        ctx.lineWidth = strand === 1 ? 3.2 : 1.6;
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const u = i / 48;
          const x = 236 + u * 244;
          const env = Math.sin(u * Math.PI);
          const y = 248 - u * 132 + Math.sin(u * Math.PI * 3.4 + strand * 0.45) * 44 * env + (strand - 1) * 9;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      [[292, 216], [336, 192], [378, 169], [422, 145]].forEach(([px, py]) => {
        ctx.beginPath(); ctx.arc(px, py, 6.2, 0, Math.PI * 2);
        ctx.fillStyle = '#B88832'; ctx.fill();
        ctx.beginPath(); ctx.arc(px - 1.5, py - 1.5, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#F6E7C1'; ctx.fill();
      });
      // Ultra-slim bottom chapter rail
      roundRect(98, 304, 316, 30, 15, 'rgba(252,250,245,0.86)');
      ctx.strokeStyle = 'rgba(23,34,28,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(98, 304, 316, 30, 15); ctx.stroke();
      roundRect(104, 309, 54, 20, 10, '#1E463A');
      for (let i = 1; i < 5; i++) {
        roundRect(166 + (i - 1) * 48, 315, 34, 8, 4, 'rgba(23,34,28,0.16)');
      }
      const tex = new THREE.CanvasTexture(c);
      if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      proceduralTextures.add(tex);
      return tex;
    }

    function buildDeskIpadProp() {
      if (deskIpadGroup) return;
      const meta = {
        exhibitAction: { kind: 'open-ipad' },
        category: 'ours',
        label: '桌上的 iPad',
        hint: '点击拿起，进入 3D 交互展台'
      };
      deskIpadGroup = new THREE.Group();
      deskIpadGroup.name = 'Classroom_Desk_iPadStand';
      const w = 0.68, h = 0.48, r = 0.042;
      const shape = new THREE.Shape();
      shape.moveTo(-w / 2 + r, -h / 2);
      shape.lineTo(w / 2 - r, -h / 2);
      shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
      shape.lineTo(w / 2, h / 2 - r);
      shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
      shape.lineTo(-w / 2 + r, h / 2);
      shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
      shape.lineTo(-w / 2, -h / 2 + r);
      shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);

      const bodyGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.015, bevelEnabled: true, bevelThickness: 0.0045, bevelSize: 0.0045, bevelSegments: 3
      });
      bodyGeo.rotateX(-Math.PI / 2);
      bodyGeo.center();
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e2430, metalness: 0.88, roughness: 0.24, clearcoat: 0.9, clearcoatRoughness: 0.14
      });
      // Subtle grounding contact shadow plane flush on the oak tabletop
      const shadowPad = new THREE.Mesh(
        new THREE.PlaneGeometry(w + 0.28, h + 0.2),
        new THREE.MeshBasicMaterial({ color: 0x090b10, transparent: true, opacity: 0.24, depthWrite: false })
      );
      shadowPad.rotation.x = -Math.PI / 2;
      shadowPad.position.set(0.03, 0.001, -0.02);
      shadowPad.userData = { fxIgnoreDepth: true };
      deskIpadGroup.add(shadowPad);

      // Slim dark-slate Smart Folio stand remains resting on the oak desk even when iPad is held
      const folioMat = new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.78, metalness: 0.08 });
      const folioBase = new THREE.Mesh(new THREE.BoxGeometry(w * 0.82, 0.006, 0.24), folioMat);
      folioBase.position.set(0, 0.003, -0.09);
      folioBase.castShadow = true; folioBase.receiveShadow = true;
      folioBase.userData = meta;
      deskIpadGroup.add(folioBase);
      const folioProp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.68, 0.145, 0.011), folioMat);
      folioProp.position.set(0, 0.068, -0.175);
      folioProp.rotation.x = -0.32;
      folioProp.castShadow = true; folioProp.receiveShadow = true;
      folioProp.userData = meta;
      deskIpadGroup.add(folioProp);

      // Pearl-white Apple Pencil remains flat on the oak desk (y = 0.009 flush on 0.863)
      const pencilMat = new THREE.MeshPhysicalMaterial({ color: 0xf6f7fb, roughness: 0.22, metalness: 0.08, clearcoat: 0.8 });
      const pencilBody = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.34, 14), pencilMat);
      pencilBody.rotation.x = Math.PI / 2;
      pencilBody.position.set(w / 2 + 0.055, 0.009, 0.04);
      pencilBody.castShadow = true;
      pencilBody.userData = meta;
      deskIpadGroup.add(pencilBody);

      const pencilTip = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.028, 14), new THREE.MeshStandardMaterial({ color: 0xdbe2ee, roughness: 0.35 }));
      pencilTip.rotation.x = -Math.PI / 2;
      pencilTip.position.set(w / 2 + 0.055, 0.009, -0.144);
      pencilTip.userData = meta;
      deskIpadGroup.add(pencilTip);

      deskIpadGroup.position.copy(ipadProp.basePos);
      deskIpadGroup.rotation.copy(ipadProp.baseRot);
      deskIpadGroup.visible = false;
      world.add(deskIpadGroup);

      // Separate flying tilted tablet assembly so stand & Apple Pencil stay on the desk when held
      deskIpadTablet = new THREE.Group();
      deskIpadTablet.name = 'Classroom_Desk_iPadPro';
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.castShadow = true; body.receiveShadow = true;
      body.userData = meta;
      deskIpadTablet.add(body);

      const rimPts = shape.getPoints(32).map(p => new THREE.Vector3(p.x, 0.011, p.y));
      const rimGeo = new THREE.BufferGeometry().setFromPoints(rimPts);
      const rim = new THREE.LineLoop(rimGeo, new THREE.LineBasicMaterial({ color: 0x9fb3d4, transparent: true, opacity: 0.56 }));
      deskIpadTablet.add(rim);

      const screenTex = makeIpadMiniScreenTexture();
      deskIpadScreenMat = new THREE.MeshPhysicalMaterial({
        map: screenTex, emissiveMap: screenTex, emissive: 0xffffff,
        emissiveIntensity: atmosphere === 'night' ? 0.72 : 0.44,
        roughness: 0.08, metalness: 0.05, clearcoat: 1.0, clearcoatRoughness: 0.05
      });
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.052, h - 0.052), deskIpadScreenMat);
      screen.rotation.x = -Math.PI / 2;
      screen.position.y = 0.0128;
      screen.userData = meta;
      deskIpadTablet.add(screen);

      const camPill = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.004, 0.028, 4, 8),
        new THREE.MeshStandardMaterial({ color: 0x05070c, roughness: 0.2, metalness: 0.5 })
      );
      camPill.rotation.z = Math.PI / 2;
      camPill.position.set(0, 0.0129, -h / 2 + 0.014);
      camPill.userData = meta;
      deskIpadTablet.add(camPill);

      deskIpadTablet.position.copy(ipadProp.tabletRestPos);
      deskIpadTablet.quaternion.copy(ipadProp.tabletRestQuat);
      deskIpadTablet.visible = false;
      world.add(deskIpadTablet);
    }

    function setIpadPropState(nextState = 'desk') {
      if (!deskIpadTablet) return false;
      ipadProp.state = nextState;
      ipadProp.t = 0;
      deskIpadTablet.visible = false;
      if (deskIpadGroup) deskIpadGroup.visible = false;
      forceIdleFrame = true;
      return true;
    }

    function setBackgroundIdle(val) {
      backgroundIdle = Boolean(val);
      if (backgroundIdle) {
        keys.clear();
        pointer = null;
        clearHover();
      }
      forceIdleFrame = true;
      lastIdleRender = 0;
      return backgroundIdle;
    }

    function triggerSurfaceHeartbeat({ active = true, detuned = false } = {}) {
      surfaceHeartbeatActive = Boolean(active);
      surfaceHeartbeatDetuned = Boolean(detuned);
      diagnostics.surfaceHeartbeatActive = surfaceHeartbeatActive;
      diagnostics.surfaceHeartbeatDetuned = surfaceHeartbeatDetuned;
      for (const r of surfaceRippleRings) {
        r.mesh.visible = surfaceHeartbeatActive;
        r.mat.color.setHex(surfaceHeartbeatDetuned ? 0xff5a38 : 0x4be3ad);
        if (!surfaceHeartbeatActive) r.mat.opacity = 0;
      }
      for (const col of surfaceLightColumns) {
        col.mat.color.setHex(surfaceHeartbeatDetuned ? 0xff6240 : 0xf0c975);
      }
      return { active: surfaceHeartbeatActive, detuned: surfaceHeartbeatDetuned };
    }

    function setSurfaceView(mode) {
      keys.clear();
      overviewActive = false;
      const tgt = [0.05, 1.38, 1.47];
      const pos = mode === 'top' ? [0.04, 4.10, 2.15] : mode === 'valley' ? [0.05, 1.78, 3.72] : [0.92, 2.28, 3.75];
      fly(pos, tgt, mode === 'perspective' ? 46 : 44);
      orbit.pending = { target: tgt, pos, minR: 1.45, maxR: 4.8 };
      setFocusSpot(tgt, true);
      onVistaChange('surface-proof');
    }

    function setAtmosphere(mode = 'day') {
      const isNight = mode === 'night';
      atmosphere = isNight ? 'night' : 'day';
      diagnostics.atmosphere = atmosphere;
      if (world?.background?.isColor) world.background.setHex(isNight ? 0x101518 : 0xe7e2d7);
      if (sunLight) {
        sunLight.intensity = isNight ? 0.16 : (stageFx?.state?.active ? 2.42 : 1.72);
        sunLight.color.setHex(isNight ? 0x86a6da : 0xffe2b8);
      }
      if (hemiLight) {
        hemiLight.intensity = isNight ? 0.44 : (stageFx?.state?.active ? 1.18 : 1.8);
        hemiLight.color.setHex(isNight ? 0xffdeb0 : 0xfffdf6);
        hemiLight.groundColor.setHex(isNight ? 0x1a2230 : (stageFx?.state?.active ? 0xada69a : 0xada69a));
      }
      if (fillLight) {
        fillLight.intensity = isNight ? 0.18 : (stageFx?.state?.active ? 0.36 : 0.8);
        fillLight.color.setHex(isNight ? 0x7a9dd6 : 0xdceae4);
      }
      if (nightLightsGroup) nightLightsGroup.children.forEach(l => { l.intensity = isNight ? (l.userData.nightIntensity || 1.9) : 0; });
      if (targetSpotIntensity > 0) targetSpotIntensity = isNight ? 2.85 : 1.55;
      forceIdleFrame = true;
      diffuserMats.forEach(m => {
        m.emissive.setHex(isNight ? 0xffd896 : 0xfff4dc);
        m.emissiveIntensity = isNight ? 1.65 : 0.52;
      });
      sconceMats.forEach(m => { m.emissiveIntensity = isNight ? 2.4 : 0.65; });
      westWindow?.setNight(isNight);
      if (surfaceHalfMat) surfaceHalfMat.emissiveIntensity = isNight ? 1.65 : 0.75;
      if (surfaceZoneGlassMat) surfaceZoneGlassMat.emissiveIntensity = isNight ? 0.95 : 0.35;
      if (surface78LineMat) surface78LineMat.emissiveIntensity = isNight ? 1.55 : 0.65;
      if (terminalFaceMat) terminalFaceMat.emissiveIntensity = isNight ? 0.68 : 0.24;
      if (modernJewelMat) modernJewelMat.emissiveIntensity = isNight ? 1.6 : 0.45;
      if (deskIpadScreenMat) deskIpadScreenMat.emissiveIntensity = surfaceTheaterMode ? 0.16 : (isNight ? 0.72 : 0.44);
      for (const [idx, entry] of surfaceZeroBeacons) {
        const active = idx === diagnostics.surfaceHighlightZero;
        entry.mat.emissiveIntensity = active ? (isNight ? 2.2 : 1.45) : (isNight ? 1.65 : 0.8);
      }
      stageFx?.setMood?.(atmosphere);
      return atmosphere;
    }

    function rotateSurface() {
      if (!surface) return;
      surfaceTargetRotY += Math.PI / 6;
      if (isReducedMotion()) surface.rotation.y = surfaceTargetRotY;
      diagnostics.surfaceTurns++;
      overviewActive = false;
      const pos = [0.75, 2.15, 3.25], tgt = [0, 1.42, 1.47];
      fly(pos, tgt, 50);
      orbit.pending = { target: tgt, pos, minR: 1.45, maxR: 4.8 };
      setFocusSpot(tgt, true);
    }

    function pulseBoardFrame(id = diagnostics.chapterId, durationMs = 1400) {
      clearBoardPulse();
      if (isReducedMotion()) return;
      const i = boardChapters.findIndex(c => c.id === id);
      if (i < 0 || !boards[i]) return;
      const duration = Math.max(400, Number(durationMs) || 1400);
      const p = boards[i].getWorldPosition(vec(0, 0, 0));
      const w = 4.08, h = 1.40, t = 0.042;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf0c97a,
        transparent: true,
        opacity: 0,
        depthWrite: false
      });
      const frame = new THREE.Group();
      frame.position.set(p.x, p.y, p.z + 0.008);
      const strips = [
        [w, t, 0, (h - t) * 0.5],
        [w, t, 0, -(h - t) * 0.5],
        [t, h - t * 2, -(w - t) * 0.5, 0],
        [t, h - t * 2, (w - t) * 0.5, 0]
      ];
      for (const [sw, sh, sx, sy] of strips) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), mat);
        mesh.position.set(sx, sy, 0);
        mesh.userData = { fxIgnoreDepth: true };
        frame.add(mesh);
      }
      frame.userData = { mat, started: performance.now(), duration, fxIgnoreDepth: true };
      boardPulse = frame;
      world.add(frame);
    }

    function replayBoard(id = diagnostics.chapterId, durationMs = 2500) {
      const i = boardChapters.findIndex(c => c.id === id);
      if (i < 0) return;
      clearChalk();
      const duration = Math.max(400, Number(durationMs) || 2500);
      const p = boards[i].getWorldPosition(vec(0, 0, 0));
      chalk = new THREE.Mesh(new THREE.PlaneGeometry(4.08, 1.397), new THREE.MeshBasicMaterial({ color: 0x15372d }));
      chalk.position.copy(p);
      chalk.position.z += 0.006;
      chalk.userData = { left: p.x - 2.04, duration, end: performance.now() + duration, fxIgnoreDepth: true };
      world.add(chalk);
    }

    function interactiveTargets() {
      const list = [...boards.filter(b => b.visible), ...legacyExhibits.filter(n => n.isMesh && n.visible), ...skyMeshes.filter(n => n.userData.exhibitAction)];
      for (const grp of interactiveGroups) {
        grp.traverse(node => { if (node.isMesh && node.visible) list.push(node); });
      }
      return list;
    }

    function describeHit(obj) {
      if (!obj) return null;
      if (obj.userData.boardChapterId) {
        const idx = boardChapters.findIndex(c => c.id === obj.userData.boardChapterId);
        const ch = boardChapters[idx];
        return ch ? {
          key: 'board:' + ch.id,
          category: ch.category || 'deliverable',
          label: ch.slotLabel ? `${ch.slotLabel} · ${ch.title}` : `黑板 ${String(idx + 1).padStart(2, '0')} · ${ch.title}`,
          hint: ch.hoverHint || '点击拉近并打开章节'
        } : null;
      }
      if (obj.userData.exhibitAction) {
        return {
          key: 'exhibit-action:' + obj.userData.exhibitAction.kind,
          category: obj.userData.category || 'ours',
          label: obj.userData.label || '教室展品',
          hint: obj.userData.hint || '点击互动'
        };
      }
      if (obj.userData.surfaceZeroIndex) {
        return {
          key: 'surface-zero:' + obj.userData.surfaceZeroIndex,
          category: obj.userData.category || 'author',
          label: obj.userData.label || '零点深谷',
          hint: obj.userData.hint || '点击定位此零点深谷'
        };
      }
      if (obj.userData.itemId) {
        return {
          key: 'item:' + obj.userData.itemId + ':' + (obj.userData.zeroIndex || ''),
          category: obj.userData.category || 'deliverable',
          label: obj.userData.label || '教室资源',
          hint: obj.userData.hint || '点击查看'
        };
      }
      if (obj.name.startsWith('Exhibit_Zero_')) {
        const idx = Number(obj.name.split('_').at(-1));
        return { key: 'legacy-zero:' + idx, category: 'author', label: `前 100 个零点音阶尺 · #${idx}`, hint: '点击看前 100 个零点与素数个数' };
      }
      const n = obj.name || '';
      if (n.includes('Surface')) return { key: 'legacy-surface', category: 'author', label: '零点地形图（3D 模型）', hint: '点击旋转模型、看深谷与 21 幅图' };
      if (n.includes('Terminal') || n.includes('Sources') || n.includes('Monitor')) return { key: 'legacy-docs', category: 'author', label: '计算机怎么验证明', hint: '点击看 5 条声明的人话解读（未复核）' };
      if (n.includes('Ruler') || n.includes('Zero')) return { key: 'legacy-ruler', category: 'author', label: '前 100 个零点音阶尺', hint: '点击看前 100 个零点与素数个数' };
      return null;
    }

    function setSurface78Zone(nextVisible) {
      surface78Visible = Boolean(nextVisible);
      if (surfaceZone78Mesh) surfaceZone78Mesh.visible = surface78Visible;
      diagnostics.surface78Visible = surface78Visible;
    }

    function highlightSurfaceZero(index) {
      const targetIdx = Number(index) || null;
      const isNight = atmosphere === 'night';
      for (const [idx, entry] of surfaceZeroBeacons) {
        const active = idx === targetIdx;
        entry.bead.scale.setScalar(active ? 1.55 : 1);
        entry.mat.color.setHex(active ? 0xffffff : 0xfff0c2);
        entry.mat.emissive.setHex(active ? 0xc2452d : 0xd96b43);
        entry.mat.emissiveIntensity = active ? (isNight ? 2.2 : 1.45) : (isNight ? 1.65 : 0.8);
      }
      diagnostics.surfaceHighlightZero = targetIdx;
    }

    function setSurfaceHistoryYear(year = '2026') {
      const y = ['1859', '1896', '1958', '2026'].includes(String(year)) ? String(year) : '2026';
      surfaceHistoryYear = y;
      diagnostics.surfaceHistoryYear = y;
      if (surfaceWall1896Mesh) surfaceWall1896Mesh.visible = (y === '1896');
      if (surfaceWall1958Mesh) surfaceWall1958Mesh.visible = (y === '1958');
      if (surfaceZone78Mesh) surfaceZone78Mesh.visible = (y === '2026');
      surface78Visible = (y === '2026');
      diagnostics.surface78Visible = surface78Visible;
      if (surfaceHalfMat) surfaceHalfMat.emissiveIntensity = y === '1859' ? 2.25 : (surfaceTheaterMode ? 2.15 : (atmosphere === 'night' ? 1.65 : 0.75));
      return y;
    }

    function setSurfaceProbe(sigma = 0.5, active = true) {
      surfaceProbeActive = Boolean(active);
      diagnostics.surfaceProbeActive = surfaceProbeActive;
      if (surfaceProbeGroup) surfaceProbeGroup.visible = surfaceProbeActive;
      const req = Math.max(0.5, Math.min(0.95, Number(sigma) || 0.5));
      let bounced = false, target = req;
      if (surfaceProbeActive && req > 0.875) {
        bounced = true; target = 0.86; surfaceProbeBounceFlash = 0.85;
      }
      surfaceProbeTargetSigma = target;
      diagnostics.surfaceProbeSigma = bounced ? 0.875 : target;
      if (surfaceProbeGroup && surfaceBounds && isReducedMotion()) {
        surfaceProbeCurrentSigma = target;
        surfaceProbeGroup.position.z = surfaceBounds.zMin + target * surfaceBounds.zSpan;
      }
      const detuned = surfaceProbeActive && target > 0.51;
      if (surfaceProbeOrbMat && surfaceProbeBeamMat) {
        surfaceProbeOrbMat.emissive.setHex(bounced ? 0xf2c04b : (detuned ? 0xd94b34 : 0x2aa87c));
        surfaceProbeOrbMat.emissiveIntensity = bounced ? 2.3 : (detuned ? 1.85 : 1.35);
        surfaceProbeBeamMat.color.setHex(bounced ? 0xf7d06b : (detuned ? 0xe86b4a : 0x5be8b5));
      }
      return { bounced, clampedSigma: target, requested: req };
    }

    function playSurfaceBeaconPulse(index) {
      const idx = Number(index) || 1;
      highlightSurfaceZero(idx);
      surfaceBeaconPulse = { idx, time: performance.now() };
    }

    function probeHover(clientX, clientY) {
      if (!visible || pointer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      if (overviewActive && !isReducedMotion()) {
        targetParallaxX = (((clientX - rect.left) / rect.width) - 0.5) * 0.14;
        targetParallaxY = -(((clientY - rect.top) / rect.height) - 0.5) * 0.06;
      } else {
        targetParallaxX = 0; targetParallaxY = 0;
      }
      raycaster.setFromCamera({ x: (clientX - rect.left) / rect.width * 2 - 1, y: 1 - (clientY - rect.top) / rect.height * 2 }, camera);
      const hit = raycaster.intersectObjects(interactiveTargets(), false)[0];
      const hitObj = hit?.object || null;
      const info = describeHit(hitObj);
      // Tactile hover states: board rim glow + bookshelf book pull-out
      if (hitObj?.userData?.boardChapterId && hoverBoardFrame) {
        const bi = boardChapters.findIndex(c => c.id === hitObj.userData.boardChapterId);
        if (bi >= 0 && boards[bi]) {
          const bp = boards[bi].getWorldPosition(vec(0, 0, 0));
          hoverBoardFrame.position.set(bp.x, bp.y, bp.z + 0.012);
          hoverBoardTargetOpacity = 0.5;
        }
      } else {
        hoverBoardTargetOpacity = 0;
      }
      hoverShelfBookId = (hitObj?.userData?.exhibitAction?.kind === 'room-book') ? hitObj.userData.exhibitAction.bookId : null;
      hoverDeskIpad = hitObj?.userData?.exhibitAction?.kind === 'open-ipad';
      const key = info?.key || '';
      renderer.domElement.style.cursor = info ? 'pointer' : 'grab';
      if (key === lastHoverKey && !info) return;
      lastHoverKey = key;
      onHover(info ? { ...info, clientX, clientY } : null);
    }

    function pick(x, y) {
      if (!visible || backgroundIdle) return;
      raycaster.setFromCamera({ x, y }, camera);
      const hit = raycaster.intersectObjects(interactiveTargets(), false)[0];
      if (!hit) return;
      const obj = hit.object;

      if (obj.userData.boardChapterId) {
        focusBoard(obj.userData.boardChapterId);
        onOpenChapter(obj.userData.boardStudyId, obj.userData.boardChapterId);
        return;
      }
      if (obj.userData.zeroIndex && obj.userData.studyId) {
        selectZero(obj.userData.studyId, obj.userData.zeroIndex, true);
        onZeroPick(obj.userData.studyId, obj.userData.zeroIndex);
        if (obj.userData.itemId) onOpenItem(obj.userData.itemId);
        return;
      }
      if (obj.userData.exhibitAction) {
        onExhibitAction(obj.userData.exhibitAction);
        return;
      }
      if (obj.userData.surfaceZeroIndex) {
        highlightSurfaceZero(obj.userData.surfaceZeroIndex);
        if (mapped.galleryDeliverable) {
          focusItem(mapped.galleryDeliverable);
          onOpenItem(mapped.galleryDeliverable.id, obj.userData);
        }
        return;
      }
      if (obj.userData.itemId) {
        if (obj.userData.groupKind === 'media') focusVista('media');
        else if (obj.userData.groupKind === 'shelf') focusVista('shelf');
        else if (obj.userData.itemId === mapped.modernExperiment?.id) focusItem(mapped.modernExperiment);
        else if (obj.userData.itemId === mapped.legacyExperiment?.id) focusItem(mapped.legacyExperiment);
        else if (obj.userData.itemId === mapped.galleryDeliverable?.id) focusItem(mapped.galleryDeliverable);
        onOpenItem(obj.userData.itemId, obj.userData);
        return;
      }
      if (obj.name.startsWith('Exhibit_Zero_')) {
        const idx = Number(obj.name.split('_').at(-1));
        const legacyStudy = data.studies.find(s => s.kind === 'legacy');
        if (legacyStudy) {
          selectZero(legacyStudy.id, idx, true);
          onZeroPick(legacyStudy.id, idx);
        }
        if (mapped.legacyExperiment) onOpenItem(mapped.legacyExperiment.id);
        return;
      }
      const n = obj.name || '';
      if (n.includes('Surface') && mapped.galleryDeliverable) {
        focusItem(mapped.galleryDeliverable);
        onOpenItem(mapped.galleryDeliverable.id);
      } else if ((n.includes('Terminal') || n.includes('Sources') || n.includes('Monitor')) && mapped.proofDeliverable) {
        focusItem(mapped.proofDeliverable);
        onOpenItem(mapped.proofDeliverable.id);
      } else if ((n.includes('Ruler') || n.includes('Zero')) && mapped.legacyExperiment) {
        focusItem(mapped.legacyExperiment);
        onOpenItem(mapped.legacyExperiment.id);
      }
    }

    function move(forward, side) {
      camera.position.x = THREE.MathUtils.clamp(camera.position.x + Math.sin(yaw) * forward + Math.cos(yaw) * side, -6.9, 6.5);
      camera.position.z = THREE.MathUtils.clamp(camera.position.z - Math.cos(yaw) * forward + Math.sin(yaw) * side, 0.9, 11.5);
      look();
    }

    function tick(time) {
      if (disposed) return;
      animation = requestAnimationFrame(tick);
      const dt = Math.min(0.045, (time - lastFrame) / 1000 || 0);
      lastFrame = time;
      if (!visible || portalOn) return;
      if (backgroundIdle) {
        if (!forceIdleFrame && time - lastIdleRender < 85) return;
        lastIdleRender = time;
        forceIdleFrame = false;
        try {
          if (stageFx?.state?.active) stageFx.render(camera, time * 0.001, true);
          else renderer.render(world, camera);
        } catch {}
        diagnostics.renderCount++;
        return;
      }
      if (Math.abs(targetViewOffsetX - viewOffsetX) > 0.35) {
        viewOffsetX += (targetViewOffsetX - viewOffsetX) * Math.min(1, dt * 11);
        if (Math.abs(targetViewOffsetX - viewOffsetX) <= 0.35) viewOffsetX = targetViewOffsetX;
        applyViewOffset();
      }
      if (tween) {
        const u = Math.min(1, (time - tween.started) / (tween.duration || 680));
        const k = fxApi ? fxApi.easeFlight(u) : (u * u * (3 - 2 * u));
        camera.position.lerpVectors(tween.from, tween.to, k);
        if (tween.arcLift) camera.position.y += Math.sin(k * Math.PI) * tween.arcLift;
        camera.quaternion.slerpQuaternions(tween.q1, tween.q2, k);
        if (Math.abs(tween.fovTo - tween.fovFrom) > 1e-3) {
          camera.fov = tween.fovFrom + (tween.fovTo - tween.fovFrom) * k;
          applyViewOffset();
        }
        if (u === 1) {
          camera.fov = tween.fovTo;
          applyViewOffset();
          tween = null;
          if (orbit.pending) {
            setOrbitMode(orbit.pending);
          } else {
            angles();
          }
        }
      } else if (orbit.active && !keys.size) {
        const damp = 1 - Math.exp(-dt * 10);
        orbit.radius += (orbit.targetRadius - orbit.radius) * damp;
        orbit.theta += (orbit.targetTheta - orbit.theta) * damp;
        orbit.phi += (orbit.targetPhi - orbit.phi) * damp;
        const sinPhi = Math.sin(orbit.phi);
        camera.position.set(
          orbit.target.x + orbit.radius * sinPhi * Math.sin(orbit.theta),
          orbit.target.y + orbit.radius * Math.cos(orbit.phi),
          orbit.target.z + orbit.radius * sinPhi * Math.cos(orbit.theta)
        );
        camera.lookAt(orbit.target);
      } else if (!keys.size && (Math.abs(targetYaw - yaw) > 1e-4 || Math.abs(targetPitch - pitch) > 1e-4)) {
        const damp = 1 - Math.exp(-dt * 12);
        yaw += (targetYaw - yaw) * damp;
        pitch += (targetPitch - pitch) * damp;
        look();
      }
      // Tactile micro-animations: cursor glide, active tick lift, smooth surface turn, book pull-out, board hover rim, spotlight
      const tDamp = isReducedMotion() ? 1 : (1 - Math.exp(-dt * 11));
      if (legacyCursor && legacyCursorTargetX !== null && Math.abs(legacyCursorTargetX - legacyCursor.position.x) > 1e-4) {
        legacyCursor.position.x += (legacyCursorTargetX - legacyCursor.position.x) * tDamp;
      }
      if (modernCursor && modernCursorTargetPos && modernCursor.position.distanceTo(modernCursorTargetPos) > 1e-4) {
        modernCursor.position.lerp(modernCursorTargetPos, tDamp);
      }
      for (const [idx, rTick] of modernTicks) {
        const lift = idx === activeModernZeroIdx ? 0.032 : 0;
        const gy = (rTick.userData.baseY || 1.01) + lift;
        if (Math.abs(gy - rTick.position.y) > 1e-4) rTick.position.y += (gy - rTick.position.y) * tDamp;
        const fTick = modernFrontTicks.get(idx);
        if (fTick) {
          const fgy = (fTick.userData.baseY || 0.975) + lift * 0.7;
          if (Math.abs(fgy - fTick.position.y) > 1e-4) fTick.position.y += (fgy - fTick.position.y) * tDamp;
        }
      }
      if (surface && Math.abs(surfaceTargetRotY - surface.rotation.y) > 1e-4) {
        surface.rotation.y += (surfaceTargetRotY - surface.rotation.y) * tDamp;
      }
      for (const entry of shelfBookEntries) {
        const pulled = entry.itemId === hoverShelfBookId || entry.itemId === openShelfBookId;
        const tz = pulled ? entry.baseZ + 0.075 : entry.baseZ;
        if (Math.abs(tz - entry.group.position.z) > 1e-4) entry.group.position.z += (tz - entry.group.position.z) * tDamp;
      }
      if (deskIpadTablet) {
        if (ipadProp.state === 'desk') {
          ipadProp.hover += ((hoverDeskIpad ? 1 : 0) - ipadProp.hover) * Math.min(1, dt * 10);
          deskIpadTablet.position.set(
            ipadProp.tabletRestPos.x,
            ipadProp.tabletRestPos.y + ipadProp.hover * 0.036 + Math.sin(time * 0.0022) * 0.003 * ipadProp.hover,
            ipadProp.tabletRestPos.z
          );
          ipadProp.tmpQuat.setFromEuler(new THREE.Euler(ipadProp.hover * 0.14, 0, 0));
          deskIpadTablet.quaternion.copy(ipadProp.tabletRestQuat).multiply(ipadProp.tmpQuat);
        } else if (ipadProp.state === 'pickup') {
          ipadProp.t = Math.min(1, ipadProp.t + dt / 0.42);
          const k = 1 - Math.pow(1 - ipadProp.t, 3);
          const dir = vec(0, 0, -1).applyQuaternion(camera.quaternion);
          ipadProp.tmpPos.copy(camera.position).addScaledVector(dir, 1.32);
          ipadProp.tmpPos.y -= 0.18;
          deskIpadTablet.position.lerpVectors(ipadProp.startPos, ipadProp.tmpPos, k);
          deskIpadTablet.position.y += Math.sin(k * Math.PI) * 0.24;
          ipadProp.tmpQuat.copy(camera.quaternion).multiply(ipadProp.heldOffsetQuat);
          deskIpadTablet.quaternion.slerpQuaternions(ipadProp.startQuat, ipadProp.tmpQuat, k);
          if (deskIpadScreenMat) deskIpadScreenMat.emissiveIntensity = THREE.MathUtils.lerp(atmosphere === 'night' ? 0.72 : 0.44, 0.86, k);
          if (ipadProp.t >= 1) { ipadProp.state = 'held'; deskIpadTablet.visible = false; }
        } else if (ipadProp.state === 'putdown') {
          ipadProp.t = Math.min(1, ipadProp.t + dt / 0.48);
          const k = ipadProp.t < 0.5 ? 2 * ipadProp.t * ipadProp.t : 1 - Math.pow(-2 * ipadProp.t + 2, 2) / 2;
          deskIpadTablet.position.lerpVectors(ipadProp.startPos, ipadProp.tabletRestPos, k);
          deskIpadTablet.position.y += Math.sin(k * Math.PI) * 0.18;
          deskIpadTablet.quaternion.slerpQuaternions(ipadProp.startQuat, ipadProp.tabletRestQuat, k);
          if (deskIpadScreenMat) deskIpadScreenMat.emissiveIntensity = THREE.MathUtils.lerp(0.82, atmosphere === 'night' ? 0.72 : 0.44, k);
          if (ipadProp.t >= 1) { ipadProp.state = 'desk'; }
        }
      }
      if (hoverBoardFrame?.userData?.mat) {
        const hm = hoverBoardFrame.userData.mat;
        hm.opacity += (hoverBoardTargetOpacity - hm.opacity) * tDamp;
        hoverBoardFrame.visible = hm.opacity > 0.01;
      }
      if (focusSpot && focusSpotTarget) {
        focusSpotTarget.position.lerp(spotTargetGoal, tDamp);
        focusSpot.intensity += (targetSpotIntensity - focusSpot.intensity) * (1 - Math.exp(-dt * 5));
      }
      // Holographic Planetarium 60fps animations (zero per-frame allocations)
      if (primeGalaxyGroup && primeGalaxyGroup.visible && primeGalaxyGeo) {
        const tPos = galaxyMode === 'wave' ? galaxyWavePos : galaxySpiralPos;
        const tCol = galaxyMode === 'wave' ? galaxyWaveCol : galaxySpiralCol;
        const posAttr = primeGalaxyGeo.attributes.position;
        const colAttr = primeGalaxyGeo.attributes.color;
        let moved = false;
        const gDamp = isReducedMotion() ? 1 : (1 - Math.exp(-dt * 5.2));
        for (let i = 0; i < galaxyCurPos.length; i++) {
          const dp = tPos[i] - galaxyCurPos[i];
          if (Math.abs(dp) > 0.0008) { galaxyCurPos[i] += dp * gDamp; moved = true; }
          const dc = tCol[i] - galaxyCurCol[i];
          if (Math.abs(dc) > 0.002) { galaxyCurCol[i] += dc * gDamp; moved = true; }
        }
        if (moved) { posAttr.needsUpdate = true; colAttr.needsUpdate = true; }
        if (!isReducedMotion()) primeGalaxyGroup.rotation.z = Math.sin(time * 0.00022) * 0.08 + time * 0.00004;
        if (galaxyLockGroup && galaxyLockGroup.visible) {
          galaxyLockGroup.position.lerp(galaxyLockTargetPos, tDamp);
          if (!isReducedMotion()) galaxyLockGroup.scale.setScalar(1 + Math.sin(time * 0.005) * 0.16);
        }
      }
      if (surfaceTheaterMode && !isReducedMotion()) {
        for (let i = 0; i < surfaceLightColumns.length; i++) {
          const col = surfaceLightColumns[i];
          col.mat.opacity = surfaceHeartbeatDetuned
            ? (0.28 + Math.abs(Math.sin(time * 0.012 + i * 1.4)) * 0.34)
            : (0.20 + Math.sin(time * 0.0028 + i * 0.9) * 0.08);
        }
      }
      if (surfaceHeartbeatActive && !isReducedMotion()) {
        for (const r of surfaceRippleRings) {
          const p = (time * (surfaceHeartbeatDetuned ? 0.0014 : 0.00065) + r.phase) % 1;
          r.mesh.scale.setScalar(0.6 + p * 4.4);
          r.mat.opacity = (1 - p) * (surfaceHeartbeatDetuned ? 0.62 : 0.42);
        }
      }
      if (surfaceProbeGroup && surfaceBounds && surfaceProbeActive) {
        surfaceProbeCurrentSigma += (surfaceProbeTargetSigma - surfaceProbeCurrentSigma) * tDamp;
        surfaceProbeGroup.position.z = surfaceBounds.zMin + surfaceProbeCurrentSigma * surfaceBounds.zSpan;
        if (surfaceProbeRingMesh && surfaceProbeRingMat) {
          const detuned = surfaceProbeTargetSigma > 0.51;
          if (detuned && !isReducedMotion()) {
            const p = (time * 0.0018) % 1;
            surfaceProbeRingMesh.scale.setScalar(1 + p * 1.55);
            surfaceProbeRingMat.opacity = (1 - p) * 0.85;
          } else {
            surfaceProbeRingMat.opacity = 0;
          }
        }
      }
      if (surfaceProbeBounceFlash > 0) {
        surfaceProbeBounceFlash = Math.max(0, surfaceProbeBounceFlash - dt * 1.4);
        const f = Math.sin(surfaceProbeBounceFlash * Math.PI);
        if (surfaceZoneGlassMat) surfaceZoneGlassMat.opacity = (surfaceTheaterMode ? 0.34 : 0.28) + f * 0.44;
        if (surface78LineMat) surface78LineMat.emissiveIntensity = (surfaceTheaterMode ? 1.85 : 0.65) + f * 2.4;
      }
      if (surfaceBeaconPulse.idx) {
        const age = (time - surfaceBeaconPulse.time) / 550;
        const entry = surfaceZeroBeacons.get(surfaceBeaconPulse.idx);
        if (entry && age < 1) {
          const pop = Math.sin(age * Math.PI);
          entry.bead.scale.setScalar(1.55 + pop * 0.85);
        } else if (entry) {
          entry.bead.scale.setScalar(surfaceBeaconPulse.idx === diagnostics.surfaceHighlightZero ? 1.55 : 1);
          surfaceBeaconPulse.idx = null;
        }
      }
      if (keys.size) {
        tween = null;
        overviewActive = false;
        orbit.active = false; orbit.pending = null; diagnostics.orbitActive = false;
        angles();
        yaw += ((keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0)) * dt * 1.3;
        targetYaw = yaw;
        move(
          ((keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0)) * dt * 2.25,
          ((keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0)) * dt * 2.25
        );
      }
      if (boardPulse) {
        const u = Math.max(0, Math.min(1, (time - boardPulse.userData.started) / boardPulse.userData.duration));
        boardPulse.userData.mat.opacity = Math.sin(u * Math.PI) * 0.85;
        if (u >= 1) clearBoardPulse();
      }
      if (chalk) {
        const k = Math.max(0, (chalk.userData.end - time) / (chalk.userData.duration || 2500));
        chalk.scale.x = k;
        chalk.position.x = chalk.userData.left + 4.08 - 2.04 * k;
        if (!k) clearChalk();
      }
      const reduced = isReducedMotion();
      parallaxX += ((overviewActive && !reduced ? targetParallaxX : 0) - parallaxX) * (1 - Math.exp(-dt * 4));
      parallaxY += ((overviewActive && !reduced ? targetParallaxY : 0) - parallaxY) * (1 - Math.exp(-dt * 4));
      const applyIdle = Boolean(!tween && !pointer && !keys.size && !reduced && (stageFx?.state?.active || Math.abs(parallaxX) > 1e-4 || Math.abs(parallaxY) > 1e-4));
      if (applyIdle) {
        const ofs = (stageFx?.state?.active && fxApi) ? fxApi.evalIdleOffset(time * 0.001, false) : { x: 0, y: 0, z: 0 };
        savedCamPos.copy(camera.position);
        camera.position.set(savedCamPos.x + ofs.x + parallaxX, savedCamPos.y + ofs.y + parallaxY, savedCamPos.z + ofs.z);
        camera.updateMatrixWorld(true);
      }
      try {
        if (stageFx?.state?.active) {
          stageFx.render(camera, time * 0.001, reduced);
        } else {
          renderer.render(world, camera);
        }
      } finally {
        if (applyIdle) {
          camera.position.copy(savedCamPos);
          camera.updateMatrixWorld(true);
        }
      }
      diagnostics.renderCount++;
      if (onFrame && (overviewActive || tween || Math.abs(targetViewOffsetX - viewOffsetX) > 0.35)) {
        onFrame({ overview: overviewActive, tweening: Boolean(tween) });
      }
    }

    function resolveAnchorWorldPos(pt) {
      if (pt?.anchor) {
        const boardMatch = String(pt.anchor).match(/^board-(\d+)$/);
        if (boardMatch) {
          const b = boards[Number(boardMatch[1])];
          if (!b) return null;
          const p = b.getWorldPosition(vec(0, 0, 0));
          return vec(p.x + 1.72, p.y - 0.56, p.z + 0.08);
        }
        if (pt.anchor === 'east-screen') {
          if (mediaScreenGroup) {
            const p = mediaScreenGroup.getWorldPosition(vec(0, 0, 0));
            return vec(p.x, p.y - 0.8, p.z - 0.15);
          }
          return vec(0, 2.42, 12.15);
        }
      }
      if (Array.isArray(pt?.pos) && pt.pos.length >= 3) {
        return vec(pt.pos[0], pt.pos[1], pt.pos[2]);
      }
      return null;
    }

    function projectWorldPoints(points) {
      if (disposed || !camera || !renderer) return [];
      const rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return [];
      camera.updateMatrixWorld();
      return (points || []).map(pt => {
        const wp = resolveAnchorWorldPos(pt);
        if (!wp) return { id: pt.id, x: -999, y: -999, visible: false };
        const v = wp.project(camera);
        const maxX = pt.anchor === 'east-screen' ? 0.985 : 1.04;
        const inside = v.z >= -1 && v.z <= 1 && v.x >= -1.04 && v.x <= maxX && v.y >= -1.04 && v.y <= 1.04;
        return {
          id: pt.id,
          x: (v.x * 0.5 + 0.5) * rect.width,
          y: (-v.y * 0.5 + 0.5) * rect.height,
          visible: inside
        };
      });
    }

    function setVisible(val) {
      visible = Boolean(val);
      diagnostics.visible = visible;
      if (!visible) { keys.clear(); pointer = null; clearHover(); stageFx?.state?.active ? stageFx.resize(2, 2) : renderer?.setSize(2, 2, false); } // asleep: the render targets go back to the GPU
      else resize();
    }

    function dispose() {
      if (disposed) return;
      disposed = true; visible = false; diagnostics.visible = false;
      cancelAnimationFrame(animation);
      controller.abort();
      observer?.disconnect();
      clearChalk();
      clearBoardMaterials();
      stageFx?.dispose();
      stageFx = null;
      westWindow?.dispose?.();
      westWindow = null;
      if (world) {
        const geoms = new Set(), mats = new Set(), texs = new Set();
        world.traverse(node => {
          if (node.geometry) geoms.add(node.geometry);
          for (const m of Array.isArray(node.material) ? node.material : [node.material]) if (m) mats.add(m);
        });
        originalBoardMaterials.forEach(m => mats.add(m));
        for (const m of mats) {
          for (const v of Object.values(m)) if (v?.isTexture) texs.add(v);
          m.dispose();
        }
        texs.forEach(t => t.dispose());
        proceduralTextures.forEach(t => t.dispose());
        proceduralTextures.clear();
        geoms.forEach(g => g.dispose());
        world.traverse(node => {
          if (!node.isLight || !node.shadow) return;
          try { node.shadow.map?.dispose?.(); } catch {}
          node.shadow.map = null;
          try { node.shadow.mapPass?.dispose?.(); } catch {}
        });
      }
      if (!externalRenderer) {
        renderer?.dispose();
        renderer?.domElement.remove();
      }
      diagnostics.rendererCount = 0;
    }

    try {
      if (typeof THREE === 'undefined' || typeof GLTFLoader === 'undefined') throw new Error('Embedded 3D library is unavailable');
      world = new THREE.Scene();
      world.background = new THREE.Color(0xe7e2d7);
      camera = new THREE.PerspectiveCamera(52, 1, 0.08, 75);
      renderer = sharedRenderer || new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: requestedQuality === 'standard' ? 'low-power' : 'default'
      });
      if (!externalRenderer) renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      element.append(renderer.domElement);

      const canvas = renderer.domElement;
      canvas.tabIndex = 0;
      canvas.className = '';
      canvas.setAttribute('aria-label', '全屏研究教室：拖动环顾，WASD 移动，点击黑板、实验台、曲面、放映幕或文献书架打开资源');
      canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';

      const hemi = new THREE.HemisphereLight(0xfffdf6, 0xada69a, 1.8);
      hemiLight = hemi;
      world.add(hemi);
      const sun = new THREE.DirectionalLight(0xfff5e4, 1.72);
      sunLight = sun;
      sun.position.set(-6.8, 7.1, 5.5); sun.target.position.set(1, 1.2, 2);
      sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
      Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -9, near: 0.5, far: 32 });
      sun.shadow.normalBias = 0.018; sun.shadow.bias = -0.00025;
      world.add(sun, sun.target);
      const fill = new THREE.DirectionalLight(0xdceae4, 0.8);
      fillLight = fill;
      fill.position.set(4.5, 4.2, 7.5);
      world.add(fill);

      // Soft museum exhibit focus spotlight + Night-Study warm ambient pools (0 in Day mode)
      focusSpotTarget = new THREE.Object3D();
      focusSpotTarget.position.copy(spotTargetGoal);
      focusSpot = new THREE.SpotLight(0xffe5b8, 0, 15, Math.PI / 5.2, 0.72, 1.35);
      focusSpot.position.set(0, 4.75, 4.2);
      focusSpot.target = focusSpotTarget;
      world.add(focusSpot, focusSpotTarget);

      nightLightsGroup = new THREE.Group();
      nightLightsGroup.name = 'Classroom_NightLights';
      [
        { pos: [0, 4.35, 1.4], color: 0xffd28e, intensity: 4.2, dist: 14 },
        { pos: [-3.4, 3.6, 3.6], color: 0xffc97d, intensity: 3.1, dist: 11 },
        { pos: [5.9, 3.8, 3.1], color: 0xffcf88, intensity: 3.4, dist: 10 }
      ].forEach(cfg => {
        const pt = new THREE.PointLight(cfg.color, 0, cfg.dist, 1.6);
        pt.position.set(...cfg.pos);
        pt.userData.nightIntensity = cfg.intensity;
        nightLightsGroup.add(pt);
      });
      world.add(nightLightsGroup);

      let bytes = null;
      if (typeof hostBridge?.readBinary === 'function') {
        bytes = await hostBridge.readBinary(data.scene.glbResourceId);
      }
      if (!bytes) {
        const resource = data.resources[data.scene.glbResourceId];
        if (!resource?.base64) throw new Error('Verified classroom model is missing');
        bytes = Uint8Array.from(atob(resource.base64), ch => ch.charCodeAt(0));
      }
      const view = new DataView(bytes.buffer);
      const binStart = 28 + view.getUint32(12, true);
      const loader = new GLTFLoader(), images = new Map();
      loader.register(parser => ({
        name: 'UnifiedEmbeddedTextures',
        loadTexture: async index => {
          const def = parser.json.textures[index], image = parser.json.images[def.source];
          if (!images.has(def.source)) {
            const bv = parser.json.bufferViews[image.bufferView];
            const pixels = bytes.subarray(binStart + (bv.byteOffset || 0), binStart + (bv.byteOffset || 0) + bv.byteLength);
            let binary = '';
            for (let i = 0; i < pixels.length; i += 8192) binary += String.fromCharCode(...pixels.subarray(i, i + 8192));
            const img = new Image();
            img.src = `data:${image.mimeType};base64,${btoa(binary)}`;
            images.set(def.source, img.decode().then(() => img));
          }
          const texture = new THREE.Texture(await images.get(def.source));
          texture.flipY = false; texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.needsUpdate = true;
          return texture;
        }
      }));
      function applyMuseumMaterialTone(m) {
        const mn = String(m?.name || '');
        if (!m?.color?.setHex) return;
        if (/^limewash/i.test(mn)) { m.color.setHex(0xede8de); m.roughness = 0.88; }
        else if (/quarter-sawn oak/i.test(mn)) { m.color.setHex(0xcbc3b6); m.roughness = 0.64; }
        else if (/oiled walnut/i.test(mn)) { m.color.setHex(0x2a231e); m.roughness = 0.48; }
        else if (/honed terrazzo/i.test(mn)) { m.color.setHex(0xddd7cc); m.roughness = 0.44; }
        else if (/brushed bronze/i.test(mn)) { m.color.setHex(0xb88e46); m.metalness = 0.72; m.roughness = 0.28; }
        else if (/olive upholstery/i.test(mn)) { m.color.setHex(0x1e3a31); m.roughness = 0.88; }
        else if (/^paper$/i.test(mn)) { m.color.setHex(0xf3eee2); }
        else if (/diffuser/i.test(mn)) {
          m.color.setHex(0xfffaf0);
          m.emissive.setHex(0xfff4dc);
          m.emissiveIntensity = 0.52;
        }
      }
      // While the visitor is still outside, furnishing pauses for a frame between pieces.
      const pause = () => (background ? new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))) : null);
      await pause();
      room = (await new Promise((resolve, reject) => loader.parse(bytes.buffer, '', resolve, reject))).scene;
      await pause();
      world.add(room);
      const tonedMats = new Set();
      room.traverse(node => {
        if (!node.isMesh) return;
        node.receiveShadow = true;
        node.castShadow = !/Pendant|Ceiling|ceiling|wall|Terrazzo|Diffuse|glazing|Board_|Window.light/i.test(node.name);
        if (/^(Exhibit_|Ruler post|Monitor stem)/.test(node.name)) {
          // The observatory round moved these to island 43; the bench keeps only the myth cards.
          node.visible = false;
        }
        // GLTFLoader sanitizes spaces to underscores (Ruler_post / Monitor_stem).
        if (/^(Ruler_post|Monitor_stem)/.test(node.name)) node.visible = false;
        if (/^Exhibit_Zero_\d+$/.test(node.name)) legacyTicks.set(Number(node.name.split('_').at(-1)), node);
        const mList = Array.isArray(node.material) ? node.material : [node.material];
        for (const m of mList) {
          if (!m) continue;
          if (!tonedMats.has(m)) { tonedMats.add(m); applyMuseumMaterialTone(m); }
          if (/western sky/i.test(String(m.name || '')) && !skyMeshes.includes(node)) {
            skyMeshes.push(node);
            if (window.__criticalBoot?.supported && window.CriticalLine?.mount) {
              node.userData.exhibitAction = { kind: 'critical-line' };
              node.userData.label = '窗外 · 一百盏灯排成一列';
              node.userData.hint = '点击飞出去';
            }
          } else if (/diffuser/i.test(String(m.name || '')) && !diffuserMats.includes(m)) {
            diffuserMats.push(m);
          }
        }
      });
      if (skyMeshes.length && window.RoomWindow) {
        const zeros = data.mathData?.zeros || data.studies.find(s => s.kind === 'legacy')?.legacyData?.zeros || [];
        westWindow = window.RoomWindow.create({ THREE, panes: skyMeshes, gammas: zeros.map(z => Number(z[1])).filter(Number.isFinite), direct: () => !stageFx?.state?.active });
      }
      for (let i = 1; i <= 6; i++) {
        const board = room.getObjectByName(`Board_${i}`);
        if (!board?.material?.map) throw new Error('Classroom board is incomplete');
        boards.push(board);
        originalBoardMaterials.push(board.material);
      }
      legacyCursor = room.getObjectByName('Exhibit_ZeroCursor');
      surface = room.getObjectByName('Exhibit_Surface');
      if (legacyTicks.size !== 100 || !legacyCursor || !surface) throw new Error('Historical exhibits are incomplete');
      diagnostics.legacyZeroCount = legacyTicks.size;

      // The observatory on island 43 now holds the ruler, the precision instrument and the ζ surface.
      // The classroom experiment bench keeps only the truth/lie cards, standing where the ruler used to be.
      diagnostics.dynamicZeroCount = 0;
      for (const build of [buildPrimeGalaxyHologram, buildMediaScreen, buildReferenceShelf, buildDeskIpadProp]) {
        await pause();
        build();
      }
      await pause();

      // Reusable subtle warm-gold hover rim frame for the 6 North chalkboards
      {
        const w = 4.10, h = 1.42, t = 0.032;
        const hMat = new THREE.MeshBasicMaterial({ color: 0xf0c97a, transparent: true, opacity: 0, depthWrite: false });
        hoverBoardFrame = new THREE.Group();
        hoverBoardFrame.visible = false;
        hoverBoardFrame.userData = { mat: hMat, fxIgnoreDepth: true };
        [[w, t, 0, (h - t) * 0.5], [w, t, 0, -(h - t) * 0.5], [t, h - t * 2, -(w - t) * 0.5, 0], [t, h - t * 2, (w - t) * 0.5, 0]].forEach(([sw, sh, sx, sy]) => {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), hMat);
          m.position.set(sx, sy, 0); m.userData = { fxIgnoreDepth: true }; hoverBoardFrame.add(m);
        });
        world.add(hoverBoardFrame);
      }

      // Default boards (use initialBoardDeck when supplied to avoid redundant initial texture draws)
      const initDeck = initialBoardDeck || data.studies[0];
      const initRun = (initDeck.kind === 'intro' || initDeck.kind === 'section-deck') ? null : ((initDeck.runs || []).find(r => r.id === initDeck.defaultRunId) || (initDeck.runs || []).at(-1) || null);
      setBoardDeck(initDeck, initRun, initDeck.chapters.slice(0, 6));
      await pause();

      if (fxApi?.createClassroomStageFX) {
        stageFx = fxApi.createClassroomStageFX({
          THREE,
          renderer,
          scene: world,
          camera,
          hemi,
          sun,
          fill,
          requestedQuality,
          reducedMotion: isReducedMotion()
        });
        if (stageFx.state.active) {
          sun.position.copy(sun.target.position).addScaledVector(vec(-0.80, 0.46, 0.38).normalize(), 13);
          stageFx.syncMaterials(world);
          stageFx.bakeShadow();
        }
      } else {
        diagnostics.fallbackReason = 'module-unavailable';
      }
      syncFxDiagnostics();

      fitOverview(true);
      westWindow?.setNight(false);

      listen(canvas, 'pointerdown', e => {
        canvas.focus({ preventScroll: true });
        canvas.setPointerCapture(e.pointerId);
        pointer = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false };
        canvas.style.cursor = 'grabbing';
        clearHover();
        angles();
        tween = null;
      });
      listen(canvas, 'pointermove', e => {
        if (!pointer) { probeHover(e.clientX, e.clientY); return; }
        const dx = e.clientX - pointer.lastX, dy = e.clientY - pointer.lastY;
        const wasMoved = pointer.moved;
        if (Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 4) pointer.moved = true;
        if (pointer.moved) {
          if (!wasMoved) onUserNavigate('drag');
          overviewActive = false;
          if (orbit.active) {
            orbit.targetTheta -= dx * 0.007;
            orbit.targetPhi = THREE.MathUtils.clamp(orbit.targetPhi - dy * 0.006, 0.18, 1.44);
          } else {
            targetYaw += dx * 0.004;
            targetPitch = THREE.MathUtils.clamp(targetPitch - dy * 0.004, -1.05, 1.05);
          }
        }
        pointer.lastX = e.clientX; pointer.lastY = e.clientY;
      });
      listen(canvas, 'pointerup', e => {
        if (pointer && !pointer.moved) {
          const rect = canvas.getBoundingClientRect();
          pick((e.clientX - rect.left) / rect.width * 2 - 1, 1 - (e.clientY - rect.top) / rect.height * 2);
        }
        pointer = null;
        canvas.style.cursor = 'grab';
        probeHover(e.clientX, e.clientY);
      });
      listen(canvas, 'pointerleave', clearHover);
      listen(canvas, 'pointercancel', () => { pointer = null; canvas.style.cursor = 'grab'; clearHover(); });
      listen(canvas, 'wheel', e => {
        e.preventDefault(); tween = null; overviewActive = false; onUserNavigate('wheel');
        if (orbit.active) {
          orbit.targetRadius = THREE.MathUtils.clamp(orbit.targetRadius + Math.sign(e.deltaY) * 0.28, orbit.minR, orbit.maxR);
        } else {
          angles();
          move(-Math.sign(e.deltaY) * 0.42, 0);
        }
      }, { passive: false });
      listen(canvas, 'keydown', e => {
        const key = e.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
          e.preventDefault(); keys.add(key); onUserNavigate('key');
        } else if (key === 'e') {
          e.preventDefault(); pick(0, 0);
        }
      });
      listen(window, 'keyup', e => keys.delete(e.key.toLowerCase()));
      listen(canvas, 'blur', () => keys.clear());
      listen(window, 'blur', () => keys.clear());
      listen(window, 'resize', resize);

      observer = new ResizeObserver(resize);
      observer.observe(element);
      diagnostics.loaded = true;
      element.dataset.loaded = 'true';
      resize();
      if (background) portalOn = true; // prepared out of sight: nothing is drawn until warm() has compiled it
      animation = requestAnimationFrame(tick);

      return {
        setBoardDeck,
        updateModernRun: (study, run) => buildModernInstrument(study, run),
        focusBoard,
        focusBoardSlot,
        getResearchBoards,
        drawMediaScreenFrame,
        resetMediaScreen,
        getMediaScreenInfo,
        setOpenBookId,
        focusItem,
        focusVista,
        focusEastWall,
        focusSurfaceAndBoard,
        projectWorldPoints,
        isOverview: () => overviewActive,
        selectZero,
        rotateSurface,
        setSurfaceView,
        setSurface78Zone,
        highlightSurfaceZero,
        focusPrimeGalaxy,
        setPrimeGalaxyState,
        setSurfaceTheaterMode,
        triggerSurfaceHeartbeat,
        setSurfaceProbe,
        setSurfaceHistoryYear,
        playSurfaceBeaconPulse,
        setAtmosphere,
        getAtmosphere: () => atmosphere,
        setOrbitMode,
        setIpadPropState,
        setBackgroundIdle,
        pulseBoardFrame,
        replayBoard,
        setPanelOffset,
        home,
        portal,
        setWorldView,
        resize,
        setVisible,
        dispose,
        diagnostics
      };
    } catch (error) {
      report(error);
      dispose();
      throw error;
    }
  };
})();
