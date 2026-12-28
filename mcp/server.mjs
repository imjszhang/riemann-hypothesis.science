#!/usr/bin/env node
/* Zero-dependency stdio MCP Server for riemann-hypothesis.science 3D classroom & research archives.
 * Connects to the local HTTP/SSE classroom bridge (auto-starting one on 127.0.0.1 if .local/build/presentation.html exists). */
import { createInterface } from 'node:readline';
import { readFile, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runExperiment, verifyExperiment } from './research-records.mjs';
import { startBridgeServer } from './bridge.mjs';
import locale from '../presentation/i18n/locale.cjs';
import pkg from '../package.json' with { type: 'json' };
import shelf from '../presentation/shelf.json' with { type: 'json' };
import classroomContent from '../presentation/i18n/content.mjs';
import guides from '../presentation/i18n/en/guides.json' with { type: 'json' };

const SERVER_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PROTOCOL_VERSION = '2024-11-05';

const { requireLocale: language, wording } = locale;
const editions = new Map(locale.LOCALES.map(lang => {
  const books = locale.bindContent({ shelf: shelf.map(({ id, tier, title }) => ({ id, tier, title })) }, classroomContent, () => lang).shelf;
  return [lang, books];
}));
const SHELF_BOOKS = editions.get(locale.DEFAULT_LOCALE);

const ALLOWLISTED_SCRIPTS = {
  zero_calculator: 'research/starters/zero_calculator.py',
  zero_spacing: 'research/starters/zero_spacing.py',
  zeta_value: 'research/starters/zeta_value.py',
  explore_prime_waves: 'research/starters/explore_prime_waves.py',
  explore_critical_strip_map: 'research/starters/explore_critical_strip_map.py'
};

function toolDefinitions(lang) {
  const tr = wording(lang);
  const languageParam = { type: 'string', enum: ['en', 'zh-CN', 'zh'], description: tr('English or Simplified Chinese (zh is an alias for zh-CN)', '英文或简体中文，zh 是 zh-CN 的别名') };
  return [
    {
      name: 'classroom_get_state',
      description: tr(
        'Ask the live page for language, story, place, board, book, film and iPad state. Only fresh=true confirms a reply. A cached frame cannot establish that playback stalled.',
        '向页面查询当前语言、故事、站点、黑板、书页、影片和 iPad 状态。只有 fresh=true 表示本次收到页面回复。不要根据缓存推断播放停滞。'
      ),
      inputSchema: { type: 'object', properties: {}, additionalProperties: false }
    },
    {
      name: 'classroom_set_language',
      description: tr(
        'Switch the story, classroom, books, captions and narration to English or Simplified Chinese. Save the preference and keep the current position.',
        '切换故事、教室、图书、字幕和旁白的语言。记住选择并保留当前位置。'
      ),
      inputSchema: {
        type: 'object', required: ['lang'], properties: { lang: languageParam }, additionalProperties: false
      }
    },
    {
      name: 'classroom_go',
      description: tr(
        'Visit isles, waves, lamps, sea, room or front. Adjust the time of day, lamp, waves and spacing beads.',
        '切换 3D 场景站点（isles/waves/lamps/sea/room/front），或调节场景状态（第 N 盏灯、昼夜、波浪数、间距珠等）。'
      ),
      inputSchema: {
        type: 'object',
        properties: {
          place: { type: 'string', enum: ['isles', 'waves', 'lamps', 'sea', 'room', 'front'] },
          night: { type: 'boolean', description: tr('True for night, false for day', 'true 为夜晚模式，false 为白天模式') },
          zero: { type: 'integer', minimum: 1, maximum: 100, description: tr('Select a zero at the Lamps station (1–100)', '03 灯站选中的零点编号（1–100）') },
          waves: { type: 'integer', minimum: 0, maximum: 100, description: tr('Number of zero waves to add', '叠加的零点波数量') },
          isle: { type: 'integer', description: tr('Number to inspect at the Steps station', '01 台阶站定位的数') },
          era: { type: 'string', enum: ['1896', '2026'], description: tr('Zero-free boundary at the Red line station', '04 红线站无零区边界') },
          detuned: { type: 'boolean', description: tr('Move the first zero off the 1/2 line in a hypothetical experiment', '是否把第一零点假设性地推离 1/2 线') },
          spread: { type: 'boolean', description: tr('Show the spacing beads at the Lamps station', '03 灯站是否排开 3D 间距珠') }
        },
        additionalProperties: false
      }
    },
    {
      name: 'classroom_focus_board',
      description: tr(
        'Focus the north wall. Use 0 for the overview, 1 for 1859, 2 for the strip, 3 for Family 003, 4 for Alpöge, 5 for Family 384, 6 for numerical evidence and proof.',
        '将教室镜头拉近到北墙指定黑板（1–6 号；传 0 返回黑板全景）。1=1859起点, 2=临界带地图, 3=Family 003, 4=Alpöge, 5=Family 384, 6=数值验证≠证明。'
      ),
      inputSchema: {
        type: 'object',
        required: ['slot'],
        properties: { slot: { type: 'integer', minimum: 0, maximum: 6 } },
        additionalProperties: false
      }
    },
    {
      name: 'classroom_open_book',
      description: tr(
        'Focus the east shelf (shelf), open a book at a page or chapter (open), or close it (close).',
        '操控东墙 3 层大书架：抽出指定书本并翻到指定页码/章节，或仅转身看书架（action="shelf"）、合上书（action="close"）。'
      ),
      inputSchema: {
        type: 'object',
        properties: {
          action: { type: 'string', enum: ['open', 'shelf', 'close'], default: 'open' },
          bookId: { type: 'string', description: tr('Book ID such as archive:alpoge-rh, archive:oai-family-003, archive:oai-family-384, book:open-questions or book:python-starters', '书籍 ID，如 archive:alpoge-rh、archive:oai-family-003、archive:oai-family-384、book:open-questions、book:python-starters、book:claims-registry') },
          page: { type: 'integer', minimum: 1, description: tr('Page number starting at 1', '1-indexed 目标页码') },
          chapter: { type: 'string', description: tr('Part of a chapter label in English or Chinese', '按中文或英文章节名的一部分匹配') }
        },
        additionalProperties: false
      }
    },
    {
      name: 'classroom_cinema',
      description: tr(
        'Select a film or shot, play, pause or exit. The lang option changes captions and narration for the film only. Use classroom_set_language for the whole site.',
        '操控后墙白墙 3D 放映厅：切换短片、跳到指定镜头、播放/暂停、仅切中/英字幕和旁白（全站请用 classroom_set_language），或退出回黑板全景。'
      ),
      inputSchema: {
        type: 'object',
        properties: {
          filmId: { type: 'string', description: tr('sb:family-003, sb:alpoge-rh, sb:family-384 or the corresponding archive ID', 'sb:family-003 | sb:alpoge-rh | sb:family-384（也可传对应 archiveId）') },
          shot: { type: 'integer', minimum: 1, description: tr('Shot number starting at 1', '跳到第 N 镜（1-indexed）') },
          play: { type: 'boolean', description: tr('True to play, false to pause on the current shot', 'true 播放，false 暂停在当前镜头') },
          lang: languageParam,
          close: { type: 'boolean', description: tr('Return to the board overview', 'true 退出放映厅并回黑板全景') }
        },
        additionalProperties: false
      }
    },
    {
      name: 'classroom_ipad',
      description: tr(
        'Pick up or put down the iPad. Show the feed or overview with a comparison, timeline or graph.',
        '拿起或放下桌角 iPad 纯研究看板，并可切换“总览 / 动态”视图或脉络子标签（对比 / 时间线 / 关系图）。'
      ),
      inputSchema: {
        type: 'object',
        properties: {
          open: { type: 'boolean', description: tr('True to pick up the iPad, false to put it down', 'true 拿起 iPad，false 放下 iPad') },
          view: { type: 'string', enum: ['home', 'feed'] },
          mapMode: { type: 'string', enum: ['compare', 'timeline', 'graph'] }
        },
        additionalProperties: false
      }
    },
    {
      name: 'research_search',
      description: tr(
        'Search both languages for books, archives, sources, claims, catalog items and storyboards. Select the result language with lang.',
        '同时检索两种语言的书籍、档案、来源、主张、资料库和短片，按 lang 返回结果。'
      ),
      inputSchema: {
        type: 'object',
        required: ['query'],
        properties: {
          query: { type: 'string' },
          lang: languageParam,
          limit: { type: 'integer', minimum: 1, maximum: 30, default: 10 }
        },
        additionalProperties: false
      }
    },
    {
      name: 'research_read',
      description: tr(
        'Read an archive, source, claim, catalog entry, book or storyboard by ID. Select the result language with lang.',
        '按 ID 读取档案、来源、主张、资料、书籍或短片分镜。lang 指定结果语言。'
      ),
      inputSchema: {
        type: 'object',
        required: ['id'],
        properties: { id: { type: 'string' }, lang: languageParam },
        additionalProperties: false
      }
    },
    {
      name: 'research_prepare',
      description: tr(
        'Check local Python support. If needed, install the selected dependencies in an isolated project environment. This can download packages.',
        '检查本地 Python 环境。缺少依赖时会下载所选实验的依赖包，安装在项目独立环境中。'
      ),
      inputSchema: {
        type: 'object',
        properties: {
          profile: { type: 'string', enum: ['numeric', 'plots'], default: 'numeric' },
          lang: languageParam
        },
        additionalProperties: false
      }
    },
    {
      name: 'research_verify',
      description: tr(
        'Check the saved files of one experiment. Optionally compare a second run by parameters, numerical results and individual file hashes.',
        '逐个核验实验留存文件。可提供另一次运行的编号，分别比较参数、数值结果和各文件摘要。'
      ),
      inputSchema: {
        type: 'object', required: ['runId'],
        properties: { runId: { type: 'string' }, compare: { type: 'string' }, lang: languageParam },
        additionalProperties: false
      }
    },
    {
      name: 'research_run_script',
      description: tr(
        'Run a local experiment, downloading missing Python packages if needed. Save all outputs and return the run ID, results and evidence limits.',
        '在本机运行五个白名单实验之一，按需下载缺少的 Python 依赖。留存完整输出并返回实验编号、计算结果和结论边界。'
      ),
      inputSchema: {
        type: 'object',
        required: ['script'],
        properties: {
          script: { type: 'string', enum: Object.keys(ALLOWLISTED_SCRIPTS) },
          lang: languageParam,
          first: { type: 'integer', minimum: 1, maximum: 5000 },
          last: { type: 'integer', minimum: 1, maximum: 5000, description: tr(
            'Inclusive last index. Select up to 2000 consecutive zeros, at least 6 for zero_spacing.',
            '末尾零点序号（含）。一次最多选 2000 个连续零点，zero_spacing 至少选 6 个。'
          ) },
          tMin: { type: 'number', minimum: 0.1, exclusiveMaximum: 5000 },
          tMax: { type: 'number', exclusiveMinimum: 0.1, maximum: 5000 },
          bins: { type: 'integer', minimum: 5, maximum: 30 },
          sigma: { type: 'number', minimum: -5, maximum: 5 },
          t: { type: 'number', minimum: -10000, maximum: 10000 },
          dps: { type: 'integer', minimum: 10, maximum: 80 },
          maxX: { type: 'integer', minimum: 10, maximum: 500 },
          ks: { type: 'string', description: tr('Comma-separated zero counts such as "0,20,50"', '逗号分隔零点个数，如 "0,20,50"') }
        },
        additionalProperties: false
      }
    },
    {
      name: 'board_manage',
      description: tr(
        'Pin, remove, clear or list research cards in the live iPad feed.',
        '管理桌角 iPad “动态”看板上的 Agent 研究卡片（pin 钉入新卡片 / remove 移除 / clear 清空 / list 查看），会实时同步到打开的 3D 教室。'
      ),
      inputSchema: {
        type: 'object',
        required: ['op'],
        properties: {
          op: { type: 'string', enum: ['pin', 'remove', 'clear', 'list'] },
          id: { type: 'string', description: tr('Required for remove', 'op=remove 时必填') },
          card: {
            type: 'object',
            description: tr(
              'Required for pin',
              'op=pin 时必填'
            ),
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
      description: tr(
        'Publish a local film from a declarative JSON script with 1–16 shots. Autoplay from shot 1 by default. Set film.language for the original narration.',
        '发布一部纯 HTML 代码电影短片（1–16 镜声明式 JSON 剧本，1080p 暗幕渲染）到后墙放映厅，默认自动转身并从第 1 镜开始播放。'
      ),
      inputSchema: {
        type: 'object',
        required: ['film'],
        properties: {
          autoplay: { type: 'boolean', default: true, description: tr('Open the cinema and play the new film', '发布后是否自动切入后墙放映厅播放') },
          film: {
            type: 'object',
            required: ['title', 'shots'],
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              language: { type: 'string', enum: ['zh', 'en'], default: 'zh', description: tr('Language of shots[].narration', 'shots[].narration 的原始语言') },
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
                    narrationZh: { type: 'string' },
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
      description: tr(
        'List, pin, unpin, rename, remove, prune or clear personal films and cached audio in the local library.',
        '管理本地片库（.local/user-films/）中的用户/Agent 生成短片：列表、置顶/取消置顶、重命名、移除、清理未置顶与孤儿语音缓存、清空。'
      ),
      inputSchema: {
        type: 'object',
        required: ['op'],
        properties: {
          op: { type: 'string', enum: ['list', 'remove', 'clear', 'pin', 'unpin', 'rename', 'prune'] },
          id: { type: 'string', description: tr('Required for remove, pin, unpin and rename', 'op=remove|pin|unpin|rename 时必填') },
          shortLabel: { type: 'string', description: tr('Optional short label for rename (1–18 characters)', 'op=rename 时可选短标签（1-18 字）') },
          title: { type: 'string', description: tr('Optional full title for rename', 'op=rename 时可选完整标题') },
          removeUnpinned: { type: 'boolean', description: tr('Remove unpinned films when pruning (default true)', 'op=prune 时是否移除未置顶短片，默认 true') }
        },
        additionalProperties: false
      }
    }
  ];
}

const toolsByLanguage = new Map(locale.LOCALES.map(lang => [lang, toolDefinitions(lang)]));
const TOOL_DEFS = toolsByLanguage.get(locale.DEFAULT_LOCALE);

function checkedNumber(tr, val, name, min, max, fallback) {
  if (val === undefined || val === null) return fallback;
  const n = Number(val);
  if (!Number.isFinite(n) || n < min || n > max) throw new Error(tr(
    `Invalid parameter ${name}: must be between ${min} and ${max}`,
    `参数 ${name} 应在 ${min} 到 ${max} 之间`
  ));
  return n;
}

async function prepareExperiment(rootDir, profile, lang) {
  if (profile !== 'numeric' && profile !== 'plots') {
    throw new Error(wording(lang)('Use numeric or plots', '请选择 numeric 或 plots'));
  }
  const { prepareResearch } = await import('./research-setup.mjs');
  return prepareResearch({ rootDir, profile, lang });
}

function buildScriptArgs(script, params, tr) {
  const numArg = checkedNumber.bind(null, tr);
  const dps = Math.round(numArg(params.dps, 'dps', 10, 80, script === 'zeta_value' ? 30 : 15));
  if (script === 'zero_calculator') {
    if (params.tMin !== undefined || params.tMax !== undefined) {
      const tMin = numArg(params.tMin, 'tMin', 0.1, 5000, 10);
      const tMax = numArg(params.tMax, 'tMax', tMin, 5000, tMin < 50 ? 50 : Math.min(tMin + 10, 5000));
      if (tMax <= tMin) throw new Error(tr('tMax must be greater than tMin', 'tMax 必须大于 tMin'));
      return ['--t-min', String(tMin), '--t-max', String(tMax), '--dps', String(dps)];
    }
    const first = Math.round(numArg(params.first, 'first', 1, 5000, 1));
    const last = Math.round(numArg(params.last, 'last', first, Math.min(first + 1999, 5000), Math.min(first + 19, 5000)));
    return ['--first', String(first), '--last', String(last), '--dps', String(dps)];
  }
  if (script === 'zero_spacing') {
    // Five gaps require six consecutive zeros, including both endpoints.
    const first = Math.round(numArg(params.first, 'first', 1, 4995, 1));
    const last = Math.round(numArg(params.last, 'last', first + 5, Math.min(first + 1999, 5000), Math.max(first + 5, 100)));
    const bins = Math.round(numArg(params.bins, 'bins', 5, 30, 15));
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
    if (!/^\d+(,\d+)*$/.test(ksRaw)) throw new Error(tr('Invalid ks parameter: expected comma-separated integers', 'ks 需要用英文逗号分隔的整数'));
    return ['--max-x', String(maxX), '--ks', ksRaw];
  }
  if (script === 'explore_critical_strip_map') {
    return [];
  }
  throw new Error(tr(`Unsupported script: ${script}`, `不支持的脚本：${script}`));
}

export async function createMcpHandler({
  rootDir = SERVER_ROOT,
  clientLocale = locale.DEFAULT_LOCALE,
  bridgeUrl = process.env.RIEMANN_BRIDGE_URL || `http://127.0.0.1:${process.env.RIEMANN_BRIDGE_PORT || 4173}`,
  autoServe = process.env.RIEMANN_MCP_NO_AUTO_SERVE !== '1',
  outDir = resolve(rootDir, '.local/build'),
  boardFilePath = resolve(rootDir, '.local/research-board.json')
} = {}) {
  const dataByLanguage = new Map();
  let autoServer = null;
  let resolvedBridgeUrl = bridgeUrl.replace(/\/+$/, '');

  // Keep a separate view per language so concurrent Agent requests cannot change one another.
  async function loadData(lang = locale.DEFAULT_LOCALE) {
    if (!dataByLanguage.has(lang)) {
      const archives = JSON.parse(await readFile(resolve(rootDir, 'presentation/research/archives.json'), 'utf8'));
      const catalog = JSON.parse(await readFile(resolve(rootDir, 'presentation/catalog.json'), 'utf8'));
      locale.bindContent({ research: archives, catalog }, classroomContent, () => lang);
      if (lang === 'en') {
        for (const item of catalog.resources) {
          const doc = guides[item.id];
          if (doc) Object.assign(item, { path: doc.path, sha256: doc.sha256, sourceSha256: doc.sourceSha256 });
        }
      }
      dataByLanguage.set(lang, { archives, catalog, shelfBooks: editions.get(lang) });
    }
    return dataByLanguage.get(lang);
  }

  async function ensureBridge(tr) {
    try {
      const r = await fetch(`${resolvedBridgeUrl}/api/classroom/board`, { signal: AbortSignal.timeout(800) });
      if (r.ok) return resolvedBridgeUrl;
    } catch {}
    if (!autoServe) throw new Error(tr(
      `Classroom bridge not reachable at ${resolvedBridgeUrl}. Start it with "npm run preview".`,
      `无法连接教室 ${resolvedBridgeUrl}。请运行 npm run preview 并确认服务地址。`
    ));
    if (autoServer) {
      resolvedBridgeUrl = autoServer.url;
      return resolvedBridgeUrl;
    }
    try {
      await access(resolve(outDir, 'presentation.html'));
    } catch {
      const target = resolve(outDir, 'presentation.html');
      throw new Error(tr(`Built presentation missing at ${target}. Run "npm run presentation:build:local" first.`,
        `找不到 ${target}。请先运行 npm run presentation:build:local。`));
    }
    const preferredPort = Number(new URL(resolvedBridgeUrl).port) || 4173;
    autoServer = await startBridgeServer({ outDir, rootDir, port: preferredPort, boardFilePath });
    resolvedBridgeUrl = autoServer.url;
    console.error('[riemann-mcp] ' + tr('Classroom preview started at ', '教室预览已启动，地址为 ') + autoServer.previewUrl);
    return resolvedBridgeUrl;
  }

  async function bridgeRequest(lang, path, body) {
    const tr = wording(lang);
    const base = await ensureBridge(tr);
    const post = body !== undefined;
    const method = post ? 'POST' : 'GET';
    const r = await fetch(`${base}${path}`, {
      method,
      headers: { 'Accept-Language': lang, ...(post ? { 'Content-Type': 'application/json' } : {}) },
      body: post ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(post ? 16000 : 3000)
    });
    if (!r.ok) {
      const detail = (await r.json().catch(() => null))?.error;
      const message = tr(`Bridge ${method} ${path} failed: HTTP ${r.status}`, `教室请求 ${method} ${path} 失败，HTTP ${r.status}`);
      throw new Error(detail ? message + ' · ' + detail : message);
    }
    const result = await r.json();
    // Machine codes stay stable for clients. Only the guidance text is localized.
    if (result.error === 'no-connected-classroom') {
      result.message = tr('Open the preview and retry. No classroom is connected.', '尚无已连接的教室，请打开预览页后重试。');
      if (body?.action === 'setLanguage' && result.previewUrl) {
        const url = new URL(result.previewUrl);
        url.searchParams.set('lang', body.params.lang);
        result.previewUrl = url.href;
      }
    } else if (result.error === 'timeout') {
      result.message = tr('The classroom did not respond in time. Check its current state.', '教室未及时响应，请回读当前状态。');
    }
    return result;
  }

  async function callTool(name, args = {}, requested = clientLocale) {
    const lang = language(args.lang ?? requested);
    const tr = wording(lang);
    const bridgeGet = path => bridgeRequest(lang, path);
    const bridgePost = (path, body) => bridgeRequest(lang, path, body);
    switch (name) {
      case 'classroom_get_state': {
        return bridgeGet('/api/classroom/state?fresh=1');
      }
      case 'classroom_set_language': {
        return bridgePost('/api/classroom/command', { action: 'setLanguage', params: { lang: language(args.lang) } });
      }
      case 'classroom_go': {
        const { place, ...rest } = args || {};
        if (place) {
          const goRes = await bridgePost('/api/classroom/command', { action: 'goToPlace', params: { place, inside: place === 'room' } });
          if (goRes.ok && Object.keys(rest).length) {
            return bridgePost('/api/classroom/command', { action: 'setShared', params: rest });
          }
          return goRes;
        }
        if (Object.keys(rest).length) {
          return bridgePost('/api/classroom/command', { action: 'setShared', params: rest });
        }
        return bridgeGet('/api/classroom/state?fresh=1');
      }
      case 'classroom_focus_board': {
        return bridgePost('/api/classroom/command', { action: 'focusBoard', params: { slot: Number(args.slot) } });
      }
      case 'classroom_open_book': {
        const act = args.action || 'open';
        if (act === 'shelf') return bridgePost('/api/classroom/command', { action: 'focusShelf', params: {} });
        if (act === 'close') return bridgePost('/api/classroom/command', { action: 'closeBook', params: { keepShelf: true } });
        if (!args.bookId) throw new Error(tr('bookId is required when action="open"', '打开图书时需要 bookId'));
        return bridgePost('/api/classroom/command', { action: 'openBook', params: { bookId: args.bookId, page: args.page, chapter: args.chapter } });
      }
      case 'classroom_cinema': {
        if (args.close) return bridgePost('/api/classroom/command', { action: 'exitCinema', params: { resetCamera: true } });
        return bridgePost('/api/classroom/command', {
          action: 'openCinema',
          params: {
            filmId: args.filmId || null,
            shot: args.shot ?? null,
            autoplay: args.play,
            lang: args.lang == null ? null : language(args.lang) === 'en' ? 'en' : 'zh'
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
        const { archives, catalog, shelfBooks } = await loadData(lang);
        const query = String(args.query || '').trim();
        const limit = Math.max(1, Math.min(30, Number(args.limit) || 10));
        const find = rows => locale.searchRecords(query, rows).slice(0, limit);
        return {
          query,
          books: query ? find(shelfBooks) : shelfBooks.slice(0, limit),
          archives: find(archives.archives).map(({ id, title, date, oneLine, evidenceStatus }) =>
            ({ id, title, date, oneLine, evidenceStatus })),
          sources: find(archives.sources).map(({ id, title, author, date, url }) => ({ id, title, author, date, url })),
          claims: find(archives.claims),
          catalog: find(catalog.resources).map(({ id, title, kind }) => ({ id, title, kind })),
          storyboards: find(archives.storyboards).map(({ id, title, archiveId }) => ({ id, title, archiveId }))
        };
      }
      case 'research_read': {
        const { archives, catalog, shelfBooks } = await loadData(lang);
        const id = String(args.id || '').trim();
        if (!id) throw new Error(tr('Research id is required', '请提供资料 ID'));
        const arch = (archives.archives || []).find(a => a.id === id);
        if (arch) return { kind: 'archive', data: arch };
        const sb = (archives.storyboards || []).find(s => s.id === id);
        if (sb) {
          // Return a self-contained edition. Keep the other track for bilingual film exports.
          if (lang === 'en') {
            const shots = sb.shots.map(({ narration, narrationEn, ...shot }) =>
              ({ ...shot, narration: narrationEn, narrationZh: narration }));
            return { kind: 'storyboard', data: { ...sb, language: 'en', shots } };
          }
          return { kind: 'storyboard', data: sb };
        }
        const src = (archives.sources || []).find(s => s.id === id);
        if (src) return { kind: 'source', data: src };
        const claim = archives.claims?.find(c => c.id === id);
        if (claim) return { kind: 'claim', data: claim };
        const cat = (catalog.resources || []).find(r => r.id === id);
        if (cat) return { kind: 'catalog', data: cat };
        const shelf = shelfBooks.find(b => b.id === id);
        if (shelf) return { kind: 'book', data: shelf };
        throw new Error(tr(`Unknown research id: ${id}`, `资料 ID 不存在：${id}`));
      }
      case 'research_prepare':
        return prepareExperiment(rootDir, args.profile ?? 'numeric', lang);
      case 'research_verify':
        return verifyExperiment({ rootDir, runId: args.runId, compare: args.compare, lang });
      case 'research_run_script': {
        const script = String(args.script || '').trim();
        const relPath = Object.hasOwn(ALLOWLISTED_SCRIPTS, script) && ALLOWLISTED_SCRIPTS[script];
        if (!relPath) throw new Error(tr(`Script not allowlisted: ${script}`, `脚本不在白名单中：${script}`));
        const scriptArgs = buildScriptArgs(script, args, tr);
        const profile = script.startsWith('explore_') ? 'plots' : 'numeric';
        const environment = await prepareExperiment(rootDir, profile, lang);
        return runExperiment({ rootDir, script, relPath, args: scriptArgs, lang, environment });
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
        throw new Error(tr(`Unknown tool: ${name}`, `未知工具：${name}`));
    }
  }

  async function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return null;
    const { id, method, params } = msg;
    const isNotification = id === undefined || id === null;
    // Request metadata only affects this response. It never changes the live classroom.
    const lang = locale.normalizeLocale(params?._meta?.locale) || language(clientLocale);
    const tr = wording(lang);

    if (method === 'notifications/initialized' || method === 'initialized') return null;

    try {
      let result;
      if (method === 'initialize') {
        result = {
          protocolVersion: params?.protocolVersion || PROTOCOL_VERSION,
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: 'riemann-hypothesis-classroom', version: pkg.version }
        };
      } else if (method === 'ping') {
        result = {};
      } else if (method === 'tools/list') {
        result = { tools: toolsByLanguage.get(lang) };
      } else if (method === 'tools/call') {
        const args = params?.arguments || {};
        const data = await callTool(params?.name, args, lang);
        result = { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] };
      } else if (method === 'resources/list') {
        result = {
          resources: [
            { uri: 'riemann://shelf/catalog', name: tr('East shelf (23 books)', '东墙书架目录（23 册藏书）'), mimeType: 'application/json' },
            { uri: 'riemann://archives/summary', name: tr('Research archive summaries', '核心研究档案摘要'), mimeType: 'application/json' },
            { uri: 'riemann://classroom/state', name: tr('Live classroom state', '3D 教室当前实时状态'), mimeType: 'application/json' }
          ]
        };
      } else if (method === 'resources/read') {
        const uri = String(params?.uri || '');
        const [resource, search] = uri.split('?');
        const requested = new URLSearchParams(search).get('lang');
        const resourceLocale = requested === null ? lang : language(requested);
        if (resource === 'riemann://shelf/catalog') {
          const { shelfBooks } = await loadData(resourceLocale);
          result = { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(shelfBooks, null, 2) }] };
        } else if (resource === 'riemann://archives/summary') {
          const { archives } = await loadData(resourceLocale);
          const list = (archives.archives || []).map(a => ({ id: a.id, title: a.title, date: a.date, oneLine: a.oneLine, scope: a.scope, evidenceStatus: a.evidenceStatus }));
          result = { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify({ asOf: archives.snapshot?.asOf, archives: list }, null, 2) }] };
        } else if (resource === 'riemann://classroom/state') {
          const st = await callTool('classroom_get_state', {}, resourceLocale);
          result = { contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(st, null, 2) }] };
        } else {
          throw new Error(tr(`Unknown resource URI: ${uri}`, `资源不存在：${uri}`));
        }
      } else {
        if (isNotification) return null;
        return { jsonrpc: '2.0', id, error: { code: -32601, message: tr(`Method not found: ${method}`, `找不到方法：${method}`) } };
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
