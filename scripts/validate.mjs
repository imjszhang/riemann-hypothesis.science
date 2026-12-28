import { resolve } from 'node:path';
import { main, options } from './lib/common.mjs';
import { loadProject, validateRepository } from './lib/project.mjs';
import { inspectSciencePackage } from './lib/science-package.mjs';

await main(async () => {
  const { values } = options(process.argv.slice(2), { file: { type: 'string' } });
  if (values.help) return console.log('Usage: npm run archive:validate [-- --file /path/native.science]\nWithout --file: validate repository metadata. With --file: read-only container/inventory preflight; native import remains a separate benchmark.');
  const result = values.file
    ? await inspectSciencePackage(resolve(values.file), { baseline: (await loadProject()).baseline })
    : await validateRepository();
  console.log(JSON.stringify(result, null, 2));
});
