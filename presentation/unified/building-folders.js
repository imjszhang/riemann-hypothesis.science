/* The two drawers on 4F. A saved project joins local records to public
 * monitor IDs. No project name, cursor or selection is sent to the bridge. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const { storageKey, day, validDay, blank, createStore, arrange, resolve, suggest, bulletin } = window.ClassroomFolios;
  const { headline, health, lead } = window.ClassroomDigestPage;
  const registry = window.ClassroomSources;
  const unique = array => [...new Set(array)];

  function create(ctx, { isOpen, selected, showCards }) {
    const { el, button, date, details, field, refresh, dossier } = ctx;
    const store = createStore(ctx.storage);
    const name = window.ClassroomFrontier.name;
    let archived = false, filter = '', id = '', draft = null, adding = null, discard = false, conflict = false;
    let cache, loading = false, stale = false, run = 0;
    const rows = () => arrange(store.list());
    const find = () => rows().find(f => f.id === id);
    const entries = folder => resolve(folder, dossier.list());
    const reading = folder => bulletin(folder, cache || []);
    function reset() {
      id = filter = '';
      adding = draft = null;
      discard = conflict = false;
    }
    function prepare(data) {
      if (!data) return;
      if (draft) {
        if (data.items) draft.items = unique([...draft.items, ...data.items.map(row => row.id)]);
        if (data.task) draft.tasks = unique([...draft.tasks, data.task]);
        return;
      }
      if (data.folderId) {
        reset();
        archived = false;
        id = data.folderId;
      } else if (data.drawer) {
        archived = data.drawer === 'filed';
        reset();
      } else {
        reset();
        archived = false;
        adding = data;
      }
    }
    function scene() {
      const all = store.list();
      const open = all.filter(f => !f.archived);
      return {
        active: open.length, filed: all.length - open.length,
        due: open.filter(f => f.due && f.due <= day()).length,
        drawer: isOpen() ? archived ? 'filed' : 'active' : ''
      };
    }
    async function reload() {
      if (!isOpen() || !ctx.bridgeConnected()) return;
      const seq = ++run;
      loading = true;
      stale = false;
      try {
        // Only the preview's local log. No selected IDs leave the page.
        const result = await ctx.post('frontier', { op: 'latest' });
        if (seq !== run) return;
        cache = result.history;
        stale = Boolean(result.warning);
      } catch {
        if (seq === run) stale = true;
      } finally {
        if (seq === run) {
          loading = false;
          if (isOpen() && !draft) refresh();
        }
      }
    }
    function invalidate() {
      run++;
      loading = false;
      cache = null;
      if (isOpen()) {
        if (ctx.bridgeConnected()) reload();
        else refresh();
      }
    }
    window.addEventListener('storage', e => {
      if (e.key !== null && e.key !== storageKey) return;
      store.sync();
      if (isOpen() && !draft) refresh();
      else if (ctx.onFloor(4)) ctx.updateScene();
    });
    const action = (parent, key, text, fn, cls) => {
      const b = button(parent, text, fn, cls);
      b.id = key;
      return b;
    };
    function back() { reset(); refresh(false); }
    function show(folder) {
      reset();
      id = folder.id;
      archived = folder.archived;
      refresh(false);
    }
    function notify(message) {
      ctx.notify(store.issue() ? uiText('building.folderWarning') : message);
    }
    function save(item, message, remove = false) {
      const result = store.change(item, remove);
      if (result.error) {
        const changed = result.error === 'conflict';
        conflict = changed;
        if (draft) refresh();
        else back();
        ctx.notify(changed ? uiText('building.folderStale') : uiText('building.folderInvalid'));
        return;
      }
      if (remove) back();
      else {
        show(result.folder);
        notify(message || uiText('building.folderStored'));
      }
    }
    function edit(folder) {
      const subset = adding?.items || [];
      draft = folder ? { ...folder } : blank({
        items: subset.map(r => r.id), question: adding?.question || '', sources: suggest(subset),
        tasks: adding?.task ? [adding.task] : []
      });
      conflict = discard = false;
      refresh(false);
      document.getElementById('folderTitle')?.focus({ preventScroll: true });
    }
    function attach(folder) {
      save({
        ...folder,
        tasks: unique([...folder.tasks, ...(adding.task ? [adding.task] : [])]),
        items: unique([...folder.items, ...(adding.items || []).map(row => row.id)])
      }, uiText('building.folderAdded'));
    }
    function due(parent, folder) {
      const today = day();
      if (!folder.due || folder.archived) return;
      const text = folder.due < today ? uiText('building.folderLate', folder.due)
        : folder.due === today ? uiText('building.folderDueNow') : uiText('building.folderDue', folder.due);
      el(parent, 'span', 'bu-badge' + (folder.due <= today ? ' bu-due' : ''), text);
    }
    function list(parent) {
      if (adding) {
        const message = el(parent, 'div', 'bu-callout');
        if (adding.task) {
          el(message, 'p', '', uiText('building.folderLinkHelp'));
          el(message, 'p', 'bu-mono', adding.task);
        } else el(message, 'p', '', uiText('building.folderPack', adding.items.length));
        button(message, uiText('building.cancel'), back, 'bu-subtle');
      } else {
        el(parent, 'p', 'bu-lead', uiText('building.foldersLead'));
      }
      const all = rows();
      const buttons = el(parent, 'div', 'bu-line bu-drawers');
      const toggle = (value, label, key) => {
        const count = all.filter(f => f.archived === value).length;
        const next = action(buttons, key, label + ' · ' + count, () => {
          archived = value;
          filter = '';
          refresh();
        }, 'bu-btn');
        next.setAttribute('aria-pressed', String(value === archived));
      };
      toggle(false, uiText('building.foldersOpen'), 'folderActive');
      toggle(true, uiText('building.foldersArchive'), 'folderFiled');
      action(buttons, 'folderNew', '+ ' + uiText('building.folderNew'), () => edit(), 'bu-primary');
      const shelf = all.filter(f => f.archived === archived);
      if (shelf.length > 3 || filter) field(parent, 'folderFilter', uiText('building.folderFilter'), filter, 150,
        text => { filter = text; draw(); }).type = 'search';
      const results = el(parent, 'div', 'bu-folder-list');
      function draw() {
        results.replaceChildren();
        const query = filter.trim().toLocaleLowerCase();
        if (!shelf.length) el(results, 'p', 'bu-note', archived ? uiText('building.folderEmpty') : uiText('building.folderFresh'));
        const visible = shelf.filter(f => [f.title, f.question, f.next].some(s => s.toLocaleLowerCase().includes(query)));
        if (!visible.length && shelf.length) el(results, 'p', 'bu-meta', uiText('building.nothingFound'));
        for (const folder of visible) {
          const card = el(results, 'section', 'bu-card bu-folder');
          due(card, folder);
          el(card, 'h3', '', folder.title);
          if (folder.question) el(card, 'p', 'bu-limit-lines', folder.question);
          if (folder.next) el(card, 'p', 'bu-note bu-limit-lines', folder.next);
          const count = folder.tasks.reduce((n, task) => n + ctx.boardCards().filter(c => c.taskId === task).length, 0);
          el(card, 'p', 'bu-meta', uiText('building.folderCount', folder.items.length, folder.sources.length, folder.tasks.length));
          const summary = !stale && !loading && reading(folder);
          const actions = el(card, 'div', 'bu-actions');
          const item = button(actions, adding ? uiText('building.folderAttach') : uiText('building.folderStart'),
            () => adding ? attach(folder) : show(folder), 'bu-btn');
          item.dataset.folder = folder.id;
          if (summary?.observed) el(actions, 'span', 'bu-badge', uiText('building.folderUnseen', summary.report.rows.reduce((n,r) => n + r.readings.length, 0)));
          if (count) el(actions, 'span', 'bu-badge', uiText('building.folderCards', count));
        }
      }
      draw();
      el(parent, 'p', 'bu-note', uiText('building.foldersPrivacy'));
      if (all.length) {
        action(parent, 'folderExport', uiText('building.folderExport'), () =>
          ctx.download('private-project-index.json', JSON.stringify({ savedAt: new Date().toISOString(), projects: all }, null, 2) +
            '\n', 'application/json'), 'bu-subtle');
        el(parent, 'p', 'bu-meta', uiText('building.folderExportInfo'));
      }
    }
    function order(parent, folder, editing) {
      const selectedItems = entries(folder);
      el(parent, 'h3', '', uiText('building.folderMaterials') + ' · ' + selectedItems.length);
      const missing = folder.items.length - selectedItems.length;
      if (missing) {
        el(parent, 'p', 'bu-note', uiText('building.folderGone', missing));
        if (editing) button(parent, uiText('building.folderClean'), () => {
          draft.items = selectedItems.map(e => e.id);
          refresh();
        }).id = 'folderClean';
      }
      if (!selectedItems.length) el(parent, 'p', 'bu-meta', uiText('building.folderNoItems'));
      for (const [i, entry] of selectedItems.entries()) {
        const item = el(parent, 'div', 'bu-reading-row');
        const head = el(item, 'div', 'bu-material-title');
        el(head, 'small', 'bu-meta', window.ClassroomMaterials.typeName(entry.type) + '  ·  ' + date(entry.createdAt));
        const label = uiText('building.shelfItem', i + 1, entry.title);
        if (editing) {
          el(head, 'h4', '', label);
          if (i > 0) {
            const up = button(item, '↑', () => {
              const ids = [...draft.items], a = ids.indexOf(entry.id), b = ids.indexOf(selectedItems[i - 1].id);
              [ids[a], ids[b]] = [ids[b], ids[a]];
              draft.items = ids;
              refresh();
            }, 'bu-subtle');
            up.id = 'folderUp-' + i;
            up.setAttribute('aria-label', uiText('building.packetMove', entry.title));
          }
          const remove = button(item, '×', () => {
            draft.items = draft.items.filter(k => k !== entry.id);
            refresh();
          }, 'bu-subtle');
          remove.id = 'folderOmit-' + i;
          remove.setAttribute('aria-label', uiText('building.packetRemove', entry.title));
          continue;
        }
        const info = details(head, label, 'linked-' + entry.id);
        el(info, 'p', 'bu-meta', entry.source);
        if (entry.summary) el(info, 'p', 'bu-long', entry.summary);
        const dest = window.ClassroomLocation.forEntry(entry);
        if (dest) button(info, uiText('building.returnInstrument'), () => ctx.go(dest), 'bu-subtle').dataset.instrument = dest.target;
        if (entry.type === 'comparison' && entry.params?.archives?.length === 2) {
          button(info, uiText('building.followPair'), () => ctx.openComparison(...entry.params.archives.map(a => a[0])), 'bu-subtle');
        }
        if (entry.type === 'route' || (entry.type === 'response' && entry.data?.card?.route)) {
          button(info, uiText('building.routeBack'), () => ctx.routes.openRecord(entry), 'bu-subtle');
        }
        if (entry.type === 'reading' && entry.params?.volumes?.length) {
          button(info, uiText('building.shelfBack'), () => ctx.openReading(entry), 'bu-subtle');
        }
      }
      if (editing) {
        const add = selected().filter(entry => !folder.items.includes(entry.id));
        if (add.length) action(parent, 'folderInsert', uiText('building.folderChoice', add.length), () => {
          draft.items = [...draft.items, ...add.map(entry => entry.id)];
          refresh();
        });
      }
    }
    function tasks(parent, folder, editing) {
      el(parent, 'h3', '', uiText('building.folderTasks') + ' · ' + folder.tasks.length);
      if (!folder.tasks.length) el(parent, 'p', 'bu-meta', uiText('building.folderLinkTip'));
      for (const task of folder.tasks) {
        const block = el(parent, 'div', 'bu-card');
        el(block, 'p', 'bu-mono', task);
        if (editing) {
          button(block, uiText('building.folderUnlink'), () => {
            draft.tasks = draft.tasks.filter(key => key !== task);
            refresh();
          }).dataset.unlinkTask = task;
        } else {
          const count = ctx.boardCards().filter(card => card.taskId === task).length;
          button(block, uiText('building.folderCards', count), () => showCards(task)).dataset.taskReplies = task;
        }
      }
    }

    function editor(parent) {
      const form = el(parent, 'div', 'bu-card bu-folder');
      const title = field(form, 'folderTitle', uiText('building.folderName'), draft.title, 120, v => {
        draft.title = v;
        saveButton.disabled = !v.trim();
      });
      title.autocomplete = 'off';
      field(form, 'folderQuestion', uiText('building.folderGoal'), draft.question, 2000, v => { draft.question = v; }, 3);
      field(form, 'folderNext', uiText('building.folderNext'), draft.next, 640, v => { draft.next = v; }, 2);
      const due = field(form, 'folderDate', uiText('building.folderDay'), draft.due, 10, v => { draft.due = v; });
      due.type = 'date';
      const presets = el(form, 'div', 'bu-line');
      function setDay(value) { due.value = draft.due = value; }
      button(presets, uiText('building.folderTomorrow'), () => setDay(day(new Date(), 1)), 'bu-subtle').id = 'folderTomorrow';
      button(presets, uiText('building.folderAfterWeek'), () => setDay(day(new Date(), 7)), 'bu-subtle').id = 'folderWeek';
      button(presets, uiText('building.folderNoDue'), () => setDay(''), 'bu-subtle');
      order(parent, draft, true);
      el(parent, 'h3', '', uiText('building.folderWatching'));
      el(parent, 'p', 'bu-meta', uiText('building.folderWatchHelp'));
      const checks = el(parent, 'div', 'bu-folder-choices');
      for (const def of registry) {
        const row = el(checks, 'label', 'bu-pick');
        const input = el(row, 'input');
        input.type = 'checkbox';
        input.checked = draft.sources.includes(def.id);
        input.id = 'folderWatch-' + def.id;
        input.addEventListener('change', () => {
          draft.sources = input.checked ? [...draft.sources, def.id] : draft.sources.filter(k => k !== def.id);
        });
        el(row, 'span', '', name(def.id));
      }
      if (draft.tasks.length) tasks(parent, draft, true);
      el(parent, 'p', 'bu-note', uiText('building.foldersPrivacy'));
      const actions = el(parent, 'div', 'bu-actions');
      const saveButton = action(actions, 'folderSave', uiText('building.folderCommit'), () => {
        if (due.validity.badInput || (draft.due && !validDay(draft.due))) {
          due.focus();
          ctx.notify(uiText('building.folderInvalid'));
          return;
        }
        const old = find();
        const changed = old && draft.sources.some(s => !old.sources.includes(s));
        save({ ...draft, cursor: changed ? null : draft.cursor });
      }, 'bu-primary');
      saveButton.disabled = !draft.title.trim();
      action(actions, 'folderCancel', uiText('building.cancel'), () => {
        draft = null;
        conflict = false;
        refresh(false);
      });
      if (conflict) {
        el(parent, 'p', 'bu-error', uiText('building.folderStale')).setAttribute('role','alert');
        action(parent, 'folderDuplicate', uiText('building.folderDuplicate'), () => {
          const fresh = blank();
          save({ ...draft, id: fresh.id, createdAt: fresh.createdAt, revision: undefined });
        });
      }
    }
    function monitors(parent, folder) {
      if (!folder.sources.length) return;
      const block = el(parent, 'section', 'bu-card bu-folder-log');
      el(block, 'p', 'bu-label', uiText('building.folderWatching'));
      const ids = folder.sources.filter(key => registry.some(s => s.id === key));
      el(block, 'p', 'bu-meta', ids.map(name).join(' · '));
      if (folder.cursor) el(block, 'p', 'bu-meta', uiText('building.folderSince', date(folder.cursor)));
      if (!ctx.bridgeConnected()) el(block, 'p', 'bu-note', uiText('building.folderNoSession'));
      else if (loading) el(block, 'p', 'bu-meta', uiText('building.checking'));
      else if (stale) el(block, 'p', 'bu-error', uiText('building.reportError'));
      else {
        const { report, missing, observed, caughtUp, older } = reading(folder);
        if (missing) el(block, 'p', 'bu-note', uiText('building.folderLost'));
        if (observed) {
          const { counts } = report;
          const failed = report.rows.reduce((a,r) => a + r.failures, 0);
          const total = report.rows.reduce((a,r) => a + r.readings.length, 0);
          const badge = el(block, 'h3', '', uiText('building.folderUnseen', total));
          badge.id = 'folderUnread';
          el(block, 'p', '', uiText('building.folderStatus', counts.changes, failed, counts.leads));
          el(block, 'p', 'bu-meta', date(report.until));
          for (const row of report.rows) {
            const label = [name(row.id), headline(row), health(row)].filter(Boolean).join(' · ');
            button(block, label + ' ›', () => ctx.localHistory(row.id), 'bu-subtle').dataset.folderHistory = row.id;
          }
          const list = report.leads;
          if (list.length) {
            const group = details(block, uiText('building.digestCandidates', list.length), 'folderLeads');
            for (const item of list) ctx.external(el(group, 'p'), item.sourceUrl, item.title + ' ↗');
          }
          el(block, 'p', 'bu-meta', uiText('building.digestLimit'));
          const actions = el(block, 'div', 'bu-actions');
          action(actions, 'folderBulletin', uiText('building.folderBulletin'), () => {
            const record = ctx.save(lead(report, 'local', name));
            if (record) save({ ...folder, items: unique([...folder.items, record.id]) }, uiText('building.folderAdded'));
          });
          action(actions, 'folderMark', uiText('building.folderRead'), () => save({ ...folder, cursor: report.until }));
        } else el(block, 'p', 'bu-note', older ? uiText('building.folderOlder') : caughtUp
          ? uiText('building.folderCaught') : report ? uiText('building.folderSkipped') : uiText('building.folderNoHistory'));
      }
      const tools = el(block, 'div', 'bu-actions');
      if (ids.length) action(tools, 'folderRadar', uiText('building.folderRadar'), () => ctx.stageSources(ids), 'bu-subtle');
      if (ctx.bridgeConnected()) {
        action(tools, 'folderRefresh', uiText('building.refresh'), () => { reload(); refresh(); }, 'bu-subtle').disabled = loading;
      }
      if (folder.cursor) action(tools, 'folderReset', uiText('building.folderReset'), () => save({ ...folder, cursor: null }), 'bu-subtle');
    }
    function detail(parent, folder) {
      const buttons = el(parent, 'div', 'bu-line');
      action(buttons, 'folderBack', '‹ ' + uiText('building.folderAll'), back, 'bu-subtle');
      action(buttons, 'folderEdit', uiText('building.folderUpdate'), () => edit(folder));
      const info = el(parent, 'article', 'bu-card bu-folder');
      due(info, folder);
      el(info, 'h3', '', folder.title);
      if (folder.question) el(info, 'p', 'bu-long', folder.question);
      if (folder.next) {
        el(info, 'h4', '', uiText('building.folderNext'));
        el(info, 'p', 'bu-long bu-note', folder.next);
      }
      const items = entries(folder);
      if (items.length !== folder.items.length) el(info, 'p', 'bu-note', uiText('building.folderMissingDraft'));
      else if (items.length || folder.question.trim()) {
        const tools = el(info, 'div', 'bu-actions');
        const packet = () => window.ClassroomMaterials.project(items, { goal: 'follow', question: folder.question });
        action(tools, 'folderDraft', items.length ? uiText('building.folderPrepare') : uiText('building.folderWrite'), () => {
          const bundle = packet();
          ctx.openBrief({ type: 'brief', title: bundle.title, data: { text: window.ClassroomMaterials.textFor(bundle) } });
        }, 'bu-primary');
        if (items.length) action(tools, 'folderShow', uiText('building.folderPlay'), () => ctx.project(packet()));
        el(info, 'p', 'bu-meta', uiText('building.folderPublic'));
      }
      monitors(parent, folder);
      order(parent, folder, false);
      tasks(parent, folder, false);
      el(parent, 'p', 'bu-note', uiText('building.foldersPrivacy'));
      const actions = el(parent, 'div', 'bu-actions');
      action(actions, 'folderArchive', folder.archived ? uiText('building.folderUnarchive') : uiText('building.folderArchive'),
        () => save({ ...folder, archived: !folder.archived }));
      if (discard) {
        el(parent, 'p', 'bu-error', uiText('building.folderConfirm'));
        const controls = el(parent, 'div', 'bu-actions');
        action(controls, 'folderDestroy', uiText('building.folderDestroy'), () => save(folder, '', true), 'bu-btn bu-danger');
        button(controls, uiText('building.cancel'), () => { discard = false; refresh(); });
      } else action(actions, 'folderDelete', uiText('building.folderDelete'), () => { discard = true; refresh(); }, 'bu-subtle');
    }
    function render(parent) {
      store.sync();
      if (!cache && !loading && !stale && rows().some(f => f.sources.length)) reload();
      if (store.issue()) el(parent, 'p', 'bu-note', uiText('building.folderWarning')).setAttribute('role','alert');
      const folder = find();
      if (draft) editor(parent);
      else if (folder) detail(parent, folder);
      else list(parent);
    }
    return { prepare, scene, render, invalidate, error: store.issue,
      list() { store.sync(); return rows(); } };
  }
  window.ClassroomFolders = Object.freeze({ create });
})();
