import assert from 'node:assert/strict';
import { isAbsolute, resolve } from 'node:path';
import { readFile, lstat } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { hash, inputWithin, mimeType } from './common.mjs';

export const DELIVERABLE_KINDS = new Set([
  'study-narrative',
  'experiment',
  'gallery',
  'document',
  'proof-reader',
  'native-film',
  'html-video'
]);

export const REFERENCE_KINDS = new Set([
  'guide',
  'book',
  'literature',
  'knowledge',
  'course-video',
  'html-video',
  'source-snapshot'
]);

export const RESOURCE_LEVELS = new Set([
  'beginner',
  'intermediate',
  'research'
]);

// Presentation-agnostic epistemic role grouping (distinct from spatial placement).
export const RESOURCE_SECTIONS = new Set([
  'workspace',
  'topic',
  'continue',
  'provenance'
]);

export function inferResourceSection(item) {
  if (item?.meta?.section !== undefined) return item.meta.section;
  if (item?.category === 'deliverable') return 'workspace';
  if (item?.kind === 'source-snapshot') return 'provenance';
  return 'topic';
}

export const DECLARED_ACCESS_MODES = new Set([
  'embedded-markdown',
  'embedded-html',
  'native-film',
  'package-ref',
  'external-link'
]);

// Layer 1 semantic resources must remain presentation-agnostic.
export const FORBIDDEN_PRESENTATION_KEYS = ['zone', 'slot', 'camera', 'coords', 'position', 'boardSlot', 'roomZone'];

export function getDeclaredResourcePaths(config) {
  const paths = [];
  for (const item of config?.resources ?? []) {
    if (item.path) {
      assert(typeof item.path === 'string' && !isAbsolute(item.path) && !item.path.split(/[\\/]/).includes('..'), 'Declared resource path must belong to source tree');
      paths.push(item.path);
    }
    for (const rec of item.process?.records ?? []) {
      if (rec.path) {
        assert(typeof rec.path === 'string' && !isAbsolute(rec.path) && !rec.path.split(/[\\/]/).includes('..'), 'Declared process record path must belong to source tree');
        paths.push(rec.path);
      }
    }
  }
  return paths;
}

export function validateSemanticCatalog(catalog, { studies, resources }) {
  assert(catalog && typeof catalog === 'object', 'Semantic catalog required');
  assert(Array.isArray(catalog.deliverables), 'Catalog deliverables array required');
  assert(Array.isArray(catalog.references), 'Catalog references array required');
  assert(catalog.deliverables.length || catalog.references.length, 'Empty resource catalog');
  const studyIds = new Set((studies ?? []).map(s => s.id));
  const seen = new Set();
  const checkRes = id => assert(id && resources[id], 'Unresolved catalog resource: ' + id);

  for (const [listName, items, allowedKinds, expectedCategory] of [
    ['deliverables', catalog.deliverables, DELIVERABLE_KINDS, 'deliverable'],
    ['references', catalog.references, REFERENCE_KINDS, 'reference']
  ]) {
    for (const item of items) {
      assert(item && typeof item === 'object', `Invalid item in ${listName}`);
      for (const bad of FORBIDDEN_PRESENTATION_KEYS) {
        assert(!Object.hasOwn(item, bad), `Presentation-specific key "${bad}" is forbidden in semantic catalog item: ${item.id}`);
      }
      assert(item.id && !seen.has(item.id), 'Duplicate catalog item id: ' + item.id);
      seen.add(item.id);
      assert.equal(item.category, expectedCategory, `Wrong category on ${item.id}`);
      assert(allowedKinds.has(item.kind), `Unknown ${expectedCategory} kind "${item.kind}" on ${item.id}`);
      assert(item.scope === 'global' || studyIds.has(item.scope), `Unknown scope "${item.scope}" on ${item.id}`);
      assert(item.title && item.attribution, `Title and attribution required on ${item.id}`);
      if (item.meta?.level !== undefined) {
        assert(RESOURCE_LEVELS.has(item.meta.level), `Unknown resource level "${item.meta.level}" on ${item.id}`);
      }
      if (item.meta?.section !== undefined) {
        assert(RESOURCE_SECTIONS.has(item.meta.section), `Unknown resource section "${item.meta.section}" on ${item.id}`);
      }

      if (item.content?.resourceId) checkRes(item.content.resourceId);
      if (item.content?.embeddedMediaId) checkRes(item.content.embeddedMediaId);
      if (item.content?.readerResourceId) checkRes(item.content.readerResourceId);
      for (const doc of item.content?.documents ?? []) if (doc.resourceId) checkRes(doc.resourceId);
      if (item.content?.access === 'external-link') {
        assert(/^https:\/\//.test(item.content.url ?? ''), `External reference requires https URL: ${item.id}`);
      }
      if (item.content?.access === 'embedded-html') {
        checkRes(item.content.resourceId);
        assert.equal(resources[item.content.resourceId].mimeType, 'text/html', `embedded-html must be text/html: ${item.id}`);
      }
      for (const id of item.process?.evidenceIds ?? []) checkRes(id);
      for (const rec of item.process?.records ?? []) if (rec.resourceId) checkRes(rec.resourceId);
    }
  }
}

async function adaptDeclaredResource({ item, projectRoot, studyIds, mediaFiles = {}, mediaPayloads = {}, store, inputs, coverage }) {
  for (const bad of FORBIDDEN_PRESENTATION_KEYS) {
    assert(!Object.hasOwn(item, bad), `Presentation-specific key "${bad}" is forbidden in catalog.json resource: ${item.id}`);
  }
  assert(item.id && item.title && item.attribution, 'Declared resource requires id, title and attribution');
  assert(item.category === 'deliverable' || item.category === 'reference', 'Unknown resource category: ' + item.category);
  const allowedKinds = item.category === 'deliverable' ? DELIVERABLE_KINDS : REFERENCE_KINDS;
  assert(allowedKinds.has(item.kind), `Unknown ${item.category} kind: ${item.kind}`);
  const scope = item.scope ?? 'global';
  assert(scope === 'global' || studyIds.has(scope), `Unknown resource scope: ${scope}`);
  assert(DECLARED_ACCESS_MODES.has(item.access), `Unknown resource access mode: ${item.access}`);
  if (item.mediaSha256 !== undefined) {
    assert(/^[a-f0-9]{64}$/.test(item.mediaSha256), `Invalid mediaSha256 on ${item.id}`);
  }
  if (item.meta?.level !== undefined) {
    assert(RESOURCE_LEVELS.has(item.meta.level), `Unknown resource level "${item.meta.level}" on ${item.id}`);
  }
  if (item.meta?.section !== undefined) {
    assert(RESOURCE_SECTIONS.has(item.meta.section), `Unknown resource section "${item.meta.section}" on ${item.id}`);
  }

  let resourceId = null;
  let embeddedMediaId = null;
  if (item.access === 'embedded-markdown' || item.access === 'embedded-html') {
    assert(item.path, `Declared ${item.access} resource requires path: ${item.id}`);
    assert(/^[a-f0-9]{64}$/.test(item.sha256 ?? ''), `Declared ${item.access} resource requires pinned sha256: ${item.id}`);
    const mime = mimeType(item.path);
    if (item.access === 'embedded-html') {
      assert.equal(mime, 'text/html', `embedded-html resource must be .html: ${item.path}`);
    } else {
      assert(/^(text\/|application\/json$)/.test(mime), `embedded-markdown resource must be readable text: ${item.path}`);
    }
    const bytes = await inputWithin(projectRoot, item.path);
    assert.equal(hash(bytes), item.sha256, `Declared resource hash mismatch: ${item.path}`);
    resourceId = store.add(item.path, bytes, {
      embedding: 'text',
      role: item.category === 'deliverable' ? 'deliverable-content' : 'reference-content',
      attribution: item.attribution
    });
    inputs.push({ scope: item.id, path: item.path, sha256: item.sha256, bytes: bytes.length });
  } else if (item.access === 'external-link') {
    assert(/^https:\/\//.test(item.url ?? ''), `External resource requires https URL: ${item.id}`);
  } else if (item.access === 'native-film' || item.access === 'package-ref') {
    if (item.storagePath) {
      assert(!isAbsolute(item.storagePath) && !item.storagePath.split(/[\\/]/).includes('..'), `Invalid storagePath: ${item.storagePath}`);
    }
  }

  // Optional external media payload injection (--media-file <id>=<path>) stored gzip-compressed outside main JSON.
  if (mediaFiles[item.id]) {
    assert(['native-film', 'html-video', 'course-video'].includes(item.kind), `Media file injection only supports video/film items: ${item.id}`);
    const filePath = resolve(mediaFiles[item.id]);
    const info = await lstat(filePath);
    assert(info.isFile() && !info.isSymbolicLink(), `Media file must be a regular file: ${filePath}`);
    assert.equal(mimeType(filePath), 'text/html', `Injected HTML video/film must be .html: ${filePath}`);
    const bytes = await readFile(filePath);
    const actualSha = hash(bytes);
    if (item.mediaSha256) {
      assert.equal(actualSha, item.mediaSha256, `Media file hash mismatch for ${item.id}`);
    }
    const logicalPath = item.storagePath || `media/${item.id}.html`;
    embeddedMediaId = store.add(logicalPath, bytes, {
      embedding: 'none',
      role: 'embedded-media-gzip',
      attribution: item.attribution
    });
    // Mark native artifact-managed media so --storage-root (notebook data root) does not confuse it with notebook files.
    const added = store.resources[embeddedMediaId];
    for (const origin of added.origins) {
      if (origin.path === logicalPath) origin.externalStorage = true;
    }
    const gz = gzipSync(bytes, { level: 6 });
    mediaPayloads[embeddedMediaId] = {
      id: embeddedMediaId,
      itemId: item.id,
      sha256: actualSha,
      bytes: bytes.length,
      gzipBytes: gz.length,
      gzipBase64: gz.toString('base64')
    };
    inputs.push({ scope: item.id + ':media', path: logicalPath, sha256: actualSha, bytes: bytes.length, externalStorage: true });
  }

  const processRecords = [];
  for (const rec of item.process?.records ?? []) {
    assert(rec.title && rec.path, `Process record requires title and path on ${item.id}`);
    assert(/^[a-f0-9]{64}$/.test(rec.sha256 ?? ''), `Process record requires pinned sha256: ${rec.path}`);
    const bytes = await inputWithin(projectRoot, rec.path);
    assert.equal(hash(bytes), rec.sha256, `Process record hash mismatch: ${rec.path}`);
    const rid = store.add(rec.path, bytes, {
      embedding: 'text',
      role: 'process-record',
      attribution: rec.attribution ?? item.attribution
    });
    inputs.push({ scope: item.id + ':process', path: rec.path, sha256: rec.sha256, bytes: bytes.length });
    processRecords.push({ title: rec.title, resourceId: rid, attribution: rec.attribution ?? item.attribution });
  }

  const entry = {
    id: item.id,
    category: item.category,
    kind: item.kind,
    scope,
    title: item.title,
    subtitle: item.subtitle ?? '',
    summary: item.summary ?? '',
    attribution: item.attribution,
    meta: { ...(item.meta ?? {}), section: inferResourceSection(item) },
    content: {
      access: item.access,
      ...(resourceId ? { resourceId } : {}),
      ...(embeddedMediaId ? { embeddedMediaId, inlinePlayable: true } : {}),
      ...(item.url ? { url: item.url } : {}),
      ...(item.storagePath ? { storagePath: item.storagePath } : {}),
      ...(item.chapters ? { chapters: item.chapters } : {})
    },
    process: item.category === 'deliverable'
      ? {
          note: item.process?.note ?? '',
          records: processRecords,
          evidenceIds: [...(embeddedMediaId ? [embeddedMediaId] : []), ...processRecords.map(r => r.resourceId)],
          sources: item.process?.sources ?? [],
          history: item.process?.history ?? [],
          continuation: item.process?.continuation ?? '',
          limitations: item.process?.limitations ?? []
        }
      : {
          note: item.process?.note ?? '',
          records: processRecords,
          evidenceIds: resourceId ? [resourceId, ...processRecords.map(r => r.resourceId)] : processRecords.map(r => r.resourceId),
          limitations: item.process?.limitations ?? []
        }
  };

  coverage.push({
    id: 'catalog:' + item.id,
    type: item.category + ':' + item.kind,
    sourcePath: item.path ?? item.storagePath ?? item.url ?? 'catalog.json',
    destination: `${item.category}/${item.kind}/${item.id}`,
    ...(resourceId ? { resourceId } : {}),
    attribution: item.attribution
  });

  return entry;
}

export async function compileResourceCatalog({ studies, declaredResources = [], mediaFiles = {}, projectRoot, store, inputs, coverage }) {
  const deliverables = [];
  const references = [];
  const mediaPayloads = {};
  const studyIds = new Set(studies.map(s => s.id));
  const declaredIds = new Set(declaredResources.map(x => x.id));
  for (const key of Object.keys(mediaFiles)) {
    assert(declaredIds.has(key), `Unknown --media-file resource id: ${key}`);
  }
  const seenReferenceUrls = new Set();
  const seenReferenceResourceIds = new Set();

  // 1. Synthesize semantic deliverables from each study (separating outcome content from process provenance).
  for (const study of studies) {
    const studyEvidenceIds = [
      ...(study.records ?? []).map(r => r.resourceId),
      ...(study.runs ?? []).flatMap(r => [r.recordResourceId, ...(r.evidenceIds ?? [])])
    ].filter(Boolean);

    if (!study.slim || study.includeNarrative === true) {
      deliverables.push({
        id: `deliverable:narrative:${study.id}`,
        category: 'deliverable',
        kind: 'study-narrative',
        scope: study.id,
        title: study.title,
        subtitle: study.kind === 'legacy'
          ? '六章经典黎曼猜想推演与历史核查'
          : study.kind === 'zero-precision'
            ? 'OpenAI/math 7/8 边界与有限精度实算导读'
            : `${study.chapters.length} 章专题阅读`,
        summary: study.summary,
        attribution: study.attribution,
        meta: {
          section: 'workspace',
          studyKind: study.kind,
          chapterCount: study.chapters.length,
          figureCount: (study.figures?.length ?? 0) + (study.runs ?? []).reduce((a, r) => a + (r.figures?.length ?? 0), 0),
          runCount: study.runs?.length ?? 0
        },
        content: {
          access: 'study-chapters',
          studyId: study.id
        },
        process: {
          note: study.attribution,
          records: (study.records ?? []).map(r => ({ title: r.title, resourceId: r.resourceId })),
          evidenceIds: [...new Set(studyEvidenceIds)],
          sources: study.sources ?? [],
          history: study.history ?? [],
          runs: (study.runs ?? []).map(r => r.id),
          continuation: study.kind === 'legacy'
            ? '继续原研究前请先核对原脚本路径、来源日期与运行环境，在新隔离目录执行并保留发送方原始记录。'
            : study.kind === 'zero-precision'
              ? '在 Open-Science 1.4.5 中 Fork 本包，调整 N 或精度参数重新运行实验脚本，保留新旧运行记录并更新同一 presentation.html 产物版本。'
              : '补充新章节或来源解读时，保存原件哈希与明确归因，不虚构实验运行。',
          limitations: study.conclusions ?? []
        }
      });
    }

    if (study.kind === 'legacy') {
      const numericRecords = (study.records ?? []).filter(r => /Numerical|Verification|timeline|code/i.test(r.title));
      deliverables.push({
        id: `deliverable:experiment:${study.id}`,
        category: 'deliverable',
        kind: 'experiment',
        scope: study.id,
        title: '前 100 个非平凡零点与素数计数实验',
        subtitle: '原研究 2026-11-23 数值交付物（100 零点尺 + 素数分布）',
        summary: '交互查阅原作者记录的前 100 个临界线零点纵坐标与历史素数计数 π(x) 阶跃数据。',
        attribution: study.attribution,
        meta: {
          section: 'workspace',
          studyKind: 'legacy',
          zeroCount: study.legacyData?.zeros?.length ?? 0,
          primePoints: study.legacyData?.primes?.length ?? 0
        },
        content: {
          access: 'legacy-experiment',
          studyId: study.id
        },
        process: {
          note: '以下脚本、汇总与时间线属于原包 2026-11-23 历史快照；本项目本轮未重跑旧数值脚本。',
          records: numericRecords.map(r => ({ title: r.title, resourceId: r.resourceId })),
          evidenceIds: [...new Set(numericRecords.map(r => r.resourceId))],
          sources: study.sources ?? [],
          history: study.history ?? [],
          continuation: '如需复算原研究前 100 零点，请在独立 Fork 目录运行原计算脚本并另行保存新运行身份，不得覆盖发送方原始数据。',
          limitations: ['原作者有限数值验证记录，不独立证明无限范围的黎曼猜想。']
        }
      });

      const figureSourceIds = [...new Set((study.figures ?? []).flatMap(f => f.sourceResourceIds ?? []))];
      deliverables.push({
        id: `deliverable:gallery:${study.id}`,
        category: 'deliverable',
        kind: 'gallery',
        scope: study.id,
        title: 'ζ(s) 复平面曲面模型与全项目图集',
        subtitle: `交互 3D 曲面 + 原研究 ${study.figures.length} 幅历史图集（可同步浏览全项目图集）`,
        summary: '展示 σ ∈ [0, 1]、t ∈ [10, 36] 上的 ζ(s) 模长曲面及原研究 21 幅高质量图表，并支持切换浏览 OpenAI 7/8 实算 SVG 图表。',
        attribution: study.attribution,
        meta: {
          section: 'workspace',
          figureCount: study.figures.length,
          hasSurfaceModel: true
        },
        content: {
          access: 'figure-gallery',
          studyId: study.id,
          hasSurfaceModel: true
        },
        process: {
          note: '每幅图严格绑定各自的底层数据文件、来源归因与研究线；切换全项目视图时两条来源线保持独立标注。',
          records: [],
          evidenceIds: figureSourceIds,
          sources: study.sources ?? [],
          history: [],
          continuation: '新增实验或新可视化图表应保存独立数据与图像文件，并通过适配器核验哈希后接入图集。',
          limitations: ['页面内仅浏览已保存图像与网格模型，不在浏览器中重新计算 ζ(s) 数值。']
        }
      });

      const proofRecords = (study.records ?? []).filter(r => /Lean|Axiom|Statement/i.test(r.title));
      deliverables.push({
        id: `deliverable:proof:${study.id}`,
        category: 'deliverable',
        kind: 'proof-reader',
        scope: study.id,
        title: '研究报告与五条 Lean 声明阅读器',
        subtitle: '3 篇研究文档 + 5 条形式化声明交互阅读器（历史快照）',
        summary: '阅读原包研究报告、形式化阅读笔记，并交互检查 Alpöge / Lean 社区 5 条声明的源码、白话解释、适用域、公理与验证者记录。',
        attribution: study.attribution,
        meta: {
          section: 'workspace',
          documentCount: study.documents.length,
          theoremCount: 5
        },
        content: {
          access: 'proof-and-documents',
          studyId: study.id,
          documents: study.documents,
          readerResourceId: study.readerResourceId
        },
        process: {
          note: '阅读器内“本地”与“本次审计”指原作者 2026-11-23 当时的核查记录；本项目本次未在本地重跑 Lean 内核或 Comparator。',
          records: proofRecords.map(r => ({ title: r.title, resourceId: r.resourceId })),
          evidenceIds: [...new Set([
            ...proofRecords.map(r => r.resourceId),
            ...(study.documents ?? []).map(d => d.resourceId)
          ])],
          sources: study.sources ?? [],
          history: study.history ?? [],
          continuation: '如需独立复核 Lean 证明，须固定工具链并在真实计算环境中留下完整内核编译与公理审计日志。',
          limitations: study.conclusions ?? []
        }
      });
    } else if (study.kind === 'zero-precision') {
      const defRun = (study.runs ?? []).find(r => r.id === study.defaultRunId) ?? (study.runs ?? []).at(-1);
      const isSlim = Boolean(study.slim);
      const runEvidence = isSlim ? [] : [...new Set((study.runs ?? []).flatMap(r => [r.recordResourceId, ...(r.evidenceIds ?? [])]).filter(Boolean))];
      deliverables.push({
        id: `deliverable:experiment:${study.id}`,
        category: 'deliverable',
        kind: 'experiment',
        scope: study.id,
        title: isSlim ? '30 位与 60 位零点精度实验' : `OpenAI/math 7/8 零点精度实算（${defRun?.label ?? 'N40'}）`,
        subtitle: isSlim
          ? '前 20 / 40 个零点 · 80 位高精度验算对比 + 图表'
          : `30/60 位求根 · 80 位重评估残差 · ${defRun?.rows?.length ?? 0} 行真实记录 + SVG 图表`,
        summary: isSlim
          ? '对比前 20 与前 40 个临界线零点在 30 位与 60 位小数精度下的验算误差变化。'
          : '在旧包原生 Fork 中真实执行的有限零点精度对比实验，默认呈现最新交付 N40，可在过程与溯源中对比前序 N20 演进、代码与完整哈希。',
        attribution: study.attribution,
        meta: {
          section: 'workspace',
          studyKind: 'zero-precision',
          defaultRunId: defRun?.id ?? null,
          defaultRunLabel: defRun?.label ?? null,
          n: defRun?.parameters?.n ?? null,
          runCount: study.runs.length
        },
        content: {
          access: 'precision-experiment',
          studyId: study.id,
          defaultRunId: defRun?.id ?? null
        },
        process: {
          note: isSlim
            ? study.attribution
            : '本交付物由旧包原生 Fork 中的两次真实实验（N20 → N40）演进而来；可在此切换查看两次运行的原始代码、数据表、报告及前序关联。',
          records: isSlim ? [] : (study.documents ?? []).map(d => ({ title: d.title, resourceId: d.resourceId })),
          evidenceIds: runEvidence,
          sources: isSlim ? [] : (study.sources ?? []),
          history: isSlim ? [] : (study.history ?? []),
          runs: (study.runs ?? []).map(r => r.id),
          continuation: isSlim
            ? ''
            : '在 Open-Science 1.4.5 中 Fork 本包，修改 run_zero_precision.py 的 N（例如 N=60）重新运行并保存独立运行目录，再重新构建并更新同一 presentation.html 产物版本。',
          limitations: [
            'mpmath.zetazero 在临界线 Re(s)=1/2 上构造近似零点，不是对临界带全部零点的独立搜索。',
            '有限零点数值与微小残差不证明无限范围的 RH 或 OpenAI Family 003 的 7/8 无零定理。',
            '本项目未在本地执行 Lean / Comparator 证明复核。'
          ]
        }
      });
    } else if (study.kind === 'reading' && study.documents?.length) {
      deliverables.push({
        id: `deliverable:docs:${study.id}`,
        category: 'deliverable',
        kind: 'document',
        scope: study.id,
        title: `${study.title} · 原文文档`,
        subtitle: `${study.documents.length} 份来源阅读原文`,
        summary: study.summary,
        attribution: study.attribution,
        meta: { section: 'workspace', documentCount: study.documents.length },
        content: {
          access: 'study-documents',
          studyId: study.id,
          documents: study.documents
        },
        process: {
          note: study.attribution,
          records: [],
          evidenceIds: study.documents.map(d => d.resourceId),
          sources: study.sources ?? [],
          history: study.history ?? [],
          continuation: '新增阅读材料时固定 SHA-256 哈希与来源归因。',
          limitations: study.conclusions ?? []
        }
      });
    }
  }

  // 2. Process explicitly declared deliverables & references from catalog.json (literature, knowledge, videos, native film, etc.).
  for (const item of declaredResources) {
    const entry = await adaptDeclaredResource({ item, projectRoot, studyIds, mediaFiles, mediaPayloads, store, inputs, coverage });
    if (entry.category === 'deliverable') deliverables.push(entry);
    else {
      references.push(entry);
      if (entry.content.url) seenReferenceUrls.add(entry.content.url);
      if (entry.content.resourceId) seenReferenceResourceIds.add(entry.content.resourceId);
    }
  }

  // 3. Surface study source snapshots as reference items (deduplicated against explicitly declared references).
  for (const study of studies) {
    for (const s of study.sources ?? []) {
      if ((s.url && seenReferenceUrls.has(s.url)) || (s.resourceId && seenReferenceResourceIds.has(s.resourceId))) continue;
      const isSnapshot = Boolean(s.resourceId);
      const refEntry = {
        id: `reference:source:${s.id}`,
        category: 'reference',
        kind: isSnapshot ? 'source-snapshot' : 'literature',
        scope: study.id,
        title: s.title,
        subtitle: isSnapshot ? '随包归档的原始参考快照' : '外部权威参考链接（需联网）',
        summary: s.url ? `关联来源：${s.url}` : '随研究专题保存的来源材料。',
        attribution: study.attribution,
        meta: {
          section: 'provenance',
          offlineAvailable: isSnapshot && Boolean(store.resources[s.resourceId]?.text),
          requiresNetwork: Boolean(s.url && !isSnapshot)
        },
        content: {
          access: isSnapshot ? (store.resources[s.resourceId]?.text !== undefined ? 'embedded-markdown' : 'package-ref') : 'external-link',
          ...(s.resourceId ? { resourceId: s.resourceId } : {}),
          ...(s.url ? { url: s.url } : {})
        },
        process: {
          note: study.attribution,
          records: [],
          evidenceIds: s.resourceId ? [s.resourceId] : [],
          limitations: s.url ? ['外部链接需要联网访问；离线可读性取决于是否已归档快照。'] : []
        }
      };
      references.push(refEntry);
      if (s.url) seenReferenceUrls.add(s.url);
      if (s.resourceId) seenReferenceResourceIds.add(s.resourceId);
    }
  }

  return { catalog: { deliverables, references }, mediaPayloads };
}
