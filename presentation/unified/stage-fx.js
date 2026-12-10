/* Standalone WebGL2 daylight rendering enhancement pipeline for the 3D classroom.
 * Zero external dependencies; operates strictly on embedded global THREE (r160+).
 * Architecture ideas (procedural PMREM IBL, half-res depth SSAO, dual-Kawase HDR bloom,
 * AgX tone mapping with punchy look, static-shadow-masked 3D window volumetrics, dust motes,
 * and smooth flight interpolation) are inspired by js-superslide (MIT).
 */
(() => {
  'use strict';

  const SOFTWARE_RE = /swiftshader|llvmpipe|software rasterizer|microsoft basic render|angle.*warp|mesa offscreen|subzero/i;
  const DPR_CAP = 1.5;
  const BLOOM_MIPS = 5;

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function parseRequestedQuality(search) {
    const raw = String(search || '').replace(/^\?/, '');
    if (!raw) return 'auto';
    const val = String(new URLSearchParams(raw).get('quality') || '').trim().toLowerCase();
    return val === 'enhanced' || val === 'standard' || val === 'auto' ? val : 'auto';
  }

  const isSoftwareRenderer = name => SOFTWARE_RE.test(String(name || ''));

  function resolveQualityDecision({ requested = 'auto', isWebGL2 = false, hasFloatColorBuffer = false, rendererName = '' } = {}) {
    if (requested === 'standard') return { mode: 'standard', fallbackReason: 'requested-standard' };
    if (!isWebGL2) return { mode: 'standard', fallbackReason: 'webgl1-only' };
    if (!hasFloatColorBuffer) return { mode: 'standard', fallbackReason: 'no-half-float-render-target' };
    if (requested === 'auto' && isSoftwareRenderer(rendererName)) return { mode: 'standard', fallbackReason: 'software-renderer' };
    return { mode: 'enhanced', fallbackReason: null };
  }

  // Exact inverse of PerspectiveCamera.updateProjectionMatrix(), preserving enabled setViewOffset().
  function computeFrustumParams(camera, fallbackAspect = 16 / 9) {
    const fov = Number(camera?.fov) || 52;
    const zoom = Math.max(1e-4, Number(camera?.zoom) || 1);
    const aspect = Math.max(1e-4, Number(camera?.aspect) || fallbackAspect);
    const tanHalfY = Math.tan((fov * Math.PI) / 360) / zoom;
    const fullH = 2 * tanHalfY;
    const fullW = aspect * fullH;
    let left = -0.5 * fullW, top = 0.5 * fullH, width = fullW, height = fullH;
    const view = camera?.view;
    if (view && view.enabled && view.fullWidth > 0 && view.fullHeight > 0) {
      left += (view.offsetX / view.fullWidth) * fullW;
      top -= (view.offsetY / view.fullHeight) * fullH;
      width *= view.width / view.fullWidth;
      height *= view.height / view.fullHeight;
    }
    return { left, bottom: top - height, width, height, tanHalfY, aspect };
  }

  function easeFlight(u) {
    const t = clamp(u, 0, 1);
    const s = t * t * (3 - 2 * t);
    return s + (1 - Math.pow(1 - t, 3.4) - s) * t;
  }

  function computeFlightDuration(distance, angleRad, reducedMotion) {
    return reducedMotion ? 0 : Math.round(clamp(560 + distance * 42 + angleRad * 210, 620, 1080));
  }

  function evalIdleOffset(timeSec, reducedMotion) {
    if (reducedMotion) return { x: 0, y: 0, z: 0 };
    const t = Number(timeSec) || 0;
    return {
      x: Math.sin(t * 0.41) * 0.011 + Math.sin(t * 0.19 + 1.3) * 0.005,
      y: Math.sin(t * 0.33 + 0.7) * 0.0055 + Math.cos(t * 0.17) * 0.0025,
      z: Math.cos(t * 0.27 + 2.1) * 0.004
    };
  }

  function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const FS_VERT = `#version 300 es
precision highp float;
in vec3 position;
out vec2 vUv;
void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

  const FS_HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uRes;
in vec2 vUv;
out vec4 fragColor;\n`;

  const HASH_GLSL = `
float hash21(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y); }
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }\n`;

  const LIN_DEPTH_GLSL = `
float linDepth(vec2 uv){ float d = textureLod(tDepth, clamp(uv, 0.0, 1.0), 0.0).r;
  return (2.0 * uNear * uFar) / max(1e-4, uFar + uNear - (d * 2.0 - 1.0) * (uFar - uNear)); }\n`;

  // Analytical 5-bay West-wall aperture matching classroom.glb (x=-7.58, y in [1.52,4.41], transom 3.72, bays 0.88+k*2.56).
  const WINDOW_SHADOW_GLSL = `
float westWindowMask(vec3 wp, vec3 sunDir, out float rayDist){
  rayDist = 0.0;
  if (sunDir.x >= -0.05) return 0.0;
  float tWin = (-7.58 - wp.x) / sunDir.x;
  if (tWin < 0.0 || tWin > 18.0) return 0.0;
  rayDist = tWin;
  float wy = wp.y + sunDir.y * tWin, wz = wp.z + sunDir.z * tWin;
  float soft = clamp(0.024 + tWin * 0.022, 0.024, 0.32);
  float openY = smoothstep(1.52 - soft, 1.52 + soft, wy) * smoothstep(4.41 + soft, 4.41 - soft, wy);
  float openZ = smoothstep(-0.37 - soft, -0.37 + soft, wz) * smoothstep(12.37 + soft, 12.37 - soft, wz);
  if (openY * openZ <= 0.001) return 0.0;
  float transom = smoothstep(0.05, 0.05 + soft * 0.65, abs(wy - 3.72));
  float bay = mod(wz - 0.88 + 1.28, 2.56) - 1.28;
  float midM = smoothstep(0.055, 0.055 + soft * 0.65, abs(bay));
  float edgeM = smoothstep(0.085, 0.085 + soft * 0.72, 1.28 - abs(bay));
  return openY * openZ * mix(0.05, 1.0, transom * midM * edgeM);
}
float sampleSunShadow(vec3 wp, float bias){
  if (uHasShadow < 0.5) return 1.0;
  vec4 sc = uShadowMatrix * vec4(wp, 1.0);
  vec3 pr = sc.xyz / max(sc.w, 1e-5) * 0.5 + 0.5;
  if (pr.x <= 0.002 || pr.x >= 0.998 || pr.y <= 0.002 || pr.y >= 0.998 || pr.z >= 0.999) return 0.0;
  return pr.z - bias <= textureLod(uShadowMap, pr.xy, 0.0).r ? 1.0 : 0.0;
}\n`;

  function probeRendererName(gl) {
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      return String(gl.getParameter(dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    } catch { return ''; }
  }

  function stripVer(s) { return s.replace(/^#version 300 es\n/, ''); }
  function verifyProgram(gl, vSrc, fSrc, label) {
    const compile = (type, src, tag) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src); gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { const msg = gl.getShaderInfoLog(sh); gl.deleteShader(sh); throw new Error(`${label} ${tag}: ${msg || 'compile failed'}`); }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, vSrc, 'vs'), fs = compile(gl.FRAGMENT_SHADER, fSrc, 'fs'), prog = gl.createProgram();
    try {
      gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(`${label} link: ${gl.getProgramInfoLog(prog) || 'link failed'}`);
    } finally { gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteProgram(prog); }
  }

  function isFramebufferComplete(renderer, gl, rt) {
    const prev = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(rt);
      return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    } catch { return false; } finally { renderer.setRenderTarget(prev); }
  }

  // Directional seminar-room PMREM: dark warm negative fill preserves iron/walnut depth,
  // while bright West-window & soft cool clerestory panels sculpt specular metal & glaze highlights.
  function bakeDaylightIBL(THREE, renderer) {
    if (typeof THREE.PMREMGenerator !== 'function') return null;
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const boxGeo = new THREE.BoxGeometry(1, 1, 0.2);
    const mats = [];
    try {
      envScene.background = new THREE.Color(0x1f1c18);
      const cards = [
        [[-7.8, 2.5, 1.4], [9.2, 4.2, 1], 0xffebd0, 4.5],
        [[-5.2, 6.4, 4.8], [7.0, 3.2, 1], 0xdfecff, 1.55],
        [[0.0, 7.6, 0.8], [8.8, 1.8, 1], 0xfff3dc, 1.65],
        [[7.6, 5.0, 4.2], [7.5, 3.8, 1], 0x92b6e0, 1.15],
        [[0.0, -6.0, 1.8], [12, 12, 1], 0x3b2f23, 0.68]
      ];
      for (const [pos, scale, color, intensity] of cards) {
        const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) });
        mats.push(mat);
        const m = new THREE.Mesh(boxGeo, mat);
        m.position.set(...pos); m.scale.set(...scale); m.lookAt(0, 0, 0);
        envScene.add(m);
      }
      return pmrem.fromScene(envScene, 0.045);
    } finally {
      boxGeo.dispose(); mats.forEach(m => m.dispose()); pmrem.dispose();
    }
  }

  function tuneMaterialEnv(root, tuned) {
    if (!root) return;
    root.traverse(node => {
      if (!node.isMesh || !node.material) return;
      for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
        if (!mat?.isMeshStandardMaterial || tuned.has(mat)) continue;
        tuned.add(mat);
        const name = String(mat.name || '');
        if (/western sky/i.test(name)) mat.envMapIntensity = 0.0;
        else if (/slate|chalk/i.test(name) || node.name.startsWith('Board_')) mat.envMapIntensity = 0.06;
        else if (/diffuser/i.test(name)) mat.envMapIntensity = 0.15;
        else if (/glazed function/i.test(name)) mat.envMapIntensity = 0.78;
        else if ((mat.metalness || 0) >= 0.4) mat.envMapIntensity = 0.82;
        else if (/terrazzo/i.test(name)) mat.envMapIntensity = 0.36;
        else if (/oak|walnut/i.test(name)) mat.envMapIntensity = 0.24;
        else if (/limewash|upholstery|paper/i.test(name)) mat.envMapIntensity = 0.14;
        else mat.envMapIntensity = 0.22;
      }
    });
  }

  function createDustField(THREE, uSunDir, uShadowMap, uShadowMatrix, uHasShadow) {
    const count = 176, rand = seededRandom(20261210);
    const pos = new Float32Array(count * 3), seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = -7.25 + Math.pow(rand(), 1.38) * 10.4;
      pos[i * 3 + 1] = 0.85 + rand() * 3.8;
      pos[i * 3 + 2] = 0.95 + rand() * 9.8;
      seed[i * 4] = rand() * Math.PI * 2;
      seed[i * 4 + 1] = 0.45 + rand() * 0.75;
      seed[i * 4 + 2] = 0.65 + rand() * 0.95;
      seed[i * 4 + 3] = 0.42 + rand() * 0.58;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const uTime = { value: 0 }, uHeight = { value: 900 }, uOpacity = { value: 0.36 };
    const vertSrc = `#version 300 es
precision highp float;
in vec3 position; in vec4 aSeed;
uniform mat4 modelViewMatrix, projectionMatrix, uShadowMatrix;
uniform sampler2D uShadowMap;
uniform vec3 uSunDir;
uniform float uTime, uHeight, uHasShadow;
out float vAlpha;
${WINDOW_SHADOW_GLSL}
void main(){
  float ph = uTime * 0.24 * aSeed.y + aSeed.x;
  vec3 wp = position + vec3(sin(ph * 0.73 + position.y * 0.9) * 0.14, cos(ph * 0.51 + position.x * 0.8) * 0.10, sin(ph * 0.61 + position.z * 0.7) * 0.12);
  float rayDist = 0.0, win = westWindowMask(wp, uSunDir, rayDist);
  float sh = win > 0.01 ? sampleSunShadow(wp, 0.0016) : 0.0;
  vec4 mv = modelViewMatrix * vec4(wp, 1.0);
  float dist = max(0.35, -mv.z);
  float twinkle = 0.68 + 0.32 * sin(uTime * 1.15 * aSeed.y + aSeed.x * 2.3);
  vAlpha = win * sh * exp(-rayDist * 0.14) * aSeed.w * smoothstep(0.55, 1.8, dist) * smoothstep(0.85, 2.1, wp.z) * twinkle;
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp((0.025 * aSeed.z * uHeight) / dist, 1.8, 9.0);
}`;
    const fragSrc = `#version 300 es
precision highp float;
in float vAlpha; uniform float uOpacity; out vec4 fragColor;
void main(){
  if (vAlpha <= 0.005) discard;
  vec2 c = gl_PointCoord * 2.0 - 1.0; float r2 = dot(c, c); if (r2 > 1.0) discard;
  float a = pow(1.0 - r2, 1.9) * vAlpha * uOpacity;
  fragColor = vec4(vec3(1.0, 0.92, 0.74) * a * 1.5, a);
}`;
    const mat = new THREE.RawShaderMaterial({
      vertexShader: stripVer(vertSrc), fragmentShader: stripVer(fragSrc), glslVersion: THREE.GLSL3,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime, uHeight, uOpacity, uSunDir, uShadowMap, uShadowMatrix, uHasShadow }
    });
    const points = new THREE.Points(geo, mat);
    points.name = 'Classroom_FX_SunlitDust';
    points.frustumCulled = false; points.castShadow = false; points.receiveShadow = false;
    points.userData.fxIgnoreDepth = true; points.renderOrder = 3;
    return { points, vertSrc, fragSrc, uTime, uHeight, uOpacity, dispose() { geo.dispose(); mat.dispose(); } };
  }

  function createClassroomStageFX({ THREE, renderer, scene, camera, hemi, sun, fill, requestedQuality = 'auto', reducedMotion = false, dprCap = DPR_CAP }) {
    const gl = renderer.getContext();
    const isWebGL2 = Boolean(renderer.capabilities?.isWebGL2);
    const hasFloatColorBuffer = isWebGL2 && Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    if (isWebGL2) { gl.getExtension('OES_texture_float_linear'); gl.getExtension('OES_texture_half_float_linear'); }
    const decision = resolveQualityDecision({ requested: requestedQuality, isWebGL2, hasFloatColorBuffer, rendererName: probeRendererName(gl) });
    const state = {
      active: false, renderMode: 'standard', requestedQuality, fallbackReason: decision.fallbackReason,
      isWebGL2, msaaSamples: 0, passes: [], shadowBakeCount: 0, dpr: renderer.getPixelRatio()
    };
    const noop = { state, resize() {}, bakeShadow() {}, syncMaterials() {}, render(c) { renderer.render(scene, c || camera); }, dispose() {} };
    if (decision.mode !== 'enhanced') return noop;

    const targets = [], materials = [], tuned = new WeakSet();
    const saved = {
      hemi: hemi?.intensity ?? 1.8, hemiGround: hemi?.groundColor?.getHex?.() ?? 0xa0a89b,
      sun: sun?.intensity ?? 1.72, fill: fill?.intensity ?? 0.8,
      toneMapping: renderer.toneMapping, exposure: renderer.toneMappingExposure,
      autoClear: renderer.autoClear, environment: scene.environment, dpr: renderer.getPixelRatio()
    };
    const fsGeo = new THREE.BufferGeometry();
    fsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const fsCam = new THREE.Camera();
    const fallbackTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
    fallbackTex.minFilter = fallbackTex.magFilter = THREE.NearestFilter; fallbackTex.needsUpdate = true;
    let envRT = null, dust = null, depthMat = null, disposed = false, widthPx = 2, heightPx = 2;

    const cleanup = () => {
      if (dust) { scene.remove(dust.points); dust.dispose(); dust = null; }
      targets.forEach(rt => rt.dispose()); targets.length = 0;
      materials.forEach(m => m.dispose()); materials.length = 0;
      depthMat?.dispose(); depthMat = null;
      envRT?.dispose(); envRT = null;
      fsGeo.dispose(); fallbackTex.dispose();
      scene.environment = saved.environment;
      if (hemi) { hemi.intensity = saved.hemi; hemi.groundColor?.setHex?.(saved.hemiGround); }
      if (sun) sun.intensity = saved.sun;
      if (fill) fill.intensity = saved.fill;
      renderer.toneMapping = saved.toneMapping; renderer.toneMappingExposure = saved.exposure;
      renderer.autoClear = saved.autoClear; renderer.setPixelRatio(saved.dpr); state.dpr = saved.dpr;
    };

    const makeTarget = ({ scale = 1, w = 0, h = 0, samples = 0, depth = false, depthTexture = false, filter = THREE.LinearFilter } = {}) => {
      const tw = w || Math.max(2, Math.round(widthPx * scale)), th = h || Math.max(2, Math.round(heightPx * scale));
      const rt = new THREE.WebGLRenderTarget(tw, th, {
        samples, depthBuffer: depth || depthTexture, stencilBuffer: false, type: THREE.HalfFloatType,
        minFilter: filter, magFilter: filter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: false
      });
      if (depthTexture) {
        const dt = new THREE.DepthTexture(tw, th, THREE.UnsignedIntType);
        dt.minFilter = dt.magFilter = THREE.NearestFilter;
        dt.wrapS = dt.wrapT = THREE.ClampToEdgeWrapping;
        rt.depthTexture = dt;
      }
      rt._fxScale = scale; rt._fxFixed = Boolean(w); targets.push(rt);
      return rt;
    };

    const makePass = (label, fragBody, uniformsInit = {}) => {
      const fullFrag = FS_HEAD + fragBody;
      verifyProgram(gl, FS_VERT, fullFrag, label);
      const uniforms = { uRes: { value: new THREE.Vector2(2, 2) } };
      for (const [k, v] of Object.entries(uniformsInit)) uniforms[k] = v && typeof v === 'object' && 'value' in v ? v : { value: v };
      const mat = new THREE.RawShaderMaterial({
        vertexShader: stripVer(FS_VERT), fragmentShader: stripVer(fullFrag), glslVersion: THREE.GLSL3,
        uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending
      });
      materials.push(mat);
      const mesh = new THREE.Mesh(fsGeo, mat); mesh.frustumCulled = false;
      const pScene = new THREE.Scene(); pScene.add(mesh); pScene.matrixWorldAutoUpdate = false;
      return {
        u: uniforms,
        render(out) { uniforms.uRes.value.set(out ? out.width : widthPx, out ? out.height : heightPx); renderer.setRenderTarget(out); renderer.render(pScene, fsCam); }
      };
    };

    try {
      const size = renderer.getSize(new THREE.Vector2());
      const dpr = Math.min(globalThis.devicePixelRatio || 1, dprCap);
      renderer.setPixelRatio(dpr);
      widthPx = Math.max(2, Math.round((size.x || 2) * dpr));
      heightPx = Math.max(2, Math.round((size.y || 2) * dpr));

      const maxS = Math.min(4, Number(renderer.capabilities?.maxSamples ?? gl.getParameter(gl.MAX_SAMPLES)) || 0);
      let msaaSamples = maxS >= 4 ? 4 : maxS >= 2 ? 2 : 0;
      let colorRt = makeTarget({ depth: true, samples: msaaSamples });
      if (msaaSamples > 0 && !isFramebufferComplete(renderer, gl, colorRt)) {
        targets.pop().dispose(); msaaSamples = 0; colorRt = makeTarget({ depth: true, samples: 0 });
      }
      if (!isFramebufferComplete(renderer, gl, colorRt)) throw new Error('HDR color framebuffer is incomplete');
      const depthRt = makeTarget({ scale: 1, depth: true, depthTexture: true, filter: THREE.NearestFilter });
      if (!isFramebufferComplete(renderer, gl, depthRt)) throw new Error('Linear depth framebuffer is incomplete');

      const shadowRt = makeTarget({ w: 1024, h: 1024, depth: true, depthTexture: true, filter: THREE.NearestFilter });
      const aoRt = makeTarget({ scale: 0.5 }), aoBlurRt = makeTarget({ scale: 0.5 }), volRt = makeTarget({ scale: 0.5 });
      const bDown = [], bUp = [];
      for (let i = 0; i < BLOOM_MIPS; i++) { const s = 1 / (2 << i); bDown.push(makeTarget({ scale: s })); bUp.push(makeTarget({ scale: s })); }
      const fxaaRt = msaaSamples === 0 ? makeTarget({ scale: 1 }) : null;

      const uSunDir = { value: new THREE.Vector3(-7.8, 5.9, 3.5).normalize() };
      if (sun?.target) uSunDir.value.copy(sun.position).sub(sun.target.position).normalize();
      const uShadowMatrix = { value: new THREE.Matrix4() }, uShadowMap = { value: shadowRt.depthTexture || fallbackTex };
      const uHasShadow = { value: 0 }, uFrustum = { value: new THREE.Vector4(-1, -1, 2, 2) };
      const shadowTarget = new THREE.Vector3(0.2, 1.4, 4.4);
      const shadowCam = new THREE.OrthographicCamera(-11.5, 11.5, 11.5, -11.5, 0.5, 38.0);
      depthMat = new THREE.MeshDepthMaterial();

      const aoPass = makePass('ssao', `
uniform sampler2D tDepth; uniform vec4 uFrustum; uniform float uNear, uFar, uRadius, uBias;
${HASH_GLSL}${LIN_DEPTH_GLSL}
vec3 viewPos(vec2 uv, float z){ return vec3((uFrustum.xy + uv * uFrustum.zw) * z, -z); }
void main(){
  if (textureLod(tDepth, vUv, 0.0).r >= 0.9992){ fragColor = vec4(1.0); return; }
  float z0 = linDepth(vUv); vec3 P = viewPos(vUv, z0); vec2 px = 1.0 / max(uRes, vec2(1.0));
  float zR = linDepth(vUv + vec2(px.x, 0)), zL = linDepth(vUv - vec2(px.x, 0));
  float zU = linDepth(vUv + vec2(0, px.y)), zD = linDepth(vUv - vec2(0, px.y));
  vec3 dX = abs(zR - z0) < abs(zL - z0) ? viewPos(vUv + vec2(px.x, 0), zR) - P : P - viewPos(vUv - vec2(px.x, 0), zL);
  vec3 dY = abs(zU - z0) < abs(zD - z0) ? viewPos(vUv + vec2(0, px.y), zU) - P : P - viewPos(vUv - vec2(0, px.y), zD);
  vec3 N = normalize(cross(dX, dY) + vec3(0.0, 0.0, 1e-6));
  vec2 rad = clamp(vec2(uRadius / max(z0 * uFrustum.z, 0.08), uRadius / max(z0 * uFrustum.w, 0.08)), vec2(0.0028), vec2(0.058));
  float rot = ign(gl_FragCoord.xy) * 6.2831853, occ = 0.0, wSum = 0.0;
  for (int i = 0; i < 12; i++){
    float fi = float(i), r = sqrt((fi + 0.5) / 12.0), a = fi * 2.39996323 + rot;
    vec2 suv = vUv + vec2(cos(a), sin(a)) * rad * r;
    if (suv.x <= 0.001 || suv.x >= 0.999 || suv.y <= 0.001 || suv.y >= 0.999) continue;
    vec3 diff = viewPos(suv, linDepth(suv)) - P; float dist = length(diff) + 1e-5;
    occ += max(dot(N, diff / dist) - uBias, 0.0) * smoothstep(uRadius * 1.45, uRadius * 0.14, dist);
    wSum += 1.0;
  }
  fragColor = vec4(vec3(clamp(1.0 - (occ / max(wSum, 1.0)) * 2.15, 0.16, 1.0)), 1.0);
}`, { tDepth: fallbackTex, uFrustum, uNear: camera.near, uFar: camera.far, uRadius: 0.6, uBias: 0.052 });

      const aoBlurPass = makePass('ssao-blur', `
uniform sampler2D tAo, tDepth; uniform float uNear, uFar;
${LIN_DEPTH_GLSL}
void main(){
  vec2 px = 1.35 / max(uRes, vec2(1.0)); float z0 = linDepth(vUv), acc = texture(tAo, vUv).r * 2.0, wSum = 2.0;
  float sharp = 1.0 / max(z0 * 0.05, 0.03);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    if (x == 0 && y == 0) continue;
    vec2 suv = clamp(vUv + vec2(float(x), float(y)) * px, 0.0, 1.0);
    float w = exp(-abs(linDepth(suv) - z0) * sharp);
    acc += texture(tAo, suv).r * w; wSum += w;
  }
  fragColor = vec4(vec3(acc / wSum), 1.0);
}`, { tAo: fallbackTex, tDepth: fallbackTex, uNear: camera.near, uFar: camera.far });

      const volPass = makePass('volumetrics', `
uniform vec3 uFw,uRt,uUp,uCamPos,uSunDir;uniform vec4 uFrustum;uniform mat4 uShadowMatrix;uniform sampler2D uShadowMap,tDepth;uniform float uNear,uFar,uHasShadow,uTime,uStrength;
${HASH_GLSL}${LIN_DEPTH_GLSL}${WINDOW_SHADOW_GLSL}
void main(){
 if(uStrength<=.0005){fragColor=vec4(0,0,0,1);return;}
 vec2 pl=uFrustum.xy+vUv*uFrustum.zw;vec3 rd=normalize(uFw+uRt*pl.x+uUp*pl.y);
 vec3 inv=1./mix(rd,vec3(1e-5),lessThan(abs(rd),vec3(1e-5)));
 vec3 tA=(vec3(-7.58,.08,.25)-uCamPos)*inv,tB=(vec3(5.2,4.95,11.75)-uCamPos)*inv;
 float t0=max(max(min(tA.x,tB.x),min(tA.y,tB.y)),max(min(tA.z,tB.z),uNear)),t1=min(min(max(tA.x,tB.x),max(tA.y,tB.y)),max(tA.z,tB.z));
 if(textureLod(tDepth,vUv,0.).r<.9999)t1=min(t1,linDepth(vUv)/max(dot(rd,uFw),.12));
 if(t1<=t0+.01){fragColor=vec4(0,0,0,1);return;}
 float jit=ign(gl_FragCoord.xy),ph=.44+.56*pow(max(.5+.5*dot(rd,uSunDir),0.),2.3);vec3 acc=vec3(0);
 for(int i=0;i<24;i++){
  float f0=(float(i)+jit)/24.,f1=(float(i+1)+jit)/24.,s0=mix(f0,f0*f0,.28),s1=mix(f1,f1*f1,.28);
  float tm=t0+(t1-t0)*.5*(s0+s1),dt=(t1-t0)*(s1-s0),rdst=0.;vec3 p=uCamPos+rd*tm;
  float win=westWindowMask(p,uSunDir,rdst);
  if(win>.005){float vis=sampleSunShadow(p,.0018);if(vis>.005){
   float dr=.84+.28*vNoise(p.yz*.44+vec2(-uTime*.018,uTime*.011));
   float sp=exp(-rdst*.19)*dr+.16/(1.+rdst*rdst*.85);
   float gd=smoothstep(.65,2.35,p.z)*smoothstep(uNear+.25,uNear+1.35,tm);
   acc+=vec3(1.,.9,.7)*(win*vis*sp*ph*gd*uStrength*dt);
  }}
 }
 fragColor=vec4(min(acc,vec3(.34)),1.);
}`, { uFw: new THREE.Vector3(0, 0, -1), uRt: new THREE.Vector3(1, 0, 0), uUp: new THREE.Vector3(0, 1, 0), uCamPos: new THREE.Vector3(), uSunDir, uFrustum, uShadowMatrix, uShadowMap, tDepth: fallbackTex, uNear: camera.near, uFar: camera.far, uHasShadow, uTime: 0, uStrength: 0.056 });

      const bloomDown = makePass('bloom-down', `
uniform sampler2D tA; uniform vec2 uPx; uniform float uThr, uKnee, uFirst;
vec3 tap(vec2 d){
  vec3 c = clamp(texture(tA, vUv + d * uPx).rgb, vec3(0.0), vec3(24.0));
  if (uFirst > 0.5){ float br = max(c.r, max(c.g, c.b)); float rq = clamp(br - uThr + uKnee, 0.0, 2.0 * uKnee);
    c *= max((rq * rq) / max(4.0 * uKnee, 1e-4), br - uThr) / max(br, 1e-4); }
  return c;
}
void main(){
  vec3 c = tap(vec2(0)) * 0.125 + (tap(vec2(-1,-1)) + tap(vec2(1,-1)) + tap(vec2(-1,1)) + tap(vec2(1,1))) * 0.125
    + (tap(vec2(-2,0)) + tap(vec2(2,0)) + tap(vec2(0,-2)) + tap(vec2(0,2))) * 0.0625
    + (tap(vec2(-2,-2)) + tap(vec2(2,-2)) + tap(vec2(-2,2)) + tap(vec2(2,2))) * 0.03125;
  fragColor = vec4(c, 1.0);
}`, { tA: fallbackTex, uPx: new THREE.Vector2(), uThr: 1.02, uKnee: 0.2, uFirst: 0 });

      const bloomUp = makePass('bloom-up', `
uniform sampler2D tA, tB; uniform vec2 uPx; uniform float uRadius;
void main(){
  vec3 c = vec3(0.0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++)
    c += float((x == 0 ? 2 : 1) * (y == 0 ? 2 : 1)) * texture(tA, vUv + vec2(float(x), float(y)) * uPx).rgb;
  fragColor = vec4(texture(tB, vUv).rgb + (c / 16.0) * uRadius, 1.0);
}`, { tA: fallbackTex, tB: fallbackTex, uPx: new THREE.Vector2(), uRadius: 0.84 });

      const postPass = makePass('post', `
uniform sampler2D tColor, tAo, tVol, tBloom; uniform vec2 uVolSize;
uniform float uAoStr, uBloomStr, uExp, uPower, uSat, uVig;
${HASH_GLSL}
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 toSrgb(vec3 c){ c = max(c, vec3(0.0)); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
vec3 agxPunchy(vec3 v){
  const mat3 M = mat3(0.84247906, 0.04232824, 0.04237565, 0.07843360, 0.87846864, 0.07843360, 0.07922375, 0.07916613, 0.87914297);
  const mat3 I = mat3(1.19687901, -0.05289685, -0.05297164, -0.09802088, 1.15190313, -0.09804345, -0.09902974, -0.09896118, 1.15107367);
  v = clamp(log2(max(M * max(v, vec3(0.0)), 1e-10)), -12.47393, 4.026069);
  v = (v + 12.47393) / 16.5;
  vec3 x2 = v * v, x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  vec3 lin = pow(max(I * v, 0.0), vec3(2.2));
  lin = pow(lin, vec3(uPower));
  return max(mix(vec3(luma(lin)), lin, uSat), 0.0);
}
void main(){
  vec3 col = max(texture(tColor, vUv).rgb, vec3(0.0));
  float lum = luma(col), ao = texture(tAo, vUv).r;
  float aoAmt = clamp((1.0 - ao) * uAoStr / (1.0 + lum * lum * 0.42), 0.0, 0.72);
  col *= mix(vec3(1.0), vec3(0.20, 0.16, 0.12), aoAmt);
  vec2 vpx = 1.65 / max(uVolSize, vec2(1.0));
  vec3 vol = texture(tVol, vUv).rgb * 0.28
    + (texture(tVol, clamp(vUv + vec2(1.0, 0.333) * vpx, 0.001, 0.999)).rgb
    +  texture(tVol, clamp(vUv - vec2(1.0, 0.333) * vpx, 0.001, 0.999)).rgb
    +  texture(tVol, clamp(vUv + vec2(-0.333, 1.0) * vpx, 0.001, 0.999)).rgb
    +  texture(tVol, clamp(vUv - vec2(-0.333, 1.0) * vpx, 0.001, 0.999)).rgb) * 0.18;
  col = toSrgb(agxPunchy((col + vol + texture(tBloom, vUv).rgb * uBloomStr) * uExp));
  vec2 d = vUv - 0.5;
  col *= 1.0 - uVig * smoothstep(0.42, 1.22, length(d * vec2((uRes.x / max(uRes.y, 1.0)) * 0.65, 1.0)));
  float tri = hash21(gl_FragCoord.xy) + hash21(gl_FragCoord.xy + vec2(7.0, 13.0)) - 1.0;
  fragColor = vec4(clamp(col + tri / 255.0, 0.0, 1.0), 1.0);
}`, { tColor: fallbackTex, tAo: fallbackTex, tVol: fallbackTex, tBloom: fallbackTex, uVolSize: new THREE.Vector2(640, 360), uAoStr: 0.84, uBloomStr: 0.17, uExp: 1.26, uPower: 1.26, uSat: 1.16, uVig: 0.075 });

      const fxaaPass = fxaaRt ? makePass('fxaa', `
uniform sampler2D tA;
float fl(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }
void main(){
  vec2 px = 1.0 / max(uRes, vec2(1.0));
  vec3 m = texture(tA, vUv).rgb, nw = texture(tA, vUv - px).rgb, ne = texture(tA, vUv + vec2(px.x, -px.y)).rgb, sw = texture(tA, vUv + vec2(-px.x, px.y)).rgb, se = texture(tA, vUv + px).rgb;
  float lM = fl(m), lNW = fl(nw), lNE = fl(ne), lSW = fl(sw), lSE = fl(se);
  float lo = min(lM, min(min(lNW, lNE), min(lSW, lSE))), hi = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
  if (hi - lo < max(0.0312, hi * 0.10)){ fragColor = vec4(m, 1.0); return; }
  vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
  dir = clamp(dir / (min(abs(dir.x), abs(dir.y)) + max((lNW + lNE + lSW + lSE) * 0.03125, 1.0 / 128.0)), vec2(-8.0), vec2(8.0)) * px;
  vec3 a = 0.5 * (texture(tA, vUv + dir * (1.0 / 3.0 - 0.5)).rgb + texture(tA, vUv + dir * (2.0 / 3.0 - 0.5)).rgb);
  vec3 b = a * 0.5 + 0.25 * (texture(tA, vUv - dir * 0.5).rgb + texture(tA, vUv + dir * 0.5).rgb);
  float lB = fl(b); fragColor = vec4((lB < lo || lB > hi) ? a : b, 1.0);
}`, { tA: fallbackTex }) : null;

      dust = createDustField(THREE, uSunDir, uShadowMap, uShadowMatrix, uHasShadow);
      verifyProgram(gl, dust.vertSrc, dust.fragSrc, 'dust');
      scene.add(dust.points);

      envRT = bakeDaylightIBL(THREE, renderer);
      if (envRT) scene.environment = envRT.texture;
      if (hemi) { hemi.intensity = 1.18; hemi.groundColor?.setHex?.(0x9c9282); }
      if (sun) sun.intensity = 2.42;
      if (fill) fill.intensity = 0.36;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.autoClear = false;

      const tmpFw = new THREE.Vector3(), tmpRt = new THREE.Vector3(), tmpUp = new THREE.Vector3();
      const renderOverride = (rt, cam, clearHex, shouldHide) => {
        const hidden = [];
        scene.traverse(o => { if (o.visible && shouldHide(o)) { hidden.push(o); o.visible = false; } });
        const prevMat = scene.overrideMaterial, prevBg = scene.background, prevAuto = renderer.shadowMap.autoUpdate;
        scene.overrideMaterial = depthMat; scene.background = null; renderer.shadowMap.autoUpdate = false;
        try {
          renderer.setRenderTarget(rt); renderer.setClearColor(clearHex, 1); renderer.clear(true, true, false);
          renderer.render(scene, cam);
        } finally {
          scene.overrideMaterial = prevMat; scene.background = prevBg; renderer.shadowMap.autoUpdate = prevAuto;
          for (const o of hidden) o.visible = true;
        }
      };

      const bakeShadow = () => {
        if (disposed) return;
        if (sun?.target) uSunDir.value.copy(sun.position).sub(sun.target.position).normalize();
        shadowCam.position.copy(shadowTarget).addScaledVector(uSunDir.value, 18.0);
        shadowCam.lookAt(shadowTarget); shadowCam.updateProjectionMatrix(); shadowCam.updateMatrixWorld(true);
        uShadowMatrix.value.multiplyMatrices(shadowCam.projectionMatrix, shadowCam.matrixWorldInverse);
        renderOverride(shadowRt, shadowCam, 0x000000, o => (o.isMesh || o.isPoints || o.isLine) && (!o.isMesh || !o.castShadow));
        renderer.setRenderTarget(null);
        uShadowMap.value = shadowRt.depthTexture || fallbackTex;
        uHasShadow.value = shadowRt.depthTexture ? 1 : 0;
        state.shadowBakeCount++;
      };

      const resize = (cssW, cssH) => {
        if (disposed || cssW < 1 || cssH < 1) return;
        const nextDpr = Math.min(globalThis.devicePixelRatio || 1, dprCap);
        renderer.setPixelRatio(nextDpr); renderer.setSize(cssW, cssH, false);
        widthPx = Math.max(2, Math.round(cssW * nextDpr)); heightPx = Math.max(2, Math.round(cssH * nextDpr));
        state.dpr = nextDpr;
        for (const rt of targets) {
          if (rt._fxFixed) continue;
          const tw = Math.max(2, Math.round(widthPx * rt._fxScale)), th = Math.max(2, Math.round(heightPx * rt._fxScale));
          if (rt.width !== tw || rt.height !== th) rt.setSize(tw, th);
        }
      };

      const render = (activeCam = camera, timeSec = 0, reduceMotionNow = reducedMotion) => {
        if (disposed) return;
        const t = reduceMotionNow ? 0 : timeSec;
        activeCam.updateMatrixWorld(false);
        activeCam.getWorldDirection(tmpFw).normalize();
        tmpRt.setFromMatrixColumn(activeCam.matrixWorld, 0).normalize();
        tmpUp.setFromMatrixColumn(activeCam.matrixWorld, 1).normalize();
        const f = computeFrustumParams(activeCam, widthPx / Math.max(1, heightPx));
        uFrustum.value.set(f.left, f.bottom, f.width, f.height);

        const closeToBoards = clamp((5.4 - activeCam.position.z) / 1.8, 0, 1) * clamp(-tmpFw.z, 0, 1);
        const hazeScale = 1.0 - closeToBoards * 0.78;
        dust.uTime.value = t; dust.uHeight.value = heightPx; dust.uOpacity.value = 0.36 * hazeScale;

        renderer.setRenderTarget(colorRt);
        if (scene.background?.isColor) renderer.setClearColor(scene.background, 1);
        renderer.clear(true, true, false);
        renderer.render(scene, activeCam);

        renderOverride(depthRt, activeCam, 0xffffff, o => o.isPoints || o.isLine || Boolean(o.userData?.fxIgnoreDepth));

        aoPass.u.tDepth.value = depthRt.depthTexture; aoPass.u.uNear.value = activeCam.near; aoPass.u.uFar.value = activeCam.far;
        aoPass.render(aoRt);
        aoBlurPass.u.tAo.value = aoRt.texture; aoBlurPass.u.tDepth.value = depthRt.depthTexture;
        aoBlurPass.u.uNear.value = activeCam.near; aoBlurPass.u.uFar.value = activeCam.far;
        aoBlurPass.render(aoBlurRt);

        volPass.u.uFw.value.copy(tmpFw); volPass.u.uRt.value.copy(tmpRt); volPass.u.uUp.value.copy(tmpUp);
        volPass.u.uCamPos.value.copy(activeCam.position); volPass.u.tDepth.value = depthRt.depthTexture;
        volPass.u.uNear.value = activeCam.near; volPass.u.uFar.value = activeCam.far;
        volPass.u.uTime.value = t; volPass.u.uStrength.value = 0.056 * hazeScale;
        volPass.render(volRt);

        let srcTex = colorRt.texture, sw = colorRt.width, sh = colorRt.height;
        for (let i = 0; i < BLOOM_MIPS; i++) {
          bloomDown.u.tA.value = srcTex; bloomDown.u.uPx.value.set(1 / sw, 1 / sh); bloomDown.u.uFirst.value = i ? 0 : 1;
          bloomDown.render(bDown[i]); srcTex = bDown[i].texture; sw = bDown[i].width; sh = bDown[i].height;
        }
        let up = bDown[BLOOM_MIPS - 1];
        for (let i = BLOOM_MIPS - 2; i >= 0; i--) {
          bloomUp.u.tA.value = up.texture; bloomUp.u.tB.value = bDown[i].texture;
          bloomUp.u.uPx.value.set(1 / up.width, 1 / up.height); bloomUp.render(bUp[i]); up = bUp[i];
        }

        postPass.u.tColor.value = colorRt.texture; postPass.u.tAo.value = aoBlurRt.texture;
        postPass.u.tVol.value = volRt.texture; postPass.u.tBloom.value = bUp[0].texture;
        postPass.u.uVolSize.value.set(volRt.width, volRt.height);
        if (fxaaPass && fxaaRt) { postPass.render(fxaaRt); fxaaPass.u.tA.value = fxaaRt.texture; fxaaPass.render(null); }
        else postPass.render(null);
      };

      state.active = true; state.renderMode = 'enhanced'; state.fallbackReason = null;
      state.msaaSamples = msaaSamples; state.dpr = dpr;
      state.passes = [envRT && 'pmrem-ibl', 'hdr-color', 'depth', 'ssao', 'volumetrics', 'dust', 'bloom', 'agx-dither', fxaaPass && 'fxaa'].filter(Boolean);
      return {
        state, resize, bakeShadow, syncMaterials: root => tuneMaterialEnv(root || scene, tuned), render,
        dispose() { if (!disposed) { disposed = true; state.active = false; cleanup(); } }
      };
    } catch (error) {
      cleanup();
      state.active = false; state.renderMode = 'standard'; state.msaaSamples = 0; state.passes = [];
      state.fallbackReason = `init-error: ${String(error?.message || error)}`;
      return noop;
    }
  }

  window.ClassroomStageFX = {
    parseRequestedQuality, isSoftwareRenderer, resolveQualityDecision,
    computeFrustumParams, easeFlight, computeFlightDuration, evalIdleOffset, createClassroomStageFX
  };
})();
