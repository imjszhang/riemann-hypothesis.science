#!/usr/bin/env node
/* 本地 MP4 渲染器：把研究档案的分镜渲染成带旁白与字幕的 MP4（横屏 / 竖屏）。
 * 依赖：Node、ffmpeg/ffprobe、Google Chrome（无头截图）、macOS say（旁白；没有时退化为静音+字幕）。
 * 不依赖 .local/experiment-venv；不联网；不伪造进度。
 * 用法：
 *   node scripts/render-storyboard.mjs --archive archive:oai-family-384 --out .local/video/family-384.mp4 --orientation landscape
 *   node scripts/render-storyboard.mjs --storyboard storyboard.json --out out.mp4 --orientation portrait
 */
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, rm, copyFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';

const execFileP = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME_DEFAULT = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const FFPROBE = process.env.FFPROBE || 'ffprobe';
const SAY = process.env.SAY || 'say';

function parseArgs(argv) {
  const opts = { storyboard: null, archive: 'archive:oai-family-384', out: null, orientation: 'landscape', voice: null, language: null, noVoice: false, fps: 30, chrome: CHROME_DEFAULT, keepTemp: false, maxShots: 0 };
  for (let i = 0; i < argv.length; i++) {
    const f = argv[i];
    if (f === '--help' || f === '-h') { console.log('Usage: node scripts/render-storyboard.mjs --out FILE [--storyboard FILE | --archive ID] [--orientation landscape|portrait] [--language zh|en] [--voice NAME] [--no-voice] [--fps 30] [--chrome PATH] [--max-shots N] [--keep-temp]'); process.exit(0); }
    if (f === '--no-voice') { opts.noVoice = true; continue; }
    if (f === '--keep-temp') { opts.keepTemp = true; continue; }
    assert(argv[i + 1] && !argv[i + 1].startsWith('--'), 'Missing value: ' + f);
    const v = argv[++i];
    if (f === '--storyboard') opts.storyboard = resolve(v);
    else if (f === '--archive') opts.archive = v;
    else if (f === '--out') opts.out = resolve(v);
    else if (f === '--orientation') opts.orientation = v;
    else if (f === '--voice') opts.voice = v;
    else if (f === '--language') opts.language = v;
    else if (f === '--fps') opts.fps = Math.max(10, Math.min(60, Number(v) || 30));
    else if (f === '--chrome') opts.chrome = v;
    else if (f === '--max-shots') opts.maxShots = Math.max(0, Number(v) || 0);
    else throw new Error('Unknown option: ' + f);
  }
  assert(opts.out, '--out FILE is required');
  assert(['landscape', 'portrait'].includes(opts.orientation), '--orientation must be landscape or portrait');
  return opts;
}

function escapeHtml(s) { return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

async function probeDuration(file) {
  const { stdout } = await execFileP(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', file]);
  const n = Number(String(stdout).trim());
  return Number.isFinite(n) ? n : 0;
}

async function probeSummary(file) {
  const { stdout } = await execFileP(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height', '-of', 'json', file]);
  return JSON.parse(stdout);
}

function srtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000), r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
}

export async function renderStoryboard(opts) {
  const started = Date.now();
  const archivesPath = resolve(root, 'presentation/research/archives.json');
  const archives = JSON.parse(await readFile(archivesPath, 'utf8'));
  let storyboard, archiveId = null;
  if (opts.storyboard) {
    storyboard = JSON.parse(await readFile(opts.storyboard, 'utf8'));
  } else {
    const a = archives.archives.find(x => x.id === opts.archive);
    assert(a, 'Unknown archive: ' + opts.archive);
    assert(a.storyboardId, 'Archive has no storyboard: ' + a.id);
    storyboard = archives.storyboards.find(s => s.id === a.storyboardId);
    assert(storyboard, 'Storyboard missing: ' + a.storyboardId);
    archiveId = a.id;
  }
  assert(Array.isArray(storyboard.shots) && storyboard.shots.length, 'Storyboard has no shots');
  let shots = storyboard.shots.map(s => ({ ...s }));
  if (opts.maxShots) shots = shots.slice(0, opts.maxShots);
  const language = opts.language || storyboard.language || 'zh';
  const W = opts.orientation === 'portrait' ? 720 : 1280;
  const H = opts.orientation === 'portrait' ? 1280 : 720;
  const canvasW = W;
  const canvasH = opts.orientation === 'portrait' ? 760 : 600;
  const captionH = H - canvasH;
  const workDir = resolve(root, '.local/tmp', `render-storyboard-${process.pid}-${Date.now()}`);
  await mkdir(workDir, { recursive: true });
  await mkdir(dirname(opts.out), { recursive: true });

  const mediaSource = await readFile(resolve(root, 'presentation/unified/research-media.js'), 'utf8');
  const toolsSource = await readFile(resolve(root, 'presentation/unified/research-tools.js'), 'utf8');
  const zerosCsv = await readFile(resolve(root, 'presentation/assets/zeros-100.csv'), 'utf8');
  const zeros100 = zerosCsv.trim().split(/\r?\n/).slice(1).map(line => { const p = line.split(','); return { index: Number(p[0]), gamma: Number(p[1]) }; });
  assert(!/<\/script/i.test(mediaSource) && !/<\/script/i.test(toolsSource), 'inline modules must stay inline-safe');

  const voice = opts.voice || (language === 'en' ? 'Samantha' : 'Tingting');
  const haveSay = existsSync(SAY) || process.env.PATH?.split(':').some(p => existsSync(join(p, 'say')));
  const useVoice = !opts.noVoice && Boolean(haveSay);
  const timeline = [];
  let cursor = 0;

  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const narration = language === 'en' && shot.narrationEn ? shot.narrationEn : shot.narration;
    let audioDur = 0;
    let audioFile = null;
    if (useVoice) {
      try {
        const aiff = join(workDir, `shot-${i}.aiff`);
        await execFileP(SAY, ['-v', voice, '-r', language === 'en' ? '175' : '165', '-o', aiff, narration]);
        audioDur = await probeDuration(aiff);
        audioFile = aiff;
      } catch (e) { audioDur = 0; audioFile = null; }
    }
    const duration = Math.max(2, Number(shot.duration) || 5, audioDur > 0 ? audioDur + 0.35 : 0);
    timeline.push({ index: i, shot, narration, start: cursor, duration, audioDur, audioFile });
    cursor += duration;
  }

  // Render one frame per shot with headless Chrome (canvas visual + burned caption).
  const frameFiles = [];
  for (const item of timeline) {
    const htmlPath = join(workDir, `shot-${item.index}.html`);
    const pngPath = join(workDir, `shot-${item.index}.png`);
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;background:#0f1a15;color:#f3efe2;width:${W}px;height:${H}px;overflow:hidden}
#stage{display:flex;flex-direction:column;width:${W}px;height:${H}px}
#cv{display:block;width:${canvasW}px;height:${canvasH}px;background:#f7f3e8}
#cap{flex:1;box-sizing:border-box;padding:${opts.orientation === 'portrait' ? '26px 34px' : '14px 28px'};display:flex;flex-direction:column;justify-content:center;gap:8px;background:#0f1a15}
#text{margin:0;font-family:"PingFang SC","Songti SC",Georgia,serif;font-size:${opts.orientation === 'portrait' ? 34 : 26}px;line-height:1.55;text-align:center;color:#fbf4e4}
#src{margin:0;font-family:ui-monospace,Menlo,monospace;font-size:${opts.orientation === 'portrait' ? 15 : 12}px;text-align:center;color:#9fb0a6}
</style></head><body><div id="stage"><canvas id="cv" width="${canvasW}" height="${canvasH}"></canvas><div id="cap"><p id="text">${escapeHtml(item.narration)}</p><p id="src">${escapeHtml(storyboard.title || '')} · ${escapeHtml(item.shot.sourceRef || '')}</p></div></div>
<script>${mediaSource}</script><script>${toolsSource}</script>
<script>
try {
  const cv = document.getElementById('cv'), g = cv.getContext('2d');
  window.ResearchMedia.drawVisual(g, cv.width, cv.height, ${JSON.stringify(item.shot)}, 0.55, { zeros100: ${JSON.stringify(zeros100)}, math: window.ResearchTools.math });
} catch (e) { document.getElementById('text').textContent += ' [draw error: ' + e.message + ']'; }
</script></body></html>`;
    await writeFile(htmlPath, html);
    const profile = join(tmpdir(), `rs-chrome-${process.pid}-${item.index}`);
    await execFileP(opts.chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--user-data-dir=${profile}`, `--window-size=${W},${H}`, '--virtual-time-budget=1500', `--screenshot=${pngPath}`, 'file://' + htmlPath], { timeout: 60000 });
    await rm(profile, { recursive: true, force: true });
    assert(existsSync(pngPath), 'Chrome did not produce frame ' + item.index);
    frameFiles.push(pngPath);
  }

  // Audio per shot (padded/trimmed to shot duration) then concatenated.
  const wavFiles = [];
  for (const item of timeline) {
    const wav = join(workDir, `shot-${item.index}.wav`);
    if (item.audioFile) {
      await execFileP(FFMPEG, ['-y', '-loglevel', 'error', '-i', item.audioFile, '-af', 'apad', '-t', item.duration.toFixed(3), '-ar', '44100', '-ac', '2', wav]);
    } else {
      await execFileP(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo', '-t', item.duration.toFixed(3), wav]);
    }
    wavFiles.push(wav);
  }
  const audioList = join(workDir, 'audio.txt');
  await writeFile(audioList, wavFiles.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n') + '\n');
  const narrationWav = join(workDir, 'narration.wav');
  await execFileP(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', audioList, '-c', 'copy', narrationWav]);

  // Video concat from frames with durations.
  const imgList = join(workDir, 'images.txt');
  const imgLines = [];
  timeline.forEach((item, i) => { imgLines.push(`file '${frameFiles[i].replace(/'/g, "'\\''")}'`); imgLines.push(`duration ${item.duration.toFixed(3)}`); });
  imgLines.push(`file '${frameFiles[frameFiles.length - 1].replace(/'/g, "'\\''")}'`);
  await writeFile(imgList, imgLines.join('\n') + '\n');
  const total = timeline.reduce((a, x) => a + x.duration, 0);
  await execFileP(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', imgList, '-i', narrationWav, '-vf', `fps=${opts.fps},scale=${W}:${H}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-c:a', 'aac', '-b:a', '128k', '-t', total.toFixed(3), '-movflags', '+faststart', opts.out], { timeout: 300000 });
  assert(existsSync(opts.out), 'ffmpeg did not produce ' + opts.out);

  // Sidecar SRT with the same timings.
  const srtPath = opts.out.replace(/\.mp4$/i, '') + '.srt';
  const srt = timeline.map((it, i) => `${i + 1}\n${srtTime(it.start)} --> ${srtTime(it.start + it.duration)}\n${it.narration}\n`).join('\n');
  await writeFile(srtPath, srt);
  const probe = await probeSummary(opts.out);
  const result = {
    out: opts.out, srt: srtPath, orientation: opts.orientation, width: W, height: H, fps: opts.fps,
    storyboard: storyboard.title, archiveId, language, voice: useVoice ? voice : null, voiceUsed: useVoice,
    shots: timeline.map(x => ({ id: x.shot.id, start: +x.start.toFixed(2), duration: +x.duration.toFixed(2), narrationChars: x.narration.length, audioDuration: +x.audioDur.toFixed(2), sourceRef: x.shot.sourceRef })),
    totalDuration: +total.toFixed(2), bytes: (await readFile(opts.out)).length, probe, elapsedMs: Date.now() - started,
    dependencies: { node: process.version, ffmpeg: (await execFileP(FFMPEG, ['-version'])).stdout.split('\n')[0], chrome: opts.chrome, say: useVoice ? SAY : null },
    command: `node scripts/render-storyboard.mjs ${opts.storyboard ? '--storyboard ' + opts.storyboard : '--archive ' + opts.archive} --out ${opts.out} --orientation ${opts.orientation}${opts.noVoice ? ' --no-voice' : ''}`
  };
  if (!opts.keepTemp) await rm(workDir, { recursive: true, force: true });
  else result.workDir = workDir;
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const opts = parseArgs(process.argv.slice(2));
    const result = await renderStoryboard(opts);
    console.log(JSON.stringify(result, null, 2));
  } catch (e) {
    console.error(e?.stack ?? e?.message ?? e);
    process.exitCode = 1;
  }
}
