/* The notebook keeps the original observation and a personal annotation
 * separate. A file match and a reader's comment are not scientific verdicts. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const batch = 8;
  const compact = value => String(value || '').trim().replace(/\s+/g, ' ');
  function responseEntry(card, verification = null, annotation = '') {
    const info = [card.summary, ...(card.metrics || []).map(m => m.label + ' = ' + m.value), card.details];
    if (card.evidenceStatus) info.push(uiText('building.cardEvidence', card.evidenceStatus));
    if (verification) info.push(verification.ok ? uiText('building.verifyOk', verification.files.length) : uiText('building.verifyMismatch'));
    const params = { card: card.id, createdAt: card.createdAt };
    if (card.taskId) params.task = card.taskId;
    if (card.runId) params.run = card.runId;
    if (verification) params.checkedAt = verification.checkedAt;
    if (annotation) params.reviewedAt = new Date().toISOString();
    return {
      type: 'response', title: card.title, source: card.source || uiText('building.noCardSource'),
      params, summary: info.filter(Boolean).join('\n'),
      note: annotation || (verification ? uiText('building.verifyLimits') : uiText('building.reviewCards')),
      data: { card, verification, reviewed: Boolean(annotation) }
    };
  }
  function create(ctx, reopenPair) {
    const { bridgeConnected, date, details, dossier, el, button, tabs, notify, field, refresh } = ctx;
    const checks = new Map(), remarks = new Map(), annotations = new Map();
    const materials = window.ClassroomMaterials.create(ctx, switchTo);
    let view = 'entries', taskId = '', query = '', limit = batch, removed = null;
    let title = '', note = '', question = null, questionBase, editing = null;
    const open = () => ctx.isOpen('journal');
    const isCards = () => open() && view === 'cards';
    const folders = window.ClassroomFolders.create(ctx, {
      isOpen: () => open() && view === 'folders',
      selected: materials.rows,
      showCards(task) { switchTo('cards', { task }); }
    });
    window.addEventListener('storage', event => {
      const { STORAGE_KEY, QUESTION_KEY } = window.ResearchDossier;
      if (event.key !== null && event.key !== STORAGE_KEY && event.key !== QUESTION_KEY) return;
      if (!dossier.sync()) return;
      if (!open()) { if (ctx.onFloor(4)) ctx.updateScene(); return; }
      // Never replace an active field during composition or a selection.
      const reload = document.getElementById('journalSync');
      if (reload && document.activeElement?.matches('input,textarea,select')) {
        reload.hidden = false;
        ctx.updateScene();
      } else refresh();
    });
    const updated = message => {
      notify(dossier.isPersistent() ? message : uiText('building.unsavedSession'));
      ctx.updateScene();
    };
    function write(parent) {
      const editor = details(parent, uiText('building.addNote'), 'journalNew');
      const t = field(editor, 'noteTitle', uiText('building.titleLabel'), title, 180, v => { title = v; sync(); });
      const n = field(editor, 'noteText', uiText('building.newNoteText'), note, 4000, v => { note = v; sync(); }, 4);
      const save = button(editor, uiText('building.saveNote'), () => {
        if (editing) {
          dossier.patch(editing.id, { title: title.trim(), summary: note.trim(), updatedAt: new Date().toISOString() }, editing);
          updated(dossier.lastError() === 'separate-copy' ? uiText('building.otherTabCopy') : uiText('building.saved'));
        } else {
          ctx.save({ type: 'note', title: title.trim(), summary: note.trim(), source: uiText('building.journal'),
            params: { writtenAt: new Date().toISOString() } });
          ctx.updateScene();
        }
        title = note = query = '';
        editing = null;
        editor.open = false;
        refresh(false);
      }, 'bu-primary');
      save.id = 'noteSave';
      function sync() { save.disabled = !title.trim() || !note.trim(); }
      if (editing) {
        editor.open = true;
        button(editor, uiText('building.cancel'), () => { title = note = ''; editing = null; editor.open = false; refresh(); }, 'bu-subtle');
      }
      sync();
      const focus = details(parent, uiText('building.researchQuestion'), 'journalQuestion');
      const original = questionBase ?? dossier.getQuestion();
      const questionBox = field(focus, 'noteQuestion', uiText('building.questionHelp'), question ?? original,
        2000, v => { question = v; questionBase = original; }, 3);
      button(focus, uiText('building.questionSave'), () => {
        const value = questionBox.value;
        const saved = dossier.setQuestion(value, original);
        if (!saved && value.trim()) dossier.add({ type: 'note', title: uiText('building.researchQuestion'), summary: value,
          source: uiText('building.journal'), params: { writtenAt: new Date().toISOString() } });
        question = null; questionBase = undefined;
        updated(saved ? uiText('building.questionSaved') : value.trim() ? uiText('building.questionChanged') : uiText('building.questionNew'));
        refresh();
      }).id = 'noteQuestionSave';
      if (dossier.getQuestion()) el(parent, 'p', 'bu-callout bu-long', dossier.getQuestion());
      const exportDesk = details(parent, uiText('building.exportBook'), 'journalExport');
      el(exportDesk, 'p', 'bu-meta', uiText('building.exportWarning'));
      const row = el(exportDesk, 'div', 'bu-actions');
      button(row, uiText('building.exportMd'), () => ctx.download('seminar-notebook.md', dossier.exportMarkdown(), 'text/markdown;charset=utf-8'));
      button(row, uiText('building.exportJson'), () => ctx.download('seminar-notebook.json', dossier.exportJSON(), 'application/json'));
      return { edit(entry) {
        editing = entry;
        title = entry.title;
        note = entry.summary;
        editor.open = true;
        refresh(false);
        document.getElementById(n.id)?.focus();
      } };
    }
    function record(parent, entry, index, writer) {
      const block = el(parent, 'article', 'bu-card');
      const row = el(block, 'div', 'bu-line');
      el(row, 'small', 'bu-meta', window.ClassroomMaterials.typeName(entry.type) + ' · ' + date(entry.createdAt));
      materials.choose(row, entry);
      if (entry.copyOf) el(row, 'span', 'bu-badge', uiText('building.otherTabMark'));
      if (entry.archiveId) el(row, 'span', 'bu-badge', entry.archiveVersion || entry.archiveId);
      el(block, 'h3', '', entry.title);
      if (entry.source) el(block, 'p', 'bu-meta', entry.source);
      const original = String(entry.type === 'brief' ? entry.data?.text || entry.summary : entry.summary || '');
      const brief = compact(original);
      if (brief.length > 192) {
        el(block, 'p', '', brief.slice(0, 190) + '…');
        el(details(block, uiText('building.showMemo'), 'noteBody-' + entry.id), 'p', 'bu-long', original);
      } else if (original) el(block, 'p', 'bu-long', original);
      if (entry.note) el(block, 'p', 'bu-note bu-long', entry.note);
      if (entry.annotation) el(block, 'p', 'bu-callout bu-long', entry.annotation);
      if (entry.archiveId && entry.archiveVersion && ctx.archives.archive(entry.archiveId)?.version !== entry.archiveVersion) {
        el(block, 'p', 'bu-meta', uiText('building.shelfMissing'));
      }
      if (entry.params || entry.data || entry.evidenceStatus?.length) {
        const d = details(block, uiText('building.dataDetails'), 'data-' + entry.id);
        for (const value of entry.evidenceStatus || []) el(d, 'span', 'bu-badge', ctx.archives.EVIDENCE_LABELS[value] || value);
        if (entry.params) el(d, 'pre', '', JSON.stringify(entry.params, null, 2));
        if (entry.data) el(d, 'pre', '', JSON.stringify(entry.data, null, 2));
      }
      const actions = el(block, 'div', 'bu-actions');
      if (entry.type === 'result' && entry.params?.figures?.length) {
        button(actions, uiText('building.plateResume'), () =>
          ctx.lightTable.open(entry.params.figures)).dataset.openFigures = entry.id;
      }
      const opinion = entry.type === 'response' && entry.data?.reviewed;
      button(actions, entry.type === 'brief' ? uiText('building.edited') : uiText('building.draft'), () =>
        ctx.openBrief(opinion ? { ...entry, note: uiText('building.reviewCards') } : entry));
      if (entry.type !== 'brief' && (entry.annotation || opinion)) {
        button(actions, uiText('building.withComments'), () => ctx.openBrief({
          ...entry,
          note: [!opinion && entry.note, uiText('building.comment'), opinion && entry.note, entry.annotation].filter(Boolean).join('\n')
        }), 'bu-subtle');
      }
      if (entry.type === 'note' && !editing && !title && !note) button(actions, uiText('building.edited'), () => writer.edit(entry)).dataset.editNote = entry.id;
      if (entry.type === 'route' || (entry.type === 'response' && entry.data?.card?.route)) {
        button(actions, uiText('building.routeBack'), () => ctx.routes.openRecord(entry)).dataset.routeRecord = entry.id;
        button(actions, uiText('building.itineraryCopy'), () => ctx.compose({
          title: entry.title, steps: entry.type === 'response' ? entry.data.card.route : entry.data?.route
        })).dataset.routeCopy = entry.id;
      }
      const instrument = window.ClassroomLocation.forEntry(entry);
      if (instrument) {
        const title = instrument.target === 'watch' ? uiText('building.claimOpen') :
          instrument.focus.paper ? uiText('building.preprints') : uiText('building.returnInstrument');
        button(actions, title, () => ctx.go(instrument)).dataset.instrument = instrument.target;
      }
      if (entry.type === 'reading' && entry.params?.volumes?.length) {
        button(actions, uiText('building.shelfBack'), () => ctx.openReading(entry));
      } else if (entry.type === 'comparison' && entry.params?.archives?.length === 2) {
        button(actions, uiText('building.followPair'), () => reopenPair(...entry.params.archives.map(row => row[0])));
      } else if (ctx.archives.archive(entry.archiveId)) button(actions, uiText('building.focusOriginal'), () => ctx.openComparison(entry.archiveId));
      const annotation = details(block, uiText('building.addComment'), 'annotate-' + entry.id);
      const draft = annotations.get(entry.id) || { original: entry, text: entry.annotation || '' };
      const text = field(annotation, 'memo-' + entry.id, uiText('building.comment'), draft.text, 2400,
        v => { draft.text = v; annotations.set(entry.id, draft); }, 3);
      button(annotation, uiText('building.saveComment'), () => {
        dossier.patch(entry.id, { annotation: text.value.trim(), updatedAt: new Date().toISOString() }, draft.original);
        annotations.delete(entry.id);
        annotation.open = false;
        updated(dossier.lastError() === 'separate-copy' ? uiText('building.otherTabCopy') : uiText('building.commentSaved'));
        refresh();
      });
      const remove = button(annotation, uiText('building.removeEntry'), () => {
        if (dossier.remove(entry.id, entry)) {
          annotations.delete(entry.id);
          removed = { entry, index };
        } else notify(uiText('building.otherTabSkip'));
        refresh(false);
      }, 'bu-btn bu-danger');
      remove.disabled = editing?.id === entry.id;
    }
    function entries(parent) {
      el(parent, 'p', 'bu-lead', uiText('building.reflect'));
      if (!dossier.isPersistent()) el(parent, 'p', 'bu-note', uiText('building.session'));
      const writer = write(parent);
      if (removed) {
        const restore = el(parent, 'div', 'bu-callout');
        el(restore, 'p', '', uiText('building.entryRemoved'));
        button(restore, uiText('building.undo'), () => {
          dossier.restore(removed.entry, removed.index);
          removed = null;
          ctx.updateScene();
          refresh();
        });
      }
      const items = dossier.list();
      for (const [id, draft] of annotations) {
        if (items.some(item => item.id === id)) continue;
        const keep = el(parent, 'section', 'bu-card');
        el(keep, 'h3', '', draft.original.title);
        el(keep, 'p', 'bu-meta', uiText('building.otherTabDraft'));
        el(keep, 'p', 'bu-callout bu-long', draft.text);
        button(keep, uiText('building.saveAnnotationCopy'), () => {
          dossier.patch(id, { annotation: draft.text.trim(), updatedAt: new Date().toISOString() }, draft.original);
          annotations.delete(id);
          updated(uiText('building.saved'));
          refresh();
        }).id = 'preserve-' + id;
        button(keep, uiText('building.reviewDismiss'), () => { annotations.delete(id); refresh(); }, 'bu-subtle');
      }
      if (!items.length) {
        el(parent, 'p', 'bu-note', uiText('building.noNotes'));
        return;
      }
      field(parent, 'journalFilter', uiText('building.findNotes'), query, 200, v => { query = v; limit = batch; draw(); }).type = 'search';
      materials.jump(parent);
      const rows = el(parent, 'div');
      function draw() {
        const filter = compact(query).toLocaleLowerCase();
        const matches = items.filter(entry => !filter || [entry.title, entry.source, entry.summary,
          entry.note, entry.annotation, JSON.stringify(entry.params)].some(value => compact(value).toLocaleLowerCase().includes(filter)));
        rows.replaceChildren();
        el(rows, 'p', 'bu-meta', matches.length ? uiText('building.displayed', Math.min(matches.length, limit), matches.length) : uiText('building.nothingFound'));
        for (const entry of matches.slice(0, limit)) record(rows, entry, items.indexOf(entry), writer);
        if (matches.length > limit) button(rows, uiText('building.more'), () => { limit += batch; draw(); });
      }
      draw();
    }
    function fileCheck(parent, card) {
      const id = card.runId;
      const box = el(parent, 'div', 'bu-check');
      el(box, 'h4', '', uiText('building.runLabel'));
      el(box, 'code', '', id);
      const state = checks.get(id);
      const actions = el(box, 'div', 'bu-actions');
      const verify = button(actions, state?.pending ? uiText('building.checking') : uiText('building.runCheck'), async () => {
        checks.set(id, { pending: true });
        refresh();
        try {
          const result = await ctx.post('verify', { runId: id, lang: window.ClassroomI18n.locale });
          if (result.runId !== id || !Array.isArray(result.files)) throw new Error('unreadable');
          checks.set(id, { result });
        } catch { checks.set(id, { error: true }); }
        if (isCards()) refresh();
      });
      verify.disabled = state?.pending || !bridgeConnected();
      button(actions, uiText('building.auditReturn'), () => ctx.openAudit(id));
      if (state?.error) el(box, 'p', 'bu-error', uiText('building.verifyGone'));
      if (state?.result) {
        const { ok, files, script, parameters, checkedAt } = state.result;
        const label = ok ? uiText('building.verifyOk', files.length) : uiText('building.verifyMismatch');
        el(box, 'p', ok ? 'bu-status' : 'bu-error', label).setAttribute('role', 'status');
        const figures = window.ClassroomLightTable.candidates(state.result);
        if (bridgeConnected() && figures.length) {
          button(actions, uiText('building.plateOpen'), () => ctx.lightTable.open(figures)).dataset.replyFigure = id;
        }
        const record = details(box, [script, date(checkedAt)].filter(Boolean).join(' · '));
        if (parameters) el(record, 'pre', '', JSON.stringify(parameters, null, 2));
        for (const file of files) el(record, 'p', 'bu-mono', (file.match ? '✓  ' : '×  ') + file.path);
      }
      el(box, 'p', 'bu-meta', uiText('building.verifyLimits'));
    }
    const requests = new Map();
    let requestKey = '';
    async function readRequest(id, key) {
      if (requestKey === key) {
        requestKey = '';
        refresh();
        return;
      }
      requestKey = key;
      if (requests.get(id)?.task) { refresh(); return; }
      const receipt = { reading: true };
      requests.set(id, receipt);
      refresh();
      try {
        const response = await ctx.post('tasks', { op: 'read', id, fromReply: true });
        if (response.task?.id === id) receipt.task = response.task;
        else receipt.missing = true;
      } catch { receipt.missing = true; }
      receipt.reading = false;
      if (requests.get(id) === receipt && isCards()) refresh();
    }
    function request(parent, card, key, response) {
      const id = card.taskId, shown = requestKey === key;
      if (!id || !bridgeConnected()) return;
      const toggle = button(parent, shown ? uiText('building.taskHide') : uiText('building.taskReadOrigin'), () =>
        readRequest(id, key), 'bu-subtle');
      toggle.id = key + '-source';
      toggle.setAttribute('aria-expanded', String(shown));
      if (!shown) return;
      const orig = requests.get(id);
      if (!orig || orig.missing) {
        el(parent, 'p', 'bu-note', uiText('building.taskNotHere'));
      } else if (orig.reading) {
        el(parent, 'p', 'bu-meta', uiText('building.taskReading'));
      } else {
        const task = orig.task;
        const box = el(parent, 'section', 'bu-task-original');
        el(box, 'p', 'bu-label', uiText('building.taskOrigin') + ' · ' + date(task.createdAt));
        el(box, 'h4', '', task.title);
        el(box, 'p', 'bu-long', task.text);
        el(box, 'p', 'bu-note', uiText('building.taskSupplement'));
        const row = el(box, 'div', 'bu-actions');
        button(row, uiText('building.taskFollowBoth'), () => {
          const record = response();
          record.data.previous = task;
          ctx.openBrief(record);
        }, 'bu-primary').id = key + '-both';
        button(row, uiText('building.taskUseCopy'), () => ctx.openBrief({ type: 'brief', title: task.title, data: { text: task.text } }));
      }
    }
    function invalidateRequests() {
      requestKey = '';
      requests.clear();
      if (isCards()) refresh();
    }
    function detached(parent, key, card) {
      const old = el(parent, 'section', 'bu-card');
      el(old, 'h4', '', uiText('building.reviewDraft', card.title));
      el(old, 'p', 'bu-note', uiText('building.detachedReview'));
      el(old, 'p', 'bu-long', card.summary);
      el(old, 'p', 'bu-callout bu-long', remarks.get(key));
      const row = el(old, 'div', 'bu-actions');
      button(row, uiText('building.reviewEarlier'), () => {
        ctx.save(responseEntry(card, null, remarks.get(key)));
        remarks.delete(key);
        refresh();
      });
      button(row, uiText('building.reviewDismiss'), () => { remarks.delete(key); refresh(); }, 'bu-subtle');
    }
    // An incoming pin can reorder the board while the reader is writing.
    // Associate each field with the exact card version, never a row index.
    const cardVersions = new Map();
    let revision = 0;
    function reply(parent, card) {
      const block = el(parent, 'article', 'bu-card');
      const snapshot = JSON.stringify(card);
      if (!cardVersions.has(snapshot)) cardVersions.set(snapshot, ++revision);
      const key = 'reply-' + cardVersions.get(snapshot);
      const reviewed = dossier.list().find(entry => entry.type === 'response' && entry.data?.reviewed &&
        entry.params?.card === card.id && JSON.stringify(entry.data.card) === JSON.stringify(card));
      const row = el(block, 'div', 'bu-line');
      el(row, 'span', 'bu-label', date(card.createdAt));
      if (reviewed) el(row, 'span', 'bu-badge', uiText('building.reviewedPersonal'));
      el(block, 'h3', '', card.title);
      el(block, 'p', 'bu-mono', card.taskId || uiText('building.noTask'));
      const entry = annotation => responseEntry(card, checks.get(card.runId)?.result, annotation);
      request(block, card, key, entry);
      el(block, 'p', 'bu-long', card.summary);
      if (card.metrics?.length) ctx.stats(block, card.metrics.map(m => [m.label, m.value]));
      if (card.details) el(details(block, uiText('building.detailsExtra'), key + '-more'), 'p', 'bu-long', card.details);
      if (!card.source || !ctx.external(block, card.source)) el(block, 'p', 'bu-meta', card.source || uiText('building.noCardSource'));
      if (card.evidenceStatus) el(block, 'p', 'bu-meta', uiText('building.cardEvidence', card.evidenceStatus));
      if (card.route) ctx.routes.preview(block, card, key);
      if (card.runId) fileCheck(block, card);
      const actions = el(block, 'div', 'bu-actions');
      button(actions, uiText('building.keepReading'), () => ctx.openBrief(entry()), 'bu-primary');
      button(actions, uiText('building.cardNotes'), () => { ctx.save(entry()); ctx.updateScene(); });
      if (reviewed) el(block, 'p', 'bu-callout bu-long', uiText('building.reviewedRecord', reviewed.note));
      const review = details(block, uiText('building.reviewPersonal'), key + '-comment');
      const memo = field(review, key + '-text', uiText('building.reviewHelp'), remarks.get(key) || '', 2400,
        v => { remarks.set(key, v); save.disabled = !v.trim(); }, 3);
      const save = button(review, uiText('building.reviewSave'), () => {
        if (!memo.value.trim()) return;
        ctx.save(entry(memo.value.trim()));
        remarks.delete(key);
        review.open = false;
        ctx.updateScene();
        refresh();
      });
      save.disabled = !memo.value.trim();
    }
    function cards(parent) {
      ctx.returnToDesk(parent);
      el(parent, 'p', 'bu-lead', uiText('building.reviewCards'));
      if (!bridgeConnected()) el(parent, 'p', 'bu-note', uiText('building.offlineTask'));
      else {
        if (ctx.boardWarning()) el(parent, 'p', 'bu-error', uiText('building.boardUnreadable')).setAttribute('role','alert');
        const reload = button(parent, uiText('building.refresh'), async () => {
          reload.disabled = true;
          try {
            await ctx.post('board', { op: 'list' });
            if (isCards()) notify(uiText('building.boardLoaded'));
          } catch {
            if (isCards()) notify(uiText('building.boardIssue'));
          } finally { reload.disabled = false; }
        }, 'bu-subtle');
        reload.id = 'journalReload';
      }
      if (taskId) {
        el(parent, 'p', 'bu-mono', taskId);
        button(parent, uiText('building.showAllCards'), () => { taskId = ''; refresh(false); }, 'bu-subtle');
      }
      const visible = ctx.boardCards().filter(c => !taskId || c.taskId === taskId);
      if (!visible.length && !ctx.boardWarning()) {
        el(parent, 'p', 'bu-note', uiText('building.emptyCards'));
        button(parent, uiText('building.writeBrief'), () => ctx.go('brief'));
      }
      const live = new Set(ctx.boardCards().map(card => JSON.stringify(card)));
      for (const [snapshot, key] of cardVersions) {
        if (live.has(snapshot)) continue;
        const id = 'reply-' + key;
        if (!remarks.get(id)?.trim()) { remarks.delete(id); cardVersions.delete(snapshot); }
        else {
          const card = JSON.parse(snapshot);
          if (!taskId || card.taskId === taskId) detached(parent, id, card);
        }
      }
      ctx.acknowledge(visible.slice(0, limit));
      visible.slice(0, limit).forEach(card => reply(parent, card));
      if (visible.length > limit) button(parent, uiText('building.more'), () => { limit += batch; refresh(); });
    }
    function switchTo(next, data) {
      view = next;
      if (next === 'folders') folders.prepare(data);
      taskId = next === 'cards' && data?.task || '';
      limit = batch;
      refresh(false);
    }
    function render(parent) {
      dossier.sync();
      const reload = button(parent, uiText('building.otherTab'), () => refresh(), 'bu-subtle');
      reload.id = 'journalSync';
      reload.hidden = true;
      tabs(parent, [
        ['entries', uiText('building.allNotes') + ' · ' + dossier.count()],
        ['cards', uiText('building.agentCards') + ' · ' + ctx.boardCards().length],
        ['materials', materials.tab()],
        ['folders', uiText('building.folders')]
      ], view, switchTo);
      if (view === 'folders') folders.render(parent);
      else if (view === 'materials') materials.render(parent);
      else if (view === 'entries') entries(parent);
      else cards(parent);
    }
    return {
      render,
      reportChanged: folders.invalidate, folders: folders.scene,
      projects: {
        list: folders.list, error: folders.error,
        open(id) { view = 'folders'; folders.prepare(id ? { folderId: id } : { drawer: 'active' }); },
        notes() { view = 'entries'; query = ''; limit = batch; }
      },
      linkTask(task) { view = 'folders'; folders.prepare({ task }); },
      reel: () => view === 'materials' && open() ? materials.size() : 0,
      guestCount: materials.guest.count,
      showTray() { materials.guest.open(); view = 'materials'; },
      trayOpen: () => view === 'materials' && materials.guest.expanded(),
      interact({ control, value }) {
        if (control === 'drawer') switchTo('folders', { drawer: value });
        else if (control === 'journalPage') switchTo(value);
        else if (control === 'guest') {
          materials.guest.open();
          switchTo('materials');
        } else if (control === 'projector') {
          if (view === 'materials') materials.projectReel();
          else switchTo('materials');
        } else return false;
        return true;
      },
      cards(id, all = false) { taskId = id; view = 'cards'; limit = all ? Math.max(batch, ctx.boardCards().length) : batch; },
      boardChanged() { if (open()) refresh(); },
      bridgeChanged() { invalidateRequests(); folders.invalidate(); }, tasksChanged: invalidateRequests
    };
  }
  window.ClassroomJournal = Object.freeze({ create, responseEntry });
})();
