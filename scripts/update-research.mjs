#!/usr/bin/env node
/* 前沿更新程序：检查 arXiv、OpenAI/math、Lean 社区、MIT 与 Clay，生成候选更新。
 * 只产生候选（新增 / 修改 / 失效），不直接修改正式档案 archives.json。
 * 某个来源失败时保留旧内容并写明失败；重复运行按 key 去重。
 * 用法：node scripts/update-research.mjs [--out FILE] [--archives FILE] [--only a,b] [--timeout MS]
 */
import assert from 'node:assert/strict';
import locale from '../presentation/i18n/locale.cjs';
import classroomContent from '../presentation/i18n/content.mjs';
import { languageOption, loadMessages } from '../presentation/adapters/localization.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_ARCHIVES = resolve(root, 'presentation/research/archives.json');
const DEFAULT_OUT_DIR = resolve(root, '.local/research-updates');

const sourceDefs = (tr, t) => [
  { id: 'openai-math', label: 'OpenAI/math · lean/docs', url: 'https://api.github.com/repos/openai/math/commits?path=lean/docs&per_page=5' },
  { id: 'openai-history', label: 'OpenAI/math · history.md', url: 'https://raw.githubusercontent.com/openai/math/main/history.md' },
  { id: 'lean-community', label: tr('Lean community · riemann-hypothesis repository', 'Lean 社区 · riemann-hypothesis 仓库'), url: 'https://api.github.com/repos/leanprover-community/riemann-hypothesis/commits?per_page=3' },
  { id: 'lean-short', label: t('dashboard.update.repo'), url: 'https://api.github.com/repos/lsernau/grh-lean/commits?per_page=1' },
  { id: 'mit-main', label: tr('MIT checks (original Alpöge proof)', 'MIT 核对页（Alpöge 原证明）'), url: 'https://math.mit.edu/~drew/grh/' },
  { id: 'mit-short', label: tr('MIT checks (shorter proof)', 'MIT 核对页（较短证明）'), url: 'https://math.mit.edu/~drew/shortgrh/' },
  { id: 'clay', label: tr('Clay Riemann Hypothesis page', 'Clay 黎曼猜想问题页'), url: 'https://www.claymath.org/millennium/riemann-hypothesis/' },
  { id: 'arxiv', label: tr('arXiv API (number theory)', 'arXiv API（数论相关查询）'), url: 'https://export.arxiv.org/api/query?search_query=cat:math.NT+AND+%28abs:%22Riemann+hypothesis%22+OR+abs:%22quasi-Riemann%22+OR+abs:%22Dedekind+zeta%22%29&sortBy=submittedDate&sortOrder=descending&max_results=25' }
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

function githubCommits(json, t) {
  if (!Array.isArray(json)) throw new Error(t('dashboard.update.github'));
  return json.map(c => ({
    sha: c.sha,
    date: isoDate(c.commit?.committer?.date || c.commit?.author?.date),
    url: c.html_url || (c.sha ? `https://github.com/commit/${c.sha}` : ''),
    message: String(c.commit?.message || '').split('\n')[0].slice(0, 160)
  }));
}

async function fetchText(fetchImpl, url, timeout, t, headers = {}) {
  const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : null;
  try {
    const res = await fetchImpl(url, { headers: { 'User-Agent': 'riemann-hypothesis.science/update-research', ...headers }, signal: ctrl ? ctrl.signal : undefined });
    if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : t('dashboard.update.noResponse')));
    return await res.text();
  } finally { if (timer) clearTimeout(timer); }
}

export async function runResearchUpdate({
  archivesPath = DEFAULT_ARCHIVES, outPath = null, fetchImpl = globalThis.fetch, now = new Date(), timeout = 20000, only = null, statePath = null, lang = locale.DEFAULT_LOCALE
} = {}) {
  const language = locale.requireLocale(lang);
  const tr = locale.wording(language);
  const { t } = locale.createLocale({ initial: language, messages: await loadMessages(root) });
  const archives = JSON.parse(await readFile(archivesPath, 'utf8'));
  // Preserve prose from custom snapshots even if an ID coincides with the built-in snapshot.
  if (resolve(archivesPath) === DEFAULT_ARCHIVES) locale.bindContent({ research: archives }, classroomContent, () => language);
  const asOf = archives.snapshot?.asOf || isoDate(now);
  const checkedAt = isoNow(now);
  const definitions = sourceDefs(tr, t);
  const sources = only ? definitions.filter(s => only.includes(s.id)) : definitions;
  const report = { schemaVersion: 1, language, generatedAt: checkedAt, snapshotAsOf: asOf, archivesPath: archivesPath.replace(root + '/', ''), sources: [], added: [], modified: [], stale: [], counts: {} };
  const knownCommits = new Set();
  for (const s of archives.sources || []) for (const m of String(s.version || '').matchAll(/[a-f0-9]{40}/g)) knownCommits.add(m[0]);
  const knownArxiv = new Map();
  for (const s of archives.sources || []) {
    const m = String(s.url || '').match(/arxiv\.org\/abs\/([^v\s]+)/);
    if (m) knownArxiv.set(m[1], { date: s.date, title: s.title, id: s.id });
  }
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
        const text = await fetchText(fetchImpl, def.url, timeout, t, { Accept: 'application/vnd.github+json' });
        const commits = githubCommits(JSON.parse(text), t);
        entry.found = commits.length;
        const latest = commits[0];
        if (!latest) { entry.ok = true; entry.notes.push(tr('No commits returned', '没有返回提交')); }
        else if (def.id === 'openai-math') {
          if (latest.date && latest.date > asOf && latest.sha && !knownCommits.has(latest.sha)) {
            addCandidate('added', {
              sourceId: def.id, title: t('dashboard.update.docs', latest.date),
              oneLine: t('dashboard.update.docsCommit', latest.date, latest.sha.slice(0, 10)),
              why: t('dashboard.update.review'), type: 'new-proof', relevance: 'related', date: latest.date,
              evidenceStatus: ['author-declaration'], sourceTitle: t('dashboard.update.revisionLabel', 'OpenAI/math', latest.sha.slice(0, 10)), sourceUrl: latest.url, key: 'oai-lean-docs:' + latest.sha
            });
          }
          entry.ok = true;
        } else if (def.id === 'lean-community') {
          if (latest.date && latest.date > asOf && latest.sha && !knownCommits.has(latest.sha)) {
            addCandidate('modified', {
              sourceId: def.id, title: tr(`New commit in the Lean community repository (${latest.date})`, `Lean 社区仓库新提交（${latest.date}）`),
              oneLine: tr(`New commit ${latest.sha.slice(0, 10)} in leanprover-community/riemann-hypothesis on ${latest.date}.`, `leanprover-community/riemann-hypothesis 在 ${latest.date} 有新提交 ${latest.sha.slice(0, 10)}。`),
              why: tr('The community version may have changed. Check the branch and revision.', '可能修订社区整理版本；需核对是哪个分支/版本。'), type: 'revision', relevance: 'related', date: latest.date,
              evidenceStatus: ['formal-proof'], sourceTitle: t('dashboard.update.revisionLabel', 'leanprover-community', latest.sha.slice(0, 10)), sourceUrl: latest.url, key: 'lean-community:' + latest.sha
            });
          }
          entry.ok = true;
        } else {
          if (latest.date && latest.date > asOf && latest.sha && !latest.sha.startsWith('72fead10')) {
            addCandidate('modified', {
              sourceId: def.id, title: t('dashboard.update.commit', latest.date),
              oneLine: t('dashboard.update.shortCommit', latest.date, latest.sha.slice(0, 10)),
              why: t('dashboard.update.checkMIT'), type: 'revision', relevance: 'related', date: latest.date,
              evidenceStatus: ['formal-proof'], sourceTitle: t('dashboard.update.revisionLabel', 'lsernau/grh-lean', latest.sha.slice(0, 10)), sourceUrl: latest.url, key: 'lsernau-grh:' + latest.sha
            });
          }
          entry.ok = true;
        }
      } else if (def.id === 'openai-history') {
        const text = await fetchText(fetchImpl, def.url, timeout, t);
        entry.found = 1;
        const hasFamily384 = /The extended Riemann hypothesis for Dedekind zeta functions/i.test(text);
        const dates = [...text.matchAll(/^## ([A-Z][a-z]+ \d{1,2}, \d{4})/gm)].map(m => isoDate(m[1])).filter(Boolean);
        const newest = dates.sort().at(-1);
        if (newest && newest > asOf) {
          addCandidate('added', {
            sourceId: def.id, title: tr(`OpenAI/math history.md updated (${newest})`, `OpenAI/math history.md 更新（${newest}）`),
            oneLine: tr(`OpenAI/math has a new history entry dated ${newest}.`, `OpenAI/math 的更新历史出现 ${newest} 的新条目。`), why: tr('Check history.md for new papers and formalizations.', '需要打开 history.md 核对新增稿件与形式化。'), type: 'new-paper', relevance: 'related', date: newest,
            evidenceStatus: ['author-declaration'], sourceTitle: 'OpenAI/math history.md', sourceUrl: def.url, key: 'oai-history:' + newest
          });
        }
        if (!hasFamily384) addCandidate('stale', { sourceId: def.id, title: tr('Family 384 title absent from OpenAI/math history.md', 'OpenAI/math history.md 不再包含 Family 384 标题'), reason: tr('Check the source for a possible revision or withdrawal.', '可能已修订或撤回，需要核对原文'), date: asOf, sourceTitle: 'OpenAI/math history.md', sourceUrl: def.url, key: 'stale:oai-history-384' });
        entry.ok = true;
      } else if (def.id === 'mit-main' || def.id === 'mit-short') {
        const html = await fetchText(fetchImpl, def.url, timeout, t);
        entry.found = 1;
        const m = html.match(/Page last updated\s*(\d{4}-\d{2}-\d{2})/i);
        const updated = m ? m[1] : null;
        const knownDate = def.id === 'mit-main' ? '2026-11-27' : '2026-12-24';
        if (updated && updated > knownDate) {
          addCandidate('modified', {
            sourceId: def.id, title: tr(`${def.label} updated (${updated})`, `${def.label} 页面更新（${updated}）`),
            oneLine: tr(`${def.label} was last updated on ${updated}. The previous date was ${knownDate}.`, `${def.label} 的页面最后更新时间变为 ${updated}（此前记录 ${knownDate}）。`),
            why: tr('Check the page for new results or corrections.', '核对页可能有新的检查结果或更正，需要打开页面核对。'), type: 'external-check', relevance: 'direct', date: updated,
            evidenceStatus: ['external-check'], sourceTitle: def.label, sourceUrl: def.url, key: `${def.id}:${updated}`
          });
        }
        if (!/Riemann|zeta|shorter Lean proof/i.test(html)) addCandidate('stale', { sourceId: def.id, title: tr(`Expected Riemann references missing from ${def.label}`, `${def.label} 页面不再包含 Riemann/RH 字样`), reason: tr('Check whether the page moved or changed layout.', '页面可能移动或改版，需要核对'), date: asOf, sourceTitle: def.label, sourceUrl: def.url, key: `stale:${def.id}` });
        entry.ok = true;
      } else if (def.id === 'clay') {
        const html = await fetchText(fetchImpl, def.url, timeout, t);
        entry.found = 1;
        const hash = sha(visibleText(html));
        const prev = state[def.id]?.hash;
        if (prev && prev !== hash) {
          addCandidate('modified', {
            sourceId: def.id, title: tr('Clay Riemann Hypothesis page changed', 'Clay 黎曼猜想问题页内容有变化'),
            oneLine: tr('The Clay Mathematics Institute page has changed since the last check.', 'Clay 数学研究所的黎曼猜想问题页内容与上次运行不同。'), why: tr('Read the page for any change in status or statement. A change alone implies neither an award nor endorsement.', '需核对页面是否更新了状态或声明；不能仅凭变化推断奖项或认可。'), type: 'data-update', relevance: 'direct', date: isoDate(now),
            evidenceStatus: ['published'], sourceTitle: tr('Clay Riemann Hypothesis page', 'Clay 黎曼猜想问题页'), sourceUrl: def.url, key: 'clay:' + hash.slice(0, 12)
          });
        }
        state[def.id] = { hash, checkedAt };
        if (!/Riemann Hypothesis/i.test(html)) addCandidate('stale', { sourceId: def.id, title: tr('Riemann Hypothesis phrase missing from the Clay page', 'Clay 页面不再包含 Riemann Hypothesis 字样'), reason: tr('The page may have moved or changed layout.', '页面可能移动或改版'), date: asOf, sourceTitle: 'Clay', sourceUrl: def.url, key: 'stale:clay' });
        entry.ok = true;
      } else if (def.id === 'arxiv') {
        const xml = await fetchText(fetchImpl, def.url, timeout, t);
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
                sourceId: def.id, title: tr(`arXiv:${e.arxivId} revised (${e.updated})`, `arXiv:${e.arxivId} 修订（${e.updated}）`), oneLine: tr(`A newer version of arXiv:${e.arxivId} is dated ${e.updated}.`, `已知预印本 arXiv:${e.arxivId} 有更新版本（${e.updated}）。`),
                why: tr('Check whether the revision changes the scope of the conclusions.', '需核对修订内容是否改变结论范围。'), type: 'revision', relevance: rel, date: e.updated, evidenceStatus: ['preprint'],
                sourceTitle: e.title, sourceUrl: url, key: `arxiv-mod:${e.arxivId}:${e.updated}`
              });
            }
            continue;
          }
          if (knownSourceUrls.has(url)) continue;
          if (e.published && e.published <= asOf) continue; // snapshot already covers older items
          addCandidate('added', {
            sourceId: def.id, title: `arXiv:${e.arxivId} ${e.title}`, oneLine: tr(`New preprint (${e.published}) — ${e.title}`, `新预印本（${e.published}）：${e.title}。`),
            why: tr(`Relevance — ${rel}. Abstract — ${e.summary.slice(0, 220)}… Read the paper before drawing conclusions.`, `相关程度：${rel === 'direct' ? '直接相关' : '相关'}；摘要：${e.summary.slice(0, 220)}…（需核对原文，不能只凭标题下结论）`),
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
      addCandidate('stale', { sourceId: sid, title: tr(`Could not recheck — ${u.oneLine.slice(0, 60)}…`, `无法重新核对：${u.oneLine.slice(0, 60)}…`), reason: tr(`Could not check ${sid} (${report.sources.find(s => s.id === sid)?.error || 'error'}). Kept the previous record. Update status remains unknown.`, `来源 ${sid} 本次检查失败（${report.sources.find(s => s.id === sid)?.error || 'error'}）；旧内容保留，不视为“没有更新”`), date: asOf, sourceTitle: sid, sourceUrl: '', key: `stale:failed:${sid}:${uid}` });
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
  const opts = { lang: locale.DEFAULT_LOCALE, outPath: null, archivesPath: DEFAULT_ARCHIVES, only: null, timeout: 20000, statePath: null };
  try {
    const { args, language, tr } = languageOption(process.argv.slice(2));
    if (language) opts.lang = language;
    for (let i = 0; i < args.length; i++) {
      const flag = args[i];
      if (flag === '--help' || flag === '-h') {
        console.log(tr('Check selected online sources and save candidates for review. English by default.',
          '联网检查指定来源，保存待核候选。默认为英文。'));
        console.log('node scripts/update-research.mjs [--lang en|zh-CN] [--out FILE] [--archives FILE] [--only id1,id2] [--timeout MS] [--state FILE]');
        process.exit(0);
      }
      assert(args[i + 1] && !args[i + 1].startsWith('--'), tr('Missing value: ', '缺少参数值：') + flag);
      const value = args[++i];
      if (flag === '--out') opts.outPath = resolve(value);
      else if (flag === '--archives') opts.archivesPath = resolve(value);
      else if (flag === '--only') opts.only = value.split(',').map(s => s.trim()).filter(Boolean);
      else if (flag === '--timeout') opts.timeout = Number(value) || 20000;
      else if (flag === '--state') opts.statePath = resolve(value);
      else throw new Error(tr('Unknown option: ', '未知选项：') + flag);
    }
    if (!opts.outPath) {
      const day = new Date().toISOString().slice(0, 10);
      opts.outPath = resolve(DEFAULT_OUT_DIR, `candidates-${day}.${opts.lang}.json`);
      opts.statePath = opts.statePath || resolve(DEFAULT_OUT_DIR, 'state.json');
    }
    const report = await runResearchUpdate(opts);
    console.log(JSON.stringify({ outPath: opts.outPath, language: report.language, counts: report.counts, sources: report.sources.map(s => ({ id: s.id, ok: s.ok, error: s.error || undefined, found: s.found })) }, null, 2));
    console.error(tr(`Wrote candidates to ${opts.outPath}. Review the original sources before updating archives.json.`,
      `候选已写入 ${opts.outPath}。核对原文前不会进入正式档案 archives.json。`));
  } catch (error) {
    console.error(error?.stack ?? error?.message ?? error);
    process.exitCode = 1;
  }
}
