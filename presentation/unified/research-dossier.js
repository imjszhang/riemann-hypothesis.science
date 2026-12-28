/* 书桌：我的资料夹。默认只存本机；存储不可用时退化为内存但仍可使用和导出。
 * 每项保留来源、参数、时间和证据状态；档案新版本只在旧条目旁提示，不静默替换。 */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;

  const STORAGE_KEY = 'rh-research-dossier-v1';
  const QUESTION_KEY = 'rh-research-question-v1';

  function uid() { return 'd-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }
  function nowISO() { return new Date().toISOString(); }

  function createDossier({ storage = null, notify = null } = {}) {
    let persistent = Boolean(storage);
    let items = [], question = '', lastError = '';
    try {
      const raw = storage && storage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.items)) items = parsed.items.filter(x => x && typeof x === 'object' && typeof x.title === 'string');
        if (typeof parsed.question === 'string') question = parsed.question;
      }
      const q = storage && storage.getItem(QUESTION_KEY);
      if (q && !question) question = q;
    } catch { persistent = false; items = []; question = ''; lastError = 'storage-read-failed'; }
    const listeners = new Set();
    function save() {
      if (!persistent) return false;
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, savedAt: nowISO(), items }));
        storage.setItem(QUESTION_KEY, question);
        return true;
      } catch (e) { persistent = false; lastError = 'storage-write-failed'; notify && notify(uiText('dashboard.dossier.noStorage')); return false; }
    }
    function emit() { for (const fn of [...listeners]) { try { fn(); } catch {} } }
    function add(item) {
      if (!item || typeof item !== 'object') return null;
      const entry = {
        id: uid(), type: item.type || 'note', title: String(item.title || uiText('dashboard.dossier.untitled')).slice(0, 200),
        source: String(item.source || ''), params: item.params || null, summary: String(item.summary || '').slice(0, 4000),
        evidenceStatus: Array.isArray(item.evidenceStatus) ? item.evidenceStatus.slice(0, 10).map(String) : [],
        archiveId: item.archiveId || null, archiveVersion: item.archiveVersion || null,
        note: String(item.note || ''), data: item.data === undefined ? null : item.data,
        createdAt: nowISO()
      };
      // avoid exact duplicate of same title+source+params+archive
      const sig = JSON.stringify([entry.type, entry.title, entry.source, entry.params, entry.archiveId]);
      const existing = items.find(x => JSON.stringify([x.type, x.title, x.source, x.params, x.archiveId]) === sig);
      if (existing) return existing;
      items.unshift(entry); save(); emit(); return entry;
    }
    function remove(id) { const i = items.findIndex(x => x.id === id); if (i < 0) return false; items.splice(i, 1); save(); emit(); return true; }
    function patch(id, p) { const it = items.find(x => x.id === id); if (!it) return false; Object.assign(it, p); save(); emit(); return true; }
    function clear() { items = []; question = ''; save(); emit(); return true; }
    function setQuestion(text) { question = String(text || ''); save(); emit(); }
    function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

    function changes(archives) {
      if (!archives) return [];
      const out = [];
      for (const it of items) {
        if (!it.archiveId) continue;
        const a = archives.archive(it.archiveId);
        if (!a) continue;
        if (!it.archiveVersion || it.archiveVersion !== a.version) out.push({ item: it, archive: a, from: it.archiveVersion || uiText('dashboard.dossier.none'), to: a.version });
      }
      return out;
    }
    function markCurrent(id, archives) {
      const it = items.find(x => x.id === id); if (!it || !it.archiveId || !archives) return false;
      const a = archives.archive(it.archiveId); if (!a) return false;
      it.archiveVersion = a.version; save(); emit(); return true;
    }

    function exportJSON() {
      return JSON.stringify({ schemaVersion: 1, exportedAt: nowISO(), question, items }, null, 2) + '\n';
    }
    function exportMarkdown() {
      const lines = [uiText('dashboard.dossier.heading'), '', uiText('dashboard.dossier.exported', nowISO()), ''];
      if (question.trim()) lines.push(uiText('dashboard.dossier.question'), '', question.trim(), '');
      lines.push(uiText('dashboard.dossier.items', items.length), '');
      if (!items.length) lines.push(uiText('dashboard.dossier.empty'), '');
      for (const it of items) {
        lines.push(`### ${it.title}`, '');
        lines.push(uiText('dashboard.dossier.type', it.type));
        if (it.source) lines.push(uiText('dashboard.dossier.source', it.source));
        if (it.archiveId) lines.push(uiText('dashboard.dossier.file', it.archiveId, it.archiveVersion || uiText('dashboard.dossier.unknown')));
        if (it.params) lines.push(uiText('dashboard.dossier.params', JSON.stringify(it.params)));
        if (it.evidenceStatus && it.evidenceStatus.length) lines.push(uiText('dashboard.dossier.evidence', it.evidenceStatus.join(uiText('common.listSeparator'))));
        lines.push(uiText('dashboard.dossier.date', it.createdAt));
        if (it.summary) lines.push('', it.summary);
        if (it.note) lines.push('', uiText('dashboard.dossier.notes') + it.note);
        if (it.data !== null && it.data !== undefined) lines.push('', '```json', JSON.stringify(it.data).slice(0, 4000), '```');
        lines.push('');
      }
      return lines.join('\n');
    }
    function exportData() {
      // Export just the research data for reuse.
      return JSON.stringify({ exportedAt: nowISO(), question, data: items.filter(x => x.data !== null && x.data !== undefined).map(x => ({ title: x.title, source: x.source, params: x.params, createdAt: x.createdAt, data: x.data })) }, null, 2) + '\n';
    }

    function generateBrief(archives, { extraQuestions = '', edited = null } = {}) {
      if (typeof edited === 'string' && edited.trim()) return edited;
      const lines = [uiText('dashboard.dossier.brief'), ''];
      lines.push(uiText('dashboard.dossier.question'), '', question.trim() || uiText('dashboard.dossier.ask'), '');
      lines.push(uiText('dashboard.dossier.selected'), '');
      if (!items.length) lines.push(uiText('dashboard.dossier.add'), '');
      for (const it of items) {
        lines.push('- ' + uiText('common.detail', `**${it.title}**`,
          it.type + (it.archiveId ? uiText('dashboard.dossier.version', it.archiveId, it.archiveVersion || uiText('dashboard.dossier.unknown')) : '')));
        if (it.source) lines.push(uiText('dashboard.dossier.cite', it.source));
        if (it.params) lines.push(uiText('dashboard.dossier.values', JSON.stringify(it.params)));
        if (it.evidenceStatus && it.evidenceStatus.length) lines.push(uiText('dashboard.dossier.status', it.evidenceStatus.join(uiText('common.listSeparator'))));
        if (it.summary) lines.push(uiText('dashboard.dossier.summary', it.summary));
        if (it.note) lines.push(uiText('dashboard.dossier.personal', it.note));
        lines.push(uiText('dashboard.dossier.time', it.createdAt));
      }
      lines.push('', uiText('dashboard.dossier.results'), '');
      const results = items.filter(x => x.type === 'result' || x.type === 'chart');
      if (!results.length) lines.push(uiText('dashboard.dossier.noResults'), '');
      for (const r of results) { lines.push(`- ${uiText('common.entry', r.title, r.summary)}${r.params ? uiText('dashboard.dossier.conditions', JSON.stringify(r.params)) : ''}`); }
      lines.push('', uiText('dashboard.dossier.questions'), '');
      const pending = [];
      for (const it of items) {
        if (!it.archiveId || !archives) continue;
        const a = archives.archive(it.archiveId);
        if (a && a.interpretations && a.interpretations.structure) for (const u of a.interpretations.structure.unverified || []) pending.push(uiText('common.entry', a.title, u));
      }
      const uniq = [...new Set(pending)].slice(0, 12);
      if (uniq.length) uniq.forEach(u => lines.push('- ' + u)); else lines.push(uiText('dashboard.dossier.addQuestions'));
      if (extraQuestions.trim()) lines.push('', extraQuestions.trim());
      lines.push('', uiText('dashboard.dossier.limits'), '');
      lines.push(uiText('dashboard.dossier.line'));
      lines.push(uiText('dashboard.dossier.partial'));
      lines.push(uiText('dashboard.dossier.extended'));
      lines.push(uiText('dashboard.dossier.separate'));
      lines.push(uiText('dashboard.dossier.notRun'));
      lines.push(uiText('dashboard.dossier.instruction'));
      lines.push('');
      return lines.join('\n');
    }

    return Object.freeze({
      add, remove, patch, clear, setQuestion, subscribe, changes, markCurrent,
      exportJSON, exportMarkdown, exportData, generateBrief,
      list: () => items.slice(), getQuestion: () => question,
      isPersistent: () => persistent, lastError: () => lastError,
      count: () => items.length
    });
  }

  const api = Object.freeze({ createDossier, STORAGE_KEY, QUESTION_KEY });
  if (typeof window !== 'undefined') window.ResearchDossier = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchDossier = api;
})();
