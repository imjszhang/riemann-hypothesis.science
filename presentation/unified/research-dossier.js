/* 书桌：我的资料夹。默认只存本机；存储不可用时退化为内存但仍可使用和导出。
 * 每项保留来源、参数、时间和证据状态；档案新版本只在旧条目旁提示，不静默替换。 */
(() => {
  'use strict';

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
      } catch (e) { persistent = false; lastError = 'storage-write-failed'; notify && notify('本机存储不可用：资料仍可使用和导出，但刷新后不会保留。'); return false; }
    }
    function emit() { for (const fn of [...listeners]) { try { fn(); } catch {} } }
    function add(item) {
      if (!item || typeof item !== 'object') return null;
      const entry = {
        id: uid(), type: item.type || 'note', title: String(item.title || '未命名资料').slice(0, 200),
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
        if (!it.archiveVersion || it.archiveVersion !== a.version) out.push({ item: it, archive: a, from: it.archiveVersion || '（未记录）', to: a.version });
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
      const lines = ['# 我的研究资料夹', '', `导出时间：${nowISO()}`, ''];
      if (question.trim()) lines.push('## 我的问题', '', question.trim(), '');
      lines.push(`## 资料（${items.length} 项）`, '');
      if (!items.length) lines.push('（空）', '');
      for (const it of items) {
        lines.push(`### ${it.title}`, '');
        lines.push(`- 类型：${it.type}`);
        if (it.source) lines.push(`- 来源：${it.source}`);
        if (it.archiveId) lines.push(`- 档案：${it.archiveId}（版本 ${it.archiveVersion || '未记录'}）`);
        if (it.params) lines.push(`- 参数：\`${JSON.stringify(it.params)}\``);
        if (it.evidenceStatus && it.evidenceStatus.length) lines.push(`- 证据状态：${it.evidenceStatus.join('、')}`);
        lines.push(`- 收录时间：${it.createdAt}`);
        if (it.summary) lines.push('', it.summary);
        if (it.note) lines.push('', '笔记：' + it.note);
        if (it.data !== null && it.data !== undefined) lines.push('', '```json', JSON.stringify(it.data).slice(0, 4000), '```');
        lines.push('');
      }
      return lines.join('\n');
    }
    function exportData() {
      // machine-readable data-only export (never named .science)
      return JSON.stringify({ exportedAt: nowISO(), question, data: items.filter(x => x.data !== null && x.data !== undefined).map(x => ({ title: x.title, source: x.source, params: x.params, createdAt: x.createdAt, data: x.data })) }, null, 2) + '\n';
    }

    function generateBrief(archives, { extraQuestions = '', edited = null } = {}) {
      if (typeof edited === 'string' && edited.trim()) return edited;
      const lines = ['# 给 AI 的研究简报', ''];
      lines.push('## 我的问题', '', question.trim() || '（请在这里写清楚我想问的问题）', '');
      lines.push('## 已选资料', '');
      if (!items.length) lines.push('（还没有放入资料；请从研究墙、书架或工具台加入。）', '');
      for (const it of items) {
        lines.push(`- **${it.title}**（${it.type}${it.archiveId ? `，档案 ${it.archiveId}，版本 ${it.archiveVersion || '未记录'}` : ''}）`);
        if (it.source) lines.push(`  - 来源：${it.source}`);
        if (it.params) lines.push(`  - 参数：${JSON.stringify(it.params)}`);
        if (it.evidenceStatus && it.evidenceStatus.length) lines.push(`  - 证据状态：${it.evidenceStatus.join('、')}`);
        if (it.summary) lines.push(`  - 摘要：${it.summary}`);
        if (it.note) lines.push(`  - 我的笔记：${it.note}`);
        lines.push(`  - 时间：${it.createdAt}`);
      }
      lines.push('', '## 已有结果', '');
      const results = items.filter(x => x.type === 'result' || x.type === 'chart');
      if (!results.length) lines.push('（还没有计算结果或图表。）', '');
      for (const r of results) { lines.push(`- ${r.title}：${r.summary}${r.params ? `（参数 ${JSON.stringify(r.params)}）` : ''}`); }
      lines.push('', '## 待查问题', '');
      const pending = [];
      for (const it of items) {
        if (!it.archiveId || !archives) continue;
        const a = archives.archive(it.archiveId);
        if (a && a.interpretations && a.interpretations.structure) for (const u of a.interpretations.structure.unverified || []) pending.push(`${a.title}：${u}`);
      }
      const uniq = [...new Set(pending)].slice(0, 12);
      if (uniq.length) uniq.forEach(u => lines.push('- ' + u)); else lines.push('- （请补充你还不确定、想让 AI 帮你查的问题。）');
      if (extraQuestions.trim()) lines.push('', extraQuestions.trim());
      lines.push('', '## 不能越过的结论边界', '');
      lines.push('- 有限零点计算、浏览器重算与 mpmath.zetazero 只沿 1/2 线寻找，不证明黎曼猜想，也不排除线外零点。');
      lines.push('- OpenAI Family 003 的 7/8 无零半平面不含 7/8 这条线本身，不等于完整黎曼猜想，也不是“完成了 87.5%”。');
      lines.push('- OpenAI Family 384 的扩展黎曼猜想是作者声明、预印本与作者提供的 Lean 形式化；截至快照日期，本项目没有找到针对它的外部核对页。');
      lines.push('- Alpöge 的完整 RH 证明与较短证明有 Lean 联合声明与 MIT 核对记录；这与 OpenAI Family 384 是不同来源线，不能互相借用验证标记。');
      lines.push('- 本项目没有重跑任何 Lean 证明或 Comparator/内核检查（not-run）。');
      lines.push('- 请分开标注：来源声明、外部核对、本项目执行、AI 解读与人工判断；不要替我下超出证据的结论。');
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
