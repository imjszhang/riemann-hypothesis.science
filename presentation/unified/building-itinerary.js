/* Draft a sequence of public instrument settings and human questions.
 * The array exchanged here is also the payload accepted by board_manage.
 * Reading a file never navigates the room or shares anything. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const { parse, route, stations, known } = window.ClassroomLocation;
  const limit = 8;
  const tags = () => ({
    scope: uiText('building.compareTab'), checks: uiText('building.reviewTab'), sources: uiText('building.refsTab'),
    pending: uiText('building.pendingView'), handled: uiText('building.reviewedView'), archive: uiText('building.archiveView'),
    papers: uiText('building.paperWatch'), topics: uiText('building.claimTopics'), digest: uiText('building.digest'),
    guest: uiText('building.guestTray'), connect: uiText('building.connect'), write: uiText('building.writeBrief')
  });
  function describe(spot, label) {
    const { floor, target, focus: f } = spot;
    let title = label(target);
    let detail = tags()[f.view] || '';
    if (f.view === 'terrain') {
      title = uiText('building.terrainTitle');
      const scale = { wide: uiText('building.terrainWide'), near: uiText('building.terrainClose'), detail: uiText('building.terrainDetail') };
      if (f.anchor) detail = uiText('building.itineraryGrid', f.anchor, scale[f.zoom || 'wide'], f.column ?? 32, f.row ?? 32);
    } else if (f.view === 'claims') {
      title = uiText('building.claimPlate');
      if (f.claim) detail = window.ClassroomEvidence.label(f.claim) + (f.citation ? ' · ' + f.citation.replace(/^src:/, '') : '');
    } else if (f.paper) {
      title = uiText('building.preprints');
      detail = [f.paper, f.against].filter(Boolean).join(' ↔ ');
    } else if (f.pair) detail = uiText('building.pair', f.pair, f.pair + 1);
    else if (f.script) detail = f.script + '.py';
    else if (f.volume) detail = window.BookReader.SHELF_CATALOG.find(b => b.id === f.volume)?.shortTitle || f.volume;
    else if (f.source) detail = [window.ClassroomFrontier.name(f.source), f.at].filter(Boolean).join(' · ');
    else if (f.view === 'digest' && (f.since || f.until)) {
      detail = [detail, f.since && uiText('building.digestAfter', f.since), f.until && uiText('building.digestTo', f.until)]
        .filter(Boolean).join(' · ');
    }
    else if (target === 'waves') detail = [f.k != null && 'K = ' + f.k, f.ref != null && uiText('building.itineraryRef', f.ref),
      f.sample && uiText('building.itineraryPoint', f.sample)].filter(Boolean).join(' · ');
    else if (target === 'compare') detail = [[f.left, f.right].filter(Boolean).map(key => window.ClassroomSeminar.code(key)).join(' ↔ '),
      detail].filter(Boolean).join(' · ');
    return { name: floor + 'F · ' + title, detail };
  }
  function cue(spot) {
    const { target, focus } = spot;
    if (focus.view === 'claims') return uiText('building.itineraryClaim');
    if (focus.view === 'terrain') return uiText('building.itineraryRelief');
    if (focus.view === 'papers') return uiText('building.itineraryPaper');
    const prompts = {
      watch: () => uiText('building.routeNew1'), radar: () => uiText('building.itineraryCheck'),
      history: () => uiText('building.routeNew3'), inbox: () => uiText('building.routeNew4'),
      waves: () => uiText('building.itineraryWave'), zeros: () => uiText('building.itineraryPair'),
      experiments: () => uiText('building.itineraryPlan'), replicate: () => uiText('building.itineraryAudit'),
      compare: () => uiText('building.itineraryCompare'), library: () => uiText('building.itineraryBook'),
      journal: () => uiText('building.itineraryNote'), brief: () => uiText('building.itineraryAsk')
    };
    return prompts[target]();
  }
  // Normalize imported steps with exactly the same grammar as Agent cards.
  // In particular, focus fields only hold IDs, options, numeric settings or UTC batch times.
  function readSteps(text, books, ids, claims) {
    try {
      if (typeof text !== 'string' || text.length > 32768) return null;
      return route(JSON.parse(text), books, ids, claims);
    } catch { return null; }
  }
  function entry(title, steps, label) {
    const notes = steps.map((step,i) => {
      const spot = parse(step.target, step.focus);
      const { name, detail } = describe(spot, label);
      return [(i + 1) + '. ' + name, detail, step.caption].filter(Boolean).join(' · ');
    });
    return {
      title, type: 'route', source: uiText('building.itineraryStudio'),
      summary: notes.join('\n'), note: uiText('building.routeHint'),
      params: { stations: steps.map(({ target, focus }) => ({ target, focus })) },
      data: { route: steps }
    };
  }
  function request(record) {
    const text = [uiText('building.itineraryPrompt'), '', record.title, '', uiText('building.itineraryData'),
      JSON.stringify(record.data.route, null, 2), '', uiText('building.itineraryConstraint')].join('\n');
    return { title: record.title, type: 'brief', data: { text } };
  }
  function create(ctx) {
    const { el, button, field, label, dropdown, host, idle, travel, draft, save, download } = ctx;
    const panel = document.getElementById('buildingItinerary');
    const books = () => window.BookReader.SHELF_CATALOG.map(b => b.id);
    const ids = window.ClassroomSources.map(row => row.id);
    const validate = steps => route(steps, books(), ids, host.archives.claims);
    const drafts = [];
    let notebook, origin, message = '', insert = '';
    const active = () => panel.open;
    function fresh(title, steps = []) {
      notebook = { title: title || uiText('building.itineraryUntitled'), steps, selected: 0, removed: null };
      drafts.push(notebook);
      insert = '';
      message = '';
    }
    const action = (parent, id, caption, fn, cls = 'bu-btn') => {
      const b = button(parent, caption, fn, cls);
      b.id = 'tour' + id;
      return b;
    };
    function status(text) {
      message = text;
      const dom = document.getElementById('tourStatus');
      if (dom) dom.textContent = message;
    }
    function open({ spot, title, steps } = {}) {
      const list = steps && validate(steps);
      if (list) fresh((title || '').slice(0, 160), list);
      else if (!notebook) fresh();
      message = steps && !list ? uiText('building.routeUnavailable') : '';
      if (!active()) {
        origin = document.activeElement;
        panel.showModal();
        idle(true);
      }
      if (spot) add(spot);
      else render('tourClose');
      panel.scrollTop = 0;
    }
    function close() {
      if (!active()) return false;
      panel.close();
      panel.replaceChildren();
      idle(false);
      if (origin?.isConnected) origin.focus({ preventScroll: true });
      origin = null;
      return true;
    }
    function add(value) {
      const spot = parse(value.target, value.focus);
      if (notebook.steps.length >= limit) {
        message = uiText('building.itineraryMax');
      } else if (spot?.station && known(spot.focus, books(), ids, host.archives.claims)) {
        notebook.selected = notebook.steps.length;
        notebook.steps.push({ target: spot.target, focus: spot.focus, caption: cue(spot) });
        message = '';
      } else message = uiText('building.routeUnavailable');
      render('tourPoint-' + notebook.selected);
    }
    function map(parent) {
      const { steps, selected } = notebook;
      const graph = el(parent, 'div', 'bu-plot-route');
      graph.setAttribute('role','group');
      graph.setAttribute('aria-label',uiText('building.itineraryChart'));
      for (const floor of [4,3,2]) {
        const track = el(graph, 'span', 'bu-plot-track', floor + 'F');
        track.style.top = ((4 - floor) * 33.333 + 16.666) + '%';
        track.setAttribute('aria-hidden','true');
      }
      const field = el(graph, 'div', 'bu-plot-grid');
      const points = steps.map(({target,focus},i) => {
        const spot = parse(target,focus);
        return { spot, x: (i + .5) * 100 / steps.length, y: (4.5 - spot.floor) * 100 / 3 };
      });
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('preserveAspectRatio','none');
      svg.setAttribute('aria-hidden','true');
      field.append(svg);
      const line = document.createElementNS(svg.namespaceURI, 'polyline');
      line.setAttribute('points', points.map(p => p.x + ',' + p.y).join(' '));
      line.setAttribute('vector-effect','non-scaling-stroke');
      svg.append(line);
      for (const [i, {spot,x,y}] of points.entries()) {
        const b = action(field, 'Point-' + i, i + 1, () => select(i), 'bu-plot-place');
        b.style.left = x + '%';
        b.style.top = y + '%';
        b.setAttribute('aria-pressed', String(selected === i));
        b.title = (i + 1) + ' · ' + describe(spot,label).name;
        b.setAttribute('aria-label', b.title);
      }
      if (!steps.length) el(field,'span','bu-plot-empty',uiText('building.itineraryBlank'));
    }
    function select(i) {
      notebook.selected = i;
      message = '';
      render('tourPoint-' + i);
    }
    function library(parent) {
      const available = ctx.pins().filter(value => known(value.focus, books(), ids, host.archives.claims));
      const rows = [...available, ...stations.flat().map(target => ({target}))];
      const choices = rows.map((value,i) => {
        const { name, detail } = describe(parse(value.target, value.focus), label);
        const prefix = i < available.length ? '★  ' : '';
        return [JSON.stringify(value), prefix + name + (detail ? ' · ' + detail : '')];
      });
      if (!choices.some(row => row[0] === insert)) insert = choices[0][0];
      const actions = el(parent,'div','bu-tour-choice');
      const field = dropdown(actions, uiText('building.itinerarySelect'), 'tourSelect', choices, insert, value => { insert = value; });
      action(actions, 'Add', uiText('building.itineraryAdd'), () => add(JSON.parse(field.value))).disabled = notebook.steps.length >= limit;
      el(parent, 'p','bu-tour-hint', uiText('building.itineraryPick'));
      const list = el(parent,'div','bu-tour-stops');
      for (const [i, step] of notebook.steps.entries()) {
        const row = action(list, 'Stop-' + i, null, () => select(i), 'bu-tour-stop');
        row.setAttribute('aria-pressed',String(i === notebook.selected));
        const { name, detail } = describe(parse(step.target, step.focus), label);
        el(row,'i','',i + 1);
        const head = el(row,'span');
        el(head, 'b','',name);
        if (detail) el(head, 'small','', detail);
        el(row,'span','', '›').setAttribute('aria-hidden','true');
      }
    }
    function change(parent) {
      const { steps, selected: i, removed } = notebook;
      const step = steps[i];
      if (step) {
        const { name, detail } = describe(parse(step.target, step.focus), label);
        el(parent, 'p','bu-tour-label',uiText('building.routeProgress',i + 1, steps.length));
        el(parent, 'h3', '', name);
        if (detail) el(parent, 'p','bu-tour-hint', detail);
        const controls = el(parent,'div','bu-actions');
        function move(diff) {
          steps.splice(i + diff, 0, steps.splice(i,1)[0]);
          notebook.selected += diff;
          message = '';
          render('tourPoint-' + notebook.selected);
        }
        action(controls,'Up', '↑ ' + uiText('building.itineraryEarlier'), () => move(-1)).disabled = !i;
        action(controls,'Down', '↓ ' + uiText('building.itineraryLater'), () => move(1)).disabled = i + 1 >= steps.length;
        action(controls,'Drop',uiText('building.itineraryDrop'), () => {
          notebook.removed = { i, step: steps.splice(i,1)[0] };
          notebook.selected = Math.max(0, Math.min(i, steps.length - 1));
          message = '';
          render('tourRestore');
        }, 'bu-subtle');
        const text = field(parent,'tourCaption', uiText('building.itineraryCaption'), step.caption, 260, value => {
          step.caption = value;
          status('');
          sync();
        }, 3);
        text.setAttribute('aria-required','true');
      }
      if (removed && steps.length < limit) {
        action(parent, 'Restore', uiText('building.itineraryUndo'), () => {
          notebook.selected = Math.min(removed.i,steps.length);
          steps.splice(notebook.selected,0,removed.step);
          notebook.removed = null;
          render('tourPoint-' + notebook.selected);
        }, 'bu-subtle');
      }
    }
    function sync() {
      const ok = Boolean(notebook.title.trim() && validate(notebook.steps));
      for (const name of ['Start','Memo','Brief','Export']) document.getElementById('tour'+name).disabled = !ok;
      const caption = document.getElementById('tourCaption');
      if (caption) caption.setAttribute('aria-invalid', String(!caption.value.trim()));
      if (!message && !ok && notebook.steps.length) document.getElementById('tourStatus').textContent = uiText('building.itineraryMissing');
    }
    function tools(parent) {
      const { steps } = notebook;
      const record = () => entry(notebook.title.trim(), validate(steps), label);
      const foot = el(parent, 'div', 'bu-actions');
      action(foot,'Start',uiText('building.routeStart'), () => {
        const note = record();
        close();
        travel(note);
      }, 'bu-primary');
      action(foot,'Memo',uiText('building.routeMemo'), () => {
        save(record());
        status(host.dossier.isPersistent() ? uiText('building.saved') : uiText('building.session'));
      });
      action(foot,'Brief',uiText('building.itineraryBrief'), () => {
        const note = request(record());
        close();
        draft(note);
      });
      el(parent,'p','bu-tour-hint', uiText('building.itineraryShare'));
      const exch = el(parent,'div','bu-actions');
      action(exch,'Export', uiText('building.itineraryExport'), () => {
        download('reading-route.json', JSON.stringify(validate(steps),null,2) + '\n', 'application/json');
      });
      const picker = el(parent,'input');
      picker.type = 'file';
      picker.id = 'tourFile';
      picker.accept = '.json,application/json';
      picker.hidden = true;
      action(exch,'Import',uiText('building.itineraryImport'), () => picker.click());
      picker.addEventListener('change',async () => {
        const file = picker.files[0];
        picker.value = '';
        if (!file) return;
        let list;
        try { if (file.size <= 32768) list = readSteps(await file.text(), books(), ids, host.archives.claims); }
        catch { /* invalid file */ }
        if (!picker.isConnected) return;
        if (list) {
          fresh(uiText('building.itineraryImported'), list);
          message = uiText('building.itineraryCheckFile');
          render('tourPoint-0');
        } else status(uiText('building.itineraryInvalid'));
      });
      el(parent,'p','bu-tour-hint', uiText('building.itineraryFormat'));
    }
    function render(focus) {
      const was = panel.scrollTop;
      panel.replaceChildren();
      const head = el(panel,'header','bu-tour-bar');
      el(head,'h2','',uiText('building.itineraryStudio')).id = 'tourHeading';
      action(head,'New',uiText('building.itineraryNew'), () => { fresh(); render('tourTitle'); });
      action(head,'Close','×',close,'bu-round').setAttribute('aria-label',uiText('building.itineraryClose'));
      const columns = el(panel,'div','bu-tour-body');
      const main = el(columns,'div','bu-tour-palette');
      const side = el(columns,'div','bu-tour-editor');
      map(main);
      library(main);
      if (drafts.length > 1) dropdown(side, uiText('building.itineraryDrafts'), 'tourDrafts',
        drafts.map((d,i) => [String(i), (i+1) + ' · ' + d.title]), String(drafts.indexOf(notebook)), value => {
          notebook = drafts[Number(value)];
          message = '';
          render('tourTitle');
        });
      field(side,'tourTitle',uiText('building.titleLabel'), notebook.title, 160, value => {
        notebook.title = value;
        const select = document.getElementById('tourDrafts');
        if (select) select.options[select.selectedIndex].textContent = (select.selectedIndex + 1) + ' · ' + value;
        status('');
        sync();
      });
      change(side);
      const notice = el(side,'p','bu-tour-status',message);
      notice.id = 'tourStatus';
      notice.setAttribute('role','status');
      tools(side);
      sync();
      panel.scrollTop = was;
      const chosen = document.getElementById(focus);
      if (chosen) {
        chosen.focus({ preventScroll: true });
        if (focus.startsWith('tourPoint-')) chosen.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }
    panel.addEventListener('cancel', e => { e.preventDefault(); close(); });
    panel.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); close(); }
    });
    return { open, close, active, refresh() { if (active()) render(document.activeElement?.id); } };
  }
  window.ClassroomItinerary = Object.freeze({ create, describe, cue, entry, request, readSteps });
})();
