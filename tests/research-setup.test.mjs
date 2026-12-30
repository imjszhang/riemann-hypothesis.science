import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { cacheResearchWheels, plotTargets, prepareResearch, researchWheels } from '../mcp/research-setup.mjs';

async function scratch(t) {
  const dir = await mkdtemp(join(tmpdir(), 'classroom-env-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

test('numeric setup only needs mpmath, plot locks are complete for each target', () => {
  const numeric = researchWheels('numeric');
  assert.equal(numeric.length, 1);
  assert.match(numeric[0].file, /^mpmath-.+-py3-none-any\.whl$/);
  for (const platform of ['linux-arm64', 'linux-x64', 'win32-x64', 'darwin-arm64', 'darwin-x64']) {
    for (const minor of [10, 11, 12, 13, 14]) {
      const target = platform + '-3.' + minor;
      assert.ok(plotTargets.includes(target));
      const wheels = researchWheels('plots', target);
      assert.deepEqual(wheels.map(w => w.file.split('-')[0]).sort(), [
        'contourpy', 'cycler', 'fonttools', 'kiwisolver', 'matplotlib', 'mpmath', 'numpy',
        'packaging', 'pillow', 'pyparsing', 'python_dateutil', 'six'
      ]);
      for (const w of wheels) {
        assert.match(w.file, new RegExp('-(py[23](?:.py3)?-none-any|cp3' + minor + '-cp3' + minor + '-[a-z0-9._]+)\\.whl$'));
        assert.match(w.path, /^[a-f0-9]{2}\/[a-f0-9]{2}\/[a-f0-9]{60}$/);
        assert.match(w.sha256, /^[a-f0-9]{64}$/);
        assert.ok(w.bytes > 0 && w.bytes < 25 * 1024 ** 2);
      }
    }
  }
  assert.throws(() => researchWheels('plots', 'unknown'), /RIEMANN_PYTHON/);
});

test('wrong wheel bytes from a local HTTP cache are never installed or cached', async t => {
  const dir = await scratch(t);
  const [wheel] = researchWheels('numeric');
  let request;
  const server = createServer((req, res) => {
    request = req.url;
    res.end(Buffer.alloc(wheel.bytes));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const source = 'http://127.0.0.1:' + server.address().port + '/research-deps';
  await assert.rejects(cacheResearchWheels({ dir, profile: 'numeric', source }), /SHA-256 mismatch/);
  assert.equal(request, '/research-deps/' + wheel.file);
  assert.deepEqual(await readdir(dir), []);
  await assert.rejects(cacheResearchWheels({ dir, profile: 'numeric', source: 'http://example.com' }), /HTTPS/);
});

test('invalid local cache and invalid Python fail without altering an existing project', async t => {
  const rootDir = await scratch(t);
  const dir = join(rootDir, 'cache');
  await writeFile(join(rootDir, researchWheels('numeric')[0].file), 'partial');
  await assert.rejects(cacheResearchWheels({ dir, profile: 'numeric', source: rootDir }), /size mismatch/);
  assert.deepEqual(await readdir(dir), []);
  const saved = process.env.RIEMANN_PYTHON;
  process.env.RIEMANN_PYTHON = join(rootDir, 'no-python');
  try {
    await assert.rejects(prepareResearch({ rootDir, lang: 'zh-CN' }), /无法运行 RIEMANN_PYTHON/);
    assert.ok(!(await readdir(rootDir)).includes('.local'));
  } finally {
    if (saved === undefined) delete process.env.RIEMANN_PYTHON;
    else process.env.RIEMANN_PYTHON = saved;
  }
});

test('mislabelled HTTP byte ranges cannot modify the research cache', async t => {
  const dir = await scratch(t);
  const ranges = [];
  const server = createServer((req, res) => {
    ranges.push(req.headers.range);
    res.writeHead(206, { 'Content-Range': 'bytes 1-2/3' });
    res.end('xx');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  await assert.rejects(cacheResearchWheels({
    dir, profile: 'plots', target: 'linux-arm64-3.11',
    source: 'http://127.0.0.1:' + server.address().port + '/research-deps/'
  }), /Invalid wheel response/);
  assert.ok(ranges.length && ranges.every(r => r === 'bytes=0-1048575'));
  assert.deepEqual(await readdir(dir), []);
});

test('offline setup gives recovery instructions in the requested language without trusting a broken wheel', async t => {
  const root = await scratch(t);
  const dir = join(root, 'cache');
  const opts = { dir, profile: 'numeric', source: root, lang: 'zh-CN' };
  const [wheel] = researchWheels('numeric');
  assert.throws(() => researchWheels('plots', 'unknown', 'zh-CN'), /绘图依赖包.*RIEMANN_PYTHON/);
  await assert.rejects(cacheResearchWheels({ ...opts, source: 'http://example.org' }), /请将 RIEMANN_RESEARCH_ASSETS.*HTTPS/);
  await assert.rejects(cacheResearchWheels(opts), /找不到文件.*请将 RIEMANN_RESEARCH_ASSETS/);
  await writeFile(join(root, wheel.file), 'partial');
  await assert.rejects(cacheResearchWheels(opts), /依赖包大小不符.*请将 RIEMANN_RESEARCH_ASSETS/);
  await writeFile(join(root, wheel.file), Buffer.alloc(wheel.bytes));
  await assert.rejects(cacheResearchWheels({ ...opts, lang: 'zh' }), /SHA-256 校验不符.*已校验依赖包/);
  await assert.rejects(cacheResearchWheels({ ...opts, lang: 'en' }), /SHA-256 mismatch.*Set RIEMANN_RESEARCH_ASSETS/);
  assert.deepEqual(await readdir(dir), []);
});
