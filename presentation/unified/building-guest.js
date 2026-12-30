/* Visiting seminar material uses the same projection as reading-notes.json.
 * It remains separate from the notebook, shared requests and local runs.
 * The file never supplies a command, a navigation URL or an Agent task. */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;
  const maxBytes = 1024 * 1024;
  const object = value => value && typeof value === 'object' && !Array.isArray(value);
  const text = value => typeof value === 'string' && !value.includes('\0');
  const optional = value => value == null || text(value);
  const list = value => value == null || Array.isArray(value) && value.length <= 256 && value.every(text);
  const known = (value, keys) => object(value) && Object.keys(value).every(k => keys.includes(k));
  function reference(ref) {
    const fields = ['id','title','url','version','date','author'];
    if (!known(ref, fields) || !fields.every(k => optional(ref[k])) || !(ref.id || ref.url || ref.title)) return false;
    if (!ref.url) return true;
    try {
      const url = new URL(ref.url);
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password;
    } catch { return false; }
  }
  // Parameters are shown as literal JSON. Reject deeply nested or oversized
  // structures before formatting them in the reader or the printed handout.
  function literal(value, depth = 0) {
    if (depth > 10) return false;
    if (value == null || text(value) || typeof value === 'boolean' || Number.isFinite(value)) return true;
    if (typeof value !== 'object') return false;
    const fields = Object.keys(value);
    return fields.length <= 2048 && fields.every(key => !['__proto__','prototype','constructor'].includes(key)
      && literal(value[key], depth + 1));
  }
  function record(row, count) {
    const fields = ['createdAt','source','archiveId','archiveVersion','summary','observation','note','annotation'];
    if (!known(row, [...fields, 'type','title','params','authors','evidenceStatus','sourceNumbers']) ||
        !text(row.title) || !row.title.trim() || row.title.length > 512 || !text(row.type) || !/^[a-z][a-z0-9-]{0,47}$/.test(row.type) ||
        !fields.every(k => optional(row[k])) || !list(row.authors) || !list(row.evidenceStatus) ||
        (row.params != null && (!object(row.params) || !literal(row.params)))) return false;
    const refs = row.sourceNumbers;
    return refs == null || (Array.isArray(refs) && refs.length <= 256 &&
      refs.every(n => Number.isInteger(n) && n > 0 && n <= count));
  }
  function read(input) {
    if (!text(input) || input.length > maxBytes) return null;
    try {
      const value = JSON.parse(input);
      if (!known(value, ['title','question','task','records','references']) ||
          !text(value.title) || !value.title.trim() || value.title.length > 512 || !text(value.question) ||
          !text(value.task) || !Array.isArray(value.references) || value.references.length > 256 ||
          !value.references.every(reference) || !Array.isArray(value.records) || !value.records.length ||
          value.records.length > 32 || !value.records.every(row => record(row, value.references.length))) return null;
      // Bound expanded citations, including repeated references to one long title.
      const lengths = value.references.map(ref => JSON.stringify(ref).length);
      let total = 0;
      for (const row of value.records) for (const n of row.sourceNumbers || []) {
        total += lengths[n - 1];
        if (total > maxBytes) return null;
      }
      return value;
    } catch { return null; }
  }

  function sample(gammas, archives) {
    const { grid, brief } = window.ClassroomTerrain;
    const table = grid(gammas, 1, 'near', window.ResearchTools.math.zetaValue);
    // The grid is numerical evidence. Only recompose its labels and the
    // two excerpts when switching languages, without running the grid again.
    return window.ClassroomMaterials.example(() => {
      const positions = [32,52].map(column => brief(table, table.at(column,32)));
      const citations = [['claim:finite-not-proof','src:mpmath-doc'], ['claim:oai-003-scope','src:oai-003-paper']]
        .map(([id, ref]) => window.ClassroomEvidence.makeEntry(archives, archives.claim(id), archives.source(ref)));
      if (citations.some(item => !item)) return null;
      return { ...window.ClassroomMaterials.project([...positions,...citations], {
        goal: 'study', question: uiText('building.guestQuestion')
      }), title: uiText('building.guestLesson') };
    });
  }

  function create(ctx) {
    const { el, button, refresh } = ctx;
    let current, index = 0, expanded = false, error = false, loading = false;
    // A board update can redraw the entire desk while the system picker
    // is open. Keep its input outside that replaceable subtree and release
    // its FileList as soon as the reader has selected a file.
    const input = document.getElementById('guestFile');
    input.addEventListener('change', () => {
      const file = input.files[0];
      input.value = '';
      load(file);
    });
    function update() {
      if (ctx.isOpen('journal') && document.getElementById('guestTray')) refresh();
    }
    async function load(file) {
      if (!file || loading || current) return;
      loading = true;
      error = false;
      update();
      try {
        if (file.size <= maxBytes) current = read(await file.text());
      } catch { current = null; }
      index = 0;
      error = !current;
      loading = false;
      update();
    }
    function present() {
      if (!current) return false;
      ctx.project(current, { guest: true, startAt: index, onReturn(slide) {
        if (index === slide) return;
        index = slide;
        update();
      } });
      return true;
    }
    function render(parent) {
      const title = uiText('building.guestTray') + (current ? ' · ' + current.records.length : '');
      const panel = ctx.details(parent, title, 'guestTray');
      panel.classList.add('bu-guest');
      panel.open = expanded;
      panel.addEventListener('toggle', () => {
        if (!panel.isConnected) return;
        expanded = panel.open;
        ctx.updateScene();
      });
      if (!current) {
        el(panel, 'p', 'bu-meta', uiText('building.guestLoad'));
        const browse = button(panel, loading ? uiText('building.loading') : uiText('building.guestBrowse'),
          () => input.click(), 'bu-primary');
        browse.disabled = loading;
        browse.id = 'guestBrowse';
        const demo = button(panel, uiText('building.guestTry'), () => {
          current = sample(ctx.context().zeros100.map(z => z.gamma), ctx.archives);
          error = !current;
          index = 0;
          refresh();
          present();
        }, 'bu-btn');
        demo.id = 'guestDemo';
        demo.disabled = loading;
        if (error) el(panel, 'p', 'bu-error', uiText('building.guestError')).setAttribute('role','alert');
        return;
      }
      const { title: heading, task, question, records, references } = current;
      const row = records[index];
      const strip = el(panel, 'section', 'bu-guest-strip');
      el(strip, 'span', '', uiText('building.guestLabel') + '   /   ' + uiText('building.guestCount', records.length, references.length));
      el(strip, 'h3', '', heading);
      el(strip, 'p', '', question || task);
      el(panel, 'p', 'bu-meta', uiText('building.guestBoundary'));
      ctx.dropdown(panel, uiText('building.guestSelect'), 'guestIndex',
        records.map((item,i) => [String(i), (i + 1) + ' · ' + item.title]), String(index),
        next => { index = Number(next); refresh(); });
      const actions = el(panel, 'div', 'bu-actions');
      button(actions, '▶  ' + uiText('building.guestShow'), present, 'bu-primary').id = 'guestShow';
      const spot = window.ClassroomProjection.chart(row);
      if (spot) button(actions, uiText('building.guestLab'), () => ctx.go(spot)).id = 'guestLab';
      if (row.type === 'lead' && row.params?.claim && row.params?.citation) {
        const link = window.ClassroomLocation.forEntry(row);
        if (link?.target === 'watch' && window.ClassroomLocation.known(link.focus, [], [], ctx.archives.claims)) {
          button(actions, uiText('building.claimOpen'), () => ctx.go(link)).id = 'guestCitation';
        }
      }
      const detail = ctx.details(panel, uiText('building.guestPreview'), 'guestPreview');
      const content = el(detail, 'pre', 'bu-guest-preview');
      // The selection is only a preview. Keep the file author's prompt out
      // of the task field when the reader later composes an Agent question.
      content.textContent = JSON.stringify({ task, record: row,
        references: (row.sourceNumbers || []).map(n => ({ number: n, ...references[n - 1] })) }, null, 2);
      button(panel, uiText('building.guestRemove'), () => {
        current = null;
        index = 0;
        refresh();
        document.getElementById('guestBrowse')?.focus({ preventScroll:true });
      }, 'bu-subtle').id = 'guestRemove';
    }
    return { render, present, open() { expanded = true; }, count: () => current?.records.length || 0,
      expanded: () => expanded, onScreen: () => expanded && !!current };
  }
  window.ClassroomGuest = Object.freeze({ create, read, sample });
})();
