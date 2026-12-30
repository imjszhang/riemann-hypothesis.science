/* Reader-controlled routes. Each stop is a location plus a reading cue.
 * The guide can open an instrument. It cannot submit, check, execute or
 * alter a document. Route notes are kept only through the notebook action. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const { parse, route } = window.ClassroomLocation;
  const trails = window.ClassroomTrails;
  const catalog = () => trails.catalog(uiText);
  function create({ el, button, compose, copy, claims, label, go, save, boardCards, draft, notify, changed }) {
    const box = document.getElementById('buildingRoute');
    let active, index = 0, here, expanded = false, reflecting = false;
    const current = () => active?.id ? catalog().find(r => r.id === active.id) : active;
    const detached = () => active?.snapshot && !boardCards().some(c => JSON.stringify(c) === active.snapshot);
    const name = ({ target }) => parse(target).floor + 'F · ' + label(target);
    const validate = steps => route(steps, window.BookReader.SHELF_CATALOG.map(b => b.id),
      window.ClassroomSources.map(s => s.id), claims);
    function reset(next) {
      if (!active) return false;
      const steps = current().steps;
      if (!steps[next]) return false;
      index = next;
      reflecting = expanded = false;
      return go(steps[next]);
    }
    function start(item) {
      if (!validate(item.steps)) { notify(uiText('building.routeUnavailable')); return false; }
      active = item;
      return reset(0);
    }
    function position() {
      return active?.id ? { id: active.id, step: index + 1, count: current().steps.length } : null;
    }
    function restore({ id, step }) {
      const rows = catalog();
      const spot = trails.select(rows, id, step);
      if (!spot) return false;
      active = { id, steps: rows.find(item => item.id === id).steps };
      reflecting = expanded = false;
      index = step - 1;
      return true;
    }
    function openDraft({ title, data }) {
      const steps = validate(data?.route);
      if (!steps) return false;
      return start({ title, steps, custom: true });
    }
    function openCard(card, saved = false) {
      const steps = validate(card?.route);
      if (!steps) { notify(uiText('building.routeUnavailable')); return false; }
      return start({ title: card.title, cardId: card.id, steps, saved, snapshot: saved ? null : JSON.stringify(card) });
    }
    function openRecord(entry) {
      const { data, title, params } = entry;
      if (entry.type === 'response') return openCard(data?.card, true);
      const steps = validate(data?.route);
      if (!steps) { notify(uiText('building.routeUnavailable')); return false; }
      return start({ title, steps, saved: true, cardId: params?.card });
    }
    function outline(parent, steps, navigate) {
      const list = el(parent, 'ol', 'bu-route-stops');
      for (const [n, step] of steps.entries()) {
        const li = el(list, 'li');
        const row = navigate ? button(li, null, () => navigate(n), 'bu-route-jump') : el(li, 'div');
        if (navigate && n === index) row.setAttribute('aria-current', 'step');
        el(row, 'b', '', (n + 1) + ' · ' + name(step));
        el(row, 'span', '', step.caption);
        const flags = Object.entries(step.focus || {}).map(([k, v]) => k + '=' + v);
        if (flags.length) el(row, 'small', '', flags.join(' · '));
      }
    }
    function preview(parent, card, key) {
      const steps = validate(card?.route);
      if (!steps) return;
      const box = el(parent, 'details', 'bu-route-preview');
      box.id = key + '-route';
      el(box, 'summary', '', uiText('building.routeFollow', steps.length));
      el(box, 'p', 'bu-meta', uiText('building.routeSnapshot'));
      outline(box, steps);
      button(box, uiText('building.routeStart'), () => openCard(card), 'bu-primary').dataset.follow = key;
    }
    function origin() {
      if (active?.custom) return uiText('building.itineraryStudio');
      if (active?.saved) return uiText('building.routeStored');
      return active?.id ? uiText('building.routeModel') : uiText('building.routeCard');
    }
    function record() {
      const { title, steps } = current();
      const params = { stations: steps.map(({ target, focus }) => ({ target, focus })) };
      if (active.cardId) params.card = active.cardId;
      const summary = steps.map((s, i) => (i + 1) + '. ' + name(s) + ' · ' + s.caption).join('\n');
      return {
        type: 'route', title, source: origin(), summary, params, note: uiText('building.routeHint'),
        data: { route: steps }
      };
    }
    function collapse() {
      if (!active || !expanded || box.hidden) return false;
      reflecting = expanded = false;
      render(here);
      box.scrollTop = 0;
      document.getElementById('routeToggle')?.focus({ preventScroll: true });
      return true;
    }
    function stop() {
      active = null;
      reflecting = expanded = false;
      render(here);
      document.getElementById('buildingDesk')?.focus({ preventScroll: true });
      notify(uiText('building.routeEnded'));
      changed();
    }
    function action(parent, text, fn, id, cls = 'bu-route-btn') {
      const b = button(parent, text, fn, cls);
      b.id = id;
      return b;
    }
    function render(station) {
      here = station;
      box.hidden = !station || !active;
      box.replaceChildren();
      if (box.hidden) return;
      const { title, steps } = current();
      const step = steps[index], onStop = station === step.target;
      const atEnd = index === steps.length - 1;
      const bar = el(box, 'div', 'bu-route-line');
      const toggle = action(bar, null, () => {
        expanded = !expanded;
        reflecting = false;
        render(here);
        box.scrollTop = 0;
        document.getElementById('routeToggle')?.focus({ preventScroll: true });
      }, 'routeToggle', 'bu-route-name');
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.title = uiText('building.routeOutline');
      const progress = uiText('building.routeProgress', index + 1, steps.length);
      toggle.setAttribute('aria-label', title + ' · ' + progress + ' · ' + uiText('building.routeOutline'));
      el(toggle, 'b', '', (index + 1) + ' / ' + steps.length);
      el(toggle, 'span', '', onStop ? title : uiText('building.routeDrift'));
      el(toggle, 'i', '', expanded ? '▴' : '▾').setAttribute('aria-hidden', 'true');
      if (onStop && index) {
        const prev = action(bar, '‹', () => reset(index - 1), 'routePrevious');
        prev.title = uiText('building.routePrev');
        prev.setAttribute('aria-label', prev.title);
      }
      if (!onStop) action(bar, uiText('building.routeResume', index + 1), () => reset(index), 'routeResume');
      else if (!atEnd) action(bar, uiText('building.routeNext') + ' ›', () => reset(index + 1), 'routeNext');
      else action(bar, uiText('building.routeReview'), () => {
        reflecting = expanded = true;
        render(here);
        document.getElementById('routeSave').focus({ preventScroll: true });
        box.scrollTop = 0;
      }, 'routeReview');
      const quit = action(bar, '×', stop, 'routeQuit');
      quit.title = uiText('building.routeClose');
      quit.setAttribute('aria-label', quit.title);
      if (onStop && !expanded) {
        const text = el(box, 'p', 'bu-route-cue');
        if (!active.id) el(text, 'b', '', origin() + ' · ');
        el(text, 'span', '', step.caption);
        text.setAttribute('aria-live', 'polite');
      }
      if (expanded) {
        const content = el(box, 'div', 'bu-route-info');
        el(content, 'h3', '', title);
        el(content, 'small', '', origin() + ' · ' + progress);
        if (reflecting) el(content, 'p', '', uiText('building.routeReflect'));
        const buttons = el(content, 'div', 'bu-actions');
        action(buttons, uiText('building.routeMemo'), () => { save(record()); changed(); }, 'routeSave', 'bu-btn');
        action(buttons, uiText('building.routeAsk'), () => {
          const note = record();
          expanded = reflecting = false;
          draft(note, uiText('building.routePrompt'));
        }, 'routeAsk', 'bu-btn');
        if (active.id) {
          const file = location.protocol === 'file:';
          const link = (file ? '' : location.origin + location.pathname) + trails.link(position(), window.ClassroomI18n.locale);
          const share = action(buttons, file ? uiText('building.trailParam') : uiText('building.trailLink'),
            () => copy(link), 'routeCopyLink', 'bu-btn');
          share.title = uiText('building.trailHelp');
        }
        action(buttons, uiText('building.itineraryCopy'), () => compose({ title, steps }), 'routeEditCopy', 'bu-btn');
        el(content, 'p', '', uiText('building.routeHint'));
        if (active.cardId) el(content, 'p', '', uiText('building.routeSnapshot'));
        outline(content, steps, reset);
        const foot = el(content, 'div', 'bu-actions');
        action(foot, uiText('building.trailReturn'), collapse, 'routeCollapse', 'bu-btn');
        action(foot, uiText('building.routeClose'), stop, 'routeClose', 'bu-subtle');
      }
      message();
    }
    function message() {
      const outdated = document.getElementById('routeOutdated');
      if (box.hidden || !detached()) { outdated?.remove(); return; }
      if (!outdated) el(box, 'p', 'bu-route-warning', uiText('building.routeChanged')).id = 'routeOutdated';
    }
    function menu(parent, highlight) {
      const pane = el(parent, 'section', 'bu-route-menu');
      el(pane, 'p', '', uiText('building.routeIntro'));
      const make = button(pane, uiText('building.itineraryStudio') + ' ↗', () => compose(), 'bu-btn');
      make.dataset.composeRoute = '';
      make.setAttribute('aria-haspopup', 'dialog');
      if (active) {
        const resume = action(pane, uiText('building.routeResume', index + 1) + ' · ' + current().title,
          () => reset(index), 'routeContinue', 'bu-btn');
        resume.dataset.current = String(index + 1);
      }
      for (const [i, item] of catalog().entries()) {
        const pick = button(pane, '', () => start({ id: item.id, steps: item.steps }), 'bu-route-choice');
        pick.dataset.route = item.id;
        const floor = parse(item.steps[0].target).floor;
        pick.addEventListener('pointerenter', () => highlight(floor));
        pick.addEventListener('focus', () => highlight(floor));
        el(pick, 'b', '', String(i + 1).padStart(2, '0'));
        const inner = el(pick, 'span');
        el(inner, 'strong', '', item.title);
        const sequence = item.steps.map(({ target, focus }) => {
          if (focus.k != null) return 'K = ' + focus.k;
          if (focus.view === 'papers') return uiText('building.papers');
          if (focus.view === 'scope') return uiText('building.compareTab');
          if (focus.view === 'checks') return uiText('building.reviewTab');
          if (focus.view === 'sources') return uiText('building.refsTab');
          if (focus.volume === 'book:open-questions') return uiText('building.routeBookPick');
          if (focus.volume === 'kb:source-guide') return uiText('building.routeBookSources');
          return label(target);
        });
        el(inner, 'small', '', uiText('building.routeStops', item.steps.length) + ' · ' + sequence.join(' → '));
        el(pick, 'i', '', '↗').setAttribute('aria-hidden', 'true');
      }
      return pane;
    }
    return { render, menu, collapse, restore, position, openDraft, openCard, openRecord, preview, message, running: () => Boolean(active) };
  }
  window.ClassroomRoutes = Object.freeze({ create, catalog });
})();
