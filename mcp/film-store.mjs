/* Zero-dependency local user film library store (.local/user-films/).
 * Structure:
 *   <baseDir>/
 *     index.json      # lightweight catalog metadata (version 2)
 *     films/<id>.json # one standalone JSON file per film
 *     audio/          # TTS cache directory (managed by mcp/tts.mjs)
 */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import locale from '../presentation/i18n/locale.cjs';

export const VALID_FILM_VISUALS = new Set([
  'number-line-region',
  'zeros-on-line',
  'prime-staircase-waves',
  'claim-scope-compare',
  'proof-relations',
  'timeline',
  'title-card',
  'formula-spotlight',
  'spacing-gue',
  'takeaway-card'
]);

export function sanitizeFilm(raw, tr = locale.wording()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(tr('film must be an object', 'film 必须是对象'));
  const title = String(raw.title || '').trim().slice(0, 120);
  if (!title) throw new Error(tr('film.title is required', '请提供片名 film.title'));
  if (!Array.isArray(raw.shots) || raw.shots.length < 1 || raw.shots.length > 16) {
    throw new Error(tr('film.shots must contain 1-16 shots', 'film.shots 需要包含 1 至 16 个镜头'));
  }
  const shots = raw.shots.map((s, idx) => {
    if (!s || typeof s !== 'object') throw new Error(tr(`shot ${idx + 1} must be an object`, `第 ${idx + 1} 镜必须是对象`));
    const vType = String(s.visual?.type || '').trim();
    if (!VALID_FILM_VISUALS.has(vType)) throw new Error(tr(`shot ${idx + 1} invalid visual.type: ${vType}`, `第 ${idx + 1} 镜的 visual.type 无效：${vType}`));
    const params = (s.visual?.params && typeof s.visual.params === 'object' && !Array.isArray(s.visual.params))
      ? JSON.parse(JSON.stringify(s.visual.params))
      : {};
    const duration = Math.max(2, Math.min(30, Number(s.duration) || 6));
    const narration = String(s.narration || '').trim().slice(0, 1200);
    if (!narration) throw new Error(tr(`shot ${idx + 1} narration is required`, `请提供第 ${idx + 1} 镜的旁白 narration`));
    return {
      id: String(s.id || `s${idx + 1}`).trim().slice(0, 40),
      ...(s.title ? { title: String(s.title).trim().slice(0, 120) } : {}),
      ...(s.kicker ? { kicker: String(s.kicker).trim().slice(0, 80) } : {}),
      ...(s.evidenceStatus ? { evidenceStatus: String(s.evidenceStatus).trim().slice(0, 60) } : {}),
      ...(s.footerNote ? { footerNote: String(s.footerNote).trim().slice(0, 120) } : {}),
      narration,
      ...(s.narrationZh ? { narrationZh: String(s.narrationZh).trim().slice(0, 1200) } : {}),
      ...(s.narrationEn ? { narrationEn: String(s.narrationEn).trim().slice(0, 1200) } : {}),
      visual: { type: vType, params },
      sourceRef: s.sourceRef ? String(s.sourceRef).trim().slice(0, 120) : '',
      duration
    };
  });
  const now = new Date().toISOString();
  const id = String(raw.id || `custom:${Date.now().toString(36)}-${randomUUID().slice(0, 4)}`).trim().slice(0, 80);
  const createdAt = raw.createdAt || now;
  const updatedAt = raw.updatedAt || createdAt;
  return {
    id,
    title,
    language: locale.normalizeLocale(raw.language) === 'en' ? 'en' : 'zh',
    shortLabel: String(raw.shortLabel || title.slice(0, 10)).trim().slice(0, 18),
    ...(raw.question ? { question: String(raw.question).trim().slice(0, 240) } : {}),
    ...(raw.evidenceStatus ? { evidenceStatus: String(raw.evidenceStatus).trim().slice(0, 60) } : {}),
    pinned: Boolean(raw.pinned),
    shots,
    createdAt,
    updatedAt
  };
}

function toSlug(value, fallback = 'film') {
  const cleaned = String(value || '')
    .toLowerCase()
    .replace(/^custom:/, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return cleaned || fallback;
}

export function safeFilmFilename(id) {
  const slug = toSlug(id, 'film');
  const hash = createHash('sha256').update(String(id || '')).digest('hex').slice(0, 8);
  return `${slug}-${hash}.json`;
}

export function exportFilmFilename(film) {
  const raw = film?.id || film?.shortLabel || film?.title || 'film';
  const slug = toSlug(raw, 'film');
  return `${slug}.film.json`;
}

function sortFilms(list) {
  return [...list].sort((a, b) => {
    const pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
    if (pinDiff !== 0) return pinDiff;
    const ta = Date.parse(a.updatedAt || a.createdAt || 0) || 0;
    const tb = Date.parse(b.updatedAt || b.createdAt || 0) || 0;
    return tb - ta;
  });
}

function buildIndexEntry(film, filename) {
  const totalDuration = (film.shots || []).reduce((acc, s) => acc + (Number(s.duration) || 0), 0);
  return {
    id: film.id,
    filename,
    title: film.title,
    shortLabel: film.shortLabel,
    ...(film.question ? { question: film.question } : {}),
    ...(film.evidenceStatus ? { evidenceStatus: film.evidenceStatus } : {}),
    pinned: Boolean(film.pinned),
    shotCount: film.shots.length,
    totalDuration: Number(totalDuration.toFixed(1)),
    createdAt: film.createdAt,
    updatedAt: film.updatedAt
  };
}

export function createUserFilmStore({ rootDir, dir, legacyFilmsPath, maxFilms = 40 } = {}) {
  const baseDir = dir
    ? resolve(dir)
    : (process.env.RIEMANN_USER_FILMS_DIR
      ? resolve(process.env.RIEMANN_USER_FILMS_DIR)
      : resolve(rootDir || process.cwd(), '.local/user-films'));
  const filmsDir = join(baseDir, 'films');
  const indexPath = join(baseDir, 'index.json');
  const resolvedLegacyPath = legacyFilmsPath !== undefined
    ? (legacyFilmsPath ? resolve(legacyFilmsPath) : null)
    : resolve(rootDir || process.cwd(), '.local/research-films.json');

  let loaded = false;
  let films = [];
  let fileMap = new Map();

  async function writeFilmFile(film) {
    await mkdir(filmsDir, { recursive: true });
    const filename = safeFilmFilename(film.id);
    fileMap.set(film.id, filename);
    await writeFile(join(filmsDir, filename), JSON.stringify(film, null, 2) + '\n', 'utf8');
    return filename;
  }

  async function deleteFilmFile(id) {
    const filename = fileMap.get(id) || safeFilmFilename(id);
    fileMap.delete(id);
    await rm(join(filmsDir, filename), { force: true }).catch(() => {});
  }

  async function persistIndex() {
    await mkdir(baseDir, { recursive: true });
    const sorted = sortFilms(films);
    films = sorted;
    const entries = sorted.map(f => buildIndexEntry(f, fileMap.get(f.id) || safeFilmFilename(f.id)));
    await writeFile(
      indexPath,
      JSON.stringify({ version: 2, updatedAt: new Date().toISOString(), films: entries }, null, 2) + '\n',
      'utf8'
    );
  }

  async function ensureLoaded() {
    if (loaded) return;
    loaded = true;
    try {
      const idxText = await readFile(indexPath, 'utf8');
      const parsed = JSON.parse(idxText);
      const entries = Array.isArray(parsed?.films) ? parsed.films : [];
      const loadedFilms = [];
      for (const entry of entries) {
        const fname = entry?.filename && /^[a-z0-9_-]+\.json$/i.test(entry.filename)
          ? entry.filename
          : safeFilmFilename(entry?.id || '');
        try {
          const rawFilm = JSON.parse(await readFile(join(filmsDir, fname), 'utf8'));
          const clean = sanitizeFilm({ ...rawFilm, pinned: entry.pinned ?? rawFilm.pinned });
          loadedFilms.push(clean);
          fileMap.set(clean.id, fname);
        } catch {
          // Skip missing or corrupted individual film files safely.
        }
      }
      films = sortFilms(loadedFilms);
      return;
    } catch {
      // No index.json yet; attempt one-time legacy migration below.
    }

    if (resolvedLegacyPath) {
      try {
        const legacyText = await readFile(resolvedLegacyPath, 'utf8');
        const parsed = JSON.parse(legacyText);
        const rawList = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.films) ? parsed.films : []);
        const migrated = [];
        const seen = new Set();
        for (const item of rawList) {
          try {
            const clean = sanitizeFilm(item);
            if (seen.has(clean.id)) continue;
            seen.add(clean.id);
            migrated.push(clean);
          } catch {}
        }
        films = sortFilms(migrated);
        await mkdir(filmsDir, { recursive: true });
        for (const f of films) {
          await writeFilmFile(f);
        }
        if (films.length > 0) await persistIndex();
      } catch {
        films = [];
      }
    }
  }

  function enforceMaxFilms(list) {
    if (list.length <= maxFilms) return { kept: list, evicted: [] };
    const sorted = sortFilms(list);
    const pinned = sorted.filter(f => f.pinned);
    const unpinned = sorted.filter(f => !f.pinned);
    const keepUnpinnedCount = Math.max(0, maxFilms - pinned.length);
    const keptUnpinned = unpinned.slice(0, keepUnpinnedCount);
    const evicted = unpinned.slice(keepUnpinnedCount);
    return { kept: sortFilms([...pinned, ...keptUnpinned]), evicted };
  }

  return {
    dir: baseDir,
    filmsDir,
    indexPath,
    defaultAudioDir: join(baseDir, 'audio'),
    async list() {
      await ensureLoaded();
      return films;
    },
    async get(id) {
      await ensureLoaded();
      const target = String(id || '').trim();
      return films.find(f => f.id === target) || null;
    },
    async publish(rawFilm, tr = locale.wording()) {
      await ensureLoaded();
      const prev = rawFilm?.id ? films.find(f => f.id === String(rawFilm.id).trim()) : null;
      const now = new Date().toISOString();
      const merged = {
        ...rawFilm,
        pinned: rawFilm?.pinned === undefined ? Boolean(prev?.pinned) : Boolean(rawFilm.pinned),
        createdAt: prev?.createdAt || rawFilm?.createdAt || now,
        updatedAt: now
      };
      const clean = sanitizeFilm(merged, tr);
      const nextList = [clean, ...films.filter(f => f.id !== clean.id)];
      const { kept, evicted } = enforceMaxFilms(nextList);
      films = kept;
      await writeFilmFile(clean);
      for (const old of evicted) await deleteFilmFile(old.id);
      await persistIndex();
      return { film: clean, films, evictedCount: evicted.length };
    },
    async setPinned(id, pinned = true, tr = locale.wording()) {
      await ensureLoaded();
      const target = String(id || '').trim();
      const existing = films.find(f => f.id === target);
      if (!existing) throw new Error(tr(`Film not found: ${target}`, `找不到短片：${target}`));
      const updated = { ...existing, pinned: Boolean(pinned), updatedAt: new Date().toISOString() };
      films = sortFilms([updated, ...films.filter(f => f.id !== target)]);
      await writeFilmFile(updated);
      await persistIndex();
      return { film: updated, films };
    },
    async rename(id, { shortLabel, title } = {}, tr = locale.wording()) {
      await ensureLoaded();
      const target = String(id || '').trim();
      const existing = films.find(f => f.id === target);
      if (!existing) throw new Error(tr(`Film not found: ${target}`, `找不到短片：${target}`));
      const nextShort = shortLabel !== undefined ? String(shortLabel).trim().slice(0, 18) : existing.shortLabel;
      const nextTitle = title !== undefined ? String(title).trim().slice(0, 120) : existing.title;
      if (!nextShort) throw new Error(tr('shortLabel cannot be empty', '短标签 shortLabel 不能为空'));
      if (!nextTitle) throw new Error(tr('title cannot be empty', '片名 title 不能为空'));
      const updated = { ...existing, shortLabel: nextShort, title: nextTitle, updatedAt: new Date().toISOString() };
      films = sortFilms([updated, ...films.filter(f => f.id !== target)]);
      await writeFilmFile(updated);
      await persistIndex();
      return { film: updated, films };
    },
    async remove(id) {
      await ensureLoaded();
      const target = String(id || '').trim();
      const before = films.length;
      const exists = films.some(f => f.id === target);
      if (exists) {
        films = films.filter(f => f.id !== target);
        await deleteFilmFile(target);
        await persistIndex();
      }
      return { removed: before - films.length, films };
    },
    async prune({ removeUnpinned = true } = {}) {
      await ensureLoaded();
      if (!removeUnpinned) return { removed: 0, films };
      const toRemove = films.filter(f => !f.pinned);
      if (!toRemove.length) return { removed: 0, films };
      films = films.filter(f => f.pinned);
      for (const item of toRemove) await deleteFilmFile(item.id);
      await persistIndex();
      return { removed: toRemove.length, films };
    },
    async clear() {
      await ensureLoaded();
      const toRemove = [...films];
      films = [];
      for (const item of toRemove) await deleteFilmFile(item.id);
      await persistIndex();
      return { removed: toRemove.length, films };
    },
    async exportFilm(id) {
      await ensureLoaded();
      const film = await this.get(id);
      if (!film) return null;
      return { filename: exportFilmFilename(film), film };
    },
    async getStats(audioStats = { files: 0, bytes: 0 }) {
      await ensureLoaded();
      return {
        dir: baseDir,
        filmCount: films.length,
        pinnedCount: films.filter(f => f.pinned).length,
        audioFiles: Number(audioStats?.files) || 0,
        audioBytes: Number(audioStats?.bytes) || 0
      };
    }
  };
}
