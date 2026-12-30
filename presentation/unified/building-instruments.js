/* The perspex columns, oscilloscope and experiment selector in the laboratory
 * take their readings from the same sample as the accessible 2D plots. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const PI = Math.PI;
  const navy = '#112e39', aqua = '#92e3ce';
  function create(kit, furniture) {
    const { T, sides, group, geometry, box, drum, line, orb, hoop, mesh, contact, plaque, sign, panel, text, hotspot,
      oak, walnut, dark, brass, bronze, paper, iron, opal, glow, steel, basic, gold, cream, serif } = kit;
    const blue = steel(0x225266, .22, .34), shale = steel(0x192832, .23, .35);
    const ceramic = steel(0xe2d7b2, .12, .31), copper = steel(0xc77645, .57, .29);
    const lamp = basic(0x7ffbde);
    lamp.color.multiplyScalar(1.52);
    function socket(p, x, y, z, r, material) {
      const plug = group(p, x, y, z);
      plug.rotation.x = PI / 2;
      drum(plug, brass, 0, .015, 0, r, .03);
      drum(plug, material, 0, .051, 0, r * .82, .077);
      return plug;
    }
    function cable(p, points, r, key) {
      const curve = new T.CatmullRomCurve3(points.map(a => new T.Vector3(...a)));
      const path = geometry('cable:' + key, () => new T.TubeGeometry(curve, 30, r, 8, false));
      mesh(p, path, shale, 0, 0, 0);
    }
    function machineFoot(p, w, h) {
      for (const s of sides) for (const b of sides) drum(p, shale, s * w * .4, 1.175, b * .26, .078, .093);
      contact(p, 0, 1.13, 0, w * 1.5, 1.23);
      box(p, blue, 0, 1.219 + h / 2, 0, w, h, .807);
      for (const s of sides) {
        box(p, brass, 0, 1.223 + (s + 1) * h / 2, 0, w, .026, .812);
        box(p, walnut, s * (w / 2 + .027), 1.221 + h / 2, 0, .087, h + .072, .862);
        for (let i = 0; i < 10; ++i) {
          box(p, iron, s * (w / 2 + .072), 1.15 + h - .047 * i, -.057, .006, .019, .5, false);
        }
      }
    }
    function oscilloscope(level, p, pick) {
      machineFoot(p, 2.097, 1.472);
      box(p, ceramic, 0, 2.099, .412, 1.996, 1.061, .055);
      box(p, shale, 0, 2.099, .446, 1.916, .983, .026);
      sign(level, p, 0, 2.099, .461, 1.83, .916, (g, w, h, { wave, reference, probe }) => {
        window.ClassroomLaboratory.wavePlot(g, w, h, wave, reference, probe);
      }, 1080, info => [info.wave.k, info.reference.k, info.probe]);
      hotspot(level, pick, 'waves', 0, 2.099, .465, 1.83, .916, .005,
        () => uiText('building.wavePoint'), 'probe');
      plaque(level, p, 0, 1.403, .46, .896, .213, info => 'K = ' + info.wave.k, navy, aqua);
      for (const s of sides) {
        const x = s * .722;
        socket(p, x, 1.403, .412, .151, shale);
        box(p, opal, x, 1.403, .505, .131, .024, .007, false);
        if (s > 0) box(p, opal, x, 1.403, .505, .024, .131, .007, false);
        hotspot(level, pick, 'waves', x, 1.403, .516, .356, .31, .092,
          () => (s < 0 ? 'K − 1' : 'K + 1') + '  ·  ' + uiText('building.adjust'), 'wave', s);
        for (let j = 0; j < 2; ++j) socket(p, s * .935, 1.338 + .131 * j, .408, .043, j ? lamp : bronze);
      }
      // A loop handle and a pair of patch leads.
      line(p, bronze, [-.46, 2.861, 0], [.46, 2.861, 0], .036);
      line(p, walnut, [-.343, 2.861, 0], [.343, 2.861, 0], .053);
      for (const s of sides) {
        line(p, brass, [s * .46, 2.861, 0], [s * .57, 2.681, 0], .027);
        cable(p, [[s * .935, 1.338, .476], [s * .99, 1.253, .566], [s * 1.194, 1.144, .24],
          [s * 1.21, 1.14, -.164], [s * 1.011, 1.29, -.47]], .019, 'scope' + s);
      }
    }
    function computer(level, p, pick) {
      machineFoot(p, 1.837, 1.408);
      // Program reels, tape travel and a mechanical selector.
      for (const s of sides) {
        const wheel = group(pick, s * .427, 2.201, .484);
        const backing = group(p, s * .427, 2.201, .409);
        for (const [m, r, z] of [[dark, .361, 0], [copper, .31, .023], [shale, .212, .047]]) {
          drum(backing, m, 0, 0, z, r, .046).rotation.x = PI / 2;
        }
        hoop(backing, brass, 0, 0, .077, .35, .021);
        for (let j = 0; j < 3; ++j) box(wheel, ceramic, 0, 0, 0, .681, .049, .022).rotation.z = j * PI / 3;
        socket(backing, 0, 0, .061, .091, iron);
        hotspot(level, pick, 'experiments', s * .427, 2.201, .56, .75, .72, .045,
          () => uiText('building.terrainTitle'), 'terrainOpen');
        level.draws.push(() => { wheel.rotation.z = level.info.scriptIndex * .37 * s; });
        line(p, copper, [s * .714, 2.086, .474], [s * .25, 1.815, .477], .019);
        line(p, copper, [s * .26, 1.814, .477], [0, 1.814, .477], .019);
        socket(p, s * .244, 1.837, .432, .043, iron);
        socket(p, s * .677, 1.53, .428, .136, iron);
        box(p, opal, s * .677, 1.53, .519, .107, .018, .006).rotation.z = -.6 * s;
        hotspot(level, pick, 'experiments', s * .677, 1.53, .53, .39, .4, .092, () =>
          s > 0 ? uiText('building.instrumentNext') : uiText('building.instrumentPrev'), 'script', s);
        for (let j = 0; j < 5; j++) box(p, j % 3 ? brass : lamp, s * (.049 + .102 * j), 1.348, .444, .086, .067, .06);
      }
      plaque(level, p, 0, 1.586, .465, .897, .239, info => '0' + info.scriptIndex + '   /   05', navy, aqua);
      plaque(level, p, 0, 2.777, .011, 1.702, .294, info => info.setupLabel, navy);
      box(p, iron, 0, 2.646, 0, 1.789, .052, .184);
      furniture.stack(p, 1.107, 1.129, -.078, 4, .721);
    }
    function blueprint(level) {
      const frame = group(level.fixed, 0, 6.274, -1.753);
      for (const side of sides) {
        const x = side * 3.887;
        drum(frame, bronze, x, 1.142, -.105, .02, 2.28);
        hoop(frame, brass, x, 1.483, 0, .139, .032);
        line(frame, brass, [x, 1.35, 0], [x, 1.59, 0], .034);
        drum(frame, brass, side * 4.59, -.21, -.083, .052, 3.1);
        line(frame, brass, [side * 4.59, 1.281, -.083], [side * 4.22, 1.281, -.083], .052);
        line(frame, brass, [side * 4.59, -1.655, -.083], [side * 4.31, -1.655, -.083], .052);
      }
      box(frame, walnut, 0, 0, -.097, 8.834, 2.738, .31);
      box(frame, bronze, 0, 0, .047, 8.676, 2.568, .048);
      sign(level, frame, 0, 0, .078, 8.571, 2.473, (g, w, h, { pair }) => {
        g.fillStyle = navy;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < w; i += 32) {
          g.fillStyle = i % 160 ? '#b3dbde0d' : '#b3dbde1a';
          g.fillRect(i, 0, 1, h);
          g.fillRect(0, i, w, 1);
        }
        g.strokeStyle = '#d9dbc66b';
        g.lineWidth = 2;
        g.strokeRect(17, 17, w - 34, h - 34);
        g.fillStyle = '#f7d59296';
        g.fillRect(w / 2, h * .16, 2, h * .68);
        const left = w * .256, right = w * .746;
        text(g, uiText('building.gapChart'), left, h * .213, 49, gold, { width: w * .41, font: serif });
        text(g, 'Δγ = γₙ₊₁ − γₙ', left, h * .471, 74, cream, { font: serif });
        text(g, uiText('building.pair', pair.n, pair.n + 1), left, h * .724, 53, aqua, { font: serif, width: w * .416 });
        text(g, uiText('building.balance'), right, h * .213, 49, gold, { width: w * .41, font: serif });
        text(g, 's = Δγ · ln(m / 2π) / 2π', right, h * .471, 58, cream, { font: serif, width: w * .425 });
        text(g, 'm = (γₙ + γₙ₊₁) / 2', right, h * .724, 48, aqua, { font: serif });
      }, 1664, info => info.pair.n);
      for (const s of sides) for (const t of sides) orb(frame, brass, s * 4.336, t * 1.284, .074, .054);
      hotspot(level, level.shell, 'zeros', 0, 6.274, -1.753, 8.857, 2.733, .4);
    }
    function laboratory(level) {
      blueprint(level);
      const z = 4.316, base = 1.267, perUnit = .971;
      const p = group(level.fixed, 0, 0, z);
      const live = group(level.shell, 0, 0, z);
      contact(p, 0, 0, 0, 6.32, 3.218);
      for (const [m, y, w, h, d] of [
        [walnut, .094, 3.556, .186, 1.627], [brass, .197, 3.41, .06, 1.557],
        [blue, .584, 3.341, .778, 1.462], [dark, .959, 3.498, .109, 1.509],
        [brass, 1.029, 3.55, .052, 1.589], [oak, 1.093, 3.587, .093, 1.637],
        [shale, 1.172, 3.171, .089, .636]
      ]) box(p, m, 0, y, 0, w, h, d);
      plaque(level, p, 0, .577, .778, 1.978, .455, info => '02   ' + info.label('zeros'), navy);
      for (const s of sides) {
        for (let j = 0; j < 5; j++) box(p, bronze, s * (1.143 + j * .09), .588, .736, .039, .582, .048);
        const x = s * 1.599;
        drum(p, brass, x, 2.057, -.1, .047, 1.822);
        drum(p, bronze, x, 1.367, -.1, .087, .449);
        drum(p, brass, x, 1.537, -.1, .102, .044);
        orb(p, opal, x, 3.095, -.1, .087);
        panel(p, glow, x, 3.094, -.1, .752, .752);
      }
      for (const y of [1, 2]) {
        line(p, bronze, [-1.605, base + y * perUnit, -.143], [1.605, base + y * perUnit, -.143], .013);
        plaque(level, p, -1.599, base + y * perUnit, -.02, .189, .172, () => String(y), navy);
      }
      // The column height encodes the spacing. Keep fixed caps and stems
      // separate to avoid silently stretching the scale at either end.
      const cool = steel(0x00abbd, .38, .21), warm = steel(0xf1a038, .29, .21);
      cool.emissive.setHex(0x06474f);
      warm.emissive.setHex(0x8f4712);
      const cores = [];
      for (let i = 0; i < 13; ++i) {
        const x = (i - 6) * .222;
        drum(p, brass, x, 1.235, 0, .1, .063);
        drum(p, copper, x, 1.147, .508, .047, .023);
        const stem = drum(live, cool, x, base, 0, .076, 1, false);
        const stripe = box(live, lamp, x, base, .076, .024, 1, .012, false);
        const cap = drum(live, brass, x, base, 0, .09, .04, false);
        const key = hotspot(level, live, 'zeros', x, base, .013, .212, 1, .193, () => {
          const index = level.info.pair.start + i;
          return uiText('building.pair', index, index + 1) + '  ·  s ≈ ' + level.info.pair.slice[i].toFixed(4);
        }, 'pair', i);
        cores.push({ stem, cap, stripe, key });
      }
      const readout = sign(level, p, 0, 1.239, .532, 2.885, .225, (g, w, h, { pair }) => {
        g.fillStyle = navy;
        g.fillRect(0, 0, w, h);
        const step = w / 13;
        for (let i = 0; i < 13; ++i) {
          const j = pair.start + i;
          text(g, j, (i + .5) * step, h * .48, 40, pair.n === j ? gold : cream, { font: serif });
        }
      }, 832, info => info.pair.n);
      readout.rotation.x = -.495;
      const scope = plaque(level, p, 0, 3.568, -.136, 2.541, .371,
        info => uiText('building.pairTitle') + '   ·   s ≈ ' + info.pair.normalized.toFixed(4), navy, aqua);
      for (const s of sides) {
        line(p, brass, [s * 1.599, 3.011, -.1], [s * 1.223, 3.568, -.19], .027);
        drum(p, brass, s * 1.599, 3.018, -.1, .071, .132);
      }
      level.draws.push(() => {
        const { pair } = level.info;
        scope.name = uiText('building.pair', pair.n, pair.n + 1);
        cores.forEach(({ stem, stripe, cap, key }, i) => {
          const selected = pair.start + i === pair.n;
          const h = perUnit * pair.slice[i];
          stem.material = selected ? warm : cool;
          stripe.material = selected ? opal : lamp;
          cap.material = selected ? opal : brass;
          stem.scale.y = stripe.scale.y = h;
          stem.position.y = stripe.position.y = base + h / 2;
          cap.position.y = base + h;
          key.position.y = base + h / 2;
          key.scale.y = h + .106;
        });
      });
      hotspot(level, live, 'zeros', 0, 1.854, 0, 3.631, 3.832, 1.638);
      level.blocks.push([0, z, 2.03, 1.072]);
    }
    return { laboratory, oscilloscope, computer };
  }
  window.BuildingInstruments = { create };
})();
