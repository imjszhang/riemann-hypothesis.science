import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { createInterface } from 'node:readline';
import { startBridgeServer } from '../mcp/bridge.mjs';
import { createMcpHandler } from '../mcp/server.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('classroom bridge handles board persistence and SSE command/ack round-trip', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'rh-bridge-test-'));
  const boardFile = join(tmp, 'board.json');
  await writeFile(join(tmp, 'presentation.html'), '<html>ok</html>', 'utf8');
  const srv = await startBridgeServer({ outDir: tmp, rootDir: root, port: 0, boardFilePath: boardFile });

  try {
    // 1. Pin and persist a board card
    const pinRes = await fetch(`${srv.url}/api/classroom/board`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        op: 'pin',
        card: {
          id: 'test-card-1',
          title: '零点间距验证',
          kind: 'experiment',
          summary: '测试卡片',
          metrics: [{ label: '范围', value: '1–100' }]
        }
      })
    }).then(r => r.json());
    assert.equal(pinRes.ok, true);
    assert.equal(pinRes.cards.length, 1);
    assert.equal(pinRes.cards[0].id, 'test-card-1');

    // 2. No connected clients -> graceful fallback
    const noClient = await fetch(`${srv.url}/api/classroom/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'focusBoard', params: { slot: 4 } })
    }).then(r => r.json());
    assert.equal(noClient.ok, false);
    assert.equal(noClient.error, 'no-connected-classroom');

    // 3. Simulated SSE client receives command and sends ack
    const abort = new AbortController();
    const esRes = await fetch(`${srv.url}/api/classroom/events`, { signal: abort.signal });
    const reader = esRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    // Wait for init event
    while (!buffer.includes('event: init')) {
      const { value } = await reader.read();
      buffer += decoder.decode(value, { stream: true });
    }
    assert.match(buffer, /test-card-1/);

    const cmdPromise = fetch(`${srv.url}/api/classroom/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'openBook', params: { bookId: 'archive:alpoge-rh', page: 3 } })
    }).then(r => r.json());

    // Wait for command event and ack it
    while (!buffer.includes('event: command')) {
      const { value } = await reader.read();
      buffer += decoder.decode(value, { stream: true });
    }
    const cmdLine = buffer.split('\n').filter(l => l.startsWith('data: ')).at(-1);
    const cmdPayload = JSON.parse(cmdLine.slice(6));
    assert.equal(cmdPayload.action, 'openBook');
    assert.equal(cmdPayload.params.page, 3);

    await fetch(`${srv.url}/api/classroom/ack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: cmdPayload.id, ok: true, result: { opened: 'archive:alpoge-rh', page: 3 } })
    });

    const cmdResp = await cmdPromise;
    assert.equal(cmdResp.ok, true);
    assert.equal(cmdResp.result.opened, 'archive:alpoge-rh');

    // 4. Language commands pass through the CLI and MCP, and return a browser acknowledgement.
    const { runCli } = await import('../scripts/classroom-cli.mjs');
    buffer = '';
    const language = runCli(['language', 'zh'], { bridgeUrl: srv.url });
    while (!buffer.includes('event: command')) {
      const { value } = await reader.read();
      buffer += decoder.decode(value, { stream: true });
    }
    const command = JSON.parse(buffer.split('\n').find(line => line.startsWith('data: ')).slice(6));
    assert.equal(command.action, 'setLanguage');
    assert.deepEqual(command.params, { lang: 'zh-CN' });
    const state = { language: 'zh-CN', book: { bookId: 'archive:alpoge-rh', page: 3 } };
    await fetch(srv.url + '/api/classroom/ack', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: command.id, ok: true, result: state, state })
    });
    const changed = (await language).data;
    assert.equal(changed.ok, true);
    assert.deepEqual(changed.result, state);
    // A passive read must not contact the page or claim the snapshot is fresh.
    const cached = await (await fetch(srv.url + '/api/classroom/state')).json();
    assert.equal(cached.fresh, false);
    assert.deepEqual(cached.lastState, state);
    const reading = runCli(['language'], { bridgeUrl: srv.url });
    buffer = '';
    while (!buffer.includes('event: command')) {
      const { value } = await reader.read();
      buffer += decoder.decode(value, { stream: true });
    }
    const probe = JSON.parse(buffer.split('\n').find(line => line.startsWith('data: ')).slice(6));
    assert.equal(probe.action, 'getState');
    const moved = { ...state, book: { ...state.book, page: 4 } };
    await fetch(srv.url + '/api/classroom/ack', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: probe.id, ok: true, result: moved, state: moved })
    });
    const readBack = (await reading).data;
    assert.equal(readBack.connectedClients, 1);
    assert.equal(readBack.fresh, true);
    assert.deepEqual(readBack.lastState, moved);
    // A connected event stream alone is insufficient evidence of a live page.
    const stale = (await runCli(['state'], { bridgeUrl: srv.url })).data;
    assert.equal(stale.fresh, false);
    assert.equal(stale.staleReason, 'timeout');
    assert.deepEqual(stale.lastState, moved);
    abort.abort();
    // 5. Clear board
    const cleared = await fetch(`${srv.url}/api/classroom/board`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'clear' })
    }).then(r => r.json());
    assert.equal(cleared.cards.length, 0);
  } finally {
    await srv.close();
    await rm(tmp, { recursive: true, force: true });
  }
});

test('MCP stdio server supports handshake, tools, resources, search, board ops and allowlisted script validation', async () => {
  const tmp = await mkdtemp(join(tmpdir(), 'rh-mcp-test-'));
  const boardFile = join(tmp, 'board.json');
  await writeFile(join(tmp, 'presentation.html'), '<html>ok</html>', 'utf8');
  const srv = await startBridgeServer({ outDir: tmp, rootDir: root, port: 0, boardFilePath: boardFile });

  const proc = spawn('node', ['mcp/server.mjs'], {
    cwd: root,
    env: { ...process.env, RIEMANN_BRIDGE_URL: srv.url, RIEMANN_MCP_NO_AUTO_SERVE: '1' },
    stdio: ['pipe', 'pipe', 'pipe']
  });

  // Each sequential request has one newline-delimited reply. A single tools/list
  // response can span multiple pipe reads, including in the middle of a UTF-8 character.
  const replies = createInterface({ input: proc.stdout, crlfDelay: Infinity });
  async function rpcCall(msg) {
    const reply = once(replies, 'line', { signal: AbortSignal.timeout(15000) });
    proc.stdin.write(JSON.stringify(msg) + '\n');
    const [line] = await reply;
    const parsed = JSON.parse(line);
    assert.equal(parsed.id, msg.id);
    assert.equal(parsed.error, undefined, `${msg.method} failed: ${parsed.error?.message}`);
    return parsed;
  }

  try {
    const init = await rpcCall({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } });
    assert.equal(init.result.serverInfo.name, 'riemann-hypothesis-classroom');

    const tools = await rpcCall({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    const invalidFilm = await rpcCall({
      jsonrpc: '2.0', id: 21, method: 'tools/call', params: {
        name: 'cinema_publish_film', arguments: { film: { title: 'Missing shots' } }, _meta: { locale: 'zh-CN' }
      }
    });
    assert.equal(invalidFilm.result.isError, true);
    assert.match(invalidFilm.result.content[0].text, /镜头/);
    const names = tools.result.tools.map(t => t.name);
    for (const name of ['classroom_signal', 'classroom_guide', 'classroom_suggest', 'classroom_building',
      'research_frontier', 'research_papers', 'research_tasks']) assert.ok(names.includes(name), 'missing MCP tool: ' + name);
    for (const req of ['classroom_get_state', 'classroom_set_language', 'classroom_go', 'classroom_focus_board', 'classroom_open_book', 'classroom_cinema', 'cinema_publish_film', 'cinema_manage_films', 'classroom_ipad', 'research_search', 'research_read', 'research_run_script', 'board_manage']) {
      assert(names.includes(req), `missing MCP tool: ${req}`);
    }

    const resources = await rpcCall({ jsonrpc: '2.0', id: 3, method: 'resources/list', params: {} });
    assert.equal(resources.result.resources.length, 3);
    const liveResource = await rpcCall({
      jsonrpc: '2.0', id: 22, method: 'resources/read',
      params: { uri: 'riemann://classroom/state', _meta: { locale: 'zh-CN' } }
    });
    assert.equal(JSON.parse(liveResource.result.contents[0].text).connectedClients, 0);

    const search = await rpcCall({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'research_search', arguments: { query: 'Alpöge' } } });
    const searchData = JSON.parse(search.result.content[0].text);
    assert(searchData.archives.some(a => a.id === 'archive:alpoge-rh'));

    // The same standalone data feeds the catalog, search and direct reads.
    const legacy = await rpcCall({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'research_search', arguments: { query: 'N20' } } });
    const legacyData = JSON.parse(legacy.result.content[0].text);
    for (const key of ['archives', 'books', 'sources', 'claims']) assert.deepEqual(legacyData[key], []);

    // Board pin & list via MCP
    const pin = await rpcCall({
      jsonrpc: '2.0', id: 6, method: 'tools/call',
      params: { name: 'board_manage', arguments: { op: 'pin', card: { title: 'MCP 实测', summary: '来自 stdio 测试' } } }
    });
    const pinData = JSON.parse(pin.result.content[0].text);
    assert.equal(pinData.cards.length, 1);

    // Script allowlist rejection
    const badScript = await rpcCall({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'research_run_script', arguments: { script: 'rm_rf' } } });
    assert.equal(badScript.result.isError, true);
  } finally {
    replies.close();
    proc.kill('SIGTERM');
    await srv.close();
    await rm(tmp, { recursive: true, force: true });
  }
});

test('MCP and CLI can read fresh state through a cold voice probe without retrying a request', async t => {
  // Backend discovery can take three seconds before returning a fallback.
  // Delay only the state response. Leave the initial reachability check fast.
  const requests = [];
  const server = createServer(async (req, res) => {
    if (req.url === '/api/classroom/board') return res.end('{}');
    requests.push([req.method, req.url, req.headers['accept-language']]);
    await delay(3100);
    res.end(JSON.stringify({ connectedClients: 0, tts: { backend: 'browser-speech' } }));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const bridgeUrl = 'http://127.0.0.1:' + server.address().port;
  const mcp = await createMcpHandler({ bridgeUrl, autoServe: false });
  t.after(async () => {
    await mcp.close();
    await new Promise(done => server.close(done));
  });
  const { runCli } = await import('../scripts/classroom-cli.mjs');
  const [resource, cli] = await Promise.all([
    mcp.handleMessage({ jsonrpc: '2.0', id: 1, method: 'resources/read',
      params: { uri: 'riemann://classroom/state', _meta: { locale: 'zh-CN' } } }),
    runCli(['state', '--lang', 'en'], { bridgeUrl })
  ]);
  assert.equal(resource.error, undefined, resource.error?.message);
  assert.equal(JSON.parse(resource.result.contents[0].text).tts.backend, 'browser-speech');
  assert.equal(cli.exitCode ?? 0, 0, cli.data?.error);
  assert.equal(cli.data.connectedClients, 0);
  assert.deepEqual(requests.sort(), ['en', 'zh-CN'].map(lang => ['GET', '/api/classroom/state?fresh=1', lang]));
});

test('MCP exposes all six standalone archives and 23 books without any package-only entries', async () => {
  const mcp = await createMcpHandler({ rootDir: root, autoServe: false });
  try {
    const res = await mcp.handleMessage({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri: 'riemann://shelf/catalog' } });
    const books = JSON.parse(res.result.contents[0].text);
    assert.equal(books.length, 23);
    assert(books.some(b => b.id === 'book:open-questions'));
    assert(!books.some(b => b.id === 'archive:project-zero-precision'));

    const summary = await mcp.handleMessage({ jsonrpc: '2.0', id: 2, method: 'resources/read', params: { uri: 'riemann://archives/summary' } });
    const { archives } = JSON.parse(summary.result.contents[0].text);
    assert.equal(archives.length, 6);
    assert.deepEqual(archives.map(a => a.id).sort(), books.map(b => b.id).filter(id => id.startsWith('archive:')).sort());
    for (const id of ['archive:project-zero-precision', 'src:project-n40', 'src:open-science-145', 'deliverable:experiment:openai-7-8']) {
      const missing = await mcp.handleMessage({ jsonrpc: '2.0', id, method: 'tools/call', params: { name: 'research_read', arguments: { id } } });
      assert.equal(missing.result.isError, true);
      assert.match(missing.result.content[0].text, /Unknown research id/);
    }
  } finally {
    await mcp.close();
  }
});

test('companion CLI supports offline catalog/search/read commands and rejects unknown commands', async () => {
  const { runCli } = await import('../scripts/classroom-cli.mjs');
  const help = await runCli(['--help'], { rootDir: root });
  assert.equal(help.isHelp, true);
  assert.match(help.text, /riemann-classroom/);

  const books = await runCli(['books'], { rootDir: root });
  assert.equal(books.data.length, 23);
  assert(books.data.some(b => b.id === 'book:open-questions'));

  const search = await runCli(['search', 'Alpöge'], { rootDir: root });
  assert(search.data.archives.some(a => a.id === 'archive:alpoge-rh'));

  for (const term of ['N20', 'N40', 'Open-Science']) {
    const result = await runCli(['search', term], { rootDir: root });
    for (const key of ['archives', 'books', 'sources', 'claims']) assert.deepEqual(result.data[key], []);
  }
  const method = await runCli(['search', 'mpmath.zetazero'], { rootDir: root });
  assert(method.data.claims.some(c => c.id === 'claim:finite-not-proof'));

  const readRes = await runCli(['read', 'archive:alpoge-rh'], { rootDir: root });
  assert.equal(readRes.data.kind, 'archive');
  assert.equal(readRes.data.data.id, 'archive:alpoge-rh');

  await assert.rejects(() => runCli(['unknown-subcmd'], { rootDir: root }), /Unknown command/);
});

test('companion CLI controls live classroom bridge and manages iPad board cards', async () => {
  const { runCli } = await import('../scripts/classroom-cli.mjs');
  const tmp = await mkdtemp(join(tmpdir(), 'rh-cli-test-'));
  const boardFile = join(tmp, 'board.json');
  await writeFile(join(tmp, 'presentation.html'), '<html>ok</html>', 'utf8');
  const srv = await startBridgeServer({ outDir: tmp, rootDir: root, port: 0, boardFilePath: boardFile });
  const abort = new AbortController();

  try {
    const pinned = await runCli([
      'pin', '--title', 'CLI 实测卡片', '--kind', 'check', '--summary', '由 CLI 推送',
      '--metric', '范围=1-100', '--metric', '书目=23', '--evidence', '有限数值实验',
      '--bridge-url', srv.url
    ], { rootDir: root });
    assert.equal(pinned.data.ok, true);
    assert.equal(pinned.data.cards.length, 1);
    assert.deepEqual(pinned.data.cards[0].metrics, [
      { label: '范围', value: '1-100' },
      { label: '书目', value: '23' }
    ]);

    const listed = await runCli(['board-cards', 'list', '--bridge-url', srv.url], { rootDir: root });
    assert.equal(listed.data.cards.length, 1);

    // A language request without a connected browser offers the requested link, never a false success.
    const offline = (await runCli(['language', 'zh'], { bridgeUrl: srv.url })).data;
    assert.equal(offline.ok, false);
    assert.equal(offline.error, 'no-connected-classroom');
    assert.equal(new URL(offline.previewUrl).searchParams.get('lang'), 'zh-CN');
    assert.match(offline.message, /打开预览/);
    const again = (await runCli(['language', 'en'], { bridgeUrl: srv.url })).data;
    assert.match(again.message, /Open the preview/);
    assert.equal(new URL(again.previewUrl).searchParams.get('lang'), 'en');

    // Connect simulated SSE browser client to verify CLI board & book commands
    const esRes = await fetch(`${srv.url}/api/classroom/events`, { signal: abort.signal });
    const reader = esRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (!buffer.includes('event: init')) {
      const { value } = await reader.read();
      buffer += decoder.decode(value, { stream: true });
    }

    const waitAndAck = async expectedAction => {
      while (!buffer.includes('event: command')) {
        const { value } = await reader.read();
        buffer += decoder.decode(value, { stream: true });
      }
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() || '';
      const cmdBlock = blocks.find(b => b.includes('event: command'));
      const dataLine = cmdBlock.split('\n').find(l => l.startsWith('data: '));
      const payload = JSON.parse(dataLine.slice(6));
      assert.equal(payload.action, expectedAction);
      await fetch(`${srv.url}/api/classroom/ack`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: payload.id, ok: true, result: payload.params })
      });
    };

    const boardCmd = runCli(['board', '4', '--bridge-url', srv.url], { rootDir: root });
    await waitAndAck('focusBoard');
    const boardRes = await boardCmd;
    assert.equal(boardRes.data.ok, true);
    assert.equal(boardRes.data.result.slot, 4);

    const bookCmd = runCli(['book', 'archive:alpoge-rh', '--page', '3', '--bridge-url', srv.url], { rootDir: root });
    await waitAndAck('openBook');
    const bookRes = await bookCmd;
    assert.equal(bookRes.data.ok, true);
    assert.equal(bookRes.data.result.bookId, 'archive:alpoge-rh');
    assert.equal(bookRes.data.result.page, 3);

    const cleared = await runCli(['board-cards', 'clear', '--bridge-url', srv.url], { rootDir: root });
    assert.equal(cleared.data.cards.length, 0);
  } finally {
    abort.abort();
    await srv.close();
    await rm(tmp, { recursive: true, force: true });
  }
});

test('workspace Skill defines frontmatter, MCP/CLI routing, and scientific honesty rules', async () => {
  const { readFile } = await import('node:fs/promises');
  const skill = await readFile(join(root, '.agents/skills/riemann-classroom/SKILL.md'), 'utf8');
  assert(skill.startsWith('---\n'), 'SKILL.md must start with YAML frontmatter');
  assert.match(skill, /^name:\s*riemann-classroom$/m);
  assert.match(skill, /^description:/m);
  assert(skill.includes('riemann-hypothesis-classroom'));
  assert(skill.includes('scripts/classroom-cli.mjs'));
  assert(skill.includes('Family 003') && skill.includes('Alpöge') && skill.includes('Family 384'));
  assert(skill.includes('never prove RH'));
});

test('bridge, MCP, CLI, and Skill support dynamic code-video film publishing and auto-play', async () => {
  const { runCli } = await import('../scripts/classroom-cli.mjs');
  const { readFile } = await import('node:fs/promises');
  const tmp = await mkdtemp(join(tmpdir(), 'rh-film-test-'));
  const boardFile = join(tmp, 'board.json');
  const filmsFile = join(tmp, 'films.json');
  const filmJsonPath = join(tmp, 'sample-film.json');
  await writeFile(join(tmp, 'presentation.html'), '<html>ok</html>', 'utf8');
  const film = {
    id: 'custom:test-gue',
    title: '为什么零点互相排斥？',
    shortLabel: '零点排斥',
    evidenceStatus: '本机实算',
    shots: [
      { id: 's1', title: '为什么零点互相排斥？', narration: '开场抛出问题。', visual: { type: 'title-card', params: { subtitle: 'GUE vs Poisson' } }, duration: 5 },
      { id: 's2', title: 'GUE 对比', narration: '看直方图。', visual: { type: 'spacing-gue', params: { rmsGue: 0.0926, rmsPoisson: 0.4071, mean: 1.0038 } }, duration: 6 },
      { id: 's3', title: '总结与边界', narration: '有限样本不证明 RH。', visual: { type: 'takeaway-card', params: { points: ['排斥趋势明显'], boundary: '不构成证明' } }, duration: 5 }
    ]
  };
  await writeFile(filmJsonPath, JSON.stringify(film), 'utf8');

  const srv = await startBridgeServer({ outDir: tmp, rootDir: root, port: 0, boardFilePath: boardFile, filmsFilePath: filmsFile });
  const abort = new AbortController();
  try {
    // Connect simulated SSE client to confirm publish triggers openCinema autoplay
    const esRes = await fetch(`${srv.url}/api/classroom/events`, { signal: abort.signal });
    const reader = esRes.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (!buf.includes('event: init')) {
      const { value } = await reader.read();
      buf += decoder.decode(value, { stream: true });
    }

    const pubPromise = runCli(['film', 'publish', '--file', filmJsonPath, '--bridge-url', srv.url], { rootDir: root });
    while (!buf.includes('event: command')) {
      const { value } = await reader.read();
      buf += decoder.decode(value, { stream: true });
    }
    const blocks = buf.split('\n\n');
    const cmdBlock = blocks.find(b => b.includes('event: command'));
    const cmdData = JSON.parse(cmdBlock.split('\n').find(l => l.startsWith('data: ')).slice(6));
    assert.equal(cmdData.action, 'openCinema');
    assert.equal(cmdData.params.filmId, 'custom:test-gue');
    assert.equal(cmdData.params.autoplay, true);

    await fetch(`${srv.url}/api/classroom/ack`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: cmdData.id, ok: true, result: { active: true } })
    });

    const pubRes = await pubPromise;
    assert.equal(pubRes.data.ok, true);
    assert.equal(pubRes.data.films.length, 1);

    const listRes = await runCli(['film', 'list', '--bridge-url', srv.url], { rootDir: root });
    assert.equal(listRes.data.films.length, 1);

    const rmRes = await runCli(['film', 'remove', 'custom:test-gue', '--bridge-url', srv.url], { rootDir: root });
    assert.equal(rmRes.data.removed, 1);

    const skill = await readFile(join(root, '.agents/skills/riemann-classroom/SKILL.md'), 'utf8');
    assert(skill.includes('cinema_publish_film') && skill.includes('film publish'));
  } finally {
    abort.abort();
    await srv.close();
    await rm(tmp, { recursive: true, force: true });
  }
});

test('pluggable TTS service rejects path traversal and serves cached audio via bridge when available', async () => {
  const { createTtsService } = await import('../mcp/tts.mjs');
  const { readFile } = await import('node:fs/promises');
  const tmp = await mkdtemp(join(tmpdir(), 'rh-tts-test-'));
  const cacheDir = join(tmp, 'audio');
  await writeFile(join(tmp, 'presentation.html'), '<html>ok</html>', 'utf8');
  const srv = await startBridgeServer({ outDir: tmp, rootDir: root, port: 0, boardFilePath: join(tmp, 'board.json'), filmsFilePath: join(tmp, 'films.json'), ttsCacheDir: cacheDir });
  try {
    const ttsSvc = createTtsService({ rootDir: root, cacheDir });
    await assert.rejects(ttsSvc.synthesize({ text: '', lang: 'zh-CN' }), /朗读/);
    await assert.rejects(ttsSvc.synthesize({ text: '' }), /text is required/);
    // Strict filename validation prevents path traversal
    assert.equal(await ttsSvc.readCachedFile('../package.json'), null);
    assert.equal(await ttsSvc.readCachedFile('not-a-hash.mp3'), null);

    const status = await fetch(`${srv.url}/api/classroom/tts/status`).then(r => r.json());
    assert.equal(typeof status.available, 'boolean');

    if (status.available) {
      const key = async lang => (await ttsSvc.getCacheFilename({ text: 'ζ', lang })).filename;
      assert.equal(await key(), await key('en-US'));
      assert.equal(await key('zh'), await key('zh-CN'));
      assert.notEqual(await key('en'), await key('zh'));
      const first = await fetch(`${srv.url}/api/classroom/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: '黎曼猜想测试语音。', lang: 'zh' })
      }).then(r => r.json());
      assert.equal(first.ok, true);
      assert.equal(first.cached, false);
      const cached = await ttsSvc.getCacheFilename({ text: '黎曼猜想测试语音。', lang: 'zh-CN' });
      assert(first.url.endsWith('/' + cached.filename));
      assert.match(first.url, /^\/api\/classroom\/tts\/file\/[a-f0-9]+\.(mp3|m4a|wav)$/);

      const audioResp = await fetch(`${srv.url}${first.url}`);
      assert.equal(audioResp.status, 200);
      const buf = Buffer.from(await audioResp.arrayBuffer());
      assert(buf.length > 1000, `expected non-trivial audio bytes, got ${buf.length}`);

      const second = await fetch(`${srv.url}/api/classroom/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: '黎曼猜想测试语音。', lang: 'zh' })
      }).then(r => r.json());
      assert.equal(second.cached, true);
    }

    // Traversal over HTTP must return 404
    const badFile = await fetch(`${srv.url}/api/classroom/tts/file/..%2Fpackage.json`);
    assert.equal(badFile.status, 404);

    // Frontend defaults cinema voice ON with smart cross-platform voice selection
    const appSrc = await readFile(join(root, 'presentation/unified/app.js'), 'utf8');
    assert(appSrc.includes("lang: i18n.audioLanguage, voice: true"));
    assert(appSrc.includes('function pickBestBrowserVoice('));
    assert(appSrc.includes('cinemaUnlockVoiceBtn'));
    assert(appSrc.includes('function unlockCinemaAudioSync('));
    assert(appSrc.includes('ctx.resume().catch(() => {})'));
    assert(appSrc.includes('if (cinema.active && cinema.voice && cinema.voiceBlocked)'));

    const ttsSrc = await readFile(join(root, 'mcp/tts.mjs'), 'utf8');
    assert(ttsSrc.includes("'44100'"));
  } finally {
    await srv.close();
    await rm(tmp, { recursive: true, force: true });
  }
});

test('local user film store migrates legacy json, pins/renames/exports, prunes unpinned & orphaned audio', async () => {
  const { createUserFilmStore, exportFilmFilename } = await import('../mcp/film-store.mjs');
  const { runCli } = await import('../scripts/classroom-cli.mjs');
  const { readdir, readFile, stat } = await import('node:fs/promises');
  const tmp = await mkdtemp(join(tmpdir(), 'rh-film-lib-'));
  const legacyFile = join(tmp, 'research-films.json');
  const libDir = join(tmp, 'user-films');
  const audioDir = join(libDir, 'audio');
  await writeFile(join(tmp, 'presentation.html'), '<html>ok</html>', 'utf8');
  await writeFile(legacyFile, JSON.stringify({
    version: 1,
    films: [
      {
        id: 'custom:old-migrated',
        title: '旧片迁移测试',
        shortLabel: '旧片',
        shots: [{ id: 's1', narration: '这是迁移测试旁白。', visual: { type: 'title-card', params: {} }, duration: 5 }],
        createdAt: '2026-12-20T00:00:00.000Z'
      }
    ]
  }), 'utf8');

  // Direct store test: legacy migration + pin ordering + rename + export filename
  const store = createUserFilmStore({ rootDir: root, dir: libDir, legacyFilmsPath: legacyFile, maxFilms: 2 });
  const migrated = await store.list();
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].id, 'custom:old-migrated');
  const filmFiles = await readdir(join(libDir, 'films'));
  assert.equal(filmFiles.length, 1);
  await store.setPinned('custom:old-migrated', true);
  await store.publish({
    id: 'custom:second-film',
    title: '第二部短片',
    shortLabel: '第二部',
    shots: [{ id: 's1', narration: '第二部旁白。', visual: { type: 'title-card', params: {} }, duration: 4 }]
  });
  // Publishing a third film must evict unpinned 'custom:second-film', NOT pinned 'custom:old-migrated'
  const pub3 = await store.publish({
    id: 'custom:third-film',
    title: '第三部短片',
    shortLabel: '第三部',
    shots: [{ id: 's1', narration: '第三部旁白。', visual: { type: 'title-card', params: {} }, duration: 4 }]
  });
  assert.equal(pub3.evictedCount, 1);
  const afterEvict = (await store.list()).map(f => f.id);
  assert(afterEvict.includes('custom:old-migrated'), 'pinned film must survive eviction');
  assert(afterEvict.includes('custom:third-film'));
  assert(!afterEvict.includes('custom:second-film'));
  assert.equal(exportFilmFilename(migrated[0]), 'old-migrated.film.json');

  // Bridge + CLI + orphan audio pruning test
  const srv = await startBridgeServer({ outDir: tmp, rootDir: root, port: 0, boardFilePath: join(tmp, 'board.json'), userFilmsDir: libDir, ttsCacheDir: audioDir });
  try {
    // Seed an orphan audio file matching FILENAME_RE
    const { mkdir } = await import('node:fs/promises');
    await mkdir(audioDir, { recursive: true });
    const orphanFile = join(audioDir, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.mp3');
    await writeFile(orphanFile, Buffer.alloc(512, 7));

    // Rename & pin via CLI
    const ren = await runCli(['film', 'rename', 'custom:third-film', '--label', '新短标', '--bridge-url', srv.url], { rootDir: root });
    assert.equal(ren.data.film.shortLabel, '新短标');

    const expOut = join(tmp, 'exported.film.json');
    const exp = await runCli(['film', 'export', 'custom:old-migrated', '--out', expOut, '--bridge-url', srv.url], { rootDir: root });
    assert.equal(exp.data.ok, true);
    const expJson = JSON.parse(await readFile(expOut, 'utf8'));
    assert.equal(expJson.id, 'custom:old-migrated');

    const expHttp = await fetch(`${srv.url}/api/classroom/films/export/${encodeURIComponent('custom:old-migrated')}`);
    assert.equal(expHttp.status, 200);
    assert.match(expHttp.headers.get('content-disposition') || '', /old-migrated\.film\.json/);

    // Prune removes unpinned 'custom:third-film' and orphaned audio, keeps pinned 'custom:old-migrated'
    const pruned = await runCli(['film', 'prune', '--bridge-url', srv.url], { rootDir: root });
    assert.equal(pruned.data.removed, 1);
    assert.equal(pruned.data.films.length, 1);
    assert.equal(pruned.data.films[0].id, 'custom:old-migrated');
    assert.equal(pruned.data.audioPruned.removedFiles, 1);
    await assert.rejects(() => stat(orphanFile));

    // Frontend library popover wiring & Git safety
    const [pageSrc, appSrc, gitignore] = await Promise.all([
      readFile(join(root, 'presentation/unified/page.html'), 'utf8'),
      readFile(join(root, 'presentation/unified/app.js'), 'utf8'),
      readFile(join(root, '.gitignore'), 'utf8')
    ]);
    assert(pageSrc.includes('id="cinemaLibraryBtn"') && pageSrc.includes('id="cinemaLibraryPanel"'));
    assert(appSrc.includes('function renderCinemaLibrary(') && appSrc.includes('downloadFilmJson('));
    assert(gitignore.includes('*.film.json') && gitignore.includes('.local/'));
  } finally {
    await srv.close();
    await rm(tmp, { recursive: true, force: true });
  }
});
