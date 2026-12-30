import assert from 'node:assert/strict';
import locale from '../i18n/locale.cjs';
import { hash, inputWithin } from './common.mjs';

// Standalone Node tools accept both --lang zh-CN and --lang=zh-CN.
// Distinguish an explicit choice from a default so a plain preview URL respects stored preferences.
export function languageOption(argv, flags = ['--lang']) {
  const args = [];
  let language;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const flag = flags.find(name => arg === name || arg.startsWith(name + '='));
    if (!flag) args.push(arg);
    else language = locale.requireLocale(arg === flag ? argv[++i] : arg.slice(flag.length + 1));
  }
  return { args, language, tr: locale.wording(language) };
}

export const DOMAINS = [
  'common', 'story', 'world', 'room', 'books', 'cinema', 'shell', 'app',
  'archives', 'dashboard', 'tools', 'explore', 'reader', 'agent', 'building'
];
const { LOCALES, SOURCE_LOCALE, contentRecords, visitText, sourceScript } = locale;
const folder = 'presentation/i18n';
const paths = [
  'presentation/adapters/localization.mjs', 'presentation/shelf.json',
  folder + '/locale.cjs', folder + '/runtime.js', folder + '/layout.css',
  ...LOCALES.flatMap(lang => DOMAINS.map(domain => folder + '/' + lang + '/' + domain + '.json')),
  folder + '/content.mjs', folder + '/en/content.json', folder + '/zh-CN/content.json',
  folder + '/en/guides.json', folder + '/narration.json'
];
const readJson = async (root, path) => JSON.parse(await inputWithin(root, path));

export async function localizationPaths(root) {
  const docs = await readJson(root, folder + '/en/guides.json');
  return paths.concat(Object.values(docs).map(doc => doc.path));
}

function placeholders(text) {
  return [...new Set(Array.from(text.matchAll(/\{(\d+)\}/g), m => m[1]))].sort();
}

export function checkMessages(messages) {
  const entries = messages[SOURCE_LOCALE];
  assert(entries && Object.keys(entries).length > 0, 'Missing source messages');
  for (const lang of LOCALES) {
    const pack = messages[lang];
    assert(pack, 'Missing language: ' + lang);
    const categories = new Intl.PluralRules(lang).resolvedOptions().pluralCategories;
    for (const key of new Set([...Object.keys(entries), ...Object.keys(pack)])) {
      const entry = pack[key];
      const name = lang + '/' + key;
      assert(Object.hasOwn(entries, key) && entry, 'Missing or empty message: ' + name);
      const source = entries[key];
      const expected = placeholders(typeof source === 'string' ? source : source.other);
      if (typeof entry !== 'string') {
        assert.deepEqual(Object.keys(entry).sort(), ['count', ...categories].sort(), 'Missing or extra plural forms: ' + name);
        assert(Number.isInteger(entry.count) && expected.includes(String(entry.count)), 'Invalid plural count: ' + name);
      }
      for (const value of typeof entry === 'string' ? [entry] : categories.map(category => entry[category])) {
        assert(typeof value === 'string' && value.trim(), 'Missing or empty message: ' + name);
        assert.deepEqual(placeholders(value), expected, 'Mismatched placeholders: ' + name);
        if (lang === 'en') assert(!sourceScript.test(value), 'Untranslated English message: ' + key);
      }
    }
  }
}

// All keys in the offline reader are literals, including chapter bookmarks.
export function messageReferences(source) {
  const reference = /(?:(?:uiText|addChapter|locale\.t)\(\s*['"]|data-i18n(?:-[a-z-]+)?=")([\w.]+)['"]/g;
  return Array.from(source.matchAll(reference), match => match[1]);
}

// The static HTML is visible before JS starts. Keep its labels and accessibility hints
// in sync with the English edition, including the two halves of the top-left wordmark.
function checkShell(html, english) {
  assert(html.includes('<html lang="en">') && html.includes('<title>' + english['common.title'] + '</title>'),
    'Page title must match the English edition');
  assert(html.includes('data-i18n="common.name">' + english['common.name'] + '</b><span>.science</span>'),
    'The header must display the complete site name');
  for (const tag of html.matchAll(/<[a-z][^<>]*\sdata-i18n[^<>]*>/gi)) {
    const attrs = Object.fromEntries(Array.from(tag[0].matchAll(/\s([\w-]+)="([^"]*)"/g), m => [m[1], m[2]]));
    for (const [attr, key] of Object.entries(attrs)) {
      if (!attr.startsWith('data-i18n')) continue;
      const value = attr === 'data-i18n'
        ? html.slice(tag.index + tag[0].length).split('<', 1)[0].trim()
        : attrs[attr.slice('data-i18n-'.length)];
      assert.equal(value, english[key]?.trim(), 'English HTML fallback differs: ' + key);
    }
  }
}

export function checkMessageReferences(messages, sources) {
  const unused = new Set(Object.keys(messages[SOURCE_LOCALE]));
  for (const [path, source] of sources) {
    if (path === 'presentation/unified/page.html') checkShell(source, messages.en);
    for (const key of messageReferences(source)) {
      assert(Object.hasOwn(messages[SOURCE_LOCALE], key), 'Unknown message in ' + path + ': ' + key);
      unused.delete(key);
    }
  }
  assert(!unused.size, 'Unused messages: ' + [...unused].join(', '));
}

// Keep editorial corrections separate from the two historical tracks.
export function checkNarration(films, narration) {
  assert.deepEqual(Object.keys(narration).sort(), films.map(f => f.id).sort(), 'Narration films differ');
  for (const film of films) {
    const tracks = narration[film.id];
    assert.deepEqual(Object.keys(tracks).sort(), film.shots.map(s => s.id).sort(), 'Narration shots differ: ' + film.id);
    for (const [shot, track] of Object.entries(tracks)) {
      const id = film.id + '/' + shot;
      const { title, cue, ...lines } = track;
      for (const [kind, copy] of [['script', lines], ['heading', title]]) {
        assert.deepEqual(Object.keys(copy ?? {}).sort(), [...LOCALES].sort(), 'Narration ' + kind + ' languages differ: ' + id);
        assert(typeof copy.en === 'string' && copy.en.trim() && !sourceScript.test(copy.en), 'Invalid English ' + kind + ': ' + id);
        assert(typeof copy[SOURCE_LOCALE] === 'string' && /\p{Script=Han}/u.test(copy[SOURCE_LOCALE]), 'Invalid Chinese ' + kind + ': ' + id);
      }
      if (cue !== undefined) {
        const visual = film.shots.find(s => s.id === shot).visual;
        // Both sides of 7/8 use the same renderer. Never turn the zero-free side into the example.
        const [left, right] = visual.params?.highlightRegion ?? [];
        const allowed = (cue === 'hypothetical-zero' && visual.type === 'number-line-region' &&
          visual.params.boundary === 7 / 8 && left === 0 && right === 7 / 8) ||
          (cue === 'formal-scope' && visual.type === 'proof-relations' && visual.params.nodes.some(n => n.id === 'apps'));
        assert(allowed, 'Unexpected visual cue: ' + id);
      }
    }
  }
}

// Hash only the original prose of each record, never its translation. A changed claim
// or reading note must be reviewed before the next bilingual build can ship.
export function checkContent(data, translations, { customCatalog = false, corrections = {} } = {}) {
  const expected = new Set();
  for (const [id, record] of contentRecords(data)) {
    const original = {};
    visitText(record, (name, text) => { original[name] = text; });
    if (!Object.keys(original).length) continue;
    if (customCatalog && (id === 'project' || id.startsWith('catalog.'))) continue;
    assert(id && !expected.has(id), 'Duplicate translatable record: ' + id);
    expected.add(id);
    const patch = translations[id];
    assert(patch, 'Missing English record: ' + id);
    assert.equal(patch.sourceSha256, hash(JSON.stringify(original)), 'Review English translation of ' + id);
    // Chinese editorial changes are sparse. The same source digest protects
    // their field paths. Omitted fields still use the original Chinese.
    for (const [key, value] of Object.entries(corrections[id]?.text || {})) {
      assert(Object.hasOwn(original, key), 'Unknown Chinese correction: ' + id + '/' + key);
      assert(typeof value === 'string' && value.trim() && value !== original[key], 'Empty or redundant correction: ' + id + '/' + key);
    }
    assert.deepEqual(Object.keys(patch.text).sort(), Object.keys(original).sort(), 'Translation fields differ: ' + id);
    for (const [key, value] of Object.entries(patch.text)) {
      assert(typeof value === 'string' && value.trim() && !sourceScript.test(value), 'Missing English text: ' + id + '/' + key);
    }
  }
  for (const [id, patch] of Object.entries(corrections)) {
    assert(expected.has(id) && patch?.text && Object.keys(patch.text).length, 'Orphan Chinese correction: ' + id);
  }
  for (const id of Object.keys(translations)) {
    if (customCatalog && (id === 'project' || id.startsWith('catalog.'))) continue;
    assert(expected.has(id), 'Orphan translation: ' + id);
  }
  // A new prose field can fall outside visitText's allowlist. Check the actual bound
  // edition too, without mutating input or inspecting arbitrary user catalogs.
  const builtIn = customCatalog ? { research: data.research, shelf: data.shelf } : data;
  const english = locale.bindContent(structuredClone(builtIn), { en: translations }, () => 'en');
  for (const film of english.research.storyboards) {
    for (const shot of film.shots) delete shot.narration; // Original Chinese track intentionally travels with the film.
  }
  const untranslated = JSON.stringify(english).split('"').find(value => sourceScript.test(value));
  assert(!untranslated, 'Untranslated English field: ' + untranslated?.slice(0, 80));
  for (const film of data.research.storyboards) {
    for (const shot of film.shots) {
      assert(shot.narration?.trim() && /\p{Script=Han}/u.test(shot.narration), 'Missing Chinese narration: ' + film.id + '/' + shot.id);
      assert(shot.narrationEn?.trim() && !sourceScript.test(shot.narrationEn), 'Missing English narration: ' + film.id + '/' + shot.id);
    }
    // Both tracks are authored in the snapshot. A source edit must trigger a review
    // even if the translated title and every diagram label are unchanged.
    const tracks = film.shots.map(({ id, narration, narrationEn }) => [id, narration, narrationEn]);
    assert.equal(translations[film.id]?.tracksSha256, hash(JSON.stringify(tracks)), 'Review bilingual narration: ' + film.id);
  }
}

export async function loadMessages(root) {
  const messages = {};
  for (const lang of LOCALES) {
    const pack = messages[lang] = {};
    for (const domain of DOMAINS) {
      const entries = await readJson(root, folder + '/' + lang + '/' + domain + '.json');
      for (const [key, value] of Object.entries(entries)) pack[domain + '.' + key] = value;
    }
  }
  checkMessages(messages);
  for (const pack of Object.values(messages)) {
    assert.equal(pack['common.title'], pack['common.name'] + '.science', 'Inconsistent site name');
  }
  return messages;
}

export async function loadLocalization(root, { config, research, store, inputs, customCatalog = false }) {
  const messages = await loadMessages(root);
  const shelf = await readJson(root, 'presentation/shelf.json');
  const en = await readJson(root, folder + '/en/content.json');
  const corrections = await readJson(root, folder + '/zh-CN/content.json');
  checkContent({ catalog: config, research, shelf }, en, { customCatalog, corrections });
  const narration = await readJson(root, folder + '/narration.json');
  checkNarration(research.storyboards, narration);
  const guideIds = {};
  const guideTranslations = await readJson(root, folder + '/en/guides.json');
  if (!customCatalog) {
    const originals = config.resources.filter(r => r.path?.startsWith('presentation/guides/'));
    assert.deepEqual(Object.keys(guideTranslations).sort(), originals.map(g => g.id).sort(), 'Missing or extra English guides');
    for (const { id, sha256, path } of originals) {
      const doc = guideTranslations[id];
      assert.equal(doc.sourceSha256, sha256, 'Review English guide: ' + id);
      assert(/^presentation\/i18n\/en\/guides\/[\w-]+\.md$/.test(doc.path), 'Invalid translation path: ' + id);
      const bytes = await inputWithin(root, doc.path);
      assert.equal(hash(bytes), doc.sha256, 'English guide changed: ' + id);
      assert(!sourceScript.test(bytes.toString()), 'Untranslated guide: ' + id);
      const sections = bytes => bytes.toString().match(/^##\s/gm)?.length || 0;
      assert.equal(sections(bytes), sections(await inputWithin(root, path)), 'Guide sections differ: ' + id);
      guideIds[id] = store.add(doc.path, bytes, { role: 'translated-guide', attribution: en['catalog.' + id].text.attribution });
      inputs.push({ scope: id + ':en', path: doc.path, sha256: doc.sha256, bytes: bytes.length });
    }
  } else {
    // Local source-only catalogs supply their own text, even if IDs happen to match.
    for (const key of Object.keys(en)) if (key === 'project' || key.startsWith('catalog.')) delete en[key];
  }
  return { messages, shelf, translations: { en, [SOURCE_LOCALE]: corrections, narration }, guideIds };
}
