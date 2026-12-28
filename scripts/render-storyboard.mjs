#!/usr/bin/env node
/* 本地 MP4 渲染器：把研究档案的分镜渲染成带旁白与字幕的 MP4（横屏 / 竖屏）。
 * 依赖：Node、ffmpeg/ffprobe、Google Chrome（无头截图）、macOS say（旁白；没有时退化为静音+字幕）。
 * 不依赖 .local/experiment-venv；不联网；不伪造进度。
 * 用法：
 *   node scripts/render-storyboard.mjs --archive archive:oai-family-384 --out .local/video/family-384.mp4 --orientation landscape
 *   node scripts/render-storyboard.mjs --storyboard storyboard.json --out out.mp4 --orientation portrait
 */
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import locale from '../presentation/i18n/locale.cjs';
import classroomContent from '../presentation/i18n/content.mjs';
import { languageOption, loadMessages } from '../presentation/adapters/localization.mjs';

const execFileP = promisify(execFile);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME_DEFAULT = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const FFPROBE = process.env.FFPROBE || 'ffprobe';
const SAY = process.env.SAY || 'say';

function parseArgs(input) {
  const { args: argv, language } = languageOption(input, ['--lang', '--language']);
  const zh = language === 'zh-CN';
  const opts = { storyboard: null, archive: 'archive:oai-family-384', out: null, orientation: 'landscape', voice: null, language, noVoice: false, fps: 30, chrome: CHROME_DEFAULT, keepTemp: false, maxShots: 0 };
  for (let i = 0; i < argv.length; i++) {
    const f = argv[i];
    if (f === '--help' || f === '-h') {
      console.log(zh ? '导出带字幕的本地 MP4。默认英文，--language 与 --lang 等效。' :
        'Export a local MP4 with captions. English by default. --language is an alias for --lang.');
      console.log('node scripts/render-storyboard.mjs --out FILE [--storyboard FILE | --archive ID] [--orientation landscape|portrait] [--lang zh-CN|en] [--voice NAME] [--no-voice] [--fps 30] [--chrome PATH] [--max-shots N] [--keep-temp]');
      process.exit(0);
    }
    if (f === '--no-voice') { opts.noVoice = true; continue; }
    if (f === '--keep-temp') { opts.keepTemp = true; continue; }
    assert(argv[i + 1] && !argv[i + 1].startsWith('--'), (zh ? '缺少选项值：' : 'Missing value: ') + f);
    const v = argv[++i];
    if (f === '--storyboard') opts.storyboard = resolve(v);
    else if (f === '--archive') opts.archive = v;
    else if (f === '--out') opts.out = resolve(v);
    else if (f === '--orientation') opts.orientation = v;
    else if (f === '--voice') opts.voice = v;
    else if (f === '--fps') opts.fps = Math.max(10, Math.min(60, Number(v) || 30));
    else if (f === '--chrome') opts.chrome = v;
    else if (f === '--max-shots') opts.maxShots = Math.max(0, Number(v) || 0);
    else throw new Error((zh ? '未知选项：' : 'Unknown option: ') + f);
  }
  assert(opts.out, zh ? '请用 --out 指定 MP4 路径' : '--out FILE is required');
  assert(['landscape', 'portrait'].includes(opts.orientation), zh ? '--orientation 只能是 landscape 或 portrait' : '--orientation must be landscape or portrait');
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

// Use the reader's content and per-shot fallback rules, without changing imported films.
export async function storyboardForRender(opts = {}) {
  const language = locale.requireLocale(opts.language ?? opts.lang ?? locale.DEFAULT_LOCALE);
  const zh = language === 'zh-CN';
  let storyboard, archiveId = null;
  if (opts.storyboard) {
    storyboard = JSON.parse(await readFile(opts.storyboard, 'utf8'));
  } else {
    const research = JSON.parse(await readFile(resolve(root, 'presentation/research/archives.json'), 'utf8'));
    locale.bindContent({ research }, classroomContent, () => language);
    const id = opts.archive || 'archive:oai-family-384';
    const a = research.archives.find(x => x.id === id);
    assert(a, (zh ? '未知档案：' : 'Unknown archive: ') + id);
    assert(a.storyboardId, (zh ? '该档案没有短片分镜：' : 'Archive has no storyboard: ') + a.id);
    storyboard = research.storyboards.find(s => s.id === a.storyboardId);
    assert(storyboard, (zh ? '找不到分镜：' : 'Storyboard missing: ') + a.storyboardId);
    archiveId = a.id;
  }
  assert(Array.isArray(storyboard.shots) && storyboard.shots.length, zh ? '分镜没有镜头' : 'Storyboard has no shots');
  const shots = storyboard.shots.slice(0, opts.maxShots || undefined).map(shot => {
    const track = locale.narrationFor(shot, language, storyboard.language);
    return { ...shot, narration: track.text, narrationLanguage: track.lang };
  });
  return { storyboard, archiveId, language, shots };
}

const inline = data => JSON.stringify(data).replaceAll('<', '\\u003c').replaceAll('\u2028', '\\u2028').replaceAll('\u2029', '\\u2029');

export async function renderStoryboard(opts) {
  const parent = resolve(root, '.local/tmp');
  await mkdir(parent, { recursive: true });
  const workDir = await mkdtemp(join(parent, 'render-storyboard-'));
  try {
    const result = await renderInDirectory({ fps: 30, orientation: 'landscape', chrome: CHROME_DEFAULT, ...opts }, workDir);
    if (opts.keepTemp) result.workDir = workDir;
    return result;
  } finally {
    if (!opts.keepTemp) await rm(workDir, { recursive: true, force: true });
  }
}

async function renderInDirectory(opts, workDir) {
  const started = Date.now();
  const { storyboard, archiveId, language, shots } = await storyboardForRender(opts);
  const [messages, localeSource] = await Promise.all([
    loadMessages(root), readFile(resolve(root, 'presentation/i18n/locale.cjs'), 'utf8')
  ]);
  const edition = inline({ messages: { [language]: messages[language] }, initial: language });
  const zh = language === 'zh-CN';
  const W = opts.orientation === 'portrait' ? 720 : 1280;
  const H = opts.orientation === 'portrait' ? 1280 : 720;
  // The classroom visual is 16:9. Reserve its own area so captions cannot cover it.
  const canvasW = opts.orientation === 'portrait' ? W : 1024;
  const canvasH = canvasW * 9 / 16;
  await mkdir(dirname(opts.out), { recursive: true });

  const mediaSource = await readFile(resolve(root, 'presentation/unified/research-media.js'), 'utf8');
  const toolsSource = await readFile(resolve(root, 'presentation/unified/research-tools.js'), 'utf8');
  const zerosCsv = await readFile(resolve(root, 'presentation/assets/zeros-100.csv'), 'utf8');
  const zeros100 = zerosCsv.trim().split(/\r?\n/).slice(1).map(line => { const p = line.split(','); return { index: Number(p[0]), gamma: Number(p[1]) }; });
  assert(!/<\/script/i.test(mediaSource) && !/<\/script/i.test(toolsSource), 'inline modules must stay inline-safe');

  const defaultVoice = code => code === 'en' ? 'Samantha' : 'Tingting';
  const haveSay = existsSync(SAY) || process.env.PATH?.split(':').some(p => existsSync(join(p, SAY)));
  const useVoice = !opts.noVoice && Boolean(haveSay);
  const timeline = [];
  let cursor = 0;

  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    const { narration, narrationLanguage } = shot;
    const voice = (locale.normalizeLocale(narrationLanguage) === language && opts.voice) || defaultVoice(narrationLanguage);
    let audioDur = 0;
    let audioFile = null;
    if (useVoice) {
      try {
        const aiff = join(workDir, `shot-${i}.aiff`);
        await execFileP(SAY, ['-v', voice, '-r', locale.macSpeechRate(narrationLanguage), '-o', aiff, '--', narration]);
        audioDur = await probeDuration(aiff);
        if (audioDur > 0) audioFile = aiff;
      } catch (e) { audioDur = 0; audioFile = null; }
    }
    const duration = Math.max(2, Number(shot.duration) || 5, audioDur > 0 ? audioDur + 0.35 : 0);
    timeline.push({ index: i, shot, narration, voice: audioFile ? voice : null, start: cursor, duration, audioDur, audioFile });
    cursor += duration;
  }

  // Render one frame per shot with headless Chrome (canvas visual + burned caption).
  const frameFiles = [];
  for (const item of timeline) {
    const htmlPath = join(workDir, `shot-${item.index}.html`);
    const pngPath = join(workDir, `shot-${item.index}.png`);
    const portrait = opts.orientation === 'portrait';
    const credit = [!portrait && storyboard.title, item.shot.sourceRef].filter(Boolean).join(' · ');
    const context = { zeros100, filmTitle: storyboard.title, evidenceStatus: storyboard.evidenceStatus, shotIndex: item.index, totalShots: shots.length };
    const html = `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><style>
*{box-sizing:border-box}
html,body{margin:0;background:#0f1a15;color:#f3efe2;width:${W}px;height:${H}px;overflow:hidden}
body{display:flex;flex-direction:column;align-items:center;background:radial-gradient(ellipse at 50% 30%,#193735,#081615)}
header{flex:none;display:${portrait ? 'grid' : 'none'};align-content:center;gap:18px;height:218px;padding:28px 36px;width:100%}
header span{color:#edc181;font:500 21px system-ui;letter-spacing:.04em}
header b{font:600 33px/1.27 system-ui;text-wrap:balance;overflow-wrap:anywhere;min-width:0}
canvas{flex:none;width:${canvasW}px;height:${canvasH}px}
#cap{flex:1;min-height:0;width:100%;padding:${portrait ? '30px 40px' : '10px 32px'};display:flex;flex-direction:column;justify-content:center;gap:${portrait ? 28 : 10}px}
p{margin:0;overflow-wrap:anywhere}
#text{font:500 ${portrait ? 37 : 26}px/1.34 system-ui,"PingFang SC",sans-serif;text-align:${portrait ? 'left' : 'center'};text-wrap:balance;color:#fbf4e4}
#text:lang(zh){word-break:keep-all;line-break:strict}
#src{font:500 ${portrait ? 17 : 14}px/1.3 ui-monospace,Menlo,monospace;text-align:${portrait ? 'left' : 'center'};color:#a6bcb2}
</style></head><body>
<header><span>${escapeHtml(messages[language]['common.title'])} · ${item.index + 1} / ${shots.length}</span><b>${escapeHtml(storyboard.title)}</b></header>
<canvas id="cv" width="${canvasW}" height="${canvasH}"></canvas>
<div id="cap"><p id="text" lang="${item.shot.narrationLanguage}">${escapeHtml(item.narration)}</p>
<p id="src"${credit ? '' : ' hidden'}>${escapeHtml(credit)}</p></div>
<script>${localeSource}</script>
<script>window.ClassroomI18n = window.ClassroomLocale.createLocale(${edition});</script>
<script>${toolsSource}</script><script>${mediaSource}</script>
<script>
  const cv = document.getElementById('cv'), g = cv.getContext('2d');
  const caption = document.getElementById('cap'), text = document.getElementById('text');
  // A still frame must show the complete chart, including the last zero.
  window.ResearchMedia.drawVisual(g, cv.width, cv.height, ${inline(item.shot)}, 1, { ...${inline(context)}, math: window.ResearchTools.math });
  const heading = document.querySelector('header b'), label = document.querySelector('header span');
  const fitsHeader = () => !heading.offsetWidth || (label.getBoundingClientRect().top >= 12 &&
    heading.getBoundingClientRect().bottom <= cv.getBoundingClientRect().top - 12 && heading.scrollWidth <= heading.clientWidth);
  const fitsCaption = () => caption.scrollHeight <= caption.clientHeight && text.scrollWidth <= text.clientWidth &&
    text.getBoundingClientRect().top >= cv.getBoundingClientRect().bottom;
  function fit(el, min, fits) {
    for (let size = parseInt(getComputedStyle(el).fontSize); !fits() && size > min; ) el.style.fontSize = --size + 'px';
    return fits();
  }
  if (fit(heading, 18, fitsHeader) && fit(text, 16, fitsCaption)) document.documentElement.dataset.rendered = 'true';
</script></body></html>`;
    await writeFile(htmlPath, html);
    const profile = await mkdtemp(join(tmpdir(), 'rs-chrome-'));
    try {
      const { stdout } = await execFileP(opts.chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
        `--user-data-dir=${profile}`, `--window-size=${W},${H}`, '--virtual-time-budget=1500',
        '--dump-dom', `--screenshot=${pngPath}`, pathToFileURL(htmlPath).href], { timeout: 60000, maxBuffer: 4 * 1024 * 1024 });
      assert(/<html [^>]*data-rendered="true"/.test(stdout) && existsSync(pngPath),
        (zh ? '画面绘制失败或标题、字幕溢出，镜头 ' : 'Rendering failed or text overflowed at shot ') + (item.index + 1));
    } finally {
      await rm(profile, { recursive: true, force: true });
    }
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
  assert(existsSync(opts.out), (zh ? 'FFmpeg 未生成文件 ' : 'FFmpeg did not produce ') + opts.out);

  // Sidecar SRT with the same timings.
  const srtPath = opts.out.replace(/\.mp4$/i, '') + '.srt';
  const srt = timeline.map((it, i) => `${i + 1}\n${srtTime(it.start)} --> ${srtTime(it.start + it.duration)}\n${it.narration}\n`).join('\n');
  await writeFile(srtPath, srt);
  const probe = await probeSummary(opts.out);
  const voices = [...new Set(timeline.map(item => item.voice).filter(Boolean))];
  const result = {
    out: opts.out, srt: srtPath, orientation: opts.orientation, width: W, height: H, fps: opts.fps,
    storyboard: storyboard.title, archiveId, language, voice: voices.length === 1 ? voices[0] : null, voiceUsed: voices.length > 0,
    silentShots: timeline.filter(x => !x.audioFile).map(x => x.index + 1),
    shots: timeline.map(x => ({ id: x.shot.id, start: +x.start.toFixed(2), duration: +x.duration.toFixed(2), narrationLanguage: x.shot.narrationLanguage, voice: x.voice, narrationChars: x.narration.length, audioDuration: +x.audioDur.toFixed(2), sourceRef: x.shot.sourceRef })),
    totalDuration: +total.toFixed(2), bytes: (await readFile(opts.out)).length, probe, elapsedMs: Date.now() - started,
    dependencies: { node: process.version, ffmpeg: (await execFileP(FFMPEG, ['-version'])).stdout.split('\n')[0], chrome: opts.chrome, say: voices.length ? SAY : null },
    command: `node scripts/render-storyboard.mjs ${opts.storyboard ? '--storyboard ' + opts.storyboard : '--archive ' + archiveId} --out ${opts.out} --orientation ${opts.orientation} --lang ${language} --fps ${opts.fps}${opts.maxShots ? ' --max-shots ' + opts.maxShots : ''}${opts.voice ? ' --voice ' + opts.voice : ''}${opts.noVoice ? ' --no-voice' : ''}`
  };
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
