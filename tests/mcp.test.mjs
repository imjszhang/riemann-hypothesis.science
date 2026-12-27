import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { startBridgeServer } from '../mcp/bridge.mjs';
import { createMcpHandler } from '../mcp/server.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function rpcCall(proc, msg) {
  return new Promise((resolveMsg, rejectMsg) => {
    const onData = chunk => {
      const lines = chunk.toString('utf8').split('\n').filter(Boolean);
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line);
          if (parsed.id === msg.id) {
            proc.stdout.off('data', onData);
            resolveMsg(parsed);
            return;
          }
        } catch {}
      }
    };
    proc.stdout.on('data', onData);
    proc.once('error', rejectMsg);
    proc.stdin.write(JSON.stringify(msg) + '\n');
  });
}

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

    abort.abort();
    // 4. Clear board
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

  try {
    const init = await rpcCall(proc, { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } });
    assert.equal(init.result.serverInfo.name, 'riemann-hypothesis-classroom');

    const tools = await rpcCall(proc, { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
    const names = tools.result.tools.map(t => t.name);
    for (const req of ['classroom_get_state', 'classroom_go', 'classroom_focus_board', 'classroom_open_book', 'classroom_cinema', 'classroom_ipad', 'research_search', 'research_read', 'research_run_script', 'board_manage']) {
      assert(names.includes(req), `missing MCP tool: ${req}`);
    }

    const resources = await rpcCall(proc, { jsonrpc: '2.0', id: 3, method: 'resources/list', params: {} });
    assert.equal(resources.result.resources.length, 3);

    const search = await rpcCall(proc, { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'research_search', arguments: { query: 'Alpöge' } } });
    const searchData = JSON.parse(search.result.content[0].text);
    assert(searchData.archives.some(a => a.id === 'archive:alpoge-rh'));

    // Legacy N20/N40 stays hidden from MCP search
    const legacy = await rpcCall(proc, { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'research_search', arguments: { query: 'N20' } } });
    const legacyData = JSON.parse(legacy.result.content[0].text);
    assert.equal(legacyData.archives.length, 0);

    // Board pin & list via MCP
    const pin = await rpcCall(proc, {
      jsonrpc: '2.0', id: 6, method: 'tools/call',
      params: { name: 'board_manage', arguments: { op: 'pin', card: { title: 'MCP 实测', summary: '来自 stdio 测试' } } }
    });
    const pinData = JSON.parse(pin.result.content[0].text);
    assert.equal(pinData.cards.length, 1);

    // Script allowlist rejection
    const badScript = await rpcCall(proc, { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'research_run_script', arguments: { script: 'rm_rf' } } });
    assert.equal(badScript.result.isError, true);
  } finally {
    proc.kill('SIGTERM');
    await srv.close();
    await rm(tmp, { recursive: true, force: true });
  }
});

test('createMcpHandler enforces hidden archive boundaries and reads shelf catalog resource', async () => {
  const mcp = await createMcpHandler({ rootDir: root, autoServe: false });
  try {
    const res = await mcp.handleMessage({ jsonrpc: '2.0', id: 1, method: 'resources/read', params: { uri: 'riemann://shelf/catalog' } });
    const books = JSON.parse(res.result.contents[0].text);
    assert.equal(books.length, 23);
    assert(books.some(b => b.id === 'book:open-questions'));
    assert(!books.some(b => b.id === 'archive:project-zero-precision'));

    const hidden = await mcp.handleMessage({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'research_read', arguments: { id: 'archive:project-zero-precision' } } });
    assert.equal(hidden.result.isError, true);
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

  const legacy = await runCli(['search', 'N20'], { rootDir: root });
  assert.equal(legacy.data.archives.length, 0);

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
