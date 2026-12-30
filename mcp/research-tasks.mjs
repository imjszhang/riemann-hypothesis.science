/* Shared only after an explicit action in the seminar. A task is an immutable
 * piece of text. No tool or shell is invoked here. Retries with the same ID and
 * input can recover a lost receipt without duplicating the request. */
import { link, lstat, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { withStoreLock } from './store-lock.mjs';

const idPattern = /^task-[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
export const isTaskId = id => typeof id === 'string' && idPattern.test(id);
const maxTasks = 64;
const validText = (text, max) => typeof text === 'string' && text.trim() && !text.includes('\0') && text.length <= max;
function checkInput(input) {
  if (!isTaskId(input?.id) || !validText(input.title, 180) || !validText(input.text, 16000)
      || !['en', 'zh-CN'].includes(input.lang)) throw new Error('invalid-task');
  return { id: input.id, lang: input.lang, title: input.title, text: input.text };
}
function summary({ id, createdAt, lang, title }, cards) {
  return { id, createdAt, lang, title, cardIds: cards.filter(c => c.taskId === id).map(c => c.id) };
}

export function createTaskStore(dir) {
  async function directory(create) {
    if (create) await mkdir(dir, { recursive: true, mode: 0o700 });
    const info = await lstat(dir).catch(err => { if (err.code !== 'ENOENT') throw err; });
    if (!info) return false;
    if (!info.isDirectory()) throw new Error('invalid-task-directory');
    return true;
  }
  function path(id) {
    if (!isTaskId(id)) throw new Error('invalid-task-id');
    return join(dir, id + '.json');
  }
  async function read(id) {
    const file = path(id);
    const info = await directory(false) && await lstat(file).catch(err => { if (err.code !== 'ENOENT') throw err; });
    if (!info) throw new Error('task-not-found');
    if (!info.isFile() || info.size > 128 * 1024) throw new Error('invalid-task-file');
    const raw = JSON.parse(await readFile(file, 'utf8'));
    if (raw.id !== id || raw.version !== 1 || !Number.isFinite(Date.parse(raw.createdAt))) throw new Error('invalid-task-file');
    return { ...checkInput(raw), createdAt: raw.createdAt };
  }
  async function ids() {
    if (!await directory(false)) return [];
    const names = await readdir(dir);
    return names.filter(n => n.endsWith('.json') && isTaskId(n.slice(0, -5))).map(n => n.slice(0, -5));
  }
  async function publish(raw) {
    const task = checkInput(raw);
    const file = path(task.id);
    const existing = await ids();
    if (!existing.includes(task.id) && existing.length >= maxTasks) throw new Error('task-limit');
    const tmp = join(dir, '.' + randomUUID() + '.tmp');
    const record = { version: 1, ...task, createdAt: new Date().toISOString() };
    try {
      await writeFile(tmp, JSON.stringify(record, null, 2) + '\n', { flag: 'wx', mode: 0o600, flush: true });
      // Atomic create without replacement, even for two live classroom ports.
      await link(tmp, file);
      return record;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      const found = await read(task.id);
      if (Object.keys(task).some(k => task[k] !== found[k])) throw new Error('task-id-conflict');
      return found;
    } finally {
      await unlink(tmp).catch(() => {});
    }
  }
  async function handle(input, cards = []) {
    const { op, id } = input || {};
    if (op === 'list') {
      const tasks = [];
      let unreadable = 0;
      for (const key of await ids()) {
        try { tasks.push(summary(await read(key), cards)); }
        catch { unreadable++; }
      }
      tasks.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { ok: true, tasks, unreadable, maxTasks };
    }
    if (op === 'read') {
      // A reply outlives its request if the reader withdraws the latter.
      // A missing original is ordinary in that view. Keep strict reads for
      // CLI/MCP, malformed files and unlinked IDs.
      try {
        const task = await read(id);
        return { ok: true, task: { ...summary(task, cards), text: task.text } };
      } catch (error) {
        if (input.fromReply === true && error.message === 'task-not-found' && cards.some(card => card.taskId === id)) {
          return { ok: true, task: null };
        }
        throw error;
      }
    }
    if (op === 'publish' || op === 'withdraw') {
      if (op === 'publish') checkInput(input.task);
      else path(id);
      if (!await directory(op === 'publish')) throw new Error('task-not-found');
      // Counting and inserting must be one operation across preview ports.
      return withStoreLock(join(dir, '.writing'), 'task', async () => {
        if (op === 'publish') return { ok: true, task: summary(await publish(input.task), cards) };
        await read(id);
        await unlink(path(id));
        return { ok: true, withdrawn: id };
      });
    }
    throw new Error('invalid-task-operation');
  }
  return { handle, read };
}
