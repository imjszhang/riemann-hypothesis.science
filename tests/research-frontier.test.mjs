import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createFrontier } from '../mcp/frontier.mjs';
import { checkPapers, validPaperIds } from '../scripts/update-research.mjs';
import summary from '../presentation/unified/frontier-digest.cjs';
import sources from '../presentation/research/watch-sources.json' with { type: 'json' };

const at = n => new Date(Date.UTC(2026, 11, 1 + n)).toISOString();
const feed = (version = 1, id = '2612.99999') => `<feed>
  <entry xml:lang="en"><id>https://arxiv.org/abs/${id}v${version}</id>
  <title type="text">Fixture &#x3b6; &amp; Riemann hypothesis</title>
  <published>2026-12-28T00:00:00Z</published><updated>2026-12-29T12:00:00Z</updated>
  <author><name>A &amp; B</name></author><summary>Assuming GRH, synthetic content for testing.</summary>
  </entry></feed>`;

async function frontier(t, get) {
  const dir = await mkdtemp(join(tmpdir(), 'classroom-frontier-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let day = 0;
  const urls = [];
  const request = async (url, options) => {
    urls.push(url);
    assert.equal(options.redirect, 'error');
    return new Response(await get(url, day));
  };
  const service = createFrontier({ dir, now: () => Date.parse(at(day)), fetchImpl: request });
  return {
    dir, urls, handle: service.handle, setDay(n) { day = n; },
    check: (...ids) => service.handle({ op: 'check', ids })
  };
}

test('offline digest accounts for partial checks, gaps, a transient change and a failed latest check', () => {
  const [github, other, third] = sources;
  const batch = (i, value) => ({
    generatedAt: at(i), ids: [github.id], checks: [{
      id: github.id, ok: Boolean(value), observed: value.repeat(40), fingerprint: value.repeat(64),
      comparison: 'same' // The summary must recompute changes from the observations.
    }]
  });
  const old = { generatedAt: at(4), ids: [other.id] };
  const history = [batch(6, ''), batch(5, 'a'), old, batch(3, 'b'), batch(2, ''), batch(1, 'a')];
  const result = summary.digest(history, [github, other, third], { since: at(2), until: at(6) });
  const [a, b, c] = result.rows;
  assert.equal(result.batches, 4);
  assert.equal(a.baseline.at, at(1));
  assert.equal(a.change, 'returned');
  assert.equal(a.latest, 'failed');
  assert.equal(a.lastSuccessAt, at(5));
  assert.equal(a.changes.length, 2);
  assert.equal(a.changes[0].compare, 'https://github.com/openai/math/compare/' + 'a'.repeat(40) + '...' + 'b'.repeat(40));
  assert.equal(b.latest, 'unknown');
  assert.equal(c.latest, 'missing');
  assert.equal(result.counts.changes, 1);
  assert.equal(result.counts.skipped, 1);
  assert.equal(result.counts.latestFailed, 1);
  assert.equal(summary.digest(history, [github], { until: at(3) }).rows[0].change, 'changed');
  assert.equal(summary.digest([], [github]).until, null);
  for (const range of [{ since: at(0) }, { since: at(3), until: at(2) }, { until: 'last week' }]) {
    assert.throws(() => summary.digest(history, [github], range), /invalid-digest-range/);
  }
  assert.throws(() => summary.digest([...history, old], [github]), /invalid-frontier-history/);
});

test('failure, later partial checks and a new edition preserve earlier local leads with their own dates', async t => {
  const f = await frontier(t, (url, day) => {
    if (url.includes('claymath.org')) return '<h1>Riemann Hypothesis</h1>';
    if (day === 2) return '<feed><entry>incomplete</entry></feed>';
    return feed(day === 4 ? 2 : 1);
  });
  assert.equal((await f.handle({ op: 'latest' })).report, null);
  assert.equal((await f.handle({ op: 'digest' })).batches, 0);
  for (const ids of [[], ['clay', 'clay'], ['http://example.org'], ['unknown'], null]) await assert.rejects(f.check(...(ids || [null])));
  assert.equal(f.urls.length, 0);
  const initial = await f.check('arxiv');
  assert(initial.arxiv.papers[0].assumptionCue);
  assert.equal(initial.arxiv.papers[0].title, 'Fixture ζ & Riemann hypothesis');
  f.setDay(1);
  const second = await f.check('arxiv');
  assert.equal(second.report.sources[0].comparison, 'same');
  f.setDay(2);
  const failed = await f.check('arxiv');
  assert.equal(failed.report.sources[0].ok, false);
  assert.deepEqual(failed.arxiv, second.arxiv);
  assert.equal(failed.observations.arxiv.lastSuccess.checkedAt, at(1));
  f.setDay(3);
  await f.check('clay');
  f.setDay(4);
  const edition = await f.check('arxiv');
  assert.equal(edition.report.sources[0].previousCheckedAt, at(1));
  assert.equal(edition.report.sources[0].comparison, 'changed');
  const digest = await f.handle({ op: 'digest', ids: ['arxiv'] });
  assert.equal(digest.leads.length, 2);
  assert.equal(digest.leads[0].version, 'v2');
  assert.deepEqual(digest.leads[1].observedAt, [at(0), at(1)]);
  const earlier = await f.handle({ op: 'digest', until: at(3) });
  assert.equal(earlier.leads.length, 1);
  assert.equal(earlier.leads[0].version, 'v1');
  assert.equal(earlier.counts.latestFailed, 1);
  assert.equal(f.urls.length, 5);
  for (let day = 5; day <= 16; day++) {
    f.setDay(day);
    await f.check('clay');
  }
  assert.equal((await f.handle({ op: 'latest' })).history.length, 12);
  await assert.rejects(f.handle({ op: 'digest', since: at(1) }), /invalid-digest-range/);
  assert.deepEqual((await f.handle({ op: 'digest' })).leads, []);
});

test('one batched arXiv lookup returns missing IDs separately and does not write a personal watchlist to the cache', async t => {
  const f = await frontier(t, () => feed());
  await f.check('arxiv');
  const before = await readFile(join(f.dir, 'recent.json'), 'utf8');
  const lookup = () => f.handle({ op: 'papers', ids: ['2612.99999', '2612.99998'] });
  await assert.rejects(lookup(), /cooldown/);
  f.setDay(1);
  const response = await lookup();
  assert(response.ok);
  assert.deepEqual(response.missing, ['2612.99998']);
  assert.deepEqual(response.papers[0].authors, ['A & B']);
  assert.equal(response.papers[0].url, 'https://arxiv.org/abs/2612.99999v1');
  assert.equal(f.urls.at(-1), 'https://export.arxiv.org/api/query?id_list=2612.99999,2612.99998&max_results=2');
  assert.equal(await readFile(join(f.dir, 'recent.json'), 'utf8'), before);
  await assert.rejects(f.check('arxiv'), /cooldown/);
  for (const ids of [[], ['2613.00000'], ['2612.99999v2'], ['2612.99999', '2612.99999'], ['2612.99999&x']]) {
    assert(!validPaperIds(ids));
  }
  for (const payload of ['<feed>unexpected</feed>', feed(0), feed(1, '2612.12345'), feed().replace('2026-12-28', '2026-02-30')]) {
    const bad = await checkPapers({ ids: ['2612.99999'], fetchImpl: async () => new Response(payload) });
    assert.equal(bad.ok, false);
    assert.equal(bad.error, 'arxiv-unavailable');
  }
});

test('a malformed local history cannot initiate a check or be overwritten by one', async t => {
  const f = await frontier(t, () => 'unused');
  const path = join(f.dir, 'recent.json'), raw = '{"version":1,"history":[null]}';
  await writeFile(path, raw);
  await assert.rejects(f.check('clay'), /frontier-unreadable/);
  assert.equal(f.urls.length, 0);
  assert.equal(await readFile(path, 'utf8'), raw);
});

test('two preview ports sharing a log refuse overlapping fetches and observe the same arXiv cooldown', async t => {
  const entered = Promise.withResolvers(), done = Promise.withResolvers();
  const first = await frontier(t, async () => {
    entered.resolve();
    await done.promise;
    return feed();
  });
  let sent = 0, day = 0;
  const other = createFrontier({
    dir: first.dir, now: () => Date.parse(at(day)),
    fetchImpl: async () => { sent++; return new Response('<h1>Riemann Hypothesis</h1>'); }
  });
  const loading = first.check('arxiv');
  await entered.promise;
  try {
    await assert.rejects(other.handle({ op: 'check', ids: ['clay'] }), /frontier-busy/);
    assert.equal((await other.handle({ op: 'latest' })).report, null);
  } finally { done.resolve(); }
  await loading;
  await assert.rejects(other.handle({ op: 'papers', ids: ['2612.99999'] }), /frontier-cooldown/);
  assert.equal(sent, 0);
  day = 1;
  const next = await other.handle({ op: 'check', ids: ['clay'] });
  assert.deepEqual(next.history.map(row => row.ids), [['clay'], ['arxiv']]);
  assert.equal((await first.handle({ op: 'digest' })).batches, 2);
  const file = join(first.dir, 'recent.json');
  const damaged = JSON.parse(await readFile(file, 'utf8'));
  damaged.observations.clay.items = [null];
  await writeFile(file, JSON.stringify(damaged));
  day++;
  await assert.rejects(other.handle({ op: 'check', ids: ['clay'] }), /frontier-unreadable/);
  assert.equal(sent, 1);
});
