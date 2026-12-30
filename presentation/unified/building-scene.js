/* A model on the ground floor and three rooms served by the same lift.
 * The active floor occupies the classroom's light volume. Every other floor
 * sleeps, with no extra canvas, render loop, postprocessing pass or GL context. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const PI = Math.PI, TAU = 2 * PI;
  const sides = [-1, 1];
  const ink = '#103b37', cream = '#f8edd0', gold = '#f0c785';
  const serif = 'Georgia, "Songti SC", serif';
  const sans = '"Helvetica Neue", "PingFang SC", sans-serif';
  // Subdivide large wheel movements too. Sliding one axis at a time lets
  // a visitor walk around cases without cutting through a railing.
  function walkFloor({ blocks, stair }, pos, dx, dz) {
    const canStep = (x, z) => !blocks.some(([cx, cz, w, d]) => Math.abs(cx - x) < w && Math.abs(cz - z) < d);
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .104));
    for (let i = 0; i < steps; ++i) {
      const x = Math.min(7.57, Math.max(-7.57, pos.x + dx / steps));
      const z = Math.min(12.9, Math.max(-1.61, pos.z + dz / steps));
      if (canStep(x, pos.z)) pos.x = x;
      if (canStep(pos.x, z)) pos.z = z;
    }
    if (stair && Math.abs(pos.x - stair.x) < .96 && pos.z < 5.45) {
      pos.y = 1.81 + (5.45 - pos.z) * .6;
      if (pos.z < .1) return stair.target;
    } else pos.y += (1.81 - pos.y) * .16;
    return null;
  }
  function create({ THREE: T, world, classroomFloor, room, zeros }) {
    const vec = (x, y, z) => new T.Vector3(x, y, z);
    const steel = (color, metalness = 0, roughness = .62) => new T.MeshStandardMaterial({ color, metalness, roughness });
    const basic = (color, opts = {}) => new T.MeshBasicMaterial({ color, ...opts });
    const oak = steel(0x986331), stone = steel(0xdfd3bb);
    room.traverse(node => {
      const source = node.material;
      if (/quarter-sawn oak/i.test(source?.name)) oak.map = source.map;
      if (/honed terrazzo/i.test(source?.name)) stone.map = source.map;
    });
    if (oak.map) oak.color.setHex(0xd9bea3);
    const brass = steel(0xd6a75e, .55, .26), bronze = steel(0x956031, .48, .35);
    const iron = steel(0x253837, .42, .45), dark = steel(0x402317, .04, .55);
    const walnut = oak.clone();
    walnut.color.multiplyScalar(.44);
    const enamel = steel(0x12534d, .12, .33), paper = steel(0xf5e4c2);
    const plaster = steel(0xe1d6be), glass = steel(0x377d74, .2, .36);
    const opal = basic(0xffe5a8);
    opal.color.multiplyScalar(2.2);
    const cube = new T.BoxGeometry(), plane = new T.PlaneGeometry();
    const ball = new T.SphereGeometry(1, 24, 14);
    const cylinder = new T.CylinderGeometry(1, 1, 1, 48);
    const pin = new T.CylinderGeometry(1, 1, 1, 10);
    const rooms = new Map(), geometries = new Map();
    let current, night = false, hovered = null;
    function group(parent, x = 0, y = 0, z = 0, angle = 0) {
      const g = new T.Group();
      g.position.set(x, y, z);
      g.rotation.y = angle;
      parent.add(g);
      return g;
    }
    function geometry(id, build) {
      if (!geometries.has(id)) geometries.set(id, build());
      return geometries.get(id);
    }
    function mesh(parent, geo, mat, x, y, z, cast = true) {
      const obj = new T.Mesh(geo, mat);
      obj.position.set(x, y, z);
      obj.receiveShadow = !mat.isMeshBasicMaterial;
      obj.castShadow = cast;
      parent.add(obj);
      return obj;
    }
    function box(p, m, x, y, z, w, h, d, cast) {
      const obj = mesh(p, cube, m, x, y, z, cast);
      obj.scale.set(w, h, d);
      return obj;
    }
    function orb(p, m, x, y, z, r, cast = false) {
      const obj = mesh(p, ball, m, x, y, z, cast);
      obj.scale.setScalar(r);
      return obj;
    }
    function drum(p, m, x, y, z, r, h, cast) {
      const obj = mesh(p, r < .08 ? pin : cylinder, m, x, y, z, cast);
      obj.scale.set(r, h, r);
      return obj;
    }
    function line(p, m, a, b, r, cast = false) {
      const start = vec(...a), end = vec(...b);
      const center = start.clone().lerp(end, .5);
      const obj = drum(p, m, center.x, center.y, center.z, r, start.distanceTo(end), cast);
      obj.quaternion.setFromUnitVectors(vec(0, 1, 0), end.sub(start).normalize());
      return obj;
    }
    function hoop(p, m, x, y, z, r, t, arc = TAU) {
      const geo = geometry('ring:' + [r, t, arc], () => new T.TorusGeometry(r, t, 8, r > .5 ? 80 : 36, arc));
      return mesh(p, geo, m, x, y, z, false);
    }
    function texture(w, h, draw) {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      draw?.(c.getContext('2d'), w, h);
      const tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    }
    function panel(parent, mat, x, y, z, w, h) {
      const surf = mesh(parent, plane, mat, x, y, z, false);
      surf.scale.set(w, h, 1);
      surf.userData.fxIgnoreDepth = mat.transparent;
      return surf;
    }
    function text(ctx, value, x, y, size, color, { weight = 600, font = sans, align = 'center', width = Infinity } = {}) {
      const set = px => { ctx.font = `${weight} ${px}px ${font}`; };
      set(size);
      const fit = Math.min(1, width / Math.max(1, ctx.measureText(value).width));
      if (fit < 1) set(size * fit);
      ctx.fillStyle = color;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y);
    }
    function sign(level, parent, x, y, z, w, h, draw, pixels = 768, dependsOn = null) {
      const height = Math.ceil(pixels * h / w);
      const map = texture(pixels, height);
      const ctx = map.image.getContext('2d');
      let last;
      level.draws.push(() => {
        if (dependsOn) {
          const key = window.ClassroomI18n.locale + '/' + dependsOn(level.info);
          if (last === key) return;
          last = key;
        }
        ctx.save();
        ctx.clearRect(0, 0, pixels, height);
        draw(ctx, pixels, height, level.info);
        ctx.restore();
        map.needsUpdate = true;
      });
      return panel(parent, basic(0xffffff, { map }), x, y, z, w, h);
    }
    function plaque(level, parent, x, y, z, w, h, label, fill = ink, color = cream) {
      box(parent, brass, x, y, z - .025, w + .04, h + .04, .04);
      return sign(level, parent, x, y, z, w, h, (ctx, W, H, info) => {
        ctx.fillStyle = fill;
        ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = gold;
        ctx.lineWidth = 2;
        ctx.strokeRect(10, 10, W - 20, H - 20);
        text(ctx, label(info), W / 2, H * .51, H * .53, color, { width: W * .84, font: serif });
      }, 512, label);
    }
    function softTexture() {
      return texture(128, 128, g => {
        const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
        for (const [k, a] of [[0, 1], [.32, .65], [.63, .21], [1, 0]]) f.addColorStop(k, 'rgba(255,255,255,' + a + ')');
        g.fillStyle = f;
        g.fillRect(0, 0, 128, 128);
      });
    }
    const soft = softTexture();
    const shade = basic(0x261809, { map: soft, transparent: true, opacity: .73, depthWrite: false });
    const glow = basic(0xffce79, { map: soft, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending });
    function contact(parent, x, y, z, w, d) {
      const foot = panel(parent, shade, x, y + .004, z, w, d);
      foot.rotation.x = -PI / 2;
      return foot;
    }
    // Instance repeated joinery, balusters and books once per static assembly.
    // Moving parts, painted signs and pick volumes stay independent.
    function batch(parent) {
      parent.updateWorldMatrix(true, true);
      const inverse = parent.matrixWorld.clone().invert();
      const batches = new Map();
      parent.traverse(o => {
        if (!o.isMesh || o.material.transparent) return;
        const key = [o.geometry.id, o.material.id, o.castShadow].join('/');
        if (!batches.has(key)) batches.set(key, []);
        batches.get(key).push(o);
      });
      for (const items of batches.values()) {
        if (items.length < 2) continue;
        const first = items[0];
        const parts = new T.InstancedMesh(first.geometry, first.material, items.length);
        parts.castShadow = first.castShadow;
        parts.receiveShadow = first.receiveShadow;
        for (const [i, o] of items.entries()) {
          parts.setMatrixAt(i, o.matrixWorld.premultiply(inverse));
          o.removeFromParent();
        }
        parent.add(parts);
      }
      // Do not walk thousands of now empty Object3Ds on each shadow pass.
      function prune(obj) {
        for (const child of [...obj.children]) if (child.isGroup) {
          prune(child);
          if (!child.children.length) obj.remove(child);
        }
      }
      prune(parent);
    }
    function levelRoot(parent, info) {
      const shell = group(parent);
      shell.name = info.floor + 'F · research building';
      const level = { shell, fixed: group(shell), info, draws: [], motions: [], targets: [], lights: [], blocks: [], moods: [] };
      rooms.set(info.floor, level);
      return level;
    }
    const invisible = basic(0, { visible: false, side: T.DoubleSide });
    function hotspot(level, parent, target, x, y, z, w, h, d, label, control, value) {
      const area = box(parent, invisible, x, y, z, w, h, d, false);
      area.userData = {
        fxIgnoreDepth: true, exhibitAction: { kind: 'building', target, control, value },
        get label() { return label ? label() : level.info.label(target); },
        get hint() {
          if (control === 'contact') return uiText('building.connect');
          if (control === 'guest') return uiText('building.guestBrowse');
          if (control === 'drawer') return uiText('building.folders');
          if (control === 'dialStar') return uiText('building.claimTrace');
          if (control === 'dialClaim') return uiText('building.claimPlate');
          if (control === 'eyepiece' || control === 'dialExit') return uiText('building.visit', this.label);
          if (control === 'suggestion') return uiText('building.directory');
          if (control === 'mail') return uiText('building.mailDesk');
          if (control === 'volume') return uiText('building.shelfFind');
          if (control === 'auditPlots') return uiText('building.plateOpen');
          if (control === 'auditCheck') return level.info.runs ? uiText('building.auditBadge') : uiText('building.auditStep');
          return control ? uiText('building.adjust') : uiText('building.visit', this.label);
        }
      };
      level.targets.push(area);
      if (control) return area;
      const spark = panel(parent, glow.clone(), x, y + h * .31, z + d * .5, w * .95, h * .85);
      spark.material.opacity = 0;
      level.lights.push({ target, spark });
    }
    function model(level) {
      const stand = group(level.fixed, -2.72, 0, 3.76, .23);
      contact(stand, 0, 0, 0, 2.55, 1.56);
      for (const a of sides) for (const b of sides) {
        const x = a * .51, z = b * .28;
        drum(stand, walnut, x, .47, z, .046, .89);
        drum(stand, brass, x, .09, z, .052, .09);
        drum(stand, brass, x, .75, z, .055, .05);
      }
      box(stand, walnut, 0, .81, 0, 1.2, .18, .72);
      box(stand, brass, 0, .901, 0, 1.28, .023, .83);
      box(stand, oak, 0, .935, 0, 1.34, .06, .85);
      box(stand, enamel, 0, .996, 0, 1.16, .067, .68);
      box(stand, brass, 0, 1.03, 0, 1.17, .015, .69);
      const miniature = group(stand, 0, 1.047, -.025);
      for (let j = 0; j < 4; ++j) {
        const y = j * .101;
        box(miniature, paper, 0, y + .048, 0, .88, .097, .44);
        box(miniature, bronze, 0, y + .098, 0, .94, .012, .5);
        for (const a of sides) {
          for (let i = 0; i < 4; ++i) {
            box(miniature, j ? opal : glass, a * (.133 + .082 * i), y + .049, .224, .05, .061, .012, false);
            box(miniature, glass, a * .442, y + .049, .146 - .096 * i, .01, .059, .061, false);
          }
        }
      }
      for (const s of sides) {
        box(miniature, enamel, s * .31, .428, 0, .33, .045, .46);
        for (const n of [1, 2]) drum(miniature, brass, s * .064 * n, .187, .277, .011, .37);
      }
      box(miniature, walnut, 0, .201, .223, .173, .38, .019);
      box(miniature, paper, 0, .392, .25, .32, .04, .115);
      drum(miniature, brass, 0, .441, 0, .174, .076);
      orb(miniature, enamel, 0, .477, 0, .16, true).scale.y = .14;
      for (let i = 0; i < 6; i++) hoop(miniature, brass, 0, .478, 0, .161, .004, PI).rotation.y = i * PI / 6;
      drum(miniature, brass, 0, .644, 0, .012, .11);
      orb(miniature, opal, 0, .71, 0, .022);
      plaque(level, stand, 0, .819, .4, 1.06, .217, () => uiText('building.directory') + ' ↗');
      const pick = group(level.shell, -2.72, 0, 3.76, .23);
      hotspot(level, pick, 'map', 0, 1.12, 0, 1.34, 1.11, .84, () => uiText('building.directory'));
      window.BuildingNewsstand.attach(kit, level);
      batch(level.fixed);
    }
    function paint(level) { for (const draw of level.draws) draw(); }

    // Beyond the glazing, layers of distant hills and the same lights visible
    // through the classroom window. Markers use the actual tabulated heights.
    function skyline(level) {
      const map = texture(1536, 768);
      level.moods.push(() => {
        const g = map.image.getContext('2d'), w = 1536, h = 768;
        let seed = 1859;
        const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
        const grad = g.createLinearGradient(0, 0, 0, h);
        const colors = night ? ['#0b1538', '#182956', '#31557b', '#806d78', '#1e2e4c']
          : ['#528fc2', '#9cceec', '#d9ebf2', '#fff4cc', '#e5cb91'];
        colors.forEach((color, i) => grad.addColorStop(i / 4, color));
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        if (night) {
          for (let i = 0; i < 830; ++i) {
            const x = rand() * w, y = rand() * 600;
            const s = (rand() ** 4) * 2.3 + .5;
            g.fillStyle = `rgba(255,242,203,${.18 + rand() * .75})`;
            g.fillRect(x, y, s, s);
          }
          const x = 565, y = 239;
          const halo = g.createRadialGradient(x, y, 24, x, y, 145);
          halo.addColorStop(0, '#f9e4bb99'); halo.addColorStop(1, '#a9cce000');
          g.fillStyle = halo; g.fillRect(x - 145, y - 145, 290, 290);
          g.beginPath(); g.arc(x, y, 27, 0, TAU); g.fillStyle = '#fff5d6'; g.fill();
        } else {
          for (let i = 0; i < 15; i++) {
            const x = rand() * w, y = rand() * 440;
            for (let j = 0; j < 50; j++) {
              const f = (rand() - .5) * 2;
              g.beginPath();
              g.ellipse(x + f * 210, y + 18 * rand(), 20 + rand() * 95, 9 + rand() * (1 - Math.abs(f)) * 62, -.07, 0, TAU);
              g.fillStyle = 'rgba(255,250,233,.048)';
              g.fill();
            }
          }
        }
        for (let layer = 0; layer < 5; layer++) {
          const c = night ? ['#515575', '#384269', '#28375a', '#17253e', '#111c30']
            : ['#d5d9cf', '#96baba', '#7399a1', '#4e7882', '#355055'];
          g.fillStyle = c[layer]; g.beginPath(); g.moveTo(0, h);
          for (let x = 0; x <= w; x += 2) {
            const y = 490 + 46 * layer + 34 * Math.sin(.005 * x + layer * 17)
              + 22 * Math.cos(.016 * x - layer) + Math.sin(.07 * x + layer) * 4 + rand() * 7;
            g.lineTo(x, y);
            if (layer > 2 && rand() > .7) {
              g.lineTo(x + 2, y - 15 - rand() * 20); g.lineTo(x + 5, y);
            }
          }
          g.lineTo(w, h); g.fill();
        }
        g.save();
        g.fillStyle = night ? '#ffe4a2' : '#fff8c9';
        g.shadowColor = '#ffcf75'; g.shadowBlur = 8;
        const last = Number(zeros.at(-1)?.[1]) || 1;
        for (const row of zeros) {
          const u = Number(row[1]) / last;
          g.beginPath(); g.arc(120 + 1290 * u, 620 + 14 * Math.sin(u * 11), 2.4, 0, TAU); g.fill();
        }
        g.restore();
        map.needsUpdate = true;
      });
      const sky = basic(0xffffff, { map, side: T.DoubleSide });
      level.moods.push(() => sky.color.setScalar(night ? 1.1 : 1.55));
      return sky;
    }
    function makeMosaic() {
      const map = texture(1024, 1024, (c, w) => {
        let n = 771;
        const random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
        c.fillStyle = '#978366'; c.fillRect(0, 0, w, w);
        const size = w / 8;
        for (let i = 0; i < 8; ++i) for (let j = 0; j < 8; ++j) {
          const x = i * size, y = j * size;
          c.fillStyle = ['#dbc4a2', '#decdb0', '#d7c099', '#e7d6b9'][Math.floor(random() * 4)];
          c.fillRect(x + 1, y + 1, size - 1, size - 1);
          c.fillStyle = '#fff7da72';
          c.fillRect(x + 1, y + 1, size - 1, 1);
          c.fillRect(x + 1, y + 1, 1, size - 1);
        }
        for (let i = 0; i < 30000; ++i) {
          const x = random() * w, y = random() * w;
          c.fillStyle = i % 2 ? '#6b4a2414' : '#fffbea30';
          c.fillRect(x, y, random() * 2.5 + .5, random() * 2.5 + .5);
        }
        for (let i = 0; i <= 8; ++i) for (let j = 0; j <= 8; ++j) {
          c.save(); c.translate(i * size, j * size); c.rotate(PI / 4);
          c.fillStyle = '#857044'; c.fillRect(-8, -8, 16, 16);
          c.fillStyle = '#40544b'; c.fillRect(-6, -6, 12, 12); c.restore();
        }
      });
      map.wrapS = map.wrapT = T.RepeatWrapping;
      map.repeat.set(2.5, 2.5);
      return new T.MeshStandardMaterial({ map, roughness: .46 });
    }
    let floorStone;
    function rose(level, cx, cy, cz, r, metal) {
      const p = group(level.fixed, cx, cy, cz);
      for (const s of [1, .92, .61, .34, .30]) hoop(p, metal, 0, 0, 0, r * s, s < .9 ? .027 : .053);
      for (let i = 0; i < 24; i++) {
        const a = i * TAU / 24;
        const dot = t => [Math.cos(a) * t * r, Math.sin(a) * t * r, 0];
        line(p, metal, dot(i % 2 ? .61 : .34), dot(1), i % 2 ? .018 : .032, true);
        if (!(i % 2)) {
          const b = a + PI / 12, s = .76 * r;
          hoop(p, metal, s * Math.cos(b), s * Math.sin(b), 0, .148 * r, .017);
          orb(p, brass, ...dot(.92), .065);
        }
      }
      for (let i = 0; i < 8; i++) {
        const a = PI / 4 * i;
        line(p, brass, [0, 0, 0], [.3 * r * Math.cos(a), .3 * r * Math.sin(a), 0], .02);
      }
      orb(p, brass, 0, 0, 0, .125);
    }
    function post(p, x, z, height, radius) {
      const r = radius;
      box(p, stone, x, .19, z, r * 2.65, .38, r * 2.65);
      drum(p, dark, x, .4, z, r * 1.42, .09);
      drum(p, stone, x, height / 2, z, r, height - .48);
      for (const [y, m, s, h] of [[.51, brass, 1.19, .13], [.66, bronze, 1.06, .045],
        [height - .52, brass, 1.08, .075], [height - .375, stone, 1.16, .19], [height - .205, bronze, 1.31, .14]]) {
        drum(p, m, x, y, z, r * s, h);
      }
      box(p, dark, x, height - .065, z, r * 2.86, .13, r * 2.86);
      contact(p, x, 0, z, 1.85, 1.85);
    }
    function pendant(p, x, y, z, drop, scale = 1) {
      const a = group(p, x, y - drop, z);
      a.scale.setScalar(scale);
      drum(a, bronze, 0, drop / scale * .5, 0, .018, drop / scale);
      drum(a, brass, 0, .30, 0, .105, .24);
      drum(a, iron, 0, .18, 0, .21, .055);
      orb(a, opal, 0, 0, 0, .23).scale.y = .295;
      for (const side of sides) {
        drum(a, brass, 0, .17 * side, 0, .195, .024);
        hoop(a, brass, 0, 0, 0, .236, .011).rotation.y = PI / 4 * side;
      }
      orb(a, brass, 0, -.304, 0, .052);
      panel(a, glow, 0, 0, .21, 1.5, 1.5);
    }
    function stair(level, side, target) {
      const x = side * 6.8;
      const p = group(level.fixed, x, 0, 0);
      const stepCount = 19, riser = .18, tread = .30, top = stepCount * riser;
      for (let i = 0; i < stepCount; i++) {
        const h = (i + 1) * riser, z = 5.3 - i * tread;
        box(p, walnut, 0, h / 2, z, 2.14, h, tread);
        box(p, oak, 0, h - .021, z, 2.18, .05, .33);
        box(p, brass, 0, h - .018, z + .168, 2.11, .026, .012);
        if (i % 2 === 0) {
          for (const b of sides) {
            const edge = b * .99;
            drum(p, iron, edge, h + .41, z, .031, .82);
            drum(p, brass, edge, h + .705, z, .051, .08);
            drum(p, bronze, edge, h + .047, z, .067, .092);
          }
        }
      }
      for (const b of sides) {
        line(p, brass, [b * .99, 1, 5.3], [b * .99, top + .82, -.1], .055, true);
        drum(p, walnut, b * .99, .52, 5.3, .086, 1.04);
        orb(p, opal, b * .99, 1.13, 5.3, .115);
      }
      box(p, walnut, 0, top / 2, -1.34, 2.16, top, 2.25);
      box(p, enamel, 0, top + 1.35, -2.1, 2.12, 2.7, .19);
      for (let j = -2; j <= 2; j++) box(p, bronze, j * .4, top + 1.35, -1.99, .022, 2.64, .04);
      const label = () => '↑  ' + target + 'F';
      plaque(level, p, 0, top + 1.54, -1.94, 1.24, .58, label);
      hotspot(level, level.shell, target, x, 1.96, 1.6, 2.18, 3.95, 7.65, label);
      hotspot(level, level.shell, target, x, 4.764, -1.973, 2.14, 2.636, .17, label);
      level.stair = { x, target };
      // The climb starts at the foot, never through the wall or side rails.
      for (const b of sides) level.blocks.push([x + b * .99, 1.413, .206, 4.136]);
    }

    function lift(level) {
      // A working lift at the back of each room. Each call button is a
      // separate target even though the surrounding metalwork is instanced.
      const rear = group(level.fixed, 0, 0, 13.97, PI);
      const live = group(level.shell, 0, 0, 13.97, PI);
      box(rear, plaster, 0, 3.7, -.24, 17, 7.4, .34, false);
      box(rear, walnut, 0, .69, .052, 17, 1.38, .19);
      box(rear, dark, 0, 1.43, .08, 17, .115, .26);
      box(rear, dark, 0, 1.85, .2, 4.04, 3.7, .21);
      for (const s of sides) {
        box(rear, bronze, s * .65, 1.53, .325, 1.28, 3.06, .09);
        box(rear, brass, s * .65, 1.53, .381, 1.04, 2.82, .027);
        box(rear, walnut, s * .65, 1.53, .403, .96, 2.73, .027);
        for (let j = 0; j < 5; ++j) box(rear, bronze, s * (.33 + j * .16), 1.53, .424, .027, 2.73, .033);
        box(rear, stone, s * 2.13, 1.85, .246, .2, 3.7, .48);
        for (const x of [2.57, 6.84]) pendant(rear, x * s, 4.65, 1.04, .654);
      }
      plaque(level, rear, 0, 3.401, .39, 2.5, .43, info => info.floor + 'F   ·   ' + info.title);
      box(rear, iron, 1.65, 1.52, .38, .514, 1.67, .087);
      for (let fl = 1; fl <= 4; ++fl) {
        const label = () => uiText('building.floor', fl);
        const y = .52 + fl * .4;
        plaque(level, rear, 1.65, y, .456, .409, .282, () => fl + 'F', fl === level.info.floor ? '#855724' : ink);
        hotspot(level, live, fl, 1.65, y, .46, .53, .38, .1, label);
      }
      const annex = level.info.stops[3];
      if (annex) window.BuildingAnnex.create(kit).mount(level, rear, live);
      for (const x of annex ? [4.89] : [-4.89, 4.89]) {
        const g = group(rear, x, 0, .24);
        plaque(level, g, 0, 2.6, 0, 2.93, .64, () => uiText('building.enter'));
        for (const [i, id] of level.info.stops.entries()) {
          plaque(level, g, 0, 1.92 - .51 * i, 0, 2.93, .42, info => '0' + (i + 1) + '   ' + info.label(id), '#2b342e');
          hotspot(level, live, id, x, 1.92 - .51 * i, .248, 2.94, .48, .06);
        }
      }
    }
    function hall(level) {
      const p = level.fixed, floor = level.info.floor;
      const sky = skyline(level);
      const wall = floor === 3 ? steel(0x1a3b4a) : floor === 4 ? steel(0x8f4b34) : enamel;
      const metal = floor === 4 ? bronze : iron;
      floorStone ||= makeMosaic();
      box(p, floorStone, 0, -.105, 5.65, 16.6, .21, 17.2, false);
      box(p, dark, 0, 8.768, 5.65, 17, .18, 17.2, false);
      for (const s of sides) {
        box(p, metal, s * 5.46, .002, 5.63, .162, .014, 16.8, false);
        box(p, bronze, s * 5.27, .002, 5.63, .043, .016, 16.8, false);
        box(p, plaster, s * 7.1, 3.34, -2.45, 2.5, 6.68, .3, false);
        box(p, stone, s * 8.132, .51, 5.6, .28, 1.02, 16.6, false);
        box(p, dark, s * 8.025, 1.05, 5.6, .38, .102, 16.64);
        const windows = group(p, s * 8.24, 0, 5.65, -s * PI / 2);
        panel(windows, sky, 0, 3.34, -.06, 16.8, 6.72);
        for (let i = 0; i < 5; i++) {
          const x = -8.032 + i * 4.016;
          box(windows, metal, x, 3.5, .09, .17, 6.98, .18);
          if (i === 4) break;
          for (const y of [2.14, 4.68]) box(windows, metal, x + 2.0, y, .08, 4, .048, .074);
          for (let j = 1; j <= 3; j++) box(windows, metal, x + j, 3.5, .067, .049, 6.94, .052);
          hoop(windows, metal, x + 2, 4.03, .13, 1.9, .054, PI);
        }
        box(p, wall, s * 6.8, 6.565, 5.62, 3.1, .29, 16.59, false);
        if (floor < 4 && s === 1) stair(level, s, floor + 1);
        for (let i = 0; i < 5; i++) {
          const z = -2.208 + 4 * i;
          post(p, 5.46 * s, z, 4.74, .22);
          level.blocks.push([5.46 * s, z, .443, .443]);
          if (i === 4) break;
          const soffit = group(p, 5.46 * s, 4.74, z + 2, PI / 2);
          hoop(soffit, walnut, 0, 0, 0, 1.76, .151, PI);
          hoop(soffit, brass, 0, 0, 0, 1.62, .033, PI);
          pendant(p, s * 4.74, 5.44, z + .12, 1.53, 1.22);
          box(p, metal, 5.46 * s, 6.654, z + 2, .47, .25, 4.04);
          box(p, brass, 5.46 * s, 6.51, z + 2, .5, .042, 4.04);
        }
      }
      box(p, wall, 0, .675, -2.38, 11.06, 1.35, .27);
      box(p, dark, 0, 1.38, -2.328, 11.11, .145, .38);
      const arched = panel(p, sky, 0, 4.48, -2.68, 16.91, 9.12);
      const roof = panel(p, sky, 0, 8.64, 5.6, 16.58, 17.12);
      roof.geometry = geometry('skylight', () => {
        // Only the upper half of the panorama belongs overhead.
        const pane = plane.clone(), uv = pane.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setY(i, .58 + uv.getY(i) * .42);
        return pane;
      });
      roof.rotation.x = PI / 2;
      for (const side of sides) box(p, metal, 6.734 * side, 7.548, 5.6, 3.055, 2.338, 16.71, false);
      arched.renderOrder = -1;
      box(p, metal, 0, 8.49, -2.37, 11.58, .32, .235);
      for (let j = -5; j <= 5; j++) {
        box(p, metal, j * 1.05, 4.209, -2.41, .058, 8.39, .087);
      }
      for (const y of [2.41, 4.97, 7.06]) box(p, metal, 0, y, -2.408, 11.58, .061, .14);
      if (floor === 2) rose(level, 0, 4.96, -2.23, 2.76, metal);
      for (let i = 0; i < 5; ++i) {
        const z = -2.215 + i * 4;
        const beam = group(p, 0, 4.65, z);
        for (const [r, t, mat] of [[5.454, .164, walnut], [5.25, .047, brass], [4.993, .04, iron]]) {
          const arc = hoop(beam, mat, 0, 0, 0, r, t, PI);
          arc.scale.y = .714;
        }
        if (i < 4) {
          for (let j = 1; j < 16; j++) {
            const a = PI * j / 16;
            box(beam, metal, 5.35 * Math.cos(a), 5.35 * Math.sin(a) * .714, 2, .073, .06, 4.05);
          }
        }
      }
      lift(level);
    }

    function pedestal(level, x, z, radius) {
      const p = group(level.fixed, x, 0, z);
      contact(p, 0, 0, 0, 4.65 * radius, 3.94 * radius);
      for (const [y, r, h, m] of [
        [.062, 1.06, .122, dark], [.14, 1, .04, brass], [.208, .946, .11, walnut],
        [.539, .918, .56, enamel], [.823, .959, .076, brass], [.892, 1.04, .084, dark],
        [.948, 1.057, .031, bronze], [.979, 1.032, .045, walnut], [1.012, .805, .028, brass]
      ]) drum(p, m, 0, y, 0, radius * r, h);
      for (let i = 0; i < 40; ++i) {
        const a = TAU * i / 40;
        drum(p, bronze, radius * .917 * Math.cos(a), .54, radius * .917 * Math.sin(a), .014, .534, false);
      }
      return p;
    }
    function compass(p, x, y, z, radius) {
      const dial = group(p, x, y, z);
      dial.rotation.x = -PI / 2;
      for (const r of [1.045, 1, .945, .867, .36]) hoop(dial, r === 1 ? brass : bronze, 0, 0, 0, r * radius, .013);
      for (let i = 0; i < 120; i++) {
        const a = TAU * i / 120;
        const major = !(i % 10), len = (major ? .113 : i % 5 ? .031 : .065) * radius;
        const s = .993 * radius - len / 2;
        box(dial, major ? brass : bronze, Math.cos(a) * s, Math.sin(a) * s, 0, len, major ? .032 : .012, .013, false).rotation.z = a;
      }
    }
    function armillary(level) {
      const z = 4.41, y = 2.357;
      const p = pedestal(level, 0, z, 1.27);
      compass(p, 0, .028, 0, 2.49);
      compass(p, 0, 1.023, 0, 1.235);
      plaque(level, p, 0, .53, 1.19, 1.68, .408, info => '02   ' + info.label('radar'));
      drum(p, enamel, 0, 1.081, 0, .56, .127);
      drum(p, bronze, 0, 1.17, 0, .278, .105);
      for (const x of sides) {
        const h = group(p, x * 1.034, 0, 0);
        drum(h, brass, 0, 1.57, 0, .056, 1.15);
        drum(h, dark, 0, 1.22, 0, .078, .39);
        orb(h, bronze, 0, 2.01, 0, .125);
      }
      const base = group(p, 0, y, 0);
      hoop(base, brass, 0, 0, 0, 1.137, .038);
      hoop(base, bronze, 0, 0, 0, 1.094, .016);
      line(base, brass, [0, -1.35, 0], [0, 1.35, 0], .021);
      orb(base, opal, 0, 1.293, 0, .075);
      for (let i = 0; i < 48; i++) {
        const a = TAU * i / 48;
        const point = r => [Math.cos(a) * r, Math.sin(a) * r, 0];
        line(base, brass, point(i % 6 ? 1.067 : .994), point(1.12), .009);
      }
      const mobile = group(level.shell, 0, y, z);
      const azure = basic(0x41c9c0);
      const core = steel(0x12878d, .23, .19);
      core.emissive.setHex(0x0c4340);
      orb(mobile, core, 0, 0, 0, .506);
      for (let i = 0; i < 8; i++) hoop(mobile, azure, 0, 0, 0, .509, .0035).rotation.y = PI * i / 8;
      for (let i = -3; i <= 3; i++) {
        const a = i * PI / 8;
        hoop(mobile, azure, 0, .509 * Math.sin(a), 0, .509 * Math.cos(a), .0035).rotation.x = PI / 2;
      }
      const lamps = [];
      const orbits = [];
      for (let i = 0; i < 4; ++i) {
        const ring = group(level.shell, 0, y, z, i * .51);
        ring.rotation.x = i * .31 + .38;
        const r = .681 + i * .113;
        hoop(ring, brass, 0, 0, 0, r, .017);
        orbits.push(ring);
        for (const s of sides) {
          const m = steel(0xffe9b0, .14, .235);
          const index = lamps.length;
          lamps.push(m);
          hotspot(level, ring, 'radar', r * s, 0, 0, .294, .294, .294,
            () => level.info.sourceLabels[index], 'source', index);
          orb(ring, m, r * s, 0, 0, .105);
          hoop(ring, bronze, r * s, 0, 0, .105, .01);
        }
      }
      level.draws.push(() => {
        const results = level.info.sources || [];
        lamps.forEach((m, i) => {
          const result = results[i];
          m.color.setHex(result == null ? 0xf7e0b1 : result ? 0x65f3ca : 0xff814b);
          m.emissive.copy(m.color).multiplyScalar(result == null ? .52 : 1.48);
        });
      });
      level.motions.push(time => {
        mobile.rotation.y = time * .095;
        orbits.forEach((r, i) => {
          r.rotation.z = time * (i % 2 ? .116 : -.098) + i * .76;
          r.rotation.y = .3 * Math.sin(time * .12 + i * .47) + (i % 2 ? -.67 : .62);
        });
      });
      hotspot(level, level.shell, 'radar', 0, 1.872, z, 2.65, 3.66, 2.66);
      level.blocks.push([0, z, 1.57, 1.57]);
    }
    const kit = { T, sides, group, mesh, geometry, box, orb, drum, line, hoop, contact, plaque, sign, panel, text, hotspot,
      oak, walnut, dark, brass, bronze, paper, iron, enamel, opal, glow, steel, basic, cream, ink, gold, serif, sans, texture, batch };
    current = levelRoot(classroomFloor, { floor: 1 });
    model(current);
    paint(current);
    let furniture, instruments, library;
    function workshop(level) {
      furniture ||= window.BuildingFurniture.create(kit);
      const floor = level.info.floor;
      if (floor === 3) instruments ||= window.BuildingInstruments.create(kit, furniture);
      if (floor === 4) library ||= window.BuildingLibrary.create(kit, furniture);
      const left = level.info.stops[0], right = level.info.stops[2];
      for (const s of sides) {
        const x = s * 3.94, z = 3.08, a = -s * .34;
        const id = s < 0 ? left : right;
        const p = group(level.fixed, x, 0, z, a);
        const pick = group(level.shell, x, 0, z, a);
        contact(p, 0, 0, 0, 4, 2.72);
        for (const b of sides) for (const c of sides) {
          drum(p, dark, b * 1.02, .55, c * .42, .085, 1.08);
          drum(p, brass, b * 1.02, .12, c * .42, .097, .11);
        }
        box(p, oak, 0, .751, 0, 2.369, .572, 1.03);
        box(p, bronze, 0, .99, 0, 2.54, .05, 1.27);
        box(p, walnut, 0, 1.07, 0, 2.59, .113, 1.29);
        plaque(level, p, 0, .731, .54, 2.06, .41, info => (s < 0 ? '01' : '03') + '   ' + info.label(id));
        if (floor === 2) (s < 0 ? furniture.telescope : furniture.typewriter)(level, p, pick);
        if (floor === 2 && s < 0) window.BuildingAstrolabe.attach(kit, level, pick);
        if (floor === 3 && s < 0) instruments.oscilloscope(level, p, pick);
        if (floor === 3 && s > 0) {
          const tape = group(pick), machine = group(tape);
          instruments.computer(level, machine, tape);
          batch(machine);
          window.BuildingRelief.attach(kit, level, pick, tape);
        }
        if (floor === 4) (s < 0 ? library.folio : library.ledger)(level, p, pick);
        hotspot(level, pick, id, 0, 1.55, 0, 2.71, 3.02, 1.45);
        level.blocks.push([x, z, 1.54, 1.23]);
      }
      for (const s of sides) {
        if (floor !== 4) furniture.planter(level, s * 4.64, -.944, 1.38, s * .6);
        furniture.planter(level, s * 6.65, 11.743, 1.15, s * .82);
        if (floor !== 4) level.blocks.push([s * 4.64, -.944, .579, .579]);
        level.blocks.push([s * 6.65, 11.743, .563, .563]);
      }
      if (floor === 2) {
        armillary(level);
        plaque(level, level.fixed, -6.88, 2.32, -2.165, 2.36, .491, info => uiText('building.baseDate', info.asOf));
      } else if (floor === 3) instruments.laboratory(level);
      else if (floor === 4) library.readingRoom(level);
    }
    function visit(info) {
      hovered = null;
      let level = rooms.get(info.floor);
      if (!level) {
        level = levelRoot(world, info);
        hall(level);
        workshop(level);
        batch(level.fixed);
        for (const fn of level.moods) fn();
      }
      if (current !== level) {
        current.shell.visible = false;
        current = level;
      }
      current.info = info;
      current.shell.visible = true;
      current.shell.updateMatrixWorld(true);
      paint(current);
    }
    function pose(aspect, landmark = '') {
      const info = current.info;
      if (landmark === 'lift') {
        const x = aspect < .85 ? -1.063 : 0;
        return { eye: [x, 1.87, 8.572], at: [x, 1.707, 13.93], fov: aspect < .85 ? 59 : 48, offset: 0 };
      }
      if (landmark === 'stairs' && current.stair) {
        const { x } = current.stair;
        return { eye: [x, 1.81, 7.959], at: [x, 3.58, .5], fov: aspect < .85 ? 74 : 60, offset: 0 };
      }
      const index = info.stops.indexOf(info.station);
      const offset = index >= 0 && !info.inspecting && innerWidth > 880 ? document.getElementById('buildingDesk').offsetWidth + 12 : 0;
      if (index < 0) {
        const narrow = aspect < .85;
        return {
          eye: [0, narrow ? 2.16 : 2.41, narrow ? 12.12 : 11.68],
          at: [0, 2.19, 3.82], fov: narrow ? 69 : Math.min(76, Math.max(49, 63 - (aspect - 1.38) * 18)), offset
        };
      }
      if (index === 3) return { eye: [3.09, 2.428, 8.682], at: [4.3, 2.038, 13.43], fov: 51, offset };
      const s = index - 1;
      if (info.station === 'brief') return { eye: [-.76, 2.464, 10.163], at: [0, 1.947, 4.409], fov: 49, offset };
      if (info.station === 'zeros') return { eye: [0, 2.355, 9.674], at: [0, 1.945, 4.386], fov: 51, offset };
      return s ? {
        eye: [2.52 * s, 2.15, 7.14], at: [3.94 * s, 1.72, 3.06], fov: 48, offset
      } : { eye: [-.75, 2.497, 10.112], at: [0, 1.817, 4.44], fov: 49, offset };
    }
    function walk(pos, dx, dz) {
      return walkFloor(current, pos, dx, dz);
    }
    return {
      pose, walk, visit,
      frame() {
        const { station, inspecting } = current.info;
        if (!inspecting || !station) return null;
        // Projected footprint relative to frame height in the normal lens.
        const width = { watch: .80, radar: .61, inbox: .734, history: .905,
          waves: .708, zeros: .87, experiments: .731, replicate: .887,
          compare: .712, brief: .775, journal: .724, library: .899 }[station];
        return { width, height: station === 'brief' ? .785 : .813 };
      },
      targets: () => current.targets.filter(({ userData: { exhibitAction: action } }) => {
        if (current.info.terrain) return action.control?.startsWith('terrain') && action.control !== 'terrainOpen';
        if (action.control?.startsWith('terrain') && action.control !== 'terrainOpen') return false;
        if (current.info.dial?.active) {
          if (action.control === 'dialStar') return action.value < current.info.dial.nodes.length;
          return action.control === 'dialClaim' || action.control === 'dialExit';
        }
        if (action.control?.startsWith('dial')) return false;
        if (current.info.inspecting && !action.control) return false;
        if (action.control === 'auditPlots') return current.info.station === 'replicate' && !!current.info.auditPlots;
        if (action.control === 'historyStep') {
          return current.info.station === 'history' && (action.value < 0 ? current.info.historyBack : current.info.historyNext);
        }
        if (action.control === 'historyEdition') return current.info.station === 'history' && current.info.historyBatch;
        if (action.control === 'suggestion') return current.info.suggestions && (!current.info.station || current.info.station === 'brief');
        if (action.control === 'mail') return current.info.cards && (!current.info.station || current.info.station === 'brief');
        return action.control ? action.target === current.info.station : action.target !== current.info.station;
      }),
      hover(target) { hovered = target; },
      tick(t, dt, reduced) {
        for (const fn of current.motions) fn(reduced ? 0 : t);
        for (const { target, spark } of current.lights) {
          const strength = hovered === target && current.info.station !== target ? .25 : 0;
          spark.material.opacity += (strength - spark.material.opacity) * (reduced ? 1 : Math.min(1, dt * 16));
          spark.visible = spark.material.opacity > .002;
        }
      },
      setNight(value) {
        night = value;
        for (const level of rooms.values()) for (const fn of level.moods) fn();
      },
      update(info) {
        if (current.info.floor !== info.floor) return;
        current.info = info;
        paint(current);
      },
      refreshLanguage() { paint(rooms.get(1)); }
    };
  }
  window.BuildingScene = { create, walkFloor };
})();
