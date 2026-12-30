/* Local review only. A change in metadata, an unavailable source and a
 * verified result have different meanings. Never promote a lead to the archive. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  function leadEntry(item) {
    const reference = { id: item.sourceId || item.key, url: item.sourceUrl, title: item.sourceTitle, version: item.version };
    return {
      type: 'lead', title: item.title, source: item.sourceUrl || item.sourceTitle || uiText('building.noCardSource'),
      summary: [item.oneLine, item.why].filter(Boolean).join('\n'),
      params: { key: item.key, origin: item.origin, date: item.date, version: item.version, checkedAt: item.checkedAt },
      note: [uiText('building.leadChecks'), item.assumptionCue ? uiText('building.condition') : ''].filter(Boolean).join('\n'),
      archiveId: item.archiveId,
      data: { references: [reference], authors: item.authors, bucket: item.bucket, reviewRequired: true }
    };
  }
  function create(ctx, sourceName, rememberReport, recent) {
    const { updater, archives, el, button, date, details, tabs, field, refresh, notify } = ctx;
    let view = 'pending', query = '', sourceId = '', limit = 8;
    let pasted = '', importing = false, receipt = null;
    function showTracked() {
      filter('');
      view = 'papers';
      if (ctx.isOpen('inbox')) refresh(false);
      else ctx.go('inbox');
    }
    const papers = window.ClassroomPapers.create(ctx, recent, showTracked, () => { filter('arxiv'); refresh(false); });
    function readText(text) {
      if (typeof text !== 'string' || new Blob([text]).size > 512 * 1024) return { ok: false };
      const value = text.replace(/^\uFEFF/, '');
      const imported = updater.importUpdateFile(value, { origin: 'file' });
      if (imported.ok) {
        const parsed = JSON.parse(value);
        imported.logged = rememberReport?.(parsed);
        papers.remember(parsed);
      }
      return imported;
    }
    function importer(parent) {
      const box = details(parent, uiText('building.inspectOffline'), 'frontierImport');
      el(box, 'p', 'bu-meta', uiText('building.importRules'));
      const input = el(box, 'label', 'bu-field');
      el(input, 'span', '', uiText('building.pickJson'));
      const file = el(input, 'input');
      file.id = 'frontierFile';
      file.type = 'file';
      file.accept = '.json,application/json';
      file.disabled = importing;
      file.addEventListener('change', async () => {
        const chosen = file.files[0];
        if (!chosen || importing) return;
        importing = file.disabled = submit.disabled = true;
        try { receipt = chosen.size > 512 * 1024 ? { ok: false } : readText(await chosen.text()); }
        catch { receipt = { ok: false }; }
        finally { importing = false; completed(); }
      });
      const paste = field(box, 'frontierJson', uiText('building.pasteJson'), pasted, 524288,
        v => { pasted = v; submit.disabled = !v.trim() || importing; }, 3);
      paste.spellcheck = false;
      const row = el(box, 'div', 'bu-actions');
      const submit = button(row, uiText('building.importNow'), () => {
        receipt = readText(pasted);
        if (receipt.ok && !receipt.errors.length) pasted = '';
        completed();
      });
      submit.id = 'frontierImportSubmit';
      submit.disabled = !pasted.trim() || importing;
      const download = button(row, uiText('building.exportLeads'), () =>
        ctx.download('pending-leads.json', updater.exportPending(), 'application/json'));
      download.disabled = !updater.pending().length;
      if (receipt) {
        const status = el(box, 'p', receipt.ok ? 'bu-status' : 'bu-error',
          receipt.ok ? uiText('building.importResult', receipt.added, receipt.duplicates,
            receipt.total - receipt.added - receipt.duplicates) : uiText('building.importParse'));
        status.setAttribute('role', 'status');
        for (const error of receipt.errors || []) el(box, 'p', 'bu-error', error);
        if (receipt.logged) button(box, uiText('building.fileHistory'), () => ctx.go('history'), 'bu-subtle');
        if (receipt.ok && updater.pending().length) {
          button(box, uiText('building.quickInbox', updater.pending().length), () => {
            filter(''); ctx.go('inbox');
          }, 'bu-subtle');
        }
      }
      function completed() {
        if (ctx.isOpen('inbox') || ctx.isOpen('radar')) refresh();
        else if (ctx.onFloor(2)) ctx.updateScene();
      }
    }
    function lead(parent, item) {
      const card = el(parent, 'article', 'bu-card');
      const label = item.bucket === 'added' ? uiText('building.kindAdd') : item.bucket === 'modified'
        ? uiText('building.kindRev') : item.bucket === 'stale' ? uiText('building.kindStale') : uiText('building.kindImported');
      const line = el(card, 'div', 'bu-line');
      el(line, 'span', 'bu-badge' + (item.bucket === 'stale' ? ' bu-warn' : ''), label);
      el(line, 'span', 'bu-meta', item.date || uiText('building.unknownWhen'));
      // Present plain one-letter inline math without exposing raw delimiters.
      // Preserve the full imported title in the record and handoff.
      const title = item.title.replace(/\$([a-zA-Z])\$/g, '$1');
      el(card, 'h3', '', title);
      const origin = item.origin === 'preview' ? uiText('building.liveLead') : uiText('building.imported');
      const from = [origin, sourceName(item.sourceId), item.version].filter(Boolean);
      el(card, 'p', 'bu-meta', from.join(' · '));
      if (item.authors?.length) el(card, 'p', '', item.authors.join(' · '));
      const repeatedTitle = item.sourceId === 'arxiv' && item.oneLine.includes(item.title.replace(/^arXiv:\S+\s+/, ''));
      if (!repeatedTitle && item.oneLine !== item.title) el(card, 'p', '', item.oneLine);
      if (item.assumptionCue) el(card, 'p', 'bu-callout', uiText('building.condition'));
      if (item.why) el(details(card, uiText('building.leadDetails'), 'lead-why-' + item.id), 'p', 'bu-long', item.why);
      if (item.checkedAt) el(card, 'p', 'bu-meta', uiText('building.timeObserved', date(item.checkedAt)));
      if (item.sourceUrl) {
        const link = ctx.external(el(card, 'div', 'bu-actions'), item.sourceUrl);
        if (link) link.textContent = new URL(link.href).hostname + ' ↗';
        if (item.origin !== 'preview') el(card, 'p', 'bu-meta', uiText('building.manualReview'));
      }
      if (item.reviewStatus === 'pending') el(card, 'p', 'bu-meta', uiText('building.unverifiedLead'));
      else el(card, 'p', 'bu-status', (item.reviewStatus === 'noted' ? uiText('building.noted') : uiText('building.shelved'))
        + ' · ' + date(item.reviewedAt));
      const actions = el(card, 'div', 'bu-actions');
      button(actions, uiText('building.askVerify'), () => ctx.openBrief(leadEntry(item)), 'bu-primary');
      papers.addButton(actions, item.sourceUrl);
      const transfer = next => {
        const moved = updater.setReview(item.id, next, item);
        refresh();
        if (!moved) notify(uiText('building.otherReview'));
        else if (!updater.isPersistent()) notify(uiText('building.session'));
      };
      if (item.reviewStatus === 'pending') {
        button(actions, uiText('building.save'), () => {
          if (ctx.save(leadEntry(item))) transfer('noted');
        });
        button(actions, uiText('building.setAside'), () => transfer('shelved'), 'bu-subtle');
      } else button(actions, uiText('building.putBack'), () => transfer('pending'));
      const info = details(card, uiText('building.leadTracking'), 'lead-' + item.id);
      el(info, 'p', '', uiText('building.leadChecks'));
      el(info, 'p', 'bu-mono', item.sourceUrl || item.sourceTitle);
      button(el(info, 'div', 'bu-actions'), uiText('building.copyWatch'), () =>
        ctx.copy([item.title, item.sourceTitle, item.sourceUrl, item.oneLine].filter(Boolean).join('\n'), uiText('building.copiedWatch')));
    }
    function archived(parent, update) {
      const card = el(parent, 'article', 'bu-card');
      el(card, 'p', 'bu-label', uiText('building.archivedLead', update.date));
      el(card, 'p', 'bu-long', update.oneLine);
      const extra = details(card, uiText('building.watchEvidence'), 'update-' + update.id);
      el(extra, 'p', '', update.why);
      for (const change of update.changes || []) el(extra, 'p', '', change);
      const links = el(extra, 'div', 'bu-actions');
      for (const id of update.sourceIds) {
        const ref = archives.source(id);
        if (ref) ctx.external(links, ref.url, id.replace(/^src:/, '') + ' ↗');
      }
      const row = el(card, 'div', 'bu-actions');
      button(row, uiText('building.readProof'), () => ctx.openBook(update.archiveId));
      button(row, uiText('building.compare'), () => ctx.openComparison(update.archiveId), 'bu-subtle');
    }
    function filter(id) {
      sourceId = id; query = ''; view = 'pending'; limit = 8;
      papers.desk.locate({});
    }
    function render(parent) {
      const pending = updater.pending(), reviewed = updater.reviewed();
      tabs(parent, [['pending', uiText('building.pendingView') + ' · ' + pending.length],
        ['handled', uiText('building.reviewedView') + ' · ' + reviewed.length],
        ['papers', papers.desk.active() ? uiText('building.preprintPair', Object.keys(papers.desk.current()).length) :
          uiText('building.papers') + ' · ' + papers.count()],
        ['archive', uiText('building.archiveView')]], view, next => { filter(''); view = next; refresh(false); });
      if (view === 'papers') { papers.render(parent); return; }
      if (view === 'archive') {
        el(parent, 'p', 'bu-meta', uiText('building.fixedSnapshot', archives.snapshot.asOf));
        for (const u of [...archives.updates].sort((a, b) => b.date.localeCompare(a.date))) archived(parent, u);
        return;
      }
      el(parent, 'p', 'bu-lead', uiText('building.inboxIntro'));
      if (!updater.isPersistent()) el(parent, 'p', 'bu-note', uiText('building.session'));
      if (sourceId) {
        el(parent, 'span', 'bu-badge', sourceName(sourceId));
        button(parent, uiText('building.clearFilter'), () => { filter(''); refresh(false); }, 'bu-subtle');
      }
      const items = (view === 'pending' ? pending : reviewed).filter(p => !sourceId || p.sourceId === sourceId);
      if (items.length) {
        field(parent, 'frontierSearch', uiText('building.inboxSearch'), query, 140, v => {
          query = v; limit = 8; draw();
        }).type = 'search';
        const list = el(parent, 'div');
        function draw() {
          list.replaceChildren();
          const q = query.trim().toLocaleLowerCase();
          const results = items.filter(p => !q || [p.title, p.oneLine, p.why, p.sourceTitle, p.sourceUrl,
            sourceName(p.sourceId), p.authors?.join(' ')].some(v => v?.toLocaleLowerCase().includes(q)));
          if (!results.length) el(list, 'p', 'bu-note', uiText('building.nothingFound'));
          results.slice(0, limit).forEach(p => lead(list, p));
          if (results.length > limit) button(list, uiText('building.more'), () => { limit += 8; draw(); });
        }
        draw();
      } else {
        el(parent, 'div', 'bu-card is-tinted', view === 'pending' && !sourceId
          ? uiText('building.inboxEmpty') : uiText('building.nothingGrouped'));
        const row = el(parent, 'div', 'bu-actions');
        button(row, uiText('building.readAgain'), () => ctx.go('radar'), 'bu-primary');
        button(row, uiText('building.reviewSuggested'), () => { view = 'archive'; refresh(false); });
        button(row, uiText('building.readTopic'), () => ctx.go('watch'), 'bu-subtle');
      }
      importer(parent);
    }
    return {
      render, filter, importer, showTracked,
      current: () => ({ view, ...(view === 'papers' ? papers.desk.current() : {}) }),
      material: () => view === 'papers' ? papers.desk.material() : null,
      turn(delta) {
        const ids = ['pending', 'handled', 'papers', 'archive'];
        const next = ids[(ids.indexOf(view) + delta + ids.length) % ids.length];
        filter('');
        view = next;
        refresh(false);
      },
      scene() {
        if (view === 'papers' && papers.desk.active()) {
          const trayPapers = Object.values(papers.desk.current());
          return { trayTitle: uiText('building.preprints'), traySize: trayPapers.length, trayPapers };
        }
        const tray = view === 'pending' ? [uiText('building.queueTitle'), updater.pending().length]
          : view === 'handled' ? [uiText('building.reviewedView'), updater.reviewed().length]
          : view === 'papers' ? [uiText('building.papers'), papers.count()]
          : [uiText('building.archiveView'), archives.updates.length];
        return { trayTitle: tray[0], traySize: tray[1] };
      },
      locate(focus) {
        filter('');
        view = focus.view;
        if (view === 'papers') papers.desk.locate(focus);
        return true;
      }
    };
  }
  window.ClassroomReview = Object.freeze({ create, leadEntry });
})();
