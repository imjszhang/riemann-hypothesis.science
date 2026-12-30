/* A private watchlist for specific preprints. Looking at a paper is local.
 * One deliberate request checks the displayed IDs together. This is a
 * metadata log. Missing records never turn into a retraction or a new proof. */
(() => {
  'use strict';
  const { t: uiText, matchesSearch } = window.ClassroomI18n;
  const storageKey = 'rh-paper-versions-v1', maxPapers = 12;
  function parseId(input) {
    if (typeof input !== 'string') return '';
    const m = /^(?:arxiv:\s*|https?:\/\/(?:www\.)?arxiv\.org\/abs\/)?(\d{2}(?:0[1-9]|1[0-2])\.\d{4,5})(?:v[1-9]\d{0,5})?$/i.exec(input.trim());
    return m?.[1] || '';
  }
  function clean(p) {
    const id = parseId(p?.arxivId);
    if (!id || id !== p.arxivId || typeof p.title !== 'string') return null;
    const version = Number.isSafeInteger(p.version) && p.version > 0 ? p.version : null;
    const date = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value) ? value : '';
    const authors = Array.isArray(p.authors) ? p.authors.filter(v => typeof v === 'string').slice(0, 12).map(v => v.slice(0, 120)) : [];
    return {
      arxivId: id, title: p.title.slice(0, 400), version, authors, url: paperUrl(id, version),
      published: date(p.published), updated: date(p.updated), assumptionCue: p.assumptionCue === true,
      authorCount: Number.isSafeInteger(p.authorCount) && p.authorCount > authors.length ? p.authorCount : authors.length
    };
  }
  function paperUrl(id, v) { return 'https://arxiv.org/abs/' + id + (v ? 'v' + v : ''); }
  function compareVersion(previous, current) {
    if (!current?.version) return 'unknown';
    if (!previous?.version) return 'first';
    return current.version > previous.version ? 'newer' : current.version === previous.version ? 'same' : 'older';
  }
  function signalText(status, a, b) {
    switch (status) {
      case 'first': return uiText('building.paperStatusFirst');
      case 'newer': return uiText('building.paperStatusNew', a, b);
      case 'same': return uiText('building.paperStatusSame');
      case 'failed': return uiText('building.paperFailed');
      case 'missing': return uiText('building.paperNotFound');
      case 'older': return uiText('building.paperStatusOlder');
      case 'unknown': return uiText('building.paperStatusUnknown');
      default: return uiText('building.paperStatusWaiting');
    }
  }
  function create(ctx, recent, showTracked, pending) {
    const { archives, date, details, notify, button, el, refresh, updater, bridgeConnected } = ctx;
    const watch = new Map();
    let lane = '', query = '', manual = '', issue = '', busy = false, last = null, batch = 6;
    let removed = null, imported = null, focusId = '', persistent = Boolean(ctx.storage);
    const validTime = input => typeof input === 'string' && input.length <= 35 && Number.isFinite(Date.parse(input));
    const seeds = () => archives.sources.flatMap(source => {
      const id = parseId(source.url);
      if (!id) return [];
      return [clean({
        arxivId: id, title: source.title, version: Number(source.version?.match(/\d{4}\.\d{4,5}v(\d+)/)?.[1]),
        authors: [source.author], published: source.date
      })];
    });
    const desk = window.ClassroomPreprints.create(ctx, { clean, seeds, recent, addButton });
    let lastRaw;
    function restore(raw) {
      const parsed = raw == null ? [] : JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.length > maxPapers) throw new Error('paper-storage');
      const restored = new Map();
      for (const saved of parsed) {
        const id = parseId(saved?.id);
        if (!id || id !== saved?.id || restored.has(id) || !Array.isArray(saved.reads)) throw new Error('invalid-paper');
        const check = p => p?.arxivId === id ? clean(p) : null;
        const row = {
          id, seed: check(saved.seed), best: check(saved.best), earlier: check(saved.earlier), reads: [],
          origin: ['archive', 'recent', 'file'].includes(saved.origin) ? saved.origin : '',
          seedAt: validTime(saved.seedAt) ? saved.seedAt : '', bestAt: validTime(saved.bestAt) ? saved.bestAt : ''
        };
        for (const read of saved.reads.slice(0, 12)) {
          if (!validTime(read?.at)) continue;
          const paper = check(read.paper);
          const fault = ['missing', 'failed'].includes(read.status);
          if (!paper && !fault) continue;
          const before = Number.isSafeInteger(read.before) && read.before > 0 ? read.before : null;
          row.reads.push({ at: read.at, paper, before, status: fault ? read.status : compareVersion({ version: before }, paper) });
        }
        restored.set(id, row);
      }
      watch.clear();
      for (const [id, row] of restored) watch.set(id, row);
    }
    function sync() {
      if (!persistent) return false;
      try {
        const raw = ctx.storage.getItem(storageKey);
        if (raw === lastRaw) return false;
        restore(raw);
        lastRaw = raw;
        last = null;
      } catch { persistent = false; }
      return true;
    }
    sync();
    window.addEventListener('storage', event => {
      if (event.key !== null && event.key !== storageKey) return;
      if (!sync() || !ctx.isOpen('inbox')) return;
      if (!document.activeElement?.matches('input,textarea,select')) refresh();
    });
    function save() {
      if (!persistent) return;
      try {
        lastRaw = JSON.stringify([...watch.values()]);
        ctx.storage.setItem(storageKey, lastRaw);
      } catch { persistent = false; }
    }
    function add(id, source, from = '') {
      if (!parseId(id) || parseId(id) !== id) { issue = 'invalid'; refresh(); return; }
      sync();
      if (!watch.has(id)) {
        if (watch.size >= maxPapers) { notify(uiText('building.paperCapacity')); return; }
        // A pasted link cannot supply a version. Keep the provenance of
        // explicitly chosen metadata separate from subsequent checks.
        const known = seeds().find(row => row.arxivId === id);
        const seed = known || (source?.arxivId === id ? clean(source) : null);
        const origin = known ? 'archive' : seed ? from : '';
        const seedAt = known ? archives.snapshot.asOf : origin === 'recent' ? recent()?.checkedAt : imported?.checkedAt;
        watch.set(id, { id, seed, best: seed, earlier: null, reads: [], origin, seedAt: seed && seedAt || '', bestAt: '' });
        save();
      }
      lane = 'watch'; focusId = id; query = issue = manual = ''; batch = 6; last = null;
      showTracked();
    }
    function remember(report) {
      if (!validTime(report?.generatedAt) || !Array.isArray(report.papers)) return;
      const papers = report.papers.slice(0, 25).map(clean).filter(Boolean);
      if (papers.length) imported = { checkedAt: report.generatedAt, papers };
    }
    function addButton(parent, url, from = 'recent') {
      const id = parseId(url);
      if (!id) return;
      const source = from === 'file' ? imported : recent();
      const record = source?.papers?.find(item => item.arxivId === id);
      button(parent, watch.has(id) ? uiText('building.paperTrackFocus') : uiText('building.paperTrack'),
        () => add(id, record, from), 'bu-subtle').disabled = busy;
    }
    function revision(row, paper, before, checkedAt) {
      const id = row.id, url = paper.url;
      if ([...updater.pending(), ...updater.reviewed()].some(p => p.sourceUrl === url)) return;
      updater.addPending({
        key: 'arxiv-mod:' + id + ':v' + paper.version, sourceId: 'arxiv', type: 'revision', sourceTitle: paper.title,
        date: paper.updated, title: 'arXiv:' + id + ' · ' + signalText('newer', before, paper.version),
        oneLine: paper.title, why: uiText('building.paperNewTip'), sourceUrl: url,
        authors: paper.authors, assumptionCue: paper.assumptionCue, version: 'v' + paper.version,
        checkedAt, evidenceStatus: ['preprint'], bucket: 'modified'
      }, 'preview');
    }
    async function check(ids) {
      if (busy || !bridgeConnected()) return;
      sync();
      // A tab can add IDs while focus is in this panel. Never send a
      // different set from the one printed next to the pressed button.
      if (!ids.length || ids.join() !== [...watch.keys()].join()) {
        refresh();
        notify(uiText('building.paperOther'));
        return;
      }
      issue = '';
      busy = true;
      refresh();
      try {
        const response = await ctx.post('frontier', { op: 'papers', ids, lang: window.ClassroomI18n.locale }, 15500);
        const at = response.generatedAt;
        if (!validTime(at)) throw new Error('invalid-paper-time');
        const papers = response.ok ? response.papers.map(clean).filter(Boolean) : [];
        sync();
        last = { at, success: response.ok, newer: 0, found: papers.length, missing: ids.length - papers.length };
        for (const id of ids) {
          const row = watch.get(id);
          if (!row || (row.reads.length && Date.parse(row.reads[0].at) >= Date.parse(at))) continue;
          const paper = papers.find(p => p.arxivId === id) || null;
          const before = row.best?.version || null;
          const status = !response.ok ? 'failed' : paper ? compareVersion(row.best, paper) : 'missing';
          row.reads.unshift({ at, paper, before, status });
          row.reads.length = Math.min(12, row.reads.length);
          if (status === 'newer') {
            row.earlier = row.best;
            last.newer++;
            revision(row, paper, before, at);
          }
          if (paper && status !== 'older' && (paper.version || !row.best?.version)) {
            row.best = paper;
            row.bestAt = paper.version ? at : '';
          }
        }
        save();
      } catch (error) {
        issue = ['frontier-cooldown', 'frontier-busy'].includes(error.message) ? 'busy' : 'failure';
      } finally {
        busy = false;
        if (ctx.isOpen('inbox')) refresh();
        else if (ctx.onFloor(2)) ctx.updateScene();
      }
    }
    function baseline(row) {
      if (!row?.seedAt) return '';
      if (row.origin === 'archive') return uiText('building.paperArchiveBase', row.seedAt);
      if (row.origin === 'recent') return uiText('building.paperSearchBase', row.seedAt);
      if (row.origin === 'file') return uiText('building.paperImportedBase', row.seedAt);
      return '';
    }
    function compareMetadata(a, b) {
      return a.title === b.title && a.authorCount === b.authorCount && JSON.stringify(a.authors) === JSON.stringify(b.authors)
        ? uiText('building.paperUnchanged') : uiText('building.paperMetadata');
    }
    function comparison(parent, row) {
      const a = row.earlier, b = row.best;
      if (!a?.version || !b?.version || a.version >= b.version) return;
      const log = details(parent, uiText('building.paperCompare', a.version, b.version), 'compare-' + row.id);
      for (const p of [a, b]) {
        const block = el(log, 'div', 'bu-entry');
        el(block, 'h4', '', (p === a ? uiText('building.paperBeforeMeta') : uiText('building.paperAfterMeta')) + ' · v' + p.version);
        el(block, 'p', '', p.title);
        if (p.authors.length) el(block, 'p', 'bu-meta', p.authors.join(' · '));
        if (p.published) el(block, 'p', 'bu-meta', uiText('building.paperDates', p.published, p.updated || '—'));
        ctx.external(block, p.url, uiText('building.paperPinned', p.version));
      }
      el(log, 'p', 'bu-note', compareMetadata(a, b));
    }
    function makeEntry(id, paper, row, origin) {
      const record = row?.reads[0];
      const prior = row?.earlier;
      const describe = item => ({ id: 'arXiv:' + id, title: item?.title, url: item?.url || paperUrl(id),
        version: item?.version && 'v' + item.version, date: item?.updated || item?.published || '' });
      const summary = [paper?.title, paper?.authors.join(' · '), paper?.published && uiText('building.paperDates', paper.published, paper.updated || '—')];
      if (row) summary.push(baseline(row));
      if (row?.bestAt && paper?.version) summary.push(uiText('building.paperSourceAt', paper.version, row.bestAt));
      if (prior && paper) summary.push(compareMetadata(prior, paper));
      if (record) summary.push(uiText('building.paperSeen', record.at), signalText(record.status, record.before, record.paper?.version));
      if (paper?.assumptionCue) summary.push(uiText('building.paperClaim'));
      return {
        type: 'lead', title: uiText('building.paperAskTitle', id), source: origin,
        summary: summary.filter(Boolean).join('\n'), note: uiText('building.paperAction') + ' ' + uiText('building.paperGuide'),
        params: { id, attemptedAt: record?.at, status: record?.status, version: paper?.version,
          versionSeenAt: row?.bestAt || undefined, previousVersion: prior?.version },
        data: { references: [describe(paper), ...(prior ? [describe(prior)] : [])], reviewRequired: true }
      };
    }
    function record(parent, id, paper, row, origin) {
      const block = el(parent, 'article', 'bu-card bu-paper-row');
      block.dataset.paper = id;
      const title = el(block, 'div', 'bu-line');
      el(title, 'span', 'bu-label', uiText('building.paperCard', id));
      if (paper?.version) el(title, 'span', 'bu-badge', 'v' + paper.version);
      if (paper) {
        el(block, 'h3', '', paper.title.replace(/\$([a-zA-Z])\$/g, '$1'));
        if (paper.authors.length) el(block, 'p', 'bu-meta', paper.authors.join(' · '));
        if (paper.authorCount > paper.authors.length) {
          el(block, 'p', 'bu-meta', uiText('building.paperAuthors', paper.authors.length, paper.authorCount));
        }
        if (paper.published) el(block, 'p', 'bu-meta', uiText('building.paperDates', paper.published, paper.updated || '—'));
        if (paper.assumptionCue) el(block, 'p', 'bu-note', uiText('building.paperClaim'));
      }
      if (row) {
        const read = row.reads[0];
        const state = read?.status, caution = ['older', 'missing', 'failed', 'unknown'].includes(state);
        el(block, 'p', caution ? 'bu-note' : 'bu-status', signalText(state, read?.before, read?.paper?.version));
        const originLabel = baseline(row);
        if (originLabel && (!row.bestAt || row.origin === 'file')) el(block, 'p', 'bu-meta', originLabel);
        if (caution && row.bestAt && paper?.version) {
          el(block, 'p', 'bu-meta', uiText('building.paperSourceAt', paper.version, date(row.bestAt)));
        }
        comparison(block, row);
        if (read) {
          const log = details(block, uiText('building.paperUntil', date(read.at)), 'read-' + id);
          el(log, 'h4', '', uiText('building.paperHistory'));
          for (const { at, status, paper: p, before } of row.reads) {
            const item = el(log, 'div', 'bu-entry');
            el(item, 'p', 'bu-mono', at);
            el(item, 'p', '', signalText(status, before, p?.version));
            if (p?.version) ctx.external(item, p.url, uiText('building.paperPinned', p.version));
          }
          if (row.seed?.version) {
            el(log, 'p', 'bu-meta', originLabel || uiText('building.paperBegan'));
            ctx.external(log, row.seed.url, uiText('building.paperPinned', row.seed.version));
          }
        }
      }
      const links = el(block, 'div', 'bu-actions');
      ctx.external(links, paper?.url || paperUrl(id), paper?.version ? uiText('building.paperPinned', paper.version) : uiText('building.original'));
      if (row?.earlier) ctx.external(links, row.earlier.url, uiText('building.paperPrior', row.earlier.version));
      if (!row) addButton(links, paper.url, lane);
      desk.stage(links, id + (paper?.version ? 'v' + paper.version : ''));
      const actions = el(block, 'div', 'bu-actions');
      const entry = () => makeEntry(id, paper, row, origin);
      button(actions, uiText('building.paperAsk'), () => ctx.openBrief(entry()), 'bu-primary');
      button(actions, uiText('building.save'), () => ctx.save(entry()));
      if (row) button(actions, uiText('building.paperStop'), () => {
        sync();
        if (JSON.stringify(watch.get(id)) !== JSON.stringify(row)) {
          refresh(); notify(uiText('building.paperMoved')); return;
        }
        removed = row;
        watch.delete(id);
        query = '';
        last = null;
        save();
        refresh(false);
      }, 'bu-subtle').disabled = busy;
    }
    function watchControls(parent) {
      el(parent, 'h3', '', uiText('building.paperTop') + ' · ' + watch.size + ' / ' + maxPapers);
      if (removed && !watch.has(removed.id) && watch.size < maxPapers) {
        const restore = el(parent, 'div', 'bu-callout');
        el(restore, 'p', '', uiText('building.paperStopped', removed.id));
        button(restore, uiText('building.undo'), () => {
          sync();
          if (watch.has(removed.id) || watch.size >= maxPapers) {
            refresh(); notify(uiText('building.paperMoved')); return;
          }
          watch.set(removed.id, removed); removed = null; save(); refresh();
        }).disabled = busy;
      }
      if (!watch.size) { el(parent, 'p', 'bu-note', uiText('building.paperEmpty')); return; }
      if (bridgeConnected()) {
        el(parent, 'p', 'bu-meta', uiText('building.paperLocked'));
        const ids = [...watch.keys()];
        el(parent, 'p', 'bu-mono', ids.join(' · '));
        const run = button(el(parent, 'div', 'bu-actions'), busy ? uiText('building.checking') : uiText('building.paperCheck', watch.size),
          () => check(ids), 'bu-primary');
        run.disabled = busy;
        run.id = 'paperCheck';
      } else el(parent, 'p', 'bu-note', uiText('building.paperOffline'));
      const cmd = details(parent, uiText('building.paperCmdDetails'), 'paperCommand');
      const command = 'node scripts/classroom-cli.mjs papers ' + [...watch.keys()].join(' ') +
        (bridgeConnected() ? ' --bridge-url ' + location.origin : '');
      el(cmd, 'p', 'bu-meta', uiText('building.paperCopyHint'));
      el(cmd, 'p', 'bu-mono', command);
      button(cmd, uiText('building.paperClipboard'), () => ctx.copy(command)).id = 'paperCopy';
      if (last) {
        const banner = el(parent, 'div', 'bu-callout');
        banner.setAttribute('role', 'status');
        el(banner, 'p', 'bu-meta', uiText('building.paperSeen', date(last.at)));
        el(banner, 'p', '', last.success ? uiText('building.paperChecked', last.found, last.newer, last.missing) : uiText('building.paperFailed'));
        if (last.newer > 0) button(banner, uiText('building.paperPending'), pending);
      }
    }
    function render(parent) {
      sync();
      if (desk.active()) return desk.render(parent);
      const snapshot = recent(), archive = seeds();
      const recentRows = (snapshot?.papers || []).slice(0, 25).map(clean).filter(Boolean);
      const labels = new Map([['watch', uiText('building.paperWatch')], ['recent', uiText('building.paperRecent')],
        ['archive', uiText('building.paperArchives')]]);
      if (imported) labels.set('file', uiText('building.paperFile'));
      if (!lane) lane = watch.size ? 'watch' : recentRows.length ? 'recent' : 'archive';
      el(parent, 'p', 'bu-lead', uiText('building.paperLead'));
      if (!persistent) el(parent, 'p', 'bu-note', uiText('building.session'));
      desk.editor(parent);
      const input = details(parent, uiText('building.paperManual'), 'paperManual');
      const code = ctx.field(input, 'paperId', uiText('building.paperExample'), manual, 100, value => { manual = value; });
      code.placeholder = '2612.41354';
      const submit = button(input, uiText('building.paperAdd'), () => add(parseId(manual)), 'bu-primary');
      submit.id = 'paperAdd';
      submit.disabled = busy;
      code.addEventListener('keydown', event => { if (!event.isComposing && event.key === 'Enter') submit.click(); });
      if (issue === 'invalid') el(input, 'p', 'bu-error', uiText('building.paperInvalid')).setAttribute('role', 'alert');
      ctx.dropdown(parent, uiText('building.paperCatalog'), 'paperLane', [...labels], lane, value => {
        lane = value; query = ''; batch = 6; refresh(false);
      });
      const tracked = lane === 'watch';
      const priority = row => Number(row.id === focusId) + 2 * Number(row.reads[0]?.status === 'newer');
      const papers = tracked ? [...watch.values()].sort((a, b) => priority(b) - priority(a)).map(row => ({ id: row.id, paper: row.best, row })) :
        (lane === 'recent' ? recentRows : lane === 'file' ? imported.papers : archive).map(paper => ({ id: paper.arxivId, paper }));
      const at = lane === 'recent' ? snapshot?.checkedAt : lane === 'file' ? imported.checkedAt : null;
      if (tracked) watchControls(parent);
      if (issue === 'busy' || issue === 'failure') {
        el(parent, 'p', 'bu-error', issue === 'busy' ? uiText('building.paperBusy') : uiText('building.paperFailed'));
      }
      if (lane === 'recent') el(parent, 'p', 'bu-meta', uiText('building.paperWindow'));
      if (lane === 'file') el(parent, 'p', 'bu-note', uiText('building.manualReview'));
      if (lane === 'archive') el(parent, 'p', 'bu-meta', uiText('building.baseDate', archives.snapshot.asOf));
      if (at) el(parent, 'p', 'bu-meta', uiText('building.paperSeen', date(at)));
      if (!papers.length) {
        if (lane === 'recent') {
          el(parent, 'p', 'bu-note', at ? uiText('building.paperRecentEmpty') : uiText('building.paperNoRecent'));
          button(parent, uiText('building.radar'), () => ctx.go('radar'));
        }
        return;
      }
      el(parent, 'p', 'bu-meta', uiText('building.paperGuide'));
      const search = ctx.field(parent, 'paperSearch', uiText('building.paperFilter'), query, 140, value => {
        query = value; batch = 6; draw();
      });
      search.type = 'search';
      const results = el(parent, 'div');
      const origin = [labels.get(lane), at].filter(Boolean).join(' · ');
      function draw() {
        results.replaceChildren();
        const hits = papers.filter(({ id, paper }) => !query || matchesSearch(query, id, paper?.title, paper?.authors));
        el(results, 'p', 'bu-meta', uiText('building.paperCount', Math.min(hits.length, batch), papers.length));
        if (query) button(results, tracked ? uiText('building.paperListClear') : uiText('building.shelfFilterReset'), () => { query = search.value = ''; draw(); }, 'bu-subtle');
        if (!hits.length) el(results, 'p', 'bu-note', uiText('building.nothingFound'));
        for (const { id, paper, row } of hits.slice(0, batch)) record(results, id, paper, row, origin);
        if (hits.length > batch) button(results, uiText('building.more'), () => { batch += 6; draw(); });
      }
      draw();
    }
    return { render, addButton, remember, desk, count: () => watch.size };
  }
  window.ClassroomPapers = Object.freeze({ create, parseId, clean, compareVersion });
})();
