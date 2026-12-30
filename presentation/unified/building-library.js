/* The top-floor reading room. The archive labels, counters and signal lamp
 * reflect local state. The clock uses the visitor's local wall time. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const PI = Math.PI, TAU = 2 * PI;
  function create(kit, furniture) {
    const { T, sides, group, mesh, geometry, box, orb, drum, line, hoop, contact, plaque, sign, panel, text, hotspot, texture,
      oak, walnut, dark, brass, bronze, paper, iron, enamel, opal, glow, steel, basic, cream, ink, gold, serif, batch } = kit;
    const { bindings, stack, penCup, readingLamp } = furniture;
    const cherry = steel(0x632e1c, .04, .46), leather = steel(0x722d1a, .01, .48);
    const jade = steel(0x154339, .28, .36);
    const violet = '#492922';
    function ellipsoid(p, material, x, y, z, rx, ry, rz) {
      const o = orb(p, material, x, y, z, 1);
      o.scale.set(rx, ry, rz);
      return o;
    }
    function readingRug(p, z) {
      const ground = texture(1024, 1024, (g, w, h) => {
        g.translate(w / 2, h / 2);
        const edge = '#cc9e61', border = '#a65733', field = '#732823', thread = '#e1c587';
        g.fillStyle = field;
        g.fillRect(-512, -512, w, h);
        const oval = (r, lw, color) => {
          g.strokeStyle = color; g.lineWidth = lw;
          g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
        };
        for (const props of [[499, 40, ink], [506, 5, border], [490, 3, edge], [470, 10, border],
          [458, 3, edge], [403, 4, edge], [390, 11, border], [369, 3, thread], [352, 3, edge]]) oval(...props);
        function frieze(n, y, size, mat) {
          g.save();
          g.fillStyle = mat;
          for (let i = 0; i < n; i++) {
            g.save(); g.translate(0, y); g.rotate(PI / 4);
            g.fillRect(-size / 2, -size / 2, size, size);
            g.restore();
            g.rotate(TAU / n);
          }
          g.restore();
        }
        frieze(68, 431, 27, edge);
        frieze(68, 431, 17, ink);
        frieze(68, 431, 8, thread);
        frieze(112, 480, 6, thread);
        for (let ring = 0; ring < 3; ++ring) {
          const r = 320 - ring * 66;
          frieze(44 - ring * 10, r, 27, border);
          frieze(44 - ring * 10, r, 21, field);
        }
        for (let j = -512; j < 512; j += 2) {
          g.fillStyle = j % 4 ? '#00000012' : '#fff0c310';
          g.fillRect(-512, j, 1024, 1);
        }
      });
      const mat = steel(0xf5e6db);
      mat.map = ground;
      const shape = geometry('rug', () => new T.CircleGeometry(3.077, 120));
      const rug = mesh(p, shape, mat, 0, .012, z, false);
      rug.rotation.x = -PI / 2;
      rug.scale.y = .884;
    }
    function clock(level) {
      const center = [0, 6.034, -1.114];
      const dial = group(level.fixed, ...center), hands = group(level.shell, ...center);
      drum(dial, dark, 0, 0, -.132, 1.189, .196).rotation.x = PI / 2;
      for (const [r, mat, width] of [[1.174, brass, .048], [1.097, bronze, .064], [1.016, brass, .024]]) {
        hoop(dial, mat, 0, 0, 0, r, width);
      }
      const face = texture(768, 768, (g, w, h) => {
        const c = w / 2;
        g.fillStyle = cream;
        g.fillRect(0, 0, w, h);
        g.translate(c, c);
        for (let j = 0; j < 60; ++j) {
          const a = j * TAU / 60, r1 = j % 5 ? 356 : 340;
          g.strokeStyle = violet;
          g.lineWidth = j % 5 ? 2 : 5;
          g.beginPath();
          g.moveTo(Math.sin(a) * r1, -Math.cos(a) * r1);
          g.lineTo(Math.sin(a) * 371, -Math.cos(a) * 371);
          g.stroke();
          if (!(j % 5)) text(g, String(j / 5 || 12), Math.sin(a) * 293, -Math.cos(a) * 293, 71, ink, { font: serif });
        }
        for (const r of [232, 224, 52]) {
          g.strokeStyle = '#b5894a'; g.lineWidth = 4;
          g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
        }
      });
      const disc = geometry('clock-face', () => new T.CircleGeometry(1.036, 64));
      mesh(dial, disc, basic(0xffffff, { map: face }), 0, 0, .011, false);
      const hour = group(hands), minute = group(hands);
      box(hour, iron, 0, .203, .041, .062, .678, .031, false);
      box(minute, jade, 0, .347, .074, .043, .944, .034, false);
      orb(dial, bronze, 0, 0, .108, .081);
      let last = -1;
      level.motions.push(() => {
        const next = Math.floor(Date.now() / 60000);
        if (next === last) return;
        last = next;
        const now = new Date();
        hour.rotation.z = -TAU * (now.getHours() % 12 + now.getMinutes() / 60) / 12;
        minute.rotation.z = -TAU * now.getMinutes() / 60;
      });
      for (const s of sides) {
        drum(dial, brass, s * 1.241, -.665, -.178, .033, 3.743);
        line(dial, bronze, [s * 1.241, 1.199, -.178], [0, 1.85, -.178], .041);
        line(dial, bronze, [s * 1.241, -1.229, -.178], [0, -1.736, -.178], .041);
      }
      orb(dial, brass, 0, 1.846, -.178, .115);
    }

    function stacks(level) {
      const p = group(level.fixed, 0, 0, -1.721);
      // Alternate spine widths, bindings and foiled runs in reproducible
      // groups. Repeated pieces are instanced in the floor's static batch.
      let seed = 7351;
      const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
      function bay(parent, x, levels, id) {
        const stack = group(parent, x, 0, 0), height = 1.08 + .496 * levels;
        box(stack, dark, 0, height / 2, -.27, 1.81, height, .217);
        box(stack, oak, 0, .541, -.095, 1.803, 1.065, .693);
        for (const s of sides) {
          box(stack, walnut, .407 * s, .549, .267, .708, .851, .064);
          box(stack, cherry, .407 * s, .549, .294, .578, .728, .042);
          orb(stack, brass, s * .141, .544, .354, .036);
          box(stack, walnut, .879 * s, height / 2, .039, .087, height, .651);
          box(stack, bronze, .879 * s, height / 2, .377, .026, height, .033);
        }
        for (let j = 0; j <= levels; j++) {
          const y = 1.08 + j * .496;
          box(stack, j === levels ? walnut : oak, 0, y, .012, 1.846, .059, .649);
          if (j === levels) break;
          let pos = -.812;
          const binding = Math.floor(rand() * bindings.length);
          for (let i = 0; i < 24; i++) {
            const h = .29 + .128 * rand(), width = .072 + .092 * rand();
            if (pos + width > .837) break;
            const v = .092 + .049 * rand(), xi = pos + width * .5;
            const cover = bindings[(i % 6 < 4 ? binding + j + id : i + j) % bindings.length];
            box(stack, cover, xi, y + .033 + h / 2, v, width - .003, h, .291, false);
            if (i % 6 !== 5) {
              box(stack, brass, xi, y + .107, v + .148, width * .78, .017, .006, false);
              box(stack, paper, xi, y + h * .82, v + .148, width * .67, .034, .006, false);
            }
            pos += width;
          }
        }
        box(stack, dark, 0, height + .096, 0, 1.892, .143, .792);
        box(stack, brass, 0, height + .173, 0, 1.903, .033, .807);
        return stack;
      }
      for (const s of sides) {
        bay(p, s * 2.478, 9, 1);
        bay(p, s * 4.286, 9, 2);
        hotspot(level, level.shell, 'library', s * 3.383, 3.493, -1.506, 3.59, 5.232, .473);
        const arch = group(p, s * 3.383, 5.714, .243);
        for (const [m, r, t] of [[walnut, 1.727, .097], [brass, 1.586, .031]]) {
          hoop(arch, m, 0, 0, 0, r, t, PI).scale.y = .646;
        }
        for (const b of sides) drum(arch, brass, b * 1.791, -.101, .082, .065, .742);
        plaque(level, arch, 0, .382, .114, 2.279, .356, () => uiText('building.bookStack'), violet);
        const side = group(level.fixed, s * 7.58, 0, 2.03, -s * PI / 2);
        for (const j of [-1, 0, 1]) bay(side, j * 1.804, 6, 4 + j);
        hotspot(level, level.shell, 'library', s * 7.462, 2.03, 2.03, .522, 3.961, 5.457);
        level.blocks.push([s * 7.696, 2.03, .704, 3.109]);
      }
      const ladder = group(p, -3.608, 0, 1.671, .124);
      ladder.rotation.x = -.255;
      for (const s of sides) {
        drum(ladder, cherry, s * .406, 2.452, 0, .073, 5.041);
        drum(ladder, brass, s * .406, .181, 0, .088, .236);
        orb(ladder, brass, s * .406, 4.996, 0, .078);
      }
      for (let j = 0; j < 12; j++) box(ladder, oak, 0, .273 + j * .401, 0, .816, .067, .211);
      level.blocks.push([-3.627, -.315, .753, .89]);
      level.blocks.push([0, -1.872, 5.343, .838]);
      clock(level);
    }
    function chair(p, angle, radius) {
      const seat = group(p, radius * Math.sin(angle), 0, radius * Math.cos(angle), angle);
      contact(seat, 0, .014, 0, 1.179, 1.09);
      for (const x of sides) {
        for (const z of sides) {
          const back = z > 0;
          line(seat, walnut, [x * .323, .032, z * .345], [x * .28, .574, z * .307], .044, true);
          if (back) line(seat, walnut, [x * .281, .527, .308], [x * .28, 1.289, .412], .045);
        }
        orb(seat, brass, x * .281, 1.287, .412, .046);
      }
      box(seat, walnut, 0, .561, 0, .674, .112, .687);
      ellipsoid(seat, leather, 0, .628, 0, .384, .083, .374);
      const rail = group(seat, 0, 1.025, .381);
      rail.rotation.x = .142;
      box(rail, walnut, 0, .133, 0, .61, .219, .075);
      box(rail, leather, 0, .128, -.043, .497, .14, .03);
      for (let i = -2; i <= 2; i++) drum(rail, cherry, .107 * i, -.154, 0, .017, .427);
    }
    // A small articulated brass owl above the outbox. Both the eyes and
    // the label display transport availability, never claimed task progress.
    function courier(level, p, z) {
      const foot = group(p, 0, 1.066, 0);
      for (const [m, y, w, h, d] of [
        [walnut, .052, 1.478, .104, .956], [bronze, .126, 1.366, .048, .906],
        [jade, .417, 1.296, .558, .852], [brass, .718, 1.368, .046, .896],
        [cherry, .793, 1.414, .106, .919]
      ]) box(foot, m, 0, y, 0, w, h, d);
      plaque(level, foot, 0, .31, .464, 1.157, .208, info =>
        info.contacting && info.viewer ? info.viewer : info.connected ? uiText('building.perchLocal') : uiText('building.perchOff'));
      const link = () => level.info.contacting ? uiText('building.linkStart') : uiText('building.linkTitle');
      hotspot(level, level.shell, 'brief', 0, 3.04, z + .46, 1.14, .806, .602, link, 'contact');
      hotspot(level, level.shell, 'brief', 0, 1.358, z + .472, 1.267, .244, .145, link, 'contact');
      box(foot, brass, 0, .586, .43, 1.054, .143, .038);
      box(foot, dark, 0, .586, .455, .952, .082, .032);
      // The brass flag is a new-card indicator for this tab. The folded
      // envelope is also a shortcut to the reply shelf whenever it has cards.
      const envelope = group(level.shell, -.048, 1.647, z + .616, -.052);
      const flag = group(level.shell, .701, 1.657, z + .193);
      drum(flag, bronze, 0, .276, 0, .021, .563);
      orb(flag, brass, 0, 0, 0, .07);
      orb(flag, brass, 0, .576, 0, .045);
      box(flag, leather, .153, .406, 0, .286, .232, .04);
      box(flag, brass, .16, .335, .026, .254, .015, .011);
      const seal = basic(0x941f18);
      batch(flag);
      hotspot(level, level.shell, 'journal', -.068, 1.687, z + .815, .97, .279, .279,
        () => uiText('building.mailDesk'), 'mail');
      envelope.rotation.x = .17;
      box(envelope, paper, 0, 0, 0, .716, .024, .401);
      for (const s of sides) line(envelope, bronze, [s * .358, .016, -.19], [0, .016, .107], .007);
      drum(envelope, seal, 0, .024, .094, .051, .023);
      const bird = group(foot, 0, .851, -.03);
      const head = group(level.shell, 0, 3.014, z + .026);
      const eyes = basic(0xf1b557);
      ellipsoid(bird, bronze, 0, .623, 0, .498, .564, .396);
      ellipsoid(bird, brass, 0, .58, .154, .402, .466, .292);
      // A small engraved fan on each folded wing.
      for (const s of sides) {
        const wing = group(bird, .393 * s, .639, -.03, s * .272);
        wing.rotation.z = -.128 * s;
        ellipsoid(wing, jade, 0, 0, 0, .161, .447, .362).rotation.x = .321;
        for (let k = 0; k < 5; ++k) {
          const feather = ellipsoid(wing, k % 2 ? bronze : brass, s * .048, .162 - k * .075,
            .216 - k * .052, .099, .204, .09);
          feather.rotation.z = -.277 * s;
          feather.rotation.x = .92;
        }
        for (let j = 0; j < 3; j++) {
          const claw = ellipsoid(bird, brass, s * (.155 + j * .061), .067, .174, .036, .059, .168);
          claw.rotation.y = s * (j - 1) * .155;
        }
      }
      for (let row = 0; row < 3; row++) {
        const n = 4 - row;
        for (let j = 0; j < n; j++) {
          const x = (j - (n - 1) / 2) * .133;
          const feather = hoop(bird, bronze, x, .724 - .142 * row, .439 - .806 * x * x, .062, .011, PI);
          feather.rotation.z = PI;
          feather.rotation.y = x * 2.02;
        }
      }
      ellipsoid(head, jade, 0, 0, 0, .639, .498, .481);
      const cone = geometry('owl-tuft', () => new T.ConeGeometry(1, 1, 24));
      for (const s of sides) {
        const tuft = mesh(head, cone, bronze, s * .44, .311, -.041);
        tuft.scale.set(.207, .403, .204);
        tuft.rotation.z = -.556 * s;
        const eye = group(head, s * .281, .016, .391, s * .156);
        ellipsoid(eye, brass, 0, 0, 0, .307, .313, .148);
        hoop(eye, bronze, 0, 0, .106, .269, .023);
        ellipsoid(eye, dark, 0, 0, .115, .235, .235, .076);
        hoop(eye, eyes, 0, 0, .183, .153, .03);
        ellipsoid(eye, iron, 0, 0, .177, .126, .137, .062);
        orb(eye, opal, -.046, .064, .233, .039);
        for (let i = 0; i < 28; ++i) {
          const a = i * TAU / 28;
          box(eye, bronze, Math.cos(a) * .259, Math.sin(a) * .259, .128, .052, .016, .018, false).rotation.z = a;
        }
        line(head, brass, [.028 * s, .234, .491], [.598 * s, .378, .194], .041);
      }
      const beak = mesh(head, cone, brass, 0, -.161, .573, false);
      beak.rotation.x = PI + .357;
      beak.scale.set(.091, .229, .106);
      batch(head);
      let lastContact = '', pulse = 0;
      level.motions.push(t => {
        const fresh = level.info.arrivals > 0;
        const wanted = fresh ? 0 : -PI * .5;
        flag.rotation.z += (wanted - flag.rotation.z) * (t ? .147 : 1);
        const reach = fresh ? .774 : .59;
        envelope.position.z += (z + reach - envelope.position.z) * (t ? .147 : 1);
        head.rotation.y = Math.sin(t * .421) * .191;
        head.rotation.z = .055 * Math.sin(t * .719);
        if (!t) pulse = 0;
        if (pulse > 0) {
          head.rotation.x = Math.sin((1 - pulse) * TAU) * .139 * pulse;
          eyes.color.setHex(0xffdd85).multiplyScalar(1.34 + 1.6 * pulse);
          pulse = Math.max(0, pulse - .016);
        } else {
          head.rotation.x = 0;
          eyes.color.setHex(level.info.connected ? 0x61efd0 : 0xffb962).multiplyScalar(1.37);
        }
      });
      level.draws.push(() => {
        seal.color.setHex(level.info.arrivals ? 0xffbd4e : 0x941f18);
        if (lastContact !== level.info.signalAt) {
          lastContact = level.info.signalAt;
          pulse = lastContact ? 1 : 0;
        }
      });
    }
    function table(level) {
      const z = 4.342;
      readingRug(level.fixed, z);
      const p = group(level.fixed, 0, 0, z);
      contact(p, 0, .015, 0, 5.014, 4.68);
      for (const [y, r, h, m] of [
        [.071, 1.116, .117, dark], [.158, 1.065, .065, bronze], [.237, .856, .1, cherry],
        [.542, .782, .527, walnut], [.788, 1.593, .157, cherry], [.924, 1.755, .155, walnut],
        [1.012, 1.783, .029, brass], [1.046, 1.799, .045, oak], [1.073, 1.439, .01, jade]
      ]) drum(p, m, 0, y, 0, r, h);
      for (const r of [1.263, 1.393]) hoop(p, brass, 0, 1.083, 0, r, .008).rotation.x = PI / 2;
      for (let j = 0; j < 5; j++) {
        chair(p, PI + (j - 2) * .798, 2.045);
      }
      for (const s of sides) {
        readingLamp(p, s * 1.148, 1.079, .078, -.325 * s);
        const sheet = group(p, s * .839, 1.086, .903, .78 * s);
        box(sheet, paper, 0, 0, 0, .373, .011, .447);
        for (let j = 0; j < 7; j++) box(sheet, bronze, -.03, .008, -.119 + j * .041, .218, .002, .006);
        line(sheet, jade, [.139, .022, .212], [.127, .022, -.121], .015);
        box(p, bronze, .751 * s, .729, 1.547, .061, .587, .051);
      }
      stack(p, -.159, 1.087, 1.11, 2, 1.214);
      penCup(p, .624, 1.087, .797);
      box(p, dark, 0, .656, 1.596, 1.939, .631, .067);
      plaque(level, p, 0, .668, 1.663, 1.839, .498, info => '02   ' + info.label('brief'), violet);
      // A paper flag folds up beside the owl while this page has incoming
      // reading suggestions. Its public face has a count, never the text.
      const card = group(level.shell, -.88, 1.107, z + 1.046, .123);
      card.visible = false;
      box(card, bronze, 0, .018, 0, .689, .036, .225);
      box(card, brass, 0, .205, 0, .647, .409, .035);
      sign(level, card, 0, .211, .024, .609, .365, (g,w,h,info) => {
        g.fillStyle = cream;
        g.fillRect(0,0,w,h);
        g.strokeStyle = '#976b3d'; g.lineWidth = 3; g.strokeRect(14,14,w-28,h-28);
        text(g, uiText('building.suggestShort'), w/2, h*.28, h*.18, ink, { width:w*.83, font:serif });
        text(g, String(info.suggestions).padStart(2,'0') + '  ↗', w/2, h*.65, h*.35, '#9d3929', { width:w*.79, font:serif });
      }, 600, info => info.suggestions);
      level.draws.push(() => { card.visible = !!level.info.suggestions; });
      hotspot(level, level.shell, 'brief', -.88, 1.315, z + 1.095, .711, .457, .112,
        () => uiText('building.suggestShort'), 'suggestion');
      courier(level, p, z);
      hotspot(level, level.shell, 'brief', 0, 1.968, z, 1.592, 3.327, 1.492);
      hotspot(level, level.shell, 'brief', 0, .826, z, 3.503, 1.65, 3.415);
      level.blocks.push([0, z, 2.081, 2.038]);
      level.blocks.push([0, z - .741, 2.633, 1.951]);
    }
    function folio(level, p, pick) {
      // Turn two archival records toward the visitor on a sloping lectern.
      const cradle = group(p, 0, 1.787, -.032);
      cradle.rotation.x = -.319;
      for (const s of sides) {
        hotspot(level, pick, 'compare', s * .553, 1.791, .108, 1.042, 1.222, .523,
          () => uiText('building.turnArchive', s < 0 ? uiText('building.readingLeft') : uiText('building.readingRight')),
          'turnArchive', s < 0 ? 'a' : 'b');
        const page = group(cradle, s * .543, .022, .068, -.238 * s);
        box(page, s < 0 ? leather : jade, 0, 0, -.084, 1.126, 1.358, .058);
        box(page, paper, 0, 0, -.034, 1.042, 1.297, .093);
        for (let i = 0; i < 6; ++i) box(page, bronze, s * .526, 0, -.058 + i * .011, .004, 1.258, .002);
        sign(level, page, 0, 0, .017, 1.026, 1.284, (g, w, h, info) => {
          const gradient = g.createLinearGradient(0, 0, w, 0);
          gradient.addColorStop(0, s < 0 ? '#faedc8' : '#c5a878');
          gradient.addColorStop(.18, '#f6e7c0');
          gradient.addColorStop(.82, '#f9edca');
          gradient.addColorStop(1, s < 0 ? '#c5a878' : '#faf0d7');
          g.fillStyle = gradient;
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#8f573b';
          g.fillRect(.15 * w, .305 * h, .7 * w, 3);
          g.strokeStyle = '#b49361';
          g.lineWidth = 2; g.strokeRect(28, 26, w - 56, h - 52);
          const item = info.reading?.[s < 0 ? 0 : 1];
          const title = s < 0 ? uiText('building.readingLeft') : uiText('building.readingRight');
          text(g, title, .5 * w, .16 * h, 48, violet, { font: serif, width: .77 * w });
          text(g, item?.date || info.asOf, .5 * w, .243 * h, 29, ink, { font: serif });
          text(g, item?.code || 'ζ', .5 * w, .43 * h, 54, ink, { font: serif, width: w * .773 });
          for (let i = 0; i < 10; ++i) {
            g.fillStyle = i > 6 ? '#8d523c' : '#816a4f';
            g.fillRect(w * .147, h * (.549 + i * .032), w * (.654 + .067 * Math.cos(i * 2.721)), 4);
          }
        }, 512, info => info.reading?.[s < 0 ? 0 : 1]?.code);
        line(p, cherry, [s * .826, 1.131, -.509], [s * .826, 2.189, -.262], .053);
      }
      box(p, walnut, 0, 1.178, .309, 2.34, .138, .297);
      box(p, brass, 0, 1.239, .448, 2.26, .037, .026);
      box(p, leather, -.757, 1.229, .469, .085, .295, .019);
    }
    // A small carousel slide projector. The stack, gate, brass lens and two
    // index cards all sit on the same desk as the notebook controls.
    function projector(level, p, pick) {
      const q = group(p, -.108, 1.144, .327);
      for (const side of sides) for (const z of [-.129,.129]) drum(q, dark, .282 * side, 0, z, .029, .037);
      box(q, iron, 0, .052, 0, .706, .066, .375);
      box(q, brass, 0, .091, 0, .719, .017, .38);
      box(q, jade, 0, .191, 0, .697, .185, .366);
      box(q, bronze, 0, .295, 0, .712, .043, .377);
      for (let k = 0; k < 9; k++) {
        box(q, iron, -.299 + k * .029, .175, .186, .016, .082, .013);
      }
      drum(q, dark, -.122, .327, 0, .203, .04);
      drum(q, iron, -.122, .369, 0, .197, .063);
      for (let k = 0; k < 28; k++) {
        const a = k * TAU / 28;
        const rib = box(q, k % 7 === 0 ? brass : bronze, -.122 + .177 * Math.cos(a),
          .371, .177 * Math.sin(a), .053, .066, .012);
        rib.rotation.y = -a;
      }
      drum(q, brass, -.122, .405, 0, .195, .013);
      drum(q, iron, -.122, .417, 0, .119, .022);
      drum(q, bronze, -.122, .432, 0, .048, .02);
      drum(q, paper, .26, .333, .073, .038, .046);
      drum(q, cherry, .26, .363, .073, .031, .014);
      for (const [mat, radius, z1, z2] of [[brass, .125, .171, .24], [iron, .108, .24, .32],
        [bronze, .114, .32, .349], [brass, .107, .35, .362], [iron, .095, .361, .37]]) {
        line(q, mat, [.161, .199, z1], [.161, .199, z2], radius);
      }
      ellipsoid(q, jade, .161, .199, .369, .081, .081, .024);
      orb(q, opal, .139, .23, .391, .018);
      sign(level, q, -.174, .061, .191, .312, .062, (g, w, h, info) => {
        g.fillStyle = ink; g.fillRect(0, 0, w, h);
        const label = info.ready ? '▶  ' + info.ready : '▶  ' + uiText('building.projection');
        text(g, label, w / 2, h * .52, h * .82, cream, { width: w * .94 });
      }, 320, info => info.ready);
      hotspot(level, pick, 'journal', -.113, 1.363, .497, .761, .482, .494,
        () => uiText('building.projection'), 'projector');
    }
    // The upper drawer holds active projects. Only counts reach the model.
    function cabinet(level, p, pick) {
      const x = .791, y = 1.427, z = .306;
      const casework = group(p, x, y, z);
      const contents = group(pick, x, y, z);
      contact(casework, 0, -.293, 0, .955, .716);
      for (const side of sides) {
        box(casework, walnut, 0, side * .269, 0, .796, .052, .523);
        box(casework, cherry, side * .355, 0, 0, .043, .523, .491);
        box(casework, brass, 0, side * .268, .265, .743, .011, .019);
      }
      box(casework, dark, 0, 0, -.213, .742, .519, .041);
      box(casework, dark, 0, .003, 0, .718, .024, .46);
      for (const side of sides) {
        const value = side > 0 ? 'active' : 'filed';
        const label = () => side > 0 ? uiText('building.foldersOpen') : uiText('building.foldersArchive');
        const container = group(contents, 0, side * .126, 0);
        const drawer = group(container);
        box(drawer, oak, 0, 0, .24, .653, .211, .064);
        box(drawer, cherry, 0, 0, .277, .594, .165, .017);
        box(drawer, brass, 0, .025, .29, .475, .092, .009);
        for (const s of sides) {
          box(drawer, walnut, s * .296, -.034, .004, .027, .149, .419);
          line(drawer, brass, [s * .112, -.056, .282], [s * .112, -.056, .338], .011);
          orb(drawer, bronze, s * .112, -.056, .286, .022);
          orb(drawer, brass, s * .265, .025, .285, .011);
        }
        box(drawer, walnut, 0, -.1, .004, .574, .022, .42);
        line(drawer, brass, [-.129, -.056, .336], [.129, -.056, .336], .014);
        for (let i = 0; i < 8; ++i) {
          const card = group(drawer, 0, -.001, .174 - i * .038);
          card.rotation.x = -.149;
          box(card, i % 3 === 0 ? paper : bindings[i % 3], 0, 0, 0, .53, .165, .024);
          box(card, paper, -.17 + i % 3 * .162, .08, 0, .136, .036, .02);
        }
        batch(drawer);
        sign(level, container, 0, .025, .297, .449, .08, (g, w, h, info) => {
          g.fillStyle = side > 0 ? ink : violet;
          g.fillRect(0, 0, w, h);
          text(g, label() + '   ' + info.folders[value], w / 2, h / 2, h * .639, cream, { width: w * .937 });
        }, 384, info => info.folders[value]);
        const target = hotspot(level, container, 'journal', 0, 0, .29, .69, .214, .133, label, 'drawer', value);
        const mark = orb(container, bronze, .267, .024, .293, .015);
        level.draws.push(() => {
          const info = level.info.folders;
          mark.material = side > 0 && info.due > 0 ? opal : bronze;
          target.userData.active = info.drawer === value;
        });
        level.motions.push(time => {
          const amount = target.userData.active ? .225 : 0;
          if (Math.abs(container.position.z - amount) < .0005 || !time) container.position.z = amount;
          else container.position.z += (amount - container.position.z) * .153;
        });
      }
    }
    function guestTray(level, p, pick) {
      // An index-card holder clipped to the top of the cork board. The
      // count is the only part of a visiting packet painted into the room.
      for (const s of sides) {
        box(p, bronze, .503 * s, 2.647, -.075, .078, .325, .236);
        orb(p, brass, .503 * s, 2.574, .055, .042);
        box(p, dark, .479 * s, 2.882, -.17, .453, .297, .1).rotation.z = -.09 * s;
        box(p, paper, .479 * s, 2.882, -.109, .426, .275, .036).rotation.z = -.09 * s;
      }
      box(p, walnut, 0, 2.81, -.033, 1.555, .325, .169);
      box(p, brass, 0, 2.817, .054, 1.503, .31, .04);
      sign(level, p, 0, 2.816, .08, 1.457, .272, (g, w, h, info) => {
        g.fillStyle = info.guests ? '#145447' : '#47291f';
        g.fillRect(0,0,w,h);
        const x = w * .053;
        for (const n of [2,1,0]) {
          g.fillStyle = n === 0 ? cream : n === 1 ? '#bf944b' : '#87c3af';
          g.fillRect(x + n * 13, h * .34 - n * 10, w * .081, h * .49);
        }
        g.fillStyle = '#346359';
        g.fillRect(x + 11,h * .405, w * .052, h * .26);
        text(g, uiText('building.guestTray'), w * .504, h * .52, h * .54, cream, { font:serif, width:w * .568 });
        text(g, info.guests ? String(info.guests).padStart(2, '0') : '↗', w * .898, h * .52, h * .59, gold);
      }, 768, info => info.guests);
      hotspot(level, pick, 'journal', 0, 2.837, .11, 1.626, .45, .123,
        () => uiText('building.guestTray'), 'guest');
    }
    function ledger(level, p, pick) {
      guestTray(level, p, pick);
      const board = group(p, 0, 1.913, -.182);
      board.rotation.x = -.12;
      box(board, dark, 0, 0, 0, 2.072, 1.501, .132);
      box(board, oak, 0, 0, .074, 1.933, 1.377, .063);
      for (const s of sides) {
        const page = group(board, s * .438, .091, .134);
        page.rotation.z = -.075 * s;
        box(page, paper, 0, 0, -.033, .746, .873, .037);
        sign(level, page, 0, 0, 0, .744, .863, (g, w, h, info) => {
          g.fillStyle = s < 0 ? cream : '#f4dfb1';
          g.fillRect(0, 0, w, h);
          text(g, s < 0 ? uiText('building.shelfNotes') : uiText('building.shelfCards'), w / 2, .26 * h, 48, ink, { font: serif, width: w * .836 });
          text(g, String((s < 0 ? info.notes : info.cards) || 0).padStart(2, '0'), w / 2, .605 * h, 169, violet, { font: serif, width: w * .795 });
          g.fillStyle = '#b78050';
          g.fillRect(w * .168, h * .844, w * .664, 5);
        }, 448, info => s < 0 ? info.notes : info.cards);
        hotspot(level, pick, 'journal', .438 * s, 2.008, -.008, .801, .899, .225,
          () => s < 0 ? uiText('building.shelfNotes') : uiText('building.shelfCards'), 'journalPage', s < 0 ? 'entries' : 'cards');
        orb(page, s < 0 ? bronze : jade, .017, .369, .033, .043);
        box(board, cherry, .892 * s, -.642, 0, .124, .37, .367);
      }
      penCup(p, -.898, 1.131, .404);
      cabinet(level, p, pick);
      projector(level, p, pick);
    }
    function readingRoom(level) {
      stacks(level);
      table(level);
    }
    return { readingRoom, folio, ledger };
  }
  window.BuildingLibrary = { create };
})();
