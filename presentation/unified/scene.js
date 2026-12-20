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
    onOpenItem = () => {},
    onOpenChapter = () => {},
    onZeroPick = () => {},
    onHover = () => {},
    onVistaChange = () => {},
    onUserNavigate = () => {},
    onFrame = null,
    onError = () => {}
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
    const dynamicMaterials = new Set(), interactiveGroups = [];
    let room, renderer, camera, world, observer, stageFx = null, animation = 0, lastFrame = 0;
    let boardStudy = null, boardRun = null, boardChapters = [];
    let modernRun = null, modernRulerGroup = null, modernCursor = null;
    let mediaScreenGroup = null, shelfGroup = null, legacyPlaquesGroup = null;
    let legacyCursor = null, surface = null;
    let pointer = null, tween = null, chalk = null, boardPulse = null;
    let visible = true, disposed = false, overviewActive = true, yaw = 0, pitch = 0;
    let viewOffsetX = 0, targetViewOffsetX = 0;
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
      if (!lastHoverKey) return;
      lastHoverKey = '';
      if (renderer?.domElement) renderer.domElement.style.cursor = pointer ? 'grabbing' : 'grab';
      onHover(null);
    }

    function fitOverview(immediate = false) {
      const box = new THREE.Box3();
      boards.filter(b => b.visible).forEach(b => box.expandByObject(b));
      if (box.isEmpty()) return;
      const size = box.getSize(vec(0, 0, 0)), center = box.getCenter(vec(0, 0, 0));
      // Panoramic view framing North chalkboards, all 3 front oak benches AND the entire foreground OpenAI desk instrument.
      const portrait = camera.aspect < 0.85;
      const distance = portrait ? 9.4 : 10.15;
      const halfWidth = size.x * 0.56;
      const halfHeight = Math.max(portrait ? 2.55 : 2.35, size.y * 0.75);
      const fov = portrait
        ? Math.max(54, Math.min(70, THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(size.x * 0.42 / (distance * camera.aspect), halfHeight / distance)))))
        : Math.max(50, Math.min(68, THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(halfWidth / (distance * camera.aspect), halfHeight / distance)))));
      const target = portrait ? [center.x, center.y - 0.18, center.z + 0.55] : [center.x, center.y - 0.56, center.z + 0.72];
      const position = portrait ? [center.x, center.y + 0.15, center.z + distance] : [center.x, center.y - 0.2, center.z + distance];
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
        fly([-1.25, 2.28, 7.15], [-3.30, 1.12, 3.15], 50);
      } else if (name === 'surface-proof') {
        overviewActive = false;
        fly([1.65, 2.24, 4.55], [1.45, 1.44, 1.47], 50);
      } else if (name === 'media') {
        overviewActive = false;
        fly([2.35, 2.75, 1.32], [7.52, 2.82, 1.32], 46);
      } else if (name === 'shelf') {
        overviewActive = false;
        fly([2.15, 2.15, 4.90], [7.36, 1.92, 4.90], 48);
      }
      onVistaChange(name);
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
      if (disposed || !renderer) return;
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
        const px = x0 + 64, py = y0 + 38, pw = w - 128, ph = h - 98;
        const sx = v => px + v * pw;
        ctx.fillStyle = 'rgba(232,226,204,0.05)';
        ctx.fillRect(px, py, pw, ph);
        ctx.strokeStyle = '#d7e0cf'; ctx.lineWidth = 2.2;
        ctx.strokeRect(px, py, pw, ph);
        // Vermilion 1/2 critical line (brightened for dark chalkboard contrast)
        ctx.strokeStyle = '#e07b67'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(sx(0.5), py); ctx.lineTo(sx(0.5), py + ph); ctx.stroke();
        ctx.fillStyle = '#f5efdb';
        for (let k = 0; k < 7; k++) {
          ctx.beginPath(); ctx.arc(sx(0.5), py + 24 + k * 30, 6.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.font = 'bold 22px ui-monospace, monospace';
        ctx.fillStyle = '#c5d6c5'; ctx.fillText('0', sx(0) - 6, py + ph + 32);
        ctx.fillStyle = '#e8907d'; ctx.fillText('1/2', sx(0.5) - 18, py + ph + 32);
        ctx.fillStyle = '#c5d6c5'; ctx.fillText('1', sx(1) - 6, py + ph + 32);
        ctx.font = 'bold 21px "PingFang SC", sans-serif';
        ctx.fillStyle = '#f7f2df'; ctx.fillText('ζ(s) = 0 ?', sx(0.08), py + 44);
        ctx.fillStyle = '#e8907d'; ctx.fillText('临界线 Re(s) = 1/2', sx(0.54), py + 44);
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
        const px = x0 + 36, py = y0 + 28, pw = w - 72;
        // Chalk ζ wave header
        ctx.strokeStyle = 'rgba(138,209,187,0.75)'; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i <= 80; i++) {
          const u = i / 80;
          const x = px + u * pw;
          const y = py + 38 + Math.sin(u * 21) * 18 * Math.cos(u * 4.2);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const rows = [
          ['6 章英文讲义', '原作者快照 · 2026-11-23', '#8ad1bb'],
          ['21 幅图 + 3D 曲面', '前 100 个零点高度', '#8ad1bb'],
          ['5 条 Lean 声明', '外部声明 · 本项目未复核', '#e5b86d']
        ];
        rows.forEach(([t, sub, col], i) => {
          const ry = py + 84 + i * 68;
          ctx.strokeStyle = col; ctx.lineWidth = 2.2;
          ctx.strokeRect(px, ry, pw, 54);
          ctx.fillStyle = '#f7f2df'; ctx.font = 'bold 21px "PingFang SC", sans-serif';
          ctx.fillText(t, px + 18, ry + 34);
          ctx.fillStyle = col; ctx.font = '17px "PingFang SC", sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(sub, px + pw - 16, ry + 33);
          ctx.textAlign = 'left';
        });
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
        const px = x0 + 50, py = y0 + 78, pw = w - 100, ph = h - 134;
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px "PingFang SC", sans-serif';
        ctx.fillText(`代回 ζ 的最大剩余值（共 ${run.parameters?.n ?? run.rows.length / 2} 个零点）`, x0 + 36, y0 + 44);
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
          ctx.fillText(`${st.d} 位求根`, bx + barW / 2, py + ph + 34);
          ctx.font = 'bold 20px ui-monospace, monospace';
          ctx.fillStyle = i === 0 ? '#f3cf8e' : '#a8e6d1';
          ctx.fillText(st.label, bx + barW / 2, py + ph - bh - 12);
          ctx.textAlign = 'left';
        });
        ctx.font = '15px "PingFang SC", sans-serif'; ctx.fillStyle = 'rgba(215,224,207,0.68)';
        ctx.fillText('柱子越高 → 剩余值越小 → 算得越准', px + 88, y0 + h - 8);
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
        ctx.font = '18px "PingFang SC", sans-serif'; ctx.fillText('不证明定理', x0 + w / 2, cy + 54);
        ctx.textAlign = 'left';
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px "PingFang SC", sans-serif';
        ctx.fillText('全平面定理', x0 + w - 188, cy - 36);
        ctx.font = '18px "PingFang SC", sans-serif'; ctx.fillStyle = '#e5b86d';
        ctx.fillText('所有无穷个零点', x0 + w - 188, cy + 4);
        ctx.fillText('本地未跑证明检查', x0 + w - 188, cy + 36);
      } else if (key === 'story-continue') {
        const nextN = (run?.parameters?.n ?? 40) + 20;
        const steps = [
          ['1. 导入并 Fork', '保留原记录，得到可写副本'],
          [`2. 改 N = ${nextN}`, '也可以换一组求根精度'],
          ['3. 运行并重建', '把结果写进你自己的副本']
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
        ctx.fillText('看懂直觉与残差', x0 + 48, cy + 32);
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
        ctx.fillText('OpenAI N40 仪台 · 原研究 100 零点尺 · ζ(s) 曲面', px + 4, py + 132);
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
          ['2. 核对严谨档案', '底部切「原研究」或「OpenAI 7/8」'],
          ['3. Fork 亲手续做', 'Open-Science 内改参数复算']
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
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px Georgia, serif';
        ctx.fillText('0', sx(0) - 6, py + ph + 32);
        ctx.fillStyle = '#8ad1bb'; ctx.fillText('1/2 (RH)', sx(0.5) - 44, py + ph + 32);
        ctx.fillStyle = '#e5b86d'; ctx.fillText('7/8', sx(7 / 8) - 18, py + ph + 32);
        ctx.fillStyle = '#f2ebd4'; ctx.fillText('1', sx(1) - 6, py + ph + 32);
        ctx.font = '20px sans-serif'; ctx.fillStyle = '#e5b86d'; ctx.fillText('Re(s) > 7/8', sx(0.60), py + 44);
        ctx.font = '18px sans-serif'; ctx.fillStyle = '#d7e0cf'; ctx.fillText('zero-free claim', sx(0.56), py + 70);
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
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px ui-monospace, monospace';
        ctx.fillText(`N = ${rows.length} stored zeros`, px + 14, py + 26);
        ctx.font = '19px ui-monospace, monospace'; ctx.fillStyle = '#b9cbb8';
        ctx.fillText(`t₁ ≈ ${Number(rows[0].height).toFixed(2)}`, px + 14, py + 56);
        ctx.fillText(`t_${rows.length} ≈ ${maxT.toFixed(2)}`, px + 14, py + 84);
        ctx.fillText('index k', px + pw - 86, py + ph + 32);
      } else if (key === 'precision' && run?.rows?.length) {
        const precs = run.parameters?.precisions || [];
        const stats = precs.map(d => {
          const vals = run.rows.filter(r => r.rootDps === d).map(r => Number(r.evaluationResidual)).filter(v => v > 0);
          const maxV = vals.length ? Math.max(...vals) : 1e-1;
          return { d, maxV, logV: Math.log10(maxV) };
        });
        const px = x0 + 54, py = y0 + 54, pw = w - 108, ph = h - 102;
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 21px ui-monospace, monospace';
        ctx.fillText('max |ζ(ρ)| at 80-dps reeval', px, y0 + 36);
        ctx.strokeStyle = 'rgba(215,224,207,0.35)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(px, py + ph); ctx.lineTo(px + pw, py + ph); ctx.stroke();
        stats.forEach((s, i) => {
          const barW = 148, bx = px + 36 + i * 215;
          const depth = Math.min(1, Math.max(0.14, Math.abs(s.logV) / 68));
          const bh = depth * (ph - 26);
          ctx.fillStyle = i === 0 ? 'rgba(229,184,109,0.78)' : 'rgba(128,204,180,0.82)';
          ctx.fillRect(bx, py + ph - bh, barW, bh);
          ctx.strokeStyle = '#f2ebd4'; ctx.lineWidth = 2; ctx.strokeRect(bx, py + ph - bh, barW, bh);
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 23px ui-monospace, monospace';
          ctx.fillText(`${s.d} dps`, bx + 28, py + ph + 32);
          ctx.font = '19px ui-monospace, monospace';
          ctx.fillText(`~10^${Math.round(s.logV)}`, bx + 26, py + ph - bh - 10);
        });
      } else if (key === 'evidence') {
        const boxes = [
          ['run.json', run ? `N=${run.parameters?.n ?? '—'} · ${run.rows?.length ?? 0} rows` : 'metadata'],
          ['zeros.csv', 'exact decimals + SHA-256'],
          ['presentation.html', 'process drill-down · Lean not-run']
        ];
        boxes.forEach(([title, sub], i) => {
          const bx = x0 + 48, by = y0 + 26 + i * 100, bw = w - 96, bh = 72;
          ctx.strokeStyle = i === 2 ? '#e5b86d' : '#8ad1bb'; ctx.lineWidth = 2.5;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 23px ui-monospace, monospace';
          ctx.fillText(title, bx + 20, by + 32);
          ctx.fillStyle = '#c5d6c5'; ctx.font = '18px sans-serif';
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
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px sans-serif'; ctx.fillText('Finite check', x0 + 48, cy - 38);
        ctx.font = '19px ui-monospace, monospace'; ctx.fillStyle = '#c9dac8';
        ctx.fillText(`N = ${run?.parameters?.n ?? 'finite'}`, x0 + 48, cy + 2);
        ctx.fillText('on σ = 1/2', x0 + 48, cy + 34);
        ctx.fillStyle = '#e5b86d'; ctx.font = 'bold 58px Georgia, serif'; ctx.fillText('⇏', x0 + w / 2 - 26, cy + 20);
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 22px sans-serif'; ctx.fillText('All-zeros proof', x0 + w - 208, cy - 38);
        ctx.font = '19px ui-monospace, monospace'; ctx.fillStyle = '#e5b86d';
        ctx.fillText('∀ρ: Re(ρ)=1/2', x0 + w - 208, cy + 2);
        ctx.fillText('or Re(s)>7/8', x0 + w - 208, cy + 34);
      } else if (key === 'continue') {
        const steps = ['1. Import .science', '2. Fork & Run N′', '3. Re-export v+1'];
        steps.forEach((label, i) => {
          const bx = x0 + 54, by = y0 + 36 + i * 94, bw = w - 108, bh = 64;
          ctx.strokeStyle = i === 1 ? '#e5b86d' : '#8ad1bb'; ctx.lineWidth = 2.5;
          ctx.strokeRect(bx, by, bw, bh);
          ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 25px ui-monospace, monospace';
          ctx.fillText(label, bx + 26, by + 40);
          if (i < 2) {
            ctx.beginPath(); ctx.moveTo(bx + bw / 2, by + bh + 4); ctx.lineTo(bx + bw / 2, by + bh + 26); ctx.stroke();
          }
        });
      } else {
        ctx.strokeStyle = 'rgba(229,184,109,0.55)'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(x0 + w / 2, y0 + h / 2 - 14, 72, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#f2ebd4'; ctx.font = 'bold 54px Georgia, serif'; ctx.textAlign = 'center';
        ctx.fillText(String(index + 1).padStart(2, '0'), x0 + w / 2, y0 + h / 2 + 4);
        ctx.font = '20px ui-monospace, monospace'; ctx.fillStyle = '#b9cbb8';
        ctx.fillText('RESEARCH NARRATIVE', x0 + w / 2, y0 + h - 38);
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
        const foot = chapter.footer || (run ? `运行 ${run.label ?? run.id} · N=${run.parameters?.n ?? '—'} · 30/60 位求根` : `${study.title} · 来源阅读`);
        ctx.fillText(foot.slice(0, 68), 56, 452);
        drawChalkDiagram(ctx, chapter, index, study, run);
      }
      const texture = new THREE.CanvasTexture(canvas);
      texture.flipY = false; texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer?.capabilities?.getMaxAnisotropy?.() || 1);
      const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, metalness: 0 });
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
        board.visible = Boolean(chapter);
        delete board.userData.boardChapterId;
        delete board.userData.boardStudyId;
        if (!chapter) continue;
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
      diagnostics.boardCount = boardChapters.length;
      diagnostics.boardMappings = boardChapters.map((c, i) => {
        const origIdx = study.chapters.findIndex(item => item.id === c.id);
        return { slot: i + 1, chapterId: c.id, originalTexture: legacy && origIdx >= 0 && origIdx < 6 };
      });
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
          title: '原研究 · 100 零点标尺',
          subtitle: `原作者 2026-11-23 · N=${legacyTicks.size}`,
          userData: {
            itemId: mapped.legacyExperiment.id,
            groupKind: 'legacy-exhibit',
            category: 'deliverable',
            label: '旧包 100 零点标尺',
            hint: '点击查看原作者历史数据'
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
          title: 'ζ(s) 复平面曲面',
          subtitle: '原作者模型 · 点击旋转与看图',
          userData: {
            itemId: mapped.galleryDeliverable.id,
            groupKind: 'legacy-exhibit',
            category: 'author',
            label: 'ζ(s) 复平面曲面',
            hint: '点击旋转模型与看 21 幅图'
          }
        });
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

    // Coexisting Foreground Desk Instrument for OpenAI 7/8 Experiment (always present alongside Legacy exhibits!)
    function buildModernInstrument(study, run) {
      if (modernRulerGroup) {
        const idx = interactiveGroups.indexOf(modernRulerGroup);
        if (idx >= 0) interactiveGroups.splice(idx, 1);
        disposeGroup(modernRulerGroup);
        modernRulerGroup = null;
        modernCursor = null;
        modernTicks.clear();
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
      const width = 2.02, ox = -3.28, oy = 1.07, oz = 4.55;
      const itemId = mapped.modernExperiment?.id || `deliverable:experiment:${study.id}`;

      modernRulerGroup = new THREE.Group();
      modernRulerGroup.name = 'Classroom_OpenAI_PrecisionLab';

      // Walnut plinth sitting cleanly on the front-left oak writing surface (y=0.82)
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.26, 0.08, 0.48),
        new THREE.MeshStandardMaterial({ color: 0x4c3a27, roughness: 0.72 })
      );
      plinth.position.set(ox, 0.87, oz);
      plinth.castShadow = true; plinth.receiveShadow = true;
      plinth.userData = { itemId, category: 'ours', label: `OpenAI 7/8 实验仪（${run.parameters.n} 个零点）`, hint: '点击对比 30/60 位精度与残差' };
      modernRulerGroup.add(plinth);

      // Brass end posts & horizontal precision rail
      const brass = new THREE.MeshStandardMaterial({ color: 0xcab072, metalness: 0.58, roughness: 0.38 });
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.22, 12), brass);
        post.position.set(ox + side * (width / 2 + 0.05), 0.99, oz - 0.04);
        post.userData = plinth.userData;
        modernRulerGroup.add(post);
      }
      const rail = new THREE.Mesh(new THREE.BoxGeometry(width + 0.1, 0.024, 0.024), brass);
      rail.position.set(ox, oy, oz - 0.04);
      rail.userData = plinth.userData;
      modernRulerGroup.add(rail);

      const tickMat = new THREE.MeshStandardMaterial({ color: 0x4ea387, roughness: 0.38, metalness: 0.2 });
      for (const row of rows) {
        const tick = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.16, 0.032), tickMat);
        tick.name = `Unified_Zero_${row.index}`;
        tick.position.set(ox - width / 2 + width * (Number(row.height) - first) / (last - first || 1), oy - 0.05, oz - 0.04);
        tick.userData = {
          itemId,
          studyId: study.id,
          zeroIndex: row.index,
          category: 'ours',
          label: `OpenAI ${run.label} · 零点 #${row.index}`,
          hint: '点击对比精度与剩余值'
        };
        modernRulerGroup.add(tick);
        modernTicks.set(row.index, tick);
      }

      modernCursor = new THREE.Mesh(
        new THREE.SphereGeometry(0.062, 18, 12),
        new THREE.MeshStandardMaterial({ color: 0xb65430, roughness: 0.36 })
      );
      modernCursor.name = 'Unified_ZeroCursor';
      modernCursor.userData = plinth.userData;
      modernRulerGroup.add(modernCursor);

      // Physical slanted dark-slate brass nameplate mounted directly on front edge of plinth
      const plaque = createDeskPlaque({
        title: `OpenAI 7/8 · ${run.label}`,
        subtitle: `N=${run.parameters.n} · 30/60 位求根`,
        width: 0.92,
        height: 0.2,
        userData: plinth.userData
      });
      plaque.position.set(ox, 0.96, oz + 0.21);
      plaque.rotation.x = -0.52;
      modernRulerGroup.add(plaque);

      world.add(modernRulerGroup);
      interactiveGroups.push(modernRulerGroup);
      diagnostics.dynamicZeroCount = modernTicks.size;
      selectZero(study.id, 1, false);
      if (stageFx?.state?.active) {
        stageFx.syncMaterials(modernRulerGroup);
        stageFx.bakeShadow();
        syncFxDiagnostics();
      }
    }

    // East-Wall Oak-Framed Cinema Screen positioned cleanly in Bay 1 (z=1.32, clear of East pilaster at z=3.0 and front desks!)
    function buildMediaScreen() {
      mediaScreenGroup = new THREE.Group();
      mediaScreenGroup.name = 'Classroom_EastWall_MediaScreen';
      const x = 7.52, y = 2.86, z = 1.32;
      mediaScreenGroup.position.set(x, y, z);
      mediaScreenGroup.rotation.y = -Math.PI / 2;

      const primary = mapped.mediaItems[0] || null;
      const count = mapped.mediaItems.length;
      const meta = {
        itemId: primary?.id || '__media__',
        groupKind: 'media',
        category: 'ours',
        label: primary ? `东墙放映幕 · ${primary.title}` : '东墙放映幕（待挂载视频资源）',
        hint: count > 1 ? '点击播放 65 秒短片（可切原生讲解）' : '点击自动播放研究短片'
      };

      const frameMat = new THREE.MeshStandardMaterial({ color: 0x523c26, roughness: 0.72 });
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.86, 1.72, 0.09), frameMat);
      frame.castShadow = true; frame.receiveShadow = true;
      frame.userData = meta;
      mediaScreenGroup.add(frame);

      const brassBar = new THREE.Mesh(
        new THREE.BoxGeometry(2.92, 0.045, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xc5a86b, metalness: 0.55, roughness: 0.42 })
      );
      brassBar.position.set(0, 0.88, 0.01);
      brassBar.userData = meta;
      mediaScreenGroup.add(brassBar);

      const sc = document.createElement('canvas');
      sc.width = 1280; sc.height = 720;
      const ctx = sc.getContext('2d');
      const g = ctx.createLinearGradient(0, 0, 1280, 720);
      g.addColorStop(0, '#133128'); g.addColorStop(0.55, '#1a4236'); g.addColorStop(1, '#0e251e');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720);
      ctx.strokeStyle = 'rgba(229,184,109,0.28)'; ctx.lineWidth = 4; ctx.strokeRect(28, 28, 1224, 664);

      ctx.strokeStyle = 'rgba(138,209,187,0.18)'; ctx.lineWidth = 3; ctx.setLineDash([12, 10]);
      ctx.beginPath(); ctx.moveTo(960, 56); ctx.lineTo(960, 664); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(229,184,109,0.15)'; ctx.fillRect(1080, 56, 144, 608);

      ctx.fillStyle = '#e5b86d'; ctx.font = 'bold 24px ui-monospace, monospace';
      ctx.fillText(`CLASSROOM SCREEN · ${count} MOUNTED MEDIA`, 72, 92);

      ctx.strokeStyle = '#e5b86d'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(1020, 360, 66, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(229,184,109,0.18)'; ctx.fill();
      ctx.fillStyle = '#f8f3df';
      ctx.beginPath(); ctx.moveTo(1002, 330); ctx.lineTo(1002, 390); ctx.lineTo(1054, 360); ctx.closePath(); ctx.fill();

      ctx.fillStyle = '#f8f3df'; ctx.font = 'bold 54px Georgia, "Songti SC", serif';
      wrap(ctx, primary ? primary.title : 'Research Film & HTML Videos', 72, 220, 820, 68, 2);

      ctx.fillStyle = '#c8dac9'; ctx.font = '27px -apple-system, BlinkMacSystemFont, sans-serif';
      wrap(ctx, primary?.subtitle || '点击放映幕播放或浏览所有已挂载的研究短片与课程视频。', 72, 388, 810, 42, 3);

      ctx.fillStyle = '#e5b86d'; ctx.font = '24px ui-monospace, monospace';
      const footer = primary?.meta?.duration
        ? `DURATION ${primary.meta.duration} · ${primary.kind === 'native-film' ? 'RESEARCH FILM' : primary.category === 'deliverable' ? 'CLASSROOM VIDEO' : 'REFERENCE VIDEO'}`
        : 'EXTENSIBLE MEDIA MOUNT · HTML VIDEO & COURSE FILM';
      ctx.fillText(footer, 72, 624);

      const tex = new THREE.CanvasTexture(sc);
      tex.colorSpace = THREE.SRGBColorSpace;
      const screenFace = new THREE.Mesh(
        new THREE.PlaneGeometry(2.68, 1.51),
        new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0.05 })
      );
      screenFace.position.set(0, 0, 0.05);
      screenFace.userData = meta;
      mediaScreenGroup.add(screenFace);

      world.add(mediaScreenGroup);
      interactiveGroups.push(mediaScreenGroup);
    }

    // East-Wall Oak Reference Bookshelf framed cleanly in Bay 2 (z=4.90, squarely between pilasters at z=3.0 and z=6.8!).
    // Uses a lower oak credenza base (y=0..1.02) so all open book shelves (y=1.05..2.85) sit cleanly above desk height.
    function buildReferenceShelf() {
      shelfGroup = new THREE.Group();
      shelfGroup.name = 'Classroom_EastWall_ReferenceShelf';
      const x = 7.38, z = 4.90;
      shelfGroup.position.set(x, 0, z);
      shelfGroup.rotation.y = -Math.PI / 2;

      const items = mapped.shelfItems;
      const firstRef = items[0] || null;
      const shelfMeta = {
        itemId: firstRef?.id || '__shelf__',
        groupKind: 'shelf',
        isShelfFrame: true,
        category: 'ours',
        label: `东墙书架与续做（${items.length} 份资料）`,
        hint: '点击看 Fork 续做命令与精选书课'
      };

      const oakMat = new THREE.MeshStandardMaterial({ color: 0x7b5a38, roughness: 0.74 });
      const oakDark = new THREE.MeshStandardMaterial({ color: 0x5c4228, roughness: 0.78 });
      const W = 2.98, H = 2.86, D = 0.36;

      // Solid lower cabinet credenza (y=0..1.02) + upper bookcase back & uprights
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
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(W + 0.1, 0.09, D + 0.05), oakDark);
      cornice.position.set(0, H + 0.03, 0.02); cornice.userData = shelfMeta; shelfGroup.add(cornice);

      // 3 open sunlit display tiers completely above the student desk level (y = 1.04, 1.64, 2.24, top 2.82)
      const shelfYs = [1.04, 1.64, 2.24, 2.82];
      for (const sy of shelfYs) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(W - 0.12, 0.045, D - 0.02), oakMat);
        plank.position.set(0, sy, 0); plank.receiveShadow = true; plank.userData = shelfMeta;
        shelfGroup.add(plank);
      }

      const hCanvas = document.createElement('canvas');
      hCanvas.width = 640; hCanvas.height = 96;
      const hctx = hCanvas.getContext('2d');
      hctx.fillStyle = '#18392f'; hctx.fillRect(0, 0, 640, 96);
      hctx.strokeStyle = '#d4b370'; hctx.lineWidth = 4; hctx.strokeRect(4, 4, 632, 88);
      hctx.fillStyle = '#f5efdb'; hctx.font = 'bold 28px Georgia, "Songti SC", serif';
      hctx.textAlign = 'center';
      hctx.fillText(`指引 · 书目 · 文献知识架（${items.length}）`, 320, 60);
      const hTex = new THREE.CanvasTexture(hCanvas); hTex.colorSpace = THREE.SRGBColorSpace;
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.24), new THREE.MeshStandardMaterial({ map: hTex, roughness: 0.6 }));
      plaque.position.set(0, H + 0.2, 0.07);
      plaque.userData = shelfMeta;
      shelfGroup.add(plaque);

      const palette = {
        guide: [0xb56b2d, 0x9a5422, 0xc37b3b],
        book: [0x2c4969, 0x473c61, 0x28546b],
        literature: [0x8b3e28, 0x6f3020, 0x9c4d32],
        knowledge: [0x215041, 0x2d6653, 0x3b6e58],
        'source-snapshot': [0x3d4f63, 0x5d503a, 0x4b5c54]
      };
      const kindLabels = {
        guide: '指引',
        book: '书籍',
        literature: '文献',
        knowledge: '知识库',
        'source-snapshot': '来源快照'
      };
      const usableRows = [2.27, 1.67, 1.07];
      const perRow = Math.max(6, Math.ceil(items.length / usableRows.length));
      const innerSpan = W - 0.44;
      const step = perRow > 1 ? Math.min(0.28, innerSpan / (perRow - 1)) : 0;
      const baseBw = Math.min(0.105, Math.max(0.055, step * 0.62));
      items.forEach((item, idx) => {
        const row = Math.min(usableRows.length - 1, Math.floor(idx / perRow));
        const col = idx % perRow;
        const colors = palette[item.kind] || [0x3d544c];
        const color = colors[idx % colors.length];
        const bw = baseBw + (idx % 3) * 0.008;
        const bh = 0.35 + ((idx * 7) % 5) * 0.032;
        const bd = 0.24 + (idx % 2) * 0.025;
        const bx = -innerSpan / 2 + col * step;
        const by = usableRows[row] + bh / 2;
        const book = new THREE.Mesh(
          new THREE.BoxGeometry(bw, bh, bd),
          new THREE.MeshStandardMaterial({ color, roughness: 0.78 })
        );
        book.position.set(bx, by, 0.02);
        book.castShadow = true;
        const kindLabel = kindLabels[item.kind] || '参考';
        book.userData = {
          itemId: item.id,
          groupKind: 'shelf',
          category: 'reference',
          label: `${kindLabel} · ${item.title}`,
          hint: '点击打开阅读'
        };
        shelfGroup.add(book);

        const band = new THREE.Mesh(
          new THREE.BoxGeometry(bw + 0.004, 0.018, 0.01),
          new THREE.MeshStandardMaterial({ color: 0xd8ba79, metalness: 0.5, roughness: 0.4 })
        );
        band.position.set(bx, by + bh * 0.26, bd / 2 + 0.02);
        band.userData = book.userData;
        shelfGroup.add(band);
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
        legacyCursor.position.x = tick.position.x;
      } else if (modernCursor) {
        modernCursor.position.copy(tick.position);
        modernCursor.position.y += 0.12;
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
          fly([target.x, target.y + 0.65, target.z + dist], [target.x, target.y, target.z], 50);
        }
      }
    }

    function focusBoard(chapterId) {
      const idx = boardChapters.findIndex(c => c.id === chapterId);
      if (idx < 0 || !boards[idx]) return;
      clearBoardPulse();
      diagnostics.chapterId = chapterId;
      overviewActive = false;
      const p = boards[idx].getWorldPosition(vec(0, 0, 0));
      fly([p.x, p.y, 4.45], [p.x, p.y, p.z], 50);
    }

    function focusItem(item) {
      if (!item) return;
      if (item.kind === 'study-narrative') {
        overviewActive = false;
        fly([0, 3.05, 7.6], [0, 3.05, -0.13], 52);
        onVistaChange('');
      } else if (item.kind === 'experiment' && item.meta?.studyKind === 'legacy') {
        overviewActive = false;
        fly([-3.1, 2.08, 3.85], [-3.42, 1.32, 1.48], 50);
        onVistaChange('labs');
      } else if (item.kind === 'experiment' && item.meta?.studyKind === 'zero-precision') {
        overviewActive = false;
        fly([-2.9, 1.85, 6.75], [-3.28, 1.0, 4.55], 50);
        onVistaChange('labs');
      } else if (item.kind === 'gallery') {
        overviewActive = false;
        fly([0.65, 2.15, 3.55], [0.05, 1.42, 1.47], 50);
        onVistaChange('');
      } else if (item.kind === 'proof-reader' || item.kind === 'document') {
        overviewActive = false;
        fly([3.75, 2.02, 3.65], [3.65, 1.46, 1.47], 50);
        onVistaChange('');
      } else if (['native-film', 'html-video', 'course-video'].includes(item.kind)) {
        focusVista('media');
      } else if (['guide', 'book', 'literature', 'knowledge', 'source-snapshot'].includes(item.kind)) {
        focusVista('shelf');
      }
    }

    function rotateSurface() {
      if (!surface) return;
      surface.rotation.y += Math.PI / 6;
      diagnostics.surfaceTurns++;
      overviewActive = false;
      fly([0.75, 2.15, 3.25], [0, 1.42, 1.47], 50);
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
      const list = [...boards.filter(b => b.visible), ...legacyExhibits.filter(n => n.isMesh && n.visible)];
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
        return { key: 'legacy-zero:' + idx, category: 'author', label: `旧包 100 零点尺 · #${idx}`, hint: '点击查看原作者零点数据' };
      }
      const n = obj.name || '';
      if (n.includes('Surface')) return { key: 'legacy-surface', category: 'author', label: 'ζ(s) 复平面曲面', hint: '点击旋转模型与看 21 幅图' };
      if (n.includes('Terminal') || n.includes('Sources') || n.includes('Monitor')) return { key: 'legacy-docs', category: 'author', label: '5 条 Lean 声明与研究报告', hint: '点击查看阅读器（外部声明，未复核）' };
      if (n.includes('Ruler') || n.includes('Zero')) return { key: 'legacy-ruler', category: 'author', label: '旧包 100 零点标尺', hint: '点击查看原作者零点数据' };
      return null;
    }

    function probeHover(clientX, clientY) {
      if (!visible || pointer) return;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return;
      raycaster.setFromCamera({ x: (clientX - rect.left) / rect.width * 2 - 1, y: 1 - (clientY - rect.top) / rect.height * 2 }, camera);
      const hit = raycaster.intersectObjects(interactiveTargets(), false)[0];
      const info = describeHit(hit?.object);
      const key = info?.key || '';
      renderer.domElement.style.cursor = info ? 'pointer' : 'grab';
      if (key === lastHoverKey && !info) return;
      lastHoverKey = key;
      onHover(info ? { ...info, clientX, clientY } : null);
    }

    function pick(x, y) {
      if (!visible) return;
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
      if (!visible) return;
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
          angles();
        }
      }
      if (keys.size) {
        tween = null;
        overviewActive = false;
        angles();
        yaw += ((keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0)) * dt * 1.3;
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
      const applyIdle = Boolean(stageFx?.state?.active && fxApi && !tween && !pointer && !keys.size && !reduced);
      if (applyIdle) {
        const ofs = fxApi.evalIdleOffset(time * 0.001, false);
        savedCamPos.copy(camera.position);
        camera.position.set(savedCamPos.x + ofs.x, savedCamPos.y + ofs.y, savedCamPos.z + ofs.z);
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

    function projectWorldPoints(points) {
      if (disposed || !camera || !renderer) return [];
      const rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) return [];
      camera.updateMatrixWorld();
      return (points || []).map(pt => {
        const v = new THREE.Vector3(pt.pos[0], pt.pos[1], pt.pos[2]).project(camera);
        const inside = v.z >= -1 && v.z <= 1 && v.x >= -1.04 && v.x <= 1.04 && v.y >= -1.04 && v.y <= 1.04;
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
      if (!visible) { keys.clear(); pointer = null; clearHover(); }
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
        geoms.forEach(g => g.dispose());
      }
      renderer?.dispose();
      renderer?.domElement.remove();
      diagnostics.rendererCount = 0;
    }

    try {
      if (typeof THREE === 'undefined' || typeof GLTFLoader === 'undefined') throw new Error('Embedded 3D library is unavailable');
      world = new THREE.Scene();
      world.background = new THREE.Color(0xe3dfd2);
      camera = new THREE.PerspectiveCamera(52, 1, 0.08, 75);
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: requestedQuality === 'standard' ? 'low-power' : 'default'
      });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      element.append(renderer.domElement);

      const canvas = renderer.domElement;
      canvas.tabIndex = 0;
      canvas.setAttribute('aria-label', '全屏研究教室：拖动环顾，WASD 移动，点击黑板、实验台、曲面、放映幕或文献书架打开资源');
      canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;cursor:grab';

      const hemi = new THREE.HemisphereLight(0xfff2d7, 0xa0a89b, 1.8);
      world.add(hemi);
      const sun = new THREE.DirectionalLight(0xffedd0, 1.72);
      sun.position.set(-6.8, 7.1, 5.5); sun.target.position.set(1, 1.2, 2);
      sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536);
      Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -9, near: 0.5, far: 32 });
      sun.shadow.normalBias = 0.018; sun.shadow.bias = -0.00025;
      world.add(sun, sun.target);
      const fill = new THREE.DirectionalLight(0xdde8fc, 0.8);
      fill.position.set(4.5, 4.2, 7.5);
      world.add(fill);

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
      room = (await new Promise((resolve, reject) => loader.parse(bytes.buffer, '', resolve, reject))).scene;
      world.add(room);
      room.traverse(node => {
        if (!node.isMesh) return;
        node.receiveShadow = true;
        node.castShadow = !/Pendant|Ceiling|ceiling|wall|Terrazzo|Diffuse|glazing|Board_|Window.light/i.test(node.name);
        if (/^(Exhibit_|Ruler post|Monitor stem)/.test(node.name)) {
          node.visible = true; // Whole-project coexisting room: legacy exhibits remain mounted!
          legacyExhibits.push(node);
        }
        if (/^Exhibit_Zero_\d+$/.test(node.name)) legacyTicks.set(Number(node.name.split('_').at(-1)), node);
      });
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

      // Mount coexisting OpenAI precision instrument, East-wall Cinema Screen, and East-wall Reference Bookshelf!
      const modernStudy = data.studies.find(s => s.kind === 'zero-precision');
      if (modernStudy) {
        const defRun = (modernStudy.runs || []).find(r => r.id === modernStudy.defaultRunId) || (modernStudy.runs || []).at(-1);
        buildModernInstrument(modernStudy, defRun);
      }
      buildLegacyPlaques();
      buildMediaScreen();
      buildReferenceShelf();

      // Default boards (use initialBoardDeck when supplied to avoid redundant initial texture draws)
      const initDeck = initialBoardDeck || data.studies[0];
      const initRun = (initDeck.kind === 'intro' || initDeck.kind === 'section-deck') ? null : ((initDeck.runs || []).find(r => r.id === initDeck.defaultRunId) || (initDeck.runs || []).at(-1) || null);
      setBoardDeck(initDeck, initRun, initDeck.chapters.slice(0, 6));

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
          stageFx.syncMaterials(world);
          stageFx.bakeShadow();
        }
      } else {
        diagnostics.fallbackReason = 'module-unavailable';
      }
      syncFxDiagnostics();

      fitOverview(true);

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
          yaw += dx * 0.004;
          pitch = THREE.MathUtils.clamp(pitch + dy * 0.004, -1.05, 1.05);
          look();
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
        e.preventDefault(); tween = null; overviewActive = false; onUserNavigate('wheel'); angles();
        move(-Math.sign(e.deltaY) * 0.42, 0);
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
      animation = requestAnimationFrame(tick);

      return {
        setBoardDeck,
        updateModernRun: (study, run) => buildModernInstrument(study, run),
        focusBoard,
        focusItem,
        focusVista,
        focusEastWall,
        focusSurfaceAndBoard,
        projectWorldPoints,
        isOverview: () => overviewActive,
        selectZero,
        rotateSurface,
        pulseBoardFrame,
        replayBoard,
        setPanelOffset,
        home,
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
