/* Cross-platform pluggable TTS service for the 3D classroom cinema.
 * Auto-detects:
 *   1. OpenAI-compatible TTS endpoint (RIEMANN_TTS_API_BASE, optional RIEMANN_TTS_API_KEY / MODEL / VOICE)
 *   2. edge-tts CLI (cross-platform free Microsoft Neural voices when installed)
 *   3. macOS built-in `say` + `ffmpeg` (mp3) or `afconvert` (m4a)
 *   4. None -> returns { available: false, backend: 'browser-speech' } so frontend uses Web Speech API. */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { constants as fsConstants } from 'node:fs';
import { access, mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import locale from '../presentation/i18n/locale.cjs';

const execFileAsync = promisify(execFile);
const MAX_TTS_CHARS = 1200;
const FILENAME_RE = /^[a-f0-9]{16,64}\.(mp3|m4a|wav)$/i;
const MIME_BY_EXT = {
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  wav: 'audio/wav'
};

async function isExecutable(binPath) {
  try {
    await access(binPath, fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

async function findInPath(cmd) {
  try {
    const checker = process.platform === 'win32' ? 'where' : 'which';
    const { stdout } = await execFileAsync(checker, [cmd], { timeout: 3000 });
    const first = stdout.trim().split(/\r?\n/)[0]?.trim();
    return first && (await isExecutable(first)) ? first : null;
  } catch {
    return null;
  }
}

async function findFfmpeg() {
  const inPath = await findInPath('ffmpeg');
  if (inPath) return inPath;
  for (const cand of ['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg', join(homedir(), 'homebrew/bin/ffmpeg')]) {
    if (await isExecutable(cand)) return cand;
  }
  return null;
}

export function createTtsService({ rootDir, cacheDir } = {}) {
  const resolvedCacheDir = cacheDir || resolve(rootDir || process.cwd(), '.local/cinema-audio');
  let detected = null;

  async function detectBackend() {
    if (detected) return detected;

    const apiBase = String(process.env.RIEMANN_TTS_API_BASE || '').trim().replace(/\/+$/, '');
    if (apiBase) {
      detected = {
        available: true,
        backend: 'openai-compat',
        apiBase,
        apiKey: String(process.env.RIEMANN_TTS_API_KEY || '').trim(),
        model: String(process.env.RIEMANN_TTS_MODEL || 'tts-1').trim(),
        voice: String(process.env.RIEMANN_TTS_VOICE || '').trim(),
        ext: 'mp3',
        mime: 'audio/mpeg'
      };
      return detected;
    }

    const edgeTts = await findInPath('edge-tts');
    if (edgeTts) {
      detected = {
        available: true,
        backend: 'edge-tts',
        bin: edgeTts,
        voice: String(process.env.RIEMANN_TTS_VOICE || '').trim(),
        ext: 'mp3',
        mime: 'audio/mpeg'
      };
      return detected;
    }

    if (process.platform === 'darwin' && (await isExecutable('/usr/bin/say'))) {
      const ffmpeg = await findFfmpeg();
      if (ffmpeg) {
        detected = {
          available: true,
          backend: 'macos-say',
          sayBin: '/usr/bin/say',
          encoder: 'ffmpeg',
          encoderBin: ffmpeg,
          voice: String(process.env.RIEMANN_TTS_VOICE || '').trim(),
          ext: 'mp3',
          mime: 'audio/mpeg'
        };
        return detected;
      }
      if (await isExecutable('/usr/bin/afconvert')) {
        detected = {
          available: true,
          backend: 'macos-say',
          sayBin: '/usr/bin/say',
          encoder: 'afconvert',
          encoderBin: '/usr/bin/afconvert',
          voice: String(process.env.RIEMANN_TTS_VOICE || '').trim(),
          ext: 'm4a',
          mime: 'audio/mp4'
        };
        return detected;
      }
    }

    detected = {
      available: false,
      backend: 'browser-speech',
      ext: null,
      mime: null
    };
    return detected;
  }

  function voiceForLang(info, lang) {
    const perLanguage = lang === 'en' ? process.env.RIEMANN_TTS_VOICE_EN : process.env.RIEMANN_TTS_VOICE_ZH;
    if (perLanguage?.trim()) return perLanguage.trim();
    if (info.voice) return info.voice;
    if (info.backend === 'openai-compat') return 'alloy';
    if (info.backend === 'edge-tts') return lang === 'en' ? 'en-US-AriaNeural' : 'zh-CN-XiaoxiaoNeural';
    if (info.backend === 'macos-say') return lang === 'en' ? 'Samantha' : 'Tingting';
    return '';
  }

  async function getStatus() {
    const info = await detectBackend();
    return {
      available: Boolean(info.available),
      backend: info.backend,
      mime: info.mime || null
    };
  }

  // Playback and cache pruning must identify a track using the same voice and language.
  function trackInfo(info, text, lang) {
    const code = locale.requireLocale(lang) === 'en' ? 'en' : 'zh';
    const voice = voiceForLang(info, code);
    const rate = info.backend === 'macos-say' ? locale.macSpeechRate(code) : null;
    const backend = rate ? `${info.backend}@${rate}` : info.backend;
    const hash = createHash('sha256')
      .update(`${backend}|${code}|${voice}|44100|${text}`)
      .digest('hex')
      .slice(0, 32);
    return { voice, rate, filename: `${hash}.${info.ext}` };
  }

  async function synthesize({ text, lang = locale.DEFAULT_LOCALE } = {}) {
    const cleanText = String(text || '').trim().slice(0, MAX_TTS_CHARS);
    if (!cleanText) throw new Error(locale.wording(lang)('text is required', '请提供需要朗读的文字'));
    const info = await detectBackend();
    if (!info.available) {
      return { ok: false, available: false, backend: 'browser-speech' };
    }

    const { voice, rate, filename } = trackInfo(info, cleanText, lang);
    const outPath = join(resolvedCacheDir, filename);

    await mkdir(resolvedCacheDir, { recursive: true });
    try {
      const existing = await stat(outPath);
      if (existing.isFile() && existing.size > 128) {
        return {
          ok: true,
          available: true,
          backend: info.backend,
          filename,
          mime: info.mime,
          bytes: existing.size,
          cached: true
        };
      }
    } catch {}

    const tmpDir = await mkdtemp(join(tmpdir(), 'rh-tts-'));
    try {
      if (info.backend === 'openai-compat') {
        const headers = { 'Content-Type': 'application/json' };
        if (info.apiKey) headers.Authorization = `Bearer ${info.apiKey}`;
        const resp = await fetch(`${info.apiBase}/v1/audio/speech`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: info.model,
            voice,
            input: cleanText,
            response_format: 'mp3'
          }),
          signal: AbortSignal.timeout(25000)
        });
        if (!resp.ok) throw new Error(`TTS HTTP ${resp.status}`);
        const buf = Buffer.from(await resp.arrayBuffer());
        await writeFile(outPath, buf);
      } else if (info.backend === 'edge-tts') {
        const tmpMp3 = join(tmpDir, 'out.mp3');
        await execFileAsync(info.bin, ['--voice', voice, '--text', cleanText, '--write-media', tmpMp3], {
          timeout: 25000
        });
        const buf = await readFile(tmpMp3);
        await writeFile(outPath, buf);
      } else if (info.backend === 'macos-say') {
        const tmpAiff = join(tmpDir, 'speech.aiff');
        const tmpOut = join(tmpDir, `speech.${info.ext}`);
        await execFileAsync(info.sayBin, ['-v', voice, '-r', rate, '-o', tmpAiff, cleanText], {
          timeout: 20000
        });
        if (info.encoder === 'ffmpeg') {
          await execFileAsync(info.encoderBin, [
            '-y', '-i', tmpAiff,
            '-ac', '1', '-ar', '44100',
            '-b:a', '96k',
            tmpOut
          ], { timeout: 20000 });
        } else {
          await execFileAsync(info.encoderBin, ['-f', 'm4af', '-d', 'aac', tmpAiff, tmpOut], { timeout: 20000 });
        }
        const buf = await readFile(tmpOut);
        await writeFile(outPath, buf);
      }

      const finalStat = await stat(outPath);
      return {
        ok: true,
        available: true,
        backend: info.backend,
        filename,
        mime: info.mime,
        bytes: finalStat.size,
        cached: false
      };
    } finally {
      await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
    }
  }

  async function readCachedFile(filename) {
    const clean = String(filename || '').trim();
    if (!FILENAME_RE.test(clean)) return null;
    const ext = clean.split('.').pop().toLowerCase();
    const target = join(resolvedCacheDir, clean);
    try {
      const bytes = await readFile(target);
      return { bytes, mime: MIME_BY_EXT[ext] || 'application/octet-stream' };
    } catch {
      return null;
    }
  }

  async function getCacheFilename({ text, lang = locale.DEFAULT_LOCALE } = {}) {
    const cleanText = String(text || '').trim().slice(0, MAX_TTS_CHARS);
    if (!cleanText) return { available: false, filename: null };
    const info = await detectBackend();
    if (!info.available || !info.ext) return { available: false, filename: null };
    return { available: true, filename: trackInfo(info, cleanText, lang).filename };
  }

  async function getCacheStats() {
    try {
      const entries = await readdir(resolvedCacheDir);
      let files = 0;
      let bytes = 0;
      for (const name of entries) {
        if (!FILENAME_RE.test(name)) continue;
        try {
          const st = await stat(join(resolvedCacheDir, name));
          if (st.isFile()) { files += 1; bytes += st.size; }
        } catch {}
      }
      return { files, bytes, dir: resolvedCacheDir };
    } catch {
      return { files: 0, bytes: 0, dir: resolvedCacheDir };
    }
  }

  async function pruneCache(keepFilenames = new Set()) {
    const keep = keepFilenames instanceof Set ? keepFilenames : new Set(keepFilenames || []);
    let removedFiles = 0;
    let freedBytes = 0;
    let keptFiles = 0;
    let totalBytes = 0;
    try {
      const entries = await readdir(resolvedCacheDir);
      for (const name of entries) {
        if (!FILENAME_RE.test(name)) continue;
        const full = join(resolvedCacheDir, name);
        let size = 0;
        try {
          const st = await stat(full);
          if (!st.isFile()) continue;
          size = st.size;
        } catch { continue; }
        if (keep.has(name)) {
          keptFiles += 1;
          totalBytes += size;
        } else {
          try {
            await rm(full, { force: true });
            removedFiles += 1;
            freedBytes += size;
          } catch {}
        }
      }
    } catch {}
    return { removedFiles, freedBytes, keptFiles, totalBytes };
  }

  return { getStatus, synthesize, readCachedFile, getCacheFilename, getCacheStats, pruneCache, cacheDir: resolvedCacheDir };
}
