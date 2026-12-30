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
    const listeners = new Set();
    let lastRaw, legacyQuestion = '';
    // Read again before a write. Separate tabs may have added a chart,
    // edited an annotation or removed a note while this editor was open.
    // A malformed or newer store must never be replaced with an empty list.
    function sync() {
      if (!persistent) return false;
      try {
        const raw = storage.getItem(STORAGE_KEY);
        const q = storage.getItem(QUESTION_KEY);
        const changed = raw !== lastRaw;
        if (changed) {
          const data = raw == null ? { items: [] } : JSON.parse(raw);
          if (!Array.isArray(data?.items) || (data.schemaVersion != null && data.schemaVersion !== 1) ||
              !data.items.every(x => x && typeof x.id === 'string' && typeof x.title === 'string') ||
              new Set(data.items.map(x => x.id)).size !== data.items.length) throw new Error('invalid-dossier');
          items = data.items;
          legacyQuestion = typeof data.question === 'string' ? data.question : '';
          lastRaw = raw;
        }
        const previous = question;
        question = q ?? legacyQuestion;
        return changed || previous !== question;
      } catch {
        persistent = false;
        lastError = 'storage-read-failed';
        return true;
      }
    }
    sync();
    function save(part = 'items') {
      if (!persistent) return false;
      lastError = '';
      try {
        if (part !== 'items' || legacyQuestion) storage.setItem(QUESTION_KEY, question);
        if (part !== 'question') {
          const raw = JSON.stringify({ schemaVersion: 1, savedAt: nowISO(), items });
          storage.setItem(STORAGE_KEY, raw);
          lastRaw = raw;
          legacyQuestion = '';
        }
        return true;
      } catch { persistent = false; lastError = 'storage-write-failed'; notify?.(uiText('dashboard.dossier.noStorage')); return false; }
    }
    function emit() { for (const fn of [...listeners]) { try { fn(); } catch {} } }
    function add(item) {
      if (!item || typeof item !== 'object') return null;
      sync();
      const entry = {
        id: uid(), type: item.type || 'note', title: String(item.title || uiText('dashboard.dossier.untitled')).slice(0, 200),
        source: String(item.source || ''), params: item.params || null, summary: String(item.summary || '').slice(0, 4000),
        evidenceStatus: Array.isArray(item.evidenceStatus) ? item.evidenceStatus.slice(0, 10).map(String) : [],
        archiveId: item.archiveId || null, archiveVersion: item.archiveVersion || null,
        note: String(item.note || ''), data: item.data === undefined ? null : item.data,
        createdAt: nowISO()
      };
      // Two observations may yield the same command. Preserve their distinct
      // sampling locations, archive editions and changed replies.
      const signature = x => JSON.stringify([x.type, x.title, x.source, x.params, x.archiveId, x.archiveVersion,
        x.type === 'plan' ? x.data?.observation?.params : null,
        x.type === 'response' ? x.data?.card : null,
        x.type === 'route' ? x.data?.route : null,
        x.type === 'lead' ? x.data?.digest?.rows : null]);
      const sig = signature(entry);
      const existing = items.find(x => x.type === entry.type && signature(x) === sig);
      if (existing) return existing;
      items.unshift(entry); save(); emit(); return entry;
    }
    const find = id => items.find(x => x.id === id);
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    function remove(id, expected = find(id)) {
      sync();
      const i = items.findIndex(x => x.id === id);
      if (i < 0 || !same(expected, items[i])) return false;
      items.splice(i, 1); save(); emit(); return true;
    }
    function restore(entry, index = 0) {
      sync();
      if (!entry || typeof entry.id !== 'string' || items.some(item => item.id === entry.id)) return false;
      items.splice(Math.max(0, index), 0, entry);
      save(); emit(); return true;
    }
    function patch(id, p, expected = find(id)) {
      if (!expected || expected.id !== id) return false;
      sync();
      const it = find(id);
      const conflict = !it || Object.keys(p).some(k => k !== 'updatedAt' &&
        !same(it[k], expected[k]) && !same(it[k], p[k]));
      // Keep the newer entry under its existing ID (including any folder
      // references). Preserve the reader's version as a separate copy.
      if (conflict) items.unshift({ ...expected, ...p, id: uid(), copyOf: id, copiedAt: nowISO() });
      else items[items.indexOf(it)] = { ...it, ...p };
      save();
      if (conflict && persistent) lastError = 'separate-copy';
      emit(); return true;
    }
    function clear() {
      if (sync()) return false;
      items = []; question = ''; save('all'); emit(); return true;
    }
    function setQuestion(text, expected = question) {
      const next = String(text || '');
      sync();
      if (expected !== question && next !== question) return false;
      question = next; save('question'); emit(); return true;
    }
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
      return patch(id, { archiveVersion: a.version }, it);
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
        if (it.annotation) lines.push('', uiText('building.comment'), '', it.annotation);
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
      add, remove, restore, patch, clear, setQuestion, subscribe, changes, markCurrent, sync,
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
