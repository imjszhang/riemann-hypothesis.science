/* The room, its west-window view and the flight all share one set of furnishings.
 * The original meshes stay in the GLB, hidden before the first shadow bake. */
(() => {
  'use strict';
  const furniture = /^(?:Audience_tier|Bench_writing_surface|Edge_band|Desk_standard|Bent_backrest|Chair_frame|Seat_cushion|Seat_shell|Bench_top|Bench_apron|Lectern_end)(?:\d+)?$/;

  function build(THREE, world, room) {
    let hidden = 0;
    let oakSource;
    room.traverse(node => {
      if (!node.isMesh) return;
      const name = node.name.replace(/[ .]/g, c => c === '.' ? '' : '_');
      if (name.startsWith('Bench_top')) oakSource = node.material;
      if (!furniture.test(name)) return;
      node.visible = false;
      node.castShadow = false;
      hidden++;
    });

    const desk = new THREE.Group();
    desk.name = 'Research desk';
    desk.position.set(0, 0, 4.02);
    world.add(desk);
    const solid = (color, metalness = 0, roughness = 0.61) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
    const brass = solid(0xe5b86f, 0.71, 0.29);
    const walnut = solid(0x633718, 0.02);
    const leather = solid(0x17423c);
    const oak = oakSource?.clone() || solid(0x90613a);
    const paper = solid(0xf8e8c4);
    const mesh = (parent, geo, mat, x = 0, y = 0, z = 0, shadow = false) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = shadow;
      if (!shadow) m.userData.fxIgnoreDepth = true;
      parent.add(m);
      return m;
    };
    const cube = new THREE.BoxGeometry(1, 1, 1);
    function box(parent, mat, x, y, z, w, h, d) {
      const m = mesh(parent, cube, mat, x, y, z, true);
      m.scale.set(w, h, d);
      return m;
    }
    function top(mat, y, w, d, h, bevel) {
      const outline = new THREE.Shape();
      outline.moveTo(-w/2, -d/2);
      outline.lineTo(w/2, -d/2);
      outline.lineTo(w/2, d/2);
      outline.lineTo(-w/2, d/2);
      outline.closePath();
      const geo = new THREE.ExtrudeGeometry(outline, {
        depth: h - 2 * bevel, bevelSegments: 3, bevelSize: bevel, bevelThickness: bevel
      });
      mesh(desk, geo, mat, 0, y + bevel, 0, true).rotation.x = -Math.PI/2;
    }
    // A single oak writing table. Shadow and reflected light sit on the actual surfaces.
    top(oak, 0.92, 2.92, 1.08, 0.08, 0.012);
    top(brass, 0.91, 2.88, 1.045, 0.01, 0.003);
    top(walnut, 0.87, 2.83, 1.01, 0.04, 0.006);
    for (const side of [-1, 1]) {
      const x = side * 1.13;
      box(desk, walnut, x, 0.825, 0, 0.19, 0.09, 0.92);
      box(desk, walnut, x, 0.077, 0, 0.20, 0.085, 0.95);
      for (const z of [-0.345, 0.345]) {
        box(desk, oak, x, 0.46, z, 0.129, 0.70, 0.135);
        box(desk, brass, x, 0.14, z, 0.142, 0.038, 0.145);
        box(desk, brass, x, 0.773, z, 0.142, 0.023, 0.145);
        box(desk, walnut, x, 0.02, z, 0.16, 0.04, 0.17);
      }
    }
    box(desk, walnut, 0, 0.803, 0, 2.11, 0.134, 0.82);
    box(desk, oak, 0, 0.809, 0.411, 2.04, 0.097, 0.024);
    for (const x of [-0.71, 0.71]) box(desk, brass, x, 0.81, 0.438, 0.13, 0.017, 0.024);
    box(desk, walnut, 0, 0.246, -0.34, 2.2, 0.072, 0.082);
    const horizontal = (parent, geo, mat, y) => {
      const m = mesh(parent, geo, mat, 0, y);
      m.rotation.x = -Math.PI/2;
      return m;
    };
    function glowTexture(stops) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
      for (const [offset, alpha] of stops) fade.addColorStop(offset, 'rgba(255,255,255,' + alpha + ')');
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(canvas);
    }
    const soft = glowTexture([[0, 1], [0.22, 0.7], [0.52, 0.24], [1, 0]]);
    const shade = new THREE.MeshBasicMaterial({ color: 0x291707, map: soft, transparent: true, opacity: 0.66, depthWrite: false });
    horizontal(desk, new THREE.PlaneGeometry(4.9, 2.65), shade, 0.005);
    for (const x of [-1.13, 1.13]) horizontal(desk, new THREE.PlaneGeometry(0.83, 1.95), shade, 0.008).position.x = x;
    // A pair of cloth-bound volumes and an open notebook keep the scale legible.
    function book(x, y, z, w, h, d, tilt, cover) {
      const group = new THREE.Group();
      group.rotation.y = tilt;
      group.position.set(x, y, z);
      desk.add(group);
      box(group, paper, 0, h / 2, 0, w - 0.018, h - 0.012, d - 0.022);
      for (const edge of [0.004, h - 0.004]) box(group, cover, 0, edge, 0, w, 0.008, d);
      box(group, cover, 0, h / 2, d / 2 - 0.009, w, h, 0.02);
      for (const end of [-1, 1]) box(group, brass, end * w * 0.39, h / 2, d / 2 + 0.002, 0.009, h, 0.003);
    }
    book(-0.96, 1.001, -0.02, 0.54, 0.104, 0.36, 0.14, solid(0x843a25));
    book(-0.94, 1.105, -0.04, 0.485, 0.078, 0.33, -0.04, leather);
    const folio = new THREE.Group();
    folio.position.set(0.91, 1.013, 0.04);
    folio.rotation.y = -0.16;
    desk.add(folio);
    box(folio, leather, 0, 0, 0, 0.66, 0.022, 0.415);
    for (const s of [-1, 1]) {
      box(folio, paper, s * 0.157, 0.043, 0, 0.308, 0.06, 0.39).rotation.z = s * 0.055;
    }
    box(folio, brass, 0.19, 0.094, 0.01, 0.018, 0.018, 0.31).rotation.y = -0.25;

    // Thin brass rings and a minute scale set into a green leather pad.
    const disc = (r, h, y, mat) => mesh(desk, new THREE.CylinderGeometry(r, r, h, 64), mat, 0, y, 0, true);
    disc(0.39, 0.024, 1.013, brass);
    disc(0.378, 0.014, 1.032, leather);
    for (const r of [0.195, 0.29, 0.35]) horizontal(desk, new THREE.RingGeometry(r - 0.005, r, 72), brass, 1.041);
    const ticks = [];
    for (let i = 0; i < 60; ++i) {
      const theta = i * Math.PI / 30;
      for (const r of [0.346, i % 5 ? 0.333 : 0.298]) ticks.push(Math.sin(theta)*r, 1.043, Math.cos(theta)*r);
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
    const scale = new THREE.LineSegments(tickGeo, new THREE.LineBasicMaterial({color:0xf4ce85}));
    desk.add(scale);
    const pool = new THREE.MeshBasicMaterial({map: soft, transparent: true, color: 0xf6b84e, depthWrite:false, blending:THREE.AdditiveBlending});
    horizontal(desk, new THREE.PlaneGeometry(0.78, 0.78), pool, 1.046);
    const orb = new THREE.Group();
    orb.name = 'Agent orb';
    desk.add(orb);
    const center = 1.565, radius = 0.244;
    orb.position.y = center;
    const light = { value: 1 };
    // View-space reflections of the high window, curved on the glass. No screen
    // capture or extra render pass, so the material also works in the offline renderer.
    const glass = new THREE.ShaderMaterial({
      uniforms: { power: light },
      transparent: true, depthWrite: false,
      vertexShader: [
        'varying vec3 vN; varying vec3 vToEye;',
        'void main(){ vec4 p=modelViewMatrix * vec4(position,1.0);',
        'vN=normalMatrix*normal; vToEye=-p.xyz; gl_Position=projectionMatrix*p; }'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vN; varying vec3 vToEye; uniform float power;',
        'void main(){',
        'vec3 n=normalize(vN), eye=normalize(vToEye);',
        'float f=clamp(dot(n,eye),0.,1.); float edge=pow(1.-f,2.0);',
        'vec3 ref=reflect(-eye,n); vec2 g=ref.xy; g.x+=0.12*g.y;',
        'vec2 w=(g-vec2(-0.62,0.42))*vec2(3.0,2.4);',
        'float panes=(1.-smoothstep(.90,1.,max(abs(w.x),abs(w.y))))*smoothstep(0.03,.07,abs(fract(w.x*1.7+.5)-.5))*smoothstep(.025,.065,abs(w.y))*smoothstep(-.02,.25,ref.z);',
        'float shine=pow(max(0.,dot(n,normalize(vec3(.58,.74,.24)))),36.);',
        'float rim=smoothstep(.51,.99,edge);',
        'vec3 c=mix(vec3(.006,.075,.091),vec3(.058,.51,.43),smoothstep(-.25,.96,-n.y));',
        'c+=vec3(.13,.74,.64)*edge+vec3(1.,.89,.57)*(rim*1.2+panes*.56+shine*.7);',
        'float alpha=clamp(.12+.53*(1.-f)+.42*edge+panes*.39+shine*.5,0.,1.);',
        'gl_FragColor=vec4(c*power,alpha);',
        '#include <tonemapping_fragment>',
        '#include <colorspace_fragment>',
        '}'
      ].join('\n')
    });
    const sphere = new THREE.SphereGeometry(radius, 48, 32);
    const back = new THREE.MeshBasicMaterial({ color: 0x084841, side: THREE.BackSide, transparent:true, opacity:0.91, depthWrite:false });
    mesh(orb, sphere, back).renderOrder = 1;
    mesh(orb, sphere, glass).renderOrder = 6;
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffefab });
    const core = mesh(orb, new THREE.SphereGeometry(0.046, 24, 16), coreMat);
    const haloMat = new THREE.SpriteMaterial({map:soft, color:0xffbc4c, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending});
    const halo = new THREE.Sprite(haloMat);
    halo.userData.fxIgnoreDepth = true;
    halo.renderOrder = 4;
    orb.add(halo);
    const embers = new THREE.Group();
    orb.add(embers);
    const dust = [];
    for (let i = 0; i < 180; i++) {
      const y = (i + 0.5) / 90 - 1, angle = i * 2.39996323;
      const r = radius * (0.32 + 0.61 * Math.sqrt((i * 71 % 181) / 181));
      const width = r * Math.sqrt(1-y*y);
      dust.push(width * Math.cos(angle), r * y, width * Math.sin(angle));
    }
    const particles = new THREE.BufferGeometry();
    particles.setAttribute('position', new THREE.Float32BufferAttribute(dust, 3));
    const points = new THREE.Points(particles, new THREE.PointsMaterial({
      size:0.016, map:soft, color:0xffdd92, transparent:true, opacity:0.95, depthWrite:false, blending:THREE.AdditiveBlending
    }));
    points.renderOrder = 5;
    embers.add(points);
    const wire = new THREE.LineBasicMaterial({ color:0x9bfff3, opacity:0.46, transparent:true, depthWrite:false });
    for (const sign of [-1, 1]) {
      const band = [];
      for (let i=0; i<96; ++i) {
        const angle = i * Math.PI / 48;
        band.push(0.19*Math.cos(angle), sign*(0.033+0.04*Math.sin(3*angle)), 0.19*Math.sin(angle));
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(band, 3));
      const wave = new THREE.LineLoop(geo, wire);
      wave.renderOrder = 4;
      embers.add(wave);
    }
    const rail = new THREE.MeshBasicMaterial({color:0xffcf6d});
    const orbit = (r, tilt, roll, beadSize) => {
      const group = new THREE.Group();
      group.rotation.set(tilt, 0, roll, 'ZXY');
      orb.add(group);
      mesh(group, new THREE.TorusGeometry(r, 0.0048, 7, 100), rail);
      const bead = mesh(group, new THREE.SphereGeometry(beadSize, 16, 12), coreMat, r);
      return {group, bead, r};
    };
    const a = orbit(0.336, 1.23, 0.31, 0.021);
    const b = orbit(0.293, 0.80, -0.82, 0.014);
    const projected = new THREE.Vector3();
    let focus = 0, copiedAt = -Infinity;
    function update(time, dt, night, reduced, hover) {
      const t = reduced ? 0 : time;
      focus += ((hover ? 1 : 0) - focus) * (reduced ? 1 : 1 - Math.exp(-dt * 7));
      const pulse = reduced ? 0 : Math.sin(Math.PI * Math.min(1, Math.max(0, (time - copiedAt) / 0.85)));
      const breath = Math.sin(t * 1.78);
      orb.position.y = center + breath * 0.019;
      const power = (night ? 0.72 : 1) * (1 + 0.07*breath + 0.34*focus + 0.75*pulse);
      light.value = power;
      pool.opacity = (night ? 0.61 : 0.47) * (1 + 0.06*breath + 0.45*focus + 0.48*pulse);
      core.scale.setScalar(1 + 0.05 * breath + 0.20 * focus + 0.45 * pulse);
      coreMat.color.setRGB(2.1 * power, 1.45 * power, 0.52 * power);
      halo.scale.setScalar(0.46 + 0.025 * breath + 0.065 * focus + 0.13 * pulse);
      haloMat.opacity = Math.min(1, 0.91 * power);
      embers.rotation.set(0.42, t * 0.24, -0.36);
      embers.scale.setScalar(reduced ? 1 : 1 - 0.19 * focus);
      a.group.rotation.z = 0.31 + 0.13*Math.sin(t*0.49);
      b.group.rotation.z = -0.82 + 0.14*Math.cos(t*0.37);
      for (const track of [a,b]) {
        const angle = track === a ? t*0.63 : -t*0.41 + 2.2;
        track.group.scale.setScalar(1 + (reduced ? 0 : focus * 0.12 + pulse * 0.07));
        track.bead.position.set(track.r*Math.cos(angle), track.r*Math.sin(angle), 0);
      }
    }
    function project(camera) {
      projected.set(desk.position.x, orb.position.y, desk.position.z).applyMatrix4(camera.matrixWorldInverse);
      projected.diameter = 0.338 * camera.projectionMatrix.elements[5] / Math.max(0.1, -projected.z);
      projected.applyMatrix4(camera.projectionMatrix);
      return projected;
    }
    return { hidden, update, project, setVisible(value) { orb.visible = pool.visible = value; }, pulse() { copiedAt = performance.now() / 1000; } };
  }
  window.ClassroomAgentOrb = { build };
})();
