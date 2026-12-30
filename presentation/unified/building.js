/* One address per floor and per instrument. Only the location goes in the URL.
 * The user's selections and drafts stay in the open workspace across trips. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const { stations, fromSearch: readLocation, parse, current } = window.ClassroomLocation;
  const trails = window.ClassroomTrails;
  function fromSearch(params) {
    const trail = trails.fromSearch(params, window.ClassroomRoutes.catalog());
    if (!trail) return readLocation(params);
    if (!params.has('floor') && !params.has('station')) return trail;
    // A full address may contain a sample adjusted after entering the
    // lesson. Restore it only for the station named by that step.
    const spot = route(readLocation(params));
    if (spot?.station !== trail.target) return readLocation(params);
    return { target: spot.station, focus: Object.keys(spot.focus).length ? spot.focus : trail.focus, trail: trail.trail };
  }
  const floors = [
    { title: () => uiText('building.classroom'), stops: stations[0] },
    { title: () => uiText('building.observatory'), hint: () => uiText('building.observatoryHint'), stops: stations[1] },
    { title: () => uiText('building.laboratory'), hint: () => uiText('building.laboratoryHint'), stops: stations[2] },
    { title: () => uiText('building.seminar'), hint: () => uiText('building.seminarHint'), stops: stations[3] }
  ];
  const shortTitles = [() => uiText('building.shortRoom'), () => uiText('building.shortWatch'),
    () => uiText('building.shortLab'), () => uiText('building.shortSeminar')];
  const labels = {
    watch: () => uiText('building.watch'), radar: () => uiText('building.radar'), inbox: () => uiText('building.inbox'),
    history: () => uiText('building.history'),
    waves: () => uiText('building.waves'), zeros: () => uiText('building.zeros'), experiments: () => uiText('building.experiments'),
    replicate: () => uiText('building.replicate'),
    compare: () => uiText('building.compare'), brief: () => uiText('building.brief'), journal: () => uiText('building.journal'),
    library: () => uiText('building.library')
  };
  function route(target) {
    return target && typeof target === 'object' ? parse(target.target, target.focus) : parse(target);
  }
  const $ = id => document.getElementById(id);
  function el(parent, tag, cls = '', text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    parent.append(node);
    return node;
  }
  function button(parent, label, onClick, cls = 'bu-btn') {
    const node = el(parent, 'button', cls, label);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  }
  // No imported content is interpreted as markup. Raw URLs in reports stay
  // plain text until they have been parsed as explicit HTTP(S) references.
  function external(parent, raw, label = uiText('building.original')) {
    let url;
    try { url = new URL(raw); } catch { return null; }
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    const a = el(parent, 'a', 'bu-link', label);
    a.href = url.href;
    a.title = url.href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  function dropdown(parent, label, id, options, value, onChange) {
    const row = el(parent, 'label', 'bu-field');
    el(row, 'span', '', label);
    const select = el(row, 'select');
    select.id = id;
    for (const [key, title] of options) el(select, 'option', '', title).value = key;
    select.value = value;
    select.addEventListener('change', () => onChange(select.value));
    return select;
  }
  function tabs(parent, options, active, change) {
    const nav = el(parent, 'div', 'bu-tabs');
    for (const [id, label] of options) {
      const tab = button(nav, label, () => { if (id !== active) change(id); }, 'bu-tab');
      tab.id = 'buildingTab-' + id;
      tab.setAttribute('aria-pressed', String(id === active));
    }
    return nav;
  }
  function field(parent, id, title, value, max, onChange, rows = 0) {
    const label = el(parent, 'label', 'bu-field');
    el(label, 'span', '', title);
    const input = el(label, rows ? 'textarea' : 'input');
    input.id = id;
    if (rows) input.rows = rows;
    input.maxLength = max;
    input.value = value;
    input.addEventListener('input', () => onChange(input.value));
    return input;
  }
  function details(parent, title, id) {
    const box = el(parent, 'details');
    if (id) box.id = id;
    el(box, 'summary', '', title);
    return box;
  }
  function date(iso) {
    const value = new Date(iso);
    if (!iso || !Number.isFinite(+value)) return '—';
    if (/^\d{4}-\d\d-\d\d$/.test(iso)) return iso;
    return value.toLocaleString(window.ClassroomI18n.locale, { dateStyle: 'medium', timeStyle: 'short' });
  }
  function stats(parent, entries) {
    const dl = el(parent, 'dl', 'bu-stats');
    for (const [label, value] of entries) {
      const pair = el(dl, 'div');
      el(pair, 'dt', '', label);
      el(pair, 'dd', '', value);
    }
    return dl;
  }
  function create(host) {
    const root = $('building'), enter = $('buildingEnter'), upper = $('buildingUpper');
    const nav = $('buildingNav'), stops = $('buildingStops'), desk = $('buildingDesk');
    const body = $('buildingContent'), notice = $('buildingNotice');
    const map = $('buildingMap'), flatMap = $('buildingFlat');
    const guideTray = $('buildingGuide'), tutor = $('buildingTutor'), writeTip = $('buildingUseTip');
    const arrivals = new Set();
    let tutorEnabled = false, mailOrigin;
    const mail = document.createElement('button');
    mail.id = 'buildingMail';
    mail.className = 'bu-mail';
    mail.type = 'button';
    mail.hidden = true;
    el(mail, 'i').setAttribute('aria-hidden', 'true');
    const count = el(mail, 'b');
    mail.addEventListener('click', openReplies);
    function mailStatus() {
      mail.hidden = arrivals.size === 0;
      mail.title = uiText('building.mailNew', arrivals.size);
      mail.setAttribute('aria-label', mail.title);
      count.textContent = String(arrivals.size);
      for (const btn of root.querySelectorAll('[data-mail]')) {
        btn.hidden = !arrivals.size;
        btn.textContent = uiText('building.mailBadge', arrivals.size);
      }
    }
    function acknowledge(cards) {
      for (const item of cards) arrivals.delete(item.id);
      mailStatus();
    }
    function openReplies() {
      const back = station || floor;
      if (station !== 'journal') mailOrigin = {
        back, top: body.scrollTop, details: [...body.querySelectorAll('details[id][open]')].map(el => el.id)
      };
      init();
      workspace[4].showReplies(true);
      go('journal');
    }
    function returnToDesk(parent) {
      if (!mailOrigin) return;
      const { back, top, details } = mailOrigin;
      const name = typeof back === 'number' ? floorLabel(back) : labels[back]();
      button(parent, '← ' + uiText('building.mailFrom', name), () => {
        if (!go(back)) return;
        for (const id of details) if (body.contains($(id))) $(id).open = true;
        body.scrollTop = top;
      }, 'bu-subtle').id = 'mailReturn';
    }
    let floor = 1, station = null, noticeTimer, workspace, flat = false, boardOrigin = null;
    const walk = window.ClassroomWalk.create({
      el, button, driver: host.driver, go,
      level: () => ({ floor, names: floors[floor - 1].stops.map(id => [id, labels[id]()]) }),
      available: () => !station && !flat && floor > 1 && !root.hidden,
      sync() { placeGuide(); host.syncGuide(); host.changed(); }
    });
    const inspect = window.ClassroomInspect.create({
      el, button, host, info: sceneData, travel: id => go(id, { inspectNext: true, focus: false }), leave: () => go(floor),
      changed() {
        placeGuide();
        host.syncGuide();
        host.driver()?.visitBuilding?.(sceneData(), true);
        host.changed();
      }
    });
    const bulletin = window.ClassroomBulletin.create({
      el, button, date, host, post, label: id => labels[id](),
      compose, travel: mapVisit, directory: showMap, idle: value => host.driver()?.setBackgroundIdle?.(value),
      replies: openReplies,
      folder: {
        list: () => workspace[4].projects.list(), error: () => workspace[4].projects.error(),
        open(id) { workspace[4].projects.open(id); go('journal'); },
        notes() { workspace[4].projects.notes(); go('journal'); }
      },
      shared() { workspace[4].locate('brief', { view: 'shared' }); go('brief'); },
      desk: (id, data) => workspace[2].localHistory(id, data),
      digest: (issue, data) => workspace[2].localEdition(issue, data),
      draft(entry) { workspace[4].draft(entry); go('brief'); }
    });
    const locationCard = window.ClassroomPin.create({
      compose, pinControl: bulletin.pinControl,
      el, button, spot: () => station && current(station, workspace[floor].state(station)),
      label: id => labels[id](), bridgeConnected: host.bridgeConnected, viewer: host.viewer,
      idle: value => host.driver()?.setBackgroundIdle?.(value)
    });
    const projection = window.ClassroomProjection.create({
      el, button, external, field,
      openBrief: data => { workspace[4].draft(data); go('brief'); },
      illustrate: (canvas, spot) => workspace[3].illustrate(canvas, spot),
      download: (...args) => host.context().download(...args),
      idle: value => host.driver()?.setBackgroundIdle?.(value)
    });
    const routes = window.ClassroomRoutes.create({
      el, button, compose, copy, claims: host.archives.claims, label: id => labels[id](), go, save, notify, boardCards: host.boardCards, changed: updateScene,
      draft(note, request) {
        const text = window.ClassroomBrief.taskText(note, request);
        workspace[4].draft({ type: 'brief', title: note.title, data: { text } });
        go('brief');
      }
    });
    const suggestions = window.ClassroomSuggestions.create({
      host, root, el, button, label: id => labels[id](), date,
      changed() { if (floor === 4) host.driver()?.updateBuilding?.(sceneData()); },
      save(entry) { save(entry); updateScene(); },
      follow: routes.openDraft
    });
    const lightTable = window.ClassroomLightTable.create({
      host, el, button, post, idle: value => host.driver()?.setBackgroundIdle?.(value),
      save(entry) { save(entry); updateScene(); },
      draft(entry) { workspace[4].draft(entry); go('brief'); }
    });
    const itinerary = window.ClassroomItinerary.create({
      host, el, button, field, dropdown, label: id => labels[id](), pins: bulletin.pins,
      idle: value => host.driver()?.setBackgroundIdle?.(value),
      travel: routes.openDraft, draft(entry) { workspace[4].draft(entry); go('brief'); },
      save(entry) { save(entry); updateScene(); },
      download: (...args) => host.context().download(...args)
    });
    function compose(options) {
      hideMap();
      locationCard.close();
      bulletin.close();
      walk.release();
      init();
      itinerary.open(options);
    }
    function placeGuide() {
      if (station && guideTray.parentNode !== desk) desk.insertBefore(guideTray, body);
      if (!station && guideTray.parentNode !== upper) upper.append(guideTray);
      guideTray.hidden = inspect.active() || walk.active || (!!station && !tutorEnabled);
      tutor.setAttribute('aria-expanded', String(tutorEnabled));
      tutor.title = uiText('building.tutorToggle');
      writeTip.hidden = !station;
    }
    tutor.addEventListener('click', () => {
      routes.collapse();
      tutorEnabled = !tutorEnabled;
      placeGuide();
      host.syncGuide();
    });
    writeTip.addEventListener('click', () => {
      const question = host.question();
      if (!question || !station) return;
      const material = workspace[floor].tipMaterial?.(station);
      const text = material ? window.ClassroomBrief.taskText(material, question) : question;
      tutorEnabled = false;
      const title = uiText('building.tutorTitle', labels[station]());
      workspace[4].draft({ type: 'brief', title, data: { text } });
      go('brief');
      $('taskText')?.focus();
      $('taskText')?.setSelectionRange(0, 0);
    });
    // Dismissing this footer can resize the scroller. Wait until the
    // browser has dispatched the click so a bottom-row button cannot
    // jump out from under the finger between pointerdown and pointerup.
    for (const name of ['click', 'keydown']) root.addEventListener(name, () => {
      if (!notice.hidden) notify('');
    }, { capture: true });
    function hideMap() {
      if (!map.open) return false;
      map.close();
      host.driver()?.setBackgroundIdle?.(false);
      host.changed();
      return true;
    }
    function mapVisit(n) {
      hideMap();
      if (flat && n === 1) return host.openDesk('home');
      if (flat && typeof n === 'number') return go(floors[n - 1].stops[0]);
      return go(n);
    }
    function renderMap(target) {
      window.ClassroomMap.render(target, {
        openBulletin, el, button, floor, floors, labels, routes, suggestions, openReplies, visit: mapVisit, close: target === map ? hideMap : null,
        connected: host.bridgeConnected(), flat, openDesk: id => {
          hideMap();
          host.openDesk(id);
        }
      });
      mailStatus();
    }
    function openBulletin() {
      hideMap();
      walk.release();
      init();
      return bulletin.open();
    }
    function showMap() {
      if (!host.inRoom()) return false;
      lightTable.close();
      itinerary.close();
      bulletin.close();
      if (flat) return go(floor);
      projection.close();
      if (map.open) return true;
      walk.release();
      renderMap(map);
      map.showModal();
      host.driver()?.setBackgroundIdle?.(true);
      host.changed();
      return true;
    }
    map.addEventListener('cancel', event => { event.preventDefault(); hideMap(); });
    map.addEventListener('click', event => {
      if (event.target !== map) return;
      const r = map.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) hideMap();
    });
    map.addEventListener('keydown', event => {
      if (/^[1-4]$/.test(event.key) && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        mapVisit(Number(event.key));
      } else if (event.key === 'Escape' || event.key.toLowerCase() === 'm') {
        event.preventDefault();
        hideMap();
      }
      event.stopPropagation();
    });
    function notify(message) {
      clearTimeout(noticeTimer);
      notice.hidden = !message;
      notice.textContent = message || '';
      if (message) noticeTimer = setTimeout(function dismiss() {
        if (desk.matches(':active')) noticeTimer = setTimeout(dismiss, 160);
        else notice.hidden = true;
      }, Math.min(8000, 2900 + message.length * 33));
    }
    function sceneData() {
      const info = floors[floor - 1];
      return {
        floor, station, inspecting: inspect.active(), title: info.title(), label: id => labels[id]?.() || '',
        stops: info.stops, asOf: host.archives.snapshot.asOf, up: uiText('building.up'),
        connected: host.bridgeConnected(), arrivals: arrivals.size, suggestions: suggestions.count(), ...workspace?.[floor]?.scene?.()
      };
    }
    function updateScene() {
      if (floor > 1) {
        const data = sceneData();
        inspect.sync(data);
        host.driver()?.updateBuilding?.(data);
        if (!guideTray.hidden) host.refreshGuide();
        if (station) host.updateStudyAddress();
      }
      host.changed();
    }
    async function copy(value, success = uiText('building.copied')) {
      const panel = station;
      const ok = await window.ClassroomAgentGuide.writeClipboard(value, body);
      if (station !== panel) return ok;
      notify(ok ? success : uiText('building.manual'));
      if (!ok) {
        routes.collapse();
        $('buildingCopy')?.remove();
        const manual = el(body, 'textarea', 'bu-copy');
        manual.id = 'buildingCopy';
        manual.readOnly = true;
        manual.setAttribute('aria-label', uiText('building.manual'));
        manual.value = value;
        manual.focus();
        manual.select();
        manual.scrollIntoView({ block: 'center' });
      }
      return ok;
    }
    async function post(endpoint, payload, timeout = 12000) {
      const echo = endpoint === 'command' && payload.action === 'signal' && payload.viewer === host.viewer();
      if (!host.bridgeConnected() || (!echo && !['tasks', 'verify', 'frontier', 'board'].includes(endpoint))) throw new Error('offline');
      const cancel = new AbortController();
      const timer = setTimeout(() => cancel.abort(), timeout);
      try {
        const response = await fetch('/api/classroom/' + endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept-Language': window.ClassroomI18n.locale },
          body: JSON.stringify(payload), cache: 'no-store', mode: 'same-origin', signal: cancel.signal
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'bridge-error');
        return result;
      } finally { clearTimeout(timer); }
    }
    function save(entry) {
      const result = host.dossier.add(entry);
      notify(host.dossier.isPersistent() ? uiText('building.saved') : uiText('building.session'));
      return result;
    }
    function openVolume(id, options) {
      const origin = station, top = body.scrollTop, trigger = document.activeElement?.id;
      const expanded = [...body.querySelectorAll('details[open][id]')].map(item => item.id);
      return host.openBook(id, options, {
        label: () => uiText('building.bookReturn', labels[origin]()),
        bookmark: state => workspace[4].bookmark(state),
        restore() {
          if (!go(origin, { record: false, instant: true })) return;
          for (const id of expanded) if (body.contains($(id))) $(id).open = true;
          body.scrollTop = top;
          if (trigger && body.contains($(trigger))) $(trigger).focus({ preventScroll: true });
        }
      });
    }
    function init() {
      if (workspace) return;
      const context = {
        ...host, el, button, external, dropdown, stats, notify, save, copy, go, post, tabs, field, details, date, routes, compose,
        acknowledge, returnToDesk, lightTable, project: projection.start,
        stageSources: ids => workspace[2].stageSources(ids),
        localHistory: id => workspace[2].localHistory(id),
        examples: () => [workspace[3].tipMaterial('waves'), workspace[3].tipMaterial('zeros'), workspace[4].tipMaterial('compare')],
        download: (...args) => host.context().download(...args),
        refresh: (preserve = true) => render(preserve), updateScene,
        isOpen: id => station === id, onFloor: n => floor === n,
        openBook: openVolume,
        openReading: entry => { workspace[4].loadReading(entry); go('library'); },
        openAudit: id => { workspace[3].selectRun(id); go('replicate'); },
        showReplies: () => { workspace[4].showReplies(); go('journal'); },
        openBrief: data => { workspace[4].draft(data); go('brief'); },
        openComparison: (id, other) => { workspace[4].compare(id, other); go('compare'); }
      };
      workspace = {
        2: window.ClassroomFrontier.create(context),
        3: window.ClassroomLaboratory.create(context),
        4: window.ClassroomSeminar.create(context)
      };
    }
    function render(preserve = false) {
      if (floor === 1) return;
      const info = floors[floor - 1], previousTop = body.scrollTop;
      const active = document.activeElement;
      const focusId = active && root.contains(active) ? active.id : '';
      const start = active?.selectionStart, end = active?.selectionEnd;
      const openDetails = preserve ? [...body.querySelectorAll('details[open][id]')].map(item => item.id) : [];
      const frag = document.createDocumentFragment();
      for (const [i, f] of floors.entries()) {
        const link = button(frag, null, () => go(i + 1), 'bu-floor');
        link.id = 'buildingFloor' + (i + 1);
        if (floor === i + 1) link.setAttribute('aria-current', 'location');
        link.title = floor === i + 1 ? uiText('building.home') : uiText('building.visit', f.title());
        el(link, 'b', '', (i + 1) + 'F');
        link.setAttribute('aria-label', (i + 1) + 'F · ' + f.title());
        el(link, 'span', 'bu-floor-long', f.title());
        el(link, 'span', 'bu-floor-short', shortTitles[i]());
      }
      const guide = button(frag, '', showMap, 'bu-floor bu-show-map');
      guide.id = 'buildingMapOpen';
      guide.title = uiText('building.directory') + ' (M)';
      guide.setAttribute('aria-label', guide.title);
      const icon = el(guide, 'b', 'bu-map-icon');
      icon.setAttribute('aria-hidden', 'true');
      el(guide, 'span', '', uiText('building.mapMarker'));
      walk.render(frag);
      nav.replaceChildren(frag, mail);
      suggestions.refreshButtons();
      mailStatus();
      stops.replaceChildren();
      el(stops, 'p', 'bu-hint', info.hint());
      const rail = el(stops, 'div', 'bu-rail');
      rail.classList.toggle('is-four', info.stops.length === 4);
      for (const [i, id] of info.stops.entries()) {
        const btn = button(rail, null, () => go(id), 'bu-stop');
        btn.id = 'buildingStop-' + id;
        btn.setAttribute('aria-controls', 'buildingDesk');
        btn.setAttribute('aria-expanded', String(id === station));
        el(btn, 'span', 'bu-index', '0' + (i + 1));
        el(btn, 'span', '', labels[id]());
      }
      desk.hidden = !station;
      routes.render(station);
      placeGuide();
      upper.classList.toggle('has-desk', Boolean(station));
      body.replaceChildren();
      if (station) {
        $('buildingRoom').textContent = uiText('building.floor', floor) + '  /  ' + info.title();
        $('buildingTitle').textContent = labels[station]();
        if (boardOrigin !== null) {
          button(body, '← 1F  ·  ' + uiText('building.boardBack', boardOrigin + 1), () => {
            host.openBoard(boardOrigin);
            $('boardUpBtn').focus({ preventScroll: true });
          }, 'bu-subtle').id = 'buildingReturnBoard';
        }
        workspace[floor].render(station, body);
        for (const id of openDetails) {
          const details = $(id);
          if (details && body.contains(details)) details.open = true;
        }
        body.scrollTop = preserve ? previousTop : 0;
      }
      if (preserve && focusId) {
        const next = $(focusId);
        next?.focus({ preventScroll: true });
        if (next && typeof start === 'number') next.setSelectionRange?.(start, end);
      }
      updateScene();
    }
    function sync(visible) {
      if (!visible) { lightTable.close(); itinerary.close(); bulletin.close(); projection.close(); hideMap(); locationCard.close(); walk.release(); inspect.reset(); }
      root.hidden = !visible;
      const atlas = flat && !station;
      if (visible && atlas && (flatMap.hidden || flatMap.dataset.floor !== String(floor))) {
        renderMap(flatMap);
        flatMap.dataset.floor = String(floor);
      }
      flatMap.hidden = !visible || !atlas;
      enter.hidden = flat || floor > 1;
      suggestions.refreshButtons();
      upper.hidden = floor === 1 || atlas;
      document.body.classList.toggle('building-open', visible && (floor > 1 || flat));
      document.body.classList.toggle('building-flat', visible && flat);
    }
    function go(target, { record = true, focus = true, instant = false, inspectNext = false, fromBoard = null } = {}) {
      const next = route(target);
      if (!next || !host.inRoom()) return false;
      hideMap();
      lightTable.close();
      itinerary.close();
      bulletin.close();
      projection.close();
      locationCard.close();
      if (next.floor > 1) init();
      if (Object.keys(next.focus).length && !workspace[next.floor].locate?.(next.station, next.focus)) {
        // Unknown IDs are ignored on open. Live commands get an explicit
        // refusal and do not change the station.
        if (record) return false;
      }
      if (target?.trail) {
        const cue = trails.select(window.ClassroomRoutes.catalog(), target.trail.id, target.trail.step);
        if (!cue || cue.target !== next.station || !routes.restore(target.trail)) return false;
      }
      if (next.station !== station || target?.trail) {
        routes.collapse();
        tutorEnabled = false;
      }
      const oldFloor = floor, oldStation = station;
      if (!inspectNext) inspect.reset();
      walk.stop();
      if (oldFloor === 1) host.prepare();
      ({ floor, station } = next);
      if (fromBoard !== null || station !== oldStation) boardOrigin = fromBoard;
      if (station !== 'journal') mailOrigin = null;
      sync(true);
      notify('');
      if (floor > 1) {
        workspace[floor].onEnter?.();
        render();
        $('buildingArrival').textContent = uiText('building.floor', floor) + '  ·  ' + floors[floor - 1].title();
      } else {
        body.replaceChildren();
        desk.hidden = true;
      }
      host.driver()?.visitBuilding?.(sceneData(), instant);
      if (focus) {
        const active = flat && !station
          ? (flatMap.querySelector('.bu-route-menu:not([hidden])') ? flatMap.querySelector('.bu-map-switch') : flatMap.querySelector('[aria-current]'))
          : floor === 1 ? enter : station ? desk
          : (oldStation && oldFloor === floor ? $('buildingStop-' + oldStation) : $('buildingFloor' + floor));
        active.focus({ preventScroll: true });
      }
      host.arrive(floor, { record, replace: floor === oldFloor });
      return true;
    }
    enter.addEventListener('click', showMap);
    $('buildingClose').addEventListener('click', () => go(floor));
    return {
      get upstairs() { return floor > 1; },
      get guideVisible() { return floor > 1 && !root.hidden && !upper.hidden && !guideTray.hidden; },
      go, sync, showMap, openCardRoute: routes.openCard,
      switchWalk: walk.switchMode,
      setFlat(value) {
        flat = Boolean(value);
        if (flat) { hideMap(); walk.stop(); inspect.reset(); }
        sync(!root.hidden);
      },
      interact(action) {
        if (action.target === 'bulletin') return openBulletin();
        if (action.target === 'map' || action.control === 'suggestion') return showMap();
        if (action.control === 'mail') { openReplies(); return true; }
        if (inspect.active() && ['contact', 'drawer', 'journalPage', 'projector', 'guest', 'auditCheck'].includes(action.control)) {
          inspect.restore();
          if (action.control === 'auditCheck') return true;
        }
        if (action.control && workspace?.[floor]?.interact?.(action)) return true;
        return go(action.target);
      },
      exit(record = false) {
        lightTable.close();
        itinerary.close();
        bulletin.close();
        hideMap();
        return floor > 1 && go(1, { record, instant: true, focus: false });
      },
      back: () => lightTable.close() || itinerary.close() || bulletin.close() || projection.close() || locationCard.close() || hideMap() || inspect.restore() || routes.collapse() || (walk.active && walk.switchMode()) || (floor > 1 && go(station ? floor : 1)),
      refreshLanguage() {
        render(true);
        projection.refresh();
        bulletin.refresh();
        suggestions.refreshButtons();
        lightTable.refresh();
        itinerary.refresh();
        locationCard.refresh();
        if (map.open) renderMap(map);
        if (!flatMap.hidden) renderMap(flatMap);
      },
      boardChanged(newCard = null) {
        lightTable.changed();
        bulletin.dirty();
        const cards = host.boardCards();
        for (const id of arrivals) if (!cards.some(c => c.id === id)) arrivals.delete(id);
        if (newCard?.id && floor > 1) arrivals.add(newCard.id);
        mailStatus();
        if (newCard && arrivals.size) $('buildingArrival').textContent = mail.title;
        routes.message();
        workspace?.[3].boardChanged();
        workspace?.[4].boardChanged();
      },
      suggest: suggestions.receive,
      signal() {
        if (!this.upstairs) return false;
        if (station === 'brief' && workspace[4].state('brief').view === 'connect') render(true);
        else if (station) notify(uiText('building.signalReceived', host.viewer()));
        else return false;
        updateScene();
        return true;
      },
      tasksChanged: () => { bulletin.dirty(); workspace?.[4].tasksChanged?.(); },
      reportChanged: () => { bulletin.dirty(); workspace?.[2].reportChanged?.(); workspace?.[4].reportChanged(); },
      bridgeChanged() {
        lightTable.changed();
        bulletin.dirty();
        locationCard.refresh();
        if (map.open) renderMap(map);
        if (!flatMap.hidden) renderMap(flatMap);
        for (const unit of Object.values(workspace || {})) unit.bridgeChanged?.();
        if (floor > 1) updateScene();
      },
      state: () => ({
        floor, station, map: map.open || !flatMap.hidden, flat, inspecting: inspect.active(), walking: walk.active, title: floors[floor - 1].title(), label: station ? labels[station]() : null,
        ...(routes.position() ? { trail: routes.position() } : {}),
        ...workspace?.[floor]?.state?.(station)
      }),
      address(params) {
        if (floor > 1) {
          params.delete('zone');
          params.set('floor', String(floor));
          if (station) {
            params.set('station', station);
            const spot = current(station, workspace[floor].state(station));
            if (spot) window.ClassroomLocation.writeFocus(params, spot.focus);
            const position = routes.position();
            if (position && trails.select(window.ClassroomRoutes.catalog(), position.id, position.step)?.target === station) {
              params.set('trail', trails.token(position));
            }
          }
        }
      }
    };
  }
  function floorLabel(n) { return n + 'F · ' + floors[n - 1].title(); }
  window.ResearchBuilding = Object.freeze({ create, route, fromSearch, floorLabel });
})();
