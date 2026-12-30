/* 研究墙更新：内置快照、页面内主动联网（仅允许 CORS 的来源）、导入更新文件、AI 结构化结果。
 * 新条目只进入“待核对”，不混进正式档案；来源失败时保留旧内容并写明失败。 */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;

  const FOLLOWED_KEY = 'rh-research-followed-topics-v1';
  const LAST_VISIT_KEY = 'rh-research-last-visit-v1';
  const PENDING_KEY = 'rh-research-pending-v1';
  const REVIEW_STATES = ['pending', 'shelved', 'noted'];
  const TYPES = ['new-paper', 'new-proof', 'external-check', 'data-update', 'revision', 'retraction'];
  const RELEVANCE = ['direct', 'related', 'mentioned'];
  const EVIDENCE = ['author-declaration', 'preprint', 'formal-proof', 'external-check', 'published', 'project-run', 'project-not-run'];

  function nowISO() { return new Date().toISOString(); }
  function today() { return new Date().toISOString().slice(0, 10); }
  const clip = (s, n) => String(s ?? '').slice(0, n);
  const validDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s + 'T00:00:00Z')) &&
    new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;

  function normalizeCandidate(raw, origin = 'import') {
    if (!raw || typeof raw !== 'object') throw new Error(uiText('dashboard.update.invalid'));
    const oneLine = clip(raw.oneLine || raw.summary || raw.title || '', 600).trim();
    if (!oneLine) throw new Error(uiText('dashboard.update.missing'));
    const type = TYPES.includes(raw.type) ? raw.type : null;
    const relevance = RELEVANCE.includes(raw.relevance) ? raw.relevance : 'related';
    const evidenceStatus = Array.isArray(raw.evidenceStatus) ? raw.evidenceStatus.filter(s => EVIDENCE.includes(s)) : [];
    // Imported notes may not supply a date or evidence class. Never infer
    // a publication, a result, or a retraction from a missing field.
    const date = validDate(raw.date) ? raw.date : null;
    const sourceUrl = typeof raw.sourceUrl === 'string' && /^https?:\/\//.test(raw.sourceUrl) ? clip(raw.sourceUrl, 500) : (typeof raw.url === 'string' && /^https?:\/\//.test(raw.url) ? clip(raw.url, 500) : '');
    const sourceTitle = clip(raw.sourceTitle || raw.source || raw.venue || '', 200);
    const title = clip(raw.title || oneLine, 440);
    const why = clip(raw.why || raw.whyWorth || raw.reason || '', 800);
    const sourceId = typeof raw.sourceId === 'string' ? clip(raw.sourceId, 64) : '';
    const version = clip(raw.version || '', 80);
    const bucket = ['added', 'modified', 'stale'].includes(raw._status || raw.bucket) ? raw._status || raw.bucket : null;
    const checkedAt = typeof raw.checkedAt === 'string' && Number.isFinite(Date.parse(raw.checkedAt)) ? raw.checkedAt : null;
    const authors = Array.isArray(raw.authors) ? raw.authors.slice(0, 8).map(x => clip(x, 120)) : [];
    const archiveId = typeof raw.archiveId === 'string' && /^archive:[a-z0-9-]+$/.test(raw.archiveId) ? raw.archiveId : null;
    const key = raw.key ? clip(raw.key, 800) : [sourceUrl || title, date, oneLine.slice(0, 80)].join('|');
    return { id: 'pending:' + Math.abs(hashString(key)).toString(36) + '-' + (date || 'undated'),
      key, title, oneLine, why, type, relevance, date, evidenceStatus, sourceTitle, sourceUrl, sourceId, archiveId, origin,
      version, bucket, checkedAt, authors, assumptionCue: raw.assumptionCue === true, addedAt: nowISO(), reviewStatus: 'pending' };
  }
  function hashString(s) { let h = 0; for (let i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; } return h; }

  function createUpdater({ archives, storage = null, notify = null, fetchImpl = null } = {}) {
    let persistent = Boolean(storage);
    let followed = new Set(), lastVisit = null, pending = [], lastCheck = null;
    // A visit must not replace a different tab's follows or reviews. Refresh
    // only changed slices and write only the one the user just touched.
    const listeners = new Set(), cache = new Map();
    function sync() {
      if (!persistent) return false;
      let changed = false;
      try {
        for (const key of [FOLLOWED_KEY, LAST_VISIT_KEY, PENDING_KEY]) {
          const text = storage.getItem(key);
          if (cache.get(key) === text) continue;
          if (key === LAST_VISIT_KEY) lastVisit = text && Number.isFinite(Date.parse(text)) ? text : null;
          else {
            const list = text == null ? [] : JSON.parse(text);
            if (!Array.isArray(list)) throw new Error('invalid-list');
            if (key === FOLLOWED_KEY) {
              if (!list.every(x => typeof x === 'string')) throw new Error('invalid-follow');
              followed = new Set(list);
            } else {
              if (!list.every(x => typeof x?.oneLine === 'string' && typeof x.id === 'string' && REVIEW_STATES.includes(x.reviewStatus)) ||
                  new Set(list.map(x => x.id)).size !== list.length) throw new Error('invalid-review');
              pending = list;
            }
          }
          cache.set(key, text);
          changed = true;
        }
      } catch { persistent = false; return true; }
      return changed;
    }
    sync();
    function save(key = PENDING_KEY) {
      if (!persistent) return false;
      try {
        const text = key === FOLLOWED_KEY ? JSON.stringify([...followed]) : key === LAST_VISIT_KEY ? lastVisit : JSON.stringify(pending);
        storage.setItem(key, text);
        cache.set(key, text);
        return true;
      } catch { persistent = false; notify?.(uiText('dashboard.update.storage')); return false; }
    }
    function emit() { for (const fn of [...listeners]) { try { fn(); } catch {} } }

    function newSinceLastVisit() {
      if (!archives) return [];
      if (!lastVisit) return [];
      return archives.updates.filter(u => Date.parse(u.collectedAt || u.date) > Date.parse(lastVisit));
    }
    function markVisited() { sync(); lastVisit = nowISO(); save(LAST_VISIT_KEY); emit(); }
    function toggleFollow(topicId, next = !followed.has(topicId)) {
      sync();
      if (next) followed.add(topicId); else followed.delete(topicId);
      save(FOLLOWED_KEY); emit();
    }
    function isFollowed(topicId) { return followed.has(topicId); }
    function followedTopics() { return [...followed]; }
    function addPending(raw, origin, batch = false) {
      if (!batch) sync();
      let item;
      try { item = normalizeCandidate(raw, origin); } catch (e) { return { ok: false, error: e.message }; }
      if (pending.some(p => p.key === item.key) || (archives && archives.updates.some(u => u.id === item.id))) return { ok: false, error: uiText('dashboard.update.duplicate'), duplicate: true };
      const baseId = item.id;
      for (let n = 1; pending.some(p => p.id === item.id); n++) item.id = baseId + '-' + n;
      pending.unshift(item);
      if (!batch) { save(); emit(); }
      return { ok: true, item };
    }
    function setReview(id, status, expected = pending.find(p => p.id === id)) {
      sync();
      const item = pending.find(p => p.id === id);
      if (!item || !REVIEW_STATES.includes(status) || expected?.key !== item.key ||
          (item.reviewStatus !== status && item.reviewStatus !== expected?.reviewStatus)) return false;
      item.reviewStatus = status;
      item.reviewedAt = status === 'pending' ? null : nowISO();
      save(); emit(); return true;
    }
    function removePending(id) {
      const expected = pending.find(p => p.id === id);
      sync();
      const i = pending.findIndex(p => p.id === id);
      if (i < 0 || JSON.stringify(expected) !== JSON.stringify(pending[i])) return false;
      pending.splice(i, 1); save(); emit(); return true;
    }
    function importUpdateFile(text, { origin = 'file' } = {}) {
      const raw = String(text || '');
      if (raw.length > 512 * 1024) return { ok: false, error: uiText('dashboard.update.size') };
      let obj;
      try { obj = JSON.parse(raw); } catch (e) { return { ok: false, error: uiText('dashboard.update.json') + e.message }; }
      let list = [];
      if (Array.isArray(obj)) list = obj;
      else if (obj && typeof obj === 'object') {
        const buckets = ['added', 'modified', 'stale'];
        if (buckets.some(k => Object.hasOwn(obj, k))) {
          if (buckets.some(k => Object.hasOwn(obj, k) && !Array.isArray(obj[k]))) return { ok: false, error: uiText('dashboard.update.array') };
          for (const k of buckets) for (const value of obj[k] || []) {
            // Network failures are listed on the source desk. They are not research leads.
            if (k === 'stale' && String(value?.key || '').startsWith('stale:failed:')) continue;
            list.push(value && typeof value === 'object' ? { ...value, _status: k, checkedAt:
              value.checkedAt || value.carriedFrom || obj.generatedAt } : null);
          }
        } else if (Array.isArray(obj.pending)) list = obj.pending;
        else if (Array.isArray(obj.updates)) list = obj.updates;
        else if (Array.isArray(obj.shots)) return { ok: false, error: uiText('dashboard.update.storyboard') };
        else return { ok: false, error: uiText('dashboard.update.array') };
      } else return { ok: false, error: uiText('dashboard.update.object') };
      if (list.length > 200) return { ok: false, error: uiText('dashboard.update.limit') };
      sync();
      let added = 0, duplicates = 0; const errors = [];
      for (const entry of list) {
        if (!entry || typeof entry !== 'object') { errors.push(uiText('dashboard.update.skip')); continue; }
        const r = addPending({ ...entry, oneLine: entry.oneLine || entry.summary || (entry._status === 'stale' && (entry.title || entry.id)
          ? uiText('dashboard.update.stale') + (entry.title || entry.id) : entry.title) }, origin, true);
        if (r.ok) added++; else if (r.duplicate) duplicates++; else errors.push(r.error);
      }
      if (added) { save(); emit(); }
      return { ok: true, added, duplicates, errors: errors.slice(0, 8), total: list.length };
    }
    function frontierTaskPrompt() {
      const asOf = archives?.snapshot?.asOf || today();
      return [
        uiText('dashboard.update.task'),
        uiText('dashboard.update.asOf', asOf, asOf),
        uiText('dashboard.update.arxiv'),
        uiText('dashboard.update.openai'),
        uiText('dashboard.update.lean'),
        uiText('dashboard.update.mit'),
        uiText('dashboard.update.clay'),
        uiText('dashboard.update.evidence'),
        uiText('dashboard.update.honesty'),
        uiText('dashboard.update.format')
      ].join('\n');
    }

    async function checkGitHub() {
      const doFetch = fetchImpl || (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
      const asOf = archives?.snapshot?.asOf || today();
      const result = { checkedAt: nowISO(), sources: [], added: 0, duplicates: 0, errors: [] };
      if (!doFetch) { result.sources.push({ id: 'github-openai-math', ok: false, error: uiText('dashboard.update.noFetch') }); lastCheck = result; emit(); return result; }
      const checks = [
        {
          id: 'github-openai-math', label: 'OpenAI/math · lean/docs', url: 'https://api.github.com/repos/openai/math/commits?path=lean/docs&per_page=5',
          handle: async json => {
            if (!Array.isArray(json)) throw new Error(uiText('dashboard.update.github'));
            const latest = json[0]; if (!latest) return [];
            const date = (latest.commit?.committer?.date || latest.commit?.author?.date || '').slice(0, 10);
            const sha = latest.sha || '';
            const known = new Set((archives?.sources || []).map(s => (s.version || '').match(/[a-f0-9]{40}/)?.[0]).filter(Boolean));
            if (date && date > asOf && sha && !known.has(sha)) return [{ title: uiText('dashboard.update.docs', date), oneLine: uiText('dashboard.update.docsCommit', date, sha.slice(0, 10)), why: uiText('dashboard.update.review'), type: 'revision', relevance: 'related', date, evidenceStatus: ['author-declaration'], sourceTitle: uiText('dashboard.update.revisionLabel', 'OpenAI/math lean/docs', sha.slice(0, 10)), sourceUrl: latest.html_url || ('https://github.com/openai/math/commit/' + sha), key: 'oai-lean-docs:' + sha }];
            return [];
          }
        },
        {
          id: 'github-lsernau-grh-lean', label: uiText('dashboard.update.repo'), url: 'https://api.github.com/repos/lsernau/grh-lean/commits?per_page=1',
          handle: async json => {
            if (!Array.isArray(json) || !json[0]) return [];
            const latest = json[0], date = (latest.commit?.committer?.date || '').slice(0, 10), sha = latest.sha || '';
            if (date > asOf && sha && !sha.startsWith('72fead10')) return [{ title: uiText('dashboard.update.commit', date), oneLine: uiText('dashboard.update.shortCommit', date, sha.slice(0, 10)), why: uiText('dashboard.update.checkMIT'), type: 'revision', relevance: 'related', date, evidenceStatus: [], sourceTitle: uiText('dashboard.update.revisionLabel', 'lsernau/grh-lean', sha.slice(0, 10)), sourceUrl: latest.html_url || ('https://github.com/lsernau/grh-lean/commit/' + sha), key: 'lsernau-grh:' + sha }];
            return [];
          }
        }
      ];
      for (const c of checks) {
        try {
          const res = await doFetch(c.url, { headers: { Accept: 'application/vnd.github+json' } });
          if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : uiText('dashboard.update.noResponse')));
          const json = await res.json();
          const items = await c.handle(json);
          let added = 0, duplicates = 0;
          for (const it of items) { const r = addPending(it, 'github'); if (r.ok) { added++; result.added++; } else if (r.duplicate) { duplicates++; result.duplicates++; } else result.errors.push(r.error); }
          result.sources.push({ id: c.id, label: c.label, ok: true, error: '', found: items.length, added, duplicates });
        } catch (e) {
          result.sources.push({ id: c.id, label: c.label, ok: false, error: String(e && e.message || e), found: 0, added: 0, duplicates: 0 });
          result.errors.push(uiText('common.entry', c.label, String(e && e.message || e)));
        }
      }
      result.sources.push({ id: 'arxiv-api', label: 'arXiv API', ok: false, error: uiText('dashboard.update.cors'), expected: true });
      result.sources.push({ id: 'mit-clay-pages', label: uiText('dashboard.update.pages'), ok: false, error: uiText('dashboard.update.manual'), expected: true });
      lastCheck = result; emit(); return result;
    }

    return Object.freeze({
      newSinceLastVisit, markVisited, toggleFollow, isFollowed, followedTopics, sync,
      observes: key => key === null || [FOLLOWED_KEY, LAST_VISIT_KEY, PENDING_KEY].includes(key),
      addPending, removePending, importUpdateFile, frontierTaskPrompt, checkGitHub,
      pending: () => pending.filter(p => p.reviewStatus === 'pending'),
      reviewed: () => pending.filter(p => p.reviewStatus !== 'pending'), setReview,
      lastCheck: () => lastCheck, lastVisit: () => lastVisit,
      isPersistent: () => persistent, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
      exportPending: () => JSON.stringify({ exportedAt: nowISO(), pending: pending.filter(p => p.reviewStatus === 'pending') }, null, 2) + '\n'
    });
  }

  const api = Object.freeze({ createUpdater, normalizeCandidate, TYPES, RELEVANCE, EVIDENCE });
  if (typeof window !== 'undefined') window.ResearchUpdate = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchUpdate = api;
})();
