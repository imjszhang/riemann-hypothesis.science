/* Working cabinets beside the rear lift. Physical displays are views of the
 * same workspace state as the desk, including absent and failed observations. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const signals = {
    failed: ['!', '#ffac84'], changed: ['Δ', '#ffdb7c'], first: ['○', '#d5e8f9'],
    same: ['=', '#70d8bc'], missing: ['·', '#82938e'], unknown: ['?', '#d4cac3']
  };
  function create(kit) {
    const { group, box, drum, orb, line, hoop, plaque, sign, text, hotspot,
      brass, bronze, oak, walnut, dark, iron, enamel, opal, sides, gold, cream, serif } = kit;

    function plinth(level, p, target) {
      for (const s of sides) for (const z of [.1, .84]) {
        drum(p, bronze, 1.69 * s, .11, z, .095, .22);
        orb(p, dark, 1.69 * s, .19, z, .133);
      }
      box(p, walnut, 0, .575, .429, 3.781, .845, .923);
      for (const y of [.202, 1.014]) {
        box(p, dark, 0, y, .461, 3.871, .105, 1.019);
        box(p, brass, 0, y + .061, .46, 3.895, .025, 1.05);
      }
      for (const x of [-1.362, 0, 1.362]) {
        const central = !x;
        if (!central && target === 'history') {
          box(p, oak, x, .588, .917, .942, .616, .091);
          continue;
        }
        const groups = central ? 1 : 2;
        for (let j = 0; j < groups; j++) {
          const y = central ? .588 : .431 + j * .332;
          box(p, oak, x, y, .917, central ? 1.577 : .936, central ? .616 : .283, .091);
          if (!central) {
            box(p, bronze, x, y, .971, .419, .143, .027);
            box(p, brass, x, y, .991, .358, .083, .025);
            line(p, brass, [x - .14, y - .048, 1.067], [x + .14, y - .048, 1.067], .024);
            for (const s of sides) line(p, brass, [x + .14 * s, y, .981], [x + .14 * s, y - .048, 1.067], .023);
          }
        }
      }
      plaque(level, p, 0, .602, .994, 1.5, .413, data =>
        target === 'history' && data.station === 'history' && data.historyBatch
          ? '⇄  ' + (data.edition ? uiText('building.historyMachine') : uiText('building.digest'))
          : '04  ' + data.label(target));
      for (const s of sides) {
        const x = 1.804 * s;
        drum(p, bronze, x, 2.396, .386, .077, 2.55);
        for (const y of [1.209, 1.473, 3.57]) drum(p, brass, x, y, .386, .101, .094);
        orb(p, opal, x, 3.736, .386, .098);
        hoop(p, bronze, x, 3.736, .386, .164, .018);
      }
    }
    function frame(p, style) {
      box(p, dark, 0, 2.403, .105, 3.447, 2.427, .314);
      box(p, brass, 0, 2.403, .293, 3.481, 2.396, .068);
      box(p, style, 0, 2.403, .364, 3.403, 2.339, .112);
      for (const s of sides) {
        for (const y of [1.313, 3.472]) orb(p, brass, s * 1.59, y, .42, .038);
        box(p, dark, 0, 2.403 + 1.231 * s, .246, 3.583, .094, .65);
        box(p, brass, 0, 2.403 + 1.27 * s, .232, 3.615, .043, .677);
      }
    }
    function paper(c, W, H, { edition, historyNames, historyOrigin }) {
      const ink = '#193833', rust = '#8b3621';
      const sheet = c.createLinearGradient(0, 0, W * .2, H);
      sheet.addColorStop(0, '#f3ddae');
      sheet.addColorStop(.3, '#fff8dc');
      sheet.addColorStop(1, '#ecd3a9');
      c.fillStyle = sheet; c.fillRect(0, 0, W, H);
      text(c, uiText('building.digest'), 24, 54, 59, ink, { align: 'left', width: W * .46, font: serif });
      text(c, edition.date + '    /    ' + historyOrigin, W - 26, 53, 38, ink, { align: 'right', width: W * .49 });
      c.fillStyle = ink; c.fillRect(22, 99, W - 44, 7); c.fillRect(22, 112, W - 44, 2);
      edition.lines.forEach((value, i) => {
        const mark = edition.flags[i], accent = ['!', 'Δ'].includes(mark) ? rust : ink;
        const y = H * (.202 + i * .1);
        c.fillStyle = '#baac82'; c.fillRect(22, y + H * .049, W - 44, 2);
        text(c, mark, 53, y, 45, accent);
        text(c, historyNames[i], 103, y, 37, ink, { align: 'left', width: W * .35, font: serif });
        text(c, value, W - 32, y, 36, accent, { align: 'right', width: W * .50 });
      });
    }
    function history(level, p, pick) {
      frame(p, enamel);
      // The engraved row selectors and the touch targets share a pitch.
      const w = 3.041, h = 2.068, y0 = 2.403;
      const offset = .474, stride = .521 / 12;
      for (const side of sides) {
        const x = 1.362 * side;
        const label = () => side < 0 ? uiText('building.clockBack') : uiText('building.clockNext');
        const enabled = info => side < 0 ? info.historyBack : info.historyNext;
        box(p, bronze, x, .596, .99, .843, .436, .065);
        box(p, brass, x, .596, 1.025, .795, .395, .028);
        sign(level, p, x, .596, 1.047, .744, .33, (c, W, H, info) => {
          const on = enabled(info);
          c.fillStyle = on ? '#13534c' : '#332b24';
          c.fillRect(0, 0, W, H);
          const accent = on ? '#fff0c6' : '#ac977a';
          text(c, side < 0 ? '◀' : '▶', W * .5, H * .33, H * .44, accent);
          text(c, label(), W * .5, H * .76, H * .29, accent, { width: W * .9 });
        }, 320, enabled);
        hotspot(level, pick, 'history', x, .6, 1.061, .977, .588, .075, label, 'historyStep', side);
      }
      sign(level, p, 0, y0, .428, w, h, (c, W, H, info) => {
        if (info.edition) return paper(c, W, H, info);
        const base = '#112e2d';
        c.fillStyle = base; c.fillRect(0, 0, W, H);
        text(c, uiText('building.historyMachine'), 28, 52, 49, gold, { align: 'left', width: W * .55, font: serif });
        text(c, info.historyOrigin, W - 28, info.historyAt ? 30 : 55, 34, cream, { align: 'right', width: W * .37 });
        if (info.historyAt) text(c, info.historyAt.replace('T',' '), W - 28, 72, 33, gold, { align: 'right', width: W * .52 });
        c.fillStyle = gold; c.fillRect(28, 101, W - 56, 2);
        const pitch = H * .1, start = H * .152;
        const step = W * stride;
        info.historyRows.forEach((row, i) => {
          const top = start + pitch * i, y = top + pitch / 2;
          c.fillStyle = info.historyActive === i ? '#296151' : i % 2 === 0 ? '#1c3e3a' : '#183633';
          c.fillRect(14, top + 2, W - 28, pitch - 4);
          text(c, String(i + 1).padStart(2, '0'), 35, y, 29, gold);
          text(c, info.historyNames[i], 72, y, 31, cream, { align: 'left', width: W * .372 });
          for (let j = 0; j < 12; j++) {
            const signal = row[j - 12 + row.length], x = W * offset + j * step;
            if (j === info.historySlot) {
              c.fillStyle = i === info.historyActive ? '#ffdf89' : '#96783f';
              c.fillRect(x - step * .5, top + 1, step, pitch - 2);
            }
            c.fillStyle = '#0d2524'; c.beginPath(); c.arc(x, y, step * .45, 0, 2 * Math.PI); c.fill();
            if (!signal) continue;
            const [mark, color] = signals[signal];
            text(c, mark, x, y, 33, color);
          }
        });
      }, 1260, info => info.edition
        ? [info.historyOrigin, info.edition.date, ...info.edition.lines]
        : [info.historyOrigin, info.historyActive, info.historyBatch, info.historyAt, ...info.historyRows]);
      hotspot(level, pick, 'history', 0, .602, 1.014, 1.561, .465, .083,
        () => level.info.edition ? uiText('building.historyMachine') : uiText('building.digest'), 'historyEdition');
      for (let i = 0; i < 8; i++) {
        const y = y0 + h * (.298 - i * .1);
        const knob = box(p, bronze, -1.606, y, .456, .092, .123, .084);
        box(p, brass, knob.position.x, y, .514, .056, .072, .039);
        const area = hotspot(level, pick, 'history', -.069, y, .433, 3.296, h * .1, .008,
          () => level.info.historyNames[i], 'historyRow', i);
        // Transform the hit on the row (including the left-hand selector)
        // back to the same scale as the twelve painted columns.
        area.userData.historyColumn = u => {
          const x = .5 + (area.position.x + (u - .5) * area.scale.x) / w;
          const j = Math.round((x - offset) / stride);
          return j >= 0 && j < 12 ? j : null;
        };
      }
      const pointer = box(pick, opal, -1.606, y0, .542, .059, .074, .022, false);
      level.draws.push(() => {
        pointer.visible = !level.info.edition;
        pointer.position.y = y0 + h * (.298 - level.info.historyActive * .1);
      });
    }
    function replicate(level, p, pick) {
      frame(p, iron);
      const color = flag => flag === true ? '#8deac9' : flag === false ? '#ff9c73' : '#c8cbc0';
      const state = flag => flag === true ? '=' : flag === false ? '≠' : '·';
      sign(level, p, 0, 3.368, .431, 2.815, .246, (c, W, H, info) => {
        c.fillStyle = '#132423'; c.fillRect(0, 0, W, H);
        text(c, info.auditPlots ? uiText('building.plateTitle') + '  ↗' : uiText('building.auditBadge'),
          24, H * .5, H * .59, info.auditPlots ? gold : cream, { align: 'left', font: serif, width: W * .56 });
        text(c, uiText('building.auditRuns') + '  ' + info.runs, W - 24, H * .5, H * .49, gold, { align: 'right', width: W * .37 });
      }, 1024, info => [info.runs, info.auditPlots]);
      for (const [i, side] of sides.entries()) {
        const x = side * .774, y = 2.678;
        box(p, bronze, x, y, .456, 1.372, .922, .091);
        box(p, dark, x, y, .509, 1.317, .857, .074);
        sign(level, p, x, y, .549, 1.228, .755, (c, W, H, info) => {
          const shade = c.createLinearGradient(0, 0, 0, H);
          shade.addColorStop(0, '#c8aa79'); shade.addColorStop(.19, '#ffefcd'); shade.addColorStop(1, '#dfc59a');
          c.fillStyle = shade; c.fillRect(0, 0, W, H);
          const px = W / 2, py = H * .838, radius = H * .67;
          const marks = ['×', '–', '✓'];
          for (let j = -10; j <= 10; j++) {
            const angle = .068 * j;
            c.save();
            c.translate(px, py); c.rotate(angle);
            c.fillStyle = '#53422f';
            c.fillRect(-1.8, -radius, 3.6, j % 5 ? 14 : 26);
            if (!(j % 10)) {
              c.translate(0, -radius - 28);
              c.rotate(-angle);
              text(c, marks[(j + 10) / 10], 0, 0, 49, ['#922f1e', '#53422f', '#16634f'][(j + 10) / 10]);
            }
            c.restore();
          }
          text(c, i ? 'B' : 'A', W * .086, H * .147, 51, '#675134', { font: serif });
          text(c, info.auditIds[i], W * .059, H * .865, 35, '#3b5044', { align: 'left', width: W * .36 });
        }, 590, info => info.auditIds[i]);
        // A three-position flag. Intermediate positions carry no measurement.
        const needle = group(pick, x, y - .255, .562);
        box(needle, dark, 0, .237, 0, .014, .488, .011, false);
        line(p, brass, [x, y - .255, .566], [x, y - .255, .606], .054);
        level.draws.push(() => {
          const value = level.info.auditResults[i];
          needle.rotation.z = value === true ? -.68 : value === false ? .68 : 0;
        });
      }
      sign(level, p, 0, 1.831, .448, 2.927, .613, (c, W, H, info) => {
        c.fillStyle = '#101e20'; c.fillRect(0, 0, W, H);
        [uiText('building.auditSource'), uiText('building.auditParameters'), uiText('building.auditNumbers')].forEach((name, i) => {
          const x = W * (i + .5) / 3, flag = info.auditChecks[i];
          text(c, name, x, H * .223, 41, cream, { width: W * .302 });
          text(c, state(flag), x, H * .672, 104, color(flag));
          if (i) { c.fillStyle = '#54655b'; c.fillRect(W * i / 3, 23, 2, H - 46); }
        });
      }, 1160, info => info.auditChecks);
      plaque(level, p, 0, 1.31, .508, 2.574, .211, info => info.auditState);
      // Push-button under the dials, with a larger hit area for touch.
      for (const [r, z, material] of [[.177,.591,bronze],[.15,.659,brass],[.114,.733,enamel]]) {
        drum(p, material, 1.516, 1.325, z, r, .138).rotation.x = Math.PI / 2;
      }
      hoop(p, brass, 1.516, 1.325, .807, .075, .009);
      hotspot(level, pick, 'replicate', 0, 2.909, .719, 3.31, .993, .16,
        () => uiText('building.plateTitle'), 'auditPlots');
      hotspot(level, pick, 'replicate', 0, 1.738, .756, 3.567, 1.329, .196,
        () => level.info.runs ? uiText('building.auditGo') : uiText('building.experiments'), 'auditCheck');
    }
    function library(level, p, pick) {
      frame(p, walnut);
      const label = window.ClassroomReading.indexLabel;
      const locations = [];
      const rowWidth = 2.894;
      sign(level, p, 0, 3.416, .462, rowWidth, .227, (c, W, H, info) => {
        c.fillStyle = '#153832'; c.fillRect(0, 0, W, H);
        const book = info.volumes[info.volume];
        text(c, uiText('building.shelfVolume', label(info.volume), book.shortTitle), 24, H / 2, 53, cream,
          { align: 'left', font: serif, width: W * .758 });
        text(c, info.picks.length + ' / 3', W - 20, H / 2, 41, gold, { align: 'right' });
      }, 1120, info => [info.volume, ...info.picks]);
      for (let tier = 0; tier < 3; tier++) {
        const y = 2.942 - tier * .679;
        const row = level.info.volumes.flatMap((book, i) => book.tier === tier ? [i] : []);
        const pitch = rowWidth / row.length;
        box(p, dark, 0, y, .522, rowWidth + .026, .61, .164);
        box(p, oak, 0, y - .319, .54, 3.157, .077, .467);
        box(p, brass, 0, y - .305, .776, 3.179, .022, .02);
        for (const s of sides) {
          drum(p, bronze, 1.522 * s, y, .593, .056, .625);
          for (const offset of [-.258,.258]) drum(p, brass, 1.522 * s, y + offset, .593, .074, .053);
        }
        sign(level, p, 0, y, .616, rowWidth, .554, (c, W, H, info) => {
          const cell = W / row.length;
          c.fillStyle = '#281b13'; c.fillRect(0, 0, W, H);
          row.forEach((index, col) => {
            c.save();
            c.translate(cell * col, 0);
            const book = info.volumes[index], active = info.volume === index, order = info.picks.indexOf(index);
            const top = 5 + (index * 23) % 21, center = (top + H) / 2;
            c.fillStyle = book.color; c.fillRect(4, top, cell - 8, H);
            const curve = c.createLinearGradient(0, 0, cell, 0);
            for (const [s, color] of [[.02, '#0008'], [.13, '#ffedbc40'], [.26, '#ffedbc19'], [.83, '#0001'], [1, '#15080499']]) {
              curve.addColorStop(s, color);
            }
            c.fillStyle = curve; c.fillRect(4, top, cell - 8, H);
            c.fillStyle = book.accent;
            for (const y of [top + 18, top + 24, H - 27, H - 17]) c.fillRect(9, y, cell - 18, 2);
            c.strokeStyle = book.accent;
            c.lineWidth = active ? 5 : 1.6;
            c.strokeRect(16, center - 43, cell - 32, 86);
            text(c, label(index), cell / 2, center, 55, active ? '#fff7ba' : book.accent, { font: serif });
            if (order !== -1) {
              c.fillStyle = '#ffdea2'; c.fillRect(cell / 2 - 18, top - 5, 36, 47);
              text(c, order + 1, cell / 2, top + 18, 31, '#243522');
            }
            c.restore();
          });
        }, 1240, info => [info.volume, ...info.picks]);
        for (const [i, index] of row.entries()) {
          const x = pitch * (i + .5) - rowWidth / 2;
          locations[index] = { x, y };
          if (i) box(p, dark, x - pitch / 2, y, .629, .013, .578, .053);
          hotspot(level, pick, 'library', x, y, .647, pitch, .627, .1,
            () => level.info.volumes[index].shortTitle, 'volume', index);
        }
      }
      const key = group(pick);
      box(key, brass, 0, -.309, .812, .221, .056, .046, false);
      orb(key, opal, 0, -.307, .847, .039);
      level.draws.push(() => {
        const { x, y } = locations[level.info.volume];
        key.position.set(x, y, 0);
      });
    }
    function mount(level, rear, live) {
      const target = level.info.stops[3], x = -4.306;
      const p = group(rear, x, 0, 0);
      const pick = group(live, x, 0, 0);
      plinth(level, p, target);
      if (target === 'history') history(level, p, pick);
      else if (target === 'replicate') replicate(level, p, pick);
      else if (target === 'library') library(level, p, pick);
      hotspot(level, pick, target, 0, 1.984, .552, 3.908, 3.61, 1.12);
      level.blocks.push([-x, 13.29, 2.17, .92]);
    }
    return { mount };
  }
  window.BuildingAnnex = Object.freeze({ create });
})();
