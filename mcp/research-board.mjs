/* A preview may share the board with a second local port. Re-read the
 * current file under a short lock, replace it atomically, then notify SSE.
 * A damaged board stays available on disk for recovery. */
import { lstat, mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { withStoreLock } from './store-lock.mjs';

export const maxCards = 40;
const maxBytes = 4 * 1024 * 1024;
const pending = new Map();

export function openResearchBoard(path) {
  const file = resolve(path);
  const lock = file + '.writing';
  async function read() {
    try {
      const info = await lstat(file);
      if (!info.isFile() || info.size > maxBytes) throw new Error();
      const parsed = JSON.parse(await readFile(file, 'utf8'));
      const cards = Array.isArray(parsed) ? parsed : parsed?.cards;
      if (!Array.isArray(cards) || !cards.every(card => typeof card?.id === 'string' &&
          typeof card.title === 'string' && (card.metrics == null || Array.isArray(card.metrics)))) throw new Error();
      return cards.slice(0, maxCards);
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw new Error('board-unreadable');
    }
  }
  async function replace(change) {
    const tmp = file + '.' + randomUUID() + '.tmp';
    try {
      const update = await change(await read());
      const bytes = JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), cards: update.cards }, null, 2) + '\n';
      if (Buffer.byteLength(bytes) > maxBytes) throw new Error('board-too-large');
      try {
        await writeFile(tmp, bytes, { flag: 'wx', mode: 0o600, flush: true });
        await rename(tmp, file);
      } catch { throw new Error('board-not-saved'); }
      return update;
    } finally {
      await unlink(tmp).catch(() => {});
    }
  }
  function update(change) {
    const prior = pending.get(file) || Promise.resolve();
    const next = prior.then(async () => {
      await mkdir(dirname(file), { recursive: true });
      return withStoreLock(lock, 'board', () => replace(change));
    });
    const end = next.then(done, done);
    function done() { if (pending.get(file) === end) pending.delete(file); }
    pending.set(file, end);
    return next;
  }
  return { read, update };
}
