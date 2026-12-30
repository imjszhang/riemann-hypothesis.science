/* Watchlists suggest an allowlisted set of public sources. Opening the floor
 * reads at most the local cache. Only an explicit check can access the network. */
(() => {
  'use strict';
  const i18n = window.ClassroomI18n;
  const { t: uiText } = i18n;
  const registry = window.ClassroomSources;
  const labels = {
    'openai-math': () => uiText('building.sourceMath'),
    'openai-history': () => uiText('building.sourceHistory'),
    'lean-community': () => uiText('building.sourceLean'),
    'lean-short': () => uiText('building.sourceShort'),
    'mit-main': () => uiText('building.sourceMit'),
    'mit-short': () => uiText('building.sourceMitShort'),
    clay: () => uiText('building.sourceClay'), arxiv: () => uiText('building.sourceArxiv')
  };
  const name = id => Object.hasOwn(labels, id) ? labels[id]() : id;
  const indicator = ({ ok } = {}) => ok === true ? uiText('building.checkOK')
    : ok === false ? uiText('building.checkFailed') : uiText('building.checkUnknown');
  const difference = signal => signal === 'same' ? uiText('building.sameRead')
    : signal === 'changed' ? uiText('building.differentRead')
    : signal === 'first' ? uiText('building.initialRead') : uiText('building.noRecheck');
  function related(topics) {
    return registry.filter(def => !topics.length || def.topics.some(t => topics.includes(t))).map(def => def.id);
  }
  function watchEntry(archives, topics, selected) {
    const names = archives.topics.filter(t => !topics.length || topics.includes(t.id)).map(t => t.label);
    const ids = new Set(selected);
    const references = registry.filter(s => ids.has(s.id)).map(({ id, url }) => ({ id, title: name(id), url }));
    return {
      type: 'lead', title: uiText('building.watchBrief', names.join(' · ')), source: uiText('building.baseDate', archives.snapshot.asOf),
      summary: uiText('building.watchPrompt', archives.snapshot.asOf), note: uiText('building.publicList'),
      params: { topics, sources: selected, asOf: archives.snapshot.asOf }, data: { references }
    };
  }
  function create(ctx) {
    const { archives, updater, el, button, date, details, notify, bridgeConnected, refresh } = ctx;
    const history = window.ClassroomHistory.create(ctx, {
      name, difference, cached: () => cache, check: ids => getReport(true, ids),
      busy: () => active, loading: () => reporting, reload: () => getReport()
    });
    const review = window.ClassroomReview.create(ctx, name, history.remember, () => cache?.arxiv);
    const watched = () => archives.topics.filter(t => updater.isFollowed(t.id)).map(t => t.id);
    let selection = new Set(related(watched()));
    let cache = null, reporting = false, active = false, issue = '', batchInfo = null;
    let seq = 0, freshness = '', focusSource = '', recovered = 0;
    let lastAttempt = false, selectedNode = -1;
    const observation = id => cache?.observations?.[id];
    const status = id => observation(id)?.latest;
    const evidence = window.ClassroomEvidence.create(ctx, { name, indicator, status });
    const failures = () => registry.filter(s => status(s.id)?.ok === false).map(s => s.id);
    function adopt(data) {
      if (cache?.report && (!data.report || cache.report.generatedAt > data.report.generatedAt)) return;
      cache = data;
      issue = data.warning || '';
      const stamp = data.report?.generatedAt;
      if (!stamp || stamp === freshness) return;
      freshness = stamp;
      const report = data.report;
      // The preview may have been closed for several checks. Reconstruct
      // earlier leads independently so a later failure or a different subset
      // cannot erase them or count them as results of today's check.
      recovered = 0;
      const current = new Set(report.sources.map(s => s.id));
      const known = new Set(['added', 'modified', 'stale'].flatMap(k => report[k].map(item => item.key)));
      const earlier = [];
      const restore = (item, at, compact) => {
        if (!item.key || known.has(item.key) || item.key.startsWith('stale:failed:')) return;
        known.add(item.key);
        earlier.push({ ...item, checkedAt: at, ...(compact ? { why: uiText('building.recoveredLead') } : {}) });
      };
      for (const { id } of registry) {
        if (current.has(id)) continue;
        const obs = data.observations[id];
        for (const item of obs?.items || []) restore(item, obs.latest.checkedAt, false);
      }
      for (const batch of data.history) for (const item of batch.leads || []) restore(item, batch.generatedAt, true);
      earlier.sort((a, b) => a.checkedAt.localeCompare(b.checkedAt));
      for (let i = 0; i < earlier.length; i += 80) {
        const imported = updater.importUpdateFile(JSON.stringify(earlier.slice(i, i + 80)), { origin: 'preview' });
        recovered += imported.added || 0;
      }
      batchInfo = updater.importUpdateFile(JSON.stringify(report), { origin: 'preview' });
      if (!batchInfo.ok) issue = 'import';
    }
    async function getReport(check = false, ids) {
      if (!bridgeConnected() || active || (check && !ids?.length)) return;
      const request = ++seq;
      active = check;
      lastAttempt = true;
      reporting = true;
      issue = '';
      if (check && (ctx.isOpen('radar') || ctx.isOpen('history'))) refresh();
      try {
        const data = await ctx.post('frontier', check
          ? { op: 'check', ids, lang: i18n.locale } : { op: 'latest' }, 16000);
        if (request === seq) adopt(data);
      } catch (err) {
        if (request === seq) issue = err.message;
      } finally {
        if (request === seq) {
          active = reporting = false;
          if (ctx.onFloor(2)) {
            if (ctx.isOpen('radar') || ctx.isOpen('inbox') || ctx.isOpen('history') || evidence.active()) refresh();
            else ctx.updateScene();
          }
        }
      }
    }
    function watch(parent) {
      el(parent, 'p', 'bu-lead', uiText('building.watchLead'));
      const list = el(parent, 'div', 'bu-topics');
      for (const topic of archives.topics) {
        const on = updater.isFollowed(topic.id);
        const choice = button(list, '', () => {
          updater.toggleFollow(topic.id, !on);
          selection = new Set(related(watched()));
          refresh();
        }, 'bu-topic');
        choice.id = 'watch-' + topic.id;
        choice.setAttribute('aria-pressed', String(on));
        el(choice, 'span', '', on ? '✓' : '+').setAttribute('aria-hidden', 'true');
        el(choice, 'b', '', topic.label);
      }
      el(parent, 'p', 'bu-meta', updater.isPersistent() ? uiText('building.watchLocal') : uiText('building.session'));
      const ids = watched(), suggestions = related(ids);
      const actions = el(parent, 'div', 'bu-actions');
      button(actions, uiText('building.watchSources', suggestions.length), () => {
        selection = new Set(suggestions);
        ctx.go('radar');
      }, 'bu-primary').id = 'watchSources';
      button(actions, uiText('building.watchAgent'), () => ctx.openBrief(watchEntry(archives, ids, suggestions)));
      const records = archives.archives.filter(a => !ids.length || a.topics.some(t => ids.includes(t)));
      el(parent, 'h3', '', uiText('building.watchArchive', records.length));
      el(parent, 'p', 'bu-meta', uiText('building.fixedSnapshot', archives.snapshot.asOf));
      if (!ids.length) el(parent, 'p', 'bu-note', uiText('building.watchAll'));
      for (const a of records) {
        const block = el(parent, 'article', 'bu-card');
        el(block, 'p', 'bu-label', a.date + '   ·   ' + window.ClassroomSeminar.code(a.id));
        el(block, 'h3', '', a.title);
        el(block, 'p', '', a.oneLine);
        const updates = archives.updatesFor(a.id);
        if (updates.length) {
          const feed = details(block, uiText('building.archiveCount', updates.length), 'watchHistory-' + a.id);
          for (const u of updates) el(feed, 'p', '', u.date + ' · ' + u.oneLine);
        } else el(block, 'p', 'bu-meta', uiText('building.noArchiveChanges'));
        const links = el(block, 'div', 'bu-actions');
        button(links, uiText('building.compare'), () => ctx.openComparison(a.id));
        button(links, uiText('building.openVolume'), () => ctx.openBook(a.id), 'bu-subtle');
      }
    }
    function radarError(parent) {
      if (!issue) return;
      const message = issue === 'frontier-busy' ? uiText('building.checkBusy')
        : issue === 'frontier-cooldown' ? uiText('building.checkCooldown')
        : issue === 'frontier-not-saved' ? uiText('building.notStored') : uiText('building.reportError');
      el(parent, 'p', 'bu-error', message).setAttribute('role', 'alert');
    }
    function sourceSummary(parent) {
      const report = cache?.report;
      if (!report) return;
      const block = el(parent, 'div', 'bu-card is-tinted');
      block.setAttribute('aria-label', uiText('building.checkStatus'));
      block.setAttribute('role', 'status');
      el(block, 'h4', '', uiText('building.lastReport', date(report.generatedAt)));
      const totals = report.counts;
      el(block, 'p', '', uiText('building.countsRead', totals.sourcesOk, totals.sourcesFailed));
      if (report.snapshotAsOf !== archives.snapshot.asOf) el(block, 'p', 'bu-note', uiText('building.snapshotDiff', report.snapshotAsOf));
      if (batchInfo?.ok) {
        el(block, 'p', 'bu-meta', batchInfo.total
          ? uiText('building.checkDelta', batchInfo.added, batchInfo.duplicates) : uiText('building.checkEmpty'));
      }
      if (recovered) el(block, 'p', 'bu-meta', uiText('building.recoveredBatch', recovered));
      const row = el(block, 'div', 'bu-actions');
      button(row, uiText('building.quickInbox', updater.pending().length), () => { review.filter(''); ctx.go('inbox'); }, 'bu-primary');
      const failed = failures();
      if (failed.length && bridgeConnected()) {
        const retry = button(row, uiText('building.retryFailed'), () => getReport(true, failed));
        retry.disabled = active;
        retry.id = 'retrySources';
      }
      button(block, uiText('building.historyOpen'), () => ctx.go('history'), 'bu-subtle');
      button(block, uiText('building.digestOpen'), () => ctx.go({ target: 'history', focus: { view: 'digest' } }), 'bu-subtle');
      if (cache.arxiv) button(block, uiText('building.paperFind'), review.showTracked, 'bu-subtle');
      const log = details(block, uiText('building.checkHistory'), 'frontierLog');
      const nStale = report.stale.filter(s => !s.key.startsWith('stale:failed:')).length;
      el(log, 'p', 'bu-label', uiText('building.sourceChanges'));
      el(log, 'p', '', uiText('building.recordCounts', totals.added, totals.modified, nStale));
      button(el(log, 'div', 'bu-actions'), uiText('building.reportSave'), () =>
        ctx.download('frontier-' + report.generatedAt.slice(0, 10) + '.json', JSON.stringify(report, null, 2) + '\n', 'application/json'));
      for (const row of cache.history) {
        const item = el(log, 'div', 'bu-entry');
        el(item, 'strong', '', date(row.generatedAt));
        el(item, 'p', '', uiText('building.countsRead', row.counts.sourcesOk, row.counts.sourcesFailed));
        el(item, 'p', 'bu-meta', row.ids.map(name).join(' · '));
      }
    }
    function sourceRow(parent, def, index, sync) {
      const id = def.id, record = status(id), prior = observation(id)?.lastSuccess;
      const box = el(parent, 'div', 'bu-source');
      const header = el(box, 'div', 'bu-checkrow');
      const label = el(header, 'label');
      const checkbox = el(label, 'input');
      checkbox.type = 'checkbox';
      checkbox.id = 'frontier-' + id;
      checkbox.checked = selection.has(id);
      checkbox.disabled = active;
      checkbox.addEventListener('change', () => {
        if (checkbox.checked) selection.add(id); else selection.delete(id);
        sync();
      });
      el(label, 'span', 'bu-index', '0' + (index + 1));
      el(label, 'span', '', name(id));
      const cls = !record ? 'is-unchecked' : record.ok ? 'is-good' : 'is-bad';
      el(header, 'span', 'bu-read ' + cls, indicator(record));
      const summary = record ? uiText('building.lastAttempt', date(record.checkedAt)) : uiText('building.checkedSignal');
      const row = details(box, summary, 'signal-' + id);
      if (record?.ok === false) {
        el(row, 'p', 'bu-error', record.error);
        el(row, 'p', '', uiText('building.readFailure'));
        if (prior) el(row, 'p', '', uiText('building.lastGood', date(prior.checkedAt)));
      }
      if (record) {
        el(row, 'p', 'bu-meta', uiText('building.sincePrior') + ' · ' + difference(record.comparison));
        if (record.previousCheckedAt && record.ok) el(row, 'p', 'bu-meta', date(record.previousCheckedAt));
      }
      if (prior?.observedDate) el(row, 'p', '', uiText('building.seeOriginalTime', prior.observedDate));
      if (prior?.observed) el(row, 'p', 'bu-mono', uiText('building.newHead') + ' · ' + prior.observed);
      el(row, 'p', 'bu-meta bu-mono', new URL(def.url).hostname);
      const menu = el(row, 'div', 'bu-actions');
      ctx.external(menu, def.url, record?.ok === false ? uiText('building.quickFailed') : uiText('building.rawEndpoint'));
      if (prior?.referenceUrl) ctx.external(menu, prior.referenceUrl, uiText('building.openOriginalCommit'));
      if (updater.pending().some(p => p.sourceId === id)) button(menu, uiText('building.reviewSource'), () => {
        review.filter(id); ctx.go('inbox');
      });
    }
    function radar(parent) {
      const online = bridgeConnected();
      el(parent, 'p', 'bu-lead', uiText('building.sourceLead'));
      el(parent, 'p', 'bu-meta', uiText('building.baseDate', archives.snapshot.asOf) + ' · ' + uiText('building.sourceLegend'));
      if (!online) el(parent, 'p', 'bu-note', uiText('building.notConnected'));
      const actionRow = el(parent, 'div', 'bu-actions');
      const run = button(actionRow, '', () => getReport(true, [...selection]), 'bu-primary');
      run.id = 'checkSources';
      run.hidden = !online;
      const reload = button(actionRow, reporting && !active ? uiText('building.loading') : uiText('building.readLast'), () => {
        reload.disabled = true; getReport();
      });
      reload.disabled = reporting;
      reload.hidden = !online;
      const agent = button(actionRow, uiText('building.watchAgent'), () => ctx.openBrief(watchEntry(archives, watched(), [...selection])));
      if (active) {
        const pending = el(parent, 'p', 'bu-callout bu-working', uiText('building.checking'));
        pending.setAttribute('role', 'status');
      }
      radarError(parent);
      sourceSummary(parent);
      const line = el(parent, 'div', 'bu-line');
      el(line, 'h3', '', uiText('building.sourceControls'));
      const toggle = button(line, '', () => {
        selection = new Set(selection.size === registry.length ? [] : registry.map(d => d.id));
        refresh();
      }, 'bu-subtle');
      toggle.id = 'toggleSources';
      toggle.disabled = active;
      const list = el(parent, 'div', 'bu-source-list');
      registry.forEach((def, i) => sourceRow(list, def, i, sync));
      if (focusSource) {
        const id = focusSource;
        const row = list.querySelector('#signal-' + id);
        row.open = true;
        focusSource = '';
        requestAnimationFrame(() => { if (row.isConnected) row.scrollIntoView({ block: 'center' }); });
      }
      el(parent, 'p', 'bu-meta', uiText('building.publicList'));
      el(parent, 'p', 'bu-meta', uiText('building.differentTip'));
      const fallback = details(parent, uiText('building.offlineWays'), 'frontierOffline');
      if (!online) fallback.open = true;
      el(fallback, 'p', 'bu-meta', uiText('building.localOnly'));
      const command = el(fallback, 'pre');
      const commandRow = el(fallback, 'div', 'bu-actions');
      const copy = button(commandRow, uiText('building.copyCheck'), () => ctx.copy(command.textContent, uiText('building.checkCopied')));
      button(commandRow, uiText('building.agentJson'), () => ctx.copy(updater.frontierTaskPrompt()));
      review.importer(parent);
      function sync() {
        toggle.textContent = selection.size === registry.length ? uiText('building.chooseNone') : uiText('building.chooseAll');
        run.textContent = active ? uiText('building.checking') : uiText('building.onlineCheck', selection.size);
        agent.disabled = copy.disabled = !selection.size;
        run.disabled = active || !selection.size;
        command.hidden = !selection.size;
        command.textContent = 'node scripts/update-research.mjs --only ' + [...selection].join(',') + ' --lang ' + i18n.locale;
        ctx.changed();
      }
      sync();
    }
    window.addEventListener('storage', event => {
      if (!updater.observes(event.key) || !updater.sync() || !ctx.onFloor(2)) return;
      if ((ctx.isOpen('inbox') || ctx.isOpen('watch') || ctx.isOpen('radar')) &&
          !document.activeElement?.matches('input,textarea,select')) refresh();
      else ctx.updateScene();
    });
    function render(id, parent) {
      updater.sync();
      if (id === 'watch') evidence.render(parent, watch);
      else if (id === 'radar') radar(parent);
      else if (id === 'history') { radarError(parent); history.render(parent); }
      else review.render(parent);
    }
    // The same data is needed when WebGL is unavailable and no scene
    // requests a texture. Only local cache reads happen on entry.
    function onEnter() {
      if (!lastAttempt && bridgeConnected()) getReport();
    }
    function scene() {
      return {
        ...history.scene(), ...review.scene(), selectedNode, dial: evidence.scene(),
        following: watched().length, pending: updater.pending().length, checked: cache?.report?.generatedAt || '',
        sources: registry.map(s => status(s.id)?.ok ?? null),
        sourceLabels: registry.map(s => name(s.id) + ' · ' + indicator(status(s.id)))
      };
    }
    function state() {
      // Do not include topic choices, pasted text or notebook data in shared state.
      return {
        ...(ctx.isOpen('watch') ? evidence.current() : {}),
        ...(ctx.isOpen('inbox') ? review.current() : {}),
        ...(ctx.isOpen('history') ? history.current() : {}),
        snapshotAsOf: archives.snapshot.asOf, checkedAt: cache?.report?.generatedAt || null,
        checking: active, pending: updater.pending().length, followed: watched().length,
        sources: registry.map(s => ({ id: s.id, ok: status(s.id)?.ok ?? null, checkedAt: status(s.id)?.checkedAt || null }))
      };
    }
    function bridgeChanged() {
      lastAttempt = false;
      if (!bridgeConnected()) {
        seq++;
        active = reporting = false;
      }
      if (ctx.onFloor(2)) {
        onEnter();
        if (ctx.isOpen('radar') || ctx.isOpen('inbox') || ctx.isOpen('history') || evidence.active()) refresh();
        else ctx.updateScene();
      }
    }
    function interact(action) {
      if (ctx.isOpen('watch') && evidence.interact(action)) return true;
      if (action.control === 'tray') { review.turn(action.value); return true; }
      if (action.control === 'historyEdition') { history.turnPage(); return true; }
      if (action.control === 'historyRow' && registry[action.value]) { history.select(action.value, action.column); return true; }
      if (action.control === 'historyStep') { history.step(action.value); return true; }
      if (action.control !== 'source' || !registry[action.value]) return false;
      selectedNode = action.value;
      focusSource = registry[action.value].id;
      refresh();
      return true;
    }
    return {
      render, scene, state, interact, onEnter, bridgeChanged,
      tipMaterial(id) {
        // Only add the citation or edition in view. Topic and source
        // selections have a separate, explicit draft button.
        if (id === 'inbox') return review.material();
        if (id === 'watch') return evidence.material();
        if (id === 'history') return history.material();
        return null;
      },
      stageSources(ids) {
        selection = new Set(ids.filter(id => registry.some(s => s.id === id)));
        focusSource = '';
        ctx.go('radar');
      },
      localEdition(issue, data) {
        if (data) adopt(data);
        history.localEdition(issue);
        ctx.go('history');
      },
      localHistory(id, data) {
        if (data) adopt(data);
        history.useLocal();
        ctx.go({ target: 'history', focus: { source: id } });
      },
      locate(id, focus) {
        if (id === 'watch') return evidence.locate(focus);
        if (id === 'inbox') return review.locate(focus);
        const ok = history.locate(focus);
        // A companion might have just checked a source from another page.
        // Refresh the cache only, never initiate a new check on navigation.
        if (ok && (focus.at || focus.since || focus.until) && !reporting) lastAttempt = false;
        return ok;
      },
      reportChanged() {
        if (active) return;
        if (ctx.onFloor(2)) getReport();
        else lastAttempt = false;
      }
    };
  }
  window.ClassroomFrontier = Object.freeze({ create, name, related, watchEntry });
})();
