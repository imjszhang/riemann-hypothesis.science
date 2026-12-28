import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';
import { classroomLocale, messages } from '../test-support/locale.mjs';
import { languageOption, checkMessages, checkMessageReferences, checkContent, checkNarration } from '../presentation/adapters/localization.mjs';
import locale from '../presentation/i18n/locale.cjs';
import corrections from '../presentation/i18n/zh-CN/content.json' with { type: 'json' };
import narration from '../presentation/i18n/narration.json' with { type: 'json' };
import translations from '../presentation/i18n/en/content.json' with { type: 'json' };
import catalog from '../presentation/catalog.json' with { type: 'json' };
import research from '../presentation/research/archives.json' with { type: 'json' };
import shelf from '../presentation/shelf.json' with { type: 'json' };
import { runCli } from '../scripts/classroom-cli.mjs';
import { sanitizeFilm } from '../mcp/film-store.mjs';
import { createMcpHandler } from '../mcp/server.mjs';

const runtime = await readFile(new URL('../presentation/i18n/runtime.js', import.meta.url), 'utf8');
const source = { research, catalog, shelf };
const han = /\p{Script=Han}/u;

test('short relations stay together in both editions without binding surrounding prose', () => {
  const compact = text => text.replaceAll(' ', '\u00a0');
  assert.equal(locale.mathText('For 0 < Re(s) < 1, use s = 0.5 as a test.'),
    `For ${compact('0 < Re(s) < 1')}, use ${compact('s = 0.5')} as a test.`);
  assert.equal(locale.mathText('严格条件为 Re(s) > 7/8，边界不计入。'),
    `严格条件为 ${compact('Re(s) > 7/8')}，边界不计入。`);
  assert.equal(locale.mathText('阅读 Family 003 和 Family 384'), '阅读 Family\u00a0003 和 Family\u00a0384');
  assert.equal(locale.mathText('count = 2, index = 11/12'), 'count = 2, index = 11/12');
});

test('English research registers preserve original claim IDs, citations and pinned revisions', async () => {
  // Ignore the table header and the English scene numbers written in Roman numerals.
  const references = text => [...text.matchAll(/^\| (?!(?:ID|[IVX]+) )([A-Z][A-Z0-9-]+) \| (.*)$/gm)]
    .map(([, id, row]) => [id, row.match(/https?:\/\/[^)]+/g) || []]);
  for (const name of ['CLAIMS', 'SOURCES', 'HISTORY']) {
    const [original, english] = await Promise.all(['', '.en'].map(suffix =>
      readFile(new URL(`../research/${name}${suffix}.md`, import.meta.url), 'utf8')));
    assert.ok(english.includes(`](${name}.md)`), name);
    const entries = references(original);
    assert.ok(entries.length, name);
    assert.deepEqual(references(english), entries, name);
    const pins = /\b[a-f0-9]{40}\b/g;
    assert.deepEqual(english.match(pins), original.match(pins), name);
    // Include the history tables without IDs (scenes and blackboards).
    assert.equal(english.match(/^\|/gm).length, original.match(/^\|/gm).length, name);
  }
});

// Exercise the actual boot and persistence code with only its browser dependencies.
function boot(search = '', value, restricted = false) {
  const location = { search, hash: '#read' };
  const history = {
    state: { place: 'room' },
    replaceState(state, _, url) {
      if (restricted) throw new Error('file viewer');
      assert.equal(state, this.state);
      assert(url.endsWith(location.hash));
      location.search = url.split('#')[0];
    }
  };
  const storage = new Map([['cl-locale', value]]);
  const localStorage = {
    getItem(key) { if (restricted) throw new Error('blocked'); return storage.get(key); },
    setItem(key, value) { if (restricted) throw new Error('blocked'); storage.set(key, value); }
  };
  const label = {};
  const button = {
    addEventListener(event, fn) { this[event] = fn; },
    querySelector() { return label; },
    setAttribute(key, value) { this[key] = value; },
    removeAttribute(key) { delete this[key]; }
  };
  const document = {
    documentElement: {},
    getElementById(id) {
      if (id === 'languageToggle') return button;
      assert.equal(id, 'classroom-locales');
      return { textContent: JSON.stringify({ messages, guideIds: { 'guide:beginner-start': 'english' } }) };
    },
    querySelectorAll() { return []; }
  };
  const window = { ClassroomLocale: locale };
  runInNewContext(runtime, { window, document, localStorage, location, history, URLSearchParams, navigator: { language: 'zh-CN' } });
  return { view: window.ClassroomI18n, storage, location, document, button, label };
}

test('first launch is English even on a Chinese browser, with URL then saved preference taking priority', () => {
  assert.equal(locale.createLocale({ messages }).locale, 'en');
  assert.equal(boot().view.locale, 'en');
  assert.equal(boot('?lang=zh-Hans-CN', 'en').view.locale, 'zh-CN');
  assert.equal(boot('?lang=en-US', 'zh-CN').view.locale, 'en');
  assert.equal(boot('?lang=unsupported', 'zh').view.locale, 'zh-CN');
  assert.equal(boot('', 'invalid').view.locale, 'en');
  const { view, button, storage, location, label, document } = boot('?story=3&place=room');
  assert.equal(label.lang, 'zh-CN');
  assert.equal(button['aria-label'], messages.en['common.switch']);
  const observed = [];
  const unsubscribe = view.subscribe(tag => observed.push(tag));
  button.click();
  assert.equal(view.locale, 'zh-CN');
  assert.equal(document.documentElement.lang, 'zh-CN');
  assert.equal(document.title, messages['zh-CN']['common.title']);
  assert.equal(label.lang, 'en');
  assert.equal(storage.get('cl-locale'), 'zh-CN');
  assert.equal(location.search, '?story=3&place=room&lang=zh-CN');
  assert.equal(view.withLanguage('?place=room&lang=en'), '?place=room&lang=zh-CN');
  assert.throws(() => view.changeLanguage('unknown'), /Unsupported/);
  assert.equal(view.changeLanguage('zh'), 'zh-CN');
  assert.deepEqual(observed, ['zh-CN']);
  unsubscribe();
  assert.equal(view.changeLanguage('en'), 'en');
  assert.deepEqual(observed, ['zh-CN']);
  assert.equal(storage.get('cl-locale'), 'en');
  const blocked = boot('', 'zh-CN', true);
  assert.equal(blocked.view.locale, 'en');
  blocked.button.click();
  assert.equal(blocked.view.locale, 'zh-CN');
});

test('switches keep references, evidence fields and IDs intact, without stale translated table keys', () => {
  const view = classroomLocale('en');
  const data = view.bind(structuredClone(source));
  const book = view.books.find(b => b.id === 'book:open-questions');
  const claim = data.research.claims[0];
  const glossary = view.table(() => ({ [book.title]: book.id }));
  const rows = view.table(() => [book.title]);
  const enTitle = book.title;
  assert.equal(view.books.length, 23);
  assert.equal(enTitle, 'Open questions');
  assert.deepEqual(Object.keys(glossary), [enTitle]);
  const visibleEnglish = JSON.stringify(data, (key, v) => key === 'narration' ? undefined : v);
  assert.equal(visibleEnglish.match(/.{0,15}\p{Script=Han}.{0,20}/u)?.[0], undefined);
  assert.deepEqual(data.research.sources.map(s => s.url), research.sources.map(s => s.url));
  assert.deepEqual(data.research.claims.map(c => c.id), research.claims.map(c => c.id));
  assert.deepEqual(data.catalog.resources.map(r => r.sha256), catalog.resources.map(r => r.sha256));
  view.setLocale('zh-CN');
  assert.equal(book.title, '未解之谜与展望');
  assert.equal(view.books.find(b => b.id === book.id), book);
  assert.equal(data.research.claims[0], claim);
  const expected = structuredClone(source);
  for (const [id, record] of locale.contentRecords(expected)) {
    locale.visitText(record, (key, raw, parent, prop) => {
      parent[prop] = corrections[id]?.text[key] ?? raw;
    });
  }
  for (const film of expected.research.storyboards) for (const shot of film.shots) {
    const script = narration[film.id][shot.id];
    shot.title = script.title['zh-CN'];
    if (script.cue) shot.classroomCue = script.cue;
    shot.narration = script['zh-CN'];
    shot.narrationEn = script.en;
  }
  assert.deepEqual(data, expected);
  assert.deepEqual(Object.keys(glossary), [book.title]);
  assert.deepEqual(rows, [book.title]);
  view.setLocale('en');
  assert.equal(book.title, enTitle);
  assert.deepEqual(rows, [enTitle]);
  assert.deepEqual(Object.keys(glossary), [enTitle]);
  const { view: reader } = boot();
  const item = { id: 'guide:beginner-start', content: { resourceId: 'original' } };
  reader.bindCatalog({ catalog: { references: [item], deliverables: [] } });
  assert.equal(item.content.resourceId, 'english');
  reader.changeLanguage('zh');
  assert.equal(item.content.resourceId, 'original');
});

test('translation checks reject absent or unused keys, mismatched placeholders, stale claims and missing narration', () => {
  const packs = { en: { 'app.page': 'Page {0}' }, 'zh-CN': { 'app.page': '第 {0} 页' } };
  checkMessages(packs);
  for (const value of ['', 'Page {1}', '第 {0} 页', 'Page（{0}）']) {
    assert.throws(() => checkMessages({ ...packs, en: { 'app.page': value } }), /Missing|placeholder|Untranslated/);
  }
  assert.throws(() => checkMessages({ ...packs, en: {} }), /Missing/);
  checkMessageReferences(packs, [['view', "uiText('app.page', 1)"]]);
  assert.throws(() => checkMessageReferences(packs, [['view', '<p data-i18n-title="app.missing">']]), /Unknown message/);
  assert.throws(() => checkMessageReferences(packs, []), /Unused messages/);
  checkContent(source, translations);
  const changed = structuredClone(source);
  changed.research.claims[0].statement += '新版本';
  assert.throws(() => checkContent(changed, translations), /Review English translation/);
  assert.throws(() => checkContent(source, { ...translations, absent: {} }), /Orphan translation/);
  const missing = structuredClone(source);
  delete missing.research.storyboards[0].shots[0].narrationEn;
  assert.throws(() => checkContent(missing, translations), /Missing English narration/);
  const changedShot = structuredClone(source);
  const shot = changedShot.research.storyboards[0].shots[0];
  shot.narration += '改动';
  assert.throws(() => checkContent(changedShot, translations), /Review bilingual narration/);
  shot.narration = 'English inserted into the source track';
  assert.throws(() => checkContent(changedShot, translations), /Missing Chinese narration/);
});

test('the classroom script covers each shot, preserves the source and rejects gaps or mixed languages', () => {
  checkContent(source, translations, { corrections });
  const bad = { 'sb:family-003': { text: { 'shots.s1.duration': '10' } } };
  assert.throws(() => checkContent(source, translations, { corrections: bad }), /Unknown Chinese correction/);
  checkNarration(research.storyboards, narration);
  const copy = structuredClone(narration);
  const film = research.storyboards[0], shot = film.shots[0];
  const track = copy[film.id][shot.id];
  const heading = track.title.en;
  track.title.en = '中文';
  assert.throws(() => checkNarration(research.storyboards, copy), /English heading/);
  track.title.en = heading;
  track.cue = 'hypothetical-zero';
  assert.throws(() => checkNarration(research.storyboards, copy), /Unexpected visual cue/);
  delete track.cue;
  track.en += '。';
  assert.throws(() => checkNarration(research.storyboards, copy), /English script/);
  track.en = 'A line';
  track['zh-CN'] = 'A line';
  assert.throws(() => checkNarration(research.storyboards, copy), /Chinese script/);
  delete copy[film.id][shot.id];
  assert.throws(() => checkNarration(research.storyboards, copy), /shots differ/);
  const view = classroomLocale('en');
  const bound = view.bind({ research: structuredClone(research) });
  for (const f of bound.research.storyboards) for (const s of f.shots) {
    const track = narration[f.id][s.id];
    assert.equal(s.title, track.title.en);
    view.setLocale('zh-CN');
    assert.equal(s.title, track.title['zh-CN']);
    // These labels are legible in the graphics but mispronounced by the Chinese voice.
    assert.doesNotMatch(s.narration, /\bMIT\b|\bGRH\b|\bERH\b|ζ|万行代码/);
    view.setLocale('en');
    assert.equal(s.classroomCue, track.cue);
    assert.equal(s.narration, narration[f.id][s.id]['zh-CN']);
    assert.equal(s.narrationEn, narration[f.id][s.id].en);
  }
  checkContent(source, translations); // The original two-track digest must still match.
});

test('the lamp exercise uses the heights in the classroom table and subtracts before rounding', async () => {
  const guides = await Promise.all(['i18n/en/', ''].map(prefix =>
    readFile(new URL(`../presentation/${prefix}guides/beginner-start.md`, import.meta.url), 'utf8')
  ));
  const csv = await readFile(new URL('../presentation/assets/zeros-100.csv', import.meta.url), 'utf8');
  const [first, second, third] = csv.trim().split(/\r?\n/).slice(1, 4).map(row => Number(row.split(',')[1]));
  const fromDisplay = Number(third.toFixed(4)) - Number(second.toFixed(4));
  assert.notEqual((third - second).toFixed(4), fromDisplay.toFixed(4));
  for (const value of [first, second, third, second - first, third - second, fromDisplay]) {
    for (const guide of guides) assert(guide.includes(value.toFixed(4)), 'Check the worked example for ' + value.toFixed(4));
  }
});

test('the hypothetical zero belongs to the side left open by the bound', () => {
  const tracks = structuredClone(narration);
  const example = tracks['sb:family-003'].s4;
  assert.equal(example.cue, 'hypothetical-zero');
  assert.match(example.title.en, /3\/4/);
  assert.equal(tracks['sb:family-003'].s5.cue, 'formal-scope');
  tracks['sb:family-003'].s2.cue = example.cue;
  assert.throws(() => checkNarration(research.storyboards, tracks), /Unexpected visual cue/);
});

test('all built-in shots follow the selected language and user films retain their original voice on fallback', () => {
  const shots = research.storyboards.flatMap(f => f.shots);
  assert.equal(research.storyboards.length, 3);
  assert.equal(shots.length, 20);
  for (const shot of shots) {
    assert.match(shot.narration, han);
    assert.doesNotMatch(shot.narrationEn, han);
    assert.deepEqual(locale.narrationFor(shot, 'en'), { lang: 'en', text: shot.narrationEn });
    assert.deepEqual(locale.narrationFor(shot, 'zh-CN'), { lang: 'zh', text: shot.narration });
  }
  const input = { title: 'Notes', language: 'en', shots: [{ narration: 'One wave', visual: { type: 'title-card' } }] };
  const original = sanitizeFilm(input);
  assert.equal(original.language, 'en');
  assert.equal(sanitizeFilm({ ...input, language: 'en-GB' }).language, 'en');
  assert.deepEqual(locale.narrationFor(original.shots[0], 'zh', original.language), { lang: 'en', text: 'One wave' });
  input.shots[0].narrationZh = '一道波';
  const both = sanitizeFilm(input);
  assert.deepEqual(locale.narrationFor(both.shots[0], 'zh-CN', both.language), { lang: 'zh', text: '一道波' });
  assert.deepEqual(locale.narrationFor({ narration: '原文' }, 'en'), { lang: 'zh', text: '原文' });
});

test('English inflection uses the specified count and validates all word forms', () => {
  const view = classroomLocale('en');
  assert.equal(view.t('app.count', 0), '0 items');
  assert.equal(view.t('app.count', 1), '1 item');
  assert.equal(view.t('app.count', 21), '21 items');
  assert.match(view.t('tools.progress', 123, 1), /1 zero found/);
  assert.match(view.t('tools.progress', 1, 12), /12 zeros found/);
  view.setLocale('zh-CN');
  assert.match(view.t('app.count', 1), /1.*项/);
  const other = '{0} items';
  for (const bad of [{ count: 0, other }, { count: 1, one: '{0} item', other },
    { count: 0, one: '{1} item', other }, { count: 0, one: '一项', other }]) {
    assert.throws(() => checkMessages({ en: { count: bad }, 'zh-CN': { count: '{0} 项' } }));
  }
});

test('Latin-only titles, map labels and film frames use the punctuation of the active edition', () => {
  const snapshot = structuredClone(research);
  const view = classroomLocale('en');
  view.bind({ research: snapshot });
  const paper = snapshot.sources.find(item => item.id === 'src:oai-003-paper');
  const label = snapshot.map.nodes.find(item => item.id === 'node:oai-78');
  assert.match(paper.title, /Hypothesis \(September 30, 2026\)/);
  assert.doesNotMatch(label.label, /：/);
  for (const board of snapshot.storyboards) {
    for (const shot of board.shots) assert.doesNotMatch(JSON.stringify(shot.visual), locale.sourceScript);
  }
  view.setLocale('zh-CN');
  assert.match(paper.title, /（September 30, 2026）/);
  assert.match(label.label, /：/);
  const film = snapshot.storyboards.find(b => b.id === 'sb:family-384');
  const params = film.shots.find(s => s.id === 's5').visual.params;
  const zeta = params.nodes.find(n => n.id === 'zeta');
  assert.match(zeta.label, /戴德金/);
  assert.match(params.edges[0].label, /推论 1\.2/);
  view.setLocale('en');
  assert.match(zeta.label, /Dedekind/);
  assert.match(params.edges[0].label, /Corollary 1\.2/);
});

test('Agent searches both editions offline, with English defaults and consistent guide hashes', async () => {
  const { data: books } = await runCli(['books']);
  const { data: chinese } = await runCli(['books', '--lang', 'zh-CN']);
  assert.equal(books.length, 23);
  assert.deepEqual(books.map(b => b.id), chinese.map(b => b.id));
  assert.equal(books.find(b => b.id === 'book:open-questions').title, 'Open questions');
  assert.equal(chinese.find(b => b.id === 'book:open-questions').title, '未解之谜与展望');
  const handler = await createMcpHandler({ autoServe: false });
  try {
    const [a, b] = await Promise.all([
      handler.callTool('research_search', { query: '未解之谜' }),
      handler.callTool('research_search', { query: 'Open questions', lang: 'zh' })
    ]);
    assert.equal(a.books[0].title, 'Open questions');
    assert.equal(b.books[0].title, '未解之谜与展望');
    const film = { id: 'sb:family-003' };
    const { data: english } = await handler.callTool('research_read', film);
    const { data: original } = await handler.callTool('research_read', { ...film, lang: 'zh-CN' });
    assert.equal(english.shots[2].narration, narration[film.id].s3.en);
    assert.equal(original.shots[2].narration, narration[film.id].s3['zh-CN']);
    assert.equal(english.language, 'en');
    assert.equal(original.language, 'zh');
    assert.deepEqual(english.shots.map(s => s.narration), original.shots.map(s => s.narrationEn));
    assert.deepEqual(english.shots.map(s => s.narrationZh), original.shots.map(s => s.narration));
    const id = 'kb:source-guide';
    const { data: en } = await handler.callTool('research_read', { id });
    const { data: zh } = await handler.callTool('research_read', { id, lang: 'zh-CN' });
    assert.equal(en.sourceSha256, zh.sha256);
    for (const doc of [en, zh]) {
      const bytes = await readFile(new URL('../' + doc.path, import.meta.url));
      assert.equal(createHash('sha256').update(bytes).digest('hex'), doc.sha256);
    }
    await assert.rejects(handler.callTool('classroom_set_language', { lang: 'invalid' }), /Unsupported/);
    await assert.rejects(handler.callTool('research_read', { id, lang: 'invalid' }), /Unsupported/);
  } finally { await handler.close(); }
});

test('both header editions include the domain and the static HTML matches the English controls', async () => {
  assert.equal(messages.en['common.name'], 'Riemann-Hypothesis');
  assert.equal(messages.en['common.title'], 'Riemann-Hypothesis.science');
  assert.equal(messages['zh-CN']['common.title'], '黎曼猜想.science');
  const file = 'presentation/unified/page.html';
  const html = await readFile(new URL('../' + file, import.meta.url), 'utf8');
  const check = page => checkMessageReferences(messages, [[file, page]]);
  assert.throws(() => check(html.replace('<span>.science</span>', '')), /complete site name/);
  assert.throws(() => check(html.replace('title="Pick up iPad"', 'title="旧标签"')), /English HTML fallback/);
  const added = structuredClone(source);
  added.research.archives[0].extraSummary = '尚未纳入翻译的新字段';
  assert.throws(() => checkContent(added, translations), /Untranslated English field/);
});

test('search tables keep both editions and row identity after repeated switches', () => {
  const view = classroomLocale('en');
  const entries = view.searchableTable(t => [
    { id: 'quiz', title: t('app.quizKeywords') },
    { id: 'table', title: t('app.zeroKeywords') }
  ]);
  const english = entries.slice();
  assert(view.matchesSearch('７／８ Alpoge', 'Alpöge 7/8'));
  assert(!view.matchesSearch('Alpoge spacing', 'Alpöge 7/8'));
  for (const lang of ['zh-CN', 'en', 'zh', 'en']) {
    view.setLocale(lang);
    assert.deepEqual(entries.map(row => row.id), ['quiz', 'table']);
    assert(view.matchesSearch('quiz 问答', view.aliasesFor(entries[0])));
    assert(view.matchesSearch('数据表 data-table', view.aliasesFor(entries[1])));
    assert.equal(entries[0].title, view.t('app.quizKeywords'));
    if (lang === 'en') assert.equal(entries[0], english[0]);
    assert(!JSON.stringify(entries).includes('aliases'));
  }
});

test('Agent finds Chinese and English titles in the same order and reads matching claims', async () => {
  const mcp = await createMcpHandler({ autoServe: false });
  try {
    for (const query of ['Alpoge 证明', '7／8', '零点', '未解之谜', 'mpmath', 'Alpöge']) {
      const [en, zh] = await Promise.all(['en', 'zh-CN'].map(lang =>
        mcp.callTool('research_search', { query, lang })));
      for (const key of ['books', 'archives', 'claims', 'sources', 'catalog', 'storyboards']) {
        assert.deepEqual(en[key].map(row => row.id), zh[key].map(row => row.id), query + '/' + key);
      }
      assert.doesNotMatch(JSON.stringify({ ...en, query: '' }), han);
    }
    const results = await mcp.callTool('research_search', { query: 'Alpoge 证明', limit: 1 });
    assert.equal(results.archives[0].id, 'archive:alpoge-rh');
    assert.equal(results.storyboards[0].id, 'sb:alpoge-rh');
    assert.equal(results.catalog[0].id, 'lit:alpoge-remark-2026');
    const { data: english } = await mcp.callTool('research_read', { id: 'claim:finite-not-proof' });
    const { data: chinese } = await mcp.callTool('research_read', { id: english.id, lang: 'zh' });
    assert.deepEqual(english.sourceIds, chinese.sourceIds);
    assert.doesNotMatch(english.statement, han);
    assert.match(chinese.statement, /不能证明/);
  } finally { await mcp.close(); }
});

test('MCP localizes descriptions and resources per request, with explicit language taking precedence', async () => {
  const mcp = await createMcpHandler({ autoServe: false });
  const request = async (method, params = {}) => {
    const response = await mcp.handleMessage({ jsonrpc: '2.0', id: 1, method, params });
    assert(!response.error, response.error?.message);
    return response.result;
  };
  try {
    const meta = { _meta: { locale: 'zh-CN' } };
    const { tools: en } = await request('tools/list');
    const { tools: zh } = await request('tools/list', meta);
    assert.doesNotMatch(JSON.stringify(en), han);
    assert.deepEqual(en.map(t => t.name), zh.map(t => t.name));
    for (const tool of zh) assert.match(tool.description, han);
    const script = en.find(t => t.name === 'research_run_script');
    assert.deepEqual(script.inputSchema.properties.lang.enum, ['en', 'zh-CN', 'zh']);
    const shelfUri = 'riemann://shelf/catalog';
    const read = async params => JSON.parse((await request('resources/read', params)).contents[0].text);
    const [original, translated, explicit] = await Promise.all([
      read({ uri: shelfUri, ...meta }), read({ uri: shelfUri }), read({ uri: shelfUri + '?lang=en', ...meta })
    ]);
    assert.deepEqual(translated, explicit);
    assert.notEqual(original[0].title, translated[0].title);
    const summary = await read({ uri: 'riemann://archives/summary?lang=zh' });
    assert.match(summary.archives[0].title, han);
    assert.doesNotMatch(JSON.stringify((await request('resources/list')).resources), han);
    assert.match((await request('resources/list', meta)).resources[0].name, han);
    const name = 'research_read', id = 'book:open-questions';
    const r = await request('tools/call', { ...meta, name, arguments: { id } });
    assert.match(JSON.parse(r.content[0].text).data.title, han);
    const next = await request('tools/call', { name, arguments: { id } });
    assert.equal(JSON.parse(next.content[0].text).data.title, 'Open questions');
  } finally { await mcp.close(); }
});

test('CLI localizes help and validation without a preview server', async () => {
  const { text: help } = await runCli(['--help']);
  assert.doesNotMatch(help, han);
  assert.match(help, /language \[en\|zh-CN\]/);
  for (const argv of [['--help', '--lang', 'zh-CN'], ['--lang=zh', 'help'], ['run', '--lang', 'zh', '-h']]) {
    const { text } = await runCli(argv);
    assert.match(text, /切换全站语言/);
    assert.match(text, /explore_critical_strip_map/);
  }
  await assert.rejects(runCli(['run', 'zero_calculator', '--first', '0', '--lang', 'zh']), /参数 first/);
  await assert.rejects(runCli(['run', 'toString', '--lang', 'zh']), /白名单/);
  await assert.rejects(runCli(['read', 'absent', '--lang', 'zh']), /资料 ID/);
  await assert.rejects(runCli(['run', 'zero_spacing', '--lang', 'de']), /Unsupported/);
});

test('language options keep a plain preview link distinct from an explicit edition', () => {
  const plain = languageOption(['--serve']);
  assert.equal(plain.language, undefined);
  assert.equal(plain.tr('English', '中文'), 'English');
  for (const opt of [['--lang', 'zh-CN'], ['--lang=zh'], ['--language', 'zh-Hans']]) {
    const { args, language, tr } = languageOption(['--serve', ...opt, '--port', '0'], ['--lang', '--language']);
    assert.deepEqual(args, ['--serve', '--port', '0']);
    assert.equal(language, 'zh-CN');
    assert.equal(tr('English', '中文'), '中文');
  }
  assert.equal(languageOption(['--lang=en']).language, 'en');
  assert.throws(() => languageOption(['--lang']), /Unsupported/);
  assert.throws(() => languageOption(['--lang=es']), /Unsupported/);
});
