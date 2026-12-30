import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { classroomLocale } from '../test-support/locale.mjs';
import location from '../presentation/unified/study-location.cjs';
import trails from '../presentation/unified/study-trails.cjs';
import { runCli } from '../scripts/classroom-cli.mjs';
import sources from '../presentation/research/watch-sources.json' with { type: 'json' };

const plain = v => JSON.parse(JSON.stringify(v));

async function load(...names) {
  const window = { ClassroomI18n: classroomLocale('en'), ClassroomLocation: location, ClassroomSources: sources };
  const context = { window, URL, URLSearchParams };
  for (const file of names) {
    const source = await readFile(new URL('../presentation/unified/' + file + (file.endsWith('.cjs') ? '' : '.js'), import.meta.url), 'utf8');
    runInNewContext(source, context, { filename: file });
  }
  return window;
}

test('study links and guided stops round-trip instrument settings without text or actions', () => {
  for (const [target, focus] of [
    ['waves', { k: 0, ref: 100, sample: 1055 }], ['zeros', { pair: 99 }],
    ['library', { volume: 'ref:lmfdb-zeros' }], ['experiments', { script: 'zero_spacing' }],
    ['experiments', { view: 'terrain', anchor: 28, zoom: 'detail', column: 0, row: 64 }],
    ['journal', { view: 'guest' }],
    ['history', { source: 'arxiv' }], ['history', { view: 'digest' }], ['inbox', { view: 'papers' }],
    ['compare', { left: 'archive:oai-family-003', right: 'archive:alpoge-rh', view: 'sources' }]
  ]) {
    const spot = location.parse(target, focus);
    const query = location.paramsFor(spot, 'zh-CN');
    assert(!query.has('view'));
    assert.deepEqual(location.fromSearch(query), { target, focus });
  }
  assert.deepEqual(location.parse('papers'), location.parse('inbox', { view: 'papers' }));
  assert.equal(location.fromText('waves', [['k', '0'], ['k', '1']]), null);
  for (const [id, invalid] of [
    ['brief', { text: 'private' }], ['radar', { action: 'check' }], ['experiments', { run: true }],
    ['waves', { k: 1.5 }], ['waves', { ref: -1 }], ['waves', { sample: 1201 }], ['zeros', { pair: 100 }],
    ['terrain', { anchor: 29 }], ['terrain', { zoom: 'deep' }], ['terrain', { row: -1 }], ['terrain', { column: 65 }],
    ['experiments', { anchor: 10 }], ['experiments', { script: 'zeta_value', view: 'terrain' }],
    ['library', { volume: '../data' }], ['inbox', { view: 'digest' }], ['history', { view: 'digest', source: 'clay' }],
    ['compare', { view: 'pending' }], ['compare', { left: 'archive:a', right: 'archive:a' }]
  ]) assert.equal(location.parse(id, invalid), null, id);
  const step = { target: 'history', focus: { source: 'clay' }, caption: 'Inspect the batch date.' };
  const ids = sources.map(s => s.id);
  assert.deepEqual(location.route([step], [], ids), [step]);
  assert.equal(location.route([{ ...step, focus: { source: 'other' } }], [], ids), null);
  assert.equal(location.route([{ ...step, command: 'run' }], [], ids), null);
  assert.equal(location.route(Array(9).fill(step), [], ids), null);
});

test('historic links hold the requested time, distinguish skipped sources and never assign imported observations to the local cache', async () => {
  const { ClassroomHistory: history } = await load('building-history');
  const oldest = '2026-12-21T08:02:35.491Z', since = '2026-12-25T08:00:00Z', until = '2026-12-26T20:19:00.012Z';
  const fixed = { view: 'digest', since, until, oldest };
  const selected = { source: 'clay', at: since };
  for (const focus of [fixed, selected, { view: 'digest', until }, { view: 'digest', since }]) {
    const spot = location.current('history', { ...focus, availability: 'unavailable', records: ['private'] });
    assert.deepEqual(location.fromSearch(location.paramsFor(spot, 'en')), { target: 'history', focus });
    assert.deepEqual(location.fromText('history', Object.entries(focus)), spot);
  }
  for (const bad of [{ at: since }, { ...selected, at: '2026-02-29T00:00:00Z' }, { ...selected, at: '2026-03-31T24:00:00Z' },
    { ...selected, until }, { view: 'digest', at: since }, { ...fixed, since: until }, { ...fixed, oldest: until },
    { ...fixed, since: oldest, until: oldest }, { ...fixed, until: 'today' }, { view: 'digest', oldest }]) {
    assert.equal(location.parse('history', bad), null);
  }
  const row = [{ at: oldest, signal: 'failed' }, { at: since, signal: 'missing' }, { at: until, signal: 'changed' }];
  assert.equal(history.cursor(row).index, 2);
  assert.equal(history.cursor(row.slice(0, 2)).index, 0);
  assert.equal(history.cursor(row, since).cell.signal, 'missing');
  assert.equal(history.cursor(row.slice(1), oldest).expired, true);
  assert.equal(history.cursor(row.slice(1), oldest).cell, undefined);
  const record = { type: 'lead', params: { origin: 'local', source: 'clay', observations: [{ at: oldest }, { at: since }] } };
  const digest = { type: 'lead', params: { origin: 'local', since, until }, data: { digest: { times: [oldest,since,until] } } };
  for (const [note, expected] of [[record,selected], [digest,fixed]]) {
    assert.deepEqual(location.forEntry(note), location.parse('history', expected));
    note.params.origin = 'file';
    assert.equal(location.forEntry(note), null);
  }
});

test('the probe, CSV and restored notebook plan use one 1,200-point grid and 99 adjacent gaps', async () => {
  const { ClassroomLaboratory: lab, ResearchTools } = await load('research-tools', 'laboratory');
  const data = await readFile(new URL('../presentation/assets/zeros-100.csv', import.meta.url), 'utf8');
  const heights = data.trim().split(/\r?\n/).slice(1).map(row => Number(row.split(',')[1]));
  const samples = lab.samples(heights, ResearchTools.math);
  const a = samples.wave(1), b = samples.wave(5);
  assert.deepEqual([a.rms, a.worst, b.rms, b.worst].map(x => x.toFixed(6)),
    ['0.995024', '2.715047', '0.899579', '2.856870']);
  assert.equal(lab.sampleAt(b, a, lab.waveIndex(0)).x, 2.05);
  assert.equal(lab.sampleAt(b, a, lab.waveIndex(1)).x, 60);
  assert.equal(lab.sampleAt(b, a, 1200), null);
  assert(Math.abs(b.psi[1055] - b.psi[1054] - Math.log(53)) < 1e-12);
  const csv = lab.sampleCsv(b, a).trim().split('\r\n');
  assert.equal(csv.length, 1201);
  const sample = lab.sampleAt(b, a, 1054);
  assert.deepEqual(csv[1055].split(',').map(Number), [sample.index, sample.x, sample.psi, 5, sample.sum,
    sample.difference, 1, a.sum[1054], sample.referenceDifference]);
  const gaps = lab.gapCsv(samples).trim().split('\r\n').slice(1);
  assert.equal(gaps.length, 99);
  gaps.forEach((row, i) => assert.equal(Number(row.split(',')[3]), heights[i + 1] - heights[i]));
  const observation = { type: 'chart', params: { maxX: 60, points: 1200, ks: [1, 5], sample: sample.index } };
  assert.deepEqual(location.forEntry({ type: 'plan', data: { observation } }),
    location.parse('waves', { k: 5, ref: 1, sample: 1055 }));
});

test('only validated lab values become CLI commands', async () => {
  const { ClassroomLaboratory: { experiment } } = await load('laboratory');
  const result = experiment('explore_prime_waves', { maxX: 60, ks: '5， 0,5,100' });
  assert.equal(result.command, 'node scripts/classroom-cli.mjs run explore_prime_waves --max-x 60 --ks 0,5,100 --lang en');
  for (const [script, params] of [
    ['zeta_value', { sigma: 1, t: 0, dps: 15 }],
    ['zero_spacing', { first: 1, last: 3, bins: 10, dps: 15 }],
    ['explore_prime_waves', { maxX: 60, ks: '5,100 --extra' }],
    ['zero_calculator', { first: 1, last: '2.5', dps: 20 }]
  ]) assert(experiment(script, params).error);
  assert.throws(() => experiment('unknown', {}), /unknown-experiment/);
});

test('a long walk cannot skip a cabinet, cross a side rail or take stairs sideways', async () => {
  const { BuildingScene: { walkFloor } } = await load('building-scene');
  const room = { blocks: [[0, 8, 1, .45], [3, 2.75, .1, 2.8]], stair: { x: 4, target: 3 } };
  const person = { x: 0, y: 1.81, z: 10 };
  assert.equal(walkFloor(room, person, 0, -20), null);
  assert(person.z > 8.4);
  Object.assign(person, { x: 1.8, z: 3 });
  assert.equal(walkFloor(room, person, 4, 0), null);
  assert(person.x < 3);
  Object.assign(person, { x: 4, z: 6 });
  assert.equal(walkFloor(room, person, 0, -2), null);
  assert(person.y > 1.81);
  assert.equal(walkFloor(room, person, 0, -4), 3);
});

test('only explicitly included remarks and cited records follow seminar questions into a draft', async () => {
  const { ClassroomMaterials: pack, ClassroomProjection: show } = await load('materials', 'building-projection');
  const ref = (id, version) => ({ id, version, url: 'https://example.org/' + id });
  const entries = [
    { type: 'note', title: 'skip', summary: 'omitted text', data: { references: [ref('unrelated')] } },
    { type: 'response', title: 'one', summary: 'public response', note: 'private review', annotation: 'private annotation',
      data: { reviewed: true, references: [ref('a', 'v1'), ref('b')] } },
    { type: 'lead', title: 'two', summary: 'tentative lead', data: { references: [ref('b'), ref('a', 'v2')] } }
  ];
  const packet = pack.project(entries);
  assert.doesNotMatch(JSON.stringify(packet), /private/);
  assert.match(pack.textFor(pack.project(entries, { comments: true })), /private review/);
  assert.doesNotMatch(pack.textFor(pack.project(entries, { comments: true, concise: true })), /private|public response/);
  const selected = show.followups(packet, ['', 'Where?', 'Which version?']);
  assert.deepEqual(plain(selected.records.map(row => row.sourceNumbers)), [[1, 2], [2, 3]]);
  assert.deepEqual(plain(selected.references.map(v => v.id)), ['a', 'b', 'a']);
  assert.doesNotMatch(pack.textFor(selected), /private|unrelated|omitted text/);
  assert.match(pack.textFor(selected), /Which version/);
  assert.equal(show.chart({ type: 'chart', params: { first: 99, last: 100 }, summary: 'observed' }).focus.pair, 99);
  assert.equal(show.chart({ type: 'chart', params: { first: 100, last: 101 }, summary: 'observed' }), null);
});

test('guest slides accept a selected-materials export with verified chart settings and reject unrelated records or broken citations', async () => {
  const { ClassroomMaterials: pack, ClassroomProjection: show, ClassroomGuest: tray } = await load('materials', 'building-projection', 'building-guest');
  const read = p => tray.read(JSON.stringify(p));
  const packet = plain(pack.project([{
    type: 'chart', title: '<b>Chart</b>', summary: 'Try this sample', annotation: 'stay private',
    params: { maxX: 60, points: 1200, ks: [5, 100], sample: 1056 },
    data: { references: [{ id: 'paper', url: 'https://example.org/paper' }] }
  }]));
  assert.deepEqual(plain(read(packet)), packet);
  assert(!JSON.stringify(read(packet)).includes('stay private'));
  assert.deepEqual(plain(show.chart(read(packet).records[0]).focus), { ref: 5, k: 100, sample: 1056 });
  const wrong = structuredClone(packet);
  wrong.records[0].params.sample = 1201;
  assert.equal(show.chart(read(wrong).records[0]), null);
  for (const row of [
    { ...packet, taskId: 'outside' }, { items: packet.records }, { ...packet, records: [] },
    { ...packet, records: Array(33).fill(packet.records[0]) },
    { ...packet, references: [{ url: 'file:///local' }] }, { ...packet, references: [{ url: 'javascript:void(0)' }] },
    { ...packet, references: [{ url: 'https://user@example.org/' }] },
    { ...packet, records: [{ ...packet.records[0], sourceNumbers: [2] }] },
    { ...packet, records: [{ ...packet.records[0], sourceNumbers: [1.5] }] },
    { ...packet, records: [{ ...packet.records[0], data: { private: 'extra' } }] },
    { ...packet, records: [{ ...packet.records[0], params: JSON.parse('{"__proto__":{}}') }] }
  ]) assert.equal(read(row), null);
  assert.equal(tray.read('[bad input'), null);
});

test('every astrolabe spoke retains its archived claim, exact source and scope across links and Agent materials', async () => {
  const { ResearchArchives, ClassroomEvidence, ClassroomBrief } = await load('research-archives', 'building-evidence', 'brief');
  const raw = JSON.parse(await readFile(new URL('../presentation/research/archives.json', import.meta.url), 'utf8'));
  const db = ResearchArchives.create(raw);
  const reader = ClassroomEvidence.create({ archives: db, isOpen: () => true }, {});
  for (const [i, c] of db.claims.entries()) {
    for (const [j, sourceId] of c.sourceIds.entries()) {
      const citation = db.source(sourceId);
      const focus = { view: 'claims', claim: c.id, citation: sourceId };
      const step = { target: 'watch', focus, caption: 'Verify this specific citation.' };
      assert.deepEqual(location.route([step], [], [], db.claims), [step]);
      assert(reader.locate(focus));
      const scene = reader.scene();
      assert.equal(scene.index, i);
      assert.equal(scene.star, j);
      assert.equal(scene.nodes[j].title, citation.title);
      const entry = ClassroomEvidence.makeEntry(db, c, citation);
      const dest = location.forEntry(entry);
      assert.deepEqual(location.fromSearch(location.paramsFor(dest, 'en')), { target: 'watch', focus });
      assert.deepEqual(dest, location.current('watch', reader.current()));
      const text = ClassroomBrief.taskText(entry);
      for (const fragment of [c.id, c.scope, c.projectExecution, c.notes, citation.title, citation.url, sourceId]) {
        if (fragment) assert(text.includes(fragment), fragment);
      }
      assert.deepEqual(plain(entry.data.references.map(item => item.id)), c.sourceIds);
    }
  }
  const mismatch = { claim: 'claim:oai-003-scope', citation: 'src:mit-main' };
  assert.equal(reader.locate(mismatch), false);
  assert.equal(location.known(mismatch, [], [], db.claims), false);
  assert.equal(ClassroomEvidence.makeEntry(db, db.claim(mismatch.claim), db.source(mismatch.citation)), null);
  assert.equal(location.parse('watch', { view: 'topics', claim: mismatch.claim }), null);
  assert.equal(location.parse('claims', { citation: mismatch.citation }), null);
  assert.equal(location.parse('inbox', { view: 'claims' }), null);
});

test('private drawers retain order and independent cursors, mark expired history and reject stale edits', async () => {
  const { ClassroomFolios: folios } = await load('frontier-digest.cjs', 'building-folios');
  let content = null;
  const storage = { getItem: () => content, setItem: (_, value) => { content = value; } };
  const left = folios.createStore(storage);
  const first = left.change({ ...folios.blank({ items: ['b', 'a', 'b'], sources: ['clay'] }), title: 'One', due: '2026-12-31' }).folder;
  const right = folios.createStore(storage);
  const outdated = right.list()[0];
  left.change({ ...first, title: 'Revised' });
  right.change({ ...folios.blank(), title: 'Two' });
  assert.equal(right.change({ ...outdated, title: 'Lost' }).error, 'conflict');
  left.sync();
  const rows = folios.arrange(left.list());
  assert.deepEqual(plain(rows.map(row => row.title)), ['Revised', 'Two']);
  assert.deepEqual(plain(rows[0].items), ['b', 'a']);
  assert.deepEqual(plain(folios.resolve(first, [{ id: 'a' }, { id: 'b' }])).map(r => r.id), ['b', 'a']);
  assert.equal(folios.resolve(first, [{ id: 'a' }]).length, 1);
  assert.equal(folios.day(new Date(2026, 11, 31, 23, 1), 1), '2027-01-01');
  assert(!folios.validDay('2026-02-29'));
  const batch = (i, hex) => ({
    generatedAt: '2026-12-0' + i + 'T12:00:00.000Z', ids: ['clay'],
    checks: [{ id: 'clay', ok: Boolean(hex), fingerprint: hex?.repeat(64) }]
  });
  const log = [batch(4, 'a'), batch(3), batch(2, 'b'), batch(1, 'a')];
  const bookmark = { ...first, cursor: log[3].generatedAt };
  const { report, missing } = folios.bulletin(bookmark, log);
  assert(!missing);
  assert.equal(report.rows[0].change, 'returned');
  assert.equal(report.rows[0].failures, 1);
  assert.equal(report.batches, 3);
  assert(folios.bulletin(bookmark, log.slice(0,3)).missing);
  const marked = { ...first, cursor: report.until };
  assert(folios.bulletin(marked, log).caughtUp);
  assert(folios.bulletin(marked, log.slice(2)).older);
  assert.equal(folios.bulletin(first, log).report.batches, 4);
  content = 'damaged';
  left.sync();
  left.change({ ...folios.blank(), title: 'In this tab' });
  assert.equal(content, 'damaged');
  assert.equal(left.issue(), 'read');
  assert.equal(left.list().length, 3);
});

test('a stale notebook preserves independent additions, forks conflicting edits and protects the stored version', async () => {
  const { ResearchDossier: api } = await load('research-dossier');
  const store = new Map();
  const storage = { getItem: key => store.get(key) ?? null, setItem: (key, text) => store.set(key, text) };
  const first = api.createDossier({ storage });
  const second = api.createDossier({ storage });
  const entry = first.add({ type: 'note', title: 'Question', summary: 'original' });
  second.add({ type: 'result', title: 'Samples' });
  second.setQuestion('current question');
  assert.equal(first.setQuestion('stale question'), false);
  const stale = second.list().find(x => x.id === entry.id);
  first.patch(entry.id, { summary: 'corrected' });
  second.patch(entry.id, { annotation: 'separate comment' }, stale);
  assert.equal(second.count(), 2);
  assert.equal(second.list()[1].summary, 'corrected');
  assert.equal(first.remove(entry.id, entry), false);
  assert.equal(first.patch(entry.id, { summary: 'alternate' }, entry), true);
  assert.equal(first.lastError(), 'separate-copy');
  const after = api.createDossier({ storage });
  assert.equal(after.count(), 3);
  assert.equal(after.getQuestion(), 'current question');
  assert.equal(after.list()[0].copyOf, entry.id);
  assert.equal(after.list()[0].summary, 'alternate');
  assert.equal(after.list().find(x => x.id === entry.id).annotation, 'separate comment');
  second.remove(entry.id);
  first.patch(entry.id, { summary: 'another edit' });
  assert(!first.list().some(x => x.id === entry.id));
  assert.equal(first.list()[0].copyOf, entry.id);
  for (const text of ['{', '{"schemaVersion":2,"items":[]}', '{"items":[null]}']) {
    store.set(api.STORAGE_KEY, text);
    const local = api.createDossier({ storage });
    assert.equal(local.isPersistent(), false);
    local.add({ type: 'note', title: 'recover' });
    assert.match(local.exportMarkdown(), /recover/);
    assert.equal(store.get(api.STORAGE_KEY), text);
  }
});

test('two review desks do not revert follows, batch imports or completed reviews on a later visit', async () => {
  const { ResearchUpdate: api } = await load('research-update');
  const store = new Map();
  const storage = { getItem: key => store.get(key) ?? null, setItem: (key, text) => store.set(key, text) };
  const a = api.createUpdater({ storage });
  const b = api.createUpdater({ storage });
  a.toggleFollow('erh');
  b.toggleFollow('rh');
  b.addPending({ key: 'a', title: 'A' }, 'file');
  const result = a.importUpdateFile('[{"key":"b","title":"B"},{"key":"a","title":"A"}]');
  assert.equal(result.added, 1);
  assert.equal(result.duplicates, 1);
  const item = a.pending().find(row => row.key === 'a');
  assert.equal(a.setReview(item.id, 'noted'), true);
  assert.equal(b.setReview(item.id, 'shelved'), false);
  b.markVisited();
  const c = api.createUpdater({ storage });
  assert.deepEqual(plain(c.followedTopics()), ['erh', 'rh']);
  assert.equal(c.reviewed()[0].reviewStatus, 'noted');
  assert.deepEqual(plain(c.pending().map(row => row.key)), ['b']);
  store.set('rh-research-pending-v1', '[]broken');
  c.addPending({ title: 'C' });
  assert.equal(c.isPersistent(), false);
  assert.equal(store.get('rh-research-pending-v1'), '[]broken');
});


test('relief points agree with an mpmath sample, use the same coordinates in the CSV and return to a checked plan', async () => {
  const { ClassroomTerrain: terrain, ResearchTools: tools, ClassroomReplicate: audit } =
    await load('research-tools', 'building-terrain', 'replicate');
  const data = await readFile(new URL('../presentation/assets/zeros-100.csv', import.meta.url), 'utf8');
  const heights = data.trim().split(/\r?\n/).slice(1).map(row => Number(row.split(',')[1]));
  const table = terrain.grid(heights, 14, 'wide', tools.math.zetaValue);
  assert.equal(table.points.length, 4225);
  assert.equal(table.at(32,32).phase, null, 'phase is omitted when the magnitude is tiny');
  assert.equal(table.at(0,0).sigma, .1);
  assert.equal(table.at(64,64).sigma, .9);
  assert.equal(table.at(0,64).t - table.at(0,0).t, 6);
  assert.deepEqual(plain(terrain.mapped(156, 28)), [0,64]);
  assert.deepEqual(plain(terrain.mapped(818, 476)), [64,0]);
  const p = table.at(4,19);
  assert.equal(p.sigma, .15);
  assert.equal(p.t, 59.61302852461);
  const row = terrain.csv(table).split('\n')[1 + 65*19 + 4];
  assert.deepEqual(row.split(',').map(Number), [4,19,.15,p.t,p.re,p.im,p.abs,p.phase]);
  const entry = terrain.brief(table,p);
  const spot = location.parse('terrain', { anchor: 14, zoom: 'wide', column: 4, row: 19 });
  assert.deepEqual(location.forEntry(entry), spot);
  assert.deepEqual(location.forEntry({ type:'plan', data:{ observation:entry } }), spot);
  // From the actual zeta_value.py run at the same float inputs, mpmath 1.3.0, dps 40.
  const run = {
    ok: true, script: 'zeta_value', parameters: { sigma: .15, t: p.t, dps: 40 },
    measurements: { Re: '0.0122981317156386787828895185909902025416132',
      Im: '0.844984604475560789174747708239227718316307', '|ζ|': '0.84507409488423860005025785985161751397254' }
  };
  const check = audit.compareSample(run);
  assert(check.match && check.vector < 1e-11 && check.count === 3);
  assert.equal(audit.compareSample({ ...run, ok:false }), null);
  assert.equal(audit.compareSample({ ...run, parameters:{ ...run.parameters, t:101 } }), null);
  assert.equal(audit.compareSample({ ...run, measurements: { ...run.measurements, Re:'1.0' } }).match, false);
  assert.throws(() => terrain.grid(heights,29,'wide',tools.math.zetaValue), /invalid-terrain/);
});


test('the foyer rack restores only validated public settings and checks reading marks across tabs', async () => {
  const { ClassroomBulletin: api } = await load('frontier-digest.cjs','building-bulletin');
  const store = new Map();
  const storage = { getItem: key => store.get(key) ?? null, setItem: (key, text) => store.set(key, text) };
  const a = api.createStore(storage), b = api.createStore(storage);
  const place = n => ({ target: 'waves', focus: { k: n, ref: 100 }, title: 'project-private' });
  const first = '2026-12-20T01:00:00.000Z', next = '2026-12-21T01:00:00.000Z';
  assert.equal(a.pin({ target: 'brief', focus: { text: 'project-private' } },true), false);
  assert.equal(a.pin({ target: '4' },true), false);
  assert(a.pin(place(0),true));
  assert(b.pin({ target: 'waves', focus: { ref: 100, k: 0 } },true));
  assert(!store.get(api.storageKey).includes('project-private'));
  assert.equal(b.entries().length,1);
  assert(a.mark(first,null));
  assert(!b.mark(next,null));
  assert.equal(b.cursor(), first);
  assert(b.mark(next, first));
  assert(!a.mark(first,next));
  for (let i=1; i<api.limit; i++) assert(a.pin(place(i),true));
  assert(!b.pin(place(6),true));
  assert(b.pin(place(3),false));
  assert(a.pin(place(6),true));
  assert.equal(api.createStore(storage).entries().length,api.limit);
  assert.equal(a.cursor(), next);
  assert(b.mark(null,next));
  const damaged = '{"version":1,"cursor":null,"pins":[{"target":"brief","focus":{"command":"run"}}]}';
  store.set(api.storageKey, damaged);
  const c = api.createStore(storage);
  assert.equal(c.error(), 'read');
  assert.equal(c.entries().length, 0);
  assert(c.pin(place(2),true));
  assert.equal(c.entries().length, 1);
  assert.equal(store.get(api.storageKey), damaged);
});


test('route workshop JSON is a data-only copy with the same validation as return cards', async () => {
  const { ClassroomItinerary: api } = await load('building-itinerary');
  const raw = [
    { target: 'waves', focus: { k: 0, sample: 1055, ref: 5 }, caption: 'Read the sample.' },
    { target: 'terrain', focus: { anchor: 1, zoom: 'detail', column: 0, row: 64 }, caption: 'Check the coordinate.' }
  ];
  const read = x => api.readSteps(JSON.stringify(x), [], ['arxiv'], []);
  const normalized = read(raw);
  const note = api.entry('Review', normalized, name => name);
  const draft = api.request(note);
  assert.equal(note.type, 'route');
  assert.equal(note.params.stations[1].target, 'experiments');
  assert.equal(note.params.stations[1].focus.view, 'terrain');
  assert.deepEqual(plain(read(note.data.route)), plain(normalized));
  assert.equal(draft.type, 'brief');
  assert(draft.data.text.includes(JSON.stringify(normalized,null,2)));
  assert(!draft.data.text.includes('http://'));
  for (const invalid of [
    [], Array(9).fill(raw[0]), [{ ...raw[0], caption: ' ' }], [{ ...raw[0], caption: 'x'.repeat(261) }],
    [{ ...raw[0], action: 'run' }], [{ target: 'brief', focus: { view: 'shared' }, caption: 'Read' }],
    [{ target: 'library', focus: { volume: 'book:unavailable' }, caption: 'Read' }],
    [{ target: 'history', focus: { source: 'unknown' }, caption: 'Check' }]
  ]) assert.equal(read(invalid), null);
  assert.equal(api.readSteps('['), null);
  assert.equal(api.readSteps(' '.repeat(32768) + JSON.stringify(raw)), null);
  for (const focus of [...location.stations.flat(), 'terrain','claims','papers']) {
    const text = api.cue(location.parse(focus));
    assert(text.length > 0 && text.length <= 260);
  }
});


test('public trail links and offline Agent listings choose the same 24 bilingual stops', async () => {
  for (const lang of ['en', 'zh-CN']) {
    const rows = trails.catalog(classroomLocale(lang).t);
    const { data } = await runCli(['guide','list','--lang',lang]);
    assert.equal(rows.length, 6);
    assert.equal(data.language, lang);
    assert.deepEqual(data.guides.map(({ id, title, steps }) => ({ id, title, steps })), rows);
    for (const { id, steps, query } of data.guides) {
      assert.equal(steps.length, 4);
      assert.equal(trails.fromSearch(new URLSearchParams(query), rows).trail.id, id);
      for (const [i, { target, focus, caption }] of steps.entries()) {
        assert(caption && caption.length <= 260);
        assert(location.parse(target,focus));
        const trail = { id, step: i + 1 };
        const q = new URLSearchParams(trails.link(trail,lang));
        assert.deepEqual(trails.fromSearch(q,rows), { target, focus, trail });
      }
    }
    for (const query of ['trail=latest&trail=reader','trail=latest.5','trail=latest.0','trail=custom','trail=curve.02']) {
      assert.equal(trails.fromSearch(new URLSearchParams(query),rows), null);
    }
  }
});


test('a light-table note binds pixel ranges to two receipts without storing the images', async () => {
  const { ClassroomLightTable: api, ClassroomBrief: briefs } = await load('building-light-table', 'brief');
  const runId = 'run-7c6bd09e-a4d4-4754-9376-517d68def5a4';
  const checked = { runId, recordSha256: 'a'.repeat(64), script: 'explore_critical_strip_map',
    plot: { sha256: 'b'.repeat(64) }, ok: true };
  assert.deepEqual(plain(api.candidates({ ...checked, ok: false, other: checked })), [
    { slot: 'B', runId, recordSha256: checked.recordSha256, sha256: checked.plot.sha256 }
  ]);
  const p = { width: 1400, height: 980 };
  const box = api.rectangle({ x: 1290.4, y: 982 }, { x: -4, y: 144.7 }, p);
  assert.deepEqual(plain(box), { left: 0, top: 144, right: 1291, bottom: 980 });
  assert(api.validBox(box, p));
  assert(!api.validBox({ ...box, left: 0.5 }, p));
  assert.deepEqual(plain(api.adjust(box, p, 888, -999, false)), { left: 109, top: 0, right: 1400, bottom: 836 });
  assert.deepEqual(plain(api.adjust(box, p, -9999, -9999, true)), { left: 0, top: 144, right: 1, bottom: 145 });
  const item = { ...p, ...checked, ...checked.plot, box, slot: 'A', img: 'private', base64: 'private' };
  const note = api.makeEntry([item, { ...item, slot: 'B', runId: runId.replace('7c6b', '0000'), box: null }]);
  assert(!JSON.stringify(note).includes('private'));
  const text = briefs.taskText(note);
  for (const field of [runId, checked.recordSha256, checked.plot.sha256, 'x [0, 1291) y [144, 980)', 'research_figure']) {
    assert(text.includes(field));
  }
});

test('a paper desk restores exact public versions while newer metadata stays separate', async () => {
  const { ClassroomPreprints: desk } = await load('building-preprints');
  const id = '2612.12345', paper = id + 'v1', against = id + 'v2';
  assert.equal(desk.token('https://arxiv.org/abs/' + paper), paper);
  assert.equal(desk.token('arXiv: ' + paper), paper);
  for (const bad of ['https://example.org/abs/' + paper, id + 'v0', id + 'v-1', '2613.12345',
    paper + '&lang=zh-CN', 'math/1234567', '<script>', '2612.12345v00023']) assert.equal(desk.token(bad), '');
  for (const [dest, keys] of [['inbox', { view:'handled', paper }], ['inbox',{ against }],
    ['papers', { paper, against:paper }], ['papers', { paper, query:'private' }]]) {
    assert.equal(location.parse(dest,keys), null);
  }
  const dest = location.parse('papers',{ paper, against });
  assert.deepEqual(dest, location.parse('inbox', { view:'papers', paper, against }));
  const params = location.paramsFor(dest,'en');
  assert.deepEqual(location.fromSearch(params), { target:'inbox',focus:dest.focus });
  assert.deepEqual(location.current('inbox', { ...dest.focus, watch: ['2612.20000'] }), dest);
  assert.deepEqual(location.forEntry({type:'lead',params:{paper,against}}), dest);
  const edition = version => ({ papers: [{ arxivId:id, version, title:'Title for edition ' + version }] });
  const row = desk.slip(paper,[edition(2),edition(1)]);
  assert.equal(row.pinned.paper.version,1);
  assert.equal(row.observed.paper.version,2);
  assert.equal(desk.slip(against,[edition(1)]).pinned,undefined);
  assert.equal(desk.slip(id,[edition(2),edition(1)]).pinned.paper.version,2);
});

test('the built-in seminar follows both languages while imported slides, numeric points and reader questions survive', async () => {
  const w = await load('research-archives', 'research-tools', 'building-terrain', 'building-evidence',
    'materials', 'building-guest', 'building-projection');
  const { ClassroomI18n: view, ClassroomGuest: tray, ClassroomProjection: show } = w;
  const research = JSON.parse(await readFile(new URL('../presentation/research/archives.json', import.meta.url), 'utf8'));
  const db = w.ResearchArchives.create(view.bind({ research }).research);
  const live = tray.sample([14.134725141735], db);
  const en = plain(live);
  const imported = tray.read(JSON.stringify(en));
  assert.equal(en.records.length, 4);
  assert.equal(en.title, view.t('building.guestLesson'));
  const question = 'Why here? 保留追问';
  view.setLocale('zh-CN');
  assert.equal(live.title, view.t('building.guestLesson'));
  assert.equal(live.question, view.t('building.guestQuestion'));
  assert.notEqual(live.task, en.task);
  const zh = plain(live);
  for (const [i, row] of zh.records.entries()) {
    assert.notEqual(row.title, en.records[i].title);
    assert.notEqual(row.summary, en.records[i].summary);
    assert.deepEqual(row.params, en.records[i].params);
    assert.deepEqual(row.sourceNumbers, en.records[i].sourceNumbers);
  }
  assert.deepEqual(zh.references.map(r => r.url), en.references.map(r => r.url));
  assert.deepEqual(plain(imported), en);
  const draft = show.followups(live, ['', '', question]);
  assert.equal(draft.records.length, 1);
  assert.equal(draft.records[0].title, zh.records[2].title);
  assert.ok(draft.question.includes(question));
  view.setLocale('en');
  assert.deepEqual(plain(live), en);
  assert.deepEqual(plain(imported), en);
  assert.equal(draft.records[0].title, zh.records[2].title);
});
