/* Private bookmarks for a research question. The folder stores local
 * entry IDs, never extra copies of notebook text, reports or Agent replies.
 * Keep it out of study URLs, classroom state and normal notebook exports. */
(() => {
  'use strict';
  const storageKey = 'rh-study-folders-v1';
  const { instant, digest } = window.ClassroomDigest;
  const allSources = window.ClassroomSources;
  const taskId = /^task-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
  const unique = a => [...new Set(a)];
  function day(date = new Date(), offset = 0) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate() + offset, 12);
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }
  const validDay = value => typeof value === 'string' && (/^\d{4}-\d\d-\d\d$/.test(value) && instant(value + 'T00:00:00Z'));
  const uid = () => 'fol-' + (globalThis.crypto?.randomUUID?.() || Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,12));
  const matches = (key, version) => (key?.revision || null) === (version?.revision || null);
  function valid(row) {
    const ids = a => Array.isArray(a) && a.every(id => typeof id === 'string' && id && id.length <= 128) &&
      a.length === new Set(a).size;
    return row && /^fol-[0-9a-z-]{8,64}$/.test(row.id) && typeof row.revision === 'string' && row.revision &&
      instant(row.updatedAt) && instant(row.createdAt) && typeof row.archived === 'boolean' &&
      typeof row.title === 'string' && row.title.trim() && row.title.length <= 120 &&
      typeof row.question === 'string' && row.question.length <= 2000 &&
      typeof row.next === 'string' && row.next.length <= 640 && (row.due === '' || validDay(row.due)) &&
      ids(row.items) && ids(row.sources) && ids(row.tasks) && row.tasks.every(id => taskId.test(id)) &&
      (row.cursor === null || instant(row.cursor));
  }
  function blank({ items = [], question = '', tasks = [], sources = [] } = {}) {
    return { id: uid(), createdAt: new Date().toISOString(), title: '', question, next: '', due: '',
      items: unique(items), tasks: unique(tasks), sources: unique(sources), cursor: null, archived: false };
  }
  function createStore(storage) {
    let rows = [], issue = storage ? '' : 'session';
    function sync() {
      if (!storage || issue) return;
      try {
        const raw = storage.getItem(storageKey);
        const data = raw === null ? [] : JSON.parse(raw);
        if (!Array.isArray(data) || !data.every(valid) || unique(data.map(f => f.id)).length !== data.length) {
          throw new Error('invalid-study-folders');
        }
        rows = data;
      } catch { issue = 'read'; }
    }
    function change(candidate, remove = false) {
      // A detail page and a list can be open in different tabs. Re-read
      // before editing and reject a stale revision of the same folder.
      sync();
      const before = rows.find(row => row.id === candidate.id);
      if (!matches(before, candidate) || (remove && !before)) return { error: 'conflict' };
      const next = { ...candidate, title: candidate.title.trim(), updatedAt: new Date().toISOString(), revision: uid() };
      if (!valid(next)) return { error: 'invalid' };
      rows = rows.filter(row => row.id !== candidate.id);
      if (!remove) rows.unshift(next);
      if (!issue) {
        try { storage.setItem(storageKey, JSON.stringify(rows)); }
        catch { issue = 'write'; }
      }
      return { folder: next };
    }
    sync();
    return { change, sync, list: () => rows.slice(), issue: () => issue };
  }
  function arrange(rows) {
    return [...rows].sort((a,b) => Number(a.archived) - Number(b.archived) ||
      (a.due || '9999-12-31').localeCompare(b.due || '9999-12-31') || b.updatedAt.localeCompare(a.updatedAt));
  }
  function resolve(folder, items) {
    const entries = new Map(items.map(item => [item.id, item]));
    return folder.items.map(id => entries.get(id)).filter(Boolean);
  }
  // Source suggestions are derived from explicit references, never title
  // matches or personal question text. The author chooses what to follow.
  function suggest(items) {
    const ids = new Set();
    for (const row of items) {
      for (const ref of row.data?.references || []) if (ref?.id) ids.add(ref.id);
      if (row.params?.citation) ids.add(row.params.citation);
      if (row.params?.sourceId) ids.add(row.params.sourceId);
    }
    return allSources.filter(s => ids.has(s.id) || s.sourceIds.some(id => ids.has(id))).map(s => s.id);
  }
  function bulletin(folder, history) {
    const { sources, cursor } = folder;
    const registry = allSources.filter(s => sources.includes(s.id));
    const sorted = [...history].sort((a,b) => Date.parse(a.generatedAt) - Date.parse(b.generatedAt));
    const last = sorted.at(-1)?.generatedAt;
    if (!last || !registry.length) return { empty: true };
    if (cursor === last) return { caughtUp: true };
    // A restored older cache must not rewind the reader's bookmark. When
    // a baseline has rolled out of the window, label the gap explicitly.
    if (cursor && Date.parse(last) <= Date.parse(cursor)) return { older: true };
    const missing = Boolean(cursor && !sorted.some(b => b.generatedAt === cursor));
    const since = missing ? sorted.filter(b => Date.parse(b.generatedAt) < Date.parse(cursor)).at(-1)?.generatedAt : cursor || undefined;
    const report = digest(sorted, registry, { since });
    return { report, missing, observed: report.rows.some(r => r.readings.length > 0) };
  }
  window.ClassroomFolios = Object.freeze({ storageKey, day, validDay, blank, createStore, arrange, resolve, suggest, bulletin });
})();
