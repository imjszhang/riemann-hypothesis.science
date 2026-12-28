/* Shared by the embedded reader, the build checks and the Agent. No browser or npm dependencies. */
(() => {
  'use strict';

  const DEFAULT_LOCALE = 'en';
  const SOURCE_LOCALE = 'zh-CN';
  const LOCALES = Object.freeze([DEFAULT_LOCALE, SOURCE_LOCALE]);
  // Keep live macOS speech in sync with the timing of exported movies.
  const macSpeechRate = tag => requireLocale(tag) === 'en' ? '162' : '165';

  function normalizeLocale(tag) {
    if (typeof tag !== 'string') return null;
    const code = tag.trim().toLowerCase().replaceAll('_', '-');
    if (/^en(?:-[a-z]{2,4})?$/.test(code)) return 'en';
    if (/^zh(?:-hans)?(?:-cn|-sg)?$/.test(code)) return 'zh-CN';
    return null;
  }

  function requireLocale(tag) {
    const lang = normalizeLocale(tag);
    if (!lang) throw new RangeError('Unsupported classroom language. Use en or zh-CN.');
    return lang;
  }

  // Small command-line tools have paired usage strings, separate from the embedded UI.
  function wording(tag = DEFAULT_LOCALE) {
    const lang = requireLocale(tag);
    return (en, zh) => lang === 'en' ? en : zh;
  }

  // Speech uses short codes. Never send the fallback text to a voice in the other language.
  function narrationFor(shot, requested, original = 'zh') {
    const english = normalizeLocale(requested) === 'en';
    const baseEnglish = normalizeLocale(original) === 'en';
    if (english && shot?.narrationEn) return { text: shot.narrationEn, lang: 'en' };
    if (!english && shot?.narrationZh) return { text: shot.narrationZh, lang: 'zh' };
    return { text: shot?.narration || '', lang: baseEnglish ? 'en' : 'zh' };
  }

  // Only prose may be translated. IDs, anchors, evidence status, numbers, timings,
  // and original citations always come from the source record.
  // A title can contain only Latin words and still use Chinese punctuation.
  // Inspect presentation fields only, leaving links, IDs and authored text alone.
  const sourceScript = /[\p{Script=Han}，。；：！？、（）【】《》「」『』［］\u3000]/u;
  const fields = new Set([
    'name', 'title', 'shortTitle', 'coverTitle', 'coverSub', 'authorHint', 'subtitle', 'summary', 'attribution',
    'prerequisite', 'howToUse', 'tags', 'label', 'note', 'notes', 'statement', 'scope', 'oneLine',
    'who', 'what', 'threeMinute', 'plain', 'terms', 'prereq', 'premises', 'text', 'conclusion',
    'unverified', 'why', 'changes'
  ]);
  function visitText(record, visit, path = '', field = '') {
    if (record === null || typeof record !== 'object') return;
    for (const [prop, value] of Object.entries(record)) {
      const inList = Array.isArray(record);
      const segment = inList ? (value?.id ?? prop) : prop;
      const key = path ? path + '.' + segment : String(segment);
      const name = inList ? field : prop;
      if (typeof value === 'string') {
        // The built-in diagrams also have English-only labels (e.g. “Corollary 1.2”).
        // Include all shot labels in the digest so Chinese captions can name them too.
        const diagramLabel = name === 'label' && /^shots\.[^.]+\.visual\.params\./.test(key);
        if (diagramLabel || (fields.has(name) && sourceScript.test(value))) visit(key, value, record, prop);
      } else visitText(value, visit, key, name);
    }
  }

  function contentRecords({ research, catalog, shelf }) {
    const records = [];
    if (research) {
      records.push(['snapshot', research.snapshot]);
      for (const group of ['topics', 'sources', 'claims', 'archives', 'storyboards', 'updates']) {
        for (const row of research[group] || []) records.push([row.id, row]);
      }
      for (const group of ['nodes', 'edges', 'timeline']) {
        for (const row of research.map?.[group] || []) {
          records.push(['map.' + group + '.' + (row.id ?? (group === 'timeline' ? row.date + '.' + row.nodeId : row.from + '>' + row.to)), row]);
        }
      }
    }
    if (catalog) {
      if (catalog.project) records.push(['project', catalog.project]);
      for (const item of catalog.resources || [...catalog.references, ...catalog.deliverables]) {
        records.push(['catalog.' + item.id, item]);
      }
    }
    for (const book of shelf || []) records.push(['shelf.' + book.id, book]);
    return records;
  }

  // Search only built-in copy. The index stays off the JSON records so sources, exports
  // and research results retain their original schema and identifiers.
  const alternateText = new WeakMap();
  const alternateTitles = new WeakMap();
  // Keep short relations and numbered series names together in running text. Exports,
  // commands, source data and the strings used for lookup keep regular spaces.
  function mathText(text) {
    return String(text).replace(
      /\bFamily \d{3}\b|(?:0 < )?(?:Re\([sρ]\)|Im\([sρ]\)|[σθΘ]|\b[sxtKp]|ζ\(s\)) [≥≤=<>≈] (?:\d+\/\d+|\d+(?:\.\d+)?|[ℚθΘ])(?![\d/])/gu,
      relation => relation.replaceAll(' ', '\u00a0')
    );
  }

  function normalizeSearch(value) {
    return String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
  }
  function aliasesFor(record) { return alternateText.get(record) || ''; }
  function matchesSearch(query, ...fields) {
    const tokens = normalizeSearch(query).split(/\s+/);
    const text = normalizeSearch(fields.flat().filter(Boolean).join(' '));
    return tokens.every(token => text.includes(token));
  }

  // Rank names and IDs ahead of incidental mentions in notes. Both editions use
  // the same index, including mixed queries such as "Alpoge 证明".
  function searchRecords(query, rows, extra = () => []) {
    const q = normalizeSearch(query);
    if (!q) return [];
    const tokens = q.split(/\s+/);
    const hits = [];
    for (const item of rows || []) {
      const id = normalizeSearch(item.id);
      const title = normalizeSearch([item.title, item.author, alternateTitles.get(item)].filter(Boolean).join(' '));
      const text = normalizeSearch([id, title, aliasesFor(item), item.oneLine, item.statement, item.scope, item.kind,
        item.version, item.date, item.url, item.subtitle, item.summary, item.attribution, item.notes,
        item.meta?.authors, item.meta?.tags, extra(item)].flat(2).filter(Boolean).join(' '));
      if (!tokens.every(token => text.includes(token))) continue;
      const score = tokens.reduce((n, token) => n + (id.includes(token) ? 2 : 0) + (title.includes(token) ? 1 : 0), 0);
      hits.push({ item, score: q === id ? Infinity : score });
    }
    return hits.sort((a, b) => b.score - a.score).map(hit => hit.item);
  }

  // Bind only freshly parsed presentation data, never user notes, incoming films or source files.
  // Getters preserve object identity for the maps, reader and canvas renderers across language changes.
  function bindContent(data, translations, getLocale) {
    for (const [id, record] of contentRecords(data)) {
      const aliases = [], titles = [];
      visitText(record, (key, source, parent, prop) => {
        const english = translations.en?.[id]?.text?.[key];
        const chinese = translations[SOURCE_LOCALE]?.[id]?.text?.[key];
        aliases.push(source, english, chinese);
        if (key === 'title' || key === 'shortTitle') titles.push(source, english, chinese);
        Object.defineProperty(parent, prop, {
          enumerable: true, configurable: true,
          get: () => translations[getLocale()]?.[id]?.text?.[key] ?? source
        });
      });
      if (aliases.length) alternateText.set(record, aliases.join(' '));
      if (titles.length) alternateTitles.set(record, titles.join(' '));
    }
    // Apply the reviewed script to the built-in copy only. The raw bilingual
    // tracks stay in the snapshot, and personal films never enter this path.
    for (const film of data.research?.storyboards || []) {
      const tracks = translations.narration?.[film.id];
      if (!tracks) continue;
      for (const shot of film.shots) {
        const track = tracks[shot.id];
        if (track) {
          // Attach the heading after binding source fields: it is original
          // classroom copy, not a translation of a field in the snapshot.
          Object.defineProperty(shot, 'title', {
            enumerable: true, configurable: true, get: () => track.title[getLocale()]
          });
          if (track.cue) shot.classroomCue = track.cue;
          shot.narrationEn = track.en;
          shot.narration = track[SOURCE_LOCALE];
        }
      }
    }
    return data;
  }

  function createLocale({ messages, translations = {}, shelf = [], initial = DEFAULT_LOCALE }) {
    let current = normalizeLocale(initial) || DEFAULT_LOCALE;
    const listeners = new Set();
    const getLocale = () => current;
    const plurals = new Map();
    const forLocale = (lang, key, ...values) => {
      const entry = messages[lang]?.[key] ?? messages[SOURCE_LOCALE]?.[key];
      let template = entry;
      if (entry && typeof entry === 'object') {
        if (!plurals.has(lang)) plurals.set(lang, new Intl.PluralRules(lang));
        template = entry[plurals.get(lang).select(values[entry.count])];
      }
      if (typeof template !== 'string') throw new Error('Missing classroom message: ' + key);
      return values.length ? template.replace(/\{(\d+)\}/g, (_, i) => String(values[i])) : template;
    };
    const t = (key, ...values) => forLocale(current, key, ...values);
    function setLocale(tag) {
      const next = requireLocale(tag);
      if (next === current) return current;
      current = next;
      for (const fn of listeners) fn(current);
      return current;
    }
    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
    function bind(data) { return bindContent(data, translations, getLocale); }
    const books = bind({ shelf: shelf.map(book => ({ ...book })) }).shelf;
    // Tables made from translated labels are rebuilt only when the language changes.
    // Directory labels and lab entries have a stable ID and two forms in the search index.
    function searchableTable(make) {
      const editions = new Map(), labels = new Map();
      for (const lang of LOCALES) {
        const rows = make((key, ...values) => forLocale(lang, key, ...values));
        editions.set(lang, rows);
        for (const [key, row] of Object.entries(rows)) {
          const id = row.id || key;
          if (!labels.has(id)) labels.set(id, []);
          labels.get(id).push(row.title, row.subtitle, row.keywords);
        }
      }
      for (const rows of editions.values()) {
        for (const [key, row] of Object.entries(rows)) alternateText.set(row, labels.get(row.id || key).join(' '));
      }
      return table(() => editions.get(current));
    }
    function table(make) {
      // Never splice the source edition itself when the factory returns a cached array.
      const initial = make();
      const data = Array.isArray(initial) ? initial.slice() : { ...initial };
      subscribe(() => {
        const next = make();
        if (Array.isArray(data)) data.splice(0, data.length, ...next);
        else {
          for (const key of Object.keys(data)) if (!Object.hasOwn(next, key)) delete data[key];
          Object.assign(data, next);
        }
      });
      return data;
    }
    return Object.freeze({
      mathText,
      get locale() { return current; }, get audioLanguage() { return current === 'en' ? 'en' : 'zh'; },
      t, forLocale, setLocale, subscribe, table, searchableTable, bind, books, normalizeLocale, narrationFor,
      scriptCommand: cmd => cmd && current !== DEFAULT_LOCALE ? cmd + ' --lang ' + current : cmd,
      normalizeSearch, matchesSearch, searchRecords, aliasesFor,
      locales: LOCALES
    });
  }

  const api = { macSpeechRate, mathText, DEFAULT_LOCALE, SOURCE_LOCALE, LOCALES, normalizeLocale, requireLocale, wording, normalizeSearch, matchesSearch, searchRecords, aliasesFor, narrationFor, createLocale, contentRecords, visitText, bindContent, sourceScript };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else window.ClassroomLocale = Object.freeze(api);
})();
