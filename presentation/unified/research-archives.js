/* 研究档案：唯一的数据入口与查询层（纯逻辑，无 DOM）。
 * 所有档案、来源、主张、分镜、前沿动态和研究地图都来自 #research-archives 这一份 JSON。
 * 页面其他部分只通过这里查数据，不在别处再抄一份。 */
(() => {
  'use strict';

  const EVIDENCE_LABELS = {
    'author-declaration': '作者声明',
    'preprint': '预印本',
    'formal-proof': '形式化证明',
    'external-check': '外部核对',
    'published': '正式发表',
    'project-run': '本项目执行',
    'project-not-run': '本项目未运行'
  };
  const TYPE_LABELS = {
    'new-paper': '新论文',
    'new-proof': '新证明',
    'external-check': '外部核对',
    'data-update': '数据更新',
    'revision': '修订',
    'retraction': '撤回'
  };
  const RELEVANCE_LABELS = { direct: '直接相关', related: '相关', mentioned: '仅提到' };
  const CHECK_LABELS = {
    'author-declaration': '作者声明',
    'preprint': '预印本',
    'formal-proof': '形式化证明',
    'external-check': '外部核对',
    'project-run': '本项目执行',
    'project-not-run': '本项目未运行',
    'not-found': '未找到'
  };
  const SHELF_LABELS = {
    intro: '入门与综述',
    paper: '论文与原始文献',
    proof: '命题与形式化证明',
    data: '数据与运行记录',
    code: '代码与方法'
  };
  const LEVEL_LABELS = { beginner: '入门', intermediate: '进阶', research: '研究' };
  const NODE_KIND_LABELS = { statement: '命题', result: '结果', proof: '证明', verification: '核对', paper: '论文', project: '本项目', direction: '方向' };

  function parseFromDocument(doc) {
    try {
      const el = doc && doc.getElementById && doc.getElementById('research-archives');
      if (!el) return null;
      return JSON.parse(el.textContent || '{}');
    } catch { return null; }
  }

  function create(data) {
    if (!data || typeof data !== 'object') throw new Error('Research archives data missing');
    const sources = data.sources || [], claims = data.claims || [], archives = data.archives || [];
    const storyboards = data.storyboards || [], updates = data.updates || [], map = data.map || { nodes: [], edges: [], timeline: [] };
    const topics = data.topics || [];
    const sourceById = new Map(sources.map(s => [s.id, s]));
    const archiveById = new Map(archives.map(a => [a.id, a]));
    const storyboardById = new Map(storyboards.map(s => [s.id, s]));
    const updateById = new Map(updates.map(u => [u.id, u]));
    const claimById = new Map(claims.map(c => [c.id, c]));
    const nodeById = new Map((map.nodes || []).map(n => [n.id, n]));
    const topicById = new Map(topics.map(t => [t.id, t]));

    const norm = s => String(s ?? '').toLowerCase();
    const haystack = parts => parts.filter(Boolean).map(norm).join('\n');

    function archiveText(a) {
      const sb = a.storyboardId ? storyboardById.get(a.storyboardId) : null;
      const it = a.interpretations || {};
      const cr = (it.closeReading || []).map(c => [c.plain, ...(c.terms || []), c.prereq].join(' ')).join('\n');
      return haystack([
        a.title, a.oneLine, a.scope, a.statement, a.version, a.id,
        ...(a.topics || []).map(t => (topicById.get(t) || {}).label || t),
        it.oneLine, ...(it.threeMinute || []), cr,
        ...(a.sourceIds || []).map(id => { const s = sourceById.get(id); return s ? [s.title, s.author, s.version, s.url].join(' ') : ''; }),
        sb ? sb.title + ' ' + sb.shots.map(x => x.narration + ' ' + (x.narrationEn || '')).join(' ') : ''
      ]);
    }
    const archiveIndex = archives.map(a => ({ id: a.id, text: archiveText(a), archive: a }));
    const sourceIndex = sources.map(s => ({ id: s.id, text: haystack([s.title, s.author, s.version, s.kind, s.url, s.date, ...(s.anchors || [])]), source: s }));
    const updateIndex = updates.map(u => ({ id: u.id, text: haystack([u.oneLine, u.why, ...(u.changes || []), ...(u.evidenceStatus || []).map(s => EVIDENCE_LABELS[s]), ...(u.topics || []).map(t => (topicById.get(t) || {}).label || t), u.date, u.type]), update: u }));
    const claimIndex = claims.map(c => ({ id: c.id, text: haystack([c.statement, c.scope, c.notes, c.id]), claim: c }));

    function match(text, tokens) {
      let score = 0;
      for (const t of tokens) {
        if (!text.includes(t)) return 0;
        score += 1;
      }
      return score;
    }

    function search(query, { catalog = null } = {}) {
      const q = String(query ?? '').trim().toLowerCase();
      const tokens = q.split(/\s+/).filter(Boolean);
      if (!tokens.length) return { query: '', archives: [], sources: [], updates: [], claims: [], catalog: [], total: 0 };
      const rank = (list, textOf) => list.map(item => ({ item, score: match(textOf(item), tokens) })).filter(x => x.score > 0).sort((a, b) => b.score - a.score);
      const arch = rank(archiveIndex, x => x.text).map(x => x.item.archive);
      const src = rank(sourceIndex, x => x.text).map(x => x.item.source);
      const upd = rank(updateIndex, x => x.text).map(x => x.item.update);
      const clm = rank(claimIndex, x => x.text).map(x => x.item.claim);
      let cat = [];
      if (catalog && Array.isArray(catalog.references)) {
        const items = [...(catalog.references || []), ...(catalog.deliverables || [])];
        const idx = items.map(it => ({ it, text: haystack([it.title, it.subtitle, it.summary, it.attribution, it.kind, it.id, ...((it.meta && it.meta.tags) || []), ...((it.meta && it.meta.authors) || [])]) }));
        cat = rank(idx, x => x.text).map(x => x.item.it);
      }
      return { query: q, archives: arch, sources: src, updates: upd, claims: clm, catalog: cat, total: arch.length + src.length + upd.length + clm.length + cat.length };
    }

    function refInfo(ref) {
      const i = String(ref || '').indexOf('#');
      if (i < 0) return { source: sourceById.get(ref) || null, anchor: '', anchorLabel: '' };
      const sid = ref.slice(0, i), anchor = ref.slice(i + 1);
      const src = sourceById.get(sid) || null;
      const ANCHOR_LABELS = {
        'abstract': '摘要',
        'doc:scope': '范围说明 · Scope',
        'doc:comparator': 'Comparator 链接表',
        'doc:abstract': '摘要',
        'doc:citation': '引用信息',
        'doc:readme': 'README',
        'section:2026-12-12': '更新历史 · 2026-12-12',
        'section:1': '第 1 节 · Introduction',
        'section:1.2': '第 1.2 节 · Earlier work',
        'section:2': '第 2 节 · Outline of the proof of RH',
        'theorem:1.1': 'Theorem 1.1',
        'corollary:1.2': 'Corollary 1.2',
        'section:statement': '联合声明正文',
        'section:criteria': '四项标准',
        'section:summary': 'Summary',
        'section:checks': 'Check / Result 表',
        'section:overview': 'Overview',
        'section:status': '页面状态',
        'section:zetazero': 'zetazero 文档',
        'run:parameters': 'run.json · parameters',
        'run:rows': 'run.json · rows',
        'report:summary': 'run-report.md · 误差表'
      };
      const anchorLabel = ANCHOR_LABELS[anchor] || (anchor.startsWith('lean:line:') ? 'Lean 第 ' + anchor.slice(10) + ' 行' : anchor.startsWith('page:') ? 'PDF 第 ' + anchor.slice(5) + ' 页' : anchor);
      return { source: src, anchor, anchorLabel };
    }

    function relations(archiveId) {
      const a = archiveById.get(archiveId);
      if (!a) return { out: [], in: [], edges: [] };
      const edges = map.edges || [];
      const relIds = new Set();
      for (const key of ['buildsOn', 'advances', 'updatedBy', 'comparesWith']) for (const id of (a.relations && a.relations[key]) || []) relIds.add(id);
      const out = [], inc = [];
      for (const e of edges) {
        if (relIds.has(e.to) || relIds.has(e.from)) {
          if (e.from === e.from && (relIds.has(e.from) || relIds.has(e.to))) {
            if (relIds.has(e.from)) out.push({ edge: e, node: nodeById.get(e.to) });
            if (relIds.has(e.to)) inc.push({ edge: e, node: nodeById.get(e.from) });
          }
        }
      }
      return { out, in: inc, edges: edges.filter(e => relIds.has(e.from) || relIds.has(e.to)) };
    }

    function compare(aId, bId) {
      const a = archiveById.get(aId), b = archiveById.get(bId);
      if (!a || !b) return null;
      const checksText = x => (x.checks || []).map(c => `${c.who}：${c.what}（${c.date}，${CHECK_LABELS[c.status] || c.status}）`).join('\n');
      const evText = x => (x.evidenceStatus || []).map(s => EVIDENCE_LABELS[s] || s).join('、');
      return {
        a, b,
        rows: [
          { key: 'statement', label: '陈述', a: a.statement, b: b.statement },
          { key: 'scope', label: '范围', a: a.scope, b: b.scope },
          { key: 'date', label: '日期', a: a.date, b: b.date },
          { key: 'evidence', label: '证据状态', a: evText(a), b: evText(b) },
          { key: 'checks', label: '检查情况', a: checksText(a), b: checksText(b) },
          { key: 'method', label: '方法 / 解读要点', a: (a.interpretations.threeMinute || []).join('\n'), b: (b.interpretations.threeMinute || []).join('\n') }
        ]
      };
    }

    function bibtex(archiveId) {
      const a = archiveById.get(archiveId);
      if (!a || !a.bibtex) return '';
      const b = a.bibtex;
      const fields = ['author', 'title', 'year', 'howpublished', 'note'].filter(k => b[k] !== undefined && b[k] !== null && String(b[k]).trim() !== '');
      return `@${b.entryType || 'misc'}{${b.key || a.id},\n` + fields.map(k => `  ${k} = {${b[k]}}`).join(',\n') + '\n}';
    }

    function citation(archiveId) {
      const a = archiveById.get(archiveId);
      if (!a) return '';
      const b = a.bibtex || {};
      const UMLAUT = { a: 'ä', o: 'ö', u: 'ü', A: 'Ä', O: 'Ö', U: 'Ü' };
      const author = String(b.author || '').replace(/\{\\?"([aouAOU])\}/g, (m, c) => UMLAUT[c] || c).replace(/[{}]/g, '');
      const parts = [author, b.title, b.year].filter(Boolean);
      const url = a.sourceIds.map(id => sourceById.get(id)).find(s => s && s.url)?.url;
      return parts.join('. ') + (url ? '. ' + url : '');
    }

    function updatesFor(archiveId) {
      return updates.filter(u => u.archiveId === archiveId);
    }

    function newSince(isoDate) {
      if (!isoDate) return updates.slice();
      const t = Date.parse(isoDate);
      if (!Number.isFinite(t)) return updates.slice();
      return updates.filter(u => Date.parse(u.collectedAt || u.date) > t);
    }

    function nodeUpdates(nodeId) {
      return updates.filter(u => (u.affectsNodes || []).includes(nodeId));
    }

    return Object.freeze({
      data, snapshot: data.snapshot, topics, sources, claims, archives, storyboards, updates, map,
      EVIDENCE_LABELS, TYPE_LABELS, RELEVANCE_LABELS, CHECK_LABELS, SHELF_LABELS, LEVEL_LABELS, NODE_KIND_LABELS,
      source: id => sourceById.get(id) || null,
      archive: id => archiveById.get(id) || null,
      storyboard: id => storyboardById.get(id) || null,
      update: id => updateById.get(id) || null,
      claim: id => claimById.get(id) || null,
      node: id => nodeById.get(id) || null,
      topic: id => topicById.get(id) || null,
      search, refInfo, relations, compare, bibtex, citation, updatesFor, newSince, nodeUpdates
    });
  }

  let cached = null;
  function fromDocument(doc = typeof document !== 'undefined' ? document : null) {
    if (!cached) {
      const raw = parseFromDocument(doc);
      if (!raw) return null;
      cached = create(raw);
    }
    return cached;
  }

  const api = Object.freeze({ create, parseFromDocument, fromDocument, EVIDENCE_LABELS, TYPE_LABELS, RELEVANCE_LABELS, CHECK_LABELS, SHELF_LABELS, LEVEL_LABELS, NODE_KIND_LABELS });
  if (typeof window !== 'undefined') window.ResearchArchives = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchArchives = api;
})();
