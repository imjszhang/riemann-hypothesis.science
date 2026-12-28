/* Zero-dependency localhost HTTP/SSE bridge between the 3D classroom and MCP Server. */
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';
import { createTtsService } from './tts.mjs';
import locale from '../presentation/i18n/locale.cjs';
import { createUserFilmStore } from './film-store.mjs';

const MAX_BOARD_CARDS = 40;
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

function sanitizeCard(raw, tr) {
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
    source: raw.source ? String(raw.source).trim().slice(0, 200) : '',
    evidenceStatus: raw.evidenceStatus ? String(raw.evidenceStatus).trim().slice(0, 60) : '',
    createdAt: raw.createdAt || new Date().toISOString()
  };
  return card;
}

export function createClassroomBridge({ rootDir, boardFilePath, filmsFilePath, userFilmsDir, ttsCacheDir, previewUrlGetter = () => null } = {}) {
  const effectiveRoot = rootDir || process.cwd();
  const boardPath = boardFilePath || resolve(effectiveRoot, '.local/research-board.json');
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
  const clients = new Set();
  const pending = new Map();
  let boardCards = [];
  let loaded = false;
  let lastState = null;
  let lastStateAt = null;

  async function ensureLoaded() {
    if (loaded) return;
    loaded = true;
    try {
      const text = await readFile(boardPath, 'utf8');
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed)) boardCards = parsed.slice(0, MAX_BOARD_CARDS);
      else if (Array.isArray(parsed?.cards)) boardCards = parsed.cards.slice(0, MAX_BOARD_CARDS);
    } catch {
      boardCards = [];
    }
    await filmStore.list();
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

  async function persistBoard() {
    try {
      await mkdir(dirname(boardPath), { recursive: true });
      await writeFile(boardPath, JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), cards: boardCards }, null, 2) + '\n', 'utf8');
    } catch (err) {
      // Persistence failure should not crash the live SSE bridge
      console.error('[classroom-bridge] failed to persist board:', err?.message ?? err);
    }
  }

  function broadcast(event, payload) {
    const line = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of clients) {
      try {
        res.write(line);
      } catch {
        clients.delete(res);
      }
    }
  }

  // Crossing into or out of the 3D room can include first-time scene setup
  // and a camera flight. Do not penalize reads while allowing that work to finish.
  const navigation = new Set(['goToPlace', 'focusBoard', 'focusShelf', 'openBook', 'openCinema', 'openIpad']);
  function dispatchCommand(action, params = {}, timeoutMs = navigation.has(action) ? 12000 : 4500) {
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
        resolveCmd({ ok: false, error: 'timeout', action, lastState });
      }, Math.max(500, Math.min(15000, Number(timeoutMs) || 4500)));
      pending.set(id, { resolve: resolveCmd, timer });
      broadcast('command', { id, action, params });
    });
  }

  async function mutateBoard(body = {}, tr = locale.wording()) {
    await ensureLoaded();
    const op = String(body.op || 'list');
    if (op === 'pin') {
      const card = sanitizeCard(body.card, tr);
      boardCards = [card, ...boardCards.filter(c => c.id !== card.id)].slice(0, MAX_BOARD_CARDS);
      await persistBoard();
      broadcast('board', { op: 'pin', card, cards: boardCards });
      return { ok: true, op: 'pin', card, cards: boardCards };
    }
    if (op === 'remove') {
      const targetId = String(body.id || '').trim();
      const before = boardCards.length;
      boardCards = boardCards.filter(c => c.id !== targetId);
      await persistBoard();
      broadcast('board', { op: 'remove', id: targetId, cards: boardCards });
      return { ok: true, op: 'remove', removed: before - boardCards.length, cards: boardCards };
    }
    if (op === 'clear') {
      boardCards = [];
      await persistBoard();
      broadcast('board', { op: 'clear', cards: boardCards });
      return { ok: true, op: 'clear', cards: boardCards };
    }
    return { ok: true, op: 'list', cards: boardCards };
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
    await ensureLoaded();

    try {
      if (pathname === '/api/classroom/events' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-store',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no'
        });
        const ttsStatus = await tts.getStatus();
        const customFilms = await filmStore.list();
        const filmStats = await getFilmStats();
        res.write(`event: init\ndata: ${JSON.stringify({ boardCards, customFilms, filmStats, tts: ttsStatus, previewUrl: previewUrlGetter() })}\n\n`);
        clients.add(res);
        const hb = setInterval(() => {
          try { res.write(': ping\n\n'); } catch { clearInterval(hb); clients.delete(res); }
        }, 20000);
        hb.unref?.();
        req.on('close', () => { clearInterval(hb); clients.delete(res); });
        return true;
      }

      if (pathname === '/api/classroom/state' && req.method === 'GET') {
        // A passive observer can poll the cache. An agent needs a reply to
        // this particular request, even when the cached state looks recent.
        const refresh = new URL(rawUrl, 'http://localhost').searchParams.get('fresh') === '1';
        const reply = refresh ? await dispatchCommand('getState', {}, 1200) : null;
        const fresh = Boolean(reply?.ok && reply?.state);
        const ttsStatus = await tts.getStatus();
        const customFilms = await filmStore.list();
        const filmStats = await getFilmStats();
        sendJson(res, 200, {
          connectedClients: clients.size,
          lastState: fresh ? reply.state : lastState,
          lastStateAt: fresh ? reply.stateAt : lastStateAt,
          fresh,
          staleReason: fresh ? null : (refresh ? reply.error || 'missing-state' : 'cached'),
          boardCards,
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
        const result = await dispatchCommand(body.action, body.params || {}, body.timeoutMs);
        sendJson(res, 200, result);
        return true;
      }

      if (pathname === '/api/classroom/ack' && req.method === 'POST') {
        const body = await readJsonBody(req, tr);
        const entry = pending.get(body.id);
        if (entry && body.state) {
          lastState = body.state;
          lastStateAt = new Date().toISOString();
        }
        if (entry) {
          clearTimeout(entry.timer);
          pending.delete(body.id);
          entry.resolve({
            ok: Boolean(body.ok),
            result: body.result ?? null,
            error: body.error ?? null,
            state: body.state ?? null,
            stateAt: body.state ? lastStateAt : null
          });
        }
        sendJson(res, 200, { ok: true });
        return true;
      }

      if (pathname === '/api/classroom/board' && req.method === 'GET') {
        sendJson(res, 200, { cards: boardCards });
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
    for (const res of clients) {
      try { res.end(); } catch {}
    }
    clients.clear();
  }

  return {
    handleRequest,
    getState: async () => {
      await ensureLoaded();
      const customFilms = await filmStore.list();
      const filmStats = await getFilmStats();
      return { connectedClients: clients.size, lastState, lastStateAt, boardCards, customFilms, filmStats, previewUrl: previewUrlGetter() };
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

export async function startBridgeServer({ outDir, rootDir, port = 4173, boardFilePath, filmsFilePath, userFilmsDir, ttsCacheDir } = {}) {
  const canonicalDir = resolve(outDir);
  let actualPort = port;
  const previewUrlGetter = () => `http://127.0.0.1:${actualPort}/presentation.html`;
  const bridge = createClassroomBridge({ rootDir, boardFilePath, filmsFilePath, userFilmsDir, ttsCacheDir, previewUrlGetter });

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
