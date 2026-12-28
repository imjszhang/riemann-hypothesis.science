import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArxivFeed, runResearchUpdate } from '../scripts/update-research.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const archivesPath = resolve(root, 'presentation/research/archives.json');

function feed(entries) {
  return '<?xml version="1.0"?><feed>' + entries.map(e => `<entry><id>${e.id}</id><title>${e.title}</title><summary>${e.summary || ''}</summary><published>${e.published}T00:00:00Z</published><updated>${e.updated || e.published}T00:00:00Z</updated><author><name>${e.author || 'A'}</name></author></entry>`).join('') + '</feed>';
}

function mockFetch({ fail = [], clayHash = 'clay-v1', historyHas384 = true } = {}) {
  const calls = [];
  const impl = async (url, opts) => {
    calls.push(url);
    const u = String(url);
    if (fail.some(f => u.includes(f))) throw new Error('simulated failure ' + fail.join(','));
    const ok = body => ({ ok: true, status: 200, text: async () => typeof body === 'string' ? body : JSON.stringify(body), json: async () => typeof body === 'string' ? JSON.parse(body) : body });
    if (u.includes('api.github.com/repos/openai/math/commits')) return ok([{ sha: 'a'.repeat(40), html_url: 'https://github.com/openai/math/commit/' + 'a'.repeat(40), commit: { committer: { date: '2026-12-30T10:00:00Z' }, message: 'Add new formalization' } }]);
    if (u.includes('raw.githubusercontent.com/openai/math/main/history.md')) return ok(historyHas384 ? '## December 12, 2026\n* The extended Riemann hypothesis for Dedekind zeta functions\n\n## December 30, 2026\n* Another new manuscript' : '## December 30, 2026\n* Withdrawn item');
    if (u.includes('leanprover-community/riemann-hypothesis/commits')) return ok([{ sha: 'b'.repeat(40), commit: { committer: { date: '2026-11-25T00:00:00Z' } } }]);
    if (u.includes('lsernau/grh-lean/commits')) return ok([{ sha: 'c'.repeat(40), html_url: 'https://github.com/lsernau/grh-lean/commit/' + 'c'.repeat(40), commit: { committer: { date: '2026-12-29T00:00:00Z' } } }]);
    if (u.includes('math.mit.edu/~drew/grh/')) return ok('<title>Verification files for the Lean proof of the Riemann Hypothesis</title><p>Page last updated 2026-12-30 12:00 UTC. All checks have finished.</p>');
    if (u.includes('math.mit.edu/~drew/shortgrh/')) return ok('<title>Verification files for the shorter Lean proof of RH</title><p>Page last updated 2026-12-24 20:58 UTC.</p>');
    if (u.includes('claymath.org')) return ok(`<html><body>Riemann Hypothesis ${clayHash}</body></html>`);
    if (u.includes('export.arxiv.org')) return ok(feed([
      { id: 'http://arxiv.org/abs/2612.99999v1', title: 'A new quasi-Riemann hypothesis criterion', summary: 'We study the Riemann hypothesis and Dedekind zeta functions.', published: '2026-12-28' },
      { id: 'http://arxiv.org/abs/2611.00001v1', title: 'Old Riemann hypothesis paper', summary: 'Old paper.', published: '2026-11-01' },
      { id: 'http://arxiv.org/abs/2612.88888v1', title: 'Cooking with prime numbers', summary: 'A passing mention of prime.', published: '2026-12-28' },
      { id: 'http://arxiv.org/abs/2612.41354v2', title: 'Criteria for the quasi-Riemann hypothesis for automorphic L-functions', summary: 'Updated version.', published: '2026-12-24', updated: '2026-12-28' }
    ]));
    return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
  };
  impl.calls = calls;
  return impl;
}

test('arXiv Atom feed parser extracts ids, dates, authors and decodes entities', () => {
  const entries = parseArxivFeed(feed([{ id: 'http://arxiv.org/abs/2612.41354v1', title: 'Criteria &amp; tests', summary: 'A &lt; B', published: '2026-12-24', updated: '2026-12-27', author: 'Keiju Sono' }]));
  assert.equal(entries.length, 1);
  assert.equal(entries[0].arxivId, '2612.41354');
  assert.equal(entries[0].title, 'Criteria & tests');
  assert.equal(entries[0].summary, 'A < B');
  assert.equal(entries[0].published, '2026-12-24');
  assert.equal(entries[0].updated, '2026-12-27');
  assert.deepEqual(entries[0].authors, ['Keiju Sono']);
});

test('update program produces candidates for new/modified/stale, filters keyword noise, dedupes and records failures', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'research-update-'));
  try {
    const outPath = join(dir, 'candidates.json');
    const statePath = join(dir, 'state.json');
    const before = await readFile(archivesPath, 'utf8');
    const report = await runResearchUpdate({ archivesPath, outPath, statePath, fetchImpl: mockFetch(), now: new Date('2026-12-27T12:00:00Z') });
    assert.equal(report.snapshotAsOf, '2026-12-27');
    assert.equal(report.sources.find(s => s.id === 'openai-math').ok, true);
    assert.equal(report.sources.find(s => s.id === 'arxiv').ok, true);
    // added: openai lean/docs, openai history, arxiv new direct paper (not old, not keyword noise)
    const addedKeys = report.added.map(x => x.key);
    assert(addedKeys.some(k => k.startsWith('oai-lean-docs:')));
    assert(addedKeys.some(k => k.startsWith('oai-history:')));
    assert(addedKeys.includes('arxiv:2612.99999'));
    assert(!addedKeys.some(k => k.includes('2611.00001')), 'papers before snapshot are not re-added');
    assert(!addedKeys.some(k => k.includes('2612.88888')), 'keyword noise (mentioned only) is filtered out');
    // modified: short proof commit, MIT main page, arXiv v2 revision
    assert(report.modified.some(x => x.key.startsWith('lsernau-grh:')));
    assert(report.modified.some(x => x.key.startsWith('mit-main:2026-12-30')));
    assert(report.modified.some(x => x.key.includes('2612.41354')));
    assert(!report.modified.some(x => x.key.startsWith('mit-short:')), 'unchanged MIT short page is not a candidate');
    assert.equal(report.stale.length, 0, 'no stale entries when all sources succeed');
    // file written and archives unchanged
    const written = JSON.parse(await readFile(outPath, 'utf8'));
    assert.equal(written.counts.added, report.added.length);
    assert.equal(await readFile(archivesPath, 'utf8'), before, 'official archives are never modified by the update program');
    // repeat run: same candidates, no duplicates
    const again = await runResearchUpdate({ archivesPath, outPath, statePath, fetchImpl: mockFetch(), now: new Date('2026-12-27T13:00:00Z') });
    assert.equal(new Set(again.added.map(x => x.key)).size, again.added.length, 'no duplicate added keys');
    assert.equal(again.added.length, report.added.length);
    assert.equal(new Set(again.modified.map(x => x.key)).size, again.modified.length);
    // Clay page change is detected on the next run via stored page hash
    const clayChanged = await runResearchUpdate({ archivesPath, outPath: join(dir, 'c2.json'), statePath, fetchImpl: mockFetch({ clayHash: 'clay-v2' }), now: new Date('2026-12-28T12:00:00Z') });
    assert(clayChanged.modified.some(x => x.key.startsWith('clay:')));
    // source failure: keep old content, record failure and mark affected old entries stale
    const failed = await runResearchUpdate({ archivesPath, outPath: join(dir, 'c3.json'), fetchImpl: mockFetch({ fail: ['shortgrh', 'export.arxiv.org'], historyHas384: false }), now: new Date('2026-12-27T14:00:00Z') });
    const mitShort = failed.sources.find(s => s.id === 'mit-short');
    assert.equal(mitShort.ok, false);
    assert.match(mitShort.error, /simulated failure/);
    assert.equal(failed.sources.find(s => s.id === 'arxiv').ok, false);
    assert(failed.stale.some(x => x.key === 'stale:failed:mit-short:upd:alpoge-short'), 'failed source marks affected old update as needing recheck');
    assert(failed.stale.some(x => x.key.startsWith('stale:oai-history-384')), 'disappeared Family 384 title is flagged stale');
    assert(failed.sources.filter(s => !s.ok).length === 2, 'failures are recorded, not treated as no update');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('language changes candidate prose while preserving sources, failures and deduplication keys', async () => {
  const run = (lang, failure) => runResearchUpdate({
    lang, archivesPath, now: new Date('2026-12-28T00:00:00Z'),
    fetchImpl: mockFetch(failure ? { fail: ['shortgrh', 'export.arxiv.org'], historyHas384: false } : {})
  });
  for (const failure of [false, true]) {
    const [en, zh] = await Promise.all([run(undefined, failure), run('zh', failure)]);
    assert.equal(en.language, 'en');
    assert.equal(zh.language, 'zh-CN');
    assert.doesNotMatch(JSON.stringify(en), /\p{Script=Han}/u);
    assert.match(zh.sources.find(s => s.id === 'clay').label, /黎曼猜想/);
    assert.deepEqual(en.counts, zh.counts);
    for (const bucket of ['added', 'modified', 'stale']) {
      const keys = report => report[bucket].map(({ key, date, sourceUrl, evidenceStatus }) => ({ key, date, sourceUrl, evidenceStatus }));
      assert.deepEqual(keys(zh), keys(en));
    }
    if (failure) {
      assert(en.stale.some(row => /status remains unknown/.test(row.reason)));
      assert(zh.stale.some(row => /旧内容保留/.test(row.reason)));
    }
  }
  await assert.rejects(run('invalid'), /Unsupported/);
});
