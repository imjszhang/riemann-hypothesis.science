/* Zero-dependency localhost HTTP/SSE bridge between the 3D classroom and MCP Server. */
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { randomUUID } from 'node:crypto';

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

async function readJsonBody(req) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        rejectBody(new Error('Request body too large'));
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
        rejectBody(new Error('Invalid JSON body'));
      }
    });
    req.on('error', rejectBody);
  });
}

function sanitizeCard(raw) {
  if (!raw || typeof raw !== 'object') throw new Error('card must be an object');
  const title = String(raw.title || '').trim().slice(0, 160);
  if (!title) throw new Error('card.title is required');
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

export function createClassroomBridge({ rootDir, boardFilePath, previewUrlGetter = () => null } = {}) {
  const boardPath = boardFilePath || resolve(rootDir || process.cwd(), '.local/research-board.json');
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

  function dispatchCommand(action, params = {}, timeoutMs = 4500) {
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

  async function mutateBoard(body = {}) {
    await ensureLoaded();
    const op = String(body.op || 'list');
    if (op === 'pin') {
      const card = sanitizeCard(body.card);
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

  async function handleRequest(req, res) {
    const rawUrl = req.url || '/';
    const pathname = rawUrl.split('?')[0];
    if (!pathname.startsWith('/api/classroom/')) return false;
    await ensureLoaded();

    try {
      if (pathname === '/api/classroom/events' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-store',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no'
        });
        res.write(`event: init\ndata: ${JSON.stringify({ boardCards, previewUrl: previewUrlGetter() })}\n\n`);
        clients.add(res);
        const hb = setInterval(() => {
          try { res.write(': ping\n\n'); } catch { clearInterval(hb); clients.delete(res); }
        }, 20000);
        hb.unref?.();
        req.on('close', () => { clearInterval(hb); clients.delete(res); });
        return true;
      }

      if (pathname === '/api/classroom/state' && req.method === 'GET') {
        sendJson(res, 200, {
          connectedClients: clients.size,
          lastState,
          lastStateAt,
          boardCards,
          previewUrl: previewUrlGetter()
        });
        return true;
      }

      if (pathname === '/api/classroom/state' && req.method === 'POST') {
        const body = await readJsonBody(req);
        lastState = body;
        lastStateAt = new Date().toISOString();
        sendJson(res, 200, { ok: true });
        return true;
      }

      if (pathname === '/api/classroom/command' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (!body || typeof body.action !== 'string') {
          sendJson(res, 400, { ok: false, error: 'action is required' });
          return true;
        }
        const result = await dispatchCommand(body.action, body.params || {}, body.timeoutMs);
        sendJson(res, 200, result);
        return true;
      }

      if (pathname === '/api/classroom/ack' && req.method === 'POST') {
        const body = await readJsonBody(req);
        if (body.state) {
          lastState = body.state;
          lastStateAt = new Date().toISOString();
        }
        const entry = pending.get(body.id);
        if (entry) {
          clearTimeout(entry.timer);
          pending.delete(body.id);
          entry.resolve({
            ok: Boolean(body.ok),
            result: body.result ?? null,
            error: body.error ?? null,
            state: body.state ?? lastState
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
        const body = await readJsonBody(req);
        const result = await mutateBoard(body);
        sendJson(res, 200, result);
        return true;
      }

      sendJson(res, 404, { ok: false, error: 'Unknown bridge endpoint' });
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
      return { connectedClients: clients.size, lastState, lastStateAt, boardCards, previewUrl: previewUrlGetter() };
    },
    dispatchCommand,
    mutateBoard,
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

export async function startBridgeServer({ outDir, rootDir, port = 4173, boardFilePath } = {}) {
  const canonicalDir = resolve(outDir);
  let actualPort = port;
  const previewUrlGetter = () => `http://127.0.0.1:${actualPort}/presentation.html`;
  const bridge = createClassroomBridge({ rootDir, boardFilePath, previewUrlGetter });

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
