// Reuse the classroom's grid and CSV export without starting a preview.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { classroomLocale } from '../../../test-support/locale.mjs';

if (!process.argv[2]) throw new Error('Specify a new output directory');
const target = resolve(process.argv[2]);
const root = new URL('../../../presentation/', import.meta.url);
const window = { ClassroomI18n: classroomLocale('en') };
for (const file of ['research-tools.js', 'building-terrain.js']) {
  const source = await readFile(new URL('unified/' + file, root), 'utf8');
  runInNewContext(source, { window }, { filename: file });
}
const table = await readFile(new URL('assets/zeros-100.csv', root), 'utf8');
const heights = table.trim().split('\n').slice(1).map(row => Number(row.split(',')[1]));
const { grid, csv } = window.ClassroomTerrain;
await mkdir(target);
for (const [n, zoom] of [[1, 'wide'], [1, 'near'], [2, 'detail'], [14, 'wide'], [28, 'wide'], [28, 'detail']]) {
  const data = grid(heights, n, zoom, window.ResearchTools.math.zetaValue);
  await writeFile(join(target, n + '-' + zoom + '.csv'), csv(data), { flag: 'wx' });
}
