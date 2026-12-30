#!/usr/bin/env node
/* Companion zero-duplication CLI for riemann-hypothesis.science 3D classroom & research archives.
 * Reuses createMcpHandler() from mcp/server.mjs with autoServe: false so CLI calls never hang. */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import locale from '../presentation/i18n/locale.cjs';
import { createMcpHandler } from '../mcp/server.mjs';
import studyLocation from '../presentation/unified/study-location.cjs';
import { exportFilmFilename } from '../mcp/film-store.mjs';

const { wording } = locale;
const CLI_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function helpText(tr) {
  const line = (usage, en, zh) => '  ' + usage.padEnd(37) + tr(en, zh);
  return [
    tr('Usage: riemann-classroom <command> [args] [options]', '用法：riemann-classroom <命令> [参数] [选项]'),
    tr('   or: npm run classroom -- <command> [args] [options]', '也可用 npm run classroom -- <命令> [参数] [选项]'),
    '',
    tr('Local commands (no preview server needed)', '本地命令（不需要启动预览服务）'),
    tr('  Add --lang en|zh-CN to select the language (default en).',
       '  使用 --lang en|zh-CN 选择语言，默认英文。'),
    line('books', 'List the 23 books on the east shelf', '列出东墙书架的 23 本书'),
    line('search <query> [--limit N]', 'Search both languages for books, archives, sources, claims, catalog entries and films', '用中英文搜索图书、档案、来源、主张、资料库和短片'),
    line('read <id>', 'Read a record, book or storyboard by ID', '按 ID 读取资料、书目或短片分镜'),
    line('prepare [numeric|plots]', 'Check Python and prepare missing packages', '检查 Python 并准备缺少的依赖'),
    line('run <script> [script flags]', 'Run and save an experiment. Missing dependencies may be downloaded.', '运行并保存本机实验，按需下载缺少的依赖'),
    '                                       (zero_calculator | zero_spacing | zeta_value |',
    '                                        explore_prime_waves | explore_critical_strip_map)',
    line('figure <runId> --record SHA --png SHA', 'Verify and locate an original light-table figure', '核对并定位看图台的实验原图'),
    line('verify <runId> [--compare ID]', 'Verify saved files and optionally compare two runs', '核验留存文件，也可对比两次实验'),
    '',
    tr('Live classroom commands (require the preview server)', '实时教室命令（需要启动预览服务）'),
    line('language [en|zh-CN]', 'Switch the whole experience or show current state', '切换全站语言，不带参数时查询当前状态'),
    line('state [--viewer ID]', 'Get fresh page state and viewer addresses', '查看教室最新状态和页面编号'),
    line('suggest <station> --viewer ID --caption TEXT', 'Leave a suggestion in the floor guide. Accepts building options.', '在导览留一张指路笺，定位选项同 building'),
    line('signal --viewer ID', 'Send an echo to one page without moving it', '向单个页面发回声，不改变位置'),
    line('--viewer v-xxxxxxxx', 'Direct page controls to one window', '将页面控制指令只发往这个窗口'),
    line('go [place] [--night|--day]', 'Visit a place or adjust the scene', '前往站点或调整场景'),
    '     [isles|waves|lamps|sea|room|front] [--zero N] [--waves N] [--isle N]',
    '     [--era 1896|2026] [--detuned|--no-detuned] [--spread|--no-spread]',
    line('building <1-4|station>', 'Visit a floor or open a station', '前往楼层或打开工作台'),
    '     [watch|radar|inbox|papers|history|waves|zeros|experiments|replicate|compare|brief|journal|library]',
    '     papers [--paper YYMM.NNNNNvN [--against YYMM.NNNNNvN]]',
    '     waves [--k 0..100 --ref 0..100 --sample 1..1200] · zeros [--pair 1..99]',
    '     compare [--left ID --right ID --view scope|checks|sources] · library [--volume ID]',
    '     brief [--view write|connect] · journal [--view guest] · watch [--view topics|claims] [--claim ID [--citation ID]] · claims [--claim ID [--citation ID]]',
    '     terrain [--anchor 1..28] [--zoom wide|near|detail] [--column 0..64] [--row 0..64]',
    '     history [--source ID [--at UTC] | --view digest [--since UTC] [--until UTC [--oldest UTC]]]',
    '     inbox [--view pending|handled|papers|archive] · experiments [--script ID]',
    line('frontier digest [--since T --until T]', 'Compare stored checks offline. Use exact batch times.', '按批次时间离线汇总观测，T 为原始时间戳'),
    line('frontier latest|check', 'Read the last report or explicitly check public sources', '读上次报告，或主动联网检查公开来源'),
    '     [--only openai-math,openai-history,lean-community,lean-short,mit-main,mit-short,clay,arxiv]',
    line('guide list', 'List the six reading guides offline', '离线查看六条研读路线'),
    line('guide <id> [--step N]', 'Open a built-in guide at step 1–4', '从第 1 至 4 站进入内置导读'),
    '     latest · scope · curve · relief · editions · reader',
    line('papers <id> [id…]', 'Check latest arXiv versions online for 1–12 IDs', '联网核对 1 至 12 个 arXiv 编号的最新版本'),
    line('tasks list|read <id>', 'Read requests shared in the seminar', '查看研讨室已共享的委托'),
    line('board <0-6>', 'Focus board 1–6 (0 for overview)', '聚焦北墙黑板 1–6（0 为全景）'),
    line('book [bookId] [--page N]', 'Open a book at a page or chapter', '打开图书并跳至指定页或章节'),
    '       [--chapter TEXT] [--shelf|--close]',
    line('cinema [--film ID] [--shot N]', 'Control the cinema (lang affects the film only)', '控制放映厅（lang 只切换短片语言）'),
    '         [--play|--pause] [--lang zh-CN|en] [--close]',
    line('ipad [--open|--close]', 'Control the iPad dashboard', '控制 iPad 看板'),
    '       [--view home|feed] [--map compare|timeline|graph]',
    line('pin --title T --summary S', 'Pin a research card to the iPad feed', '将研究卡片钉到 iPad 动态'),
    '      [--kind K] [--metric k=v]... [--details D] [--source S] [--evidence E] [--id ID]',
    '      [--task <taskId>] [--run <runId>] [--route JSON]',
    line('  --route JSON', '1–8 stops with target, optional focus and caption', '1–8 站，逐站提供 target、可选的 focus 和 caption'),
    line('board-cards list|clear|remove <id>', 'Manage pinned cards', '管理看板卡片'),
    line('film list|clear|remove <id>', 'Manage local films', '管理本机短片'),
    line('film publish|import --file F', 'Add a .film.json file to the local library', '把 .film.json 添加到本机片库'),
    '     [--no-autoplay]',
    line('film pin|unpin <id>', 'Protect or unprotect a film from pruning', '置顶或取消置顶，置顶短片不参与清理'),
    line('film rename <id> --label L', 'Rename the tab or title', '修改短标签或片名'),
    '     [--title T]',
    line('film export <id> [--out F]', 'Export a .film.json file', '导出 .film.json 文件'),
    line('film prune [--audio-only]', 'Remove unpinned films and orphaned audio', '清理未置顶短片和孤立音频'),
    '',
    tr('Global options', '通用选项'),
    line('--bridge-url URL', 'Override the bridge address', '指定连接地址') + ' (http://127.0.0.1:4173)',
    line('-h, --help', 'Show this help', '显示帮助')
  ].join('\n');
}

const BOOL_FLAGS = new Set([
  'help', 'night', 'day', 'detuned', 'no-detuned', 'spread', 'no-spread',
  'shelf', 'close', 'play', 'pause', 'open', 'h', 'no-autoplay', 'audio-only'
]);

const MULTI_FLAGS = new Set(['metric']);

export function parseCli(argv) {
  const args = Array.isArray(argv) ? argv.slice() : [];
  const flags = {};
  if (args[0] === '--lang' || args[0]?.startsWith('--lang=')) {
    const opt = args.shift();
    flags.lang = opt === '--lang' ? args.shift() : opt.slice(7);
    if (!flags.lang) throw new Error('Missing value for --lang');
  }
  const first = args.shift();
  const cmd = !first || first === '--help' || first === '-h' ? 'help' : first;
  const positionals = [];
  for (let i = 0; i < args.length; i++) {
    const tok = args[i];
    if (tok === '--') {
      positionals.push(...args.slice(i + 1));
      break;
    }
    if (tok.startsWith('--')) {
      const eq = tok.indexOf('=');
      const key = eq >= 0 ? tok.slice(2, eq) : tok.slice(2);
      if (eq >= 0) {
        const val = tok.slice(eq + 1);
        if (MULTI_FLAGS.has(key)) {
          (flags[key] ||= []).push(val);
        } else {
          flags[key] = val;
        }
      } else if (BOOL_FLAGS.has(key)) {
        flags[key] = true;
      } else {
        const next = args[i + 1];
        if (next === undefined) throw new Error(wording(flags.lang)(`Missing value for --${key}`, `请为 --${key} 指定值`));
        i++;
        if (MULTI_FLAGS.has(key)) {
          (flags[key] ||= []).push(next);
        } else {
          flags[key] = next;
        }
      }
    } else if (tok === '-h') {
      flags.help = true;
    } else {
      positionals.push(tok);
    }
  }
  if (flags.help || flags.h) return { cmd: 'help', positionals: [], flags };
  return { cmd, positionals, flags };
}

function numberFlag(tr, val, name) {
  if (val === undefined) return undefined;
  const n = Number(val);
  if (!Number.isFinite(n)) throw new Error(tr(`Invalid numeric value for --${name}: ${val}`, `--${name} 需要数字，收到 ${val}`));
  return n;
}

function parseMetrics(list, tr) {
  if (!list || !list.length) return [];
  return list.map(item => {
    const eq = String(item).indexOf('=');
    if (eq <= 0) throw new Error(tr(`Invalid --metric "${item}": expected label=value`, `--metric "${item}" 格式有误，请使用 名称=值`));
    return { label: item.slice(0, eq).trim(), value: item.slice(eq + 1).trim() };
  });
}

function buildPinCard(flags, tr) {
  const title = flags.title;
  const summary = flags.summary;
  if (!title || !summary) throw new Error(tr('pin requires both --title and --summary', `pin 需要 --title 和 --summary`));
  const card = { title, summary };
  if (flags.id) card.id = flags.id;
  if (flags.kind) card.kind = flags.kind;
  if (flags.task) card.taskId = flags.task;
  if (flags.run) card.runId = flags.run;
  if (flags.route !== undefined) {
    try { card.route = JSON.parse(flags.route); } catch {}
    if (!Array.isArray(card.route)) throw new Error(tr('--route requires a JSON array of stops', '--route 必须是工作台定位组成的 JSON 数组'));
  }
  if (flags.details) card.details = flags.details;
  if (flags.source) card.source = flags.source;
  if (flags.evidence) card.evidenceStatus = flags.evidence;
  const metrics = parseMetrics(flags.metric, tr);
  if (metrics.length) card.metrics = metrics;
  return card;
}

export async function runCli(argv, { rootDir = CLI_ROOT, bridgeUrl } = {}) {
  const parsed = parseCli(argv);
  const tr = wording(parsed.flags.lang);
  const toNum = numberFlag.bind(null, tr);
  if (parsed.cmd === 'help') {
    return { text: helpText(tr), isHelp: true };
  }
  const effectiveBridgeUrl = parsed.flags['bridge-url'] || bridgeUrl || process.env.RIEMANN_BRIDGE_URL || `http://127.0.0.1:${process.env.RIEMANN_BRIDGE_PORT || 4173}`;
  const mcp = await createMcpHandler({
    rootDir,
    clientLocale: parsed.flags.lang,
    bridgeUrl: effectiveBridgeUrl,
    autoServe: false
  });
  try {
    const { cmd, positionals, flags } = parsed;
    const { viewer } = flags;
    if (viewer !== undefined && !['state', 'signal', 'suggest', 'language', 'lang', 'go', 'building', 'guide', 'board', 'book', 'cinema', 'ipad'].includes(cmd)) {
      throw new Error(tr('Only live page controls accept --viewer', '只有实时页面控制支持 --viewer'));
    }
    const live = (name, args = {}) => mcp.callTool(name, viewer === undefined ? args : { ...args, viewer });
    let result;
    switch (cmd) {
      case 'books': {
        result = (await mcp.callTool('research_search', { query: '', limit: 30, lang: flags.lang })).books;
        break;
      }
      case 'language':
      case 'lang': {
        const lang = positionals[0] ?? flags.lang;
        result = lang === undefined ? await live('classroom_get_state')
          : await live('classroom_set_language', { lang });
        break;
      }
      case 'signal':
        if (positionals.length || Object.keys(flags).some(k => !['lang', 'bridge-url', 'viewer'].includes(k))) {
          throw new Error(tr('Use signal --viewer ID', '请使用 signal --viewer ID'));
        }
        result = await live('classroom_signal');
        break;
      case 'state':
        result = await live('classroom_get_state', {});
        break;
      case 'go': {
        const params = {};
        if (positionals[0]) params.place = positionals[0];
        if (flags.night) params.night = true;
        else if (flags.day) params.night = false;
        if (flags.zero !== undefined) params.zero = toNum(flags.zero, 'zero');
        if (flags.waves !== undefined) params.waves = toNum(flags.waves, 'waves');
        if (flags.isle !== undefined) params.isle = toNum(flags.isle, 'isle');
        if (flags.era !== undefined) params.era = flags.era;
        if (flags.detuned) params.detuned = true;
        else if (flags['no-detuned']) params.detuned = false;
        if (flags.spread) params.spread = true;
        else if (flags['no-spread']) params.spread = false;
        result = await live('classroom_go', params);
        break;
      }
      case 'guide': {
        if (positionals.length > 1 || Object.keys(flags).some(k => !['lang', 'bridge-url', 'viewer', 'step'].includes(k)) ||
            (flags.step !== undefined && !/^[1-4]$/.test(flags.step))) {
          throw new Error(tr('Use guide list or guide <id> [--step 1–4]', '请用 guide list 或 guide <路线> [--step 1–4]'));
        }
        const id = positionals[0] || 'list';
        result = await live('classroom_guide', { op: id === 'list' ? 'list' : 'open',
          id: id === 'list' ? undefined : id, lang: flags.lang, step: flags.step === undefined ? undefined : Number(flags.step) });
        break;
      }
      case 'suggest':
      case 'building': {
        const ignore = ['lang', 'bridge-url', 'viewer'];
        if (cmd === 'suggest') ignore.push('caption');
        const options = Object.entries(flags).filter(([name]) => !ignore.includes(name));
        const dest = positionals.length === 1 && studyLocation.fromText(positionals[0], options);
        if (!dest) throw new Error(tr('Unknown station or invalid focus settings', '工作台不存在或定位参数有误'));
        result = cmd === 'suggest'
          ? await live('classroom_suggest', { target: dest.target, focus: dest.focus, caption: flags.caption })
          : await live('classroom_building', { target: dest.target, focus: dest.focus });
        break;
      }
      case 'frontier': {
        const ids = flags.only === undefined ? undefined : String(flags.only).split(',').map(v => v.trim());
        if (positionals.length > 1 || Object.keys(flags).some(k => !['only', 'lang', 'bridge-url', 'since', 'until'].includes(k))) {
          throw new Error(tr('Unexpected frontier arguments', '来源检查参数有误'));
        }
        result = await mcp.callTool('research_frontier', {
          op: positionals[0] || 'latest', ids, lang: flags.lang, since: flags.since, until: flags.until
        });
        break;
      }
      case 'papers':
        result = await mcp.callTool('research_papers', { ids: positionals, lang: flags.lang });
        break;
      case 'tasks':
        result = await mcp.callTool('research_tasks', { op: positionals[0] || 'list', id: positionals[1] });
        break;
      case 'board': {
        if (positionals[0] === undefined) throw new Error(tr('board requires a slot number (0-6)', `board 需要黑板编号（0–6）`));
        const slot = toNum(positionals[0], 'slot');
        result = await live('classroom_focus_board', { slot });
        break;
      }
      case 'book': {
        const params = {};
        if (flags.shelf) params.action = 'shelf';
        else if (flags.close) params.action = 'close';
        else {
          params.action = 'open';
          if (!positionals[0]) throw new Error(tr('book requires a bookId (or use --shelf / --close)', `book 需要图书 ID，也可以使用 --shelf 或 --close`));
          params.bookId = positionals[0];
          if (flags.page !== undefined) params.page = toNum(flags.page, 'page');
          if (flags.chapter !== undefined) params.chapter = flags.chapter;
        }
        result = await live('classroom_open_book', params);
        break;
      }
      case 'cinema': {
        const params = {};
        if (flags.close) params.close = true;
        else {
          if (flags.film) params.filmId = flags.film;
          if (flags.shot !== undefined) params.shot = toNum(flags.shot, 'shot');
          if (flags.play) params.play = true;
          else if (flags.pause) params.play = false;
          if (flags.lang) params.lang = flags.lang;
        }
        result = await live('classroom_cinema', params);
        break;
      }
      case 'ipad': {
        const params = {};
        if (flags.close) params.open = false;
        else params.open = true;
        if (flags.view) params.view = flags.view;
        if (flags.map) params.mapMode = flags.map;
        result = await live('classroom_ipad', params);
        break;
      }
      case 'search': {
        if (!positionals.length) throw new Error(tr('search requires a query', `search 需要关键词`));
        const params = { query: positionals.join(' '), lang: flags.lang };
        if (flags.limit !== undefined) params.limit = toNum(flags.limit, 'limit');
        result = await mcp.callTool('research_search', params);
        break;
      }
      case 'read': {
        if (!positionals[0]) throw new Error(tr('read requires a resource id', `read 需要资料 ID`));
        result = await mcp.callTool('research_read', { id: positionals[0], lang: flags.lang });
        break;
      }
      case 'prepare':
        result = await mcp.callTool('research_prepare', { profile: positionals[0], lang: flags.lang });
        break;
      case 'figure': {
        const { base64, ...metadata } = await mcp.callTool('research_figure', {
          runId: positionals[0], recordSha256: flags.record, sha256: flags.png, lang: flags.lang
        });
        result = metadata;
        break;
      }
      case 'verify':
        result = await mcp.callTool('research_verify', { runId: positionals[0], compare: flags.compare, lang: flags.lang });
        break;
      case 'run': {
        if (!positionals[0]) throw new Error(tr('run requires a script name', `run 需要脚本名`));
        const params = { script: positionals[0], lang: flags.lang };
        if (flags.first !== undefined) params.first = toNum(flags.first, 'first');
        if (flags.last !== undefined) params.last = toNum(flags.last, 'last');
        if (flags['t-min'] !== undefined) params.tMin = toNum(flags['t-min'], 't-min');
        if (flags['t-max'] !== undefined) params.tMax = toNum(flags['t-max'], 't-max');
        if (flags.bins !== undefined) params.bins = toNum(flags.bins, 'bins');
        if (flags.sigma !== undefined) params.sigma = toNum(flags.sigma, 'sigma');
        if (flags.t !== undefined) params.t = toNum(flags.t, 't');
        if (flags.dps !== undefined) params.dps = toNum(flags.dps, 'dps');
        if (flags['max-x'] !== undefined) params.maxX = toNum(flags['max-x'], 'max-x');
        if (flags.ks !== undefined) params.ks = flags.ks;
        result = await mcp.callTool('research_run_script', params);
        break;
      }
      case 'pin':
        result = await mcp.callTool('board_manage', { op: 'pin', card: buildPinCard(flags, tr) });
        break;
      case 'board-cards': {
        const sub = positionals[0] || 'list';
        if (sub === 'list') result = await mcp.callTool('board_manage', { op: 'list' });
        else if (sub === 'clear') result = await mcp.callTool('board_manage', { op: 'clear' });
        else if (sub === 'remove') {
          if (!positionals[1]) throw new Error(tr('board-cards remove requires an id', `board-cards remove 需要卡片 ID`));
          result = await mcp.callTool('board_manage', { op: 'remove', id: positionals[1] });
        } else if (sub === 'pin') {
          result = await mcp.callTool('board_manage', { op: 'pin', card: buildPinCard(flags, tr) });
        } else {
          throw new Error(tr(`Unknown board-cards subcommand: ${sub}`, `未知看板命令：${sub}`));
        }
        break;
      }
      case 'film': {
        const sub = positionals[0] || 'list';
        if (sub === 'list') result = await mcp.callTool('cinema_manage_films', { op: 'list' });
        else if (sub === 'clear') result = await mcp.callTool('cinema_manage_films', { op: 'clear' });
        else if (sub === 'remove') {
          if (!positionals[1]) throw new Error(tr('film remove requires a film id', `film remove 需要短片 ID`));
          result = await mcp.callTool('cinema_manage_films', { op: 'remove', id: positionals[1] });
        } else if (sub === 'pin' || sub === 'unpin') {
          if (!positionals[1]) throw new Error(tr(`film ${sub} requires a film id`, `film ${sub} 需要短片 ID`));
          result = await mcp.callTool('cinema_manage_films', { op: sub, id: positionals[1] });
        } else if (sub === 'rename') {
          if (!positionals[1]) throw new Error(tr('film rename requires a film id', `film rename 需要短片 ID`));
          if (!flags.label && !flags.title) throw new Error(tr('film rename requires --label and/or --title', `film rename 需要 --label 或 --title`));
          result = await mcp.callTool('cinema_manage_films', {
            op: 'rename',
            id: positionals[1],
            ...(flags.label ? { shortLabel: flags.label } : {}),
            ...(flags.title ? { title: flags.title } : {})
          });
        } else if (sub === 'prune') {
          result = await mcp.callTool('cinema_manage_films', { op: 'prune', removeUnpinned: !flags['audio-only'] });
        } else if (sub === 'export') {
          if (!positionals[1]) throw new Error(tr('film export requires a film id', `film export 需要短片 ID`));
          const listRes = await mcp.callTool('cinema_manage_films', { op: 'list' });
          const target = (listRes?.films || []).find(f => f.id === positionals[1]);
          if (!target) throw new Error(tr(`Film not found: ${positionals[1]}`, `找不到短片：${positionals[1]}`));
          const filename = exportFilmFilename(target);
          const outPath = resolve(flags.out || resolve(rootDir, '.local/user-films/exports', filename));
          await mkdir(dirname(outPath), { recursive: true });
          await writeFile(outPath, JSON.stringify(target, null, 2) + '\n', 'utf8');
          result = { ok: true, id: target.id, filename, outPath };
        } else if (sub === 'publish' || sub === 'import') {
          let raw;
          if (flags.file) raw = await readFile(resolve(flags.file), 'utf8');
          else if (flags.json) raw = flags.json;
          else throw new Error(tr(`film ${sub} requires --file <path> or --json <string>`, `film ${sub} 需要 --file <路径> 或 --json <字符串>`));
          let film;
          try { film = JSON.parse(raw); }
          catch { throw new Error(tr('Invalid film JSON', '短片 JSON 格式有误')); }
          result = await mcp.callTool('cinema_publish_film', { film, autoplay: !flags['no-autoplay'] });
        } else {
          throw new Error(tr(`Unknown film subcommand: ${sub}`, `未知短片命令：${sub}`));
        }
        break;
      }
      default:
        throw new Error(tr(`Unknown command: ${cmd}. Run with --help for usage.`, `未知命令：${cmd}，请用 --help 查看用法。`));
    }
    return { data: result, text: JSON.stringify(result, null, 2),
      ...((cmd === 'verify' || viewer !== undefined) && !result.ok && !result.fresh ? { exitCode: 1 } : {}) };
  } finally {
    await mcp.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli(process.argv.slice(2)).then(
    out => { console.log(out.text); if (out.exitCode) process.exitCode = out.exitCode; },
    err => {
      console.error(JSON.stringify({ ok: false, error: String(err?.message ?? err) }, null, 2));
      process.exit(1);
    }
  );
}
