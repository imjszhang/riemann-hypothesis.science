/* The browser and the local Agent compare the same retained observations.
 * Intervals are (since, until]. A successful fingerprint at or before since
 * supplies the starting point, including for a stream of partial checks.
 * Never infer success from an ID in an old counts-only batch. */
(function () {
  'use strict';
  function instant(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value)) return false;
    const at = new Date(value);
    return Number.isFinite(+at) && at.toISOString().slice(0, 19) === value.slice(0, 19);
  }
  const hex = (value, size) => typeof value === 'string' && value.length === size && /^[a-f0-9]+$/i.test(value)
    ? value.toLowerCase() : null;
  function compareUrl(url, before, after) {
    const from = hex(before, 40), to = hex(after, 40);
    const repo = url?.match(/^https:\/\/api\.github\.com\/repos\/([\w.-]+\/[\w.-]+)\/commits(?:\?|$)/);
    return from && to && from !== to && repo ? 'https://github.com/' + repo[1] + '/compare/' + from + '...' + to : '';
  }
  function read(batch, id) {
    const at = batch.generatedAt, check = batch.checks?.find(row => row.id === id);
    if (!check && !batch.ids.includes(id)) return null;
    const fingerprint = check?.ok === true && hex(check.fingerprint, 64);
    if (!fingerprint) return { at, status: check?.ok === false ? 'failed' : 'unknown' };
    return { at, status: 'ok', fingerprint, revision: hex(check.observed, 40) };
  }
  function summarize(source, before, within) {
    const { id, url } = source;
    let baseline = null;
    for (const batch of before) {
      const value = read(batch, id);
      if (value?.status === 'ok') baseline = value;
    }
    const readings = within.map(batch => read(batch, id)).filter(Boolean);
    const changes = [];
    let first = baseline, last = baseline;
    for (const item of readings) {
      if (item.status !== 'ok') continue;
      if (last && item.fingerprint !== last.fingerprint) {
        changes.push({ from: last.at, to: item.at, compare: compareUrl(url, last.revision, item.revision) || null });
      }
      first ??= item;
      last = item;
    }
    const successes = readings.filter(r => r.status === 'ok').length;
    const failures = readings.filter(r => r.status === 'failed').length;
    return {
      id, url, baseline, readings, changes, successes, failures,
      unknown: readings.length - successes - failures,
      latest: readings.at(-1)?.status || 'missing',
      lastSuccessAt: last?.at || null,
      change: changes.length ? (first.fingerprint === last.fingerprint ? 'returned' : 'changed')
        : !successes ? 'unknown' : !baseline && successes === 1 ? 'initial' : 'unchanged'
    };
  }
  function candidates(within, sources) {
    const unique = new Map();
    for (const batch of within) for (const item of batch.leads || []) {
      const source = sources.find(s => s.id === item?.sourceId);
      if (!source || typeof item.key !== 'string' || !item.title || item.key.startsWith('stale:failed:')) continue;
      const id = source.id + '/' + item.key;
      const times = unique.get(id)?.observedAt || [];
      const url = item.sourceUrl;
      const repo = source.url.match(/^https:\/\/api\.github\.com\/repos\/([\w.-]+\/[\w.-]+)\/commits/);
      const commit = repo && url?.startsWith('https://github.com/' + repo[1] + '/commit/') && hex(url.split('/').at(-1), 40);
      const paper = source.id === 'arxiv' && /^https:\/\/arxiv\.org\/abs\/\d{4}\.\d{4,5}(v\d+)?$/.test(url);
      unique.set(id, {
        key: item.key, sourceId: source.id, title: item.title, sourceUrl: commit || paper ? url : source.url,
        date: item.date, version: item.version, bucket: item.bucket, assumptionCue: item.assumptionCue === true,
        observedAt: [...times, batch.generatedAt]
      });
    }
    return [...unique.values()].sort((a,b) => b.observedAt.at(-1).localeCompare(a.observedAt.at(-1)));
  }
  function digest(history, sources, { since, until } = {}) {
    const sorted = [...history].sort((a,b) => Date.parse(a.generatedAt) - Date.parse(b.generatedAt));
    const times = sorted.map(row => row.generatedAt);
    if (times.some(at => !instant(at)) || new Set(times.map(Date.parse)).size !== times.length) {
      throw new Error('invalid-frontier-history');
    }
    const start = since === undefined ? -1 : times.indexOf(since);
    const end = until === undefined ? times.length - 1 : times.indexOf(until);
    if ((since !== undefined && (start < 0 || start >= end)) || (until !== undefined && end < 0)) {
      throw new Error('invalid-digest-range');
    }
    const before = sorted.slice(0, start + 1), within = sorted.slice(start + 1, end + 1);
    const rows = sources.map(source => summarize(source, before, within));
    const leads = candidates(within, sources);
    const count = fn => rows.filter(fn).length;
    return {
      since: since ?? null, until: times[end] || null, times, batches: within.length,
      counts: {
        sources: rows.length, leads: leads.length, changes: count(row => row.changes.length),
        successes: count(row => row.successes), latestFailed: count(row => row.latest === 'failed'),
        latestUnknown: count(row => row.latest === 'unknown'), skipped: count(row => row.latest === 'missing')
      },
      rows, leads
    };
  }
  const api = Object.freeze({ instant, compareUrl, digest });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.ClassroomDigest = api;
})();
