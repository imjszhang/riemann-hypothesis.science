/* A temporary reading suggestion belongs to exactly one open page.
 * Receiving a slip does not move focus, write a record or run a command.
 * Only a reader action can place the stop on a route or in the notebook. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const { parse, route } = window.ClassroomLocation;
  function create({ host, root, el, button, label, date, save, changed, follow }) {
    const slips = [];
    const $ = id => document.getElementById(id);
    const records = () => slips.map(row => row.stop);
    const title = () => uiText('building.suggestFrom', slips.length);
    const heading = stop => window.ClassroomItinerary.describe(parse(stop.target, stop.focus), label);
    const receipt = row => ({ receivedAt: row.at, suggested: true });
    const note = () => {
      const record = window.ClassroomItinerary.entry(uiText('building.suggestTitle'), records(), label);
      record.source = uiText('building.suggestOrigin', slips[0].at);
      return record;
    };
    let serial = 0;
    function refreshButtons() {
      for (const id of ['buildingEnter','buildingMapOpen']) {
        const node = $(id);
        if (!node) continue;
        const normal = id === 'buildingEnter' ? uiText('building.enter') : uiText('building.directory');
        const text = normal + ' (M)' + (slips.length ? ' · ' + title() : '');
        node.title = text;
        node.setAttribute('aria-label',text);
        if (slips.length) node.dataset.suggested = String(slips.length);
        else delete node.dataset.suggested;
      }
    }
    function render(box) {
      const focused = box.contains(document.activeElement) ? document.activeElement.dataset.suggestion : '';
      box.replaceChildren();
      box.hidden = !slips.length;
      if (!slips.length) {
        if (focused) box.parentElement.querySelector('.bu-map-switch')?.focus({ preventScroll:true });
        return;
      }
      const head = el(box,'div','bu-suggestion-head');
      el(head,'b','',title());
      const status = el(head, 'span');
      status.setAttribute('role','status');
      const snapshot = records();
      function start(stop, index) {
        const item = note();
        item.data.route = [stop];
        item.title = uiText('building.suggestFromStep',index + 1);
        follow(item);
      }
      snapshot.forEach((stop,i) => {
        const slot = slips[i];
        const row = el(box,'article','bu-suggestion');
        const { name, detail } = heading(stop);
        const link = button(row, '', () => start(stop,i), 'bu-suggestion-go');
        link.dataset.suggestion = 'go-' + slot.key;
        el(link,'b','',name + '  ↗');
        if (detail) el(link,'span','',detail);
        el(link,'p','',stop.caption);
        link.title = uiText('building.suggestVisit') + ' · ' + date(slot.at);
        const discard = button(row,'×',() => {
          slips.splice(slips.indexOf(slot), 1);
          refresh();
          changed();
          const next = box.querySelector('[data-suggestion]');
          next?.focus({preventScroll:true});
        }, 'bu-suggestion-remove');
        discard.dataset.suggestion = 'remove-' + slot.key;
        discard.setAttribute('aria-label',uiText('building.suggestRemove',name));
      });
      const actions = el(box,'div','bu-actions');
      if (slips.length > 1) {
        const open = button(actions, uiText('building.suggestAll'), () => follow(note()),'bu-primary');
        open.dataset.suggestion = 'route';
      }
      const keep = button(actions, uiText('building.routeMemo'), () => {
        save(note());
        status.textContent = host.dossier.isPersistent() ? uiText('building.saved') : uiText('building.session');
      });
      keep.dataset.suggestion = 'save';
      el(box,'p','bu-suggestion-info',uiText('building.suggestLocal'));
      if (focused) box.querySelector('[data-suggestion="' + focused + '"]')?.focus({ preventScroll:true });
    }
    function refresh() {
      refreshButtons();
      for (const node of root.querySelectorAll('.bu-suggestions')) render(node);
    }
    function receive(raw) {
      if (!host.inRoom() || root.hidden) throw new Error('open-classroom-first');
      const steps = route([raw], window.BookReader.SHELF_CATALOG.map(b => b.id), window.ClassroomSources.map(s => s.id),
        host.archives.claims);
      if (!steps) throw new Error('invalid-study-route');
      const [stop] = steps;
      const signature = JSON.stringify([stop.target, Object.entries(stop.focus).sort(), stop.caption]);
      const prior = slips.find(r => r.signature === signature);
      if (prior) return receipt(prior);
      if (slips.length >= 3) throw new Error('suggestions-full');
      const slot = { stop, signature, key: ++serial, at: new Date().toISOString() };
      slips.push(slot);
      refresh();
      changed();
      return receipt(slot);
    }
    return { receive, refreshButtons, render, count: () => slips.length };
  }
  window.ClassroomSuggestions = Object.freeze({ create });
})();
