/* Zero-dependency localhost HTTP/SSE bridge between the 3D classroom and MCP Server. */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createTtsService } from './tts.mjs';
import locale from '../presentation/i18n/locale.cjs';
import { createUserFilmStore } from './film-store.mjs';
import { createTaskStore, isTaskId } from './research-tasks.mjs';
import { openResearchBoard, maxCards } from './research-board.mjs';
import { createFrontier, sourceIds } from './frontier.mjs';
import studyLocation from '../presentation/unified/study-location.cjs';
import shelf from '../presentation/shelf.json' with { type: 'json' };
import { inspectLinkedRuns, readLinkedPlot, runPattern } from './research-records.mjs';

const MAX_BODY_BYTES = 256 * 1024;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.md': 'text/markdown; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8'
};

function sendJson(res, status, data) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

async function readJsonBody(req, tr) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        rejectBody(new Error(tr('Request body too large', '请求内容过大')));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) { resolveBody({}); return; }
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        rejectBody(new Error(tr('Invalid JSON body', '请求中的 JSON 格式有误')));
      }
    });
    req.on('error', rejectBody);
  });
}

// Only the local page and non-browser clients may operate on shared tasks,
// experiment receipts or source checks. Do not accept form posts or file URLs.
function localJson(req) {
  const { host, origin, 'sec-fetch-site': site, 'content-type': type } = req.headers;
  if (!['127.0.0.1', 'localhost'].some(h => host === h + ':' + req.socket.localPort)) return false;
  if (origin !== undefined && origin !== 'http://' + host) return false;
  if (site && !['same-origin', 'none'].includes(site)) return false;
  return req.method === 'POST' && type?.split(';')[0].trim().toLowerCase() === 'application/json';
}

function sanitizeCard(raw, tr, claims) {
  if (!raw || typeof raw !== 'object') throw new Error(tr('card must be an object', 'card 必须是对象'));
  const title = String(raw.title || '').trim().slice(0, 160);
  if (!title) throw new Error(tr('card.title is required', '请提供卡片标题 card.title'));
  const summary = String(raw.summary || '').trim().slice(0, 1200);
  const kindRaw = String(raw.kind || 'note').trim();
  const kind = ['experiment', 'check', 'note', 'paper', 'comparison'].includes(kindRaw) ? kindRaw : 'note';
  const metrics = Array.isArray(raw.metrics)
    ? raw.metrics.slice(0, 8).map(m => ({
        label: String(m?.label ?? m?.key ?? '').trim().slice(0, 60),
        value: String(m?.value ?? '').trim().slice(0, 80)
      })).filter(m => m.label)
    : [];
  const card = {
    id: String(raw.id || `card:${Date.now()}-${randomUUID().slice(0, 6)}`).trim().slice(0, 80),
    title,
    kind,
    summary,
    metrics,
    details: raw.details ? String(raw.details).slice(0, 4000) : '',
    source: raw.source ? String(raw.source).trim().slice(0, 2048) : '',
    evidenceStatus: raw.evidenceStatus ? String(raw.evidenceStatus).trim().slice(0, 60) : '',
    createdAt: raw.createdAt || new Date().toISOString()
  };
  if (raw.route != null) {
    const steps = studyLocation.route(raw.route, shelf.map(v => v.id), sourceIds, claims);
    if (!steps) throw new Error('invalid-study-route');
    card.route = steps;
  }
  if (raw.taskId != null) {
    if (!isTaskId(raw.taskId)) throw new Error('invalid-task-id');
    card.taskId = raw.taskId;
  }
  if (raw.runId != null) {
    if (typeof raw.runId !== 'string' || !runPattern.test(raw.runId)) throw new Error('invalid-run-id');
    card.runId = raw.runId;
  }
  return card;
}

export function createClassroomBridge({ rootDir, boardFilePath, filmsFilePath, userFilmsDir, ttsCacheDir, researchFetch, previewUrlGetter = () => null } = {}) {
  const effectiveRoot = rootDir || process.cwd();
  const boardPath = boardFilePath || resolve(effectiveRoot, '.local/research-board.json');
  const board = openResearchBoard(boardPath);
  const taskStore = createTaskStore(resolve(dirname(boardPath), 'research-tasks'));
  const frontier = createFrontier({ dir: resolve(dirname(boardPath), 'frontier'), fetchImpl: researchFetch });
  const resolvedUserFilmsDir = userFilmsDir
    ? resolve(userFilmsDir)
    : (filmsFilePath
      ? resolve(dirname(filmsFilePath), 'user-films')
      : (process.env.RIEMANN_USER_FILMS_DIR
        ? resolve(process.env.RIEMANN_USER_FILMS_DIR)
        : resolve(effectiveRoot, '.local/user-films')));
  const legacyFilmsPath = filmsFilePath || resolve(effectiveRoot, '.local/research-films.json');
  const filmStore = createUserFilmStore({ rootDir: effectiveRoot, dir: resolvedUserFilmsDir, legacyFilmsPath });
  const tts = createTtsService({ rootDir: effectiveRoot, cacheDir: ttsCacheDir || resolve(resolvedUserFilmsDir, 'audio') });
  // One ephemeral address per live SSE connection. It is a routing label,
  // not an identity or a credential. Never retarget a stale address.
  const clients = new Map();
  const viewers = () => [...clients.values()];
  const pending = new Map();
  let boardCards = [];
  let boardWarning = null, loading;
  let lastState = null;
  let lastStateAt = null;

  function ensureLoaded() {
    return loading ??= Promise.all([refreshBoard(), filmStore.list()]);
  }
  async function refreshBoard() {
    const previous = boardCards, warning = boardWarning;
    let cards;
    try { cards = await board.read(); }
    catch {
      if (previous === boardCards) boardWarning = 'board-unreadable';
    }
    // A newer local pin may have completed during the read.
    if (previous !== boardCards) return;
    if (cards) boardWarning = null;
    if (warning !== boardWarning || (cards && JSON.stringify(cards) !== JSON.stringify(previous))) {
      boardCards = cards || previous;
      broadcast('board', { op: 'refresh', cards: boardCards, warning: boardWarning });
    }
  }

  async function collectActiveAudioFilenames() {
    const keep = new Set();
    const films = await filmStore.list();
    const sources = [...films];
    try {
      const archRaw = JSON.parse(await readFile(resolve(effectiveRoot, 'presentation/research/archives.json'), 'utf8'));
      if (Array.isArray(archRaw?.storyboards)) sources.push(...archRaw.storyboards);
    } catch {}
    for (const f of sources) {
      for (const shot of f?.shots || []) {
        const tracks = locale.LOCALES.map(lang => locale.narrationFor(shot, lang, f.language));
        for (const [i, track] of tracks.entries()) {
          if (!track.text || (i && track.lang === tracks[0].lang)) continue;
          const r = await tts.getCacheFilename(track);
          if (r.filename) keep.add(r.filename);
        }
      }
    }
    return keep;
  }

  async function getFilmStats() {
    return filmStore.getStats(await tts.getCacheStats());
  }

  function broadcast(event, payload, viewer) {
    const line = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const [res, address] of clients) {
      if (viewer && address !== viewer) continue;
      try {
        res.write(line);
      } catch {
        clients.delete(res);
      }
    }
  }

  // Crossing into or out of the 3D room can include first-time scene setup
  // and a camera flight. Do not penalize reads while allowing that work to finish.
  const navigation = new Set(['goToPlace', 'focusBoard', 'focusShelf', 'openBook', 'openCinema', 'openIpad', 'visitBuilding', 'openGuide']);
  async function dispatchCommand(action, params = {}, timeoutMs = navigation.has(action) ? 12000 : 4500, viewer) {
    if (viewer !== undefined && !viewers().includes(viewer)) {
      return Promise.resolve({ ok: false, error: 'viewer-not-found' });
    }
    const receiptOnly = action === 'signal' || action === 'suggestStop';
    if (receiptOnly && viewer === undefined) {
      return Promise.resolve({ ok: false, error: 'viewer-required' });
    }
    if (action === 'suggestStop') {
      const claims = params?.focus?.claim
        ? JSON.parse(await readFile(resolve(effectiveRoot, 'presentation/research/archives.json'), 'utf8')).claims : [];
      const stops = studyLocation.route([params], shelf.map(s => s.id), sourceIds, claims);
      if (!stops) return { ok: false, error: 'invalid-study-route' };
      if (!viewers().includes(viewer)) return { ok: false, error: 'viewer-not-found' };
      params = stops[0];
    }
    if (!clients.size) {
      return Promise.resolve({
        ok: false,
        error: 'no-connected-classroom',
        previewUrl: previewUrlGetter(),
        lastState
      });
    }
    const id = randomUUID();
    return new Promise(resolveCmd => {
      const timer = setTimeout(() => {
        pending.delete(id);
        resolveCmd({ ok: false, error: 'timeout', action, lastState: viewer ? null : lastState });
      }, Math.max(500, Math.min(15000, Number(timeoutMs) || 4500)));
      pending.set(id, { resolve: resolveCmd, timer, viewer, receiptOnly });
      broadcast('command', { id, action, params, viewer }, viewer);
    });
  }

  async function mutateBoard(body = {}, tr = locale.wording()) {
    await ensureLoaded();
    const op = String(body.op || 'list');
    if (op === 'list') {
      await refreshBoard();
      if (boardWarning) throw new Error(boardWarning);
      return { ok: true, op, cards: boardCards };
    }
    if (!['pin', 'remove', 'clear'].includes(op)) throw new Error('invalid-board-operation');
    let claims;
    if (op === 'pin' && Array.isArray(body.card?.route) && body.card.route.some(s => s?.focus?.claim)) {
      claims = JSON.parse(await readFile(resolve(effectiveRoot, 'presentation/research/archives.json'), 'utf8')).claims;
    }
    const card = op === 'pin' && sanitizeCard(body.card, tr, claims);
    const id = String(body.id || '').trim();
    if (op === 'remove' && !id) throw new Error('invalid-card-id');
    const result = await board.update(async current => {
      if (op === 'pin') {
        if (card.taskId) await taskStore.read(card.taskId);
        return { op, card, cards: [card, ...current.filter(c => c.id !== card.id)].slice(0, maxCards) };
      }
      if (op === 'clear') return { op, cards: [] };
      const cards = current.filter(c => c.id !== id);
      return { op, id, removed: current.length - cards.length, cards };
    });
    boardCards = result.cards;
    boardWarning = null;
    broadcast('board', result);
    return { ok: true, ...result };
  }

  async function mutateFilms(body = {}, tr = locale.wording()) {
    await ensureLoaded();
    const op = String(body.op || 'list');
    if (op === 'publish') {
      const autoplay = body.autoplay !== false;
      const { film, films, evictedCount } = await filmStore.publish(body.film, tr);
      const stats = await getFilmStats();
      broadcast('films', { op: 'publish', film, films, stats, autoplay });
      let playback = null;
      if (autoplay && clients.size > 0) {
        playback = await dispatchCommand('openCinema', { filmId: film.id, shot: 1, autoplay: true });
      }
      return { ok: true, op: 'publish', film, films, stats, evictedCount, autoplay, playback };
    }
    if (op === 'pin') {
      const { film, films } = await filmStore.setPinned(body.id, body.pinned !== false, tr);
      const stats = await getFilmStats();
      broadcast('films', { op: 'pin', film, films, stats });
      return { ok: true, op: 'pin', film, films, stats };
    }
    if (op === 'rename') {
      const { film, films } = await filmStore.rename(body.id, { shortLabel: body.shortLabel, title: body.title }, tr);
      const stats = await getFilmStats();
      broadcast('films', { op: 'rename', film, films, stats });
      return { ok: true, op: 'rename', film, films, stats };
    }
    if (op === 'remove') {
      const targetId = String(body.id || '').trim();
      const { removed, films } = await filmStore.remove(targetId);
      const audioPruned = await tts.pruneCache(await collectActiveAudioFilenames());
      const stats = await getFilmStats();
      broadcast('films', { op: 'remove', id: targetId, films, stats });
      return { ok: true, op: 'remove', removed, audioPruned, films, stats };
    }
    if (op === 'prune') {
      const { removed, films } = await filmStore.prune({ removeUnpinned: body.removeUnpinned !== false });
      const audioPruned = await tts.pruneCache(await collectActiveAudioFilenames());
      const stats = await getFilmStats();
      broadcast('films', { op: 'prune', removed, films, stats });
      return { ok: true, op: 'prune', removed, audioPruned, films, stats };
    }
    if (op === 'clear') {
      const { removed, films } = await filmStore.clear();
      const audioPruned = await tts.pruneCache(await collectActiveAudioFilenames());
      const stats = await getFilmStats();
      broadcast('films', { op: 'clear', removed, films, stats });
      return { ok: true, op: 'clear', removed, audioPruned, films, stats };
    }
    const films = await filmStore.list();
    const stats = await getFilmStats();
    return { ok: true, op: 'list', films, stats };
  }

  async function handleRequest(req, res) {
    const rawUrl = req.url || '/';
    const pathname = rawUrl.split('?')[0];
    if (!pathname.startsWith('/api/classroom/')) return false;
    const requested = req.headers['accept-language']?.split(/[,;]/, 1)[0];
    const tr = locale.wording(locale.normalizeLocale(requested) || locale.DEFAULT_LOCALE);
    if (req.method === 'POST' && ['/api/classroom/command', '/api/classroom/board'].includes(pathname) && !localJson(req)) {
      sendJson(res, 403, { ok: false, error: 'local-json-required' });
      return true;
    }
    await ensureLoaded();

    try {
      if (['/api/classroom/tasks', '/api/classroom/verify', '/api/classroom/frontier'].includes(pathname)) {
        if (!localJson(req)) {
          sendJson(res, 403, { ok: false, error: 'local-json-required' });
          return true;
        }
        const body = await readJsonBody(req, tr);
        if (pathname === '/api/classroom/frontier') {
          const result = await frontier.handle(body);
          sendJson(res, 200, result);
          if (body.op === 'check' && !result.warning) broadcast('frontier', { generatedAt: result.report.generatedAt });
        } else if (pathname === '/api/classroom/tasks') {
          await refreshBoard();
          const result = await taskStore.handle(body, boardCards);
          sendJson(res, 200, result);
          if (body.op === 'publish' || body.op === 'withdraw') broadcast('tasks', { changed: true });
        } else {
          // Check an existing record only. The UI cannot launch Python or
          // request an arbitrary file, and never receives a filesystem path.
          await refreshBoard();
          if (boardWarning) throw new Error(boardWarning);
          const { runId, compare, plot } = body || {};
          if (Object.keys(body || {}).some(key => !['runId','compare','plot','lang'].includes(key)) ||
              (plot !== undefined && (compare !== undefined || typeof plot !== 'string' || !/^[a-f0-9]{64}$/.test(plot)))) {
            throw new Error('invalid-run-request');
          }
          const linked = id => typeof id === 'string' && runPattern.test(id) && boardCards.some(c => c.runId === id);
          if (!linked(runId) || (compare !== undefined && (!linked(compare) || compare === runId))) {
            throw new Error('no-linked-run');
          }
          const lang = locale.normalizeLocale(body.lang) || locale.DEFAULT_LOCALE;
          try {
            const result = plot === undefined
              ? await inspectLinkedRuns({ rootDir: effectiveRoot, runId, compare, lang })
              : await readLinkedPlot({ rootDir: effectiveRoot, runId, lang, recordSha256: plot });
            sendJson(res, 200, result);
          } catch {
            sendJson(res, 404, { ok: false, error: 'run-unavailable' });
          }
        }
        return true;
      }
      if (pathname === '/api/classroom/events' && req.method === 'GET') {
        await refreshBoard();
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-store',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no'
        });
        const ttsStatus = await tts.getStatus();
        const customFilms = await filmStore.list();
        const filmStats = await getFilmStats();
        let viewer;
        do { viewer = 'v-' + randomUUID().slice(0, 8); } while (viewers().includes(viewer));
        res.write(`event: init\ndata: ${JSON.stringify({ viewer, boardCards, boardWarning, customFilms, filmStats, tts: ttsStatus, previewUrl: previewUrlGetter() })}\n\n`);
        clients.set(res, viewer);
        const hb = setInterval(() => {
          try { res.write(': ping\n\n'); } catch { clearInterval(hb); clients.delete(res); }
        }, 20000);
        hb.unref?.();
        req.on('close', () => { clearInterval(hb); clients.delete(res); });
        return true;
      }

      if (pathname === '/api/classroom/state' && req.method === 'GET') {
        await refreshBoard();
        // A passive observer can poll the cache. An agent needs a reply to
        // this particular request, even when the cached state looks recent.
        const query = new URL(rawUrl, 'http://localhost').searchParams;
        const viewer = query.has('viewer') ? query.get('viewer') : undefined;
        const refresh = viewer !== undefined || query.get('fresh') === '1';
        const reply = refresh ? await dispatchCommand('getState', {}, 1200, viewer) : null;
        const fresh = Boolean(reply?.ok && reply?.state);
        const ttsStatus = await tts.getStatus();
        const customFilms = await filmStore.list();
        const filmStats = await getFilmStats();
        sendJson(res, 200, {
          connectedClients: clients.size, viewers: viewers(), viewer: fresh ? reply.viewer : null,
          ...(viewer !== undefined && !fresh ? { ok: false, error: reply.error || 'missing-state' } : {}),
          lastState: fresh ? reply.state : viewer !== undefined ? null : lastState,
          lastStateAt: fresh ? reply.stateAt : viewer !== undefined ? null : lastStateAt,
          fresh,
          staleReason: fresh ? null : (refresh ? reply.error || 'missing-state' : 'cached'),
          boardCards, boardWarning,
          customFilms,
          filmStats,
          tts: ttsStatus,
          previewUrl: previewUrlGetter()
        });
        return true;
      }

      if (pathname === '/api/classroom/state' && req.method === 'POST') {
        const body = await readJsonBody(req, tr);
        lastState = body;
        lastStateAt = new Date().toISOString();
        sendJson(res, 200, { ok: true });
        return true;
      }

      if (pathname === '/api/classroom/command' && req.method === 'POST') {
        const body = await readJsonBody(req, tr);
        if (!body || typeof body.action !== 'string') {
          sendJson(res, 400, { ok: false, error: tr('action is required', '请指定 action') });
          return true;
        }
        const result = await dispatchCommand(body.action, body.params || {}, body.timeoutMs, body.viewer);
        sendJson(res, 200, result);
        return true;
      }

      if (pathname === '/api/classroom/ack' && req.method === 'POST') {
        const body = await readJsonBody(req, tr);
        const pendingCall = pending.get(body.id);
        const entry = pendingCall?.viewer && pendingCall.viewer !== body.viewer ? null : pendingCall;
        // A page may still use an older client which attaches state to all acknowledgements.
        const state = entry?.receiptOnly ? null : body.state;
        if (entry && state) {
          lastState = state;
          lastStateAt = new Date().toISOString();
        }
        if (entry) {
          clearTimeout(entry.timer);
          pending.delete(body.id);
          entry.resolve({
            ok: Boolean(body.ok),
            viewer: viewers().includes(body.viewer) ? body.viewer : null,
            result: body.result ?? null,
            error: body.error ?? null,
            state: state ?? null,
            stateAt: state ? lastStateAt : null
          });
        }
        sendJson(res, 200, { ok: true });
        return true;
      }

      if (pathname === '/api/classroom/board' && req.method === 'GET') {
        await refreshBoard();
        sendJson(res, 200, { cards: boardCards, warning: boardWarning });
        return true;
      }

      if (pathname === '/api/classroom/board' && req.method === 'POST') {
        const body = await readJsonBody(req, tr);
        const result = await mutateBoard(body, tr);
        sendJson(res, 200, result);
        return true;
      }

      if (pathname === '/api/classroom/films' && req.method === 'GET') {
        const films = await filmStore.list();
        const stats = await getFilmStats();
        sendJson(res, 200, { films, stats });
        return true;
      }

      if (pathname.startsWith('/api/classroom/films/export/') && req.method === 'GET') {
        const id = decodeURIComponent(pathname.slice('/api/classroom/films/export/'.length));
        const exp = await filmStore.exportFilm(id);
        if (!exp) {
          sendJson(res, 404, { ok: false, error: tr('Film not found', '找不到短片') });
          return true;
        }
        const body = Buffer.from(JSON.stringify(exp.film, null, 2) + '\n', 'utf8');
        res.writeHead(200, {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': body.length,
          'Content-Disposition': `attachment; filename="${exp.filename}"`,
          'Cache-Control': 'no-store'
        });
        res.end(body);
        return true;
      }

      if (pathname === '/api/classroom/films' && req.method === 'POST') {
        const body = await readJsonBody(req, tr);
        const result = await mutateFilms(body, tr);
        sendJson(res, 200, result);
        return true;
      }

      if (pathname === '/api/classroom/tts/status' && req.method === 'GET') {
        sendJson(res, 200, await tts.getStatus());
        return true;
      }

      if (pathname === '/api/classroom/tts' && req.method === 'POST') {
        const body = await readJsonBody(req, tr);
        const resTts = await tts.synthesize({ text: body.text, lang: body.lang });
        if (resTts.ok && resTts.available) {
          sendJson(res, 200, {
            ok: true,
            available: true,
            backend: resTts.backend,
            url: `/api/classroom/tts/file/${resTts.filename}`,
            mime: resTts.mime,
            bytes: resTts.bytes,
            cached: resTts.cached
          });
        } else {
          sendJson(res, 200, { ok: false, available: false, backend: 'browser-speech' });
        }
        return true;
      }

      if (pathname.startsWith('/api/classroom/tts/file/') && req.method === 'GET') {
        const filename = pathname.slice('/api/classroom/tts/file/'.length);
        const fileObj = await tts.readCachedFile(filename);
        if (!fileObj) {
          sendJson(res, 404, { ok: false, error: tr('Audio file not found', '找不到音频文件') });
          return true;
        }
        res.writeHead(200, {
          'Content-Type': fileObj.mime,
          'Content-Length': fileObj.bytes.length,
          'Cache-Control': 'public, max-age=3600'
        });
        res.end(fileObj.bytes);
        return true;
      }

      sendJson(res, 404, { ok: false, error: tr('Unknown bridge endpoint', '教室服务没有这个接口') });
      return true;
    } catch (err) {
      sendJson(res, 400, { ok: false, error: String(err?.message ?? err) });
      return true;
    }
  }

  function close() {
    for (const [id, entry] of pending) {
      clearTimeout(entry.timer);
      entry.resolve({ ok: false, error: 'bridge-closed' });
      pending.delete(id);
    }
    for (const res of clients.keys()) {
      try { res.end(); } catch {}
    }
    clients.clear();
  }

  return {
    handleRequest,
    getState: async () => {
      await ensureLoaded();
      await refreshBoard();
      const customFilms = await filmStore.list();
      const filmStats = await getFilmStats();
      return { connectedClients: clients.size, lastState, lastStateAt, boardCards, boardWarning, customFilms, filmStats, previewUrl: previewUrlGetter() };
    },
    dispatchCommand,
    mutateBoard,
    mutateFilms,
    close
  };
}

function listenOnPort(server, port) {
  return new Promise((resolvePort, rejectPort) => {
    const onError = err => { server.off('listening', onListening); rejectPort(err); };
    const onListening = () => {
      server.off('error', onError);
      const addr = server.address();
      resolvePort(typeof addr === 'object' && addr ? addr.port : port);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, '127.0.0.1');
  });
}

export async function startBridgeServer({ outDir, rootDir, port = 4173, boardFilePath, filmsFilePath, userFilmsDir, ttsCacheDir, researchFetch } = {}) {
  const canonicalDir = resolve(outDir);
  let actualPort = port;
  const previewUrlGetter = () => `http://127.0.0.1:${actualPort}/presentation.html`;
  const bridge = createClassroomBridge({ rootDir, boardFilePath, filmsFilePath, userFilmsDir, ttsCacheDir, researchFetch, previewUrlGetter });

  const server = createServer(async (req, res) => {
    try {
      const handled = await bridge.handleRequest(req, res);
      if (handled) return;
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = urlPath === '/' ? 'presentation.html' : urlPath.replace(/^\/+/, '');
      const target = resolve(canonicalDir, rel);
      if (target !== canonicalDir && !target.startsWith(canonicalDir + sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Forbidden');
        return;
      }
      const info = await stat(target);
      if (!info.isFile()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const bytes = await readFile(target);
      res.writeHead(200, {
        'Content-Type': MIME[extname(target).toLowerCase()] || 'application/octet-stream',
        'Content-Length': bytes.length,
        'Cache-Control': 'no-store'
      });
      res.end(bytes);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
    }
  });

  try {
    actualPort = await listenOnPort(server, port);
  } catch (err) {
    if (err?.code === 'EADDRINUSE' && port !== 0) {
      actualPort = await listenOnPort(server, 0);
    } else {
      throw err;
    }
  }

  return {
    server,
    bridge,
    port: actualPort,
    url: `http://127.0.0.1:${actualPort}`,
    previewUrl: previewUrlGetter(),
    close: async () => {
      bridge.close();
      await new Promise(resolveClose => server.close(() => resolveClose()));
    }
  };
}
