/* One view of the archive's explicit claim → citation edges. A public
 * monitor can be adjacent to a citation, but cannot add an edge, change a
 * status, or turn an author's declaration into independent verification. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const titles = {
    'claim:oai-384-scope': () => ['384', uiText('building.claimTag384')],
    'claim:oai-003-scope': () => ['003', uiText('building.claimTag003')],
    'claim:alpoge-rh': () => [uiText('building.claimDialLean'), uiText('building.claimTagLean')],
    'claim:mit-384-unsupported': () => ['MIT', uiText('building.claimTagMIT')],
    'claim:clay-status': () => ['Clay', uiText('building.claimTagClay')],
    'claim:finite-not-proof': () => [uiText('building.claimDialSample'), uiText('building.claimTagSample')],
    'claim:project-not-run': () => [uiText('building.claimDialProject'), uiText('building.claimTagProject')],
    'claim:arxiv-41354': () => ['41354', uiText('building.claimTagSono')],
    'claim:arxiv-39589': () => ['39589', uiText('building.claimTagConrey')]
  };
  const label = id => titles[id]?.()[1] || id;
  const short = (item, i) => titles[item.id]?.()[0] || String(i + 1);
  const letter = index => String.fromCharCode(65 + index);
  function chips(data, claim) {
    const checked = claim.checkedBy === 'author' ? uiText('building.claimByAuthor')
      : claim.checkedBy === 'external' ? uiText('building.claimByExternal')
      : claim.checkedBy === 'project' ? uiText('building.claimByProject') : claim.checkedBy;
    const flags = claim.evidenceStatus || [];
    const roleInFlags = (claim.checkedBy === 'author' && flags.includes('author-declaration')) ||
      (claim.checkedBy === 'external' && flags.includes('external-check'));
    const executionInFlags = claim.projectExecution === 'not-run' && flags.includes('project-not-run');
    return [!roleInFlags && checked, ...flags.map(key => data.EVIDENCE_LABELS[key] || key),
      !executionInFlags && uiText('building.claimRun', claim.projectExecution)].filter(Boolean);
  }
  function makeEntry(archives, claim, source) {
    if (!claim?.sourceIds.includes(source?.id)) return null;
    const params = {
      claim: claim.id, citation: source.id, anchors: source.anchors, asOf: archives.snapshot.asOf,
      checkedBy: claim.checkedBy, projectExecution: claim.projectExecution
    };
    const references = claim.sourceIds.map(id => {
      const { title, author, url, date, version, anchors } = archives.source(id);
      return { id, title, author, url, date, version, anchors };
    });
    return {
      type: 'lead', title: uiText('building.claimLead', label(claim.id)), source: uiText('building.baseDate', params.asOf),
      summary: [claim.statement, claim.scope, claim.notes, chips(archives, claim).join(' · ')].filter(Boolean).join('\n'),
      note: uiText('building.claimHold', source.title), evidenceStatus: claim.evidenceStatus, params,
      data: { references }
    };
  }
  function create(ctx, monitors) {
    const { archives, el, button, refresh, dropdown, tabs } = ctx;
    const claims = archives.claims.filter(c => c.sourceIds.length && c.sourceIds.every(id => archives.source(id)));
    let view = 'topics', claim = claims[0], citation = claim?.sourceIds[0];
    const active = () => view === 'claims' && ctx.isOpen('watch');
    const current = () => active() ? { view, claim: claim.id, citation } : { view: 'topics' };
    function locate(focus) {
      if (focus.view === 'topics') { view = 'topics'; return true; }
      const selected = focus.claim ? claims.find(item => item.id === focus.claim) : claim;
      if (!selected || (focus.citation && !selected.sourceIds.includes(focus.citation))) return false;
      if (focus.citation || focus.claim) citation = focus.citation || selected.sourceIds[0];
      claim = selected;
      view = 'claims';
      return true;
    }
    function scene() {
      const ticks = claims.map((c, i) => ({ title: label(c.id), short: short(c, i), count: c.sourceIds.length }));
      const nodes = (claim?.sourceIds || []).map((id, i) => ({ letter: letter(i), title: archives.source(id).title }));
      return { active: active(), ticks, nodes, index: claims.indexOf(claim), star: claim?.sourceIds.indexOf(citation) };
    }
    function select(focus, keep = false) {
      if (!locate(focus)) return false;
      refresh(keep);
      return true;
    }
    function reveal() {
      const article = document.getElementById('claimDocument');
      if (!article) return;
      const parent = document.getElementById('buildingContent');
      parent.scrollTop += article.getBoundingClientRect().top - parent.getBoundingClientRect().top - 14;
    }
    function interact({ control, value }) {
      if (control === 'dialExit') return select({ view: 'topics' });
      if (control === 'eyepiece') return select({ view: 'claims' });
      if (control === 'dialClaim' && claims[value]) return select({ claim: claims[value].id });
      if (control === 'dialStar' && claim.sourceIds[value]) {
        select({ citation: claim.sourceIds[value] });
        reveal();
        return true;
      }
      return false;
    }
    function sourceBlock(parent, source) {
      const index = claim.sourceIds.indexOf(citation);
      const nav = el(parent, 'div', 'bu-stars');
      nav.setAttribute('role', 'group');
      nav.setAttribute('aria-label', uiText('building.claimCitations'));
      for (const [i, id] of claim.sourceIds.entries()) {
        const star = button(nav, '', () => {
          select({ citation: id }, true);
          const article = document.getElementById('claimDocument');
          if (article.getBoundingClientRect().top > innerHeight - 155) reveal();
        }, 'bu-star');
        star.id = 'claimStar-' + i;
        star.setAttribute('aria-pressed', String(source.id === id));
        el(star, 'b', '', letter(i));
        el(star, 'span', '', archives.source(id).title);
      }
      const doc = el(parent, 'article', 'bu-card bu-citation');
      doc.id = 'claimDocument';
      doc.tabIndex = -1;
      doc.setAttribute('aria-live', 'polite');
      el(doc, 'p', 'bu-label', letter(index) + '  ·  ' + uiText('building.claimChosen', index + 1, claim.sourceIds.length));
      el(doc, 'h3', '', source.title);
      el(doc, 'p', 'bu-meta', [source.author, source.date, source.accessedAt && uiText('building.sourceDate', source.accessedAt)].filter(Boolean).join(' · '));
      el(doc, 'p', 'bu-mono', [source.id, source.version].filter(Boolean).join(' · '));
      if (source.anchors?.length) el(doc, 'p', 'bu-meta', [uiText('building.claimAnchors'), ...source.anchors].join(' · '));
      for (const key of source.evidenceStatus || []) el(doc, 'span', 'bu-badge', archives.EVIDENCE_LABELS[key] || key);
      const actions = el(doc, 'div', 'bu-actions');
      ctx.external(actions, source.url);
      button(actions, uiText('building.claimCopy'), () =>
        ctx.copy([source.author, source.title, source.date, source.version, source.url, source.id,
          source.anchors?.join(' · '), uiText('building.sourceDate', source.accessedAt)].filter(Boolean).join('\n'))).id = 'claimCopy';
      const linked = claims.filter(c => c.id !== claim.id && c.sourceIds.includes(citation));
      if (linked.length) {
        el(doc, 'h4', '', uiText('building.claimAlso'));
        for (const other of linked) button(doc, label(other.id) + ' ›', () =>
          select({ claim: other.id, citation }), 'bu-subtle').dataset.also = other.id;
      }
      for (const item of archives.archives.filter(a => a.sourceIds.includes(citation))) {
        button(doc, uiText('building.claimInBook'), () => ctx.openBook(item.id), 'bu-subtle').id = 'claimBook-' + item.id;
      }
      const related = window.ClassroomSources.filter(s => s.sourceIds.includes(citation));
      el(parent, 'h3', '', uiText('building.claimMonitor'));
      el(parent, 'p', 'bu-meta', related.length ? uiText('building.claimMonitoring') : uiText('building.claimNoCheck'));
      for (const { id } of related) {
        const row = monitors.status(id);
        const title = [monitors.name(id), monitors.indicator(row), row?.checkedAt && ctx.date(row.checkedAt)].filter(Boolean).join(' · ');
        const item = button(parent, title + ' ›', () => ctx.go({ target: 'history', focus: { source: id } }), 'bu-subtle');
        item.dataset.monitor = id;
      }
    }
    function render(parent, topics) {
      if (!claims.length) return topics(parent);
      tabs(parent, [['topics', uiText('building.claimTopics')], ['claims', uiText('building.claimPlate')]],
        view, value => select({ view: value }, true));
      if (!active()) return topics(parent);
      el(parent, 'p', 'bu-meta bu-dial-help', uiText('building.claimWidget'));
      el(parent, 'p', 'bu-meta bu-dial-flat', uiText('building.claimFlat'));
      dropdown(parent, uiText('building.claimSelect'), 'claimSelect',
        claims.map((c, i) => [c.id, uiText('building.claimOther', i + 1, label(c.id))]),
        claim.id, id => select({ claim: id }, true));
      const source = archives.source(citation);
      const jump = button(parent, '', () => {
        reveal();
        document.getElementById('claimDocument').focus({ preventScroll: true });
      }, 'bu-jump-citation');
      el(jump, 'b', '', letter(claim.sourceIds.indexOf(citation)));
      el(jump, 'span', '', source.title);
      el(jump, 'i', '', '↓').setAttribute('aria-hidden', 'true');
      const panel = el(parent, 'article', 'bu-card bu-claim');
      el(panel, 'p', 'bu-label', uiText('building.baseDate', archives.snapshot.asOf) + '  ·  ' + claim.id);
      el(panel, 'p', '', claim.statement);
      for (const tag of chips(archives, claim)) el(panel, 'span', 'bu-badge', tag);
      el(panel, 'h4', '', uiText('building.claimSpan'));
      el(panel, 'p', '', claim.scope);
      if (claim.notes) el(panel, 'p', 'bu-note', claim.notes);
      const actions = el(parent, 'div', 'bu-actions');
      button(actions, uiText('building.claimAgent'), () => ctx.openBrief(makeEntry(archives, claim, source)), 'bu-primary').id = 'claimAgent';
      button(actions, uiText('building.claimSave'), () => ctx.save(makeEntry(archives, claim, source))).id = 'claimSave';
      el(parent, 'h3', '', uiText('building.claimTrace'));
      sourceBlock(parent, source);
    }
    return {
      active, current, locate, scene, render, interact,
      material: () => active() ? makeEntry(archives, claim, archives.source(citation)) : null
    };
  }
  window.ClassroomEvidence = Object.freeze({ create, makeEntry, label });
})();
