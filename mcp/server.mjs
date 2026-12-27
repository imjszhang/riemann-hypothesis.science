#!/usr/bin/env node
/* Zero-dependency stdio MCP Server for riemann-hypothesis.science 3D classroom & research archives.
 * Connects to the local HTTP/SSE classroom bridge (auto-starting one on 127.0.0.1 if .local/build/presentation.html exists). */
import { createInterface } from 'node:readline';
import { execFile } from 'node:child_process';
import { constants as fsConstants } from 'node:fs';
import { readFile, access, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { startBridgeServer } from './bridge.mjs';

const execFileAsync = promisify(execFile);
const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PROTOCOL_VERSION = '2024-11-05';

const SHELF_BOOKS = [
  { id: 'archive:oai-family-003', tier: 0, title: 'Family 003（7/8 无零半平面）' },
  { id: 'archive:alpoge-rh', tier: 0, title: 'Alpöge 证明（完整 RH · Lean）' },
  { id: 'archive:oai-family-384', tier: 0, title: 'Family 384（扩展黎曼猜想）' },
  { id: 'lit:riemann-1859-wilkins', tier: 0, title: '1859 黎曼原稿' },
  { id: 'ref:lean-joint-statement', tier: 0, title: 'Lean 联合声明' },
  { id: 'book:open-questions', tier: 0, title: '未解之谜与展望' },
  { id: 'book:claims-registry', tier: 0, title: '主张边界登记册' },
  { id: 'guide:beginner-start', tier: 1, title: '零基础入门' },
  { id: 'kb:source-guide', tier: 1, title: '7/8 与 1/2 导读' },
  { id: 'guide:resource-roadmap', tier: 1, title: '选读路线图' },
  { id: 'book:du-sautoy-music-of-the-primes', tier: 1, title: '素数的音乐' },
  { id: 'book:derbyshire-prime-obsession', tier: 1, title: '素数之恋' },
  { id: 'book:mazur-stein-primes-rh', tier: 1, title: '素数与 RH' },
  { id: 'book:edwards-riemanns-zeta', tier: 1, title: '黎曼 ζ 函数' },
  { id: 'book:titchmarsh-zeta', tier: 1, title: 'ζ 函数理论' },
  { id: 'book:python-starters', tier: 2, title: 'Python 手册（5 套独立复现脚本）' },
  { id: 'lit:bombieri-clay-2000', tier: 2, title: 'Bombieri 综述' },
  { id: 'lit:conrey-ams-2003', tier: 2, title: 'Conrey 综述' },
  { id: 'archive:arxiv-2612-41354', tier: 2, title: 'Sono · QRH (arXiv:2612.41354)' },
  { id: 'archive:arxiv-2612-39589', tier: 2, title: 'Conrey 极值 (arXiv:2612.39589)' },
  { id: 'archive:arxiv-2612-39031', tier: 2, title: 'Eto 张量几何 (arXiv:2612.39031)' },
  { id: 'ref:lmfdb-zeros', tier: 2, title: 'LMFDB 零点表' },
  { id: 'ref:dlmf-zeros', tier: 2, title: 'DLMF / mpmath 文档' }
];

const ALLOWLISTED_SCRIPTS = {
  zero_calculator: 'research/starters/zero_calculator.py',
  zero_spacing: 'research/starters/zero_spacing.py',
  zeta_value: 'research/starters/zeta_value.py',
  explore_prime_waves: 'research/starters/explore_prime_waves.py',
  explore_critical_strip_map: 'research/starters/explore_critical_strip_map.py'
};

const HIDDEN_ARCHIVE_IDS = new Set(['archive:project-zero-precision']);
const HIDDEN_SOURCE_IDS = new Set(['src:project-n40', 'src:open-science-145']);
const HIDDEN_CATALOG_IDS = new Set(['deliverable:experiment:openai-7-8']);

const TOOL_DEFS = [
  {
    name: 'classroom_get_state',
    description: '读取 3D 教室当前状态（所处站点、聚焦黑板、翻开书本及页码、后墙放映厅镜头、iPad 看板状态与已钉入卡片数）。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'classroom_go',
    description: '切换 3D 场景站点（isles/waves/lamps/sea/room/front），或调节场景状态（第 N 盏灯、昼夜、波浪数、间距珠等）。',
    inputSchema: {
      type: 'object',
      properties: {
        place: { type: 'string', enum: ['isles', 'waves', 'lamps', 'sea', 'room', 'front'] },
        night: { type: 'boolean', description: 'true 为夜晚模式，false 为白天模式' },
        zero: { type: 'integer', minimum: 1, maximum: 100, description: '03 灯站选中的零点编号（1–100）' },
        waves: { type: 'integer', minimum: 0, maximum: 100, description: '叠加的零点波数量' },
        isle: { type: 'integer', description: '01 台阶站定位的数' },
        era: { type: 'string', enum: ['1896', '2026'], description: '04 红线站无零区边界' },
        detuned: { type: 'boolean', description: '是否把第一零点假设性地推离 1/2 线' },
        spread: { type: 'boolean', description: '03 灯站是否排开 3D 间距珠' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'classroom_focus_board',
    description: '将教室镜头拉近到北墙指定黑板（1–6 号；传 0 返回黑板全景）。1=1859起点, 2=临界带地图, 3=Family 003, 4=Alpöge, 5=Family 384, 6=数值验证≠证明。',
    inputSchema: {
      type: 'object',
      required: ['slot'],
      properties: { slot: { type: 'integer', minimum: 0, maximum: 6 } },
      additionalProperties: false
    }
  },
  {
    name: 'classroom_open_book',
    description: '操控东墙 3 层大书架：抽出指定书本并翻到指定页码/章节，或仅转身看书架（action="shelf"）、合上书（action="close"）。',
    inputSchema: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['open', 'shelf', 'close'], default: 'open' },
        bookId: { type: 'string', description: '书籍 ID，如 archive:alpoge-rh、archive:oai-family-003、archive:oai-family-384、book:open-questions、book:python-starters、book:claims-registry' },
        page: { type: 'integer', minimum: 1, description: '1-indexed 目标页码' },
        chapter: { type: 'string', description: '章节标签模糊匹配（如“核对”、“三分钟”、“逐段精读”）' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'classroom_cinema',
    description: '操控后墙白墙 3D 放映厅：切换短片、跳到指定镜头、播放/暂停、切中/英字幕，或退出回黑板全景。',
    inputSchema: {
      type: 'object',
      properties: {
        filmId: { type: 'string', description: 'sb:family-003 | sb:alpoge-rh | sb:family-384（也可传对应 archiveId）' },
        shot: { type: 'integer', minimum: 1, description: '跳到第 N 镜（1-indexed）' },
        play: { type: 'boolean', description: 'true 播放，false 暂停在当前镜头' },
        lang: { type: 'string', enum: ['zh', 'en'] },
        close: { type: 'boolean', description: 'true 退出放映厅并回黑板全景' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'classroom_ipad',
    description: '拿起或放下桌角 iPad 纯研究看板，并可切换“总览 / 动态”视图或脉络子标签（对比 / 时间线 / 关系图）。',
    inputSchema: {
      type: 'object',
      properties: {
        open: { type: 'boolean', description: 'true 拿起 iPad，false 放下 iPad' },
        view: { type: 'string', enum: ['home', 'feed'] },
        mapMode: { type: 'string', enum: ['compare', 'timeline', 'graph'] }
      },
      additionalProperties: false
    }
  },
  {
    name: 'research_search',
    description: '按关键词检索项目档案、东墙书架藏书、原始来源与主张边界（自动过滤已清理的历史 N20/N40 条目）。',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string' },
        limit: { type: 'integer', minimum: 1, maximum: 30, default: 10 }
      },
      additionalProperties: false
    }
  },
  {
    name: 'research_read',
    description: '按 ID 读取完整档案详情、来源链接、书架元数据或短片分镜脚本（如 archive:alpoge-rh、sb:family-384、book:open-questions）。',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: { id: { type: 'string' } },
      additionalProperties: false
    }
  },
  {
    name: 'research_run_script',
    description: '在本机直接运行仓库内 5 套白名单 Python 数值脚本（使用 execFile 无 shell 拼接），返回真实计算输出与诚实边界提示。',
    inputSchema: {
      type: 'object',
      required: ['script'],
      properties: {
        script: { type: 'string', enum: Object.keys(ALLOWLISTED_SCRIPTS) },
        first: { type: 'integer', minimum: 1, maximum: 5000 },
        last: { type: 'integer', minimum: 1, maximum: 5000 },
        tMin: { type: 'number', minimum: 0.1, maximum: 10000 },
        tMax: { type: 'number', minimum: 0.1, maximum: 10000 },
        bins: { type: 'integer', minimum: 3, maximum: 60 },
        sigma: { type: 'number', minimum: -5, maximum: 5 },
        t: { type: 'number', minimum: -10000, maximum: 10000 },
        dps: { type: 'integer', minimum: 10, maximum: 80 },
        maxX: { type: 'integer', minimum: 10, maximum: 500 },
        ks: { type: 'string', description: '逗号分隔零点个数，如 "0,20,50"' }
      },
      additionalProperties: false
    }
  },
  {
    name: 'board_manage',
    description: '管理桌角 iPad “动态”看板上的 Agent 研究卡片（pin 钉入新卡片 / remove 移除 / clear 清空 / list 查看），会实时同步到打开的 3D 教室。',
    inputSchema: {
      type: 'object',
      required: ['op'],
      properties: {
        op: { type: 'string', enum: ['pin', 'remove', 'clear', 'list'] },
        id: { type: 'string', description: 'op=remove 时必填' },
        card: {
          type: 'object',
          description: 'op=pin 时必填',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            kind: { type: 'string', enum: ['experiment', 'check', 'note', 'paper', 'comparison'] },
            summary: { type: 'string' },
            metrics: {
              type: 'array',
              items: {
                type: 'object',
                required: ['label', 'value'],
                properties: { label: { type: 'string' }, value: { type: 'string' } }
              }
            },
            details: { type: 'string' },
            source: { type: 'string' },
            evidenceStatus: { type: 'string' }
          },
          required: ['title', 'summary']
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'cinema_publish_film',
    description: '发布一部纯 HTML 代码电影短片（1–16 镜声明式 JSON 剧本，1080p 暗幕渲染）到后墙放映厅，默认自动转身并从第 1 镜开始播放。',
    inputSchema: {
      type: 'object',
      required: ['film'],
      properties: {
        autoplay: { type: 'boolean', default: true, description: '发布后是否自动切入后墙放映厅播放' },
        film: {
          type: 'object',
          required: ['title', 'shots'],
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            shortLabel: { type: 'string' },
            question: { type: 'string' },
            evidenceStatus: { type: 'string' },
            shots: {
              type: 'array',
              minItems: 1,
              maxItems: 16,
              items: {
                type: 'object',
                required: ['narration', 'visual'],
                properties: {
                  id: { type: 'string' },
                  title: { type: 'string' },
                  kicker: { type: 'string' },
                  evidenceStatus: { type: 'string' },
                  narration: { type: 'string' },
                  narrationEn: { type: 'string' },
                  duration: { type: 'number', minimum: 2, maximum: 30 },
                  sourceRef: { type: 'string' },
                  visual: {
                    type: 'object',
                    required: ['type'],
                    properties: {
                      type: {
                        type: 'string',
                        enum: [
                          'title-card', 'formula-spotlight', 'number-line-region',
                          'zeros-on-line', 'prime-staircase-waves', 'spacing-gue',
                          'claim-scope-compare', 'proof-relations', 'timeline', 'takeaway-card'
                        ]
                      },
                      params: { type: 'object' }
                    }
                  }
                }
              }
            }
          }
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'cinema_manage_films',
    description: '管理本地片库（.local/user-films/）中的用户/Agent 生成短片：列表、置顶/取消置顶、重命名、移除、清理未置顶与孤儿语音缓存、清空。',
    inputSchema: {
      type: 'object',
      required: ['op'],
      properties: {
        op: { type: 'string', enum: ['list', 'remove', 'clear', 'pin', 'unpin', 'rename', 'prune'] },
        id: { type: 'string', description: 'op=remove|pin|unpin|rename 时必填' },
        shortLabel: { type: 'string', description: 'op=rename 时可选短标签（1-18 字）' },
        title: { type: 'string', description: 'op=rename 时可选完整标题' },
        removeUnpinned: { type: 'boolean', description: 'op=prune 时是否移除未置顶短片，默认 true' }
      },
      additionalProperties: false
    }
  }
];

function numArg(val, name, min, max, fallback) {
  if (val === undefined || val === null) return fallback;
  const n = Number(val);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(`Invalid parameter ${name}: must be between ${min} and ${max}`);
  return n;
}

async function resolvePythonBin(rootDir) {
  if (process.env.RIEMANN_PYTHON && process.env.RIEMANN_PYTHON.trim()) {
    return process.env.RIEMANN_PYTHON.trim();
  }
  const candidates = [
    resolve(rootDir, '.local/research-venv/bin/python3'),
    resolve(rootDir, '.venv/bin/python3')
  ];
  for (const cand of candidates) {
    try {
      await access(cand, fsConstants.X_OK);
      return cand;
    } catch {}
  }
  return 'python3';
}

function buildScriptArgs(script, params, tmpOutDir, rootDir) {
  const dps = Math.round(numArg(params.dps, 'dps', 10, 80, script === 'zeta_value' ? 30 : 15));
  if (script === 'zero_calculator') {
    if (params.tMin !== undefined || params.tMax !== undefined) {
      const tMin = numArg(params.tMin, 'tMin', 0.1, 10000, 10);
      const tMax = numArg(params.tMax, 'tMax', tMin, 10000, Math.max(tMin, 50));
      return ['--t-min', String(tMin), '--t-max', String(tMax), '--dps', String(dps)];
    }
    const first = Math.round(numArg(params.first, 'first', 1, 5000, 1));
    const last = Math.round(numArg(params.last, 'last', first, 5000, Math.min(first + 19, 5000)));
    return ['--first', String(first), '--last', String(last), '--dps', String(dps)];
  }
  if (script === 'zero_spacing') {
    const first = Math.round(numArg(params.first, 'first', 1, 5000, 1));
    const last = Math.round(numArg(params.last, 'last', first + 1, 5000, Math.max(first + 1, 100)));
    const bins = Math.round(numArg(params.bins, 'bins', 3, 60, 15));
    return ['--first', String(first), '--last', String(last), '--bins', String(bins), '--dps', String(dps)];
  }
  if (script === 'zeta_value') {
    const sigma = numArg(params.sigma, 'sigma', -5, 5, 0.5);
    const t = numArg(params.t, 't', -10000, 10000, 14.134725);
    return ['--sigma', String(sigma), '--t', String(t), '--dps', String(dps)];
  }
  if (script === 'explore_prime_waves') {
    const maxX = Math.round(numArg(params.maxX, 'maxX', 10, 500, 100));
    const ksRaw = String(params.ks || '0,20,50').trim();
    if (!/^\d+(,\d+)*$/.test(ksRaw)) throw new Error('Invalid ks parameter: expected comma-separated integers');
    return ['--zeros-csv', join(rootDir, 'presentation/assets/zeros-100.csv'), '--max-x', String(maxX), '--ks', ksRaw, '--out-dir', tmpOutDir];
  }
  if (script === 'explore_critical_strip_map') {
    return ['--out-dir', tmpOutDir, '--zeros-csv', join(rootDir, 'presentation/assets/zeros-100.csv')];
  }
  throw new Error(`Unsupported script: ${script}`);
}

export async function createMcpHandler({
  rootDir = SERVER_ROOT,
  bridgeUrl = process.env.RIEMANN_BRIDGE_URL || `http://127.0.0.1:${process.env.RIEMANN_BRIDGE_PORT || 4173}`,
  autoServe = process.env.RIEMANN_MCP_NO_AUTO_SERVE !== '1',
  outDir = resolve(rootDir, '.local/build'),
  boardFilePath = resolve(rootDir, '.local/research-board.json')
} = {}) {
  let archives = null;
  let catalog = null;
  let autoServer = null;
  let resolvedBridgeUrl = bridgeUrl.replace(/\/+$/, '');

  async function loadData() {
    if (!archives) {
      archives = JSON.parse(await readFile(resolve(rootDir, 'presentation/research/archives.json'), 'utf8'));
    }
    if (!catalog) {
      catalog = JSON.parse(await readFile(resolve(rootDir, 'presentation/catalog.json'), 'utf8'));
    }
  }

  async function ensureBridge() {
    try {
      const r = await fetch(`${resolvedBridgeUrl}/api/classroom/board`, { signal: AbortSignal.timeout(800) });
      if (r.ok) return resolvedBridgeUrl;
    } catch {}
    if (!autoServe) throw new Error(`Classroom bridge not reachable at ${resolvedBridgeUrl}. Start it with "npm run preview".`);
    if (autoServer) {
      resolvedBridgeUrl = autoServer.url;
      return resolvedBridgeUrl;
    }
    try {
      await access(resolve(outDir, 'presentation.html'));
    } catch {
      throw new Error(`Built presentation missing at ${resolve(outDir, 'presentation.html')}. Run "npm run presentation:build:local" first.`);
    }
    const preferredPort = Number(new URL(resolvedBridgeUrl).port) || 4173;
    autoServer = await startBridgeServer({ outDir, rootDir, port: preferredPort, boardFilePath });
    resolvedBridgeUrl = autoServer.url;
    console.error(`[riemann-mcp] auto-started classroom bridge at ${autoServer.previewUrl}`);
    return resolvedBridgeUrl;
  }

  async function bridgeGet(path) {
    const base = await ensureBridge();
    const r = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(3000) });
    if (!r.ok) throw new Error(`Bridge GET ${path} failed: HTTP ${r.status}`);
    return r.json();
  }

  async function bridgePost(path, body) {
    const base = await ensureBridge();
    const r = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(7000)
    });
    if (!r.ok) throw new Error(`Bridge POST ${path} failed: HTTP ${r.status}`);
    return r.json();
  }

  async function callTool(name, args = {}) {
    await loadData();
    switch (name) {
      case 'classroom_get_state': {
        return bridgeGet('/api/classroom/state');
      }
      case 'classroom_go': {
        const { place, ...rest } = args || {};
        if (place) {
          const goRes = await bridgePost('/api/classroom/command', { action: 'goToPlace', params: { place, inside: place === 'room' } });
          if (Object.keys(rest).length) {
            return bridgePost('/api/classroom/command', { action: 'setShared', params: rest });
          }
          return goRes;
        }
        if (Object.keys(rest).length) {
          return bridgePost('/api/classroom/command', { action: 'setShared', params: rest });
        }
        return bridgeGet('/api/classroom/state');
      }
      case 'classroom_focus_board': {
        return bridgePost('/api/classroom/command', { action: 'focusBoard', params: { slot: Number(args.slot) } });
      }
      case 'classroom_open_book': {
        const act = args.action || 'open';
        if (act === 'shelf') return bridgePost('/api/classroom/command', { action: 'focusShelf', params: {} });
        if (act === 'close') return bridgePost('/api/classroom/command', { action: 'closeBook', params: { keepShelf: true } });
        if (!args.bookId) throw new Error('bookId is required when action="open"');
        return bridgePost('/api/classroom/command', { action: 'openBook', params: { bookId: args.bookId, page: args.page, chapter: args.chapter } });
      }
      case 'classroom_cinema': {
        if (args.close) return bridgePost('/api/classroom/command', { action: 'exitCinema', params: { resetCamera: true } });
        return bridgePost('/api/classroom/command', {
          action: 'openCinema',
          params: {
            filmId: args.filmId || null,
            shot: args.shot ?? null,
            autoplay: args.play !== false,
            lang: args.lang || null
          }
        });
      }
      case 'classroom_ipad': {
        if (args.open === false) return bridgePost('/api/classroom/command', { action: 'closeIpad', params: {} });
        return bridgePost('/api/classroom/command', {
          action: 'openIpad',
          params: { view: args.view || 'home', mapMode: args.mapMode }
        });
      }
      case 'research_search': {
        const q = String(args.query || '').trim().toLowerCase();
        const limit = Math.max(1, Math.min(30, Number(args.limit) || 10));
        if (!q) return { query: '', books: SHELF_BOOKS.slice(0, limit), archives: [], sources: [], claims: [] };
        const match = str => String(str || '').toLowerCase().includes(q);
        const books = SHELF_BOOKS.filter(b => match(b.id) || match(b.title)).slice(0, limit);
        const foundArchives = (archives.archives || [])
          .filter(a => !HIDDEN_ARCHIVE_IDS.has(a.id) && (match(a.id) || match(a.title) || match(a.oneLine) || match(a.statement) || match(a.scope)))
          .map(a => ({ id: a.id, title: a.title, date: a.date, oneLine: a.oneLine, evidenceStatus: a.evidenceStatus }))
          .slice(0, limit);
        const foundSources = (archives.sources || [])
          .filter(s => !HIDDEN_SOURCE_IDS.has(s.id) && (match(s.id) || match(s.title) || match(s.author) || match(s.url)))
          .map(s => ({ id: s.id, title: s.title, author: s.author, date: s.date, url: s.url }))
          .slice(0, limit);
        const foundClaims = (archives.claims || [])
          .filter(c => !/N20|N40|Open-Science/.test(`${c.id} ${c.statement} ${c.scope}`) && (match(c.id) || match(c.statement) || match(c.scope)))
          .slice(0, limit);
        return { query: args.query, books, archives: foundArchives, sources: foundSources, claims: foundClaims };
      }
      case 'research_read': {
        const id = String(args.id || '').trim();
        if (!id || HIDDEN_ARCHIVE_IDS.has(id) || HIDDEN_SOURCE_IDS.has(id) || HIDDEN_CATALOG_IDS.has(id)) {
          throw new Error(`Item not found or hidden: ${id}`);
        }
        const arch = (archives.archives || []).find(a => a.id === id);
        if (arch) return { kind: 'archive', data: arch };
        const sb = (archives.storyboards || []).find(s => s.id === id);
        if (sb) return { kind: 'storyboard', data: sb };
        const src = (archives.sources || []).find(s => s.id === id);
        if (src) return { kind: 'source', data: src };
        const cat = (catalog.resources || []).find(r => r.id === id);
        if (cat) return { kind: 'catalog', data: cat };
        const shelf = SHELF_BOOKS.find(b => b.id === id);
        if (shelf) return { kind: 'book', data: shelf };
        throw new Error(`Unknown research id: ${id}`);
      }
      case 'research_run_script': {
        const script = String(args.script || '').trim();
        const relPath = ALLOWLISTED_SCRIPTS[script];
        if (!relPath) throw new Error(`Script not allowlisted: ${script}`);
        const absPath = resolve(rootDir, relPath);
        const pyBin = await resolvePythonBin(rootDir);
        const tmpOut = await mkdtemp(join(tmpdir(), 'rh-mcp-'));
        try {
          const pyArgs = [absPath, ...buildScriptArgs(script, args, tmpOut, rootDir)];
          const { stdout, stderr } = await execFileAsync(pyBin, pyArgs, {
            cwd: rootDir,
            timeout: 20000,
            maxBuffer: 512 * 1024
          });
          return {
            script,
            python: pyBin,
            command: `${pyBin} ${relPath} ${pyArgs.slice(1).join(' ')}`,
            stdout: stdout.trim().slice(0, 12000),
            stderr: stderr.trim().slice(0, 2000),
            limits: '本机有限数值计算结果，不构成黎曼猜想或无零区域定理的证明。'
          };
        } finally {
          await rm(tmpOut, { recursive: true, force: true }).catch(() => {});
        }
      }
      case 'board_manage': {
        return bridgePost('/api/classroom/board', args);
      }
      case 'cinema_publish_film': {
        return bridgePost('/api/classroom/films', { op: 'publish', film: args.film, autoplay: args.autoplay !== false });
      }
      case 'cinema_manage_films': {
        if (args.op === 'unpin') {
          return bridgePost('/api/classroom/films', { op: 'pin', id: args.id, pinned: false });
        }
        if (args.op === 'pin') {
          return bridgePost('/api/classroom/films', { op: 'pin', id: args.id, pinned: true });
        }
        return bridgePost('/api/classroom/films', {
          op: args.op,
          id: args.id,
          ...(args.shortLabel !== undefined ? { shortLabel: args.shortLabel } : {}),
          ...(args.title !== undefined ? { title: args.title } : {}),
          ...(args.removeUnpinned !== undefined ? { removeUnpinned: args.removeUnpinned } : {})
        });
      }
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return null;
    const { id, method, params } = msg;
    const isNotification = id === undefined || id === null;

    if (method === 'notifications/initialized' || method === 'initialized') return null;

    try {
      let result;
      if (method === 'initialize') {
        result = {
          protocolVersion: params?.protocolVersion || PROTOCOL_VERSION,
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: 'riemann-hypothesis-classroom', version: '0.2.0-alpha.1' }
        };
      } else if (method === 'ping') {
        result = {};
      } else if (method === 'tools/list') {
        result = { tools: TOOL_DEFS };
      } else if (method === 'tools/call') {
        const data = await callTool(params?.name, params?.arguments || {});
        result = { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      } else if (method === 'resources/list') {
        await loadData();
        result = {
          resources: [
            { uri: 'riemann://shelf/catalog', name: '东墙书架目录（23 册藏书）', mimeType: 'application/json' },
            { uri: 'riemann://archives/summary', name: '核心研究档案摘要', mimeType: 'application/json' },
            { uri: 'riemann://classroom/state', name: '3D 教室当前实时状态', mimeType: 'application/json' }
          ]
        };
      } else if (method === 'resources/read') {
        await loadData();
        const uri = String(params?.uri || '');
        if (uri === 'riemann://shelf/catalog') {
          result = { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(SHELF_BOOKS, null, 2) }] };
        } else if (uri === 'riemann://archives/summary') {
          const list = (archives.archives || []).filter(a => !HIDDEN_ARCHIVE_IDS.has(a.id)).map(a => ({ id: a.id, title: a.title, date: a.date, oneLine: a.oneLine, scope: a.scope, evidenceStatus: a.evidenceStatus }));
          result = { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify({ asOf: archives.snapshot?.asOf, archives: list }, null, 2) }] };
        } else if (uri === 'riemann://classroom/state') {
          const st = await bridgeGet('/api/classroom/state');
          result = { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(st, null, 2) }] };
        } else {
          throw new Error(`Unknown resource URI: ${uri}`);
        }
      } else {
        if (isNotification) return null;
        return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
      }
      if (isNotification) return null;
      return { jsonrpc: '2.0', id, result };
    } catch (err) {
      if (isNotification) return null;
      if (method === 'tools/call') {
        return {
          jsonrpc: '2.0',
          id,
          result: { isError: true, content: [{ type: 'text', text: String(err?.message ?? err) }] }
        };
      }
      return { jsonrpc: '2.0', id, error: { code: -32000, message: String(err?.message ?? err) } };
    }
  }

  async function close() {
    if (autoServer) {
      await autoServer.close();
      autoServer = null;
    }
  }

  return { handleMessage, callTool, close, TOOL_DEFS, SHELF_BOOKS };
}

async function runStdio() {
  const handler = await createMcpHandler();
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', async line => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n');
      return;
    }
    const resp = await handler.handleMessage(msg);
    if (resp) process.stdout.write(JSON.stringify(resp) + '\n');
  });
  const shutdown = async () => {
    await handler.close();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  rl.on('close', shutdown);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runStdio().catch(err => {
    console.error('[riemann-mcp] fatal:', err?.stack ?? err?.message ?? err);
    process.exit(1);
  });
}
