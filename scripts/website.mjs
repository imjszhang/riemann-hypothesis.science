// The site consumes a frozen classroom archive. It never builds or selects a development copy.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile, readFile, rename, rm, lstat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, relative } from 'node:path';
import { parseArgs } from 'node:util';
import { ROOT, SEMVER, SHA } from './lib/common.mjs';

const { values } = parseArgs({options: {
  serve: {type: 'boolean'}, port: {type: 'string', default: '4174'}, classroom: {type: 'string'}
}});
const source = join(ROOT, 'website');
const preview = values.classroom !== undefined;
const version = values.classroom ?? (await readFile(join(source, 'classroom.version'), 'utf8')).trim();
assert(SEMVER.test(version), 'Specify an exact classroom release version.');
const output = preview ? join(ROOT, '.local/website-preview', version) : join(ROOT, '.local/website');
const staticFiles = ['style.css', 'site.js', 'assets/zeta.svg', 'assets/sky.svg',
  'assets/observatory.webp', 'assets/observatory.mp4',
  'assets/observatory.zh-CN.webp', 'assets/observatory.zh-CN.mp4',
  'assets/classroom.zh-CN.webp', 'assets/classroom.zh-CN.mp4',
  // Keep the former 67-second recording and its own timed captions for cached pages.
  'assets/tour.mp4', 'assets/tour.en.vtt', 'assets/tour.zh-CN.vtt',
  ...['en', 'zh-CN'].flatMap(lang => ['assets/tour-041.' + lang + '.mp4', 'assets/tour-041.' + lang + '.vtt',
    ...[1, 2, 3, 4].map(floor => 'assets/floor-' + floor + '-' + lang + '.webp')]),
  ...['eclipse', 'waves', 'lamps', 'classroom'].flatMap(scene =>
    ['webp', 'mp4', 'jpg'].map(ext => 'assets/' + scene + '.' + ext))];

// Bind the version to the independent release ledger before changing the site output.
const name = 'classroom.tar.gz';
const archiveName = 'classroom-' + version + '.tar.gz';
const sums = await readFile(join(ROOT, 'classroom/SHA256SUMS'), 'utf8');
function archiveDigest(v) {
  const entry = v + '/classroom-' + v + '.tar.gz';
  const matches = sums.split(/\r?\n/).map(line => line.split('  ')).filter(([, path]) => path === entry);
  assert(matches.length === 1 && matches[0].length === 2 && SHA.test(matches[0][0]), 'Expected one classroom/SHA256SUMS entry for ' + entry);
  return matches[0][0];
}
const checksum = archiveDigest(version);
const release = join(ROOT, '.local/classroom-releases', version);
const file = join(release, archiveName);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const stat = path => lstat(path).catch(error => { if (error.code !== 'ENOENT') throw error; });
assert((await stat(release))?.isDirectory() && (await stat(file))?.isFile(),
  'Restore the existing release archive at ' + file + ' before building the site.');
const archive = await readFile(file);
assert(hash(archive) === checksum, 'Classroom SHA-256 mismatch for ' + archiveName);

// Select only reviewed routes. Adding an inventory never changes the public target.
const previous = {
  '0.2.0-alpha.2': ['0.2.0-alpha.1'],
  '0.3.0': ['0.2.0-alpha.1', '0.2.0-alpha.2', '0.2.0-alpha.3'],
  '0.4.0': ['0.2.0-alpha.1', '0.2.0-alpha.2', '0.2.0-alpha.3', '0.3.0'],
  '0.4.1': ['0.2.0-alpha.1', '0.2.0-alpha.2', '0.2.0-alpha.3', '0.3.0', '0.4.0']
}[version];
let helper;
if (previous) {
  const inventories = JSON.parse(await readFile(join(source, 'upgrade-releases.json'), 'utf8'));
  const releases = {};
  for (const v of [...previous, version]) {
    const record = inventories[v];
    assert(record?.sha256 === archiveDigest(v) && SHA.test(record.files?.['package.json']),
      'Unrecognized upgrade inventory for ' + v);
    releases[v] = record;
  }
  helper = (await readFile(join(source, 'upgrade.mjs'), 'utf8'))
    .replace('/* RELEASE_INVENTORIES */null', () => JSON.stringify({ latest: version, releases }));
  assert(helper.includes(checksum), 'Missing upgrade inventory placeholder.');
}
const instructions = [
  'Classroom v' + version + ' · [Project source](https://github.com/imjszhang/riemann-hypothesis.science)',
  'Download the [classroom package](./' + name + ') from the same directory as this guide. It includes the local CLI, skill and MCP server. Use this exact release for the tour.',
  'Verify the downloaded bytes before extraction. If the SHA-256 differs, refresh the guide and retry once. Stop if it still differs.',
  'SHA-256: `' + checksum + '`',
].join('\n\n');
const index = (await readFile(join(source, 'index.html'), 'utf8')).replaceAll('{{VERSION}}', version)
  .replace(/<p class="upgrade">[\s\S]*?<\/p>/, helper ? '$&' : '');
const guide = (await readFile(join(source, 'agent.md'), 'utf8'))
  .replace('<!-- classroom-source -->', instructions)
  .replace(/<!-- upgrade -->([\s\S]*?)<!-- end-upgrade -->/, helper
    ? (_, block) => block.replace('{{UPGRADE_SHA256}}', hash(helper))
        .replace('{{UPGRADE_SOURCES}}', previous.join(', ')).replace('{{UPGRADE_TARGET}}', version)
    : 'No verified upgrade path is available here. Leave existing installations unchanged.')
  .replace(/<!-- public-download -->([\s\S]*?)<!-- end-public-download -->/,
    preview ? 'This is a local preview. Use only its verified archive.' : '$1');
assert(guide.includes(checksum) && guide.includes('v' + version) && index.includes('v' + version),
  'The website and agent guide must both identify the selected classroom release.');
if (helper) assert(guide.includes(hash(helper)) && guide.includes('](./upgrade.mjs)'),
  'The agent guide must pin the upgrade helper.');
const site = new Map([['index.html', index], ['agent.md', guide], ['LICENSE.txt', await readFile(join(ROOT, 'LICENSE'))]]);
if (helper) site.set('upgrade.mjs', helper);
for (const path of staticFiles) site.set(path, await readFile(join(source, path)));
await mkdir(join(output, 'assets'), { recursive: true });
// Keep the public URL stable. A website-only update leaves the verified file untouched.
const download = join(output, name);
const existing = await stat(download);
const reuse = existing?.isFile() && hash(await readFile(download)) === checksum;
if (!reuse) {
  const temp = download + '.' + randomUUID();
  try {
    await writeFile(temp, archive, { flag: 'wx' });
    await rename(temp, download);
  } finally {
    await rm(temp, { force: true });
  }
}
// A stale CNAME would send GitHub Pages visitors back to the primary site.
await rm(join(output, 'CNAME'), { force: true });
if (!helper) await rm(join(output, 'upgrade.mjs'), { force: true });
for (const [path, data] of site) await writeFile(join(output, path), data);
console.log('Built ' + relative(ROOT, output) + ' · ' + (reuse ? 'reused' : 'copied') +
  ' classroom v' + version + ' · SHA-256 ' + checksum);

if (values.serve) {
  const contentTypes = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg', '.txt': 'text/plain', '.md': 'text/plain', '.css': 'text/css', '.gz': 'application/gzip',
    '.webp': 'image/webp', '.mp4': 'video/mp4', '.vtt': 'text/vtt'};
  const server = createServer(async (request, response) => {
    const file = request.url.split('?')[0].slice(1) || 'index.html';
    if ((file !== name && !site.has(file)) || !['GET', 'HEAD'].includes(request.method)) {
      response.writeHead(404).end('Not found');
      return;
    }
    try {
      const bytes = await readFile(join(output, file));
      const type = contentTypes[extname(file)] ?? 'application/octet-stream';
      const headers = {
        'Content-Type': type.startsWith('text/') ? type + '; charset=utf-8' : type,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Length': bytes.length,
      };
      // Safari probes the first bytes of a video before starting inline playback.
      if (type === 'video/mp4') {
        headers['Accept-Ranges'] = 'bytes';
        headers['Cache-Control'] = 'private, max-age=60';
        const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range ?? '');
        if (range && (range[1] || range[2]) && request.method === 'GET') {
          const start = range[1] ? Number(range[1]) : Math.max(0, bytes.length - Number(range[2]));
          const end = range[1] && range[2] ? Math.min(Number(range[2]), bytes.length - 1) : bytes.length - 1;
          if (start > end) {
            response.writeHead(416, {'Content-Range': 'bytes */' + bytes.length}).end();
            return;
          }
          headers['Content-Length'] = end - start + 1;
          headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + bytes.length;
          response.writeHead(206, headers).end(bytes.subarray(start, end + 1));
          return;
        }
      }
      response.writeHead(200, headers).end(bytes);
    } catch { response.writeHead(500).end('Could not read website build.'); }
  });
  server.listen(Number(values.port), '127.0.0.1', () => {
    console.log('Website preview http://127.0.0.1:' + server.address().port + '/');
  });
}
