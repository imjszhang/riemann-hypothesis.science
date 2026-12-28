/* 研究档案：唯一的数据入口与查询层（纯逻辑，无 DOM）。
 * 所有档案、来源、主张、分镜、前沿动态和研究地图都来自 #research-archives 这一份 JSON。
 * 页面其他部分只通过这里查数据，不在别处再抄一份。 */
(() => {
  'use strict';
  const { t: uiText } = window.ClassroomI18n;

  const EVIDENCE_LABELS = window.ClassroomI18n.table(() => ({
    'author-declaration': uiText('archives.declaration'),
    'preprint': uiText('archives.preprint'),
    'formal-proof': uiText('archives.formal'),
    'external-check': uiText('archives.external'),
    'published': uiText('archives.published'),
    'project-run': uiText('archives.ran'),
    'project-not-run': uiText('archives.notRun')
  }));
  const TYPE_LABELS = window.ClassroomI18n.table(() => ({
    'new-paper': uiText('archives.newPaper'),
    'new-proof': uiText('archives.newProof'),
    'external-check': uiText('archives.external'),
    'data-update': uiText('archives.dataUpdate'),
    'revision': uiText('archives.revision'),
    'retraction': uiText('archives.retraction')
  }));
  const RELEVANCE_LABELS = window.ClassroomI18n.table(() => ({ direct: uiText('archives.direct'), related: uiText('archives.related'), mentioned: uiText('archives.mentioned') }));
  const CHECK_LABELS = window.ClassroomI18n.table(() => ({
    'author-declaration': uiText('archives.declaration'),
    'preprint': uiText('archives.preprint'),
    'formal-proof': uiText('archives.formal'),
    'external-check': uiText('archives.external'),
    'project-run': uiText('archives.ran'),
    'project-not-run': uiText('archives.notRun'),
    'not-found': uiText('archives.notFound')
  }));
  const SHELF_LABELS = window.ClassroomI18n.table(() => ({
    intro: uiText('archives.intro'),
    paper: uiText('archives.papers'),
    proof: uiText('archives.proofs'),
    data: uiText('archives.data'),
    code: uiText('archives.code')
  }));
  const LEVEL_LABELS = window.ClassroomI18n.table(() => ({ beginner: uiText('archives.beginner'), intermediate: uiText('archives.intermediate'), research: uiText('archives.research') }));
  const NODE_KIND_LABELS = window.ClassroomI18n.table(() => ({ statement: uiText('archives.statement'), result: uiText('archives.result'), proof: uiText('archives.proof'), verification: uiText('archives.verification'), paper: uiText('archives.paper'), project: uiText('archives.project'), direction: uiText('archives.direction') }));

  function parseFromDocument(doc) {
    try {
      const el = doc && doc.getElementById && doc.getElementById('research-archives');
      if (!el) return null;
      return JSON.parse(el.textContent || '{}');
    } catch { return null; }
  }

  function create(data) {
    if (!data || typeof data !== 'object') throw new Error(uiText('archives.missingData'));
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

    const { normalizeSearch: norm, aliasesFor, searchRecords } = window.ClassroomI18n;

    function archiveText(a) {
      const sb = a.storyboardId ? storyboardById.get(a.storyboardId) : null;
      const it = a.interpretations || {};
      const cr = (it.closeReading || []).map(c => [c.plain, ...(c.terms || []), c.prereq].join(' ')).join('\n');
      return [
        aliasesFor(sb),
        ...(a.topics || []).map(t => aliasesFor(topicById.get(t)) || topicById.get(t)?.label || t),
        it.oneLine, ...(it.threeMinute || []), cr,
        ...(a.sourceIds || []).map(id => { const s = sourceById.get(id); return s ? [s.title, s.author, s.version, s.url, aliasesFor(s)].join(' ') : ''; }),
        sb ? sb.title + ' ' + sb.shots.map(x => x.narration + ' ' + (x.narrationEn || '')).join(' ') : ''
      ];
    }

    function search(query, { catalog = null } = {}) {
      const q = norm(query);
      const arch = searchRecords(q, archives, archiveText);
      const src = searchRecords(q, sources, s => s.anchors || []);
      const upd = searchRecords(q, updates, u => [
        u.why, u.changes, u.type,
        ...(u.evidenceStatus || []).map(s => EVIDENCE_LABELS[s] || s),
        ...(u.topics || []).map(t => aliasesFor(topicById.get(t)) || topicById.get(t)?.label || t)
      ]);
      const clm = searchRecords(q, claims);
      const cat = searchRecords(q, [...(catalog?.references || []), ...(catalog?.deliverables || [])]);
      return { query: q, archives: arch, sources: src, updates: upd, claims: clm, catalog: cat, total: arch.length + src.length + upd.length + clm.length + cat.length };
    }

    function refInfo(ref) {
      const i = String(ref || '').indexOf('#');
      if (i < 0) return { source: sourceById.get(ref) || null, anchor: '', anchorLabel: '' };
      const sid = ref.slice(0, i), anchor = ref.slice(i + 1);
      const src = sourceById.get(sid) || null;
      const ANCHOR_LABELS = {
        'abstract': uiText('archives.abstract'),
        'doc:scope': uiText('archives.scope'),
        'doc:comparator': uiText('archives.comparator'),
        'doc:abstract': uiText('archives.abstract'),
        'doc:citation': uiText('archives.citation'),
        'doc:readme': 'README',
        'section:2026-12-12': uiText('archives.history'),
        'section:1': uiText('archives.introSection'),
        'section:1.2': uiText('archives.earlier'),
        'section:2': uiText('archives.outline'),
        'theorem:1.1': uiText('archives.theorem'),
        'corollary:1.2': uiText('archives.corollary'),
        'section:statement': uiText('archives.joint'),
        'section:criteria': uiText('archives.criteria'),
        'section:summary': uiText('archives.summary'),
        'section:checks': uiText('archives.checkTable'),
        'section:overview': uiText('archives.overview'),
        'section:status': uiText('archives.status'),
        'section:zetazero': uiText('archives.zetazero')
      };
      const anchorLabel = ANCHOR_LABELS[anchor] || (anchor.startsWith('lean:line:') ? uiText('archives.leanLine', anchor.slice(10)) : anchor.startsWith('page:') ? uiText('archives.pdfPage', anchor.slice(5)) : anchor);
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
      const checksText = x => (x.checks || []).map(c => uiText('archives.checkResult', c.who, c.what, c.date, CHECK_LABELS[c.status] || c.status)).join('\n');
      const evText = x => (x.evidenceStatus || []).map(s => EVIDENCE_LABELS[s] || s).join(uiText('common.listSeparator'));
      return {
        a, b,
        rows: [
          { key: 'statement', label: uiText('archives.claim'), a: a.statement, b: b.statement },
          { key: 'scope', label: uiText('archives.range'), a: a.scope, b: b.scope },
          { key: 'date', label: uiText('archives.date'), a: a.date, b: b.date },
          { key: 'evidence', label: uiText('archives.evidence'), a: evText(a), b: evText(b) },
          { key: 'checks', label: uiText('archives.checks'), a: checksText(a), b: checksText(b) },
          { key: 'method', label: uiText('archives.method'), a: (a.interpretations.threeMinute || []).join('\n'), b: (b.interpretations.threeMinute || []).join('\n') }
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
      window.ClassroomI18n.bind({ research: raw });
      cached = create(raw);
    }
    return cached;
  }

  const api = Object.freeze({ create, parseFromDocument, fromDocument, EVIDENCE_LABELS, TYPE_LABELS, RELEVANCE_LABELS, CHECK_LABELS, SHELF_LABELS, LEVEL_LABELS, NODE_KIND_LABELS });
  if (typeof window !== 'undefined') window.ResearchArchives = api;
  if (typeof globalThis !== 'undefined') globalThis.ResearchArchives = api;
})();
