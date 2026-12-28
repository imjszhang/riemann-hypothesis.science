import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export const RESEARCH_ARCHIVES_PATH = 'presentation/research/archives.json';

export const EVIDENCE_STATUSES = Object.freeze([
  'author-declaration', 'preprint', 'formal-proof', 'external-check', 'published', 'project-run', 'project-not-run'
]);
export const UPDATE_TYPES = Object.freeze(['new-paper', 'new-proof', 'external-check', 'data-update', 'revision', 'retraction']);
export const RELEVANCE = Object.freeze(['direct', 'related', 'mentioned']);
export const SHELF_CATEGORIES = Object.freeze(['intro', 'paper', 'proof', 'data', 'code']);
export const TOOL_IDS = Object.freeze(['zero-calculator', 'zeta-viewer', 'prime-zero-workbench', 'spacing-stats', 'data-table']);
export const VISUAL_TYPES = Object.freeze(['number-line-region', 'zeros-on-line', 'prime-staircase-waves', 'claim-scope-compare', 'proof-relations', 'timeline']);
export const NODE_KINDS = Object.freeze(['statement', 'result', 'proof', 'verification', 'paper', 'project', 'direction']);
export const CHECK_STATUSES = Object.freeze(['author-declaration', 'preprint', 'formal-proof', 'external-check', 'project-run', 'project-not-run', 'not-found']);

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SOURCE_REF_RE = /^(src:[a-z0-9-]+)#([a-z]+:[a-z0-9.:-]+|[a-z0-9-]+)$/i;

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const isDate = v => typeof v === 'string' && DATE_RE.test(v) && Number.isFinite(Date.parse(v + 'T00:00:00Z'));
const nonEmpty = v => typeof v === 'string' && v.trim().length > 0;
const arr = v => Array.isArray(v);
const unique = (list, label) => {
  const seen = new Set();
  for (const v of list) {
    assert(!seen.has(v), `Duplicate ${label}: ${v}`);
    seen.add(v);
  }
};
const checkEnum = (value, allowed, label) => {
  assert(allowed.includes(value), `${label} has unknown value: ${JSON.stringify(value)}`);
};
const checkEnums = (values, allowed, label) => {
  assert(arr(values) && values.length > 0, `${label} must be a non-empty array`);
  for (const v of values) checkEnum(v, allowed, label);
  assert.equal(new Set(values).size, values.length, `${label} contains duplicates`);
};

export function validateResearchArchives(obj, { checkFiles = null } = {}) {
  assert(isObj(obj), 'Research archives must be an object');
  assert.equal(obj.schemaVersion, 1, 'Unknown research archives schemaVersion');
  assert(isObj(obj.snapshot) && isDate(obj.snapshot.asOf), 'snapshot.asOf must be YYYY-MM-DD');
  assert(Number(obj.snapshot.staleAfterDays) > 0, 'snapshot.staleAfterDays must be positive');
  assert(nonEmpty(obj.snapshot.note), 'snapshot.note required');
  assert(arr(obj.evidenceStatuses), 'evidenceStatuses array required');
  for (const s of EVIDENCE_STATUSES) assert(obj.evidenceStatuses.includes(s), `evidenceStatuses missing ${s}`);

  const topics = arr(obj.topics) ? obj.topics : assert.fail('topics array required');
  unique(topics.map(t => t.id), 'topic id');
  for (const t of topics) { assert(nonEmpty(t.id) && nonEmpty(t.label), 'Topic needs id and label'); }
  const topicIds = new Set(topics.map(t => t.id));

  const sources = arr(obj.sources) ? obj.sources : assert.fail('sources array required');
  unique(sources.map(s => s.id), 'source id');
  const sourceById = new Map();
  for (const s of sources) {
    assert(/^src:[a-z0-9-]+$/.test(s.id), `Invalid source id: ${s.id}`);
    assert(nonEmpty(s.title), `Source ${s.id} missing title`);
    assert(nonEmpty(s.author), `Source ${s.id} missing author`);
    assert(isDate(s.date), `Source ${s.id} missing/invalid date`);
    assert(isDate(s.accessedAt), `Source ${s.id} missing/invalid accessedAt`);
    assert(nonEmpty(s.url), `Source ${s.id} missing url`);
    assert(nonEmpty(s.version), `Source ${s.id} missing version`);
    assert(nonEmpty(s.kind), `Source ${s.id} missing kind`);
    assert(arr(s.anchors) && s.anchors.length > 0, `Source ${s.id} must declare anchors`);
    unique(s.anchors, `anchor in ${s.id}`);
    for (const a of s.anchors) assert(/^([a-z]+:[a-z0-9.:-]+|[a-z0-9-]+)$/i.test(a), `Invalid anchor ${a} in ${s.id}`);
    checkEnums(s.evidenceStatus, EVIDENCE_STATUSES, `source ${s.id} evidenceStatus`);
    sourceById.set(s.id, s);
  }
  const sourceRef = ref => {
    assert(nonEmpty(ref), 'Source reference must be a string');
    const m = SOURCE_REF_RE.exec(ref);
    assert(m, `Invalid source reference format: ${ref}`);
    const src = sourceById.get(m[1]);
    assert(src, `Source reference points to missing source: ${ref}`);
    assert(src.anchors.includes(m[2]), `Source reference points to undeclared anchor: ${ref}`);
    return { sourceId: m[1], anchor: m[2] };
  };

  const claims = arr(obj.claims) ? obj.claims : assert.fail('claims array required');
  unique(claims.map(c => c.id), 'claim id');
  for (const c of claims) {
    assert(/^claim:[a-z0-9-]+$/.test(c.id), `Invalid claim id: ${c.id}`);
    assert(nonEmpty(c.statement) && nonEmpty(c.scope) && nonEmpty(c.notes), `Claim ${c.id} needs statement, scope and notes`);
    checkEnums(c.evidenceStatus, EVIDENCE_STATUSES, `claim ${c.id} evidenceStatus`);
    assert(arr(c.sourceIds) && c.sourceIds.length > 0, `Claim ${c.id} needs sourceIds`);
    for (const sid of c.sourceIds) assert(sourceById.has(sid), `Claim ${c.id} points to missing source ${sid}`);
    checkEnum(c.checkedBy, ['author', 'external', 'project'], `claim ${c.id} checkedBy`);
    checkEnum(c.projectExecution, ['run', 'not-run'], `claim ${c.id} projectExecution`);
  }

  const map = isObj(obj.map) ? obj.map : assert.fail('map object required');
  const nodes = arr(map.nodes) ? map.nodes : assert.fail('map.nodes required');
  unique(nodes.map(n => n.id), 'map node id');
  const nodeIds = new Set(nodes.map(n => n.id));
  for (const n of nodes) {
    assert(/^node:[a-z0-9-]+$/.test(n.id), `Invalid node id: ${n.id}`);
    assert(nonEmpty(n.label) && nonEmpty(n.summary), `Node ${n.id} needs label and summary`);
    checkEnum(n.kind, NODE_KINDS, `node ${n.id} kind`);
    if (n.date !== null) assert(/^\d{4}(-\d{2}-\d{2})?$/.test(n.date), `Node ${n.id} date must be YYYY, YYYY-MM-DD or null`);
  }
  const edges = arr(map.edges) ? map.edges : assert.fail('map.edges required');
  for (const e of edges) {
    assert(nodeIds.has(e.from), `Edge points to missing node: ${e.from}`);
    assert(nodeIds.has(e.to), `Edge points to missing node: ${e.to}`);
    assert(e.from !== e.to, `Self edge on ${e.from}`);
    assert(nonEmpty(e.kind) && nonEmpty(e.label), 'Edge needs kind and label');
  }
  const timeline = arr(map.timeline) ? map.timeline : assert.fail('map.timeline required');
  for (const t of timeline) {
    assert(/^\d{4}(-\d{2}-\d{2})?$/.test(t.date), `Timeline entry needs YYYY or YYYY-MM-DD date: ${JSON.stringify(t)}`);
    assert(nonEmpty(t.label), 'Timeline entry needs label');
    assert(nodeIds.has(t.nodeId), `Timeline points to missing node: ${t.nodeId}`);
  }

  const storyboards = arr(obj.storyboards) ? obj.storyboards : assert.fail('storyboards array required');
  unique(storyboards.map(s => s.id), 'storyboard id');
  const storyboardById = new Map();
  for (const sb of storyboards) {
    assert(/^sb:[a-z0-9-]+$/.test(sb.id), `Invalid storyboard id: ${sb.id}`);
    assert(nonEmpty(sb.title), `Storyboard ${sb.id} missing title`);
    assert(Number(sb.targetDuration) > 0, `Storyboard ${sb.id} targetDuration must be positive`);
    checkEnum(sb.language, ['zh', 'en'], `storyboard ${sb.id} language`);
    checkEnum(sb.difficulty, ['beginner', 'intermediate', 'research'], `storyboard ${sb.id} difficulty`);
    assert(arr(sb.focus) && sb.focus.length > 0, `Storyboard ${sb.id} needs focus`);
    assert(arr(sb.shots) && sb.shots.length > 0, `Storyboard ${sb.id} needs shots`);
    unique(sb.shots.map(s => s.id), `shot id in ${sb.id}`);
    let total = 0;
    for (const shot of sb.shots) {
      assert(nonEmpty(shot.id), `Shot in ${sb.id} missing id`);
      assert(nonEmpty(shot.narration), `Shot ${shot.id} missing narration`);
      if (shot.narrationEn !== undefined) assert(nonEmpty(shot.narrationEn), `Shot ${shot.id} narrationEn empty`);
      assert(isObj(shot.visual) && VISUAL_TYPES.includes(shot.visual.type), `Shot ${shot.id} has invalid visual type`);
      assert(isObj(shot.visual.params), `Shot ${shot.id} visual.params must be an object`);
      sourceRef(shot.sourceRef);
      assert(isObj(shot.data), `Shot ${shot.id} data must be an object`);
      assert(Number(shot.duration) > 0, `Shot ${shot.id} duration must be positive`);
      total += Number(shot.duration);
    }
    assert(total > 0, `Storyboard ${sb.id} total duration must be positive`);
    storyboardById.set(sb.id, sb);
  }

  const archives = arr(obj.archives) ? obj.archives : assert.fail('archives array required');
  unique(archives.map(a => a.id), 'archive id');
  const archiveById = new Map();
  for (const a of archives) {
    assert(/^archive:[a-z0-9-]+$/.test(a.id), `Invalid archive id: ${a.id}`);
    for (const key of ['title', 'oneLine', 'scope', 'statement', 'version']) assert(nonEmpty(a[key]), `Archive ${a.id} missing ${key}`);
    assert(isDate(a.date), `Archive ${a.id} missing/invalid date`);
    assert(isDate(a.updatedAt), `Archive ${a.id} missing/invalid updatedAt`);
    checkEnum(a.shelfCategory, SHELF_CATEGORIES, `archive ${a.id} shelfCategory`);
    assert(arr(a.sourceIds) && a.sourceIds.length > 0, `Archive ${a.id} needs sourceIds`);
    for (const sid of a.sourceIds) assert(sourceById.has(sid), `Archive ${a.id} points to missing source ${sid}`);
    checkEnums(a.evidenceStatus, EVIDENCE_STATUSES, `archive ${a.id} evidenceStatus`);
    assert(arr(a.checks) && a.checks.length > 0, `Archive ${a.id} needs checks`);
    for (const c of a.checks) {
      assert(nonEmpty(c.who) && nonEmpty(c.what), `Archive ${a.id} check needs who and what`);
      assert(isDate(c.date), `Archive ${a.id} check needs date`);
      checkEnum(c.status, CHECK_STATUSES, `archive ${a.id} check status`);
      assert(arr(c.sourceIds) && c.sourceIds.length > 0, `Archive ${a.id} check needs sourceIds`);
      for (const sid of c.sourceIds) assert(sourceById.has(sid), `Archive ${a.id} check points to missing source ${sid}`);
    }
    const rel = a.relations;
    assert(isObj(rel), `Archive ${a.id} needs relations`);
    for (const key of ['buildsOn', 'advances', 'updatedBy', 'comparesWith']) {
      assert(arr(rel[key]), `Archive ${a.id} relations.${key} must be an array`);
      for (const nid of rel[key]) assert(nodeIds.has(nid), `Archive ${a.id} relations.${key} points to missing node ${nid}`);
    }
    const itp = a.interpretations;
    assert(isObj(itp), `Archive ${a.id} needs interpretations`);
    assert(nonEmpty(itp.oneLine), `Archive ${a.id} oneLine interpretation required`);
    assert(arr(itp.threeMinute) && itp.threeMinute.length >= 2, `Archive ${a.id} needs threeMinute paragraphs`);
    assert(arr(itp.closeReading) && itp.closeReading.length > 0, `Archive ${a.id} needs closeReading`);
    for (const cr of itp.closeReading) {
      sourceRef(cr.ref);
      assert(nonEmpty(cr.plain), `Archive ${a.id} closeReading needs plain text`);
      assert(arr(cr.terms), `Archive ${a.id} closeReading needs terms array`);
      assert(nonEmpty(cr.prereq), `Archive ${a.id} closeReading needs prereq`);
    }
    const st = itp.structure;
    assert(isObj(st), `Archive ${a.id} needs structure`);
    assert(arr(st.premises) && st.premises.length > 0, `Archive ${a.id} structure needs premises`);
    assert(arr(st.steps) && st.steps.length > 0, `Archive ${a.id} structure needs steps`);
    for (const s of st.steps) { assert(nonEmpty(s.text), `Archive ${a.id} step text required`); assert.equal(typeof s.verified, 'boolean', `Archive ${a.id} step verified must be boolean`); }
    assert(nonEmpty(st.conclusion), `Archive ${a.id} structure needs conclusion`);
    assert(arr(st.unverified), `Archive ${a.id} structure needs unverified array`);
    if (a.storyboardId !== null) {
      assert(storyboardById.has(a.storyboardId), `Archive ${a.id} points to missing storyboard ${a.storyboardId}`);
      assert.equal(storyboardById.get(a.storyboardId).archiveId, a.id, `Storyboard ${a.storyboardId} archiveId mismatch`);
    }
    assert(arr(a.tools), `Archive ${a.id} tools must be an array`);
    for (const t of a.tools) checkEnum(t, TOOL_IDS, `archive ${a.id} tool`);
    assert(arr(a.data), `Archive ${a.id} data must be an array`);
    for (const p of a.data) {
      assert(nonEmpty(p), `Archive ${a.id} has empty data path`);
      if (checkFiles) checkFiles(p, `archive ${a.id} data`);
    }
    assert(arr(a.topics) && a.topics.length > 0, `Archive ${a.id} needs topics`);
    for (const t of a.topics) assert(topicIds.has(t), `Archive ${a.id} points to unknown topic ${t}`);
    checkEnum(a.level, ['beginner', 'intermediate', 'research'], `archive ${a.id} level`);
    assert(isObj(a.bibtex), `Archive ${a.id} needs bibtex fields`);
    for (const key of ['entryType', 'key', 'title', 'year']) assert(nonEmpty(a.bibtex[key]), `Archive ${a.id} bibtex missing ${key}`);
    assert.equal(typeof a.humanReviewed, 'boolean', `Archive ${a.id} humanReviewed must be boolean`);
    archiveById.set(a.id, a);
  }
  for (const sb of storyboards) assert(archiveById.has(sb.archiveId), `Storyboard ${sb.id} points to missing archive ${sb.archiveId}`);
  for (const node of nodes) {
    if (node.archiveId != null) assert(archiveById.has(node.archiveId), `Map node ${node.id} points to missing archive ${node.archiveId}`);
  }

  const updates = arr(obj.updates) ? obj.updates : assert.fail('updates array required');
  unique(updates.map(u => u.id), 'update id');
  for (const u of updates) {
    assert(/^upd:[a-z0-9-]+$/.test(u.id), `Invalid update id: ${u.id}`);
    for (const key of ['date', 'collectedAt', 'lastCheckedAt']) assert(isDate(u[key]), `Update ${u.id} ${key} must be YYYY-MM-DD`);
    checkEnum(u.type, UPDATE_TYPES, `update ${u.id} type`);
    checkEnum(u.relevance, RELEVANCE, `update ${u.id} relevance`);
    checkEnums(u.evidenceStatus, EVIDENCE_STATUSES, `update ${u.id} evidenceStatus`);
    assert(nonEmpty(u.oneLine) && nonEmpty(u.why), `Update ${u.id} needs oneLine and why`);
    assert(arr(u.affectsNodes) && u.affectsNodes.length > 0, `Update ${u.id} needs affectsNodes`);
    for (const nid of u.affectsNodes) assert(nodeIds.has(nid), `Update ${u.id} affects missing node ${nid}`);
    assert(arr(u.changes), `Update ${u.id} changes must be an array`);
    if (u.archiveId !== null) assert(archiveById.has(u.archiveId), `Update ${u.id} points to missing archive ${u.archiveId}`);
    assert(arr(u.sourceIds) && u.sourceIds.length > 0, `Update ${u.id} needs sourceIds`);
    for (const sid of u.sourceIds) assert(sourceById.has(sid), `Update ${u.id} points to missing source ${sid}`);
    assert(arr(u.topics) && u.topics.length > 0, `Update ${u.id} needs topics`);
    for (const t of u.topics) assert(topicIds.has(t), `Update ${u.id} points to unknown topic ${t}`);
    assert.equal(typeof u.featured, 'boolean', `Update ${u.id} featured must be boolean`);
    assert.equal(typeof u.humanReviewed, 'boolean', `Update ${u.id} humanReviewed must be boolean`);
  }
  const featured = updates.filter(u => u.featured);
  assert(featured.length >= 3, 'At least three featured updates are required for the entrance wall');

  const actual = {
    sources: sources.length,
    claims: claims.length,
    archives: archives.length,
    storyboards: storyboards.length,
    updates: updates.length,
    mapNodes: nodes.length,
    mapEdges: edges.length,
    timeline: timeline.length
  };
  assert(isObj(obj.counts), 'counts object required');
  for (const [key, n] of Object.entries(actual)) {
    assert.equal(obj.counts[key], n, `Stale count for ${key}: declared ${obj.counts[key]} vs actual ${n}`);
  }
  for (const key of Object.keys(obj.counts)) assert(key in actual, `Unknown count key: ${key}`);

  return {
    ...actual,
    snapshotAsOf: obj.snapshot.asOf,
    byId: { source: sourceById, archive: archiveById, storyboard: storyboardById },
    topics: topics.length
  };
}

export async function loadResearchArchives(projectRoot, { checkFiles = null } = {}) {
  const path = resolve(projectRoot, RESEARCH_ARCHIVES_PATH);
  const raw = await readFile(path, 'utf8');
  assert(Buffer.byteLength(raw, 'utf8') <= 512 * 1024, 'Research archives JSON must stay under 512 KB');
  let obj;
  try { obj = JSON.parse(raw); } catch (e) { throw new Error('Research archives JSON is not valid JSON: ' + e.message); }
  const summary = validateResearchArchives(obj, { checkFiles });
  return { obj, raw, summary, path };
}
