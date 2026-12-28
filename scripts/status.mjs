import { resolve } from 'node:path';
import { main, options, ROOT, readJson, assert } from './lib/common.mjs';
import { checkWorkspace } from './lib/project.mjs';
import { assembleUnifiedData, getUnifiedSourcePaths } from './build-unified-presentation.mjs';
import { inputWithin } from '../presentation/adapters/common.mjs';

await main(async () => {
  const { values } = options(process.argv.slice(2), { validate: { type: 'boolean' } });
  if (values.help) return console.log('npm run status | npm run validate');
  const { data, researchArchives, inputs } = await assembleUnifiedData();
  if (values.validate) {
    await checkWorkspace(ROOT, await readJson(resolve(ROOT, 'package.json')));
    const sources = await getUnifiedSourcePaths();
    for (const path of sources) await inputWithin(ROOT, path);
    for (const input of inputs) {
      assert(input.path.startsWith('presentation/') && sources.includes(input.path), 'Unexpected classroom input: ' + input.path);
    }
  }
  console.log(JSON.stringify({
    kind: 'standalone-classroom', project: data.project.name, version: data.project.version,
    entry: '.local/build/presentation.html', preview: 'npm run preview',
    zeroCount: data.mathData.zeros.length, references: data.catalog.references.length,
    archives: researchArchives.obj.archives.length, films: researchArchives.obj.storyboards.length,
    ...(values.validate ? { status: 'passed' } : {})
  }, null, 2));
});
