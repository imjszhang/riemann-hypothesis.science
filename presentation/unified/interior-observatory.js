/* 天文台：后来的人怎样找到更多的灯？
 * Only space, light, exhibits, camera poses and copy live here. Renderer, input, UI, sound and release belong to
 * interior-shell.js. The 100 lamp heights come from the project's own zero table, never from constants or random. */
(() => {
  'use strict';
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const mix = (a, b, t) => a + (b - a) * t;
  const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const R = 8.5, WALL_H = 10.0, DOME_H = 8.5, DOOR_W = 2.0, DOOR_H = 4.2, DOOR_Z = 8.5;
  /* The dome slit runs straight down through the wall to the floor: one tall window on the -z side. */
  const SLIT_HALF = 0.16, WIN_HALF = 0.30, PIVOT_Y = 4.05, PIVOT_Z = -1.25;
  /* Outside the window the lamp string climbs a straight red line from the window threshold (z = -R, y = 0):
   * y = u with z = -R - u (45°). Each lamp sits where the sight ray at its own elevation meets that line. */
  const LINE_U0 = 5.5, LINE_U1 = 16.0, LINE_UE = 20.0;
  const ALT_MIN = Math.atan((LINE_U0 - PIVOT_Y) / (R - Math.abs(PIVOT_Z) + LINE_U0));
  const ALT_MAX = Math.atan((LINE_U1 - PIVOT_Y) / (R - Math.abs(PIVOT_Z) + LINE_U1));
  const AZ_MAX = 0.18, PUSH_STOP = 0.23, GESTURE_Y = 26, WHEEL_PAUSE = 320, KEY_PAUSE = 320;

  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function makeBrass(THREE, color = 0xc08a3e, rough = 0.28, metal = 0.92, map = null) {
    return new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough, roughnessMap: map, map: null, envMapIntensity: 0.9 });
  }
  function makeCanvas(THREE, w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    return { canvas: c, texture: t, redraw: fn => { g.clearRect(0, 0, w, h); fn(g, w, h); t.needsUpdate = true; } };
  }
  function radialTexture(THREE, stops) {
    return makeCanvas(THREE, 256, 256, (g, w, h) => {
      const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      for (const [p, c] of stops) r.addColorStop(p, c);
      g.fillStyle = r; g.fillRect(0, 0, w, h);
    }).texture;
  }
  function gearGeometry(THREE, r, teeth = 14, depth = 0.12, hole = 0.16) {
    const shape = new THREE.Shape();
    for (let i = 0; i < teeth * 2; i++) {
      const a = (i / (teeth * 2)) * TAU, rr = i % 2 ? r * 0.86 : r;
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
    }
    shape.closePath();
    const holePath = new THREE.Path(); holePath.absarc(0, 0, hole, 0, TAU, true); shape.holes.push(holePath);
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
    g.translate(0, 0, -depth / 2); return g;
  }
  function disposeTree(THREE, root, extra = []) {
    const geos = new Set(), mats = new Set(), texs = new Set();
    root.traverse(o => {
      if (o.geometry) geos.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (!m) continue;
        mats.add(m);
        for (const v of Object.values(m)) if (v?.isTexture) texs.add(v);
      }
    });
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
    for (const g of geos) g.dispose();
    for (const x of extra) { try { x?.dispose?.(); } catch {} }
  }

  function create(ctx) {
    const { THREE, renderer, zeros = [], precision = [], services = {}, store, sound = () => {}, reducedMotion = () => false } = ctx;
    if (!THREE) throw new Error('THREE unavailable');
    if (!zeros.length) throw new Error('Observatory needs the zero table');
    const gammas = zeros.map(z => Number(z.gamma ?? z[1])).filter(Number.isFinite);
    if (gammas.length < 3) throw new Error('Observatory needs the hundred zeros');
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a12);
    scene.fog = new THREE.FogExp2(0x070b12, 0.012);
    const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 180);
    const disposeList = [], updateFns = [];
    const raycaster = new THREE.Raycaster();
    const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), camLook = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
    const rnd = rng(1859);

    // ── environment and materials ────────────────────────────────────────────────────────────────
    const envTex = makeCanvas(THREE, 512, 256, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#182b4c'); grd.addColorStop(0.38, '#3a5278'); grd.addColorStop(0.55, '#8a6848');
      grd.addColorStop(0.72, '#352a22'); grd.addColorStop(1, '#100d0b');
      g.fillStyle = grd; g.fillRect(0, 0, w, h);
      const warm = g.createRadialGradient(w * 0.72, h * 0.58, 0, w * 0.72, h * 0.58, w * 0.28);
      warm.addColorStop(0, 'rgba(255,190,110,.95)'); warm.addColorStop(1, 'rgba(255,176,92,0)');
      g.fillStyle = warm; g.fillRect(0, 0, w, h);
      const cold = g.createRadialGradient(w * 0.28, h * 0.2, 0, w * 0.28, h * 0.2, w * 0.3);
      cold.addColorStop(0, 'rgba(170,205,255,.95)'); cold.addColorStop(1, 'rgba(140,178,255,0)');
      g.fillStyle = cold; g.fillRect(0, 0, w, h);
    });
    envTex.texture.mapping = THREE.EquirectangularReflectionMapping;
    let envRT = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envRT = pmrem.fromEquirectangular(envTex.texture);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.9;
      pmrem.dispose();
    } catch { scene.environment = envTex.texture; }
    disposeList.push(envRT, envTex.texture);

    const brassRough = makeCanvas(THREE, 256, 256, (g, w, h) => {
      g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) {
        const y = rnd() * h, x = rnd() * w, l = 20 + rnd() * 120;
        g.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.08)';
        g.lineWidth = 0.5 + rnd(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + (rnd() - 0.5) * 2); g.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const x = rnd() * w, y = rnd() * h, r = 14 + rnd() * 34;
        const sm = g.createRadialGradient(x, y, 0, x, y, r);
        sm.addColorStop(0, 'rgba(40,40,40,.22)'); sm.addColorStop(1, 'rgba(40,40,40,0)');
        g.fillStyle = sm; g.beginPath(); g.ellipse(x, y, r * 1.2, r * 0.75, rnd() * 3, 0, TAU); g.fill();
      }
    });
    brassRough.texture.wrapS = brassRough.texture.wrapT = THREE.RepeatWrapping;
    disposeList.push(brassRough.texture);

    const mat = {
      plaster: new THREE.MeshStandardMaterial({ color: 0x3a4450, roughness: 0.9, metalness: 0.03, side: THREE.BackSide }),
      dome: new THREE.MeshStandardMaterial({ color: 0x34486b, roughness: 0.8, metalness: 0.08, emissive: 0x0c1424, emissiveIntensity: 0.5, side: THREE.BackSide }),
      floor: new THREE.MeshStandardMaterial({ color: 0x362a20, roughness: 0.52, metalness: 0.14 }),
      wood: new THREE.MeshStandardMaterial({ color: 0x453226, roughness: 0.58, metalness: 0.05 }),
      darkWood: new THREE.MeshStandardMaterial({ color: 0x2a1e17, roughness: 0.68, metalness: 0.04 }),
      stone: new THREE.MeshStandardMaterial({ color: 0x51555b, roughness: 0.8, metalness: 0.04 }),
      brass: makeBrass(THREE, 0xd6a557, 0.25, 0.88, brassRough.texture),
      brassDark: makeBrass(THREE, 0xa47a3b, 0.34, 0.86, brassRough.texture),
      brassLight: makeBrass(THREE, 0xf0c67a, 0.2, 0.9, brassRough.texture),
      iron: new THREE.MeshStandardMaterial({ color: 0x14181d, roughness: 0.62, metalness: 0.72 }),
      wool: new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.97, metalness: 0 }),
      paper: new THREE.MeshStandardMaterial({ color: 0xe6dcc2, roughness: 0.9, metalness: 0 }),
      tea: new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.25, metalness: 0.05 }),
      red: new THREE.MeshBasicMaterial({ color: 0xff4d2c, toneMapped: false }),
      redSoft: new THREE.MeshBasicMaterial({ color: 0xff4d2c, transparent: true, opacity: 0.25, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }),
      redBright: new THREE.MeshBasicMaterial({ color: 0xff5a2a, toneMapped: false }),
      redGlow: new THREE.MeshBasicMaterial({ color: 0xff5228, transparent: true, opacity: 0.42, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }),
      warm: new THREE.MeshBasicMaterial({ color: 0xffd596, toneMapped: false }),
      cold: new THREE.MeshBasicMaterial({ color: 0xb8cfff, toneMapped: false }),
      black: new THREE.MeshBasicMaterial({ color: 0x050608 })
    };

    // ── lights ──────────────────────────────────────────────────────────────────────────────────
    scene.add(new THREE.HemisphereLight(0x53688e, 0x2a1d13, 0.72));
    scene.add(new THREE.AmbientLight(0x334566, 0.42));
    const moon = new THREE.DirectionalLight(0xb8ceff, 3.4);
    moon.position.set(0, 22, -12); moon.target.position.set(0, 3, -1.5);
    moon.castShadow = true; moon.shadow.mapSize.set(1024, 1024);
    Object.assign(moon.shadow.camera, { left: -11, right: 11, top: 12, bottom: -7, near: 2, far: 45 });
    moon.shadow.normalBias = 0.03; moon.shadow.bias = -0.0003;
    scene.add(moon, moon.target);
    const moonFill = new THREE.PointLight(0x9dbcff, 11, 24, 1.5);
    moonFill.position.set(0, 11, -5.5); scene.add(moonFill);
    const deskLamp = new THREE.PointLight(0xffb56c, 13, 13, 1.6);
    deskLamp.position.set(4.1, 1.65, 1.7); deskLamp.castShadow = true; deskLamp.shadow.mapSize.set(512, 512);
    scene.add(deskLamp);
    const baseLamp = new THREE.PointLight(0xffa657, 8, 10, 1.7);
    baseLamp.position.set(-2.6, 2.2, 0.8); scene.add(baseLamp);
    const rimLamp = new THREE.PointLight(0x6f8dff, 3.5, 18, 1.7);
    rimLamp.position.set(-4.5, 7.5, -3.5); scene.add(rimLamp);
    const domeLight = new THREE.PointLight(0x7898ff, 7, 22, 1.5);
    domeLight.position.set(0, 13.5, -1.5); scene.add(domeLight);

    // ── room shell ──────────────────────────────────────────────────────────────────────────────
    const room = new THREE.Group(); scene.add(room);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 72), mat.floor);
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; room.add(floor);
    // inlaid brass rings
    for (const [r, t] of [[2.7, 0.035], [5.9, 0.028], [8.1, 0.03]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - t, r + t, 96), mat.brassDark);
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.012; room.add(ring);
    }
    // red line from the telescope base to the tall window (anchored at the base so it can light up from there)
    const floorLen = R - Math.abs(PIVOT_Z);
    const redGeo = new THREE.PlaneGeometry(0.15, floorLen); redGeo.translate(0, floorLen / 2, 0);
    const redLine = new THREE.Mesh(redGeo, mat.redBright);
    redLine.rotation.x = -Math.PI / 2; redLine.position.set(0, 0.036, PIVOT_Z); room.add(redLine);
    const redGlowGeo = new THREE.PlaneGeometry(0.86, floorLen); redGlowGeo.translate(0, floorLen / 2, 0);
    const redGlow = new THREE.Mesh(redGlowGeo, mat.redGlow);
    redGlow.rotation.x = -Math.PI / 2; redGlow.position.set(0, 0.03, PIVOT_Z); room.add(redGlow);
    // wall with a door gap at +z and a tall window gap at -z (CylinderGeometry theta 0 is +z)
    const gapHalf = Math.asin((DOOR_W * 0.5) / R) + 0.02;
    const wallSegs = [[gapHalf, Math.PI - WIN_HALF - gapHalf], [Math.PI + WIN_HALF, TAU - gapHalf - (Math.PI + WIN_HALF)]];
    for (const [start, len] of wallSegs) {
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WALL_H, 64, 1, true, start, len), mat.plaster);
      wall.position.y = WALL_H / 2; wall.receiveShadow = true; room.add(wall);
      const wainscot = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.09, R - 0.09, 2.25, 64, 1, true, start, len), mat.wood);
      wainscot.position.y = 1.125; wainscot.receiveShadow = true; room.add(wainscot);
    }
    // pilasters, cornice and a gallery band give the dark room its height and scale
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU, rr = R - 0.16;
      if (Math.abs(Math.sin(a)) < 0.2 && Math.cos(a) > 0.8) continue;
      if (Math.abs(a - Math.PI) < 0.36) continue; // the tall window cuts through the wall here
      const pil = new THREE.Mesh(new THREE.BoxGeometry(0.42, WALL_H - 0.4, 0.3), mat.stone);
      pil.position.set(Math.sin(a) * rr, WALL_H / 2, Math.cos(a) * rr); pil.rotation.y = a; room.add(pil);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.42), mat.brassDark);
      cap.position.set(Math.sin(a) * (rr - 0.02), WALL_H - 0.55, Math.cos(a) * (rr - 0.02)); cap.rotation.y = a; room.add(cap);
    }
    for (const y of [2.55, 6.1, 9.55]) {
      const bandGeo = new THREE.TorusGeometry(R - 0.14, 0.11, 8, 80, TAU - 2 * gapHalf);
      bandGeo.rotateX(Math.PI / 2); bandGeo.rotateY(3 * Math.PI / 2 - gapHalf);
      const band = new THREE.Mesh(bandGeo, y === 6.1 ? mat.brassDark : mat.stone);
      band.position.y = y; room.add(band);
    }
    // wall patch above the door
    const doorPatch = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.45, WALL_H - DOOR_H, 0.35), mat.stone);
    doorPatch.position.set(0, DOOR_H + (WALL_H - DOOR_H) / 2, R - 0.17); room.add(doorPatch);
    for (const sd of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.32, DOOR_H + 0.5, 0.45), mat.stone);
      jamb.position.set(sd * (DOOR_W / 2 + 0.14), (DOOR_H + 0.5) / 2, R - 0.2); room.add(jamb);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W + 0.75, 0.28, 0.5), mat.stone);
    lintel.position.set(0, DOOR_H + 0.14, R - 0.2); room.add(lintel);
    const doorGlow = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, DOOR_H), new THREE.MeshBasicMaterial({ color: 0xffb56a, transparent: true, opacity: 0.16, toneMapped: false, depthWrite: false }));
    doorGlow.position.set(0, DOOR_H / 2, R + 0.25); room.add(doorGlow);

    // dome with a slit on the -z side; rotation -90° maps the default -x gap to -z
    const slitHalf = 0.16;
    const domeGeo = new THREE.SphereGeometry(R, 64, 28, slitHalf, TAU - slitHalf * 2, 0, Math.PI / 2);
    const dome = new THREE.Mesh(domeGeo, mat.dome);
    dome.position.y = WALL_H; dome.rotation.y = -Math.PI / 2; dome.receiveShadow = true; room.add(dome);
    const domeBand = new THREE.Mesh(new THREE.TorusGeometry(R, 0.1, 8, 72), mat.brassDark);
    domeBand.rotation.x = Math.PI / 2; domeBand.position.y = WALL_H; room.add(domeBand);
    // ribs
    for (let i = 0; i < 16; i++) {
      const phi = -Math.PI / 2 + Math.PI + (i / 16) * TAU;
      if (Math.abs(((phi + Math.PI / 2) % TAU) - 0) < 0.2 || Math.abs(((phi + Math.PI / 2) % TAU) - TAU) < 0.2) continue;
      const pts = [];
      for (let k = 0; k <= 14; k++) { const th = (k / 14) * Math.PI / 2, rr = R - 0.06; pts.push(new THREE.Vector3(Math.cos(phi) * Math.cos(th) * rr, WALL_H + Math.sin(th) * rr, Math.sin(phi) * Math.cos(th) * rr)); }
      const curve = new THREE.CatmullRomCurve3(pts);
      const rib = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.045, 5, false), mat.brassDark); room.add(rib);
    }
    // slit edges, continued straight down the wall as the tall window frame
    for (const sd of [-1, 1]) {
      const phi = -Math.PI / 2 + sd * slitHalf;
      const pts = [];
      for (let k = 0; k <= 18; k++) { const th = 0.02 + (k / 18) * (Math.PI / 2 - 0.02), rr = R - 0.035; pts.push(new THREE.Vector3(Math.cos(phi) * Math.cos(th) * rr, WALL_H + Math.sin(th) * rr, Math.sin(phi) * Math.cos(th) * rr)); }
      const curve = new THREE.CatmullRomCurve3(pts);
      const edge = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.06, 6, false), mat.brassLight); room.add(edge);
      const a = Math.PI + sd * WIN_HALF, rr = R - 0.04;
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.14, WALL_H, 0.18), mat.brassDark);
      jamb.position.set(Math.sin(a) * rr, WALL_H / 2, Math.cos(a) * rr); jamb.rotation.y = a; room.add(jamb);
      const inner = new THREE.Mesh(new THREE.BoxGeometry(0.045, WALL_H, 0.06), mat.brassLight);
      inner.position.set(Math.sin(a) * (rr - 0.06), WALL_H / 2, Math.cos(a) * (rr - 0.06)); inner.rotation.y = a; room.add(inner);
    }
    // moonlight shaft from the slit (soft additive planes)
    const shaftTex = radialTexture(THREE, [[0, 'rgba(170,200,255,.45)'], [0.45, 'rgba(130,165,255,.18)'], [1, 'rgba(90,120,220,0)']]);
    const shaftMat = new THREE.MeshBasicMaterial({ map: shaftTex, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 13.5), shaftMat);
    shaft.position.set(0, 8.2, -3.6); shaft.rotation.set(-0.42, 0, 0); shaft.renderOrder = 2; room.add(shaft);
    disposeList.push(shaftTex, shaftMat);

    // door inside trim
    const doorArch = new THREE.Mesh(new THREE.TorusGeometry(DOOR_W / 2, 0.07, 8, 32, Math.PI), mat.brassDark);
    doorArch.position.set(0, DOOR_H - DOOR_W / 2, R - 0.38); room.add(doorArch);

    // stairs along the back-left wall (scale and age)
    const stairs = new THREE.Group(); room.add(stairs);
    for (let i = 0; i < 9; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 0.42), mat.stone);
      const a = -2.45 + i * 0.055, rr = R - 1.25;
      step.position.set(Math.sin(a) * rr, 0.25 + i * 0.22, Math.cos(a) * rr);
      step.rotation.y = a + Math.PI / 2; step.castShadow = true; step.receiveShadow = true; stairs.add(step);
    }
    for (let i = 0; i < 9; i++) {
      const a = -2.45 + i * 0.055, rr = R - 0.72;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 8), mat.brassDark);
      post.position.set(Math.sin(a) * rr, 0.72 + i * 0.22, Math.cos(a) * rr); stairs.add(post);
    }
    const railPts = [];
    for (let i = 0; i < 9; i++) { const a = -2.45 + i * 0.055, rr = R - 0.72; railPts.push(new THREE.Vector3(Math.sin(a) * rr, 1.22 + i * 0.22, Math.cos(a) * rr)); }
    const stairRail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railPts), 28, 0.035, 6, false), mat.brassDark); stairs.add(stairRail);

    // ── the telescope: rail bed, carriage, yoke, tube, gears, wheel, readout ──────────────────────
    const scope = new THREE.Group(); scope.position.set(0, 0, PIVOT_Z); scene.add(scope);
    // two rails with sleepers under each rail and wheels: the base is plainly mounted on a track
    for (const sd of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 7.8), mat.brassDark);
      rail.position.set(sd * 0.78, 0.14, -3.05); rail.castShadow = true; rail.receiveShadow = true; scope.add(rail);
      const top = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 7.8), mat.brassLight);
      top.position.set(sd * 0.78, 0.225, -3.05); scope.add(top);
      for (let i = 0; i < 15; i++) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.26), mat.darkWood);
        tie.position.set(sd * 0.78, 0.04, -7.6 + i * 0.54); tie.receiveShadow = true; scope.add(tie);
      }
      for (let i = 0; i < 17; i++) { const tick = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.035, 0.04), mat.brass); tick.position.set(sd * 0.78, 0.25, 0.4 - i * 0.44); scope.add(tick); }
    }
    // carriage under the pedestal, four wheels on the rails
    const carriage = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 2.0), mat.iron);
    carriage.position.set(0, 0.31, 0); carriage.castShadow = true; carriage.receiveShadow = true; scope.add(carriage);
    const carriageTrim = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.06, 2.12), mat.brass);
    carriageTrim.position.set(0, 0.42, 0); scope.add(carriageTrim);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const wheelMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.12, 18), mat.brassDark);
      wheelMesh.rotation.z = Math.PI / 2; wheelMesh.position.set(sx * 0.78, 0.27, sz * 0.68); wheelMesh.castShadow = true; scope.add(wheelMesh);
      const hubMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), mat.brass);
      hubMesh.rotation.z = Math.PI / 2; hubMesh.position.set(sx * 0.78, 0.27, sz * 0.68); scope.add(hubMesh);
    }
    // fixed brass stop blocks on the carriage; the rotating lug meets one when the mount is pushed sideways
    for (const sd of [-1, 1]) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.2), mat.brassLight);
      block.position.set(sd * 1.16, 0.64, 0.11); block.castShadow = true; scope.add(block);
    }
    // the rotating mount: pedestal, yoke, telescope, gears, wheel, arc and readout all turn together
    const azGroup = new THREE.Group(); scope.add(azGroup);
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.86, 2.96, 24), mat.brassDark);
    pedestal.position.y = 1.87; pedestal.castShadow = true; azGroup.add(pedestal);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.085, 8, 32), mat.brass); collar.rotation.x = Math.PI / 2; collar.position.y = 3.35; azGroup.add(collar);
    for (const sd of [-1, 1]) {
      const lug = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.16), mat.brass);
      lug.position.set(sd * 0.98, 0.64, 0.3); azGroup.add(lug);
    }
    for (const sd of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.25, 0.34), mat.brassDark);
      arm.position.set(sd * 0.78, 3.78, 0); arm.castShadow = true; azGroup.add(arm);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16), mat.brass);
      cap.rotation.z = Math.PI / 2; cap.position.set(sd * 0.95, 4.05, 0); azGroup.add(cap);
    }
    const altGroup = new THREE.Group(); altGroup.position.set(0, PIVOT_Y, 0); azGroup.add(altGroup);
    const tubeGeo = new THREE.CylinderGeometry(0.46, 0.58, 9.2, 40, 1, false); tubeGeo.rotateX(Math.PI / 2);
    const tube = new THREE.Mesh(tubeGeo, mat.brass); tube.position.z = 2.9; tube.castShadow = true; altGroup.add(tube);
    for (const z of [-1.3, 0.4, 2.3, 4.4, 6.6, 7.45]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.5 + (z + 1.5) * 0.008, 0.055, 8, 40), mat.brassLight);
      band.position.z = z; band.castShadow = true; altGroup.add(band);
    }
    const lensMat = new THREE.MeshBasicMaterial({ color: 0xbfd6ff, transparent: true, opacity: 0.32, toneMapped: false });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.43, 40), lensMat);
    lens.position.z = 7.52; altGroup.add(lens);
    const lensRim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.06, 8, 40), mat.brassLight); lensRim.position.z = 7.5; altGroup.add(lensRim);
    const rearBand = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.06, 8, 40), mat.brassLight); rearBand.position.z = -1.68; altGroup.add(rearBand);
    const rearCap = new THREE.Mesh(new THREE.CircleGeometry(0.47, 40), new THREE.MeshStandardMaterial({ color: 0x11161d, roughness: 0.35, metalness: 0.5 }));
    rearCap.position.z = -1.72; rearCap.rotation.y = Math.PI; altGroup.add(rearCap);
    const eyeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.72, 20), mat.brassDark); eyeTube.rotation.x = Math.PI / 2; eyeTube.position.z = -1.9; altGroup.add(eyeTube);
    const eyeLens = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), mat.black); eyeLens.position.z = -2.27; eyeLens.rotation.y = Math.PI; altGroup.add(eyeLens);
    const finder = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.3, 16), mat.brassDark);
    finder.rotation.x = Math.PI / 2; finder.position.set(0.72, 0.25, 3.7); altGroup.add(finder);
    for (const z of [2.8, 4.6]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.08), mat.brass); post.position.set(0.56, 0.12, z); altGroup.add(post); }
    const counter = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.55, 24), mat.iron); counter.rotation.x = Math.PI / 2; counter.position.z = -1.0; altGroup.add(counter);
    const counterBand = new THREE.Mesh(new THREE.TorusGeometry(0.57, 0.04, 8, 28), mat.brass); counterBand.position.z = -1.0; altGroup.add(counterBand);
    // gears near the pedestal
    const gearGroup = new THREE.Group(); gearGroup.position.set(1.15, 1.35, 0.25); azGroup.add(gearGroup);
    const gearMat = mat.brassDark;
    const g1 = new THREE.Mesh(gearGeometry(THREE, 0.46, 18, 0.14, 0.12), gearMat); g1.rotation.y = Math.PI / 2; gearGroup.add(g1);
    const g2 = new THREE.Mesh(gearGeometry(THREE, 0.3, 12, 0.12, 0.08), mat.brass); g2.rotation.y = Math.PI / 2; g2.position.set(0.02, -0.52, 0.34); gearGroup.add(g2);
    const g3 = new THREE.Mesh(gearGeometry(THREE, 0.22, 10, 0.1, 0.06), mat.brass); g3.rotation.y = Math.PI / 2; g3.position.set(0.02, 0.5, -0.32); gearGroup.add(g3);
    // handwheel
    const wheel = new THREE.Group(); wheel.position.set(1.45, 2.2, 0.45); wheel.rotation.y = -0.3; azGroup.add(wheel);
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 10, 40), mat.brassLight); wheel.add(wheelRim);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, sp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 8), mat.brassDark); sp.rotation.z = a; wheel.add(sp); }
    const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 16), mat.brass); wheelHub.rotation.x = Math.PI / 2; wheel.add(wheelHub);
    wheel.traverse(o => { if (o.isMesh) o.userData.interior = { id: 'wheel', label: '转动手轮，让望远镜向上走' }; });
    // brass altitude arc + readout
    const arc = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.035, 6, 40, Math.PI * 0.52), mat.brass);
    arc.position.set(1.2, 2.9, -0.45); arc.rotation.set(0, Math.PI / 2, Math.PI * 0.2); azGroup.add(arc);
    for (let i = 0; i < 19; i++) {
      const a = Math.PI * 0.2 + (i / 18) * Math.PI * 0.52;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.02), mat.brassDark);
      tick.position.set(1.2 + Math.sin(a) * 1.55 * 0, 2.9 + Math.sin(a) * 1.55, -0.45 + Math.cos(a) * 0.02);
      tick.position.x = 1.2; tick.position.z = -0.45 + Math.cos(a) * 1.55; tick.rotation.x = a; azGroup.add(tick);
    }
    const readout = makeCanvas(THREE, 384, 192, () => {});
    const readoutMat = new THREE.MeshBasicMaterial({ map: readout.texture, transparent: true, toneMapped: false, depthWrite: false });
    const readoutMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.58), readoutMat);
    readoutMesh.position.set(1.8, 3.55, 0.25); readoutMesh.rotation.y = -0.2; azGroup.add(readoutMesh);
    disposeList.push(readout.texture, readoutMat);

    // ── night sky, stars, the lamp string outside the tall window, fog and beam ──────────────────
    const gLo = gammas[0], gHi = gammas[gammas.length - 1];
    const altOfGamma = g => ALT_MIN + (ALT_MAX - ALT_MIN) * clamp((g - gLo) / Math.max(1e-6, gHi - gLo), 0, 1);
    /* Each lamp sits on the straight red line outside (y = u, z = -R - u), where its own sight ray meets it. */
    function lampPosOf(index) {
      const a = altOfGamma(gammas[clamp(index, 1, gammas.length) - 1]);
      const t = Math.tan(a), u = (PIVOT_Y + (R - Math.abs(PIVOT_Z)) * t) / (1 - t);
      return new THREE.Vector3(0, u, -R - u);
    }
    const starsGeo = new THREE.BufferGeometry(); const starPos = [];
    for (let i = 0; i < 1800; i++) {
      const th = Math.acos(mix(0.05, 1, rnd())), ph = rnd() * TAU, rr = 34 + rnd() * 8;
      starPos.push(Math.sin(th) * Math.cos(ph) * rr, Math.cos(th) * rr + 4, Math.sin(th) * Math.sin(ph) * rr);
    }
    starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    const starsMat = new THREE.PointsMaterial({ color: 0xdbe6ff, size: 0.26, sizeAttenuation: true, transparent: true, opacity: 0.96, depthWrite: false });
    const stars = new THREE.Points(starsGeo, starsMat); scene.add(stars);
    const moonTex = radialTexture(THREE, [[0, 'rgba(230,240,255,.95)'], [0.25, 'rgba(180,205,255,.5)'], [0.6, 'rgba(120,150,230,.16)'], [1, 'rgba(90,120,220,0)']]);
    const moonMat = new THREE.SpriteMaterial({ map: moonTex, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const moonSprite = new THREE.Sprite(moonMat); moonSprite.position.set(-1.5, 13.4, -11.5); moonSprite.scale.setScalar(4.4); scene.add(moonSprite);
    disposeList.push(moonTex, moonMat);
    const glowTex = radialTexture(THREE, [[0, 'rgba(255,248,220,1)'], [0.16, 'rgba(255,225,160,.95)'], [0.42, 'rgba(255,190,110,.32)'], [1, 'rgba(255,170,80,0)']]);
    const fogTex = radialTexture(THREE, [[0, 'rgba(190,210,255,.42)'], [0.45, 'rgba(140,170,255,.16)'], [1, 'rgba(100,130,220,0)']]);
    // the string of lamps outside, in the world's own warm lamp colour when lit, cool and dim when not
    const skyLampGeo = new THREE.IcosahedronGeometry(0.15, 1);
    const skyLampMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const skyLamps = new THREE.InstancedMesh(skyLampGeo, skyLampMat, gammas.length);
    const skyPos = [];
    for (let i = 0; i < gammas.length; i++) {
      const p = lampPosOf(i + 1); skyPos.push(p);
      skyLamps.setMatrixAt(i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z));
      skyLamps.setColorAt(i, new THREE.Color(0.13, 0.17, 0.27));
    }
    skyLamps.instanceMatrix.needsUpdate = true; skyLamps.instanceColor.needsUpdate = true;
    scene.add(skyLamps);
    const skyGlowGeo = new THREE.BufferGeometry();
    skyGlowGeo.setAttribute('position', new THREE.Float32BufferAttribute(skyPos.flatMap(p => [p.x, p.y, p.z]), 3));
    const skyGlowCol = new Float32Array(gammas.length * 3);
    for (let i = 0; i < gammas.length; i++) skyGlowCol.set([0.012, 0.018, 0.032], i * 3);
    skyGlowGeo.setAttribute('color', new THREE.BufferAttribute(skyGlowCol, 3));
    const skyGlowMat = new THREE.PointsMaterial({ map: glowTex, size: 1.35, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const skyGlow = new THREE.Points(skyGlowGeo, skyGlowMat); skyGlow.renderOrder = 4; scene.add(skyGlow);
    // the red line continues outside the window, straight up through the lamp string
    const outLen = LINE_UE * Math.SQRT2;
    const outGeo = new THREE.PlaneGeometry(0.18, outLen); outGeo.translate(0, outLen / 2, 0);
    const outGlowGeo = new THREE.PlaneGeometry(1.0, outLen); outGlowGeo.translate(0, outLen / 2, 0);
    const outGroup = new THREE.Group(); outGroup.position.set(0, 0.03, -R); outGroup.rotation.x = -Math.PI / 4;
    const outLineMat = new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.5, toneMapped: false });
    const outGlowMat = new THREE.MeshBasicMaterial({ color: 0xff5228, transparent: true, opacity: 0.18, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const outLine = new THREE.Mesh(outGeo, outLineMat); outGroup.add(outLine);
    const outGlow = new THREE.Mesh(outGlowGeo, outGlowMat); outGlow.position.z = -0.012; outGroup.add(outGlow);
    scene.add(outGroup);
    disposeList.push(outLineMat, outGlowMat);
    const focusMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const focusGlow = new THREE.Sprite(focusMat); focusGlow.scale.setScalar(2.2); focusGlow.renderOrder = 8; scene.add(focusGlow);
    const fogMat = new THREE.SpriteMaterial({ map: fogTex, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const fogSprite = new THREE.Sprite(fogMat); fogSprite.renderOrder = 7; scene.add(fogSprite);
    disposeList.push(glowTex, fogTex, focusMat, fogMat);
    // thin red sight line from the tube mouth to the lamp
    const beamGeo = new THREE.BufferGeometry(); beamGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
    const beamMat = new THREE.LineBasicMaterial({ color: 0xff5a34, transparent: true, opacity: 0.34, toneMapped: false });
    const beam = new THREE.Line(beamGeo, beamMat); beam.visible = false; scene.add(beam);
    disposeList.push(beamGeo, beamMat);

    // ── 100 wall lamps (lit in sequence after the third find) ────────────────────────────────────
    const wallGeo = new THREE.SphereGeometry(0.07, 10, 8);
    const wallMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const wallLamps = new THREE.InstancedMesh(wallGeo, wallMat, 100);
    const wallBase = [], wallColor = new THREE.Color();
    const wallGap = WIN_HALF + 0.1, wallArc1 = Math.PI - wallGap - 0.35, wallArc2 = (TAU - 0.35) - (Math.PI + wallGap), wallTotal = wallArc1 + wallArc2;
    for (let i = 0; i < 100; i++) {
      const along = (i / 99) * wallTotal, a = along <= wallArc1 ? 0.35 + along : Math.PI + wallGap + (along - wallArc1);
      const rr = R - 0.28, y = 7.15 + 0.2 * Math.sin(i * 0.37);
      const m = new THREE.Matrix4().makeTranslation(Math.sin(a) * rr, y, Math.cos(a) * rr);
      wallBase.push(m); wallLamps.setMatrixAt(i, m); wallLamps.setColorAt(i, wallColor.setHex(0x2a2117));
    }
    wallLamps.instanceMatrix.needsUpdate = true; wallLamps.instanceColor.needsUpdate = true;
    scene.add(wallLamps);
    let wallLit = 0, wallLitTarget = 0, wallColorDirty = true;
    updateFns.push(() => {
      if (Math.abs(wallLitTarget - wallLit) < 0.001) return;
      wallLit += Math.sign(wallLitTarget - wallLit) * Math.min(1, 0.16 + (reducedMotion() ? 1 : 0.11));
      if (Math.abs(wallLitTarget - wallLit) < 0.01) wallLit = wallLitTarget;
      wallColorDirty = true;
      if (!wallColorDirty) return;
      for (let i = 0; i < 100; i++) {
        const k = clamp(wallLit - i, 0, 1), on = k > 0.02;
        const c = on ? new THREE.Color().setHSL(0.095, 0.7, mix(0.07, 0.44, k)) : new THREE.Color(0x2a2117);
        wallLamps.setColorAt(i, c);
      }
      wallLamps.instanceColor.needsUpdate = true;
      wallColorDirty = false;
    });

    // ── 百灯尺: a brass arc on the wall with 100 clickable beads ─────────────────────────────────
    const rulerGroup = new THREE.Group(); scene.add(rulerGroup);
    const rulerA0 = -2.55, rulerA1 = -0.72, rulerY = 5.25, rulerR = R - 0.42;
    const arcPts = [];
    for (let i = 0; i <= 60; i++) { const a = mix(rulerA0, rulerA1, i / 60); arcPts.push(new THREE.Vector3(Math.sin(a) * rulerR, rulerY, Math.cos(a) * rulerR)); }
    const arcCurve = new THREE.CatmullRomCurve3(arcPts);
    const rulerRail = new THREE.Mesh(new THREE.TubeGeometry(arcCurve, 80, 0.055, 8, false), mat.brassDark); rulerGroup.add(rulerRail);
    const rulerBeadGeo = new THREE.SphereGeometry(0.085, 10, 8);
    const rulerBeadMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const rulerBeads = new THREE.InstancedMesh(rulerBeadGeo, rulerBeadMat, 100);
    const rulerMats = [];
    for (let i = 0; i < 100; i++) {
      const a = mix(rulerA0, rulerA1, i / 99), rr = rulerR - 0.02;
      const m = new THREE.Matrix4().makeTranslation(Math.sin(a) * rr, rulerY, Math.cos(a) * rr);
      rulerMats.push(m); rulerBeads.setMatrixAt(i, m);
      const c = new THREE.Color().setHSL(0.09, 0.7, 0.28 + 0.18 * (i % 5 === 0 ? 1 : 0)); rulerBeads.setColorAt(i, c);
    }
    rulerBeads.instanceMatrix.needsUpdate = true; rulerBeads.instanceColor.needsUpdate = true;
    rulerBeads.userData.interior = { id: 'ruler', label: '百灯尺 · 点一盏，望远镜转过去' };
    rulerGroup.add(rulerBeads);
    // small brass tick marks
    for (let i = 0; i < 20; i++) {
      const a = mix(rulerA0, rulerA1, i / 19), rr = rulerR + 0.22;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.03), mat.brass);
      tick.position.set(Math.sin(a) * rr, rulerY, Math.cos(a) * rr); tick.rotation.y = a; rulerGroup.add(tick);
    }

    // ── 灯与灯的距离: a row of 99 movable beads on a side table ───────────────────────────────
    const spacingTable = new THREE.Group(); spacingTable.position.set(-4.8, 0, 2.1); spacingTable.rotation.y = 0.18; scene.add(spacingTable);
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.12, 1.15), mat.wood); tableTop.position.y = 0.84; tableTop.castShadow = true; spacingTable.add(tableTop);
    for (const [x, z] of [[-1.55, -0.42], [1.55, -0.42], [-1.55, 0.42], [1.55, 0.42]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.14), mat.darkWood); leg.position.set(x, 0.42, z); spacingTable.add(leg); }
    const spacingRail = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.035, 0.08), mat.brassDark); spacingRail.position.y = 0.93; spacingTable.add(spacingRail);
    const spacingBeadGeo = new THREE.SphereGeometry(0.042, 8, 6);
    const spacingBeadMat = new THREE.MeshBasicMaterial({ color: 0xffd28a, toneMapped: false });
    const SPACING_N = 32;
    const spacingBeads = new THREE.InstancedMesh(spacingBeadGeo, spacingBeadMat, SPACING_N);
    spacingBeads.userData.interior = { id: 'spacing', label: '灯与灯的距离 · 拨开看看' };
    spacingTable.add(spacingBeads);
    const spacings = [];
    for (let i = 0; i < Math.min(99, gammas.length - 1); i++) {
      const g = gammas[i], gap = gammas[i + 1] - g, mean = TAU / Math.log(Math.max(3, g / TAU));
      spacings.push(gap / mean);
    }
    const sortedAll = spacings.slice().sort((a, b) => a - b);
    const sortedSpacings = Array.from({ length: SPACING_N }, (_, i) => sortedAll[Math.min(sortedAll.length - 1, Math.round((i / (SPACING_N - 1)) * (sortedAll.length - 1)))]);
    const maxSpacing = Math.max(2.5, sortedSpacings.at(-1) || 2.5);
    const spacingRowMats = [], spacingSpreadMats = [];
    for (let i = 0; i < SPACING_N; i++) {
      const xRow = -1.72 + (i / (SPACING_N - 1)) * 3.44;
      const xSpread = -1.72 + (sortedSpacings[i] / maxSpacing) * 3.44;
      spacingRowMats.push(new THREE.Matrix4().makeTranslation(xRow, 1.0, 0));
      spacingSpreadMats.push(new THREE.Matrix4().makeTranslation(xSpread, 1.0, 0));
      spacingBeads.setMatrixAt(i, spacingRowMats[i]);
    }
    spacingBeads.instanceMatrix.needsUpdate = true;
    let spacingSpread = 0, spacingSpreadTarget = 0;
    updateFns.push(() => {
      if (Math.abs(spacingSpreadTarget - spacingSpread) < 0.001) return;
      spacingSpread += (spacingSpreadTarget - spacingSpread) * (reducedMotion() ? 1 : 0.14);
      if (Math.abs(spacingSpreadTarget - spacingSpread) < 0.002) spacingSpread = spacingSpreadTarget;
      const m = new THREE.Matrix4();
      for (let i = 0; i < SPACING_N; i++) {
        m.makeTranslation(
          mix(-1.72 + (i / (SPACING_N - 1)) * 3.44, -1.72 + (sortedSpacings[i] / maxSpacing) * 3.44, spacingSpread),
          1.0, 0
        );
        spacingBeads.setMatrixAt(i, m);
      }
      spacingBeads.instanceMatrix.needsUpdate = true;
    });

    // ── desk, lamp, log, cup, chair and coat ─────────────────────────────────────────────────────
    const desk = new THREE.Group(); desk.position.set(4.25, 0, 1.65); desk.rotation.y = -0.42; scene.add(desk);
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 1.0), mat.wood); deskTop.position.y = 0.82; deskTop.castShadow = true; deskTop.receiveShadow = true; desk.add(deskTop);
    for (const [x, z] of [[-0.82, -0.35], [0.82, -0.35], [-0.82, 0.35], [0.82, 0.35]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.8, 0.14), mat.darkWood); leg.position.set(x, 0.4, z); leg.castShadow = true; desk.add(leg); }
    // lamp
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.62, 12), mat.brass); lampStem.position.set(0.72, 1.18, -0.22); desk.add(lampStem);
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.06, 20), mat.brassDark); lampBase.position.set(0.72, 0.9, -0.22); desk.add(lampBase);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.34, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x3b2a17, emissive: 0xffb25c, emissiveIntensity: 1.25, roughness: 0.6, side: THREE.DoubleSide }));
    shade.position.set(0.72, 1.58, -0.22); desk.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), mat.warm); bulb.position.set(0.72, 1.46, -0.22); desk.add(bulb);
    // log
    const logBook = makeCanvas(THREE, 512, 384, () => {});
    const logMat = new THREE.MeshStandardMaterial({ map: logBook.texture, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
    const logMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.56), logMat);
    logMesh.rotation.x = -Math.PI / 2; logMesh.rotation.z = 0.1; logMesh.position.set(-0.25, 0.895, 0.02); desk.add(logMesh);
    const logCover = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.025, 0.64), mat.darkWood); logCover.position.set(-0.25, 0.875, 0.02); logCover.rotation.y = 0.1; desk.add(logCover);
    const pencil = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 8), mat.brassDark); pencil.rotation.z = Math.PI / 2 - 0.35; pencil.rotation.y = 0.2; pencil.position.set(0.05, 0.915, 0.18); desk.add(pencil);
    // cup
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.15, 20, 1, true), mat.paper); cup.position.set(-0.78, 0.98, 0.18); desk.add(cup);
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.078, 20), mat.tea); tea.rotation.x = -Math.PI / 2; tea.position.set(-0.78, 1.03, 0.18); desk.add(tea);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 16, Math.PI), mat.paper); handle.rotation.z = -Math.PI / 2; handle.position.set(-0.69, 0.98, 0.18); desk.add(handle);
    // chair + coat
    const chair = new THREE.Group(); chair.position.set(4.65, 0, 2.85); chair.rotation.y = -0.42 + Math.PI; scene.add(chair);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.09, 0.58), mat.wood); seat.position.y = 0.58; seat.castShadow = true; chair.add(seat);
    for (const [x, z] of [[-0.25, -0.24], [0.25, -0.24], [-0.25, 0.24], [0.25, 0.24]]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.06), mat.darkWood); leg.position.set(x, 0.28, z); chair.add(leg); }
    for (const x of [-0.27, 0.27]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.06), mat.darkWood); post.position.set(x, 1.08, 0.27); chair.add(post); }
    for (const y of [1.05, 1.32, 1.56]) { const rail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.07, 0.05), mat.darkWood); rail.position.set(0, y, 0.27); chair.add(rail); }
    // coat draped over the back: a curved cloth sheet
    const coatGeo = new THREE.PlaneGeometry(0.82, 1.08, 10, 14);
    const pos = coatGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), v = (y + 0.54) / 1.08;
      const wrap = Math.pow(clamp((v - 0.42) / 0.58, 0, 1), 1.6);
      const z = -0.06 - wrap * 0.36 + 0.06 * Math.sin(x * 8) * v;
      pos.setZ(i, z); pos.setY(i, y - 0.05);
    }
    coatGeo.computeVertexNormals();
    const coat = new THREE.Mesh(coatGeo, mat.wool); coat.position.set(0, 1.36, 0.31); coat.castShadow = true; chair.add(coat);
    for (const sd of [-1, 1]) { const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.52, 5, 10), mat.wool); sleeve.position.set(sd * 0.43, 1.06, 0.18); sleeve.rotation.z = sd * 0.16; chair.add(sleeve); }

    // ── helpers for text and state ──────────────────────────────────────────────────────────────
    const startAlt = altOfGamma(gLo) - 0.11;
    const maxAlt = altOfGamma(gHi) + 0.08;
    const state = {
      aim: startAlt, aimTarget: startAlt, locked: null, found: new Set(), foundCount: 0,
      focus: 'aim', digits: 30, limit: false, limitPhase: '', limitT0: 0, limitDir: 1, limitMode: 'auto',
      limitSettledAt: 0, seek: null, gesture: null, wheel: { lastAt: 0, consumed: false }, keyAt: 0,
      lastFoundAt: 0, thirdAt: 0, sideReadyAt: 0, spacingSpread: false,
      cameraGoalPos: new THREE.Vector3(), cameraGoalLook: new THREE.Vector3(),
      cameraReady: false, azimuthPush: 0, az: 0, azStop: 0, shake: 0, revealFloor: 1, revealOutside: 0,
      wheelSpin: 0, readoutKey: '', logWrite: 0, skyStamp: ''
    };
    function zeroAlt(i) { return altOfGamma(gammas[clamp(i, 1, gammas.length) - 1]); }
    function nearestZero(alt) {
      let best = 1, bd = 1e9;
      for (let i = 1; i <= gammas.length; i++) { const d = Math.abs(zeroAlt(i) - alt); if (d < bd) { bd = d; best = i; } }
      return { index: best, diff: alt - zeroAlt(best), distance: bd };
    }
    function redrawReadout() {
      const key = state.locked ? `L${state.locked}` : `A${state.aim.toFixed(2)}`;
      if (key === state.readoutKey) return;
      state.readoutKey = key;
      readout.redraw((g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = 'rgba(18,13,8,.78)'; g.strokeStyle = 'rgba(224,180,103,.85)'; g.lineWidth = 4;
        g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 18); g.fill(); g.stroke();
        g.fillStyle = '#f4e3ba'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = '600 34px "Songti SC","Noto Serif SC",Georgia,serif';
        g.fillText('高度', w / 2, 48);
        g.font = '600 72px "SF Mono","Menlo",Georgia,serif';
        const value = state.locked ? gammas[state.locked - 1].toFixed(2) : '—';
        g.fillText(value, w / 2, 118);
        g.font = '500 22px "PingFang SC",system-ui,sans-serif'; g.fillStyle = 'rgba(244,227,186,.72)';
        g.fillText(state.locked ? `第 ${state.locked} 盏` : '还没对准', w / 2, 164);
      });
    }
    function redrawLog(progress = 1) {
      const rows = Math.max(0, Math.floor(progress * 13));
      logBook.redraw((g, w, h) => {
        g.fillStyle = '#efe4c9'; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(70,48,26,.25)'; g.lineWidth = 1;
        for (let y = 70; y < h - 24; y += 36) { g.beginPath(); g.moveTo(24, y); g.lineTo(w - 24, y); g.stroke(); }
        g.fillStyle = '#3c2a17'; g.textAlign = 'left'; g.textBaseline = 'middle';
        g.font = '600 30px "Songti SC","Noto Serif SC",Georgia,serif'; g.fillText('观测簿', 34, 34);
        g.font = '500 18px "Songti SC","Noto Serif SC",Georgia,serif'; g.fillStyle = 'rgba(60,42,23,.72)'; g.fillText('后来的人，接着记下去。', 150, 36);
        const list = [...state.found].sort((a, b) => a - b).slice(0, 12);
        g.font = '500 20px "Snell Roundhand","Apple Chancery","Songti SC",Georgia,serif';
        for (let i = 0; i < Math.min(rows, list.length); i++) {
          const n = list[i], y = 86 + i * 36;
          g.fillStyle = 'rgba(60,42,23,.9)';
          g.fillText(`第 ${String(n).padStart(2, '0')} 盏    ${gammas[n - 1].toFixed(4)}`, 36, y);
        }
        if (rows > list.length) {
          g.fillStyle = 'rgba(60,42,23,.55)';
          g.fillText('灯还在往上亮……', 36, 86 + Math.min(rows, 12) * 36);
        }
      });
    }
    redrawReadout(); redrawLog(1);

    // ── camera poses ─────────────────────────────────────────────────────────────────────────────
    let portrait = false;
    function setCameraGoal(immediate = false) {
      const limitView = state.limit && (state.limitPhase === 'see' || state.limitPhase === 'settled');
      if (limitView) {
        if (portrait) { state.cameraGoalPos.set(3.2, 3.9, 6.8); state.cameraGoalLook.set(-0.3, 3.7, -4.4); }
        else { state.cameraGoalPos.set(4.0, 3.9, 7.2); state.cameraGoalLook.set(-0.5, 3.5, -4.2); }
        camera.fov = 82;
      } else if (portrait) {
        state.cameraGoalPos.set(3.2, 2.1, 6.9); state.cameraGoalLook.set(0, 5.5, -2.8);
        camera.fov = 80;
      } else {
        state.cameraGoalPos.set(4.0, 2.2, 6.8); state.cameraGoalLook.set(-0.2, 5.4, -3.0);
        camera.fov = 78;
      }
      camera.updateProjectionMatrix();
      if (immediate || !state.cameraReady) {
        camera.position.copy(state.cameraGoalPos);
        camLook.copy(state.cameraGoalLook);
        camera.lookAt(camLook);
        state.cameraReady = true;
      }
    }
    setCameraGoal(true);

    function setFocus(focus) {
      state.focus = focus;
      if (focus === 'spacing') {
        state.spacingSpread = !state.spacingSpread; spacingSpreadTarget = state.spacingSpread ? 1 : 0;
        setCaption(state.spacingSpread ? '它们很少挤在一起。' : '一排灯，很少挤在一起。');
      } else if (focus === 'ruler') {
        setCaption('点任意一盏，望远镜转过去。');
      } else if (focus === 'wheel') {
        setCaption('转动手轮，让望远镜向上走。');
      }
    }
    let captionText = '转动望远镜，找到灯。';
    let captionUntil = 0;
    function setCaption(text, ms = 0) { captionText = String(text).slice(0, 25); captionUntil = ms ? performance.now() + ms : 0; }
    function baseCaption() {
      if (state.foundCount >= 3) return '往旁边看看';
      return state.focus === 'spacing' ? '它们很少挤在一起。' : state.focus === 'ruler' ? '点任意一盏，望远镜转过去。' : '转动望远镜，找到灯。';
    }
    function seekTo(index, { dur = 0.55, viaRuler = false } = {}) {
      if (state.limit) return;
      if (state.seek && !viaRuler) return;
      const i = clamp(Math.round(index), 1, gammas.length);
      state.locked = null;
      state.seek = { index: i, from: state.aimTarget, to: zeroAlt(i), t: 0, dur: reducedMotion() ? 0.04 : dur, viaRuler, e: 0 };
    }
    function stepLamp(dir) {
      if (state.limit || state.seek) return;
      if (!state.locked) {
        if (dir < 0) { setCaption('向上拖动，找到第一盏。', 1600); return; }
        state.focus = 'aim';
        seekTo(1, { dur: 0.9 });
        return;
      }
      const idx = clamp(state.locked + dir, 1, gammas.length);
      if (idx === state.locked) {
        setCaption(dir > 0 ? '已经是最高的第一百盏。' : '已经是最低的第一盏。', 1500);
        return;
      }
      state.focus = 'aim';
      seekTo(idx, { dur: 0.55 });
    }
    function findZero(index, { viaRuler = false } = {}) {
      const i = clamp(Math.round(index), 1, gammas.length);
      const already = state.found.has(i);
      state.locked = i; state.aim = zeroAlt(i); state.aimTarget = state.aim; state.seek = null;
      state.found.add(i); state.foundCount = state.found.size;
      state.lastFoundAt = performance.now();
      sound('gear'); if (!already) sound('align');
      if (state.foundCount >= 3 && !state.thirdAt) {
        state.thirdAt = performance.now();
        state.sideReadyAt = state.thirdAt + 3200;
        wallLitTarget = 100;
        state.logWrite = 0;
        setCaption('原来可以一直找下去。', 3200);
      } else if (viaRuler) {
        setCaption(`第 ${i} 盏灯。`, 1400);
      } else {
        setCaption(already ? `回到第 ${i} 盏灯。` : `找到第 ${i} 盏灯。`, 1700);
      }
      redrawReadout(); redrawLog(state.logWrite > 0 ? state.logWrite : 1);
    }
    function nextUnfound() {
      for (let i = 1; i <= gammas.length; i++) if (!state.found.has(i)) return i;
      return null;
    }
    function aimAtZero(index, { viaRuler = false, dur = 0.55 } = {}) {
      if (state.limit) return;
      const i = clamp(Math.round(index), 1, gammas.length);
      seekTo(i, { dur, viaRuler });
      if (state.focus !== 'ruler' && !viaRuler) setCaption(`第 ${i} 盏灯。`, 1600);
    }

    // pushing the telescope sideways: it moves, then stiffens against the brass stop
    function pushAz(p) {
      const x = Math.min(1, Math.abs(p * 0.8) / AZ_MAX);
      return Math.sign(p) * AZ_MAX * Math.pow(x, 0.72);
    }
    // ── the limit sequence: push, bump, rise and see, then the three sentences ───────────────────
    function startLimitPush(dir = 1, mode = 'auto') {
      if (state.limit) return;
      state.limit = true; state.limitPhase = 'push'; state.limitDir = dir >= 0 ? 1 : -1; state.limitMode = mode;
      state.limitT0 = performance.now(); state.limitSettledAt = 0; state.focus = 'limit';
      state.seek = null; state.azimuthPush = 0; state.az = 0; state.azStop = 0; state.shake = 0;
      state.revealFloor = 1; state.revealOutside = 0;
      captionText = ''; captionUntil = 0;
      setCameraGoal(false);
    }
    function enterBump(dir) {
      state.limitPhase = 'bump'; state.limitT0 = performance.now(); state.azStop = (dir >= 0 ? 1 : -1) * AZ_MAX;
      state.azimuthPush = 0; sound('limit');
    }
    function enterSee() {
      state.limitPhase = 'see'; state.limitT0 = performance.now();
      const still = reducedMotion();
      state.revealFloor = still ? 1 : 0; state.revealOutside = still ? 1 : 0;
      setCameraGoal(false);
      if (still) { camera.position.copy(state.cameraGoalPos); camLook.copy(state.cameraGoalLook); camera.lookAt(camLook); }
    }
    function exitLimit() {
      state.limit = false; state.limitPhase = ''; state.limitSettledAt = 0;
      state.az = 0; state.azStop = 0; state.azimuthPush = 0; state.shake = 0;
      state.revealFloor = 1; state.revealOutside = 0;
      state.focus = 'aim';
      setCameraGoal(false);
    }

    // ── actions / captions / status ──────────────────────────────────────────────────────────────
    function currentZeroIndex() {
      if (state.locked) return state.locked;
      const n = nearestZero(state.aim);
      return n.index;
    }
    function getCaption() {
      const now = performance.now();
      if (state.limit) {
        if (state.limitPhase !== 'settled') return '';
        const dt = (now - state.limitSettledAt) / 1000;
        if (dt < 3.0) return '这台望远镜只能沿着这条线看。';
        if (dt < 6.6) return '它找到再多的灯，也不能替我们回答：线外有没有？';
        return '要回答这个问题，需要的不是更大的望远镜。';
      }
      if (captionUntil && now > captionUntil) { captionUntil = 0; return baseCaption(); }
      return captionText;
    }
    function getStatus() {
      if (state.limit) return '';
      if (state.locked) return `第 ${state.locked} 盏 · 高度 ${gammas[state.locked - 1].toFixed(2)}`;
      if (state.seek) return `正在对准第 ${state.seek.index} 盏…`;
      return state.foundCount ? `已找到 ${state.foundCount} 盏 · 向上拖找下一盏` : '拖动或滚动，找到一盏灯';
    }
    function getActions() {
      const now = performance.now();
      if (state.limit) {
        if (state.limitPhase === 'settled' && now - state.limitSettledAt > 6800) return [
          { id: 'go-sea', label: '去 04 红线 →', primary: true },
          { id: 'limit-again', label: '再看一次' },
          { id: 'limit-resume', label: '继续找灯' },
          { id: 'deeper', label: '再深入一点', quiet: true }
        ];
        return [{ id: 'deeper', label: '再深入一点', quiet: true }];
      }
      const actions = [];
      const sideReady = state.foundCount >= 3 && now >= state.sideReadyAt;
      if (sideReady) actions.push({ id: 'look-side', label: '往旁边看看', primary: true });
      actions.push({ id: 'find-next', label: state.foundCount ? '找下一盏' : '找第一盏', primary: !sideReady && state.foundCount < 3 });
      /* the hundred-lamp ruler and the spacing table carry their own controls once focused */
      if (state.focus === 'ruler') actions.push({ id: 'polish', label: state.digits === 60 ? '换回 30 位' : '擦亮镜片', quiet: true, pressed: state.digits === 60 });
      if (state.focus === 'spacing') actions.push({ id: 'spacing-toggle', label: state.spacingSpread ? '放回一排灯' : '把间距排开', quiet: true, pressed: state.spacingSpread });
      actions.push({ id: 'deeper', label: '再深入一点', quiet: true });
      return actions;
    }

    // ── input: one gesture finds at most one lamp ────────────────────────────────────────────────
    function onPointerDown() {
      if (state.limit) {
        if (state.limitPhase === 'push') state.gesture = { axis: 'x', dx: 0, dy: 0, consumed: true, active: true };
        return;
      }
      state.gesture = { axis: null, dx: 0, dy: 0, consumed: false, active: true };
    }
    function onPointerUp() {
      state.gesture = null;
      if (state.limit && state.limitPhase === 'push' && state.limitMode === 'drag') {
        state.limitMode = 'auto'; state.limitT0 = performance.now(); state.azimuthPush = 0;
      }
    }
    function onDrag(dx, dy, dt) {
      if (state.limit) {
        if (state.limitPhase === 'push' && state.limitMode === 'drag') {
          state.azimuthPush += dx * 0.004;
          state.az = clamp(state.azimuthPush * 0.8, -AZ_MAX, AZ_MAX);
          if (Math.abs(state.az) >= AZ_MAX - 1e-4) enterBump(Math.sign(state.az));
        }
        return;
      }
      let g = state.gesture;
      if (!g) g = state.gesture = { axis: null, dx: 0, dy: 0, consumed: false, active: true };
      if (!g.axis) {
        if (Math.abs(dx) > Math.abs(dy) * 1.2 && Math.abs(dx) > 0.4) g.axis = 'x';
        else if (Math.abs(dy) > 0.4) g.axis = 'y';
      }
      if (g.axis === 'x') {
        if (state.foundCount >= 3) {
          g.dx += dx;
          if (!state.limit) {
            if (Math.abs(g.dx) < 2) return;
            startLimitPush(Math.sign(g.dx) || 1, 'drag');
            state.azimuthPush = g.dx * 0.004;
          }
          if (state.limit && state.limitPhase === 'push' && state.limitMode === 'drag') {
            state.azimuthPush += dx * 0.004;
            state.az = pushAz(state.azimuthPush);
            if (Math.abs(state.az) >= AZ_MAX - 1e-4) enterBump(Math.sign(state.az));
          }
        }
        return;
      }
      if (g.axis === 'y' && !g.consumed) {
        g.dy += dy;
        if (Math.abs(g.dy) >= GESTURE_Y) {
          g.consumed = true;
          stepLamp(g.dy < 0 ? 1 : -1);
        }
      }
    }
    function onWheel(delta) {
      if (state.limit) return;
      if (!Number.isFinite(delta) || Math.abs(delta) < 1) return;
      const now = performance.now(), w = state.wheel;
      if (now - w.lastAt > WHEEL_PAUSE) w.consumed = false;
      w.lastAt = now;
      if (w.consumed || Math.abs(delta) < 6) return;
      w.consumed = true;
      stepLamp(delta < 0 ? 1 : -1);
    }
    function onKey(key) {
      const k = String(key).toLowerCase();
      if (state.limit) return false;
      const now = performance.now();
      if (k === 'arrowup' || k === 'w' || k === 'arrowdown' || k === 's') {
        const fresh = now - state.keyAt > KEY_PAUSE;
        state.keyAt = now;
        if (fresh) stepLamp((k === 'arrowup' || k === 'w') ? 1 : -1);
        return true;
      }
      if (k === 'arrowleft' || k === 'a' || k === 'arrowright' || k === 'd') {
        if (state.foundCount >= 3) startLimitPush((k === 'arrowleft' || k === 'a') ? -1 : 1, 'auto');
        return true;
      }
      if (k === ' ' || k === 'enter') { onAction('find-next'); return true; }
      if (k === 'p') { state.focus = 'ruler'; setCaption('点任意一盏，望远镜转过去。'); onAction('polish'); return true; }
      return false;
    }
    function onClick(hit) {
      if (!hit) return;
      if (hit.id === 'ruler') {
        const idx = (hit.instanceId ?? 0) + 1;
        state.focus = 'ruler';
        aimAtZero(idx, { viaRuler: true, dur: 0.45 });
        return;
      }
      if (hit.id === 'spacing') { state.focus = 'spacing'; state.spacingSpread = !state.spacingSpread; spacingSpreadTarget = state.spacingSpread ? 1 : 0; setCaption(state.spacingSpread ? '它们很少挤在一起。' : '一排灯，很少挤在一起。'); return; }
      if (hit.id === 'wheel') { setCaption('转动手轮，让望远镜向上走。', 1800); return; }
      if (hit.id === 'log') { setCaption('观测簿还在往下写。', 1800); return; }
    }
    function onAction(id) {
      if (id === 'find-next') {
        if (state.limit || state.seek) return;
        const next = nextUnfound();
        if (next == null) { setCaption('一百盏灯，都在这条线上。', 2400); return; }
        state.focus = 'aim'; aimAtZero(next, { dur: 0.65 });
      } else if (id === 'look-side') {
        if (state.foundCount >= 3) startLimitPush(1, 'auto');
      } else if (id === 'limit-again') {
        if (!state.limit) return;
        state.limit = false; state.limitPhase = ''; state.limitSettledAt = 0;
        state.az = 0; state.azStop = 0; state.azimuthPush = 0; state.shake = 0; state.revealFloor = 1; state.revealOutside = 0;
        state.cameraReady = false; setCameraGoal(true);
        startLimitPush(1, 'auto');
      } else if (id === 'limit-resume') {
        if (!state.limit) return;
        exitLimit();
        const next = nextUnfound();
        if (next == null) setCaption('一百盏灯，都在这条线上。', 2400);
        else { state.focus = 'aim'; seekTo(next, { dur: 0.7 }); }
      } else if (id === 'polish') {
        state.digits = state.digits === 60 ? 30 : 60;
        setCaption(state.digits === 60 ? '擦亮镜片，数字更清楚。' : '换回普通镜片。', 1800);
      } else if (id === 'spacing-toggle') {
        state.focus = 'spacing'; state.spacingSpread = !state.spacingSpread; spacingSpreadTarget = state.spacingSpread ? 1 : 0;
        setCaption(state.spacingSpread ? '它们很少挤在一起。' : '一排灯，很少挤在一起。');
      } else if (id === 'deeper') {
        services.openDeeper?.();
      } else if (id === 'go-sea') {
        services.goToPlace?.('sea');
      }
    }

    // ── per-frame update ─────────────────────────────────────────────────────────────────────────
    const skyCol = new THREE.Color();
    function update(dt, time, opts = {}) {
      const still = Boolean(opts.reducedMotion);
      const now = performance.now();
      // the short search: fog gathers, the lamp sharpens, the gears stop, the readout freezes
      if (state.seek) {
        const s = state.seek; s.t += dt;
        const p = clamp(s.t / s.dur, 0, 1), e = p * p * (3 - 2 * p);
        state.aimTarget = mix(s.from, s.to, e);
        state.wheelSpin += (s.to - s.from) * (e - s.e) * 4; s.e = e;
        if (p >= 1) { const idx = s.index, via = s.viaRuler; state.seek = null; state.aimTarget = s.to; findZero(idx, { viaRuler: via }); }
      }
      state.aim += (state.aimTarget - state.aim) * (still ? 1 : 1 - Math.exp(-dt * 10));
      if (Math.abs(state.aimTarget - state.aim) < 0.0004) state.aim = state.aimTarget;
      // the limit sequence
      if (state.limit) {
        const t = (now - state.limitT0) / 1000;
        if (state.limitPhase === 'push') {
          if (state.limitMode === 'drag' && state.gesture?.active) {
            state.az = pushAz(state.azimuthPush);
            if (Math.abs(state.az) >= AZ_MAX - 1e-4) enterBump(Math.sign(state.az));
          } else {
            const dir = state.limitDir, dur = still ? 0.04 : 0.8;
            const cur = clamp((state.az * dir) / AZ_MAX, 0, 1);
            const p = clamp(t / dur, 0, 1), e = p * p * (3 - 2 * p);
            state.az = dir * AZ_MAX * (cur + (1 - cur) * e);
            if (p >= 1) enterBump(dir);
          }
        } else if (state.limitPhase === 'bump') {
          const dur = still ? 0.05 : 0.62, k = clamp(t / dur, 0, 1);
          state.az = state.azStop * (1 - k) * Math.exp(-k * 2.2) * Math.cos(k * Math.PI * 2.2);
          state.shake = (1 - k) * Math.exp(-k * 4.5) * Math.sin(k * 42);
          if (k >= 1) { state.az = 0; state.shake = 0; enterSee(); }
        } else if (state.limitPhase === 'see') {
          const dur = still ? 0.04 : 2.0, p = clamp(t / dur, 0, 1);
          state.revealFloor = sstep(0, 0.45, p);
          state.revealOutside = sstep(0.32, 1, p);
          if (p >= 1) { state.revealFloor = 1; state.revealOutside = 1; state.limitPhase = 'settled'; state.limitT0 = now; state.limitSettledAt = now; }
        }
      }
      altGroup.rotation.x = Math.PI + state.aim + state.shake * 0.012;
      altGroup.rotation.z = state.shake * 0.02;
      azGroup.rotation.y = state.az;
      gearGroup.rotation.z = state.aim * 2.2;
      g2.rotation.z = -state.aim * 3.1;
      g3.rotation.z = state.aim * 4.0;
      wheel.rotation.z = state.wheelSpin;
      // camera follow
      if (state.cameraReady) {
        const rate = state.limit && (state.limitPhase === 'see' || state.limitPhase === 'settled') ? 1.8 : 2.6;
        const k = still ? 1 : 1 - Math.exp(-dt * rate);
        camera.position.lerp(state.cameraGoalPos, k);
        camLook.lerp(state.cameraGoalLook, k);
        camera.lookAt(camLook);
      } else { camLook.copy(state.cameraGoalLook); }
      // readout + log
      redrawReadout();
      if (state.thirdAt) {
        const age = (now - state.thirdAt) / 1000;
        if (age > 1.1 && age < 7.5) {
          const p = clamp((age - 1.1) / 5.2, 0, 1);
          if (Math.abs(p - state.logWrite) > 0.008) { state.logWrite = p; redrawLog(p); }
        } else if (age >= 7.5 && state.logWrite < 1) { state.logWrite = 1; redrawLog(1); }
      }
      // red line: floor part always there, brighter and revealed from the base in the limit shot
      redLine.scale.y = state.revealFloor; redGlow.scale.y = state.revealFloor;
      redLine.scale.x = state.limit ? 2.2 : 1.15; redGlow.scale.x = state.limit ? 2.2 : 1.15;
      outGroup.scale.y = state.limit ? Math.max(0.0001, state.revealOutside) : 1;
      outLineMat.opacity = state.limit ? 1 : 0.5;
      outGlowMat.opacity = state.limit ? 0.62 : 0.18;
      mat.redGlow.opacity = state.limit ? 0.72 : 0.28;
      mat.redSoft.opacity = state.limit ? 0.36 : 0.18;
      // the lamp outside the window: fog gathers, focus sharpens, the lit lamp is the one outside
      const lockIndex = state.locked;
      const targetIdx = state.seek ? state.seek.index : (lockIndex || nearestZero(state.aimTarget).index);
      const targetPos = lampPosOf(targetIdx);
      const near = nearestZero(state.aim);
      const align = lockIndex ? 1 : state.seek ? sstep(0, 1, state.seek.t / state.seek.dur) : sstep(0.12, 0.0, near.distance);
      fogSprite.position.copy(targetPos);
      fogSprite.scale.setScalar(lockIndex ? 0.7 : mix(5.2, 1.1, align));
      fogMat.opacity = lockIndex ? 0.1 : mix(0.14, 0.5, align);
      focusGlow.position.copy(targetPos);
      focusGlow.scale.setScalar(lockIndex ? 2.8 : mix(0.7, 2.1, align));
      focusMat.opacity = lockIndex ? 1 : mix(0.1, 0.55, align);
      // weak reflection in the lens; no glowing ball at the tube mouth
      const aimDir = tmpV.set(0, Math.sin(state.aim), -Math.cos(state.aim));
      const tubeFront = tmpV2.set(0, PIVOT_Y, PIVOT_Z).addScaledVector(aimDir, 7.5);
      lensMat.opacity = 0.3 + (lockIndex ? 0.12 : 0) + 0.03 * Math.sin(time * 1.7);
      lensMat.color.setRGB(0.75 + (lockIndex ? 0.2 : 0), 0.84 + (lockIndex ? 0.08 : 0), 1.0);
      if (lockIndex) {
        const lp = skyPos[lockIndex - 1];
        const p = beamGeo.attributes.position;
        p.setXYZ(0, tubeFront.x, tubeFront.y, tubeFront.z); p.setXYZ(1, lp.x, lp.y, lp.z); p.needsUpdate = true;
        beam.visible = true;
      } else beam.visible = false;
      // the string of lamps outside: found ones stay lit, the current one is brightest
      const stamp = `${state.foundCount}:${lockIndex || 0}`;
      if (stamp !== state.skyStamp) {
        state.skyStamp = stamp;
        for (let i = 0; i < gammas.length; i++) {
          const on = state.found.has(i + 1), cur = lockIndex === i + 1;
          if (cur) { skyCol.setRGB(3.2, 2.0, 0.9); skyGlowCol.set([1.5, 1.0, 0.52], i * 3); }
          else if (on) { skyCol.setRGB(2.2, 1.35, 0.62); skyGlowCol.set([0.95, 0.62, 0.3], i * 3); }
          else { skyCol.setRGB(0.13, 0.17, 0.27); skyGlowCol.set([0.009, 0.013, 0.024], i * 3); }
          skyLamps.setColorAt(i, skyCol);
        }
        skyLamps.instanceColor.needsUpdate = true;
        skyGlowGeo.attributes.color.needsUpdate = true;
      }
      // subtle lamp flicker
      deskLamp.intensity = 11 + Math.sin(time * 8.3) * 0.35 + Math.sin(time * 17.1) * 0.18;
      shaftMat.opacity = 0.68 + 0.06 * Math.sin(time * 0.7);
      // update wall lamps / spacing etc
      for (const fn of updateFns) fn();
      if (state.focus === 'ruler' && lockIndex) {
        const m = new THREE.Matrix4(); const s = 1.45;
        for (let i = 0; i < 100; i++) {
          if (i + 1 === lockIndex) m.copy(rulerMats[i]).multiply(new THREE.Matrix4().makeScale(s, s, s));
          else m.copy(rulerMats[i]);
          rulerBeads.setMatrixAt(i, m);
        }
        rulerBeads.instanceMatrix.needsUpdate = true;
      }
    }

    function resize(w, h, aspect) {
      portrait = aspect < 0.86;
      setCameraGoal(false);
    }
    function onEnter() {
      state.cameraReady = false; setCameraGoal(true);
      if (state.foundCount >= 3) wallLitTarget = 100;
    }

    // hit objects: ruler beads, spacing beads, wheel, log
    const hitObjects = [rulerBeads, spacingBeads, wheel, logMesh];
    logMesh.userData.interior = { id: 'log', label: '观测簿 · 后来的人还在写' };

    // dispose: geometry, materials, textures — and each light's shadow-map render target
    const dispose = () => {
      disposeTree(THREE, scene, disposeList);
      scene.traverse(o => {
        if (!o.isLight || !o.shadow) return;
        try { o.shadow.map?.dispose?.(); } catch {}
        o.shadow.map = null;
        try { o.shadow.mapPass?.dispose?.(); } catch {}
      });
    };

    return {
      scene, camera, hitObjects,
      update, resize, onEnter, dispose,
      onDrag, onWheel, onKey, onClick, onAction, onPointerDown, onPointerUp,
      getCaption, getStatus, getActions,
      lampPos: i => lampPosOf(i).toArray(),
      getFinePrint: () => '望远镜是比喻。这些灯是计算出来的，不是看见的。',
      focus(name) {
        if (name === 'spacing') { state.focus = 'spacing'; state.spacingSpread = true; spacingSpreadTarget = 1; setCaption('它们很少挤在一起。'); }
        else if (name === 'ruler') { state.focus = 'ruler'; setCaption('点任意一盏，望远镜转过去。'); }
        else if (name === 'wheel') { state.focus = 'wheel'; setCaption('转动手轮，让望远镜向上走。'); }
      },
      describeHit(hit) {
        if (!hit) return null;
        if (hit.object === rulerBeads) return { ...hit.object.userData.interior, instanceId: hit.instanceId };
        if (hit.object === spacingBeads) return hit.object.userData.interior;
        if (hit.object === logMesh) return hit.object.userData.interior;
        let o = hit.object;
        while (o) { if (o.userData?.interior) return o.userData.interior; o = o.parent; }
        return null;
      },
      diagnostics: () => ({ found: state.foundCount, locked: state.locked, limit: state.limit, limitPhase: state.limitPhase, settled: state.limitSettledAt || 0, az: state.az, revealFloor: state.revealFloor, revealOutside: state.revealOutside, seek: state.seek?.index ?? null, aim: state.aim, focus: state.focus, digits: state.digits, wallLit, spacingSpread: state.spacingSpread, zeros: gammas.length, lamp1: lampPosOf(1).toArray() })
    };
  }

  if (window.Interiors) window.Interiors.register('observatory', {
    place: 'lamps',
    door: 'observatory',
    label: '天文台',
    pinLabel: '进去找一盏灯',
    focusLinks: { 'story:precision': 'ruler', 'story:legacy': 'spacing' },
    deeper: [
      { kind: 'story', target: 'story:legacy', title: '灯与灯的距离', sub: '99 段间距按长短排开：相邻零点很少挤在一起。' },
      { kind: 'item', target: 'deliverable:gallery:legacy-rh', title: 'ζ(s) 复平面曲面与图集', sub: '可旋转的地形模型与 21 幅插图。' },
      { kind: 'item', target: 'deliverable:experiment:openai-7-8', title: '30 位与 60 位精度实验', sub: '前 20 / 40 个零点的残差对比。' },
      { kind: 'item', target: 'film:riemann-zeros-residuals', mode: 'theater', title: '89.5 秒英文讲解短片', sub: '零点计算与小数误差变化。' },
      { kind: 'item', target: 'reference:source:legacy-rh:source:5', title: 'LMFDB · zero reference table', sub: '公开零点参考表。' },
      { kind: 'item', target: 'reference:source:legacy-rh:source:6', title: 'NIST DLMF · zeros', sub: '零点参考数据。' }
    ],
    deeperNotes: [
      '前 20 / 40 个零点：本项目按 30 位与 60 位小数计算并代回验算；第 41–100 盏来自 mpmath.zetazero 沿 1/2 线给出的历史零点表。',
      '窗外的灯沿红线排开，远近与间隔是艺术处理；灯的顺序与高度读数仍来自这 100 个零点。'
    ],
    create
  });
})();
