/* A flip-up instrument in the telescope case. The engraved plate is a
 * texture. Its bezel, axles, pointers, globes and pick volumes are 3D.
 * Build it only on first use, then reuse it across claims, visits and locales. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const TAU = 2 * Math.PI;
  const polar = (i, n, r) => {
    const a = i * TAU / n;
    return [Math.sin(a) * r, Math.cos(a) * r];
  };
  function sourcePosition(i, count) {
    const start = count === 2 ? .5 : count === 1 ? 0 : count % 2 ? 0 : .5;
    return polar(i + start, count, .399);
  }
  function attach(kit, level, pick) {
    const { group, hotspot } = kit;
    const dial = group(pick, 0, 1.84, 1.004);
    dial.rotation.x = -.1;
    dial.visible = false;
    // Eyepiece, lens, and the brass count plate on the desk.
    for (const [x, y, z, w, h, d] of [[.549, 1.986, .438, .635, .55, .61],
      [-.823, 2.54, -.351, .618, .644, .801], [.818, 1.278, .457, .822, .37, .196]]) {
      hotspot(level, pick, 'watch', x, y, z, w, h, d, () => uiText('building.claimPlate'), 'eyepiece');
    }
    let built = false;
    level.draws.push(() => {
      dial.visible = Boolean(level.info.dial?.active);
      if (built || !dial.visible) return;
      built = true;
      assemble(kit, level, dial);
    });
  }
  function assemble(kit, level, dial) {
    const { T, group, mesh, geometry, box, drum, orb, line, hoop, sign, text, hotspot, panel,
      brass, bronze, iron, enamel, opal, glow, steel, basic, cream, gold, serif, batch } = kit;
    const { ticks } = level.info.dial;
    const back = group(dial);
    drum(back, bronze, 0, 0, -.052, 1.058, .136).rotation.x = TAU / 4;
    drum(back, iron, 0, 0, .015, 1.036, .038).rotation.x = TAU / 4;
    for (const [m, r, t, z] of [
      [brass, 1.046, .023, .02], [bronze, 1.017, .016, .042], [brass, .997, .012, .051],
      [brass, .691, .008, .047], [brass, .658, .013, .04], [enamel, .22, .018, .076],
      [brass, .204, .009, .097], [bronze, .17, .021, .085]
    ]) hoop(back, m, 0, 0, z, r, t);
    for (let i = 0; i < 96; i++) {
      const [x, y] = polar(i, 96, 1.022);
      orb(back, i % 4 === 0 ? opal : brass, x, y, .059, i % 4 === 0 ? .012 : .006);
    }
    for (let i = 0; i < 12; i++) {
      const [x, y] = polar(i, 12, 1.064);
      const clasp = group(back, x, y);
      clasp.rotation.z = -i * TAU / 12;
      box(clasp, bronze, 0, 0, -.009, .068, .085, .126);
      box(clasp, brass, 0, 0, .058, .074, .052, .022);
      orb(clasp, enamel, 0, 0, .077, .019);
    }
    // Each entry is at a fixed position. The content follows archive order.
    for (const [i] of ticks.entries()) {
      const [x, y] = polar(i, ticks.length, .824);
      const [sx, sy] = polar(i + .5, ticks.length, .835);
      line(back, bronze, [sx * .853, sy * .853, .051], [sx * 1.145, sy * 1.145, .051], .003);
      orb(back, brass, sx, sy, .058, .017);
      hotspot(level, dial, 'watch', x, y, .094, .315, .235, .112,
        () => level.info.dial.ticks[i].title, 'dialClaim', i);
    }
    batch(back);
    // Paint only on a selection or language change. Transparent corners
    // are clipped, leaving the bevel and the room visible through them.
    const face = sign(level, dial, 0, 0, .043, 2, 2, (ctx, w, h, info) => {
      const d = info.dial, { ticks, nodes, index, star } = d;
      const disk = (x, y, r, fill, stroke, thickness) => {
        ctx.beginPath();
        ctx.arc(x, y, r, 0, TAU);
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.lineWidth = thickness; ctx.strokeStyle = stroke; ctx.stroke(); }
      };
      // Draw glyphs at their actual raster size. Subpixel fonts get
      // clamped differently by browsers even with a scaled canvas.
      const print = (value, x, y, size, color, opts = {}) => {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, w / 2, h / 2);
        const unit = w / 2;
        text(ctx, value, x * unit, y * unit, size * unit, color, { ...opts, width: (opts.width ?? 1) * unit });
        ctx.restore();
      };
      ctx.translate(w / 2, h / 2);
      ctx.scale(w / 2, h / 2);
      disk(0, 0, 1, '#113635');
      const rim = ctx.createLinearGradient(-.65, -.86, .4, .92);
      for (const [pos, color] of [[0, '#245653'], [.3, '#143d40'], [.52, '#0e2e35'], [.68, '#143535'], [1, '#1a4641']]) {
        rim.addColorStop(pos, color);
      }
      disk(0, 0, .96, rim, '#bd8f53', .0034);
      disk(0, 0, .951, null, '#fae6ac66', .0015);
      const gradient = ctx.createRadialGradient(0, -.04, .08, 0, 0, .669);
      gradient.addColorStop(0, '#135268'); gradient.addColorStop(.52, '#0a3345'); gradient.addColorStop(1, '#081e32');
      disk(0, 0, .66, gradient);
      for (let i = 0; i < 180; ++i) {
        ctx.save();
        ctx.rotate(i * TAU / 180);
        ctx.fillStyle = i % 5 === 0 ? '#f3ca7e' : '#a68758';
        ctx.fillRect(-.001, -.992, .0028, i % 5 === 0 ? .029 : .015);
        ctx.fillRect(-.0009, -.642, .0022, i % 15 === 0 ? .055 : .016);
        ctx.restore();
      }
      // Decorative pinpricks are deterministic and never represent sources.
      for (let i = 0; i < 352; ++i) {
        const [x, y] = polar(i * .61803398875, 1, .628 * Math.sqrt((i + 1) / 352));
        disk(x, y, i % 17 === 0 ? .0043 : i % 7 === 0 ? .003 : .0019,
          i % 4 === 0 ? '#e3fbf574' : '#a5cfe945');
      }
      for (const r of [.264, .399, .535, .612]) disk(0, 0, r, null, '#a6ceb844', .002);
      for (let i = 0; i < 8; ++i) {
        ctx.save();
        ctx.rotate(i * TAU / 8);
        ctx.beginPath();
        ctx.moveTo(0, -.58); ctx.lineTo(-.049, -.19); ctx.lineTo(.049, -.19); ctx.closePath();
        ctx.fillStyle = '#9de9d212'; ctx.fill();
        ctx.fillStyle = '#99fcdc36'; ctx.fillRect(0, -.604, .0017, .448);
        ctx.restore();
      }
      const [x, y] = polar(index, ticks.length, .825);
      const angle = index * TAU / ticks.length;
      ctx.beginPath();
      ctx.arc(0, 0, .948, angle - TAU / 4 - 2.87 / ticks.length, angle - TAU / 4 + 2.87 / ticks.length);
      ctx.arc(0, 0, .708, angle - TAU / 4 + 2.87 / ticks.length, angle - TAU / 4 - 2.87 / ticks.length, true);
      ctx.closePath(); ctx.fillStyle = '#eac486'; ctx.fill();
      for (const [i, tick] of ticks.entries()) {
        const [u, v] = polar(i, ticks.length, .828);
        const tone = i === index ? '#193a39' : cream;
        print(String(i + 1).padStart(2, '0'), u, -v - .05, .04, i === index ? tone : gold, { weight: 600 });
        print(tick.short, u, -v + .026, .062, tone, { weight: 700, font: serif, width: .226 });
      }
      for (const [i] of nodes.entries()) {
        const [u, v] = sourcePosition(i, nodes.length);
        ctx.beginPath();
        ctx.moveTo(x * .795, -y * .795); ctx.lineTo(0, 0); ctx.lineTo(u, -v);
        ctx.strokeStyle = i === star ? '#ffd894' : '#96c9c1'; ctx.lineWidth = i === star ? .008 : .004;
        ctx.stroke();
        disk(u, -v, .114, '#0f3441', i === star ? gold : '#508684', .005);
      }
      ctx.fillStyle = '#091f32';
      ctx.fillRect(-.221, .456, .442, .073);
      print(uiText('building.claimNew') + ' ' + (index + 1) + '   ·   ' + uiText('building.claimCitations') + ' ' +
        nodes.length, 0, .495, .044, '#dcecca', { width: .418 });
    }, 1664, info => [info.dial.index, info.dial.star]);
    face.material.alphaTest = .65;
    const pointer = group(dial);
    const flare = panel(pointer, glow.clone(), 0, .606, .067, .216, .216);
    flare.material.opacity = .6;
    const jewel = geometry('bezel', () => new T.OctahedronGeometry(1));
    const gem = mesh(pointer, jewel, opal, 0, .607, .081, false);
    gem.scale.set(.034, .048, .023);
    const body = group(dial, 0, 0, .115);
    orb(body, steel(0x12887f, .31, .09), 0, 0, 0, .145);
    const axis = group(body);
    axis.rotation.z = -.326;
    for (let i = 0; i < 3; i++) hoop(axis, brass, 0, 0, 0, .148, .0023).rotation.y = i * TAU / 6;
    for (const h of [-.076, 0, .076]) hoop(axis, h ? bronze : opal, 0, h, 0, Math.sqrt(.148 ** 2 - h * h), h ? .003 : .004).rotation.x = TAU / 4;
    hotspot(level, dial, 'watch', 0, 0, .163, .317, .317, .337, () => uiText('building.claimTopics'), 'dialExit');
    const stars = [];
    const warm = basic(0xffd490), pale = basic(0x96ceca);
    const max = Math.max(...level.info.dial.ticks.map(t => t.count));
    for (let i = 0; i < max; i++) {
      const base = group(dial, 0, 0, .059);
      const ring = hoop(base, brass, 0, 0, .018, .1, .007);
      const plate = orb(base, enamel, 0, 0, .027, .089);
      const tag = sign(level, base, 0, 0, .118, .149, .149, (ctx, w, h, info) => {
        const item = info.dial.nodes[i];
        if (item) text(ctx, item.letter, w / 2, h * .528, h * .595, info.dial.star === i ? '#123937' : cream, { font: serif });
      }, 144, info => [info.dial.nodes.length, info.dial.star]);
      tag.material.transparent = true;
      const light = panel(base, glow.clone(), 0, 0, .126, .37, .37);
      light.material.opacity = .155;
      hotspot(level, base, 'watch', 0, 0, .065, .241, .241, .23,
        () => level.info.dial.nodes[i]?.title, 'dialStar', i);
      stars.push({ base, ring, plate, light });
    }
    level.draws.push(() => {
      const d = level.info.dial;
      if (!d.active) return;
      pointer.rotation.z = -TAU * d.index / d.ticks.length;
      for (const [i, s] of stars.entries()) {
        s.base.visible = i < d.nodes.length;
        if (!s.base.visible) continue;
        const on = i === d.star;
        const [x, y] = sourcePosition(i, d.nodes.length);
        s.base.position.set(x, y, .059);
        s.ring.material = on ? warm : pale;
        s.plate.material = on ? warm : enamel;
        s.light.visible = on;
      }
      dial.updateWorldMatrix(true, true);
    });
    level.motions.push(time => {
      if (!dial.visible) return;
      axis.rotation.y = time * .21;
      flare.material.opacity = .58 + .16 * Math.cos(time * 2.1);
    });
  }
  window.BuildingAstrolabe = Object.freeze({ attach });
})();
