/* The front desk never runs a public check. It reads this browser's private
 * index and two local summaries only when someone opens the bulletin. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const { parse, known } = window.ClassroomLocation;
  const storageKey = 'rh-study-bookmarks-v1', limit = 6;
  const normalize = raw => {
    const spot = raw && parse(raw.target, raw.focus);
    if (!spot?.station) return null;
    return { target: spot.station, focus: Object.fromEntries(Object.entries(spot.focus).sort(([a],[b]) => a.localeCompare(b))) };
  };
  const token = raw => JSON.stringify(normalize(raw));
  function createStore(storage) {
    let pins = [], cursor = null, error = storage ? '' : 'session';
    function sync() {
      if (error) return;
      try {
        const raw = storage.getItem(storageKey);
        if (raw == null) { pins = []; cursor = null; return; }
        const saved = JSON.parse(raw);
        if (saved.version !== 1 || !Array.isArray(saved.pins) || saved.pins.length > limit ||
            saved.pins.some(p => !normalize(p) || Object.keys(p).some(k => !['target','focus'].includes(k))) ||
            new Set(saved.pins.map(token)).size !== saved.pins.length ||
            (saved.cursor !== null && !window.ClassroomDigest.instant(saved.cursor))) throw new Error('invalid-pins');
        pins = saved.pins;
        cursor = saved.cursor;
      } catch { error = 'read'; }
    }
    function save() {
      if (error) return;
      try { storage.setItem(storageKey, JSON.stringify({ version: 1, pins, cursor })); }
      catch { error = 'write'; }
    }
    function pin(raw, add) {
      const row = normalize(raw);
      if (!row) return false;
      sync();
      const id = token(row);
      const remaining = pins.filter(p => token(p) !== id);
      if (add && remaining.length >= limit) return false;
      pins = add ? [row, ...remaining] : remaining;
      save();
      return true;
    }
    function mark(at, expected) {
      sync();
      if (cursor !== expected || (at !== null && (!window.ClassroomDigest.instant(at) ||
          (cursor && Date.parse(at) < Date.parse(cursor))))) return false;
      cursor = at;
      save();
      return true;
    }
    sync();
    return { sync, pin, mark, entries: () => pins.slice(), cursor: () => cursor, error: () => error,
      has: row => pins.some(p => token(p) === token(row)) };
  }


  function create(ctx) {
    const { button, el, date, host, post, travel, label, desk, idle, folder, shared, replies, draft, digest } = ctx;
    const dialog = document.getElementById('buildingBulletin');
    const pins = createStore(host.storage);
    const registry = window.ClassroomSources;
    const ids = registry.map(v => v.id);
    const name = window.ClassroomFrontier.name;
    const folios = window.ClassroomFolios;
    let attempt = 0, origin, stored, tasks, busy = false, changed = false;
    const active = () => dialog.open;
    const action = (parent, id, caption, fn, cls='bu-btn') => {
      const node = button(parent, caption, fn, cls);
      node.id = id;
      return node;
    };
    function pinControl(parent, spot, status) {
      pins.sync();
      const item = action(parent, 'buildingRemember', '', () => {
        const wanted = item.getAttribute('aria-pressed') !== 'true';
        const ok = pins.pin(spot, wanted);
        render();
        status.textContent = !ok ? uiText('building.pinFull',limit)
          : pins.error() ? uiText('building.pinSession')
          : wanted ? uiText('building.pinSaved') : uiText('building.pinRemoved');
      });
      const render = () => {
        const on = pins.has(spot);
        item.textContent = (on ? '✓ ' : '+ ') + (on ? uiText('building.unpin') : uiText('building.pinHome'));
        item.setAttribute('aria-pressed', String(on));
      };
      render();
    }
    function close() {
      if (!dialog.open) return false;
      attempt++;
      dialog.close();
      dialog.replaceChildren();
      tasks = stored = null;
      busy = false;
      idle(false);
      if (origin?.isConnected) origin.focus({preventScroll:true});
      origin = null;
      return true;
    }
    function leave(action) { return () => { action(); close(); }; }
    function go(target,focus) { return leave(() => travel(focus ? { target, focus } : target)); }
    function section(parent,id,title) {
      const row = el(parent,'section','bu-bulletin-section');
      row.id = id;
      el(row,'h3','',title);
      return row;
    }
    const line = (parent,text,cls='') => el(parent,'p',cls,text);
    const info = (parent,text) => line(parent,text,'bu-gazette-info');
    const caution = (parent,text) => line(parent,text,'bu-gazette-caution');
    function marks(parent) {
      const stack = section(parent,'bulletinShelf',uiText('building.pinShelf'));
      const saved = pins.entries();
      if (!saved.length) {
        info(stack,uiText('building.pinLead',limit));
        const row = el(stack,'div','bu-actions');
        action(row,'bulletinDemo',uiText('building.terrainTitle'),go('terrain'));
        action(row,'bulletinEvidence',uiText('building.claimPlate'),go('claims',{claim:'claim:oai-003-scope'}));
      }
      const books = window.BookReader.SHELF_CATALOG.map(v => v.id);
      for (const [i,item] of saved.entries()) {
        const spot = parse(item.target,item.focus);
        const tile = el(stack,'div','bu-bulletin-pin');
        const link = action(tile,'bulletinGo-'+i,'',go(item.target,item.focus),'bu-bulletin-link');
        const { name: text, detail } = window.ClassroomItinerary.describe(spot, label);
        el(link,'b','',text);
        if (detail) el(link,'small','',detail);
        if (!known(spot.focus,books,ids,host.archives.claims)) {
          link.disabled = true;
          el(link,'small','',uiText('building.routeUnavailable'));
        }
        const remove = action(tile,'bulletinForget-'+i,'×',() => {
          pins.pin(item,false);
          redraw();
          document.getElementById('bulletinMessage').textContent = uiText('building.pinRemoved');
        },'bu-forget');
        remove.title = uiText('building.unpin') + ' · ' + text;
        remove.setAttribute('aria-label',remove.title);
      }
      if (pins.error()) caution(stack,uiText('building.pinSession'));
      if (saved.length) {
        const actionRow = el(stack,'div','bu-actions');
        action(actionRow,'bulletinCompose',uiText('building.itineraryStudio'),()=>ctx.compose());
      }
    }
    function projects(parent) {
      const box = section(parent,'bulletinProjects',uiText('building.newsProjects'));
      const listed = folder.list();
      const active = listed.filter(item => !item.archived);
      const today = folios.day(), due = active.filter(item=>item.due && item.due <= today);
      const count = host.dossier.count();
      line(box,uiText('building.newsDue',count,active.length,due.length));
      if (active.length) {
        const view = el(box,'details','bu-bulletin-private');
        el(view,'summary','',uiText('building.newsPrivate'));
        for (const item of active) {
          const tile = button(view,null,leave(()=>folder.open(item.id)),'bu-bulletin-link');
          el(tile,'b','',item.title);
          const state = item.due ? (item.due === today ? uiText('building.folderDueNow') : item.due < today ? uiText('building.folderLate',item.due) :
            uiText('building.folderDue',item.due)) : '';
          let report;
          if (Array.isArray(stored?.history) && item.sources.length) {
            try { report = folios.bulletin(item,stored.history); } catch { /* no status without a valid report */ }
          }
          const reading = report?.missing ? uiText('building.newsGapShort') :
            report?.observed ? uiText('building.newsObservations',report.report.batches) : '';
          if (reading || state) el(tile,'small','',[state,reading].filter(Boolean).join(' · '));
        }
      }
      if (folder.error()) caution(box,uiText('building.folderWarning'));
      const actions=el(box,'div','bu-actions');
      action(actions,'bulletinFolders',uiText('building.folders'),leave(()=>folder.open('')));
      action(actions,'bulletinNotes',uiText('building.journal'),leave(folder.notes));
    }
    function handoffs(parent) {
      const box = section(parent,'bulletinAgent',uiText('building.newsAgent'));
      const linked = host.bridgeConnected();
      if (!linked) info(box,uiText('building.newsAlone'));
      else if (busy) info(box,uiText('building.loading'));
      else if (!tasks) caution(box,uiText('building.newsTasksFail'));
      else if (host.boardWarning()) caution(box,uiText('building.newsBoardFail'));
      else {
        const waiting = tasks.tasks.filter(t=>!t.cardIds.length);
        line(box,uiText('building.newsMail',tasks.tasks.length,waiting.length,host.boardCards().length));
        if (tasks.unreadable) caution(box,uiText('building.missingTasks',tasks.unreadable));
      }
      const actions = el(box,'div','bu-actions');
      if (linked) {
        action(actions,'bulletinReplies',uiText('building.agentCards'),leave(replies));
        action(actions,'bulletinShared',uiText('building.sharedBriefs'),leave(shared));
      }
      action(actions,'bulletinLink',uiText('building.connect'),go('brief',{view:'connect'}));
    }
    function markRead(at, cursor) {
      const ok = pins.mark(at,cursor);
      redraw();
      document.getElementById('bulletinMessage').textContent = !ok ? uiText('building.newsConflict') :
        pins.error() ? uiText('building.pinSession') : at ? uiText('building.newsSaved') : uiText('building.newsCleared');
    }
    function report(parent) {
      const box = section(parent,'bulletinSources',uiText('building.newsObservatory'));
      const cursor=pins.cursor();
      if (cursor) info(box,uiText('building.newsReadAt',date(cursor)));
      let delta;
      if (stored) {
        try { delta = folios.bulletin({sources:ids,cursor},stored.history); }
        catch { /* keep the last bookmark and show that the report could not be read */ }
      }
      if (!host.bridgeConnected()) info(box,uiText('building.newsOffline',host.archives.snapshot.asOf));
      else if (busy) info(box,uiText('building.loading'));
      else if (!delta) caution(box,uiText('building.reportError'));
      else if (delta.empty) info(box,uiText('building.newsEmpty',host.archives.snapshot.asOf));
      else if (delta.older) caution(box,uiText('building.newsRewind'));
      else if (delta.caughtUp) line(box,uiText('building.newsCaughtUp'));
      else {
        const issue = delta.report;
        const { changes, leads, latestFailed, latestUnknown, skipped } = issue.counts;
        info(box,uiText('building.newsWindow',issue.batches,date(issue.until)));
        if (delta.missing) caution(box,uiText('building.newsGap'));
        const figures = el(box,'div','bu-bulletin-counts');
        for (const [count,title] of [[changes,uiText('building.newsChanged')],[leads,uiText('building.newsCandidates')],
          [latestFailed,uiText('building.newsFailed')]]) {
          const item = el(figures,'div');
          el(item,'strong','',count);
          el(item,'span','',title);
        }
        if (latestUnknown || skipped) info(box,uiText('building.newsSkip',latestUnknown,skipped));
        const rows = issue.rows.filter(r => r.changes.length || r.latest === 'failed');
        for (const row of rows.slice(0,3)) {
          const pick = button(box,'',leave(()=>desk(row.id,stored)),'bu-bulletin-link');
          el(pick,'b','',name(row.id) + ' ↗');
          el(pick,'small','',[window.ClassroomDigestPage.headline(row),window.ClassroomDigestPage.health(row)].filter(Boolean).join(' · '));
        }
        const cmds = el(box,'div','bu-actions');
        action(cmds,'bulletinDigest',uiText('building.digestOpen'),leave(()=>digest(issue,stored)),'bu-primary');
        action(cmds,'bulletinDraft',uiText('building.newsAsk'),leave(() => draft(
          window.ClassroomDigestPage.lead(issue,'local',name))));
        action(cmds,'bulletinMark',uiText('building.newsMark'),()=>markRead(issue.until,cursor),'bu-subtle');
        info(box,uiText('building.newsCaveat'));
      }
      if (cursor) action(box,'bulletinClear',uiText('building.newsClear'),()=>markRead(null,cursor),'bu-subtle');
      const topics = host.updater.followedTopics().length;
      const count = host.updater.pending().length;
      const panel=el(box,'div','bu-bulletin-tray');
      line(panel,uiText('building.newsInbox',topics,count));
      const links=el(panel,'div','bu-actions');
      action(links,'bulletinCheck',uiText('building.radar'),go('radar'),'bu-primary');
      action(links,'bulletinInbox',uiText('building.inbox'),go('inbox',{view:'pending'}));
      action(links,'bulletinPapers',uiText('building.paperWatch'),go('papers'));
    }

    function redraw() {
      const top = dialog.scrollTop;
      const focused = dialog.contains(document.activeElement) && document.activeElement.id;
      const expanded = !!dialog.querySelector('.bu-bulletin-private[open]');
      pins.sync();
      host.updater.sync();
      host.dossier.sync();
      dialog.replaceChildren();
      const bar = el(dialog,'header','bu-news-bar');
      const day = el(bar,'time','',folios.day().replaceAll('-', ' · '));
      day.dateTime = folios.day();
      action(bar,'bulletinRefresh',uiText('building.newsRefresh'),refresh).disabled = busy;
      action(bar,'bulletinToMap',uiText('building.directory'),leave(ctx.directory));
      const exit = action(bar,'bulletinClose','×',close,'bu-round');
      exit.setAttribute('aria-label',uiText('building.newsClose'));
      const sheet = el(dialog,'div','bu-news-sheet');
      const head = el(sheet,'div','bu-news-head');
      el(head,'span','','∫').setAttribute('aria-hidden','true');
      el(head,'h2','',uiText('building.gazette')).id = 'bulletinTitle';
      el(head,'span','','ζ').setAttribute('aria-hidden','true');
      el(sheet,'p','bu-news-kicker',uiText('building.newsKicker'));
      const message = el(sheet,'p','bu-news-message');
      message.id = 'bulletinMessage';
      message.setAttribute('role','status');
      const alert = el(sheet,'button','bu-news-changed',uiText('building.newsChangedHint'));
      alert.id = 'bulletinChanged';
      alert.hidden = !changed;
      alert.addEventListener('click',refresh);
      const grid = el(sheet,'div','bu-news-grid');
      const main = el(grid,'div'), aside = el(grid,'div');
      report(main);
      projects(main);
      marks(aside);
      handoffs(aside);
      const view = sheet.querySelector('.bu-bulletin-private');
      if (expanded && view) view.open = true;
      if (focused) (document.getElementById(focused) || exit).focus({preventScroll:true});
      dialog.scrollTop = top;
    }
    async function refresh() {
      const seq = ++attempt;
      busy = host.bridgeConnected();
      changed = false;
      stored = tasks = null;
      redraw();
      if (!busy) return;
      const [frontier,queue] = await Promise.allSettled([
        post('frontier',{op:'latest'}), post('tasks',{op:'list'})
      ]);
      if (seq !== attempt || !active()) return;
      busy = false;
      if (Array.isArray(frontier.value?.history) && !frontier.value.warning) stored = frontier.value;
      if (Array.isArray(queue.value?.tasks)) tasks = queue.value;
      redraw();
    }
    function open() {
      if (active()) return true;
      origin = document.activeElement;
      dialog.showModal();
      dialog.scrollTop = 0;
      idle(true);
      refresh();
      document.getElementById('bulletinClose')?.focus({preventScroll:true});
      return true;
    }
    function dirty() {
      if (!active()) return;
      if (!host.bridgeConnected() && (busy || stored || tasks)) {
        attempt++;
        stored = tasks = null;
        busy = false;
        redraw();
      }
      changed = true;
      document.getElementById('bulletinChanged').hidden = false;
    }
    window.addEventListener('storage', dirty);
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
    });
    dialog.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (!e.metaKey && !e.altKey && !e.ctrlKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        close();
        ctx.directory();
      }
    });
    return { open, close, active, dirty, pinControl, pins() { pins.sync(); return pins.entries(); }, refresh() { if (active()) redraw(); } };
  }
  window.ClassroomBulletin = Object.freeze({ create, createStore, storageKey, limit });
})();
