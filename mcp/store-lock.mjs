/* A directory creation is atomic across processes sharing a data folder.
 * Readers see the old or the new file through rename/link and never wait.
 * Callers must validate their own storage directory before acquiring. */
import { lstat, mkdir, rmdir } from 'node:fs/promises';
import { setTimeout as pause } from 'node:timers/promises';

export async function withStoreLock(lock, kind, work, { wait = true } = {}) {
  for (let i = 0; i < 80; i++) {
    try { await mkdir(lock, { mode: 0o700 }); }
    catch (err) {
      if (err.code !== 'EEXIST') throw new Error(kind + '-not-saved');
      const info = await lstat(lock).catch(() => null);
      // Empty directories only. A stale writer may have been interrupted.
      // The grace period exceeds the longest network timeout by over 10×.
      if (info?.isDirectory() && Date.now() - info.mtimeMs > 120000) {
        await rmdir(lock).catch(() => {});
      } else if (!wait) throw new Error(kind + '-busy');
      else await pause(25);
      continue;
    }
    try { return await work(); }
    finally { await rmdir(lock).catch(() => {}); }
  }
  throw new Error(kind + '-busy');
}
