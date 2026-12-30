/* A location card is a snapshot of public controls only. The editable
 * research brief and local watchlist deliberately have no URL serializer. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const { paramsFor } = window.ClassroomLocation;
  function create({ el, button, spot, label, bridgeConnected, idle, viewer, pinControl, compose }) {
    const card = document.getElementById('buildingLocation');
    const trigger = document.getElementById('buildingPin');
    const close = () => {
      if (!card.open) return false;
      card.close();
      idle(false);
      return true;
    };
    card.addEventListener('cancel', event => { event.preventDefault(); close(); });
    card.addEventListener('click', event => {
      const r = card.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close();
    });
    card.addEventListener('keydown', event => {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); close(); }
    });
    function draw() {
      const current = spot();
      if (!current) return false;
      card.replaceChildren();
      const head = el(card, 'div', 'bu-line bu-between');
      const title = el(head, 'div');
      el(title, 'small', 'bu-label', uiText('building.studyPosition'));
      el(title, 'h2', '', current.floor + 'F · ' + label(current.station));
      const exit = button(head, '×', close, 'bu-round');
      exit.setAttribute('aria-label', uiText('building.studySpotClose'));
      exit.id = 'buildingLocationClose';
      el(card, 'p', 'bu-lead', uiText('building.studySpotLead'));
      const saved = el(card, 'p', 'bu-meta');
      saved.id = 'buildingSpotStatus';
      saved.setAttribute('role', 'status');
      const tools = el(card, 'div', 'bu-line');
      pinControl(tools, current, saved);
      const addStop = button(tools, uiText('building.itineraryAddHere'), () => compose({ spot: current }), 'bu-btn');
      addStop.id = 'buildingAddStop';
      addStop.setAttribute('aria-haspopup','dialog');
      const clean = paramsFor(current, window.ClassroomI18n.locale);
      const suffix = '?' + clean.toString();
      const file = location.protocol === 'file:';
      const link = file ? suffix : (location.origin + location.pathname + suffix);
      const parts = ['node', 'scripts/classroom-cli.mjs', 'building', current.target];
      for (const [key, value] of Object.entries(current.focus)) parts.push('--' + key, value);
      if (bridgeConnected() && viewer()) parts.push('--viewer', viewer());
      if (bridgeConnected()) parts.push('--bridge-url', location.origin);
      function add(value, title, help, caption, id) {
        const section = el(card, 'section');
        const row = el(section, 'div', 'bu-line bu-between');
        const label = el(row, 'label', 'bu-label', title);
        const text = el(section, 'textarea');
        text.readOnly = true;
        text.rows = value.length > 120 ? 4 : 3;
        text.id = 'buildingSpot' + id;
        label.htmlFor = text.id;
        text.spellcheck = false;
        text.value = value;
        text.addEventListener('focus', () => text.select());
        el(section, 'p', 'bu-meta', help);
        button(row, caption, async () => {
          const ok = await window.ClassroomAgentGuide.writeClipboard(value, card);
          if (!card.open || !text.isConnected) return;
          if (!ok) { text.focus(); text.select(); }
          saved.textContent = ok ? uiText('building.studySpotReady') : uiText('building.manual');
        }, 'bu-btn').id = 'buildingCopy' + id;
      }
      add(link, uiText('building.studySpotForm'), file ? uiText('building.studySpotFile') : uiText('building.studySpotDevice'),
        file ? uiText('building.studySpotSuffix') : uiText('building.studySpotCopy'), 'Link');
      add(parts.join(' '), uiText('building.studySpotCommand'), viewer() ? uiText('building.linkSpot') : uiText('building.studySpotCli'), uiText('building.studySpotAgent'), 'Command');
      el(card, 'p', 'bu-note', uiText('building.studySpotScope'));
      return true;
    }
    trigger.addEventListener('click', () => {
      if (card.open || !draw()) return;
      card.showModal();
      card.scrollTop = 0;
      idle(true);
    });
    function refresh() {
      trigger.title = uiText('building.studyPosition');
      if (card.open) { draw(); document.getElementById('buildingLocationClose')?.focus({ preventScroll: true }); }
    }
    refresh();
    return { close, refresh };
  }
  window.ClassroomPin = Object.freeze({ create });
})();
