/* A local handoff has three independent steps. Drafts are tab-local. Only a
 * deliberate share writes a task. A reply is a separate, attributed card. */
(() => {
  'use strict';
  const i18n = window.ClassroomI18n;
  const { t: uiText } = i18n;
  const maxText = 16000, maxTitle = 180;
  function taskText(item, question = '') {
    if (!item) return '';
    if (item.type === 'brief' && typeof item.data?.text === 'string') return item.data.text;
    const ask = item.type === 'comparison' ? uiText('building.askCompare')
      : item.type === 'reading' ? uiText('building.shelfRequest')
      : item.type === 'result' && item.params?.figures?.length ? uiText('building.platePrompt')
      : item.type === 'result' ? uiText('building.auditRequest')
      : item.type === 'chart' && item.params?.grid === 'zeta-65-v1' ? uiText('building.terrainDesign')
      : item.type === 'plan' || item.type === 'chart' ? uiText('building.askExperiment')
      : item.type === 'lead' && item.params?.paper ? uiText('building.preprintPrompt')
      : item.type === 'lead' && item.params?.claim ? uiText('building.claimAsk')
      : item.type === 'lead' ? uiText('building.askLead')
      : item.type === 'response' ? uiText('building.askAgain') : uiText('building.askNote');
    const prior = item.type === 'response' && item.data?.previous;
    const note = [item.title, item.source, item.summary, item.note];
    if (item.archiveId) note.push([item.archiveId, item.archiveVersion].filter(Boolean).join(' · '));
    if (item.params) note.push(uiText('building.promptParams') + ' · ' + JSON.stringify(item.params));
    if (['comparison', 'lead', 'reading'].includes(item.type)) {
      for (const ref of item.data?.references || []) {
        note.push([ref.id, ref.title, ref.version, ref.url].filter(Boolean).join(' · '));
      }
    }
    const lines = [question || (prior ? uiText('building.taskFollowRole') : ask), '', uiText('building.promptMaterials'), ''];
    if (prior) {
      lines.push(uiText('building.taskOrigin'));
      for (const field of [prior.title, prior.createdAt, prior.text]) {
        for (const line of String(field).split(/\r\n?|\n|\u2028|\u2029/)) lines.push('> ' + line);
      }
      lines.push('', uiText('building.taskReplyText'));
    }
    const observation = item.type === 'plan' ? item.data?.observation : null;
    if (observation) note.push(observation.source, observation.summary, observation.note);
    for (const text of note.filter(Boolean)) {
      for (const line of String(text).split(/\r\n?|\n|\u2028|\u2029/)) lines.push('> ' + line);
    }
    if (item.type === 'result' && item.params?.figures?.length) {
      lines.push('', uiText('building.plateRetrieve'));
    }
    // Reconstruct the command from an allowlisted plan, never a pasted line.
    if (item.type === 'plan' && item.data?.script && item.params) {
      try {
        const plan = window.ClassroomLaboratory.experiment(item.data.script, item.params);
        if (plan.command) lines.push('', uiText('building.promptCommand'), '', plan.command);
      } catch { /* Unknown scripts stay as plain notes. */ }
    }
    lines.push('', uiText('building.promptLimits'), '', uiText('building.promptAnswer'));
    return lines.join('\n');
  }
  function create(ctx, showCards, linkTask) {
    const { el, button, post, date, field, details, copy, notify, refresh, bridgeConnected } = ctx;
    const connect = window.ClassroomConnect.create(ctx);
    const drafts = [], contents = new Map();
    let page = 'write', current = null, pending = false;
    let list, loading = false, unreadable = 0, error = '', detail = '', removing = '';
    let generation = 0, reading = 0;
    let showing = '', query = '', filter = 'all';
    const isOpen = () => ctx.isOpen('brief');
    const watching = () => isOpen() && page === 'shared';
    function openDraft(entry) {
      const title = entry ? String(entry.title || '').slice(0, maxTitle) : '';
      const text = taskText(entry);
      let match = drafts.find(item => item.title === title && item.text === text);
      if (!match) {
        match = { title, text, number: drafts.length + 1 };
        drafts.push(match);
      }
      page = 'write';
      current = match;
      error = '';
    }
    function receipt(task) {
      // Match the port of the classroom the reader is actually using.
      const command = 'node scripts/classroom-cli.mjs tasks read ' + task.id + ' --bridge-url ' + location.origin;
      return [uiText('building.shareHint', task.id), command,
        ctx.viewer() && uiText('building.linkReceipt', ctx.viewer())].filter(Boolean).join('\n\n');
    }
    function saveDraft(item) {
      if (!item.text.trim() || !item.title.trim()) return;
      const existing = ctx.dossier.list().find(x => x.type === 'brief' && x.title === item.title && x.data?.text === item.text);
      if (existing) {
        notify(ctx.dossier.isPersistent() ? uiText('building.saved') : uiText('building.unsavedSession'));
        return;
      }
      ctx.save({
        type: 'brief', title: item.title, summary: item.text.slice(0, 4000),
        source: uiText('building.brief'), params: { revision: Date.now() }, data: { text: item.text }
      });
      ctx.updateScene();
    }
    function showError(parent) {
      if (!error) return;
      const message = error === 'task-limit' ? uiText('building.tooManyTasks')
        : error === 'no-receipt' ? uiText('building.noReceipt') : uiText('building.taskIssue');
      el(parent, 'p', 'bu-error', message).setAttribute('role', 'alert');
    }
    async function load() {
      if (!bridgeConnected() || !watching()) return;
      const seq = ++generation;
      loading = true;
      try {
        const result = await post('tasks', { op: 'list' });
        if (generation !== seq) return;
        list = result.tasks;
        unreadable = result.unreadable;
        for (const id of contents.keys()) if (!list.some(t => t.id === id)) contents.delete(id);
        for (const draft of drafts) {
          if (draft.shared && !list.some(t => t.id === draft.shared)) {
            draft.attempt = draft.shared = null;
          }
        }
        error = '';
      } catch {
        if (generation === seq) error = 'list';
      } finally {
        if (generation === seq) {
          loading = false;
          if (watching()) refresh();
        }
      }
    }
    async function publish(item, send) {
      if (pending || !bridgeConnected()) return;
      const task = item.attempt || {
        id: 'task-' + crypto.randomUUID(), title: item.title, text: item.text, lang: i18n.locale
      };
      item.attempt = task;
      pending = true;
      send.disabled = true;
      send.textContent = uiText('building.sharing');
      try {
        const result = await post('tasks', { op: 'publish', task });
        if (result.task?.id !== task.id) throw new Error('no-receipt');
        contents.set(task.id, task.text);
        const unchanged = item.attempt?.id === task.id;
        if (unchanged) item.shared = task.id;
        list = [result.task, ...(list || []).filter(t => t.id !== task.id)];
        detail = task.id;
        showing = removing = query = '';
        filter = 'all';
        error = '';
        if (isOpen() && item === current && unchanged) {
          page = 'shared';
          notify(uiText('building.shareDone'));
          load();
        }
      } catch (e) {
        error = e.message === 'task-limit' ? 'task-limit' : 'no-receipt';
      } finally {
        pending = false;
        if (isOpen()) refresh(page !== 'shared');
      }
    }
    function editor(parent) {
      const item = current;
      if (drafts.length > 1) ctx.dropdown(parent, uiText('building.pickDraft'), 'taskDraft',
        drafts.map(d => [d.number, d.number + ' · ' + (d.title || uiText('building.draftMissing'))]),
        item.number, id => { current = drafts[Number(id) - 1]; error = ''; refresh(false); });
      if (!item.title && !item.text) {
        el(parent, 'p', 'bu-lead', uiText('building.briefIntro'));
        const links = el(parent, 'div', 'bu-actions');
        button(links, uiText('building.useSources'), () => ctx.go('compare'));
        button(links, uiText('building.useExperiment'), () => ctx.go('waves'));
        button(links, uiText('building.useFrontier'), () => ctx.go('watch'));
      }
      function edit(key, value) {
        item[key] = value;
        item.attempt = null;
        item.shared = null;
        sync();
      }
      field(parent, 'taskTitle', uiText('building.titleLabel'), item.title, maxTitle, v => edit('title', v))
        .placeholder = uiText('building.blankTitle');
      const text = field(parent, 'taskText', uiText('building.briefText'), item.text, maxText, v => edit('text', v), 9);
      text.placeholder = uiText('building.questionPrompt');
      const length = el(parent, 'p', 'bu-meta');
      const actions = el(parent, 'div', 'bu-actions');
      const fullText = () => item.title + '\n\n' + item.text;
      const copyBtn = button(actions, uiText('building.copyBrief'), () => copy(fullText()), 'bu-primary');
      copyBtn.id = 'taskCopy';
      const saveBtn = button(actions, uiText('building.saveDraft'), () => saveDraft(item));
      saveBtn.id = 'taskSave';
      const downloadBtn = button(actions, uiText('building.exportText'), () => ctx.download('research-brief.txt', fullText()));
      button(actions, uiText('building.newDraft'), () => { openDraft(); refresh(false); }, 'bu-subtle');
      el(parent, 'p', 'bu-meta', uiText('building.keepDraft'));
      if (item.shared) el(parent, 'p', 'bu-note', uiText('building.taskChange'));
      const handoff = el(parent, 'div', 'bu-card is-tinted');
      const online = bridgeConnected() && typeof globalThis.crypto?.randomUUID === 'function';
      el(handoff, 'p', '', online ? uiText('building.shareRules') : uiText('building.offlineTask'));
      const row = el(handoff, 'div', 'bu-actions');
      const send = button(row, '', () => {
        if (item.shared) {
          detail = item.shared;
          showing = removing = query = '';
          filter = 'all';
          page = 'shared';
          refresh(false);
          load();
        } else publish(item, send);
      }, 'bu-primary');
      send.id = 'taskShare';
      send.hidden = !online;
      row.hidden = !online;
      showError(handoff);
      function sync() {
        const empty = !item.text.trim() || !item.title.trim();
        const tooLong = item.text.length > maxText;
        length.textContent = tooLong ? uiText('building.draftLong') : empty ? uiText('building.briefEmpty')
          : item.text.length.toLocaleString(i18n.locale) + ' / ' + maxText.toLocaleString(i18n.locale);
        send.textContent = item.shared ? uiText('building.sharedAlready')
          : pending ? uiText('building.sharing') : uiText('building.shareLocal');
        send.disabled = pending || empty || tooLong;
        copyBtn.disabled = saveBtn.disabled = downloadBtn.disabled = empty;
      }
      sync();
    }
    async function view(task) {
      const seq = ++reading;
      detail = task.id;
      showing = showing === task.id ? '' : task.id;
      removing = error = '';
      if (showing && !contents.has(task.id)) {
        refresh();
        try {
          const response = await post('tasks', { op: 'read', id: task.id });
          if (seq !== reading || !list?.some(row => row.id === task.id)) return;
          if (response.task.id !== task.id) throw new Error('task-mismatch');
          contents.set(task.id, response.task.text);
        } catch { if (seq === reading) { error = 'read'; showing = ''; } }
      }
      if (watching() && seq === reading) refresh();
    }
    async function withdraw(task, control) {
      control.disabled = true;
      try {
        const receipt = await post('tasks', { op: 'withdraw', id: task.id });
        if (receipt.withdrawn !== task.id) throw new Error('withdrawal');
        list = (list || []).filter(v => v.id !== task.id);
        contents.delete(task.id);
        for (const item of drafts) if (item.shared === task.id) {
          item.attempt = item.shared = null;
        }
        if (watching()) notify(uiText('building.withdrawn'));
        error = '';
      } catch { error = 'withdrawal'; }
      removing = '';
      if (watching()) refresh();
    }
    function shared(parent) {
      if (!bridgeConnected()) {
        el(parent, 'p', 'bu-note', uiText('building.offlineTask'));
        return;
      }
      if (!list && !loading && !error) load();
      const top = el(parent, 'div', 'bu-line');
      button(top, uiText('building.backDraft'), () => { page = 'write'; refresh(false); }, 'bu-subtle');
      const refreshBtn = button(top, loading ? uiText('building.loading') : uiText('building.refresh'), () => {
        load(); refreshBtn.disabled = true;
      });
      refreshBtn.disabled = loading;
      if (unreadable) el(parent, 'p', 'bu-error', uiText('building.missingTasks', unreadable));
      showError(parent);
      if (list?.length === 0) el(parent, 'p', 'bu-note', uiText('building.nothingShared'));
      if (!list?.length) return;
      const counts = new Map();
      for (const card of ctx.boardCards()) {
        if (card.taskId) counts.set(card.taskId, (counts.get(card.taskId) || 0) + 1);
      }
      if (list.length > 1 || query || filter !== 'all') {
        const fields = el(parent, 'div', 'bu-task-search');
        field(fields, 'taskSearch', uiText('building.taskSearch'), query, 180, value => {
          query = value; drawList();
        }).type = 'search';
        ctx.dropdown(fields, uiText('building.taskData'), 'taskFilter', [
          ['all', uiText('building.taskAll')], ['waiting', uiText('building.taskWaitingOnly')], ['answered', uiText('building.taskReplies')]
        ], filter, value => { filter = value; drawList(); });
      }
      const target = el(parent, 'div');
      function drawList() {
        const matches = list.filter(task => i18n.matchesSearch(query, task.title, task.id) &&
          (filter === 'all' || counts.has(task.id) === (filter === 'answered')));
        target.replaceChildren();
        if (!matches.length) el(target, 'p', 'bu-meta', uiText('building.nothingFound'));
        else if (matches.length < list.length) el(target, 'p', 'bu-meta', uiText('building.taskCount', matches.length, list.length));
        for (const task of matches) taskRow(target, task, counts.get(task.id) || 0);
      }
      drawList();
    }
    function taskRow(parent, task, count) {
      const section = el(parent, 'section', 'bu-card');
      section.dataset.taskId = task.id;
      const row = el(section, 'div', 'bu-line');
      el(row, 'span', 'bu-badge', count ? uiText('building.responses', count) : uiText('building.taskWaiting'));
      el(row, 'small', 'bu-meta', date(task.createdAt));
      el(section, 'h3', '', task.title);
      el(section, 'p', 'bu-mono', task.id);
      const actions = el(section, 'div', 'bu-actions');
      if (count) button(actions, uiText('building.seeResponse'), () => showCards(task.id), 'bu-primary');
      button(actions, uiText('building.copyRead'), () => copy(receipt(task)));
      button(actions, uiText('building.folderLinkTask'), () => linkTask(task.id)).dataset.linkTask = task.id;
      const toggle = button(actions, showing === task.id ? uiText('building.taskHide') : uiText('building.viewRequest'), () => view(task), 'bu-subtle');
      toggle.id = 'taskView-' + task.id;
      toggle.setAttribute('aria-expanded', String(showing === task.id));
      if (showing === task.id && !contents.has(task.id)) el(section, 'p', 'bu-meta', uiText('building.taskReading'));
      if (detail === task.id && contents.has(task.id)) {
        const text = contents.get(task.id);
        if (showing === task.id) {
          const full = el(section, 'div', 'bu-task-original');
          el(full, 'h4', '', uiText('building.briefText'));
          el(full, 'p', 'bu-long', text);
          const actions = el(full, 'div', 'bu-actions');
          button(actions, uiText('building.readToDraft'), () => {
            openDraft({ type: 'brief', title: task.title, data: { text } });
            refresh(false);
          });
        }
        el(section, 'h4', '', uiText('building.taskReceipt'));
        el(section, 'p', 'bu-meta', uiText('building.readShared'));
        el(section, 'pre', '', receipt(task));
      }
      const controls = el(section, 'div', 'bu-actions');
      if (removing === task.id) {
        el(controls, 'p', '', uiText('building.withdrawInfo'));
        const ok = button(controls, uiText('building.confirmWithdraw'), () => withdraw(task, ok), 'bu-btn bu-danger');
        button(controls, uiText('building.cancel'), () => { removing = ''; refresh(); });
      } else button(controls, uiText('building.removeRequest'), () => { removing = task.id; refresh(); }, 'bu-subtle');
    }
    function render(parent) {
      if (!current) openDraft();
      ctx.tabs(parent, [['write', uiText('building.writeBrief')], ['shared', uiText('building.sharedBriefs')],
        ['connect', uiText('building.connect')]], page, next => {
        page = next;
        if (watching()) { error = ''; load(); }
        refresh(false);
      });
      if (page === 'shared') shared(parent);
      else if (page === 'connect') connect.render(parent, () => { page = 'write'; refresh(false); });
      else editor(parent);
    }
    function bridgeChanged() {
      generation++;
      reading++;
      loading = false;
      if (!bridgeConnected()) { list = null; contents.clear(); showing = detail = ''; }
      error = '';
      if (isOpen()) refresh();
    }
    return {
      render, draft: openDraft, bridgeChanged,
      locate(view) { if (!current) openDraft(); page = view; return true; },
      interact(action) {
        if (action.control !== 'contact') return false;
        page = page === 'connect' ? 'write' : 'connect';
        refresh(false);
        return true;
      },
      tasksChanged: () => { if (watching() && !pending) load(); else list = null; },
      boardChanged: () => { if (watching()) refresh(); },
      state: () => ({ view: page })
    };
  }
  window.ClassroomBrief = Object.freeze({ create, taskText });
})();
