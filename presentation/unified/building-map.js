/* Illustrated directory. The same accessible controls serve a visitor who
 * opens the model on the teacher's desk and a device without a 3D context. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const W = 404, H = 554;
  const rowY = n => 427 - (n - 1) * 86;
  function drawElevation(canvas, current, selected = current) {
    const c = canvas.getContext('2d');
    const tau = Math.PI * 2, gold = '#f0c885', bone = '#f4e1b8', ink = '#0c2928', brass = '#bd8244';
    const scale = 2;
    canvas.width = W * scale;
    canvas.height = H * scale;
    c.scale(scale, scale);
    const paint = (color, color2, x, y, x2, y2) => {
      const g = c.createLinearGradient(x, y, x2, y2);
      g.addColorStop(0, color);
      g.addColorStop(1, color2);
      return g;
    };
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color;
      c.fillRect(x, y, w, h);
    };
    const line = (x, y, u, v, color = gold, width = 1) => {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(u, v);
      c.stroke();
    };
    const dot = (x, y, r, color) => {
      c.fillStyle = color;
      c.beginPath();
      c.arc(x, y, r, 0, tau);
      c.fill();
    };
    function star(x, y, r) {
      line(x - r, y, x + r, y, '#f3d59d99', .73);
      line(x, y - r * 1.4, x, y + r * 1.4, '#f3d59d99', .73);
      dot(x, y, r / 3, bone);
    }
    const arc = (x, y, rx, ry, color, width = 1, fill = '') => {
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, Math.PI, tau);
      if (fill) { c.fillStyle = fill; c.fill(); }
      c.strokeStyle = color;
      c.lineWidth = width;
      c.stroke();
    };
    const sky = paint('#09212a', '#32706a', 0, 0, 0, H);
    rect(0, 0, W, H, sky);
    const mid = W / 2;
    for (let x = mid % 22; x < W; x += 22) line(x, 0, x, H, '#cee5c00e');
    for (let y = 0; y < H; y += 22) line(0, y, W, y, '#cee5c00e');
    for (let i = 1; i <= 73; i++) {
      const x = (i * 67.87) % W, y = (i ** 2 * 5.78) % H;
      if (i % 9 === 0) star(x, y, 3.8);
      else dot(x, y, i % 4 * .33 + .17, '#ffdda6ad');
    }
    // An engraved astrolabe sits behind the copper crown.
    const glow = c.createRadialGradient(mid, 57, 1, mid, 57, 144);
    glow.addColorStop(0, '#f9d99573');
    glow.addColorStop(1, '#65b89d00');
    rect(0, 0, W, 224, glow);
    for (const r of [119, 126, 138]) arc(mid, 159, r, r, '#ecc38158', .7);
    for (let i = 0; i < 85; i++) {
      const a = Math.PI * i / 84;
      const x = Math.cos(a), y = -Math.sin(a), r = i % 7 === 0 ? 139 : 132;
      line(mid + x * 126, 159 + y * 126, mid + x * r, 159 + y * r, '#ecc78176', i % 7 === 0 ? 1.4 : .6);
    }
    const stone = paint('#a06639', '#fff0c6', mid - 144, 0, mid + 104, 0);
    rect(59, 147, 286, 356, stone);
    const copper = paint('#194442', '#31a396', mid-65, 100, mid+35, 110);
    arc(mid, 137, 79, 76, gold, 2, copper);
    for (const r of [16, 45, 68]) arc(mid, 137, r, 76, '#e7c47fcd', 1.35);
    line(mid, 38, mid, 66, gold, 1.9);
    star(mid, 43, 9);
    dot(mid, 59, 6, brass);
    dot(mid, 58, 4, bone);
    rect(118, 128, 168, 18, ink);
    for (let x = 124; x < 282; x += 13) rect(x, 129, 5, 14, gold);
    rect(113, 127, 178, 4, bone);
    for (const x of [72, 332]) {
      rect(x - 9, 122, 18, 28, brass);
      rect(x - 6, 122, 12, 28, bone);
      arc(x, 122, 10, 15, gold, 1.6, copper);
      line(x, 99, x, 122, gold, 1.3);
      dot(x, 101, 2.3, bone);
    }
    for (let n = 1; n <= 4; n++) {
      const top = rowY(n), active = n === selected;
      const bg = paint(active ? '#14645c' : '#1d4240', active ? '#42a38b' : '#326661', 0, top, 0, top + 86);
      rect(63, top, 278, 75, active ? bone : '#cbac77');
      for (let col = 0; col < 5; col++) {
        const x = mid + 54 * (col - 2), y = top + 31;
        const lit = active || ((col + n) % 3 === 0);
        arc(x, y, 20, 20, brass, 2, bg);
        rect(x - 20, y, 40, 39, bg);
        if (lit) rect(x - 17, y + 3, 34, 34, paint('#eab269', '#ffedb4', x, y, x, y + 34));
        for (const dx of n === 3 ? [-10, 0, 10] : [0]) line(x + dx, y + (dx ? 0 : -20), x + dx, y + 39, ink, 1.5);
        line(x - 20, y, x + 20, y, ink, 2);
        line(x - 20, y + 17, x + 20, y + 17, ink, 1.1);
        if (col < 4) {
          rect(x + 23, y, 6, 40, '#e9cd98');
          rect(x + 29, y, 2, 40, '#9a7043');
          rect(x + 21, y - 4, 11, 6, bone);
        }
      }
      for (const side of [-1, 1]) {
        rect(mid + side * 142 - 6, top, 12, 77, brass);
        rect(mid + side * 142 - 4, top, 6, 77, bone);
      }
      if (n === 2) {
        for (let x = 112; x < 296; x += 8) rect(x, top + 57, 2, 14, '#13504d');
        rect(108, top + 55, 188, 3, '#976332');
        rect(106, top + 70, 192, 3, ink);
      }
      rect(49, top - 12, 306, 10, ink);
      rect(46, top - 9, 312, 6, stone);
      rect(44, top - 14, 316, 3, gold);
      dot(mid, top + 36, 23, ink);
      dot(mid, top + 36, 21.5, gold);
      dot(mid, top + 36, 20, active ? '#8e431f' : ink);
      c.font = 'bold 18px Georgia,serif';
      c.textAlign = 'center';
      c.fillStyle = bone;
      c.fillText(['', 'I', 'II', 'III', 'IV'][n], mid, top + 42);
      if (active) {
        for (const side of [1,-1]) {
          const x = mid + side * 174;
          star(x, top + 36, 7);
          line(x + side * 10, top + 36, x + side * 28, top + 36, gold, 1.35);
        }
      }
      if (n === current) dot(43, top + 36, 3, '#fff4ca');
    }
    for (let i = 0; i < 4; ++i) {
      const a = 49 - i * 9;
      rect(a, 501 + i * 7, W - 2 * a, 7, ink);
      rect(a, 501 + i * 7, W - 2 * a, 3, stone);
    }
    line(0, 529, W, 529, '#ead4a766');
    line(37, 535, W - 37, 535, '#ead4a744');
    // Fade the engraving seamlessly into its surrounding book cloth.
    rect(0, 0, W, 25, paint('#09212a', '#09212a00', 0, 0, 0, 25));
    rect(0, 535, W, 19, paint('#32706a00', '#32706a', 0, 535, 0, H));
  }


  function render(root, { el, button, floor, floors, labels, routes, suggestions, openReplies, visit, close, connected, flat, openDesk, openBulletin }) {
    const onRoutes = root.querySelector('.bu-route-menu:not([hidden])') != null;
    root.replaceChildren();
    const wrap = el(root, 'div', 'bu-directory');
    const left = el(wrap, 'div', 'bu-elevation');
    const model = el(left, 'div', 'bu-elevation-view');
    const art = el(model, 'canvas');
    art.setAttribute('aria-hidden', 'true');
    drawElevation(art, floor);
    let selected = floor;
    function highlight(n) {
      if (selected === n) return;
      selected = n;
      drawElevation(art, floor, n);
      for (const row of wrap.querySelectorAll('.bu-map-floor')) row.classList.toggle('is-lit', Number(row.dataset.floor) === n);
    }
    for (const n of [4, 3, 2, 1]) {
      const hit = button(model, '', () => visit(n), 'bu-map-hit');
      hit.style.top = 100 * (rowY(n) - (n === 4 ? 111 : 12)) / H + '%';
      hit.style.height = 100 * (n === 4 ? 185 : 86) / H + '%';
      hit.title = window.ResearchBuilding.floorLabel(n);
      // The named list on the right exposes the same actions to AT.
      hit.tabIndex = -1;
      hit.setAttribute('aria-hidden', 'true');
      hit.addEventListener('pointerenter', () => highlight(n));
    }
    const right = el(wrap, 'div', 'bu-map-list');
    const head = el(right, 'div', 'bu-line');
    const heading = el(head, 'div');
    el(heading, 'small', '', flat ? uiText('building.flat') : uiText('building.youAreHere', window.ResearchBuilding.floorLabel(floor)));
    const title = el(heading, 'h2', '', uiText('building.directory'));
    const switcher = button(head, '', () => toggle(routesPane.hidden), 'bu-map-switch');
    switcher.id = root.id + 'Routes';
    if (close) {
      const exit = button(head, '×', close, 'bu-round');
      exit.setAttribute('aria-label', uiText('building.mapClose'));
      exit.id = 'buildingMapClose';
      exit.autofocus = true;
    }
    suggestions.render(el(right, 'section', 'bu-suggestions'));
    const descriptions = [uiText('building.routeHome'), uiText('building.routeLive'), uiText('building.routeStudy'), uiText('building.routeTeam')];
    for (const n of [4, 3, 2, 1]) {
      const section = el(right, 'section', 'bu-map-floor');
      section.dataset.floor = n;
      section.classList.toggle('is-lit', n === floor);
      section.addEventListener('pointerenter', () => highlight(n));
      section.addEventListener('focusin', () => highlight(n));
      const heading = button(section, null, () => visit(n), 'bu-map-name');
      el(heading, 'b', '', n + 'F');
      el(heading, 'span', '', floors[n - 1].title());
      el(heading, 'i', '', '↗').setAttribute('aria-hidden', 'true');
      if (n === floor) heading.setAttribute('aria-current', 'location');
      el(section, 'p', '', descriptions[n - 1]);
      const stops = el(section, 'div', 'bu-map-tools');
      if (n > 1) {
        if (floors[n - 1].stops.length === 4) stops.classList.add('is-four');
        for (const id of floors[n - 1].stops) button(stops, labels[id](), () => visit(id)).dataset.stop = id;
      } else {
        stops.classList.add('is-four');
        const news = button(stops, uiText('building.bulletin'), openBulletin, 'bu-btn bu-news-open');
        news.id = root.id + 'Bulletin';
        news.setAttribute('aria-haspopup','dialog');
        news.setAttribute('aria-controls','buildingBulletin');
        for (const [id, title] of [['home', uiText('building.tablet')], ['shelf', uiText('building.shelf')], ['feed', uiText('building.replies')]]) {
          button(stops, title, () => openDesk(id)).dataset.stop = id;
        }
      }
    }
    const routesPane = routes.menu(right, highlight);
    function toggle(show) {
      for (const row of right.querySelectorAll('.bu-map-floor')) row.hidden = show;
      title.textContent = show ? uiText('building.routes') : uiText('building.directory');
      switcher.replaceChildren();
      el(switcher, 'i', '', show ? '←' : '✧').setAttribute('aria-hidden', 'true');
      el(switcher, 'span', '', show ? uiText('building.routeReturn') : uiText('building.routeBrowse'));
      switcher.classList.toggle('is-running', routes.running() && !show);
      switcher.setAttribute('aria-expanded', String(show));
      routesPane.hidden = !show;
      highlight(floor);
      root.scrollTop = 0;
    }
    toggle(onRoutes);
    const legend = el(right, 'div', 'bu-map-legend');
    const badge = button(legend, connected ? uiText('building.mapLocal') : uiText('building.mapSolo'),
      () => visit({ target: 'brief', focus: { view: 'connect' } }), connected ? 'is-ready' : '');
    badge.id = 'buildingMapConnect';
    badge.setAttribute('aria-label', badge.textContent + ' · ' + uiText('building.mapLink'));
    button(legend, '', openReplies, 'bu-btn').dataset.mail = 'true';
    badge.title = [connected ? uiText('building.mapLocalHint') : uiText('building.mapSoloHint'), uiText('building.mapLink')].join(' · ');
    el(legend, 'span', '', flat ? uiText('building.flatHint') : uiText('building.mapKeys'));
    wrap.addEventListener('pointerleave', () => highlight(floor));
  }
  window.ClassroomMap = Object.freeze({ render });
})();
