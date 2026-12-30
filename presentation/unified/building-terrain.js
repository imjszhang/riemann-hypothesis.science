/* A finite window around a tabulated ordinate. The relief, flat map, CSV,
 * linked experiment and seminar projection use exactly the same grid.
 * Selecting a tabulated height is not a search for unknown zeros. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const last = 64, center = last / 2, side = last + 1;
  const limits = { wide: [.4, 3], near: [.08, .28], detail: [.004, .016] };
  const clamp = (n, max = last) => Math.max(0, Math.min(max, Math.round(n)));
  const index = (col, row) => row * side + col;
  const scale = (n, digits = 7) => Math.abs(n) < 1e-5 && n ? n.toExponential(4) : String(+n.toPrecision(digits));
  const coord = n => Number(n.toFixed(12));
  const anchorCount = 28;
  // Positive real, positive imaginary, negative real, negative imaginary.
  const palette = [[69,225,195],[111,162,253],[181,119,246],[248,104,105],[255,193,84],[167,222,116]];
  const noise = 1e-10;
  function color(phase) {
    if (phase == null) return [33,45,62];
    const t = (phase / (2 * Math.PI) + 1) % 1 * palette.length;
    const i = Math.floor(t), a = palette[i], b = palette[(i + 1) % palette.length];
    return a.map((v,j) => Math.round(v + (b[j] - v) * (t - i)));
  }
  function grid(gammas, anchor, zoom, zeta) {
    const width = limits[zoom];
    if (!Number.isInteger(anchor) || anchor < 1 || anchor > anchorCount || !Array.isArray(width)) throw new Error('invalid-terrain');
    const ordinate = gammas[anchor - 1];
    if (!Number.isFinite(ordinate) || ordinate < width[1] || ordinate + width[1] > 100) throw new Error('invalid-ordinate');
    const ds = width[0] / center, dt = width[1] / center;
    const points = [];
    let peak = 0;
    for (let row = 0; row < side; row++) {
      const t = coord(ordinate + (row - center) * dt);
      for (let column = 0; column < side; column++) {
        const sigma = coord(.5 + (column - center) * ds);
        const [re, im] = zeta(sigma, t);
        const abs = Math.hypot(re, im);
        if (!Number.isFinite(abs)) throw new Error('nonfinite-zeta');
        const phase = abs < noise ? null : Math.atan2(im, re);
        points.push({ row, column, sigma, t, re, im, abs, phase, rgb: color(phase) });
        peak = Math.max(peak, abs);
      }
    }
    return { anchor, zoom, side, ds, dt, peak, ordinate: coord(ordinate), points,
      at: (col, row) => points[index(clamp(col), clamp(row))] };
  }
  function csv(table) {
    const lines = ['column,row,sigma,t,zeta_re,zeta_im,abs_zeta,phase_rad'];
    for (const p of table.points) lines.push([p.column, p.row, p.sigma, p.t, p.re, p.im, p.abs, p.phase].join(','));
    return lines.join('\n') + '\n';
  }
  function reading(table, point) {
    const { anchor, zoom, ds, dt, peak } = table;
    const { column, row, sigma, t, re, im, abs, phase } = point;
    return { anchor, zoom, column, row, sigma, t, re, im, abs, phase, ds, dt, peak, points: side * side };
  }
  function brief(table, point) {
    const { anchor, zoom, column, row, sigma, t, re, im, abs, phase, ds, dt, peak } = reading(table, point);
    const pair = table.at(center, row);
    return {
      type: 'chart', title: uiText('building.terrainTitle') + '  ·  ζ(' + sigma + ' + ' + t + 'i)',
      source: uiText('building.terrainSource', anchor),
      params: { grid: 'zeta-65-v1', anchor, zoom, column, row, sigma, t, ds, dt },
      summary: [uiText('building.terrainMeasure', scale(re, 11), scale(im, 11), scale(abs, 11)),
        uiText('building.terrainAtLine', scale(pair.abs, 11)), uiText('building.terrainResolution', ds, dt)].join('\n'),
      data: { re, im, abs, phase, peak, critical: { t, re: pair.re, im: pair.im, abs: pair.abs } },
      note: uiText('building.terrainBoundary') + ' ' + uiText('building.terrainPhase')
    };
  }
  const frame = { x: 156, y: 28, w: 662, h: 448 };
  const fieldWidth = 854, fieldHeight = 540;
  function mapped(x, y) {
    if (x < frame.x - 10 || x > frame.x + frame.w + 10 || y < frame.y - 10 || y > frame.y + frame.h + 10) return null;
    return [clamp((x - frame.x) / frame.w * last), clamp((frame.y + frame.h - y) / frame.h * last)];
  }
  function paintField(g, width, height, table, point) {
    const { x, y, w, h } = frame;
    const u = col => x + col / last * w, v = row => y + h - row / last * h;
    const px = u(point.column), py = v(point.row);
    g.save();
    g.scale(width / fieldWidth, height / fieldHeight);
    g.fillStyle = '#0d2431';
    g.fillRect(0, 0, fieldWidth, fieldHeight);
    g.save();
    g.beginPath(); g.rect(x,y,w,h); g.clip();
    for (const cell of table.points) {
      const brightness = .44 + .55 * Math.sqrt(cell.abs / table.peak);
      g.fillStyle = 'rgb(' + cell.rgb.map(k => Math.round(k * brightness)).join(',') + ')';
      g.fillRect(Math.floor(u(cell.column - .5)), Math.floor(v(cell.row + .5)), Math.ceil(w / last) + 1, Math.ceil(h / last) + 1);
    }
    for (let i = 0; i < side; i += 8) {
      g.strokeStyle = i === center ? '#f7e9c755' : '#d5faf82f';
      g.lineWidth = 1.25;
      g.beginPath();
      g.moveTo(u(i),y); g.lineTo(u(i),y+h);
      g.moveTo(x,v(i)); g.lineTo(x+w,v(i)); g.stroke();
    }
    g.setLineDash([9, 7]); g.lineWidth = 3;
    g.strokeStyle = '#ffe4aa'; g.beginPath(); g.moveTo(u(center),y); g.lineTo(u(center),y+h); g.stroke();
    g.setLineDash([]);
    g.beginPath(); g.moveTo(x,py); g.lineTo(x+w,py); g.moveTo(px,y); g.lineTo(px,y+h);
    g.strokeStyle = '#c1fff47f'; g.lineWidth = 2.5; g.stroke();
    g.restore();
    g.strokeStyle = '#b3e2ce'; g.lineWidth = 2; g.strokeRect(x,y,w,h);
    g.textAlign = 'right'; g.textBaseline = 'middle'; g.font = '500 23px monospace'; g.fillStyle = '#d3e3df';
    const labelDigits = table.zoom === 'detail' ? 5 : 3;
    for (const i of [0,16,32,48,64]) {
      g.fillStyle = i === center ? '#ffeab3' : '#d3e3df';
      g.fillText(table.at(0,i).t.toFixed(labelDigits), x - 14, v(i));
    }
    g.fillStyle = '#a3d6d6'; g.font = 'italic 28px Georgia';
    g.fillText('t ↑', x - 33, y + 53);
    g.textAlign = 'center'; g.fillText('σ →', x - 84, y+h+34);
    g.font = '500 23px monospace';
    for (const i of [0,16,32,48,64]) {
      g.fillStyle = i === center ? '#ffeab3' : '#d3e3df';
      g.fillText(String(table.at(i,0).sigma), u(i), y + h + 34);
    }
    for (const [r, fill] of [[16,'#142734'],[12,'#fff3ba'],[6,'#162b34']]) {
      g.beginPath(); g.arc(px,py,r,0,2*Math.PI); g.fillStyle = fill; g.fill();
    }
    g.restore();
  }
  function paintSection(g, table, point, alongT) {
    const w = 840, h = 246, left = 24, base = h/2, right = w - left;
    const cells = Array.from({ length: side }, (_,i) => alongT ? table.at(point.column, i) : table.at(i, point.row));
    const max = Math.max(...cells.map(c => c.abs));
    const x = i => left + (right - left) * i / last;
    const y = a => base - a / max * (base - 25);
    g.fillStyle = '#102d39'; g.fillRect(0, 0, w, h);
    g.beginPath(); g.moveTo(left, base); g.lineTo(right, base); g.lineWidth = 2;
    g.strokeStyle = '#c3f7f680'; g.stroke();
    const cursor = alongT ? point.row : point.column;
    for (const i of [0,16,32,48,64,cursor]) {
      g.beginPath(); g.moveTo(x(i),12); g.lineTo(x(i),h-12);
      g.strokeStyle = i === cursor ? '#fffdf298' : '#d4faf928'; g.stroke();
    }
    for (const [key, shade] of [['abs','#ffe097'],['re','#85f4de'],['im','#ffa4bf']]) {
      g.beginPath();
      for (let i = 0; i < side; i++) g.lineTo(x(i), y(cells[i][key]));
      g.strokeStyle = shade; g.lineWidth = 4; g.stroke();
      g.beginPath(); g.arc(x(cursor), y(point[key]), 7, 0, 2*Math.PI);
      g.fillStyle = shade; g.fill(); g.lineWidth = 2; g.strokeStyle = '#102d39'; g.stroke();
    }
    return max;
  }


  function create(ctx, gammas, toPlan) {
    const { button, details, el, dropdown } = ctx;
    const zeta = window.ResearchTools.math.zetaValue;
    let anchor = 1, zoom = 'wide', column = center, row = center, tilt = 1, alongT = false;
    let view = false, cached, paint;
    const active = () => view && ctx.isOpen('experiments');
    const source = () => {
      if (!cached || cached.anchor !== anchor || cached.zoom !== zoom) cached = grid(gammas, anchor, zoom, zeta);
      return cached;
    };
    const point = () => source().at(column, row);
    const measure = () => brief(source(), point());
    const scene = () => active() ? { table: source(), point: point(), tilt } : null;
    const state = () => reading(source(), point());
    function locate(focus) {
      view = focus.view === 'terrain';
      if (view) {
        anchor = focus.anchor ?? 1;
        zoom = focus.zoom ?? 'wide';
        column = focus.column ?? center;
        row = focus.row ?? center;
      }
    }
    function select(x,y) {
      column = clamp(x);
      row = clamp(y);
      paint?.();
      ctx.updateScene();
    }
    function changeAnchor(n) {
      anchor = n;
      row = column = center;
      ctx.refresh();
    }
    function changeWindow(value) {
      if (zoom === value) return;
      // A different scale has a different pitch. Start the probe at the
      // same tabulated center rather than imply an off-grid point survived.
      zoom = value;
      row = column = center;
      ctx.refresh();
    }
    function cycleTilt() {
      tilt = (tilt + 1) % 3;
      paint?.();
      ctx.updateScene();
    }
    function interact(control, value) {
      if (control === 'terrainOpen') { view = true; ctx.refresh(false); return true; }
      if (!active()) return false;
      if (control === 'terrainPoint') select(value[0] * last, value[1] * last);
      else if (control === 'terrainAnchor') changeAnchor((anchor + value - 1 + anchorCount) % anchorCount + 1);
      else if (control === 'terrainTilt') cycleTilt();
      else if (control === 'terrainExit') { view = false; ctx.refresh(false); }
      else return false;
      return true;
    }
    function toolbar(parent) {
      ctx.tabs(parent, [['programs',uiText('building.programs')],['terrain',uiText('building.terrainTitle')]],
        view ? 'terrain' : 'programs', id => { view = id === 'terrain'; ctx.refresh(false); });
      if (view) render(parent);
      return view;
    }
    function render(parent) {
      const table = source();
      const nav = el(parent, 'div', 'bu-relief-nav');
      const previous = button(nav, '‹', () => interact('terrainAnchor',-1));
      previous.id = 'terrainPrev';
      previous.setAttribute('aria-label', uiText('building.terrainPrev'));
      dropdown(nav, uiText('building.terrainAnchor'), 'terrainAnchor',
        gammas.slice(0, anchorCount).map((t,i) => [i+1, '#' + (i+1) + '   ·   t ≈ ' + t.toFixed(6)]),
        anchor, n => changeAnchor(Number(n)));
      const next = button(nav, '›', () => interact('terrainAnchor',1));
      next.id = 'terrainNext';
      next.setAttribute('aria-label', uiText('building.terrainNext'));
      const plate = el(parent, 'div', 'bu-relief-field');
      const map = el(plate, 'canvas', 'bu-plot is-probe');
      map.width = fieldWidth; map.height = fieldHeight;
      map.id = 'terrainField';
      map.tabIndex = 0;
      map.setAttribute('role', 'img');
      map.setAttribute('aria-describedby', 'terrainHelp');
      map.addEventListener('click', event => {
        const rect = map.getBoundingClientRect();
        const found = mapped((event.clientX - rect.left) / rect.width * fieldWidth, (event.clientY - rect.top) / rect.height * fieldHeight);
        if (found) select(...found);
      });
      map.addEventListener('keydown', event => {
        const step = event.shiftKey ? 8 : 1;
        if (event.key === 'ArrowUp') select(column, row + step);
        else if (event.key === 'ArrowDown') select(column, row - step);
        else if (event.key === 'ArrowLeft') select(column - step, row);
        else if (event.key === 'ArrowRight') select(column + step, row);
        else if (event.key === 'Home') select(center,center);
        else return;
        event.preventDefault(); event.stopPropagation();
      });
      const key = el(plate, 'div', 'bu-phase-key');
      el(key, 'span', '', 'arg ζ');
      const bar = el(key, 'div');
      bar.style.backgroundImage = 'linear-gradient(to right,' +
        Array.from({length:7},(_,i) => 'rgb(' + color(Math.PI * (i/3 - 1)).join(',') + ')').join(',') + ')';
      const pin = el(bar, 'i');
      const legend = el(bar, 'div');
      for (const angle of ['−π','−π/2','0','π/2','π']) el(legend, 'span', '', angle);
      const phase = el(key, 'b');
      const readout = el(plate, 'output', 'bu-relief-numbers');
      readout.id = 'terrainReading';
      const display = key => {
        const pair = el(readout, 'div');
        el(pair, 'span', '', key);
        return el(pair, 'b');
      };
      const re = display('Re ζ'), im = display('Im ζ'), abs = display('|ζ|');
      const ranges = [];
      const sliders = el(parent, 'div', 'bu-relief-probe');
      for (const [id,label] of [['column','σ'], ['row','t']]) {
        const item = el(sliders, 'label', 'bu-field bu-range');
        const line = el(item, 'span', 'bu-line');
        el(line, 'span', '', label);
        const readout = el(line, 'b');
        const input = el(item, 'input');
        input.type = 'range';
        input.min = 0; input.max = last;
        input.id = 'terrain-' + id;
        input.addEventListener('input', () => id === 'column' ? select(+input.value, row) : select(column, +input.value));
        ranges.push((p,i) => {
          const text = String(i === 0 ? p.sigma : p.t);
          readout.textContent = text;
          input.value = p[id]; input.setAttribute('aria-valuetext', text);
        });
      }
      const zooms = el(parent, 'div', 'bu-relief-zooms');
      for (const [name,text] of [['wide',uiText('building.terrainWide')],['near',uiText('building.terrainClose')],
        ['detail',uiText('building.terrainDetail')]]) {
        const b = button(zooms, text, () => changeWindow(name));
        b.id = 'terrain-' + name;
        b.setAttribute('aria-pressed', String(name === zoom));
      }
      const home = button(zooms, '⊙', () => select(center,center));
      home.id = 'terrainHome';
      home.title = uiText('building.terrainHome');
      home.setAttribute('aria-label', home.title);
      const tiltButton = button(zooms, '', cycleTilt);
      tiltButton.id = 'terrainTilt';
      const line = el(parent, 'p', 'bu-meta');
      line.id = 'terrainHelp';
      line.textContent = uiText('building.terrainHelp');
      const actions = el(parent, 'div', 'bu-actions');
      button(actions, uiText('building.terrainRun'), () => toPlan(measure()), 'bu-primary').id = 'terrainPlan';
      button(actions, uiText('building.draft'), () => ctx.openBrief(measure())).id = 'terrainAsk';
      button(actions, uiText('building.save'), () => ctx.save(measure())).id = 'terrainSave';
      const cut = el(parent, 'div', 'bu-card bu-relief-section');
      const heading = el(cut, 'div', 'bu-line');
      const label = el(heading, 'h3');
      const turn = button(heading, '', () => { alongT = !alongT; paint(); }, 'bu-subtle');
      turn.id = 'terrainSectionAxis';
      const graph = el(cut, 'canvas', 'bu-plot is-probe');
      graph.id = 'terrainSection';
      graph.width = 840; graph.height = 246;
      graph.setAttribute('role', 'img');
      graph.addEventListener('click', e => {
        const b = graph.getBoundingClientRect();
        const u = clamp(((e.clientX-b.left)/b.width * 840 - 24) * last / 792);
        if (alongT) select(column, u); else select(u, row);
      });
      const legendRow = el(cut, 'div', 'bu-section-key');
      for (const text of ['Re ζ','Im ζ','|ζ|']) el(legendRow,'span','',text);
      const endpoints = el(cut, 'p', 'bu-meta');
      const compare = el(cut, 'p', 'bu-meta');
      const links = el(cut, 'div', 'bu-actions');
      button(links, uiText('building.terrainLine'), () => select(center,row)).id = 'terrainLine';
      button(links, uiText('building.terrainMirror'), () => select(last-column,row)).id = 'terrainMirror';
      el(parent, 'p', 'bu-note', uiText('building.terrainBoundary'));
      const method = details(parent, uiText('building.terrainHow'), 'terrainHow');
      el(method, 'p', '', uiText('building.terrainSource',anchor));
      el(method, 'p', '', uiText('building.terrainResolution',table.ds,table.dt));
      el(method, 'p', '', uiText('building.terrainHeight',scale(table.peak)));
      el(method, 'p', '', uiText('building.terrainPhase'));
      el(method, 'p', 'bu-meta', uiText('building.terrainKeys'));
      const files = el(method, 'div', 'bu-actions');
      button(files, uiText('building.terrainCsv'), () => ctx.download(
        'zeta-' + anchor + '-' + zoom + '.csv', csv(table), 'text/csv;charset=utf-8')).id = 'terrainCsv';
      button(files, uiText('building.claimLab'), () => ctx.go({ target: 'claims', focus: { claim: 'claim:finite-not-proof' } })).id = 'terrainLimits';
      const plan = el(method, 'div', 'bu-actions');
      button(plan, uiText('building.terrainFixed'), () => ctx.go({ target: 'experiments',
        focus: { script: 'explore_critical_strip_map' } }), 'bu-subtle').id = 'terrainFixed';
      paint = () => {
        const p = point();
        paintField(map.getContext('2d'), map.width, map.height, table, p);
        map.setAttribute('aria-label', uiText('building.terrainReading', p.sigma, p.t, scale(p.abs)));
        re.textContent = scale(p.re);
        im.textContent = scale(p.im);
        abs.textContent = scale(p.abs);
        pin.hidden = p.phase == null;
        if (p.phase != null) pin.style.left = (p.phase / (2*Math.PI)+.5) * 100 + '%';
        phase.textContent = p.phase == null ? '—' : p.phase.toFixed(3);
        ranges.forEach((fn,i) => fn(p,i));
        tiltButton.textContent = uiText('building.terrainTilt', tilt + 1);
        label.textContent = alongT ? 'σ = ' + p.sigma : 't ≈ ' + p.t.toFixed(6);
        turn.textContent = alongT ? uiText('building.terrainCutT') : uiText('building.terrainCutSigma');
        const peak = paintSection(graph.getContext('2d'), table, p, alongT);
        const low = table.at(0,0), high = table.at(last,last);
        endpoints.textContent = uiText('building.terrainAxes', alongT ? 't' : 'σ',
          alongT ? low.t.toFixed(6) : low.sigma, alongT ? high.t.toFixed(6) : high.sigma, scale(peak,5));
        graph.setAttribute('aria-label', label.textContent + ' · ' + endpoints.textContent);
        compare.textContent = uiText('building.terrainAtLine', scale(table.at(center,row).abs, 9));
      };
      paint();
    }
    function illustrate(canvas, focus) {
      const { zoom = 'wide', anchor = 1, column = center, row = center } = focus;
      const data = grid(gammas,anchor,zoom,zeta);
      paintField(canvas.getContext('2d'), canvas.width, canvas.height, data, data.at(column,row));
    }
    return { active, locate, state, scene, toolbar, interact, measure, illustrate, close: () => { view = false; paint = null; } };
  }
  window.ClassroomTerrain = Object.freeze({ create, grid, csv, reading, brief, mapped, paintField, color });
})();
