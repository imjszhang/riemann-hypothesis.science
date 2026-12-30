/* Small-scale furniture for the gallery. All sizes are in metres. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const PI = Math.PI, TAU = 2 * PI;
  function create(kit) {
    const { T, sides, group, mesh, geometry, box, orb, drum, line, hoop, contact, plaque, sign, panel, text,
      oak, walnut, dark, brass, bronze, paper, iron, enamel, opal, glow, steel, cream, ink, serif, sans } = kit;
    const bindings = [0x7a3321, 0x315055, 0x27463a, 0x7d5c29, 0x33466a, 0xc79050].map(c => steel(c));
    function book(p, x, y, z, size, index, tilt = 0) {
      const obj = group(p, x, y, z, tilt);
      const cover = bindings[index % bindings.length];
      obj.scale.setScalar(size);
      box(obj, paper, 0, .033, -.004, .355, .046, .235);
      for (const side of sides) {
        box(obj, cover, 0, .033 + side * .028, 0, .37, .01, .25);
        box(obj, brass, side * .14, .033, .132, .012, .066, .005, false);
      }
      box(obj, cover, 0, .033, .122, .37, .067, .015);
      box(obj, brass, 0, .033, .132, .153, .014, .005, false);
      return obj;
    }
    function stack(p, x, y, z, n, size = 1) {
      for (let i = 0; i < n; ++i) book(p, x, y + i * size * .067, z, size, i, Math.sin(i * 4.7) * .23);
      contact(p, x, y, z, .82 * size, .57 * size);
    }
    function penCup(p, x, y, z) {
      const obj = group(p, x, y, z);
      drum(obj, enamel, 0, .106, 0, .075, .21);
      for (const k of [.02, .204]) drum(obj, brass, 0, k, 0, .078, .015);
      drum(obj, dark, 0, .213, 0, .069, .002, false);
      for (let i = -2; i < 3; i++) {
        const a = group(obj, 0, .095, 0);
        a.rotation.z = -.212 * i;
        a.rotation.x = Math.sin(i * 2.5) * .21;
        drum(a, i % 2 ? brass : bindings[i + 2], 0, .144, 0, .013, .246 + .047 * Math.sin(i));
        drum(a, paper, 0, .27 + .023 * Math.sin(i), 0, .011, .017);
      }
      contact(obj, 0, 0, 0, .4, .36);
    }
    function planter(level, x, z, size = 1, twist = 0) {
      const p = group(level.fixed, x, 0, z, twist);
      p.scale.setScalar(size);
      contact(p, 0, 0, 0, 1.8, 1.74);
      const pot = geometry('urn', () => new T.LatheGeometry(
        [[0, 0], [.26, 0], [.26, .08], [.19, .11], [.16, .18], [.31, .29], [.38, .55],
          [.37, .68], [.41, .69], [.42, .77], [.35, .77], [.34, .686], [0, .68]].map(([u, v]) => new T.Vector2(u, v)), 28
      ));
      mesh(p, pot, enamel, 0, 0, 0);
      for (const [r, y] of [[.41, .728], [.27, .078], [.365, .584]]) hoop(p, brass, 0, y, 0, r, .015).rotation.x = PI / 2;
      drum(p, dark, 0, .69, 0, .339, .034);
      const leaf = geometry('folded-leaf', () => {
        const point = [], colors = [], index = [];
        for (let i = 0; i <= 8; ++i) {
          const t = i / 8, u = Math.sin(t * PI) ** .8;
          for (const side of [-1, 0, 1]) {
            point.push(t * t * .646, t - t ** 3 * .44 + Math.abs(side) * u * .046, side * u * .097);
            const v = .18 + .81 * t;
            colors.push((side === 0 ? .19 : .075) * v, (side === 1 ? .27 : .386) * v, .069 * v);
          }
          if (!i) continue;
          const a = i * 3;
          for (const k of [a, a + 1]) index.push(k - 3, k, k + 1, k - 3, k + 1, k - 2);
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(point, 3));
        geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
        geo.setIndex(index); geo.computeVertexNormals();
        return geo;
      });
      for (let i = 0; i < 30; i++) {
        const turn = group(p, 0, .653, 0, i * 2.39996);
        const m = mesh(turn, leaf, foliageMat, 0, 0, 0);
        m.scale.setScalar(.79 + (i % 7) * .125);
        m.rotation.z = (i / 30) * 1.37 - .54;
        m.rotation.x = Math.sin(i * .875) * .148;
      }
    }
    const foliageMat = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .48 });
    function readingLamp(p, x, y, z, tilt = 0) {
      const a = group(p, x, y, z, tilt);
      contact(a, 0, 0, 0, .67, .67);
      drum(a, iron, 0, .031, 0, .153, .062);
      drum(a, brass, 0, .072, 0, .129, .032);
      drum(a, bronze, 0, .29, 0, .034, .44);
      for (const side of sides) {
        line(a, brass, [0, .36, 0], [side * .276, .507, 0], .016);
        line(a, brass, [side * .276, .507, 0], [side * .276, .689, .045], .016);
        orb(a, brass, side * .28, .693, .05, .041);
      }
      const hood = geometry('banker-shade', () => new T.CylinderGeometry(.175, .175, .507, 24, 1, false, -.61, PI + .27));
      const b = group(a, 0, .682, .06);
      b.rotation.z = PI / 2;
      mesh(b, hood, hoodMat, 0, 0, 0);
      drum(b, opal, 0, 0, .05, .089, .412, false);
      panel(a, glow, 0, .563, .146, 1, .736);
      const pool = panel(a, glow, 0, .007, .22, 1.61, 1.23);
      pool.rotation.x = -PI / 2;
    }
    const hoodMat = enamel.clone();
    hoodMat.side = T.DoubleSide;
    function telescope(level, p) {
      const h = 1.129;
      stack(p, -.867, h, -.04, 3, 1.33);
      penCup(p, 1.07, h, -.338);
      const tripod = group(p, 0, h, 0);
      drum(tripod, bronze, 0, .033, 0, .45, .066);
      drum(tripod, dark, 0, .091, 0, .385, .055);
      contact(tripod, 0, 0, 0, 1.684, 1.17);
      for (let i = 0; i < 3; ++i) {
        const g = group(tripod, 0, 0, 0, i * TAU / 3 + .21);
        line(g, brass, [.085, .754, 0], [.355, .089, 0], .044, true);
        line(g, walnut, [.113, .701, 0], [.232, .379, 0], .054);
        drum(g, brass, .32, .146, 0, .061, .058);
      }
      for (const [height, m, radius] of [[.745, enamel, .219], [.803, brass, .205], [.845, dark, .191]]) drum(tripod, m, 0, height, 0, radius, .053);
      const telescope = group(tripod, 0, 1.032, 0, .49);
      line(telescope, brass, [0, -.19, 0], [0, 0, 0], .082, true);
      const tube = group(telescope, 0, 0, 0);
      tube.rotation.z = PI * .5 - .405;
      for (const [y, len, r, m] of [
        [-.99, .17, .074, iron], [-.87, .067, .09, brass], [-.661, .36, .109, dark],
        [-.48, .059, .14, brass], [.134, 1.18, .158, bronze], [.073, .089, .185, enamel],
        [.61, .28, .18, brass], [.887, .339, .232, brass],
        [.897, .271, .234, bronze], [1.071, .074, .25, brass], [1.112, .007, .203, iron], [1.119, .008, .18, lens]
      ]) drum(tube, m, 0, y, 0, r, len);
      for (const y of [-.36, -.301, .317, .372]) drum(tube, brass, 0, y, 0, .161, .021);
      for (const y of [-.4, .4]) line(tube, brass, [0, y, .119], [0, y, .263], .023);
      drum(tube, iron, 0, 0, .258, .033, 1.02);
      drum(tube, brass, 0, .49, .258, .046, .118);
      for (const s of sides) {
        drum(telescope, bronze, 0, 0, s * .178, .121, .061).rotation.x = PI / 2;
        drum(telescope, brass, 0, 0, s * .219, .069, .057).rotation.x = PI / 2;
      }
      plaque(level, p, .812, 1.272, .45, .756, .243, info => uiText('building.watchCount', info.following || 0));
      box(p, dark, .813, 1.156, .392, .854, .069, .213);
    }
    const lens = steel(0x37869b, .32, .14);
    function typewriter(level, p, pick) {
      const caption = () => uiText('building.turnTray');
      for (const s of sides) kit.hotspot(level, pick, 'inbox', -.045 + s * .747, 1.704, -.24, .314, .378, .51,
        caption, 'tray', s);
      kit.hotspot(level, pick, 'inbox', -.045, 1.423, .292, 1.08, .321, .486, caption, 'tray', 1);
      kit.hotspot(level, pick, 'inbox', -.045, 2.099, -.286, 1.031, .793, .203, caption, 'tray', 1);
      const a = group(p, -.045, 1.13, 0);
      stack(p, .944, 1.13, -.01, 4, 1.25);
      contact(a, 0, 0, 0, 2.53, 1.47);
      box(a, iron, 0, .085, 0, 1.246, .17, .984);
      box(a, brass, 0, .173, 0, 1.281, .045, .964);
      box(a, enamel, 0, .305, -.197, 1.25, .276, .576);
      box(a, iron, 0, .452, -.18, 1.128, .048, .534);
      for (const s of sides) {
        box(a, enamel, s * .59, .226, .238, .083, .157, .506).rotation.x = .152;
        drum(a, brass, .717 * s, .586, -.266, .112, .135).rotation.z = PI / 2;
        drum(a, iron, .785 * s, .586, -.266, .085, .081).rotation.z = PI / 2;
        drum(a, bronze, .33 * s, .49, -.078, .182, .043);
        drum(a, iron, .33 * s, .516, -.078, .143, .033);
        drum(a, brass, .33 * s, .543, -.078, .045, .029);
      }
      drum(a, dark, 0, .586, -.265, .105, 1.314).rotation.z = PI / 2;
      const page = group(a, 0, .562, -.201);
      page.rotation.x = -.265;
      box(page, paper, 0, .403, 0, 1.053, .811, .01);
      sign(level, page, 0, .413, .012, 1.035, .79, (g, w, h, info) => {
        g.fillStyle = cream; g.fillRect(0, 0, w, h);
        g.strokeStyle = '#beaa7e'; g.lineWidth = 2;
        g.strokeRect(26, 22, w - 52, h - 49);
        text(g, info.trayTitle || uiText('building.queueTitle'), w / 2, 91, 61, ink, { width: w * .88, font: serif });
        if (info.trayPapers?.length) {
          const both = info.trayPapers.length === 2;
          info.trayPapers.forEach((code, i) => {
            text(g, (i ? 'B   ' : 'A   ') + code, w / 2, (both ? 183 : 230) + 95 * i,
              62, i ? ink : '#a53f29', { width: w * .84 });
          });
          text(g, 'arXiv', w / 2, 364, 43, ink, { font: serif });
          return;
        }
        text(g, String(info.traySize || 0).padStart(2, '0'), w / 2, 226, 168, '#a53f29', { font: serif });
        text(g, info.checked ? uiText('building.scanDate', new Date(info.checked).toLocaleDateString('sv-SE')) : uiText('building.noScan'), w / 2, 348, 44, ink, { width: w * .88 });
      }, 612, info => [info.trayTitle, info.traySize, info.checked, info.trayPapers]);
      for (let i = -5; i <= 5; i++) for (let j = 0; j < 3; ++j) {
        const x = i * .094 + (j % 2 ? .021 : 0), y = .293 - j * .026, z = .162 + j * .107;
        drum(a, bronze, x, y - .019, z, .022, .069, false);
        drum(a, paper, x, y + .019, z, .036, .013, false);
      }
      box(a, paper, 0, .226, .47, .59, .025, .053);
      line(a, brass, [-.537, .64, -.137], [.537, .64, -.137], .021);
      line(a, brass, [-.742, .655, -.254], [-.741, .812, .168], .025);
      line(a, iron, [-.741, .812, .168], [-.889, .861, .215], .04);
      penCup(p, -1.047, 1.13, -.3);
    }
    return { bindings, book, stack, penCup, planter, readingLamp, telescope, typewriter };
  }
  window.BuildingFurniture = { create };
})();
