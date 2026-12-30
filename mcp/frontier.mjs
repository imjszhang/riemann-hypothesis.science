/* The preview and the Agent use the same allowlisted checks as the standalone
 * updater. No custom URL, filesystem path, question or note crosses this API. */
import { lstat, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { withStoreLock } from './store-lock.mjs';
import sources from '../presentation/research/watch-sources.json' with { type: 'json' };
import frontierDigest from '../presentation/unified/frontier-digest.cjs';
import locale from '../presentation/i18n/locale.cjs';
import { checkPapers, runResearchUpdate, validPaperIds } from '../scripts/update-research.mjs';

export const sourceIds = sources.map(s => s.id);
const limit = 12, maxBytes = 2 * 1024 * 1024;
const categories = ['added', 'modified', 'stale'];

// A paper can leave the rolling feed before a reader opens the preview.
// Bind the title and version to the batch in which they were observed.
// Keep only compact public metadata, never the full abstract or a query
// supplied by a visitor. Network failure records are already in checks.
function leadsFor(report) {
  const leaves = [];
  for (const bucket of categories) for (const item of report[bucket]) {
    const { key, sourceId, sourceUrl, date, version, type, relevance, assumptionCue, evidenceStatus } = item;
    if (key.startsWith('stale:failed:')) continue;
    leaves.push({
      key, bucket, sourceId, sourceUrl, date, version, type, relevance, assumptionCue, evidenceStatus,
      title: item.title.slice(0, 400), sourceTitle: item.sourceTitle?.slice(0, 400)
    });
  }
  return leaves;
}
const empty = () => ({ version: 1, observations: {}, history: [], report: null });
export function createFrontier({ dir, fetchImpl = globalThis.fetch, now = Date.now }) {
  const file = join(dir, 'recent.json');
  const stamp = join(dir, '.arxiv-last');
  async function read() {
    try {
      if (!(await lstat(dir)).isDirectory()) throw new Error('invalid-frontier-directory');
      const info = await lstat(file);
      if (!info.isFile() || info.size > maxBytes) throw new Error('invalid-frontier-file');
      const saved = JSON.parse(await readFile(file, 'utf8'));
      const validCheck = (item, id) => sourceIds.includes(id) && item?.id === id &&
        typeof item.ok === 'boolean' && frontierDigest.instant(item.checkedAt);
      const validItem = item => sourceIds.includes(item?.sourceId) &&
        typeof item.key === 'string' && typeof item.title === 'string';
      const validObservation = ([id, obs]) => validCheck(obs?.latest, id) &&
        (obs.lastSuccess == null || (validCheck(obs.lastSuccess, id) && obs.lastSuccess.ok)) &&
        Array.isArray(obs.items) && obs.items.every(item => validItem(item) && item.sourceId === id);
      if (saved.version !== 1 || !saved.observations || typeof saved.observations !== 'object' ||
          Array.isArray(saved.observations) || !Object.entries(saved.observations).every(validObservation) ||
          !Array.isArray(saved.history) || saved.history.length > limit ||
          !saved.history.length || !saved.report || saved.history[0]?.generatedAt !== saved.report.generatedAt ||
          saved.history.some((row, i) => !frontierDigest.instant(row?.generatedAt) || !Array.isArray(row.ids) ||
            (i && Date.parse(row.generatedAt) >= Date.parse(saved.history[i-1].generatedAt)) ||
            !row.ids.length || new Set(row.ids).size !== row.ids.length ||
            !row.ids.every(id => sourceIds.includes(id)) || !row.counts ||
            (row.checks !== undefined && (!Array.isArray(row.checks) || row.checks.some(c => !sourceIds.includes(c?.id)))) ||
            (row.leads !== undefined && (!Array.isArray(row.leads) || row.leads.some(l => !sourceIds.includes(l?.sourceId))))) ||
          !Array.isArray(saved.report.sources) || !saved.report.sources.every(s => validCheck(s, s?.id)) ||
          categories.some(key => !Array.isArray(saved.report[key]) || !saved.report[key].every(validItem)) ||
          (saved.arxiv && (!Array.isArray(saved.arxiv.papers) || !frontierDigest.instant(saved.arxiv.checkedAt)))) {
        throw new Error('invalid-frontier-file');
      }
      return saved;
    } catch (err) {
      if (err.code === 'ENOENT') return empty();
      throw new Error('frontier-unreadable');
    }
  }
  async function write(data, destination = file) {
    const tmp = join(dir, '.' + randomUUID() + '.tmp');
    try {
      const payload = JSON.stringify(data) + '\n';
      if (Buffer.byteLength(payload) > maxBytes) throw new Error('frontier-too-large');
      await writeFile(tmp, payload, { flag: 'wx', mode: 0o600, flush: true });
      await rename(tmp, destination);
    } finally { await unlink(tmp).catch(() => {}); }
  }
  // Discovery and individual-paper queries share one cooldown across ports.
  // Store the last request time only. No paper ID goes into the throttle file.
  async function arxivSlot(time) {
    const info = await lstat(stamp).catch(err => { if (err.code !== 'ENOENT') throw err; });
    if (info) {
      if (!info.isFile() || info.size > 64) throw new Error('frontier-unreadable');
      const value = Number(await readFile(stamp, 'utf8'));
      if (!Number.isSafeInteger(value)) throw new Error('frontier-unreadable');
      if (time - value < 4000) throw new Error('frontier-cooldown');
    }
    await write(time, stamp);
  }
  async function handle(body) {
    const keys = ['op', 'ids', 'lang'];
    if (body?.op === 'digest') keys.push('since', 'until');
    if (!['check', 'latest', 'papers', 'digest'].includes(body?.op) || Object.keys(body).some(k => !keys.includes(k))) {
      throw new Error('invalid-frontier-operation');
    }
    if (body.op === 'latest') return { ok: true, ...await read() };
    const lang = locale.requireLocale(body.lang ?? locale.DEFAULT_LOCALE);
    const papers = body.op === 'papers';
    if (papers && !validPaperIds(body.ids)) throw new Error('invalid-paper-selection');
    // Discovery and specific-ID checks share the same single connection
    // and cooldown. Never put personal selections in the common cache.
    const ids = papers ? ['arxiv'] : body.ids === undefined ? sourceIds : body.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > sourceIds.length || new Set(ids).size !== ids.length ||
        ids.some(id => !sourceIds.includes(id))) throw new Error('invalid-source-selection');
    if (body.op === 'digest') {
      const selected = sources.filter(source => ids.includes(source.id));
      const result = frontierDigest.digest((await read()).history, selected, body);
      return { ok: true, ...result };
    }
    await mkdir(dir, { recursive: true, mode: 0o700 });
    if (!(await lstat(dir)).isDirectory()) throw new Error('invalid-frontier-directory');
    // Reject overlapping requests before either starts network work. Taking
    // a lock only when writing would still allow two stale baselines.
    return withStoreLock(join(dir, '.checking'), 'frontier', async () => {
      const time = now();
      if (papers) {
        await arxivSlot(time);
        return checkPapers({ ids: body.ids, fetchImpl, now: new Date(time), lang });
      }
      const saved = await read();
      if ((saved.report && Date.parse(saved.report.generatedAt) >= time) ||
          ids.some(id => time - Date.parse(saved.observations[id]?.latest.checkedAt) < 4000)) {
        throw new Error('frontier-cooldown');
      }
      if (ids.includes('arxiv')) await arxivSlot(time);
      const baseline = {};
      for (const id of sourceIds) {
        const prior = saved.observations[id]?.lastSuccess;
        if (prior) baseline[id] = { hash: prior.fingerprint, checkedAt: prior.checkedAt };
      }
      const report = await runResearchUpdate({ only: ids, baseline, timeout: 11000, lang, fetchImpl, now: new Date(time) });
      saved.report = report;
      if (report.papers) saved.arxiv = { checkedAt: report.generatedAt, papers: report.papers };
      for (const entry of report.sources) {
        const { id } = entry;
        const previous = saved.observations[id];
        const items = [];
        for (const bucket of categories) {
          for (const item of report[bucket].filter(v => v.sourceId === id)) items.push({ ...item, bucket });
        }
        saved.observations[id] = {
          latest: entry, lastSuccess: entry.ok ? entry : previous?.lastSuccess || null,
          language: report.language, snapshotAsOf: report.snapshotAsOf, items
        };
      }
      const { generatedAt, counts, snapshotAsOf } = report;
      // Keep only the observations needed to reconstruct the change log.
      // Older files have counts and IDs only. Never backfill their statuses.
      const checks = report.sources.map(({ id, ok, comparison, fingerprint, observed, observedDate, previousCheckedAt, found }) =>
        ({ id, ok, comparison, fingerprint, observed, observedDate, previousCheckedAt, found }));
      saved.history.unshift({ generatedAt, counts, snapshotAsOf, ids: report.sources.map(s => s.id), checks, leads: leadsFor(report) });
      saved.history.length = Math.min(limit, saved.history.length);
      try { await write(saved); }
      catch { return { ok: true, ...saved, warning: 'frontier-not-saved' }; }
      return { ok: true, ...saved };
    }, { wait: false });
  }
  return { handle };
}
