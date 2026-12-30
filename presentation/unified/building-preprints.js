/* A pair of public reading slips can travel in a location or a route.
 * The staging fields and the private revision log never travel with them.
 * A lookup by ID returns the newest metadata, which may describe a
 * different version from the one the reader put on the desk. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  function token(input) {
    if (typeof input !== 'string') return '';
    const code = input.trim().replace(/^(?:arxiv:\s*|https?:\/\/(?:www\.)?arxiv\.org\/abs\/)/i, '').toLowerCase();
    return window.ClassroomLocation.parse('papers',{ paper:code }) ? code : '';
  }
  function slip(code, batches) {
    const [id, v] = code.split('v');
    const version = v ? Number(v) : null;
    const url = 'https://arxiv.org/abs/' + code;
    const choices = batches.flatMap(({ papers, origin, at }) => papers
      .filter(item => item?.arxivId === id).map(paper => ({ paper, origin, at })));
    // Never use a current title as the title of a different edition.
    const pinned = choices.find(row => !version || row.paper.version === version);
    return { id, code, version, url, pinned, observed: choices[0] };
  }
  function create(ctx, { clean, seeds, recent, addButton }) {
    const { el, button, details, field, date, external, go } = ctx;
    const readings = new Map();
    let current = {}, staged = ['', ''], inquiry, editing = false, openEditor = false;
    const active = () => !!current.paper;
    function locate({ paper, against }) {
      current = paper ? { paper, ...(against ? { against } : {}) } : {};
      if (paper) {
        if (!editing) staged = [paper, against || ''];
        openEditor = false;
      }
    }
    function rows() {
      const feed = recent(), batches = [];
      for (const { paper, at } of readings.values()) batches.push({
        papers: [paper], at, origin: uiText('building.preprintResponse')
      });
      if (feed?.checkedAt) batches.push({
        papers: feed.papers.map(clean).filter(Boolean), at: feed.checkedAt, origin: uiText('building.paperRecent')
      });
      batches.sort((a,b) => Date.parse(b.at) - Date.parse(a.at));
      batches.push({ papers: seeds(), at: ctx.archives.snapshot.asOf, origin: uiText('building.paperArchives') });
      return Object.values(current).map(code => slip(code, batches));
    }
    function ids() { return [...new Set(Object.values(current).map(code => code.split('v')[0]))]; }
    function issue() {
      if (!inquiry || inquiry.ids.join() !== ids().join()) return '';
      if (inquiry.busy) return uiText('building.checking');
      if (inquiry.wait) return uiText('building.paperBusy');
      if (!inquiry.ok) return [inquiry.at && date(inquiry.at), uiText('building.paperFailed')].filter(Boolean).join(' · ');
      return [uiText('building.paperSeen', date(inquiry.at)), inquiry.ids.filter(id =>
        !inquiry.papers.some(p => p.arxivId === id)).map(id => id + ' · ' + uiText('building.paperNotFound')).join(' · ')
      ].filter(Boolean).join(' · ');
    }
    const origin = row => [row.origin, date(row.at)].join(' · ');
    const latest = row => uiText('building.preprintOther', row.observed.paper.version ? 'v' + row.observed.paper.version : '—',
      origin(row.observed));
    function material() {
      if (!active()) return null;
      const refs = [], summary = [];
      for (const [i, row] of rows().entries()) {
        const match = row.pinned, p = match?.paper;
        const title = p?.title || uiText('building.preprintUnseen');
        summary.push([(i ? 'B' : 'A') + ' · ' + row.code, title, match && origin(match),
          p?.assumptionCue && uiText('building.paperClaim')].filter(Boolean).join(' · '));
        refs.push({ id: 'arXiv:' + row.id, title, url: p?.url || row.url, version: p?.version ? 'v' + p.version : '' });
        if (row.observed && row.observed !== match) {
          const other = row.observed.paper;
          summary.push(latest(row));
          refs.push({ id: 'arXiv:' + row.id, title: other.title, url: other.url, version: other.version ? 'v' + other.version : '' });
        }
      }
      if (issue() && !inquiry.busy) summary.push(issue());
      return {
        type: 'lead', title: uiText('building.preprints') + ' · ' + Object.values(current).join(' ↔ '),
        source: 'arXiv', params: { ...current }, summary: summary.join('\n'),
        note: uiText('building.preprintRule'), data: { references: refs, reviewRequired: true }
      };
    }
    async function check() {
      if (!active() || inquiry?.busy || !ctx.bridgeConnected()) return;
      const attempt = inquiry = { ids: ids(), busy: true };
      ctx.refresh();
      try {
        const response = await ctx.post('frontier', {
          op: 'papers', ids: attempt.ids, lang: window.ClassroomI18n.locale
        }, 15500);
        attempt.at = response.generatedAt;
        if (response.ok && Number.isFinite(Date.parse(attempt.at))) {
          attempt.papers = response.papers.map(clean).filter(Boolean);
          attempt.ok = true;
          // Missing IDs keep the prior stamped metadata. The short list
          // only lives in this tab, separate from the private watchlist.
          for (const paper of attempt.papers) {
            readings.delete(paper.arxivId);
            readings.set(paper.arxivId, { paper, at: attempt.at });
            if (readings.size > 12) readings.delete(readings.keys().next().value);
          }
        }
      } catch (error) {
        attempt.wait = ['frontier-busy','frontier-cooldown'].includes(error.message);
      } finally {
        attempt.busy = false;
        if (ctx.isOpen('inbox') && active()) ctx.refresh();
      }
    }
    function stage(parent, code) {
      const set = button(parent, uiText('building.preprintSelect'), () => {
        if (!staged[0] || staged[1]) staged = [code, ''];
        else if (staged[0] !== code) staged[1] = code;
        editing = openEditor = true;
        ctx.refresh();
        const target = document.getElementById(staged[1] ? 'preprintOpen' : 'preprintB');
        target?.focus({preventScroll:true});
        target?.scrollIntoView({block:'center'});
      }, 'bu-subtle');
      set.dataset.stagePaper = code;
    }
    function editor(parent) {
      const box = details(parent, uiText('building.preprintSelectTitle'), 'preprintSet');
      if (openEditor) box.open = true;
      box.addEventListener('toggle', () => { if (box.isConnected) openEditor = box.open; });
      el(box, 'p', 'bu-meta', uiText('building.preprintPrivacy'));
      const inputs = ['A','B'].map((key,i) => {
        const input = field(box, 'preprint'+key, i ? uiText('building.preprintB') : uiText('building.preprintA'), staged[i], 96, value => {
          editing = true;
          staged[i] = value;
          error.hidden = true;
        });
        input.placeholder = i ? '2612.44114v1' : '2612.41354v1';
        input.autocomplete = 'off';
        input.spellcheck = false;
        return input;
      });
      const error = el(box,'p','bu-error',uiText('building.preprintInvalid'));
      error.hidden = true;
      error.setAttribute('role','alert');
      const bar = el(box, 'div', 'bu-actions');
      const start = button(bar, uiText('building.preprintOpen'), () => {
        const [a,b] = inputs.map(node => token(node.value));
        if (!a || (inputs[1].value.trim() && (!b || b === a))) {
          error.hidden = false;
          inputs[a ? 1 : 0].focus();
          return;
        }
        editing = false;
        go({ target:'papers', focus: { paper: a, ...(b ? { against: b } : {}) } });
      },'bu-primary');
      start.id = 'preprintOpen';
      button(bar, uiText('building.preprintClear'), () => {
        editing = false;
        staged = ['', ''];
        inputs.forEach(node => { node.value = ''; });
        error.hidden = true;
        inputs[0].focus();
      });
    }
    function render(parent) {
      const cards = rows();
      const head = el(parent, 'div', 'bu-line');
      el(head, 'h3', '', uiText('building.preprints'));
      button(head, uiText('building.preprintList'), () => go('papers'), 'bu-subtle').id = 'preprintList';
      el(parent, 'p', 'bu-meta', uiText('building.preprintRule'));
      const call = el(parent, 'div', 'bu-card bu-preprint-desk');
      for (const [i, row] of cards.entries()) {
        const card = el(call, 'article', 'bu-preprint-slip');
        card.dataset.publicPaper = row.code;
        const header = el(card, 'div', 'bu-line');
        el(header, 'b', '', (i ? 'B' : 'A') + '   ·   arXiv');
        external(header, row.url, row.code + ' ↗');
        const match = row.pinned, p = match?.paper;
        if (match) {
          el(card, 'h4', '', p.title.replace(/\$([a-zA-Z])\$/g, '$1'));
          if (p.authors.length) el(card, 'p', '', p.authors.join(' · '));
          el(card, 'p', 'bu-meta', [p.version && 'v' + p.version, origin(match)].filter(Boolean).join(' · '));
          if (p.assumptionCue) el(card, 'p', 'bu-note', uiText('building.paperClaim'));
        } else el(card, 'p', 'bu-meta', uiText('building.preprintUnseen'));
        const actions = el(card, 'div', 'bu-actions');
        if (row.observed && row.observed !== match) {
          external(actions, row.observed.paper.url, latest(row) + ' ↗');
        }
        if (!row.version && p?.version) external(actions, p.url, uiText('building.paperPinned', p.version));
        addButton(actions, row.url);
      }
      el(parent, 'p', 'bu-meta', uiText('building.preprintOnline', ids().join(', ')));
      const alert = issue();
      if (alert) el(parent, 'p', inquiry.ok ? 'bu-status' : 'bu-note', alert).setAttribute('role','status');
      const actions = el(parent, 'div', 'bu-actions');
      const verify = button(actions, uiText('building.preprintCheck'), check);
      verify.id = 'preprintCheck';
      verify.disabled = !ctx.bridgeConnected() || !!inquiry?.busy;
      button(actions, uiText('building.draft'), () => ctx.openBrief(material()), 'bu-primary').id = 'preprintDraft';
      button(actions, uiText('building.save'), () => ctx.save(material())).id = 'preprintSave';
      if (!ctx.bridgeConnected()) el(parent, 'p', 'bu-meta', uiText('building.preprintLocal'));
      editor(parent);
    }
    return { active, current: () => ({...current}), locate, stage, editor, render, material };
  }
  window.ClassroomPreprints = Object.freeze({ create, token, slip });
})();
