#!/usr/bin/env node
/* Companion zero-duplication CLI for riemann-hypothesis.science 3D classroom & research archives.
 * Reuses createMcpHandler() from mcp/server.mjs with autoServe: false so CLI calls never hang. */
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createMcpHandler } from '../mcp/server.mjs';
import { exportFilmFilename } from '../mcp/film-store.mjs';

const CLI_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const HELP_TEXT = [
  'Usage: riemann-classroom <command> [args] [options]',
  '   or: npm run classroom -- <command> [args] [options]',
  '',
  'Offline commands (no preview server needed):',
  '  books                                List the 23 East-wall shelf books',
  '  search <query> [--limit N]           Search archives, shelf books, sources & claims',
  '  read <id>                            Read full archive, storyboard, source or book entry',
  '  run <script> [script flags]          Run allowlisted Python starter script',
  '                                       (zero_calculator | zero_spacing | zeta_value |',
  '                                        explore_prime_waves | explore_critical_strip_map)',
  '',
  'Live 3D classroom commands (require running preview/bridge server):',
  '  state                                Get current classroom & iPad dashboard state',
  '  go [place] [--night|--day]           Navigate place (isles|waves|lamps|sea|room|front)',
  '     [--zero N] [--waves N] [--isle N] or adjust scene state',
  '     [--era 1896|2026] [--detuned|--no-detuned] [--spread|--no-spread]',
  '  board <0-6>                          Focus North-wall board 1-6 (0 = overview)',
  '  book [bookId] [--page N]             Open book & jump to page/chapter',
  '       [--chapter TEXT] [--shelf|--close]',
  '  cinema [--film ID] [--shot N]        Control rear white-wall 3D cinema',
  '         [--play|--pause] [--lang zh|en] [--close]',
  '  ipad [--open|--close]                Control desk-corner pure dashboard iPad',
  '       [--view home|feed] [--map compare|timeline|graph]',
  '  pin --title T --summary S            Pin a research card to the iPad feed dashboard',
  '      [--kind K] [--metric k=v]... [--details D] [--source S] [--evidence E] [--id ID]',
  '  board-cards list|clear|remove <id>   Manage pinned cards on the iPad dashboard',
  '  film list|clear|remove <id>          Manage local user films in rear cinema',
  '  film publish|import --file F [--no-autoplay]',
  '                                       Publish/import a .film.json into local library',
  '  film pin|unpin <id>                  Protect/unprotect a film from pruning',
  '  film rename <id> --label L [--title T]',
  '                                       Rename short tab label or title',
  '  film export <id> [--out F]           Export one film to *.film.json (gitignored)',
  '  film prune [--audio-only]            Remove unpinned films & orphaned audio cache',
  '',
  'Global options:',
  '  --bridge-url URL                     Override bridge URL (default: http://127.0.0.1:4173)',
  '  -h, --help                           Show this help message'
].join('\n');

const BOOL_FLAGS = new Set([
  'help', 'night', 'day', 'detuned', 'no-detuned', 'spread', 'no-spread',
  'shelf', 'close', 'play', 'pause', 'open', 'h', 'no-autoplay', 'audio-only'
]);

const MULTI_FLAGS = new Set(['metric']);

export function parseCli(argv) {
  const args = Array.isArray(argv) ? argv.slice() : [];
  if (!args.length || args[0] === 'help' || args[0] === '--help' || args[0] === '-h') {
    return { cmd: 'help', positionals: [], flags: {} };
  }
  const cmd = args.shift();
  const positionals = [];
  const flags = {};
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
        if (next === undefined) throw new Error(`Missing value for --${key}`);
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

function toNum(val, name) {
  if (val === undefined) return undefined;
  const n = Number(val);
  if (!Number.isFinite(n)) throw new Error(`Invalid numeric value for --${name}: ${val}`);
  return n;
}

function parseMetrics(list) {
  if (!list || !list.length) return [];
  return list.map(item => {
    const eq = String(item).indexOf('=');
    if (eq <= 0) throw new Error(`Invalid --metric "${item}": expected label=value`);
    return { label: item.slice(0, eq).trim(), value: item.slice(eq + 1).trim() };
  });
}

function buildPinCard(flags) {
  const title = flags.title;
  const summary = flags.summary;
  if (!title || !summary) throw new Error('pin requires both --title and --summary');
  const card = { title, summary };
  if (flags.id) card.id = flags.id;
  if (flags.kind) card.kind = flags.kind;
  if (flags.details) card.details = flags.details;
  if (flags.source) card.source = flags.source;
  if (flags.evidence) card.evidenceStatus = flags.evidence;
  const metrics = parseMetrics(flags.metric);
  if (metrics.length) card.metrics = metrics;
  return card;
}

export async function runCli(argv, { rootDir = CLI_ROOT, bridgeUrl } = {}) {
  const parsed = parseCli(argv);
  if (parsed.cmd === 'help') {
    return { text: HELP_TEXT, isHelp: true };
  }
  const effectiveBridgeUrl = parsed.flags['bridge-url'] || bridgeUrl || process.env.RIEMANN_BRIDGE_URL || `http://127.0.0.1:${process.env.RIEMANN_BRIDGE_PORT || 4173}`;
  const mcp = await createMcpHandler({
    rootDir,
    bridgeUrl: effectiveBridgeUrl,
    autoServe: false
  });
  try {
    const { cmd, positionals, flags } = parsed;
    let result;
    switch (cmd) {
      case 'books': {
        const resp = await mcp.handleMessage({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri: 'riemann://shelf/catalog' } });
        if (resp?.error) throw new Error(resp.error.message);
        result = JSON.parse(resp.result.contents[0].text);
        break;
      }
      case 'state':
        result = await mcp.callTool('classroom_get_state', {});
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
        result = await mcp.callTool('classroom_go', params);
        break;
      }
      case 'board': {
        if (positionals[0] === undefined) throw new Error('board requires a slot number (0-6)');
        const slot = toNum(positionals[0], 'slot');
        result = await mcp.callTool('classroom_focus_board', { slot });
        break;
      }
      case 'book': {
        const params = {};
        if (flags.shelf) params.action = 'shelf';
        else if (flags.close) params.action = 'close';
        else {
          params.action = 'open';
          if (!positionals[0]) throw new Error('book requires a bookId (or use --shelf / --close)');
          params.bookId = positionals[0];
          if (flags.page !== undefined) params.page = toNum(flags.page, 'page');
          if (flags.chapter !== undefined) params.chapter = flags.chapter;
        }
        result = await mcp.callTool('classroom_open_book', params);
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
        result = await mcp.callTool('classroom_cinema', params);
        break;
      }
      case 'ipad': {
        const params = {};
        if (flags.close) params.open = false;
        else params.open = true;
        if (flags.view) params.view = flags.view;
        if (flags.map) params.mapMode = flags.map;
        result = await mcp.callTool('classroom_ipad', params);
        break;
      }
      case 'search': {
        if (!positionals.length) throw new Error('search requires a query');
        const params = { query: positionals.join(' ') };
        if (flags.limit !== undefined) params.limit = toNum(flags.limit, 'limit');
        result = await mcp.callTool('research_search', params);
        break;
      }
      case 'read': {
        if (!positionals[0]) throw new Error('read requires a resource id');
        result = await mcp.callTool('research_read', { id: positionals[0] });
        break;
      }
      case 'run': {
        if (!positionals[0]) throw new Error('run requires a script name');
        const params = { script: positionals[0] };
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
        result = await mcp.callTool('board_manage', { op: 'pin', card: buildPinCard(flags) });
        break;
      case 'board-cards': {
        const sub = positionals[0] || 'list';
        if (sub === 'list') result = await mcp.callTool('board_manage', { op: 'list' });
        else if (sub === 'clear') result = await mcp.callTool('board_manage', { op: 'clear' });
        else if (sub === 'remove') {
          if (!positionals[1]) throw new Error('board-cards remove requires an id');
          result = await mcp.callTool('board_manage', { op: 'remove', id: positionals[1] });
        } else if (sub === 'pin') {
          result = await mcp.callTool('board_manage', { op: 'pin', card: buildPinCard(flags) });
        } else {
          throw new Error(`Unknown board-cards subcommand: ${sub}`);
        }
        break;
      }
      case 'film': {
        const sub = positionals[0] || 'list';
        if (sub === 'list') result = await mcp.callTool('cinema_manage_films', { op: 'list' });
        else if (sub === 'clear') result = await mcp.callTool('cinema_manage_films', { op: 'clear' });
        else if (sub === 'remove') {
          if (!positionals[1]) throw new Error('film remove requires a film id');
          result = await mcp.callTool('cinema_manage_films', { op: 'remove', id: positionals[1] });
        } else if (sub === 'pin' || sub === 'unpin') {
          if (!positionals[1]) throw new Error(`film ${sub} requires a film id`);
          result = await mcp.callTool('cinema_manage_films', { op: sub, id: positionals[1] });
        } else if (sub === 'rename') {
          if (!positionals[1]) throw new Error('film rename requires a film id');
          if (!flags.label && !flags.title) throw new Error('film rename requires --label and/or --title');
          result = await mcp.callTool('cinema_manage_films', {
            op: 'rename',
            id: positionals[1],
            ...(flags.label ? { shortLabel: flags.label } : {}),
            ...(flags.title ? { title: flags.title } : {})
          });
        } else if (sub === 'prune') {
          result = await mcp.callTool('cinema_manage_films', { op: 'prune', removeUnpinned: !flags['audio-only'] });
        } else if (sub === 'export') {
          if (!positionals[1]) throw new Error('film export requires a film id');
          const listRes = await mcp.callTool('cinema_manage_films', { op: 'list' });
          const target = (listRes?.films || []).find(f => f.id === positionals[1]);
          if (!target) throw new Error(`Film not found: ${positionals[1]}`);
          const filename = exportFilmFilename(target);
          const outPath = resolve(flags.out || resolve(rootDir, '.local/user-films/exports', filename));
          await mkdir(dirname(outPath), { recursive: true });
          await writeFile(outPath, JSON.stringify(target, null, 2) + '\n', 'utf8');
          result = { ok: true, id: target.id, filename, outPath };
        } else if (sub === 'publish' || sub === 'import') {
          let raw;
          if (flags.file) raw = await readFile(resolve(flags.file), 'utf8');
          else if (flags.json) raw = flags.json;
          else throw new Error(`film ${sub} requires --file <path> or --json <string>`);
          const film = JSON.parse(raw);
          result = await mcp.callTool('cinema_publish_film', { film, autoplay: !flags['no-autoplay'] });
        } else {
          throw new Error(`Unknown film subcommand: ${sub}`);
        }
        break;
      }
      default:
        throw new Error(`Unknown command: ${cmd}. Run with --help for usage.`);
    }
    return { data: result, text: JSON.stringify(result, null, 2) };
  } finally {
    await mcp.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runCli(process.argv.slice(2)).then(
    out => { console.log(out.text); },
    err => {
      console.error(JSON.stringify({ ok: false, error: String(err?.message ?? err) }, null, 2));
      process.exit(1);
    }
  );
}
