#!/usr/bin/env node
/* 前沿更新程序：检查 arXiv、OpenAI/math、Lean 社区、MIT 与 Clay，生成候选更新。
 * 只产生候选（新增 / 修改 / 失效），不直接修改正式档案 archives.json。
 * 某个来源失败时保留旧内容并写明失败；重复运行按 key 去重。
 * 用法：node scripts/update-research.mjs [--out FILE] [--archives FILE] [--only a,b] [--timeout MS]
 */
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_ARCHIVES = resolve(root, 'presentation/research/archives.json');
const DEFAULT_OUT_DIR = resolve(root, '.local/research-updates');

const SOURCE_DEFS = [
  { id: 'openai-math', label: 'OpenAI/math · lean/docs', url: 'https://api.github.com/repos/openai/math/commits?path=lean/docs&per_page=5' },
  { id: 'openai-history', label: 'OpenAI/math · history.md', url: 'https://raw.githubusercontent.com/openai/math/main/history.md' },
  { id: 'lean-community', label: 'Lean 社区 · riemann-hypothesis 仓库', url: 'https://api.github.com/repos/leanprover-community/riemann-hypothesis/commits?per_page=3' },
  { id: 'lean-short', label: 'lsernau/grh-lean（较短证明）', url: 'https://api.github.com/repos/lsernau/grh-lean/commits?per_page=1' },
  { id: 'mit-main', label: 'MIT 核对页（Alpöge 原证明）', url: 'https://math.mit.edu/~drew/grh/' },
  { id: 'mit-short', label: 'MIT 核对页（较短证明）', url: 'https://math.mit.edu/~drew/shortgrh/' },
  { id: 'clay', label: 'Clay 黎曼猜想问题页', url: 'https://www.claymath.org/millennium/riemann-hypothesis/' },
  { id: 'arxiv', label: 'arXiv API（数论相关查询）', url: 'https://export.arxiv.org/api/query?search_query=cat:math.NT+AND+%28abs:%22Riemann+hypothesis%22+OR+abs:%22quasi-Riemann%22+OR+abs:%22Dedekind+zeta%22%29&sortBy=submittedDate&sortOrder=descending&max_results=25' }
];

const decodeXml = s => String(s || '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/\s+/g, ' ').trim();

const sha = text => createHash('sha256').update(String(text)).digest('hex');
// Clay 页面每次请求都带不同的 nonce / 随机属性；只对可见文本做哈希，避免误报“内容有变化”。
const visibleText = html => String(html || '')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&[a-z#0-9]+;/gi, ' ')
  .replace(/\s+/g, ' ')
  .trim();
const isoDate = v => {
  const d = new Date(v);
  return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : null;
};
const isoNow = v => {
  const d = v instanceof Date ? v : new Date(v);
  return Number.isFinite(d.getTime()) ? d.toISOString() : new Date().toISOString();
};

export function parseArxivFeed(xml) {
  const entries = [];
  for (const m of String(xml || '').matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const block = m[1];
    const get = tag => { const mm = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`)); return mm ? decodeXml(mm[1]) : ''; };
    const idUrl = get('id');
    const arxivId = (idUrl.match(/abs\/([^v\s]+)(?:v\d+)?/) || [])[1] || idUrl;
    const title = get('title');
    const summary = get('summary');
    const published = isoDate(get('published'));
    const updated = isoDate(get('updated'));
    const authors = [...block.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)].map(x => decodeXml(x[1]));
    if (!arxivId || !title) continue;
    entries.push({ arxivId, idUrl, title, summary, published, updated, authors });
  }
  return entries;
}

function relevanceOf(entry) {
  const title = entry.title.toLowerCase();
  const abs = entry.summary.toLowerCase();
  if (/riemann hypothesis|quasi-riemann|dedekind zeta/.test(title)) return 'direct';
  if (/riemann hypothesis|quasi-riemann|dedekind zeta|zeta function/.test(abs)) return 'related';
  return 'mentioned';
}

function githubCommits(json) {
  if (!Array.isArray(json)) throw new Error('GitHub 返回不是数组');
  return json.map(c => ({
    sha: c.sha,
    date: isoDate(c.commit?.committer?.date || c.commit?.author?.date),
    url: c.html_url || (c.sha ? `https://github.com/commit/${c.sha}` : ''),
    message: String(c.commit?.message || '').split('\n')[0].slice(0, 160)
  }));
}

async function fetchText(fetchImpl, url, timeout, headers = {}) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : null;
  try {
    const res = await fetchImpl(url, { headers: { 'User-Agent': 'riemann-hypothesis.science/update-research', ...headers }, signal: ctrl ? ctrl.signal : undefined });
    if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 'no response'));
    return await res.text();
  } finally { if (timer) clearTimeout(timer); }
}

export async function runResearchUpdate({
  archivesPath = DEFAULT_ARCHIVES, outPath = null, fetchImpl = globalThis.fetch, now = new Date(), timeout = 20000, only = null, statePath = null
} = {}) {
  const archives = JSON.parse(await readFile(archivesPath, 'utf8'));
  const asOf = archives.snapshot?.asOf || isoDate(now);
  const checkedAt = isoNow(now);
  const sources = only ? SOURCE_DEFS.filter(s => only.includes(s.id)) : SOURCE_DEFS;
  const report = { schemaVersion: 1, generatedAt: checkedAt, snapshotAsOf: asOf, archivesPath: archivesPath.replace(root + '/', ''), sources: [], added: [], modified: [], stale: [], counts: {} };
  const knownCommits = new Set();
  for (const s of archives.sources || []) for (const m of String(s.version || '').matchAll(/[a-f0-9]{40}/g)) knownCommits.add(m[0]);
  const knownArxiv = new Map();
  for (const s of archives.sources || []) {
    const m = String(s.url || '').match(/arxiv\.org\/abs\/([^v\s]+)/);
    if (m) knownArxiv.set(m[1], { date: s.date, title: s.title, id: s.id });
  }
  const knownUpdateTitles = new Set((archives.updates || []).map(u => String(u.title || u.oneLine || '').slice(0, 80)));
  const knownSourceUrls = new Set((archives.sources || []).map(s => s.url));
  const addCandidate = (bucket, item) => {
    const key = item.key || [item.sourceId || '', item.url || item.title || '', item.date || ''].join('|');
    if (report[bucket].some(x => (x.key || [x.sourceId || '', x.url || x.title || '', x.date || ''].join('|')) === key)) return false;
    report[bucket].push({ ...item, key });
    return true;
  };
  let state = {};
  if (statePath) { try { state = JSON.parse(await readFile(statePath, 'utf8')); } catch { state = {}; } }

  // 1. OpenAI/math lean/docs commits
  // 2. Lean community / short proof commits
  // 3. history.md text
  // 4. MIT pages / Clay page
  // 5. arXiv feed
  for (const def of sources) {
    const entry = { id: def.id, label: def.label, url: def.url, ok: false, error: '', checkedAt, found: 0, notes: [] };
    try {
      if (def.id === 'openai-math' || def.id === 'lean-community' || def.id === 'lean-short') {
        const text = await fetchText(fetchImpl, def.url, timeout, { Accept: 'application/vnd.github+json' });
        const commits = githubCommits(JSON.parse(text));
        entry.found = commits.length;
        const latest = commits[0];
        if (!latest) { entry.ok = true; entry.notes.push('没有返回提交'); }
        else if (def.id === 'openai-math') {
          if (latest.date && latest.date > asOf && latest.sha && !knownCommits.has(latest.sha)) {
            addCandidate('added', {
              sourceId: def.id, title: `OpenAI/math lean/docs 新提交（${latest.date}）`,
              oneLine: `OpenAI/math 的 lean/docs 在 ${latest.date} 有新提交 ${latest.sha.slice(0, 10)}，可能包含新的范围说明或形式化材料。`,
              why: '需要打开提交核对是否与黎曼猜想相关；候选尚未核对原文。', type: 'new-proof', relevance: 'related', date: latest.date,
              evidenceStatus: ['author-declaration'], sourceTitle: 'OpenAI/math commit ' + latest.sha.slice(0, 10), sourceUrl: latest.url, key: 'oai-lean-docs:' + latest.sha
            });
          }
          entry.ok = true;
        } else if (def.id === 'lean-community') {
          if (latest.date && latest.date > asOf && latest.sha && !knownCommits.has(latest.sha)) {
            addCandidate('modified', {
              sourceId: def.id, title: `Lean 社区仓库新提交（${latest.date}）`,
              oneLine: `leanprover-community/riemann-hypothesis 在 ${latest.date} 有新提交 ${latest.sha.slice(0, 10)}。`,
              why: '可能修订社区整理版本；需核对是哪个分支/版本。', type: 'revision', relevance: 'related', date: latest.date,
              evidenceStatus: ['formal-proof'], sourceTitle: 'leanprover-community commit ' + latest.sha.slice(0, 10), sourceUrl: latest.url, key: 'lean-community:' + latest.sha
            });
          }
          entry.ok = true;
        } else {
          if (latest.date && latest.date > asOf && latest.sha && !latest.sha.startsWith('72fead10')) {
            addCandidate('modified', {
              sourceId: def.id, title: `lsernau/grh-lean 新提交（${latest.date}）`,
              oneLine: `Alpöge 较短证明仓库在 ${latest.date} 有新提交 ${latest.sha.slice(0, 10)}。`,
              why: '可能修订较短证明；需核对 MIT 核对页是否同步更新。', type: 'revision', relevance: 'related', date: latest.date,
              evidenceStatus: ['formal-proof'], sourceTitle: 'lsernau/grh-lean commit ' + latest.sha.slice(0, 10), sourceUrl: latest.url, key: 'lsernau-grh:' + latest.sha
            });
          }
          entry.ok = true;
        }
      } else if (def.id === 'openai-history') {
        const text = await fetchText(fetchImpl, def.url, timeout);
        entry.found = 1;
        const hasFamily384 = /The extended Riemann hypothesis for Dedekind zeta functions/i.test(text);
        const dates = [...text.matchAll(/^## ([A-Z][a-z]+ \d{1,2}, \d{4})/gm)].map(m => isoDate(m[1])).filter(Boolean);
        const newest = dates.sort().at(-1);
        if (newest && newest > asOf) {
          addCandidate('added', {
            sourceId: def.id, title: `OpenAI/math history.md 更新（${newest}）`,
            oneLine: `OpenAI/math 的更新历史出现 ${newest} 的新条目。`, why: '需要打开 history.md 核对新增稿件与形式化。', type: 'new-paper', relevance: 'related', date: newest,
            evidenceStatus: ['author-declaration'], sourceTitle: 'OpenAI/math history.md', sourceUrl: def.url, key: 'oai-history:' + newest
          });
        }
        if (!hasFamily384) addCandidate('stale', { sourceId: def.id, title: 'OpenAI/math history.md 不再包含 Family 384 标题', reason: '可能已修订或撤回，需要核对原文', date: asOf, sourceTitle: 'OpenAI/math history.md', sourceUrl: def.url, key: 'stale:oai-history-384' });
        entry.ok = true;
      } else if (def.id === 'mit-main' || def.id === 'mit-short') {
        const html = await fetchText(fetchImpl, def.url, timeout);
        entry.found = 1;
        const m = html.match(/Page last updated\s*(\d{4}-\d{2}-\d{2})/i);
        const updated = m ? m[1] : null;
        const knownDate = def.id === 'mit-main' ? '2026-11-27' : '2026-12-24';
        if (updated && updated > knownDate) {
          addCandidate('modified', {
            sourceId: def.id, title: `${def.label} 页面更新（${updated}）`,
            oneLine: `${def.label} 的页面最后更新时间变为 ${updated}（此前记录 ${knownDate}）。`,
            why: '核对页可能有新的检查结果或更正，需要打开页面核对。', type: 'external-check', relevance: 'direct', date: updated,
            evidenceStatus: ['external-check'], sourceTitle: def.label, sourceUrl: def.url, key: `${def.id}:${updated}`
          });
        }
        if (!/Riemann|zeta|shorter Lean proof/i.test(html)) addCandidate('stale', { sourceId: def.id, title: `${def.label} 页面不再包含 Riemann/RH 字样`, reason: '页面可能移动或改版，需要核对', date: asOf, sourceTitle: def.label, sourceUrl: def.url, key: `stale:${def.id}` });
        entry.ok = true;
      } else if (def.id === 'clay') {
        const html = await fetchText(fetchImpl, def.url, timeout);
        entry.found = 1;
        const hash = sha(visibleText(html));
        const prev = state[def.id]?.hash;
        if (prev && prev !== hash) {
          addCandidate('modified', {
            sourceId: def.id, title: 'Clay 黎曼猜想问题页内容有变化',
            oneLine: 'Clay 数学研究所的黎曼猜想问题页内容与上次运行不同。', why: '需核对页面是否更新了状态或声明；不能仅凭变化推断奖项或认可。', type: 'data-update', relevance: 'direct', date: isoDate(now),
            evidenceStatus: ['published'], sourceTitle: 'Clay 黎曼猜想问题页', sourceUrl: def.url, key: 'clay:' + hash.slice(0, 12)
          });
        }
        state[def.id] = { hash, checkedAt };
        if (!/Riemann Hypothesis/i.test(html)) addCandidate('stale', { sourceId: def.id, title: 'Clay 页面不再包含 Riemann Hypothesis 字样', reason: '页面可能移动或改版', date: asOf, sourceTitle: 'Clay', sourceUrl: def.url, key: 'stale:clay' });
        entry.ok = true;
      } else if (def.id === 'arxiv') {
        const xml = await fetchText(fetchImpl, def.url, timeout);
        const entries = parseArxivFeed(xml);
        entry.found = entries.length;
        for (const e of entries) {
          const rel = relevanceOf(e);
          if (rel === 'mentioned') continue; // keyword noise is filtered out
          const known = knownArxiv.get(e.arxivId);
          const url = `https://arxiv.org/abs/${e.arxivId}`;
          if (known) {
            if (e.updated && known.date && e.updated > known.date) {
              addCandidate('modified', {
                sourceId: def.id, title: `arXiv:${e.arxivId} 修订（${e.updated}）`, oneLine: `已知预印本 arXiv:${e.arxivId} 有更新版本（${e.updated}）。`,
                why: '需核对修订内容是否改变结论范围。', type: 'revision', relevance: rel, date: e.updated, evidenceStatus: ['preprint'],
                sourceTitle: e.title, sourceUrl: url, key: `arxiv-mod:${e.arxivId}:${e.updated}`
              });
            }
            continue;
          }
          if (knownSourceUrls.has(url)) continue;
          if (e.published && e.published <= asOf) continue; // snapshot already covers older items
          addCandidate('added', {
            sourceId: def.id, title: `arXiv:${e.arxivId} ${e.title}`, oneLine: `新预印本（${e.published}）：${e.title}。`,
            why: `相关程度：${rel === 'direct' ? '直接相关' : '相关'}；摘要：${e.summary.slice(0, 220)}…（需核对原文，不能只凭标题下结论）`,
            type: 'new-paper', relevance: rel, date: e.published, evidenceStatus: ['preprint'], sourceTitle: `arXiv:${e.arxivId}`, sourceUrl: url, key: `arxiv:${e.arxivId}`
          });
        }
        entry.ok = true;
      }
    } catch (err) {
      entry.ok = false;
      entry.error = String(err && err.message || err);
    }
    report.sources.push(entry);
  }

  // stale: existing updates whose cited sources failed with a hard error
  const failedIds = new Set(report.sources.filter(s => !s.ok).map(s => s.id));
  const sourceToUpdate = {
    'openai-math': ['upd:oai-384'], 'openai-history': ['upd:oai-384'], 'mit-main': ['upd:alpoge-check', 'upd:oai-384'], 'mit-short': ['upd:alpoge-short'], 'arxiv': ['upd:arxiv-41354', 'upd:arxiv-39589', 'upd:arxiv-39031'], 'clay': []
  };
  for (const [sid, updIds] of Object.entries(sourceToUpdate)) {
    if (!failedIds.has(sid)) continue;
    for (const uid of updIds) {
      const u = (archives.updates || []).find(x => x.id === uid);
      if (!u) continue;
      addCandidate('stale', { sourceId: sid, title: `无法重新核对：${u.oneLine.slice(0, 60)}…`, reason: `来源 ${sid} 本次检查失败（${report.sources.find(s => s.id === sid)?.error || 'error'}）；旧内容保留，不视为“没有更新”`, date: asOf, sourceTitle: sid, sourceUrl: '', key: `stale:failed:${sid}:${uid}` });
    }
  }

  // merge with previous candidates file so repeated runs do not duplicate entries
  if (outPath) {
    try {
      const prev = JSON.parse(await readFile(outPath, 'utf8'));
      for (const bucket of ['added', 'modified', 'stale']) {
        for (const item of prev[bucket] || []) {
          if (report[bucket].some(x => x.key === item.key)) continue;
          if (bucket === 'added' && item.sourceId === 'arxiv' && archives.updates.some(u => (u.sourceIds || []).some(sid => (archives.sources.find(s => s.id === sid)?.url || '').includes(item.sourceUrl || '@@')))) continue;
          report[bucket].push({ ...item, carriedFrom: prev.generatedAt || null });
        }
      }
    } catch { /* first run */ }
  }
  report.counts = {
    added: report.added.length, modified: report.modified.length, stale: report.stale.length,
    sourcesOk: report.sources.filter(s => s.ok).length, sourcesFailed: report.sources.filter(s => !s.ok).length
  };
  if (statePath) { try { await mkdir(dirname(statePath), { recursive: true }); await writeFile(statePath, JSON.stringify(state, null, 2) + '\n'); } catch {} }
  if (outPath) { await mkdir(dirname(outPath), { recursive: true }); await writeFile(outPath, JSON.stringify(report, null, 2) + '\n'); }
  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opts = { outPath: null, archivesPath: DEFAULT_ARCHIVES, only: null, timeout: 20000, statePath: null };
  try {
    for (let i = 0; i < args.length; i++) {
      const flag = args[i];
      if (flag === '--help' || flag === '-h') {
        console.log('Usage: node scripts/update-research.mjs [--out FILE] [--archives FILE] [--only id1,id2] [--timeout MS] [--state FILE]');
        process.exit(0);
      }
      assert(args[i + 1] && !args[i + 1].startsWith('--'), 'Missing value: ' + flag);
      const value = args[++i];
      if (flag === '--out') opts.outPath = resolve(value);
      else if (flag === '--archives') opts.archivesPath = resolve(value);
      else if (flag === '--only') opts.only = value.split(',').map(s => s.trim()).filter(Boolean);
      else if (flag === '--timeout') opts.timeout = Number(value) || 20000;
      else if (flag === '--state') opts.statePath = resolve(value);
      else throw new Error('Unknown option: ' + flag);
    }
    if (!opts.outPath) {
      const day = new Date().toISOString().slice(0, 10);
      opts.outPath = resolve(DEFAULT_OUT_DIR, `candidates-${day}.json`);
      opts.statePath = opts.statePath || resolve(DEFAULT_OUT_DIR, 'state.json');
    }
    const report = await runResearchUpdate(opts);
    await mkdir(dirname(opts.outPath), { recursive: true });
    await writeFile(opts.outPath, JSON.stringify(report, null, 2) + '\n');
    console.log(JSON.stringify({ outPath: opts.outPath, counts: report.counts, sources: report.sources.map(s => ({ id: s.id, ok: s.ok, error: s.error || undefined, found: s.found })) }, null, 2));
    console.error('候选已写入 ' + opts.outPath + '；核对原文前不会进入正式档案 archives.json。');
  } catch (error) {
    console.error(error?.stack ?? error?.message ?? error);
    process.exitCode = 1;
  }
}
