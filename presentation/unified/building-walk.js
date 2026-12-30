/* A touch stick, lift landing and a live plan for free exploration.
 * The compass uses the existing camera and frame clock, including while
 * turning. There is no second 3D renderer or independent animation loop. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const $ = id => document.getElementById(id);
  const width = 170, height = 174, xPixel = x => x * 9 + 85, yPixel = z => z * 9 + 36;
  const stops = [[-3.94, 3.08], [0, 4.37], [3.94, 3.08], [4.306, 12.61]];
  function plan(host, floor, names, el, button, go) {
    const wrap = el(host, 'div', 'bu-walk-plan');
    const canvas = el(wrap, 'canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    canvas.setAttribute('aria-label', uiText('building.roamPlan'));
    const c = canvas.getContext('2d');
    c.scale(2, 2);
    c.strokeStyle = '#dfc794';
    c.fillStyle = '#96bcb912';
    const block = (x, z, w, d) => c.fillRect(xPixel(x - w / 2), yPixel(z - d / 2), w * 9, d * 9);
    block(0, 5.65, 16.6, 16.4);
    c.lineWidth = 1.3;
    c.strokeRect(11, 13, 148, 149);
    c.strokeStyle = '#ffde9244';
    c.lineWidth = .6;
    for (let i = -2; i <= 14; i += 2) {
      c.beginPath();
      c.moveTo(11, yPixel(i));
      c.lineTo(159, yPixel(i));
      c.moveTo(xPixel(i-6), 13);
      c.lineTo(xPixel(i-6), 162);
      c.stroke();
    }
    c.fillStyle = '#f1d293';
    for (const side of [-1,1]) {
      for (let i = 0; i < 5; ++i) block(side * 5.46, -2.208 + i * 4, .45, .45);
    }
    block(0, 13.87, 4.37, .65);
    c.strokeStyle = '#b09868';
    c.beginPath();
    c.arc(xPixel(0), yPixel(4.4), 19, 0, 2 * Math.PI);
    c.stroke();
    c.fillStyle = '#c9b080';
    if (floor < 4) {
      for (let i = 0; i < 14; ++i) block(6.82, .03 + i * .392, 1.74, .17);
    } else {
      for (const s of [-1,1]) {
        block(s * 7.59, 2.03, .7, 5.9);
        block(s * 3, -1.75, 3.9, .51);
      }
    }
    c.fillStyle = '#d8e8d7';
    c.font = 'bold 10px ui-sans-serif,sans-serif';
    c.textAlign = 'center';
    c.fillText('↑', xPixel(0), 10);
    for (const [i, [x, z]] of stops.entries()) {
      const [id, name] = names[i];
      const b = button(wrap, '0' + (i+1), () => go(id), 'bu-walk-stop');
      b.dataset.station = id;
      b.title = name;
      b.setAttribute('aria-label', name);
      b.style.left = (100 * xPixel(x) / width) + '%';
      b.style.top = (100 * yPixel(z) / height) + '%';
    }
    const pin = el(wrap, 'i', 'bu-walk-you');
    pin.id = 'buildingWalker';
    pin.title = uiText('building.roamHere');
    pin.setAttribute('aria-hidden', 'true');
    const hint = el(host, 'p', '', uiText('building.roamFlag', floor));
    hint.className = 'bu-walk-number';
    let previous = '';
    return (x,z,angle) => {
      const next = [Math.round(xPixel(x) * 10), Math.round(yPixel(z) * 10), Math.round(angle * 180 / Math.PI)].join('/');
      if (previous === next) return;
      previous = next;
      pin.style.left = 100 * xPixel(x) / width + '%';
      pin.style.top = 100 * yPixel(z) / height + '%';
      pin.style.transform = 'translate(-50%,-50%) rotate(' + angle + 'rad)';
    };
  }
  function create({ el, button, driver, level, go, available, sync }) {
    const upper = $('buildingUpper');
    const holder = el(upper, 'div', 'bu-roam');
    holder.hidden = true;
    holder.id = 'buildingRoam';
    const toggle = button(upper, '', switchMode, 'bu-floor bu-roam-toggle');
    toggle.id = 'buildingRoamToggle';
    toggle.hidden = true;
    toggle.setAttribute('aria-controls', holder.id);
    let active = false, pointer = null, stick, hint;
    const send = (...args) => driver()?.walkCommand?.(...args);
    function release() {
      pointer = null;
      if (stick) stick.style.transform = '';
      if (active) send('stick', 0, 0);
    }
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', release);
    function pad() {
      const area = el(holder, 'div', 'bu-walk-pad');
      area.id = 'walkPad';
      area.title = uiText('building.roamStick');
      area.setAttribute('aria-hidden', 'true');
      for (const glyph of ['↑', '→', '↓', '←']) el(area, 'span', '', glyph);
      stick = el(area, 'i');
      function steer(event) {
        if (pointer !== event.pointerId) return;
        const box = area.getBoundingClientRect(), radius = box.width * .316;
        const x = event.clientX - box.left - box.width / 2, y = event.clientY - box.top - box.height / 2;
        const r = Math.max(radius, Math.hypot(x, y));
        stick.style.transform = 'translate(' + (x/r*radius) + 'px, ' + (y/r*radius) + 'px)';
        send('stick', x/r, -y/r);
      }
      area.addEventListener('pointerdown', event => {
        if (pointer !== null || event.button !== 0) return;
        event.preventDefault();
        pointer = event.pointerId;
        area.setPointerCapture(pointer);
        steer(event);
      });
      area.addEventListener('pointermove', steer);
      for (const key of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        area.addEventListener(key, e => { if (e.pointerId === pointer) release(); });
      }
    }
    function setHint(place) {
      holder.dataset.place = place || '';
      hint.textContent = place === 'stairs' ? uiText('building.roamStairsHint') :
        place === 'lift' ? uiText('building.roamLiftHint') :
        place === 'empty' ? uiText('building.roamNoTarget') :
        matchMedia('(pointer: coarse)').matches ? uiText('building.roamTouch') : uiText('building.roamKeys');
    }
    function display() {
      release();
      holder.replaceChildren();
      const { floor, names } = level();
      const map = el(holder, 'div', 'bu-walk-chart');
      const draw = plan(map, floor, names, el, button, go);
      el(holder, 'div', 'bu-walk-reticle').setAttribute('aria-hidden', 'true');
      pad();
      const panel = el(holder, 'div', 'bu-walk-panel');
      button(holder, '× ' + uiText('building.roamExit'), switchMode, 'bu-walk-close').id = 'walk-exit';
      const bar = el(panel, 'div', 'bu-walk-controls');
      const action = (id, text) => {
        const control = button(bar, text, () => {
          release();
          const ok = send(id);
          setHint(id === 'inspect' && !ok ? 'empty' : id);
        }, 'bu-walk-key');
        control.id = 'walk-' + id;
      };
      action('home', uiText('building.roamHome'));
      action('lift', uiText('building.roamLift'));
      if (floor < 4) action('stairs', uiText('building.roamStair'));
      action('turn', uiText('building.roamTurn'));
      action('inspect', uiText('building.roamUse'));
      hint = el(panel, 'p', 'bu-walk-tip');
      hint.setAttribute('role', 'status');
      setHint();
      driver()?.setWalk?.(draw);
    }
    function render(parent) {
      toggle.hidden = !available();
      toggle.replaceChildren();
      const title = active ? uiText('building.roamExit') : uiText('building.roamTitle');
      toggle.setAttribute('aria-pressed', String(active));
      toggle.setAttribute('aria-label', title);
      toggle.title = title + ' (V)';
      el(toggle, 'b', 'bu-compass').setAttribute('aria-hidden', 'true');
      el(toggle, 'span', '', active ? uiText('building.roamExit') : uiText('building.roam'));
      if (toggle.parentNode !== parent) parent.append(toggle);
      if (active) display();
    }
    function stop() {
      if (!active) return false;
      release();
      driver()?.setWalk?.(null);
      active = false;
      upper.classList.remove('is-roaming');
      holder.hidden = true;
      holder.replaceChildren();
      return true;
    }
    function switchMode() {
      if (stop()) { go(level().floor); return true; }
      if (!available()) return false;
      active = true;
      holder.hidden = false;
      upper.classList.add('is-roaming');
      render(toggle.parentNode);
      sync();
      return true;
    }
    return { render, release, stop, switchMode, get active() { return active; } };
  }
  window.ClassroomWalk = Object.freeze({ create });
})();
