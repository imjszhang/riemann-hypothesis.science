import { classroomLocale, withCopy } from '../test-support/locale.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { validateResearchArchives, loadResearchArchives } from '../presentation/adapters/research-archives.mjs';
import { getUnifiedSourcePaths } from '../scripts/build-unified-presentation.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFile(join(root, p), 'utf8');
const plain = v => JSON.parse(JSON.stringify(v));

async function loadPure(file, extra = {}) {
  const sandbox = { console, Math, Number, String, Boolean, Array, Map, Set, Object, JSON, Date, RegExp, Error, Float64Array, Uint8Array, Promise, URLSearchParams, ...extra };
  sandbox.window = sandbox; sandbox.ClassroomI18n = classroomLocale(); sandbox.globalThis = sandbox;
  runInNewContext(await read(`presentation/unified/${file}`), sandbox, { filename: file });
  return sandbox;
}

test('research archives data is validated at build time: references, dates, anchors, duplicates and stale counts', async () => {
  const { obj, summary } = await loadResearchArchives(root);
  assert.equal(summary.snapshotAsOf, '2026-12-27');
  assert.equal(summary.archives, 6);
  assert.equal(summary.storyboards, 3);
  assert.equal(summary.sources, 18);
  assert(summary.updates >= 7 && summary.claims >= 9);
  const mutate = fn => { const d = structuredClone(obj); fn(d); return d; };
  assert.throws(() => validateResearchArchives(mutate(d => d.counts.archives += 1)), /Stale count/);
  assert.throws(() => validateResearchArchives(mutate(d => d.archives[0].sourceIds.push('src:missing'))), /missing source/);
  assert.throws(() => validateResearchArchives(mutate(d => { d.archives[0].sourceIds.push(d.archives[0].sourceIds[0]); d.sources[0].anchors.push(d.sources[0].anchors[0]); })), /Duplicate/);
  assert.throws(() => validateResearchArchives(mutate(d => d.sources[0].date = '2026-13-99')), /date/);
  assert.throws(() => validateResearchArchives(mutate(d => d.archives[0].interpretations.closeReading[0].ref = 'src:oai-384-paper#not:an:anchor')), /undeclared anchor/);
  assert.throws(() => validateResearchArchives(mutate(d => d.updates[0].type = 'rumor')), /unknown value/);
  assert.throws(() => validateResearchArchives(mutate(d => d.archives[0].storyboardId = 'sb:missing')), /missing storyboard/);
  assert.throws(() => validateResearchArchives(mutate(d => d.map.edges[0].to = 'node:missing')), /missing node/);
  assert.throws(() => validateResearchArchives(mutate(d => d.map.nodes[0].archiveId = 'archive:missing')), /missing archive/);
  assert.throws(() => validateResearchArchives(mutate(d => d.storyboards[0].shots[0].visual.type = 'decorative-background')), /invalid visual type/);
  assert.throws(() => validateResearchArchives(mutate(d => d.archives[0].relations.advances = ['node:missing'])), /missing node/);
});

test('classroom archives only reference standalone assets and published sources', async () => {
  const { obj, raw } = await loadResearchArchives(root);
  assert.doesNotMatch(raw, /open-science|N20|N40|project-zero-precision|data\/(runs|legacy-classroom)\//i);
  for (const path of new Set(obj.archives.flatMap(a => a.data))) {
    assert.match(path, /^presentation\/assets\/[\w.-]+$/);
    assert((await readFile(join(root, path))).length > 0);
  }
  for (const src of obj.sources) assert.equal(new URL(src.url).protocol, 'https:');
  const finite = obj.claims.find(c => c.id === 'claim:finite-not-proof');
  assert.deepEqual(finite.sourceIds, ['src:mpmath-doc']);
  assert.match(finite.statement, /无法据此排除线外零点/);
  assert.match(finite.statement, /不能证明黎曼猜想或 7\/8/);
});

test('archives index supports search, source anchors, comparison, relations, citations and BibTeX', async () => {
  const { obj } = await loadResearchArchives(root);
  const { ResearchArchives, ClassroomI18n } = await loadPure('research-archives.js');
  ClassroomI18n.bind({ research: obj });
  const api = ResearchArchives.create(obj);
  assert.equal(api.archive('archive:oai-family-384').interpretations.closeReading.length >= 5, true);
  const hits = api.search('Family 384 Dedekind');
  assert(hits.archives[0].id === 'archive:oai-family-384');
  assert(hits.total > 0);
  const info = api.refInfo('src:oai-384-paper#theorem:1.1');
  assert.equal(info.source.id, 'src:oai-384-paper');
  assert.equal(info.anchorLabel, '定理 1.1');
  ClassroomI18n.setLocale('en');
  const englishRef = api.refInfo('src:oai-384-paper#theorem:1.1');
  assert.equal(englishRef.anchor, info.anchor);
  assert.equal(englishRef.anchorLabel, 'Theorem 1.1');
  assert.equal(api.search('Alpoge 证明').archives.some(x => x.id === 'archive:alpoge-rh'), true);
  assert.doesNotMatch(JSON.stringify(api.compare('archive:oai-family-384', 'archive:alpoge-rh').rows), /[：，（）、]/);
  ClassroomI18n.setLocale('zh-CN');
  const cmp = api.compare('archive:oai-family-384', 'archive:alpoge-rh');
  assert.equal(cmp.rows.find(r => r.key === 'checks').label, '检查情况');
  assert.match(cmp.rows.find(r => r.key === 'checks').a, /未找到|作者声明/);
  assert.match(cmp.rows.find(r => r.key === 'checks').b, /MIT|Lean FRO/);
  const rel = api.relations('archive:oai-family-384');
  assert(rel.edges.some(e => e.to === 'node:oai-78' || e.from === 'node:oai-78'), 'Family 384 is linked to the earlier 7/8 result');
  assert.match(api.bibtex('archive:oai-family-384'), /@misc\{OAI384-2026,/);
  assert.match(api.citation('archive:alpoge-rh'), /Alpöge/);
  assert.equal(api.updatesFor('archive:oai-family-384')[0].relevance, 'direct');
  const since = api.newSince('2026-12-01T00:00:00Z');
  assert(since.length === obj.updates.length);
});

test('research tools math matches frozen zeros, mpmath reference values and spacing statistics', async () => {
  const { ResearchTools, ClassroomI18n } = await loadPure('research-tools.js');
  const math = ResearchTools.math;
  const csv = (await read('presentation/assets/zeros-100.csv')).trim().split(/\r?\n/).slice(1).map(l => Number(l.split(',')[1]));
  const first100 = math.scanZerosRange({ maxIndex: 100, maxHeight: 240 });
  assert.equal(first100.length, 100);
  const maxDiff = Math.max(...first100.map((z, i) => Math.abs(z - csv[i])));
  assert(maxDiff < 2e-13, `first 100 zeros max diff ${maxDiff}`);
  const all = math.scanZerosRange({ maxIndex: 1000, maxHeight: 1420 });
  assert.equal(all.length, 1000);
  for (const [idx, ref] of [[200, 396.381854222592186931999454492], [500, 811.184358846506260337884327465], [1000, 1419.42248094599568646598903808]]) {
    assert(Math.abs(all[idx - 1] - ref) < 1e-9, `zero ${idx} differs from mpmath`);
  }
  // zeta values off the critical line sampled against mpmath (mpmath 1.4.1, 30 dps)
  const samples = [
    [0.1, 60, 1.0403417249687933051, 0.64281596461103755584],
    [0.875, 100, 1.7899578522288764383, -0.063118678957373392235],
    [1.5, 10, 1.2783911664347597336, -0.095724055986708853902],
    [2.0, 100, 1.1907804087752170159, -0.053890959354260458324]
  ];
  for (const [sig, t, re, im] of samples) {
    const z = math.zetaValue(sig, t);
    assert(Math.abs(z[0] - re) < 1e-8 && Math.abs(z[1] - im) < 1e-8, `zeta(${sig},${t}) mismatch`);
  }
  const zAtZero = math.zetaValue(0.5, first100[0]);
  assert(Math.hypot(zAtZero[0], zAtZero[1]) < 1e-8, 'zeta is near zero at the first zero');
  // spacing statistics 300–500
  const slice = all.slice(299, 500);
  assert.equal(slice.length, 201);
  const spacings = math.normalizedSpacings(slice);
  assert.equal(spacings.length, 200);
  assert(spacings.every(s => Number.isFinite(s) && s > 0));
  const mean = spacings.reduce((a, b) => a + b, 0) / spacings.length;
  assert(mean > 0.6 && mean < 1.4, `normalized mean ${mean}`);
  const hist = math.histogramDensity(spacings, 15, 3.0);
  assert.equal(hist.counts.reduce((a, b) => a + b, 0), 200);
  assert(math.curveRms(hist.density, hist.step, math.gueCurve) < math.curveRms(hist.density, hist.step, math.poissonCurve), 'GUE curve fits level repulsion better than Poisson');
  // primes / explicit formula
  const xs = new Float64Array([10, 20, 30, 40, 50]);
  const exact = math.computePsiExact(xs, 50).psi;
  const approx = math.computePsiExplicit(xs, all.slice(0, 50), 50);
  assert(math.rmse(approx, exact) > 0 && math.rmse(approx, exact) < 5);
  // Switch both ways. A copied command must reproduce the same parameters in either language.
  for (const id of ['zero-calculator', 'zeta-viewer', 'prime-zero-workbench', 'spacing-stats', 'data-table']) {
    const zh = ResearchTools.pythonCommand(id);
    ClassroomI18n.setLocale('en');
    const cmd = ResearchTools.pythonCommand(id);
    assert.equal(zh, cmd + ' --lang zh-CN');
    ClassroomI18n.setLocale('zh-CN');
    assert.equal(ResearchTools.pythonCommand(id), zh);
    assert.match(cmd, /^python3 research\/starters\//, `${id} command`);
  }
  ClassroomI18n.setLocale('en');
  const waves = ResearchTools.pythonCommand('prime-zero-workbench', { maxX: 100, zeroCount: 40 });
  assert.match(waves, /--max-x 100 --ks 0,20,40 --out-dir explore-prime-waves-out$/);
  assert.doesNotMatch(waves, /--zeros-csv/);
  const { BookReader, ClassroomI18n: reader } = await loadPure('book-reader.js');
  const scripts = BookReader.CODE_SCRIPTS;
  assert.equal(scripts.length, 5);
  const commands = scripts.map(s => s.cmd);
  reader.setLocale('en');
  assert.deepEqual(commands, scripts.map(s => s.cmd + ' --lang zh-CN'));
  const plotScripts = BookReader.CODE_SCRIPTS.filter(s => s.title.startsWith('explore_'));
  assert.equal(plotScripts.length, 2);
  for (const { cmd } of plotScripts) {
    assert.match(cmd, /--out-dir \S+/);
    assert.doesNotMatch(cmd, /--zeros-csv/);
  }
  assert.match(ResearchTools.pythonCommand('zero-calculator'), /--first 300 --last 500/);
  assert.match(ResearchTools.pythonCommand('spacing-stats'), /--first 300 --last 500 --bins 15/);
});

test('standalone storyboard import validates format, size and AI source references', async () => {
  const { obj } = await loadResearchArchives(root);
  const { ResearchMedia, ClassroomI18n } = await loadPure('research-media.js');
  const sb = obj.storyboards.find(x => x.id === 'sb:family-384');
  const parsed = ResearchMedia.parseStoryboardJSON(JSON.stringify(sb));
  assert.equal(parsed.aiDraft, true);
  assert.equal(parsed.shots.length, sb.shots.length);
  assert.equal(parsed.shots[0].sourceRef, sb.shots[0].sourceRef);
  assert.throws(() => ResearchMedia.parseStoryboardJSON('not json'), /JSON/);
  assert.throws(() => ResearchMedia.parseStoryboardJSON(JSON.stringify({ title: 'x', shots: [{ narration: 'n', visual: { type: 'decorative', params: {} }, sourceRef: 'src:oai-384-paper#theorem:1.1', duration: 5 }] })), /visual\.type/);
  assert.throws(() => ResearchMedia.parseStoryboardJSON(JSON.stringify({ title: 'x', shots: [{ narration: 'n', visual: { type: 'timeline', params: {} }, sourceRef: 'bad', duration: 5 }] })), /sourceRef/);
  assert.throws(() => ResearchMedia.parseStoryboardJSON(JSON.stringify({ title: 'x', shots: [{ narration: 'n', visual: { type: 'timeline', params: {} }, sourceRef: 'src:a#b', duration: 999 }] })), /duration/);
  assert.throws(() => ResearchMedia.parseStoryboardJSON('x'.repeat(300 * 1024)), /过大/);
  const { ResearchArchives } = await loadPure('research-archives.js');
  const api = ResearchArchives.create(obj);
  const a = api.archive('archive:arxiv-2612-41354');
  const sheet = ResearchMedia.aiTaskSheet(a, api, { language: 'zh', duration: 75 });
  assert.match(sheet, /sourceRef/);
  assert.match(sheet, /src:arxiv-41354#abstract/);
  assert.match(sheet, /不证明任何次数/);
  assert.match(sheet, /只返回 JSON/);
  assert(!('openScienceFilmSteps' in ResearchMedia));
  assert.doesNotMatch(sheet, /Open-Science|\.science\b/i);
  assert.equal(ResearchMedia.VISUAL_TYPES.length, 10);
  assert.equal(ResearchMedia.evidenceLabel('author-declaration'), '作者声明');
  assert.equal(ResearchMedia.evidenceLabel('Personal label'), 'Personal label');
  assert.match(sheet, /进阶.*命题、适用范围和证据/);
  assert.match(ResearchMedia.aiTaskSheet(a, api, { language: 'en' }), /语言：英文/);
  ClassroomI18n.setLocale('en');
  assert.equal(ResearchMedia.evidenceLabel('author-declaration'), 'Author claim');
  const request = ResearchMedia.aiTaskSheet(a, api, { language: 'zh-CN' });
  assert.match(request, /Write in Chinese.*Intermediate.*the statement, its scope and the evidence/);
  assert.match(request, /"language":"zh"/);
  assert.throws(() => ResearchMedia.aiTaskSheet(a, api, { language: 'fr' }), /Simplified Chinese/);
  assert.equal(ResearchMedia.parseStoryboardJSON(JSON.stringify({ ...sb, language: 'en-US' })).language, 'en');
});

test('dossier keeps source/params/time/evidence, flags archive changes without silent replace, exports and survives no storage', async () => {
  const { ResearchDossier } = await loadPure('research-dossier.js');
  const mem = new Map();
  const storage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)) };
  const d = ResearchDossier.createDossier({ storage });
  assert.equal(d.isPersistent(), true);
  d.setQuestion('Family 384 到底证明了什么？');
  const added = d.add({ type: 'archive', title: 'Family 384', source: '研究档案', summary: 'ERH', evidenceStatus: ['author-declaration', 'formal-proof'], archiveId: 'archive:oai-family-384', archiveVersion: '2026-12-27.1' });
  assert(added.createdAt && added.id);
  d.add({ type: 'result', title: '第 300–500 个零点间距', source: '工具台', params: { first: 300, last: 500 }, summary: '200 个间距', evidenceStatus: ['project-run'], data: { first: 300, last: 500 } });
  d.add({ type: 'note', title: '待查', source: '书桌 · 我的笔记', summary: '核对 MIT 页面是否覆盖 Family 384' });
  assert.equal(d.count(), 3);
  const archivesStub = { archive: () => ({ version: '2026-12-27.2', id: 'archive:oai-family-384' }) };
  const changes = d.changes(archivesStub);
  assert.equal(changes.length, 1);
  assert.equal(changes[0].from, '2026-12-27.1');
  assert.equal(changes[0].to, '2026-12-27.2');
  assert.equal(d.list()[2].archiveVersion, '2026-12-27.1', 'old entry is not silently replaced');
  assert.equal(d.markCurrent(changes[0].item.id, archivesStub), true);
  assert.equal(d.changes(archivesStub).length, 0);
  const md = d.exportMarkdown();
  assert.match(md, /Family 384/);
  assert.match(md, /参数：/);
  assert.match(md, /证据状态：/);
  const json = JSON.parse(d.exportJSON());
  assert.equal(json.items.length, 3);
  assert.match(d.exportData(), /"first": 300/);
  const brief = d.generateBrief({ archive: () => ({ title: 'Family 384', interpretations: { structure: { unverified: ['未找到外部核对页'] } } }) });
  assert.match(brief, /我的问题/);
  assert.match(brief, /已选资料/);
  assert.match(brief, /已有结果/);
  assert.match(brief, /待查问题/);
  assert.match(brief, /不能越过的结论边界/);
  assert.match(brief, /Family 003.*7\/8 右侧.*不含 7\/8.*87\.5% 吗？不能.*位置/);
  assert.match(brief, /Alpöge.*MIT.*不适用于 OpenAI Family 384/);
  assert.match(brief, /not-run/);
  // storage unavailable: still works and exports
  const denied = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  const d2 = ResearchDossier.createDossier({ storage: denied });
  assert.equal(d2.isPersistent(), false);
  d2.add({ type: 'note', title: '无存储笔记', summary: '仍然可用', evidenceStatus: ['project-run'] });
  assert.equal(d2.count(), 1);
  assert.match(d2.exportMarkdown(), /无存储笔记/);
  d.clear();
  assert.equal(d.count(), 0);
});

test('updater keeps candidates pending, deduplicates, records source failures and never mixes them into official archives', async () => {
  const { obj } = await loadResearchArchives(root);
  const { ResearchArchives } = await loadPure('research-archives.js');
  const api = ResearchArchives.create(obj);
  const { ResearchUpdate } = await loadPure('research-update.js');
  const mem = new Map();
  const storage = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)) };
  const before = obj.updates.length;
  const cliCandidate = {
    generatedAt: '2026-12-27T00:00:00Z',
    sources: [{ id: 'arxiv', ok: false, error: 'timeout' }],
    added: [{ title: 'New paper', oneLine: '新论文候选', why: '值得看', type: 'new-paper', relevance: 'direct', date: '2026-12-26', evidenceStatus: ['preprint'], sourceTitle: 'arXiv', sourceUrl: 'https://arxiv.org/abs/2612.99999' }],
    modified: [{ title: 'Updated', oneLine: '旧条目修订候选', date: '2026-12-26' }],
    stale: [{ title: 'Old page', date: '2026-12-20' }]
  };
  const u = ResearchUpdate.createUpdater({ archives: api, storage });
  const r1 = u.importUpdateFile(JSON.stringify(cliCandidate), { origin: 'file' });
  assert.equal(r1.ok, true);
  assert.equal(r1.added, 3);
  assert.equal(u.pending().length, 3);
  assert.equal(u.pending().every(p => p.reviewStatus === 'pending'), true);
  assert.equal(api.updates.length, before, 'official archives are unchanged by candidates');
  const r2 = u.importUpdateFile(JSON.stringify(cliCandidate), { origin: 'file' });
  assert.equal(r2.added, 0);
  assert.equal(r2.duplicates, 3, 'repeated import produces no duplicate entries');
  assert.equal(u.pending().length, 3);
  assert.equal(u.importUpdateFile('{"shots":[]}').ok, false);
  assert.equal(u.importUpdateFile('not json').ok, false);
  assert.equal(u.importUpdateFile('x'.repeat(600 * 1024)).ok, false);
  assert.match(u.frontierTaskPrompt(), /math\.mit\.edu\/~drew\/grh\//);
  assert.match(u.frontierTaskPrompt(), /只返回 JSON/);
  u.toggleFollow('erh');
  assert.equal(u.isFollowed('erh'), true);
  u.toggleFollow('erh');
  assert.equal(u.isFollowed('erh'), false);
  // new since last visit
  const since = u.newSinceLastVisit();
  assert(Array.isArray(since));
  u.markVisited();
  assert.equal(u.newSinceLastVisit().length, 0);
  // GitHub check: success adds pending; failure is recorded and keeps old content
  let mode = 'ok';
  const fetchImpl = async url => {
    if (mode === 'fail') throw new Error('network down');
    if (String(url).includes('openai/math')) return { ok: true, json: async () => [{ sha: 'f'.repeat(40), html_url: 'https://github.com/openai/math/commit/' + 'f'.repeat(40), commit: { committer: { date: '2026-12-30T00:00:00Z' } } }] };
    return { ok: true, json: async () => [{ sha: '72fead10' + 'a'.repeat(32), commit: { committer: { date: '2026-11-25T00:00:00Z' } } }] };
  };
  const u2 = ResearchUpdate.createUpdater({ archives: api, storage: null, fetchImpl });
  const ok = await u2.checkGitHub();
  assert.equal(ok.sources.find(s => s.id === 'github-openai-math').ok, true);
  assert.equal(ok.added, 1);
  assert.equal(u2.pending().length, 1);
  assert(ok.sources.find(s => s.id === 'arxiv-api').ok === false && /跨域/.test(ok.sources.find(s => s.id === 'arxiv-api').error), 'arXiv CORS limitation is stated, not hidden');
  mode = 'fail';
  const failed = await u2.checkGitHub();
  assert.equal(failed.sources.find(s => s.id === 'github-openai-math').ok, false);
  assert.match(failed.errors.join(' '), /network down/);
  assert.equal(api.updates.length, before, 'failed check leaves official content untouched');
  assert.equal(u2.pending().length, 1, 'failure does not erase earlier pending candidates');
});

test('research room build integration, five locations, old-link mapping and cleanup are wired', async () => {
  const [paths, page, app, notes, scene, room, css] = await Promise.all([
    getUnifiedSourcePaths(), read('presentation/unified/page.html'), read('presentation/unified/app.js'),
    read('presentation/unified/world-notes.js'), read('presentation/unified/scene.js'),
    read('presentation/unified/research-room.js'), read('presentation/unified/research-room.css')
  ]);
  for (const f of ['research-archives.js', 'research-tools.js', 'research-media.js', 'research-dossier.js', 'research-update.js', 'book-reader.js', 'research-room.js', 'research-room.css', 'presentation/research/archives.json']) {
    assert(paths.includes(f.startsWith('presentation/') ? f : 'presentation/unified/' + f), `${f} registered in build`);
  }
  for (const slot of ['ARCHIVES', 'RESEARCHARCHIVES', 'RESEARCHTOOLS', 'RESEARCHMEDIA', 'RESEARCHDOSSIER', 'RESEARCHUPDATE', 'BOOKREADER', 'RESEARCHROOM', 'RESEARCHCSS']) {
    assert.equal(page.split(`/*${slot}*/`).length, 2, `single slot ${slot}`);
  }
  assert(page.includes('id="researchRoom"') && page.includes('id="bookReader"') && page.includes('id="research-archives"'));
  // inline-safe offline modules (research-update may fetch only on explicit user click)
  for (const [name, src] of [['research-archives', await read('presentation/unified/research-archives.js')], ['research-tools', await read('presentation/unified/research-tools.js')], ['research-media', await read('presentation/unified/research-media.js')], ['research-dossier', await read('presentation/unified/research-dossier.js')], ['book-reader', await read('presentation/unified/book-reader.js')], ['research-room', room]]) {
    assert(!/<\/script/i.test(src), `${name} must stay inline-safe`);
    assert(!/fetch\(|new Image\(|TextureLoader/.test(src), `${name} must stay offline`);
  }
  assert(!/<\/script/i.test(await read('presentation/unified/research-update.js')));
  assert(css.includes('#researchRoom.research-room') && css.includes('body.room-active #roomZones'));
  // streamlined 2-tab pure dashboard iPad (总览 / 动态); cinema & library live in 3D, compute lives in Agent MCP
  for (const view of ['home', 'feed']) assert(room.includes(`'${view}'`), `room view ${view}`);
  const roomCopy = withCopy(room);
  for (const label of ['总览', '动态']) assert(roomCopy.split('\n').includes(label), `room label ${label}`);
  assert(room.includes("const VIEWS = ['home', 'feed'];"));
  assert(roomCopy.includes('资料截至') && roomCopy.includes('2026 年的三项研究') && roomCopy.includes('翻开这本书 ›'));
  assert(roomCopy.includes('Agent 研究动态') && roomCopy.includes('本机预览已连接') && !roomCopy.includes('Agent 已连接'));
  assert(!room.includes('function renderBench('), 'browser calculator forms removed from pure dashboard iPad');
  assert(roomCopy.includes('展开工作区'));
  // legacy view aliases delegate or normalize safely instead of blank page
  assert(room.includes("view === 'shelf'") && room.includes("view === 'screen'") && room.includes("view === 'bench'") && room.includes("view === 'wall'") && room.includes("view === 'desk'"));
  // removed maintainer / video-director UI stays out of the reader iPad
  for (const removed of ['检查更新（联网，仅 GitHub API）', 'Open-Science 研究影片', 'render-storyboard.mjs', 'AI 分镜任务单', '导入更新文件 JSON', 'AI 草稿，待核对']) {
    assert(!roomCopy.includes(removed), `removed UI string should not appear in research-room.js: ${removed}`);
  }
  // cleanup: old classroom content removed
  assert(!app.includes('const RESEARCH_QUESTS ='));
  assert(!app.includes('const OPENAI_78_BOARD_ZH ='));
  assert(!app.includes('function renderTruthHubBody('));
  assert(!app.includes('id="board:1859"'));
  assert(!scene.includes('buildMythCards'));
  assert(!notes.includes('const BENCH =') && !notes.includes('const SHELF ='));
  assert(!withCopy(app).includes('天文台找灯'), 'stale observatory copy removed');
  assert(!notes.includes('openStoryBoard'));
  // old links redirect instead of blank
  for (const pair of [["'board:2026': { archiveId: 'archive:oai-family-384' }", '2026 board'], ["'board:1859': { view: 'wall' }", '1859 board'], ["'story:continue': { view: 'shelf' }", 'continue'], ["'story:limits': { view: 'shelf' }", 'limits']]) assert(app.includes(pair[0]), `redirect ${pair[1]}`);
  // 05 mount: wide #researchRoom and split desk
  assert(app.includes('syncResearchRoom()') && app.includes('mountRoom: (hostEl, extra) =>'));
  assert(notes.includes('room-mount') && notes.includes('services.mountRoom'));
});
