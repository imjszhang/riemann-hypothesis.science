import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { startBridgeServer } from '../mcp/bridge.mjs';
import { runCli } from '../scripts/classroom-cli.mjs';

async function workspace(t) {
  const dir = await mkdtemp(join(tmpdir(), 'classroom-handoff-'));
  const boardFilePath = join(dir, 'board.json');
  const servers = [];
  t.after(async () => {
    await Promise.all(servers.map(server => server.close()));
    await rm(dir, { recursive: true, force: true });
  });
  async function open() {
    const server = await startBridgeServer({ port: 0, outDir: join(dir, 'public'), rootDir: dir, boardFilePath,
      researchFetch: async () => { throw new Error('No external requests in this fixture'); } });
    servers.push(server);
    const post = async (name, body, headers) => {
      const res = await fetch(server.url + '/api/classroom/' + name, {
        method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body)
      });
      return { status: res.status, ...await res.json() };
    };
    const cli = (...argv) => runCli(argv, { bridgeUrl: server.url });
    return { post, cli, origin: server.url };
  }
  return { dir, boardFilePath, open };
}

test('shared tasks have stable receipts, linked replies, explicit withdrawal and no draft in list responses', async t => {
  const { open, dir } = await workspace(t);
  const { post, cli, origin } = await open();
  const task = { title: 'Synthetic review', text: 'Terms of this request', lang: 'en', id: 'task-' + randomUUID() };
  const publish = () => post('tasks', { op: 'publish', task }, { Origin: origin });
  const receipts = await Promise.all([publish(), publish(), publish()]);
  assert(receipts.every(r => r.ok && r.task.createdAt === receipts[0].task.createdAt));
  assert.deepEqual(await readdir(join(dir, 'research-tasks')), [task.id + '.json']);
  assert.equal((await post('tasks', { op: 'publish', task: { ...task, text: 'changed' } })).error, 'task-id-conflict');
  const { data: list } = await cli('tasks', 'list');
  assert.equal(list.tasks.length, 1);
  assert(!JSON.stringify(list).includes(task.text));
  assert.equal((await cli('tasks', 'read', task.id)).data.task.text, task.text);
  const route = [{ target: 'waves', focus: { k: 100, ref: 5, sample: 1055 }, caption: 'Compare the error here.' }];
  const { data: pinned } = await cli('pin', '--title', 'Synthetic reply', '--summary', 'For review',
    '--task', task.id, '--route', JSON.stringify(route));
  assert.deepEqual(pinned.card.route, route);
  assert.deepEqual((await post('tasks', { op: 'read', id: task.id })).task.cardIds, [pinned.card.id]);
  assert.equal((await post('tasks', { op: 'withdraw', id: task.id })).withdrawn, task.id);
  assert.equal((await post('tasks', { op: 'read', id: task.id })).error, 'task-not-found');
  assert.equal((await post('tasks', { op: 'read', fromReply: true, id: task.id })).task, null);
  assert.equal((await post('board', { op: 'pin', card: pinned.card })).error, 'task-not-found');
  assert.equal((await post('board', { op: 'list' })).cards[0].taskId, task.id);
});

test('the local bridge limits shared reads and writes to its JSON clients and checks route and run IDs', async t => {
  const { open } = await workspace(t);
  const { post } = await open();
  for (const endpoint of ['tasks', 'verify', 'board', 'frontier', 'command']) {
    assert.equal((await post(endpoint, {}, { Origin: 'https://example.org' })).status, 403);
    assert.equal((await post(endpoint, {}, { 'Content-Type': 'text/plain' })).status, 403);
  }
  const pin = card => post('board', { op: 'pin', card: { title: 'Test', ...card } });
  assert.equal((await pin({ runId: '../run' })).error, 'invalid-run-id');
  assert.equal((await pin({ route: [{ target: 'radar', caption: 'check', action: 'check' }] })).error, 'invalid-study-route');
  assert.equal((await pin({ route: [{ target: 'library', caption: 'look', focus: { volume: 'ref:no-such-volume' } }] })).error,
    'invalid-study-route');
  const runId = 'run-' + randomUUID();
  assert.equal((await post('verify', { runId })).error, 'no-linked-run');
  assert((await pin({ runId })).ok);
  assert.equal((await post('verify', { runId, compare: runId })).error, 'no-linked-run');
  assert.equal((await post('verify', { runId, compare: 'run-' + randomUUID() })).error, 'no-linked-run');
  assert.equal((await post('verify', { runId })).error, 'run-unavailable');
});

test('two preview ports serialize reply updates and a new preview recovers exactly the saved cards', async t => {
  const { boardFilePath, open } = await workspace(t);
  const sessions = await Promise.all([open(), open()]);
  const replies = await Promise.all(Array.from({ length: 18 }, (_, i) =>
    sessions[i % 2].post('board', { op: 'pin', card: { id: 'r' + i, title: 'Reply ' + i, details: 'x'.repeat(i * 100) } })));
  assert(replies.every(r => r.status === 200 && r.ok));
  const saved = JSON.parse(await readFile(boardFilePath, 'utf8')).cards;
  assert.equal(saved.length, replies.length);
  assert.equal(new Set(saved.map(c => c.id)).size, replies.length);
  for (const session of [...sessions, await open()]) {
    const reply = await session.post('board', { op: 'list' });
    assert.deepEqual(reply.cards, saved);
  }
});

test('a broken board is kept intact and never reported as a successful pin', async t => {
  const { boardFilePath, open } = await workspace(t);
  const { post } = await open();
  const damaged = '{"cards":[{"id":"truncated';
  await writeFile(boardFilePath, damaged);
  const update = () => post('board', { op: 'pin', card: { title: 'Not saved' } });
  assert.equal((await update()).error, 'board-unreadable');
  assert.equal(await readFile(boardFilePath, 'utf8'), damaged);
  await rm(boardFilePath);
  await mkdir(boardFilePath);
  assert.equal((await update()).ok, false);
  await rm(boardFilePath, { recursive: true });
  assert.equal((await post('board', { op: 'list' })).cards.length, 0);
  assert((await update()).ok);
});

test('an addressed classroom command cannot fall through to a different window or its cached state', async t => {
  const { open } = await workspace(t);
  const { post, cli, origin } = await open();
  const ctrl = new AbortController();
  t.after(() => ctrl.abort());
  async function page() {
    const response = await fetch(origin + '/api/classroom/events', { signal: ctrl.signal });
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    async function receive(name) {
      while (!rest.includes('\n\n')) {
        const { done, value } = await reader.read();
        assert.equal(done, false);
        rest += value;
      }
      const i = rest.indexOf('\n\n');
      const message = rest.slice(0,i);
      rest = rest.slice(i + 2);
      const [event, data] = message.split('\n');
      assert.equal(event, 'event: ' + name);
      return JSON.parse(data.slice(6));
    }
    const { viewer } = await receive('init');
    return { viewer, next: () => receive('command') };
  }
  const first = await page(), second = await page();
  assert.notEqual(first.viewer, second.viewer);
  const pending = cli('signal', '--viewer', first.viewer);
  const command = await first.next();
  assert.equal(command.action, 'signal');
  await post('ack', { id: command.id, viewer: second.viewer, ok: true, result: 'wrong' });
  await post('ack', { id: command.id, viewer: first.viewer, ok: true, result: 'right' });
  assert.equal((await pending).data.result, 'right');
  const caption = 'Which truncation works better here?';
  const queued = cli('suggest', 'waves', '--k', '5', '--ref', '1', '--sample', '1179',
    '--caption', caption, '--viewer', first.viewer);
  const slip = await first.next();
  assert.equal(slip.viewer, first.viewer);
  assert.equal(slip.action, 'suggestStop');
  assert.deepEqual(slip.params, { target: 'waves', focus: { k: 5, ref: 1, sample: 1179 }, caption });
  await post('ack', { id: slip.id, viewer: first.viewer, ok: true, result: { suggested: true }, state: { oldPage: true } });
  const receipt = (await queued).data;
  assert.equal(receipt.result.suggested, true);
  assert.equal(receipt.state, null);
  assert.equal(receipt.stateAt, null);
  assert.equal((await (await fetch(origin + '/api/classroom/state')).json()).lastState, null);
  assert.equal((await post('command', { action: 'suggestStop', params: slip.params })).error, 'viewer-required');
  assert.equal((await post('command', { action: 'suggestStop', viewer: first.viewer,
    params: { ...slip.params, focus: { k: 201 } } })).error, 'invalid-study-route');
  await assert.rejects(cli('suggest', 'waves', '--caption', caption));
  await assert.rejects(cli('suggest', 'waves', '--viewer', first.viewer));
  await assert.rejects(cli('suggest', 'waves', '--viewer', first.viewer, '--caption', ' '.repeat(2)));
  await assert.rejects(cli('suggest', '2', '--viewer', first.viewer, '--caption', caption));
  // The next command on the second page must be its own query, with no pending suggestion.
  const state = cli('state', '--viewer', second.viewer);
  const query = await second.next();
  assert.equal(query.action, 'getState');
  await post('ack', { id: query.id, viewer: second.viewer, ok: true, state: { floor: 2 } });
  assert.equal((await state).data.lastState.floor, 2);
  const other = ['v-00000000', 'v-00000001', 'v-00000002'].find(id => ![first.viewer,second.viewer].includes(id));
  const expired = await cli('state', '--viewer', other);
  assert.equal(expired.exitCode, 1);
  assert.equal(expired.data.error, 'viewer-not-found');
  assert.equal(expired.data.lastState, null);
  assert.equal((await post('command', { action: 'visitBuilding', viewer: '' })).error, 'viewer-not-found');
  assert.equal((await post('command', { action: 'signal' })).error, 'viewer-required');
  await assert.rejects(cli('tasks', 'list', '--viewer', first.viewer));
  await assert.rejects(cli('building', 'zeros', '--viewer', '*'));
});

test('only one last task fits even when two servers publish together', async t => {
  const { open, dir } = await workspace(t);
  const first = await open(), second = await open();
  const folder = join(dir, 'research-tasks');
  const max = (await first.post('tasks', { op: 'list' })).maxTasks;
  const fresh = () => ({ id: 'task-' + randomUUID(), title: 'Shared', text: 'Public note', lang: 'en' });
  await mkdir(folder);
  await Promise.all(Array.from({ length: max - 1 }, () => {
    const task = { ...fresh(), version: 1, createdAt: new Date().toISOString() };
    return writeFile(join(folder, task.id + '.json'), JSON.stringify(task));
  }));
  const pair = await Promise.all([first, second].map(s => s.post('tasks', { op: 'publish', task: fresh() })));
  assert.equal(pair.filter(r => r.ok).length, 1);
  assert.equal(pair.find(r => !r.ok).error, 'task-limit');
  assert.equal((await second.post('tasks', { op: 'list' })).tasks.length, max);
});
