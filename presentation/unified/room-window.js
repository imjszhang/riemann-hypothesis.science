/* 教室西窗：窗外就是世界本身。
 * The world photographs itself from where the glass stands (two square-on views, ±45° about the window's normal). The panes look
 * that picture up by direction, so walking about the room shifts the view the way a far landscape does. The room then
 * grades everything with its own tone curve; the shader undoes that curve first, so both renderers show the same colours. */
(() => {
  'use strict';
  const POWER = 1.26, SAT = 1.16, EXPOSURE = { day: 1.26, night: 1.15 }; // the room's own grade, see stage-fx.js
  const VERT = 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  const FRAG = `
uniform sampler2D tView; uniform vec2 uTan; uniform float uExp, uDirect; uniform mat3 uInvIn, uInvOut; varying vec3 vP;
float luma(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 curve(vec3 v){ vec3 x2 = v * v, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232; }
vec3 undo(vec3 s){
  vec3 l = mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), s));
  l = max((l - luma(l) * ${(1 - SAT).toFixed(3)}) / ${SAT.toFixed(3)}, 0.0);
  vec3 c = clamp(uInvOut * pow(l, vec3(${(1 / (2.2 * POWER)).toFixed(6)})), 0.0, 0.985), lo = vec3(0.0), hi = vec3(1.0);
  for (int i = 0; i < 12; i++) { vec3 m = (lo + hi) * 0.5, up = step(curve(m), c); lo = mix(lo, m, up); hi = mix(m, hi, up); }
  return clamp(uInvIn * exp2((lo + hi) * 0.5 * 16.5 - 12.47393) / uExp, 0.0, 5.0);
}
void main(){
  vec3 d = normalize(vP - cameraPosition); float side = d.z < 0.0 ? 0.0 : 1.0;
  vec3 f = normalize(vec3(-1.0, 0.0, side * 2.0 - 1.0)), r = vec3(-f.z, 0.0, f.x);
  float w = max(dot(d, f), 0.05); vec2 q = clamp(vec2(dot(d, r) / w / uTan.x, d.y / w / uTan.y) * 0.5 + 0.5, vec2(0.002), vec2(0.998));
  vec3 s = texture2D(tView, vec2((q.x + side) * 0.5, q.y)).rgb;
  gl_FragColor = vec4(uDirect > 0.5 ? s : undo(s), 1.0);
}`;

  /* Without a live world (no WebGL2) the pane still tells the truth: one hundred lights at their real heights, seen from the side. */
  function drawn(gammas, night) {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 512; const g = c.getContext('2d');
    const sky = g.createLinearGradient(0, 0, 0, 512); (night ? ['#0a1226', '#182842', '#2b3a4c'] : ['#4f7fa6', '#c7b592', '#f0cf98']).forEach((k, i) => sky.addColorStop(i / 2, k)); g.fillStyle = sky; g.fillRect(0, 0, 2048, 512);
    const a = gammas[0] || 14.13, b = gammas[gammas.length - 1] || 236.5;
    for (const v of gammas) { const x = 120 + (1800 * (v - a)) / Math.max(1, b - a), r = g.createRadialGradient(x, 250, 0, x, 250, 11); r.addColorStop(0, '#fffbe8'); r.addColorStop(0.3, 'rgba(255,220,150,.75)'); r.addColorStop(1, 'rgba(255,200,110,0)'); g.fillStyle = r; g.fillRect(x - 11, 239, 22, 22); }
    return c;
  }

  function create({ THREE, panes, gammas = [], direct = () => false }) {
    const inv = a => new THREE.Matrix3().fromArray(a).invert(), blank = drawn(gammas, false);
    const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
    let view = tex(blank), live = false, night = false;
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, toneMapped: false, uniforms: {
      tView: { value: view }, uTan: { value: new THREE.Vector2(1.1, 0.7) }, uExp: { value: EXPOSURE.day }, uDirect: { value: 0 },
      uInvIn: { value: inv([0.84247906, 0.04232824, 0.04237565, 0.0784336, 0.87846864, 0.0784336, 0.07922375, 0.07916613, 0.87914297]) },
      uInvOut: { value: inv([1.19687901, -0.05289685, -0.05297164, -0.09802088, 1.15190313, -0.09804345, -0.09902974, -0.09896118, 1.15107367]) } } });
    for (const m of panes) { m.material = mat; m.castShadow = false; }
    const swap = (c, tan) => { view.dispose(); view = tex(c); mat.uniforms.tView.value = view; mat.uniforms.uTan.value.set(tan[0], tan[1]); };
    return {
      get live() { return live; }, material: mat,
      setView(v) { live = true; swap(v.canvas, v.tan); },
      setNight(v) { night = Boolean(v); mat.uniforms.uExp.value = EXPOSURE[night ? 'night' : 'day']; mat.uniforms.uDirect.value = direct() ? 1 : 0; if (!live) swap(drawn(gammas, night), [1.1, 0.7]); },
      show(v) { for (const m of panes) m.visible = v; },
      dispose() { view.dispose(); mat.dispose(); }
    };
  }
  window.RoomWindow = Object.freeze({ create });
})();
