/* Source comparison, local Agent handoffs and the reader's notebook share
 * a table. None of these views changes an archived statement or its status. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;

  function code(id) {
    return id.replace(/^archive:/, '').replace(/^oai-family-/, 'Family ')
      .replace(/^alpoge-rh$/, 'Alpöge').replace(/^arxiv-(\d+)-/, 'arXiv:$1.');
  }
  function reference(source) {
    const { id, title, url, author, date, version } = source;
    return { id, title, author, url, date, version };
  }
  function comparisonEntry(archives, a, b) {
    const pair = archives.compare(a, b);
    const records = [pair.a, pair.b];
    const ids = new Set(records.flatMap(item => item.sourceIds));
    const summaries = records.map(item => [
      item.title, [item.id, item.version, item.date].join(' · '), item.statement, item.scope,
      item.sourceIds.join(' · ')
    ].join('\n'));
    return {
      type: 'comparison', title: uiText('building.compareTitle', code(a), code(b)),
      source: uiText('building.baseDate', archives.snapshot.asOf),
      summary: summaries.join('\n\n'), note: uiText('building.versionSources'),
      params: { archives: records.map(item => [item.id, item.version]) },
      data: { references: [...ids].map(id => reference(archives.source(id))) }
    };
  }

  function create(ctx) {
    const { archives, el, button, details, dropdown, tabs, refresh } = ctx;
    let a = 'archive:oai-family-003', b = 'archive:alpoge-rh', tab = 'scope';
    const library = window.ClassroomReading.create(ctx);
    const brief = window.ClassroomBrief.create(ctx,
      task => { journal.cards(task); ctx.go('journal'); },
      task => { journal.linkTask(task); ctx.go('journal'); }
    );
    const journal = window.ClassroomJournal.create(ctx, (left, right) => {
      if (!archives.archive(left) || !archives.archive(right)) return;
      a = left; b = right; tab = 'scope';
      ctx.go('compare');
    });
    function choose(side, id) {
      if (!archives.archive(id)) return;
      if (side === 'a') {
        if (id === b) b = a;
        a = id;
      } else {
        if (id === a) a = b;
        b = id;
      }
    }
    function drawSource(parent, source) {
      const block = el(parent, 'article', 'bu-entry');
      el(block, 'p', 'bu-meta', [source.author, source.date].filter(Boolean).join(' · '));
      el(block, 'h4', '', source.title);
      el(block, 'p', 'bu-mono', source.version || source.id);
      const extra = details(block, uiText('building.detailsSource'), 'ref-' + source.id);
      el(extra, 'p', '', source.id);
      if (source.accessedAt) el(extra, 'p', '', uiText('building.sourceDate', source.accessedAt));
      for (const label of source.evidenceStatus || []) el(extra, 'span', 'bu-badge', archives.EVIDENCE_LABELS[label] || label);
      if (source.url) ctx.external(el(block, 'div', 'bu-actions'), source.url);
    }
    function drawRecord(parent, record, label) {
      const card = el(parent, 'section', 'bu-card');
      el(card, 'p', 'bu-label', label + '   ·   ' + code(record.id));
      el(card, 'h3', '', record.title);
      el(card, 'p', 'bu-meta', record.date + ' · ' + uiText('building.archiveEdition', record.version));
      if (tab === 'scope') {
        el(card, 'h4', '', uiText('archives.claim'));
        el(card, 'p', '', record.statement);
        el(card, 'h4', '', uiText('archives.range'));
        el(card, 'p', '', record.scope);
      }
      if (tab === 'checks') {
        for (const check of record.checks) {
          const row = el(card, 'article', 'bu-entry');
          el(row, 'span', 'bu-badge', archives.CHECK_LABELS[check.status] || check.status);
          el(row, 'h4', '', uiText('building.checkItem', check.who, check.date));
          el(row, 'p', '', check.what);
          const links = el(row, 'div', 'bu-actions');
          for (const id of check.sourceIds || []) {
            const item = archives.source(id);
            if (item) ctx.external(links, item.url, id.replace(/^src:/, '') + ' ↗');
          }
        }
        const open = record.interpretations?.structure?.unverified || [];
        if (open.length) {
          el(card, 'h4', '', uiText('building.unverified'));
          for (const text of open) el(card, 'p', 'bu-note', text);
        }
      }
      if (tab === 'sources') {
        el(card, 'p', 'bu-meta', uiText('building.recordSources', record.sourceIds.length));
        for (const id of record.sourceIds) drawSource(card, archives.source(id));
      }
      const actions = el(card, 'div', 'bu-actions');
      button(actions, uiText('building.openVolume'), () => ctx.openBook(record.id));
      const claim = archives.claims.find(c => c.sourceIds.length && c.sourceIds.every(id => record.sourceIds.includes(id)));
      if (claim) button(actions, uiText('building.claimView'), () =>
        ctx.go({ target: 'claims', focus: { claim: claim.id } })).dataset.claim = claim.id;
      button(actions, uiText('building.copyCitation'), () =>
        ctx.copy(archives.citation(record.id), uiText('building.citationDone')), 'bu-subtle');
    }
    function comparePanel(parent) {
      el(parent, 'p', 'bu-lead', uiText('building.compareLead'));
      const options = archives.archives.map(r => [r.id, code(r.id) + ' · ' + r.title]);
      for (const side of ['a', 'b']) {
        const field = dropdown(parent, side === 'a' ? uiText('building.readingLeft') : uiText('building.readingRight'),
          'compare-' + side, options, side === 'a' ? a : b, id => { choose(side, id); refresh(); });
        field.title = archives.archive(field.value).title;
      }
      const actions = el(parent, 'div', 'bu-actions bu-between');
      button(actions, uiText('building.compareAgents'), () => ctx.openBrief(comparisonEntry(archives, a, b)), 'bu-primary').id = 'pairBrief';
      button(actions, uiText('building.savePair'), () => { ctx.save(comparisonEntry(archives, a, b)); ctx.updateScene(); }).id = 'pairSave';
      button(actions, uiText('building.swap'), () => { [a, b] = [b, a]; refresh(); }, 'bu-subtle');
      tabs(parent, [['scope', uiText('building.compareTab')], ['checks', uiText('building.reviewTab')],
        ['sources', uiText('building.refsTab')]], tab, value => { tab = value; refresh(); });
      el(parent, 'p', 'bu-meta', tab === 'scope' ? uiText('building.distinguish') : tab === 'checks' ?
        uiText('building.checksInfo') : uiText('building.fixedSnapshot', archives.snapshot.asOf));
      drawRecord(parent, archives.archive(a), uiText('building.readingLeft'));
      drawRecord(parent, archives.archive(b), uiText('building.readingRight'));
    }
    function render(id, parent) {
      if (id === 'brief') brief.render(parent);
      else if (id === 'journal') journal.render(parent);
      else if (id === 'library') library.render(parent);
      else comparePanel(parent);
    }
    return {
      render, projects: journal.projects, draft: brief.draft, bookmark: library.bookmark, loadReading: library.load,
      interact(action) {
        if (ctx.isOpen('journal')) return journal.interact(action);
        if (ctx.isOpen('brief')) return brief.interact(action);
        if (ctx.isOpen('compare') && action.control === 'turnArchive') {
          const left = action.value === 'a';
          const volumes = archives.archives.map(v => v.id).filter(id => id !== (left ? b : a));
          const index = volumes.indexOf(left ? a : b);
          choose(action.value, volumes[(index + 1) % volumes.length]);
          refresh(false);
          return true;
        }
        return library.interact(action);
      },
      locate(id, focus) {
        if (id === 'journal' && focus.view === 'guest') { journal.showTray(); return true; }
        if (id === 'brief') return brief.locate(focus.view);
        if (id === 'library') return library.locate(focus.volume);
        if ([focus.left, focus.right].some(key => key && !archives.archive(key))) return false;
        if (focus.left) choose('a', focus.left);
        if (focus.right) choose('b', focus.right);
        tab = focus.view || 'scope';
        return true;
      },
      compare(id, other) {
        choose('a', id);
        if (other && other !== id) choose('b', other);
        tab = 'scope';
      },
      tipMaterial(id) {
        if (id === 'compare') return comparisonEntry(archives, a, b);
        if (id === 'library') return library.tipMaterial();
        return null;
      },
      showReplies(all) { journal.cards('', all); },
      boardChanged() {
        brief.boardChanged();
        journal.boardChanged();
        if (ctx.onFloor(4)) ctx.updateScene();
      },
      bridgeChanged() { brief.bridgeChanged(); journal.bridgeChanged(); },
      tasksChanged() { brief.tasksChanged(); journal.tasksChanged(); },
      reportChanged: journal.reportChanged,
      scene: () => ({
        ...library.scene(), viewer: ctx.viewer(), signalAt: ctx.signalAt(), contacting: ctx.isOpen('brief') && brief.state().view === 'connect',
        reading: [a, b].map(id => ({ code: code(id), date: archives.archive(id).date })),
        notes: ctx.dossier.count(), cards: ctx.boardCards().length, ready: journal.reel(), guests: journal.guestCount(), folders: journal.folders()
      }),
      state(id) {
        if (id === 'compare') return { archives: [a, b], view: tab };
        if (id === 'brief') return brief.state();
        if (id === 'library') return library.state();
        return { notes: ctx.dossier.count(), cards: ctx.boardCards().length,
          ...(id === 'journal' && journal.trayOpen() ? { view: 'guest' } : {}) };
      }
    };
  }
  window.ClassroomSeminar = Object.freeze({ create, comparisonEntry, code });
})();
