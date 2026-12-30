/* A finding aid for the existing shelf, not a second set of books.
 * Display names and aliases come from the same bindings as the reader.
 * An unsaved reading list and its page markers live in this tab. */
(() => {
  'use strict';
  const { t: uiText, searchRecords, aliasesFor } = window.ClassroomI18n;
  const limit = 3;
  const indexLabel = index => String(index + 1).padStart(2, '0');
  function create(ctx) {
    const { archives, el, button, field, dropdown, refresh, openBook } = ctx;
    const { SHELF_CATALOG: books, TIER_LABELS: tiers, findCatalogItem, READER_GUIDE_NOTES: notes } = window.BookReader;
    const { data, catalog } = ctx.context();
    const byId = new Map(books.map(item => [item.id, item]));
    const markers = new Map();
    let focus = books[0].id, tier = '', query = '', picks = [], finding = false;
    function describe(book) {
      const item = findCatalogItem(catalog, book.id);
      const archive = archives.archive(book.id);
      const fullText = data?.resources?.[item?.content?.resourceId]?.text;
      const title = archive?.title || item?.title || book.title || book.shortTitle;
      const summary = archive?.statement || item?.summary || notes[book.id] || book.coverSub;
      const author = archive?.attribution || item?.meta?.authors?.join(' · ') || book.authorHint;
      const url = item?.url || item?.content?.url;
      const refs = archive ? archive.sourceIds.map(id => archives.source(id)).filter(Boolean)
        : url ? [{ id: book.id, title, url }] : [];
      const kind = archive ? uiText('building.shelfArchive') : fullText || !url ?
        uiText('building.shelfLocal') : uiText('building.shelfCard');
      return {
        title, author, summary, archive, kind, url,
        references: refs.map(({ id, title, version, url }) => ({ id, title, version, url })),
        extras: [aliasesFor(item), aliasesFor(archive), book.shortTitle, book.authorHint, book.coverSub, title, author,
          item?.meta?.tags, summary, archive?.sourceIds, archive?.scope, notes[book.id], url]
      };
    }
    function entry(ids = picks) {
      const selected = ids.map(id => byId.get(id));
      const refs = new Map(), volumes = [], summaries = [];
      for (const [i, book] of selected.entries()) {
        const item = describe(book), mark = markers.get(book.id);
        const order = uiText('building.shelfItem', i + 1, item.title);
        const source = [book.id, item.kind, item.author, item.archive?.version].filter(Boolean).join(' · ');
        const page = mark && uiText('building.shelfPage', mark.page, mark.totalPages);
        summaries.push([order, source, page, item.archive?.scope || item.summary].filter(Boolean).join('\n'));
        volumes.push({ id: book.id, version: item.archive?.version, ...mark });
        for (const ref of item.references) refs.set(ref.id, ref);
      }
      return {
        type: 'reading', title: uiText('building.shelfList', selected.map(item => item.shortTitle).join(' / ')),
        source: uiText('building.baseDate', archives.snapshot.asOf),
        summary: summaries.join('\n\n'), params: { volumes }, note: uiText('building.shelfKinds'),
        data: { references: [...refs.values()] }
      };
    }
    function load(saved) {
      const volumes = saved?.params?.volumes;
      if (!Array.isArray(volumes)) return;
      const valid = volumes.filter(row => byId.has(row?.id)).slice(0, limit);
      if (!valid.length) return;
      picks = [...new Set(valid.map(v => v.id))];
      for (const { id, page, totalPages } of valid) bookmark({ bookId: id, page, totalPages });
      focus = picks[0];
      query = tier = '';
      finding = false;
    }
    function bookmark({ bookId, page, totalPages }) {
      if (byId.has(bookId) && Number.isInteger(page) && Number.isInteger(totalPages) && page > 0 && page <= totalPages) {
        markers.set(bookId, { page, totalPages });
      }
    }
    function select(id) {
      if (!byId.has(id)) return;
      focus = id;
      finding = false;
      refresh(false);
      document.getElementById('shelfRead')?.focus({ preventScroll: true });
    }
    function toggle(id) {
      if (picks.includes(id)) picks = picks.filter(key => key !== id);
      else if (picks.length < limit) picks.push(id);
      refresh();
    }
    function display(parent) {
      const book = byId.get(focus), mark = markers.get(focus);
      const item = describe(book), inList = picks.includes(focus);
      const region = el(parent, 'section', 'bu-volume');
      const summary = el(region, 'div', 'bu-book-head');
      const cover = el(summary, 'span', 'bu-binding');
      cover.setAttribute('aria-hidden', 'true');
      cover.style.setProperty('--cover', book.color);
      cover.style.setProperty('--foil', book.accent);
      el(cover, 'span', '', indexLabel(books.indexOf(book)));
      const head = el(summary, 'div');
      el(head, 'small', 'bu-meta', item.kind + (item.archive ? '  ·  ' + item.archive.version : ''));
      el(head, 'h3', '', item.title);
      if (item.author) el(head, 'p', 'bu-meta', item.author);
      const actions = el(region, 'div', 'bu-actions');
      const label = mark?.page > 1 ? uiText('building.shelfResume', mark.page) : uiText('building.shelfStart');
      button(actions, label, () => openBook(book.id, { page: mark?.page }), 'bu-primary').id = 'shelfRead';
      const add = button(actions, inList ? uiText('building.shelfRemove') : uiText('building.shelfAdd'), () => toggle(book.id));
      add.id = 'shelfAdd';
      add.disabled = !inList && picks.length >= limit;
      if (add.disabled) el(region, 'p', 'bu-meta', uiText('building.shelfFull'));
      if (item.url) ctx.external(actions, item.url);
      const more = ctx.details(region, book.id, 'shelfDetails');
      el(more, 'p', 'bu-meta', tiers[book.tier]);
      if (item.summary) el(more, 'p', '', item.summary);
      if (item.archive) {
        el(more, 'p', 'bu-note', item.archive.scope);
        for (const ref of item.references) ctx.external(el(more, 'div', 'bu-actions'), ref.url, ref.id + ' ↗');
      }
      if (mark) el(more, 'p', 'bu-meta', uiText('building.shelfPage', mark.page, mark.totalPages));
    }
    function readingList(parent) {
      if (!picks.length) return;
      const box = el(parent, 'section', 'bu-reading');
      el(box, 'h4', '', uiText('building.shelfReading') + '  ·  ' + picks.length + ' / ' + limit);
      for (const [i, id] of picks.entries()) {
        const title = byId.get(id).shortTitle;
        const row = el(box, 'div', 'bu-reading-row');
        const jump = button(row, uiText('building.shelfItem', i + 1, title), () => select(id), 'bu-reading-title');
        jump.id = 'shelfJump-' + i;
        if (i) {
          const earlier = uiText('building.shelfEarlier');
          const up = button(row, '↑', () => {
            [picks[i - 1], picks[i]] = [picks[i], picks[i - 1]];
            refresh();
            document.getElementById('shelfJump-' + (i - 1))?.focus({ preventScroll: true });
          }, 'bu-subtle');
          up.title = earlier;
          up.setAttribute('aria-label', earlier + ' · ' + title);
        }
        const remove = button(row, '×', () => toggle(id), 'bu-subtle');
        remove.title = uiText('building.shelfRemove');
        remove.setAttribute('aria-label', remove.title + ' · ' + title);
      }
      const actions = el(box, 'div', 'bu-actions');
      button(actions, uiText('building.shelfAsk'), () => ctx.openBrief(entry()), 'bu-primary').id = 'shelfAsk';
      button(actions, uiText('building.shelfSaved'), () => { ctx.save(entry()); ctx.updateScene(); }).id = 'shelfSave';
      if (picks.length === 2 && picks.every(id => archives.archive(id))) {
        button(actions, uiText('building.shelfCompare'), () => ctx.openComparison(...picks)).id = 'shelfCompare';
      }
      el(box, 'p', 'bu-meta', uiText('building.shelfKinds'));
    }
    function render(parent) {
      el(parent, 'p', 'bu-lead', uiText('building.shelfLead'));
      const search = field(parent, 'shelfQuery', uiText('building.shelfQuery'), query, 140, value => {
        query = value;
        finding = !!query || tier !== '';
        draw();
      });
      search.type = 'search';
      search.autocomplete = 'off';
      const filter = dropdown(parent, uiText('building.shelfHead'), 'shelfTier',
        [['', uiText('building.shelfAll')], ...tiers.map((label, i) => [String(i), label])],
        tier, value => { tier = value; finding = !!query || tier !== ''; draw(); });
      const current = el(parent, 'div');
      display(current);
      readingList(current);
      const info = el(parent, 'div', 'bu-line');
      const status = el(info, 'p', 'bu-meta');
      status.setAttribute('role', 'status');
      const reset = button(info, uiText('building.shelfFilterReset'), () => {
        query = tier = search.value = filter.value = '';
        finding = false;
        search.focus();
        draw();
      }, 'bu-subtle');
      const results = el(parent, 'div', 'bu-shelf-results');
      const back = button(el(parent, 'div', 'bu-actions'), uiText('building.shelfTop'), () => {
        parent.scrollTop = 0;
        search.focus({ preventScroll: true });
      }, 'bu-subtle');
      back.id = 'shelfTop';
      search.addEventListener('keydown', event => {
        if (event.isComposing) return;
        if (event.key === 'Enter') {
          event.preventDefault();
          results.querySelector('button')?.click();
        }
        if (event.key === 'Escape' && (finding || query)) {
          event.stopPropagation();
          event.preventDefault();
          reset.click();
        }
      });
      function draw() {
        current.hidden = finding;
        const candidates = books.filter(book => tier === '' || String(book.tier) === tier);
        const rows = query.trim() ? searchRecords(query, candidates, book => describe(book).extras) : candidates;
        status.textContent = uiText('building.shelfCount', rows.length, books.length);
        reset.hidden = tier === '' && !query;
        back.hidden = rows.length < 4;
        results.replaceChildren();
        if (!rows.length) el(results, 'p', 'bu-meta', uiText('building.shelfNone'));
        for (const book of rows) {
          const i = books.indexOf(book), mark = markers.get(book.id);
          const pick = button(results, '', () => select(book.id), 'bu-book-row');
          pick.id = 'shelfBook-' + (i + 1);
          pick.setAttribute('aria-pressed', String(book.id === focus));
          pick.title = uiText('building.shelfPick');
          const tag = el(pick, 'span', 'bu-signature', indexLabel(i));
          tag.style.setProperty('--cover', book.color);
          const text = el(pick, 'span');
          el(text, 'b', '', book.shortTitle);
          el(text, 'span', 'bu-meta', [book.authorHint || book.coverSub, mark && uiText('building.shelfPage', mark.page, mark.totalPages)].filter(Boolean).join(' · '));
          if (picks.includes(book.id)) el(pick, 'span', 'bu-badge', uiText('building.shelfOnList'));
        }
      }
      draw();
    }
    function interact({ target, control, value }) {
      if (target !== 'library' || control !== 'volume' || !books[value] || !ctx.isOpen(target)) return false;
      select(books[value].id);
      return true;
    }
    return {
      render, interact, load, bookmark, tipMaterial: () => entry([focus]),
      locate(id) {
        if (!byId.has(id)) return false;
        focus = id;
        finding = false;
        return true;
      },
      scene: () => ({
        volumes: books, volume: books.indexOf(byId.get(focus)), picks: picks.map(id => books.indexOf(byId.get(id)))
      }),
      state: () => ({ volume: focus, volumeIndex: books.indexOf(byId.get(focus)) + 1, totalBooks: books.length, selectionCount: picks.length })
    };
  }
  window.ClassroomReading = Object.freeze({ create, indexLabel });
})();
