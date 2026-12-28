import locale from '../presentation/i18n/locale.cjs';
import { resolve } from 'node:path';
import { main, options, ROOT, readJson, assert, checkWorkspace } from './lib/common.mjs';
import { assembleUnifiedData, checkUnifiedSources } from './build-unified-presentation.mjs';

await main(async () => {
  const { values } = options(process.argv.slice(2), { validate: { type: 'boolean' }, lang: { type: 'string' } });
  const lang = locale.normalizeLocale(values.lang ?? locale.DEFAULT_LOCALE);
  assert(lang, 'Unsupported language. Use en or zh-CN.');
  const tr = locale.wording(lang);
  if (values.help) return console.log(tr('Inspect the classroom or check its sources and translations.', '查看教室概况，或校验来源与中英文内容。'),
    '\n npm run status | npm run validate | npm run i18n:check [-- --lang en|zh-CN]');
  const { data, researchArchives, inputs, localization } = await assembleUnifiedData();
  if (values.validate) {
    await checkWorkspace(ROOT, await readJson(resolve(ROOT, 'package.json')));
    const sources = (await checkUnifiedSources(localization.messages)).map(file => file.path);
    for (const input of inputs) {
      assert(input.path.startsWith('presentation/') && sources.includes(input.path), tr('Unexpected classroom input: ', '教室输入路径异常：') + input.path);
    }
  }
  console.log(JSON.stringify({
    kind: 'standalone-classroom', project: localization.messages[lang]['common.title'], version: data.project.version,
    entry: '.local/build/presentation.html', preview: 'npm run preview' + (values.lang ? ' -- --lang ' + lang : ''),
    defaultLanguage: locale.DEFAULT_LOCALE, languages: Object.keys(localization.messages), messages: Object.keys(localization.messages.en).length,
    translatedRecords: Object.keys(localization.translations.en).length, guides: Object.keys(localization.guideIds).length,
    zeroCount: data.mathData.zeros.length, references: data.catalog.references.length,
    archives: researchArchives.obj.archives.length, films: researchArchives.obj.storyboards.length,
    ...(values.validate ? { status: 'passed' } : {})
  }, null, 2));
});
