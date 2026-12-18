#!/usr/bin/env node
/**
 * Deterministic 4K (3840x2160, 24 fps, 69.500s) MP4 Exporter for the
 * Riemann Hypothesis Code-Video Stage (`riemann-classroom-codevideo.html`).
 *
 * Pipeline (zero external npm dependencies; uses Node 24 built-in WebSocket/fetch):
 *   1. Audio Master (`48 kHz`, 24-bit stereo PCM WAV, exact `69.500s` = `3,336,000` samples):
 *      Synthesizes the v2 chamber-neoclassical score via `codevideo_score.js` and mixes it
 *      sample-accurately with uncompressed `js_vo_dry_69p5s.wav` using the exact gain (`1.05`)
 *      and `+/-0.96` soft true-peak ceiling defined in `codevideo_stage.js`.
 *   2. Parallel 4K RGBA Overlay Capture (`1,668` frames across headless Chrome CDP workers):
 *      Renders `?render=1&overlay=1` at `1920x1080 @ 2x` (`3840x2160`, sRGB) with transparent
 *      default background, capturing every intro frame, curtain wipe, mobile-first HUD,
 *      word-highlighted bilingual subtitle, and official `#F7F7F5` Open-Science end-card.
 *   3. Exact Outro Background Plates:
 *      Generates zoomed + Gaussian-blurred `frame_1440.jpg` plates matching `renderBrandEndCardAt`
 *      for the `0.84s` veil transition into the `#F7F7F5` brand end-card.
 *   4. Lossless RGB Alpha Composite & Cinema H.264/AAC Mux + Embedded Cover Art:
 *      Composites the 4K RGBA overlay stream over the original 4K Blender Cycles plates
 *      (`frame_0001.jpg .. frame_1440.jpg`) in full 4:4:4 RGB (`overlay=format=rgb`),
 *      converts cleanly to BT.709 `yuv420p`, encodes H.264 High@L5.1 + 320 kbps AAC,
 *      and embeds the `t = 2.80s` cover (`riemann-classroom-cover-4k.png`) as MP4 `attached_pic`.
 */

import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { spawn, spawnSync } from "node:child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..", "..");

const DEFAULT_HTML = path.join(REPO_ROOT, ".local", "deliverables", "riemann-classroom-codevideo.html");
const DEFAULT_FRAMES_DIR = path.join(REPO_ROOT, ".local", "cinematic-film", "frames");
const DEFAULT_DRY_VO_WAV = path.join(REPO_ROOT, ".local", "deliverables", "codevideo-assets", "js_vo_dry_69p5s.wav");
const DEFAULT_COVER_PNG = path.join(REPO_ROOT, ".local", "deliverables", "riemann-classroom-cover-4k.png");
const DEFAULT_OUT_MP4 = path.join(REPO_ROOT, ".local", "deliverables", "riemann-classroom-codevideo-4k-69p5s.mp4");
const SCORE_JS_PATH = path.join(__dirname, "codevideo_score.js");
const PYTHON_VENV_BIN = path.join(REPO_ROOT, ".local", "experiment-venv", "bin", "python");

const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const FFMPEG_BIN = process.env.FFMPEG_BIN || "ffmpeg";
const FFPROBE_BIN = process.env.FFPROBE_BIN || "ffprobe";

function parseArgs(argv) {
  const opts = {
    html: DEFAULT_HTML,
    framesDir: DEFAULT_FRAMES_DIR,
    dryVoWav: DEFAULT_DRY_VO_WAV,
    coverPng: DEFAULT_COVER_PNG,
    coverFromFrame0: null,
    outMp4: DEFAULT_OUT_MP4,
    fps: 24,
    workers: 8,
    crf: 18,
    preset: "medium",
    bgmGain: 1.05,
    keepTemp: false,
    workDir: null,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      if (i + 1 >= argv.length) throw new Error(`Missing value for ${a}`);
      return argv[++i];
    };
    if (a === "--html") opts.html = path.resolve(next());
    else if (a === "--frames-dir") opts.framesDir = path.resolve(next());
    else if (a === "--dry-vo-wav") opts.dryVoWav = path.resolve(next());
    else if (a === "--cover-png") opts.coverPng = path.resolve(next());
    else if (a === "--cover-from-frame0") opts.coverFromFrame0 = path.resolve(next());
    else if (a === "--out") opts.outMp4 = path.resolve(next());
    else if (a === "--fps") opts.fps = Number(next());
    else if (a === "--workers") opts.workers = Math.max(1, parseInt(next(), 10));
    else if (a === "--crf") opts.crf = parseInt(next(), 10);
    else if (a === "--preset") opts.preset = next();
    else if (a === "--bgm-gain") opts.bgmGain = Number(next());
    else if (a === "--work-dir") opts.workDir = path.resolve(next());
    else if (a === "--keep-temp") opts.keepTemp = true;
    else if (a === "--help" || a === "-h") {
      console.log(`Usage: node export_codevideo_mp4.mjs [options]
  --html <path>        Built HTML stage (default: .local/deliverables/riemann-classroom-codevideo.html)
  --frames-dir <path>  Original 1440 4K classroom frames dir
  --dry-vo-wav <path>  Uncompressed 48kHz dry voiceover WAV
  --cover-png <path>   4K cover PNG for embedded MP4 attached_pic
  --out <path>         Output 4K MP4 path
  --fps <int>          Output framerate (default: 24)
  --workers <int>      Parallel headless Chrome workers (default: 8)
  --crf <int>          libx264 CRF quality (default: 18)
  --preset <str>       libx264 preset (default: medium)
  --bgm-gain <num>     Procedural score mix gain (default: 1.05)
  --work-dir <path>    Custom temporary workspace directory
  --keep-temp          Preserve intermediate frames and WAV for inspection`);
      process.exit(0);
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return opts;
}

function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  const fd = fs.openSync(filePath, "r");
  const buf = Buffer.allocUnsafe(1024 * 1024);
  try {
    let bytesRead;
    while ((bytesRead = fs.readSync(fd, buf, 0, buf.length, null)) > 0) {
      hash.update(buf.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest("hex");
}

function extractCodevideoData(htmlPath) {
  const html = fs.readFileSync(htmlPath, "utf-8");
  const marker = "window.__CODEVIDEO_DATA = ";
  const start = html.indexOf(marker);
  if (start === -1) throw new Error(`Could not find ${marker} in ${htmlPath}`);
  const jsonStart = start + marker.length;
  const end = html.indexOf(";\n</script>", jsonStart);
  if (end === -1) throw new Error(`Could not find end of __CODEVIDEO_DATA JSON in ${htmlPath}`);
  return JSON.parse(html.slice(jsonStart, end));
}

function readMonoWavFloat32(wavPath, expectedSampleRate) {
  const buf = fs.readFileSync(wavPath);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`Not a valid RIFF/WAVE file: ${wavPath}`);
  }
  let offset = 12;
  let audioFormat = 0;
  let numChannels = 0;
  let sampleRate = 0;
  let bitsPerSample = 0;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const id = buf.toString("ascii", offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt ") {
      audioFormat = buf.readUInt16LE(body);
      numChannels = buf.readUInt16LE(body + 2);
      sampleRate = buf.readUInt32LE(body + 4);
      bitsPerSample = buf.readUInt16LE(body + 14);
    } else if (id === "data") {
      dataOffset = body;
      dataSize = size;
      break;
    }
    offset = body + size + (size % 2);
  }

  if (dataOffset < 0) throw new Error(`Missing data chunk in ${wavPath}`);
  if (audioFormat !== 1 || bitsPerSample !== 16) {
    throw new Error(`Expected 16-bit PCM WAV, got format=${audioFormat} bits=${bitsPerSample}`);
  }
  if (sampleRate !== expectedSampleRate) {
    throw new Error(`Expected ${expectedSampleRate} Hz WAV, got ${sampleRate} Hz`);
  }

  const bytesPerFrame = numChannels * 2;
  const frameCount = Math.floor(dataSize / bytesPerFrame);
  const out = new Float32Array(frameCount);
  for (let i = 0; i < frameCount; i++) {
    let sum = 0;
    const base = dataOffset + i * bytesPerFrame;
    for (let ch = 0; ch < numChannels; ch++) {
      sum += buf.readInt16LE(base + ch * 2) / 32768.0;
    }
    out[i] = sum / numChannels;
  }
  return out;
}

function writeStereoWav24Bit(outPath, left, right, sampleRate) {
  const numFrames = left.length;
  const numChannels = 2;
  const bitsPerSample = 24;
  const bytesPerSample = 3;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const buf = Buffer.allocUnsafe(44 + dataSize);

  buf.write("RIFF", 0, 4, "ascii");
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write("WAVE", 8, 4, "ascii");
  buf.write("fmt ", 12, 4, "ascii");
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(byteRate, 28);
  buf.writeUInt16LE(blockAlign, 32);
  buf.writeUInt16LE(bitsPerSample, 34);
  buf.write("data", 36, 4, "ascii");
  buf.writeUInt32LE(dataSize, 40);

  let pos = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < 2; ch++) {
      let s = ch === 0 ? left[i] : right[i];
      if (s > 1) s = 1;
      else if (s < -1) s = -1;
      let v = Math.round(s * 8388607);
      if (v > 8388607) v = 8388607;
      if (v < -8388608) v = -8388608;
      if (v < 0) v += 0x1000000;
      buf[pos++] = v & 0xff;
      buf[pos++] = (v >> 8) & 0xff;
      buf[pos++] = (v >> 16) & 0xff;
    }
  }
  fs.writeFileSync(outPath, buf);
}

function synthesizeMasterAudio(data, dryVoWavPath, bgmGain, outWavPath) {
  const scoreSrc = fs.readFileSync(SCORE_JS_PATH, "utf-8");
  const sandbox = { window: {}, console, Math, Float32Array, Int16Array, Uint8Array, ArrayBuffer, DataView, performance };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(scoreSrc, sandbox, { filename: SCORE_JS_PATH });
  const engine = sandbox.window.__RIEMANN_SCORE_ENGINE;
  if (!engine) throw new Error("Failed to load __RIEMANN_SCORE_ENGINE from codevideo_score.js");

  const scoreData = engine.synthesizePopularScienceScore({
    sampleRate: data.sampleRate,
    duration: data.duration,
    introDuration: Number(data.introDuration) || 0,
    beats: data.beats,
    introStyle: data.introVariant === "B" ? "trailer" : "chamber",
  });

  const voMono = readMonoWavFloat32(dryVoWavPath, data.sampleRate);
  const N = scoreData.length;
  const expectedN = Math.round(data.sampleRate * data.duration);
  if (N !== expectedN) {
    throw new Error(`Score length ${N} != expected ${expectedN}`);
  }

  const mixL = new Float32Array(N);
  const mixR = new Float32Array(N);
  const sL = scoreData.left;
  const sR = scoreData.right;

  let peak = 0;
  for (let i = 0; i < N; i++) {
    const v = i < voMono.length ? voMono[i] : 0;
    let l = v + sL[i] * bgmGain;
    let r = v + sR[i] * bgmGain;
    // Exact true-peak soft ceiling matching codevideo_stage.js lines 1819-1822
    if (l > 0.96) l = 0.96 + Math.tanh(l - 0.96) * 0.03;
    else if (l < -0.96) l = -0.96 + Math.tanh(l + 0.96) * 0.03;
    if (r > 0.96) r = 0.96 + Math.tanh(r - 0.96) * 0.03;
    else if (r < -0.96) r = -0.96 + Math.tanh(r + 0.96) * 0.03;
    mixL[i] = l;
    mixR[i] = r;
    const al = Math.abs(l);
    const ar = Math.abs(r);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }

  writeStereoWav24Bit(outWavPath, mixL, mixR, data.sampleRate);

  // Measure EBU R128 integrated loudness and true peak via ffmpeg
  const ebu = spawnSync(
    FFMPEG_BIN,
    ["-hide_banner", "-nostats", "-i", outWavPath, "-af", "ebur128=peak=true", "-f", "null", "-"],
    { encoding: "utf-8" }
  );
  const ebuSummary = [];
  if (ebu.stderr) {
    const lines = ebu.stderr.split("\n");
    const idx = lines.findIndex((ln) => ln.includes("Summary:"));
    if (idx >= 0) {
      for (let k = idx + 1; k < Math.min(lines.length, idx + 14); k++) {
        const s = lines[k].trim();
        if (s.startsWith("I:") || s.startsWith("LRA:") || s.startsWith("Peak:")) {
          ebuSummary.push(s.replace(/\s+/g, " "));
        }
      }
    }
  }

  return {
    sampleRate: data.sampleRate,
    samples: N,
    durationSec: N / data.sampleRate,
    scoreStats: scoreData.stats,
    bgmGain,
    mixPeakDbfs: Number((20 * Math.log10(Math.max(1e-9, peak))).toFixed(2)),
    ebur128: ebuSummary,
  };
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const port = srv.address().port;
      srv.close(() => resolve(port));
    });
  });
}

function startStaticServer(rootDir) {
  const mime = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".mp4": "video/mp4",
  };
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const rawUrl = (req.url || "/").split("?")[0];
      const safeRel = path.normalize(decodeURIComponent(rawUrl)).replace(/^(\.\.[/\\])+/, "");
      const fp = path.join(rootDir, safeRel === "/" ? "riemann-classroom-codevideo.html" : safeRel);
      if (!fp.startsWith(rootDir) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(fp).toLowerCase();
      res.writeHead(200, { "Content-Type": mime[ext] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(res);
    });
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port }));
  });
}

async function runChromeWorker({ workerId, url, frameIndices, fps, rawDir, profileDir, onProgress }) {
  const cdpPort = await getFreePort();
  fs.mkdirSync(profileDir, { recursive: true });

  const chrome = spawn(
    CHROME_BIN,
    [
      "--headless=new",
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${profileDir}`,
      "--window-size=1920,1080",
      "--force-device-scale-factor=2",
      "--force-color-profile=srgb",
      "--hide-scrollbars",
      "--mute-audio",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
      "--no-first-run",
      "--no-default-browser-check",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  let ws = null;
  const runtimeErrors = [];
  try {
    let pageTarget = null;
    for (let attempt = 0; attempt < 100; attempt++) {
      try {
        const res = await fetch(`http://127.0.0.1:${cdpPort}/json`);
        const list = await res.json();
        pageTarget = list.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
        if (pageTarget) break;
      } catch {
        // Chrome still booting
      }
      await new Promise((r) => setTimeout(r, 80));
    }
    if (!pageTarget) throw new Error(`Worker ${workerId}: Chrome CDP target did not become ready`);

    ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", (err) => reject(err), { once: true });
    });

    let seq = 1;
    const pending = new Map();
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(`CDP ${msg.error.code}: ${msg.error.message}`));
        else resolve(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        runtimeErrors.push(msg.params?.exceptionDetails?.text || "Runtime exception");
      }
    });

    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = seq++;
        pending.set(id, { resolve, reject });
        ws.send(JSON.stringify({ id, method, params }));
      });

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1920,
      height: 1080,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await send("Emulation.setDefaultBackgroundColorOverride", {
      color: { r: 0, g: 0, b: 0, a: 0 },
    });
    await send("Page.navigate", { url });

    let ready = false;
    for (let i = 0; i < 200; i++) {
      const r = await send("Runtime.evaluate", { expression: "Boolean(window.__READY)", returnByValue: true });
      if (r?.result?.value === true) {
        ready = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 60));
    }
    if (!ready) throw new Error(`Worker ${workerId}: window.__READY timed out`);

    const colorTypes = new Map();
    for (const idx of frameIndices) {
      const t = idx / fps;
      await send("Runtime.evaluate", {
        expression: `window.__frameAt(${t.toFixed(8)})`,
        awaitPromise: true,
        returnByValue: true,
      });
      const shot = await send("Page.captureScreenshot", {
        format: "png",
        optimizeForSpeed: true,
      });
      const buf = Buffer.from(shot.data, "base64");
      const w = buf.readUInt32BE(16);
      const h = buf.readUInt32BE(20);
      if (w !== 3840 || h !== 2160) {
        throw new Error(`Worker ${workerId}: frame ${idx} expected 3840x2160, got ${w}x${h}`);
      }
      const colorType = buf[25]; // 2 = RGB opaque, 6 = RGBA transparent
      colorTypes.set(idx, colorType);

      const outPath = path.join(rawDir, `f_${String(idx).padStart(4, "0")}.png`);
      fs.writeFileSync(outPath, buf);
      onProgress();
    }

    if (runtimeErrors.length > 0) {
      throw new Error(`Worker ${workerId}: page runtime errors: ${runtimeErrors.join("; ")}`);
    }
    return colorTypes;
  } finally {
    if (ws) {
      try {
        ws.close();
      } catch {}
    }
    try {
      chrome.kill("SIGTERM");
    } catch {}
  }
}

function generateOutroBgPlates({ frame1440Path, outroBgDir, outroIndices, fps, outroStart }) {
  fs.mkdirSync(outroBgDir, { recursive: true });
  if (outroIndices.length === 0) return;

  // Match codevideo_stage.js lines 1606-1615 exactly:
  //   veilP = easeInOutCubic(clamp(tau / 0.84, 0, 1))
  //   blurMix = easeOutCubic(clamp(tau / 0.72, 0, 1))
  //   z = 1 + 0.025 * veilP
  //   cssBlurPx = 14 * blurMix  (x2 for 3840x2160 backing resolution -> radius = 28 * blurMix)
  const pyCode = `
import json, sys
from pathlib import Path
from PIL import Image, ImageFilter

src_path = Path(sys.argv[1])
out_dir = Path(sys.argv[2])
fps = float(sys.argv[3])
outro_start = float(sys.argv[4])
indices = json.loads(sys.argv[5])

def clamp(v, lo, hi):
    return lo if v < lo else (hi if v > hi else v)

def ease_out_cubic(u):
    u = clamp(u, 0.0, 1.0)
    return 1.0 - (1.0 - u) ** 3

def ease_in_out_cubic(u):
    u = clamp(u, 0.0, 1.0)
    return 4.0 * u * u * u if u < 0.5 else 1.0 - ((-2.0 * u + 2.0) ** 3) / 2.0

base = Image.open(src_path).convert("RGB")
W, H = base.size

for idx in indices:
    tau = max(0.0, (idx / fps) - outro_start)
    veil_p = ease_in_out_cubic(tau / 0.84)
    blur_mix = ease_out_cubic(tau / 0.72)
    z = 1.0 + 0.025 * veil_p
    blur_r = 28.0 * blur_mix

    if z > 1.0001:
        nw = int(round(W * z))
        nh = int(round(H * z))
        im = base.resize((nw, nh), Image.Resampling.BICUBIC)
        x0 = (nw - W) // 2
        y0 = (nh - H) // 2
        im = im.crop((x0, y0, x0 + W, y0 + H))
    else:
        im = base.copy()

    if blur_r > 0.15:
        im = im.filter(ImageFilter.GaussianBlur(radius=blur_r))

    out_path = out_dir / f"outro_bg_{idx:04d}.jpg"
    im.save(out_path, format="JPEG", quality=96, subsampling=2)
`;

  const pyBin = fs.existsSync(PYTHON_VENV_BIN) ? PYTHON_VENV_BIN : "python3";
  const res = spawnSync(
    pyBin,
    ["-c", pyCode, frame1440Path, outroBgDir, String(fps), String(outroStart), JSON.stringify(outroIndices)],
    { stdio: "inherit" }
  );
  if (res.status !== 0) {
    throw new Error(`Outro background plate generation failed with exit code ${res.status}`);
  }
}

function makeAttachedCoverJpeg(coverPngPath, outJpgPath) {
  // Baseline non-progressive JPEG (1920x1080) universally supported as MP4 covr/attached_pic in Finder/QuickTime/VLC
  const res = spawnSync(
    FFMPEG_BIN,
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      coverPngPath,
      "-vf",
      "scale=1920:1080:flags=lanczos",
      "-frames:v",
      "1",
      "-q:v",
      "2",
      "-pix_fmt",
      "yuvj420p",
      outJpgPath,
    ],
    { stdio: "inherit" }
  );
  if (res.status !== 0) {
    throw new Error(`Cover JPEG generation failed with exit code ${res.status}`);
  }
}

function runFfmpegComposite({
  introSeqPattern,
  bgSeqPattern,
  ovSeqPattern,
  outroSeqPattern,
  audioWavPath,
  coverJpgPath,
  outMp4Path,
  fps,
  crf,
  preset,
  durationSec,
}) {
  const args = [
    "-y",
    "-hide_banner",
    "-framerate",
    String(fps),
    "-i",
    introSeqPattern,
    "-framerate",
    String(fps),
    "-i",
    bgSeqPattern,
    "-framerate",
    String(fps),
    "-i",
    ovSeqPattern,
    "-framerate",
    String(fps),
    "-i",
    outroSeqPattern,
    "-i",
    audioWavPath,
    "-i",
    coverJpgPath,
    "-filter_complex",
    [
      "[0:v]setsar=1,format=rgb24,setpts=PTS-STARTPTS[v0]",
      "[1:v]setsar=1,format=rgb24,setpts=PTS-STARTPTS[bg]",
      "[2:v]setsar=1,format=rgba,setpts=PTS-STARTPTS[ov]",
      "[bg][ov]overlay=0:0:format=rgb:shortest=1,setpts=PTS-STARTPTS[v1]",
      "[3:v]setsar=1,format=rgb24,setpts=PTS-STARTPTS[v2]",
      "[v0][v1][v2]concat=n=3:v=1:a=0,scale=in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv[vout]",
    ].join(";"),
    "-map",
    "[vout]",
    "-map",
    "4:a:0",
    "-map",
    "5:v:0",
    "-c:v:0",
    "libx264",
    "-preset",
    preset,
    "-crf",
    String(crf),
    "-pix_fmt:v:0",
    "yuv420p",
    "-profile:v:0",
    "high",
    "-level:v:0",
    "5.1",
    "-colorspace:v:0",
    "bt709",
    "-color_primaries:v:0",
    "bt709",
    "-color_trc:v:0",
    "bt709",
    "-color_range:v:0",
    "tv",
    "-r:v:0",
    String(fps),
    "-c:v:1",
    "copy",
    "-disposition:v:1",
    "attached_pic",
    "-c:a",
    "aac",
    "-b:a",
    "320k",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-t",
    durationSec.toFixed(3),
    "-movflags",
    "+faststart",
    "-metadata",
    "title=2026.12.12 热点：一分钟看懂黎曼猜想与 OpenAI 扩展黎曼突破",
    "-metadata",
    "artist=AIPOCH · Open-Science",
    "-metadata",
    "comment=Made with Open-Science (https://github.com/aipoch/open-science)",
    outMp4Path,
  ];

  console.log(`[4/4] Running FFmpeg 4K RGB composite + H.264/AAC encode -> ${outMp4Path}`);
  const res = spawnSync(FFMPEG_BIN, args, { stdio: "inherit" });
  if (res.status !== 0) {
    throw new Error(`FFmpeg failed with exit code ${res.status}`);
  }
}

function probeMedia(filePath) {
  const res = spawnSync(
    FFPROBE_BIN,
    ["-v", "error", "-show_format", "-show_streams", "-of", "json", filePath],
    { encoding: "utf-8" }
  );
  if (res.status !== 0) throw new Error(`ffprobe failed: ${res.stderr}`);
  return JSON.parse(res.stdout);
}

async function main() {
  const tStart = Date.now();
  const opts = parseArgs(process.argv.slice(2));

  for (const [label, p] of [
    ["HTML stage", opts.html],
    ["Dry VO WAV", opts.dryVoWav],
    ...(opts.coverFromFrame0 ? [] : [["Cover PNG", opts.coverPng]]),
    ["First 4K frame", path.join(opts.framesDir, "frame_0001.jpg")],
    ["Last 4K frame", path.join(opts.framesDir, "frame_1440.jpg")],
  ]) {
    if (!fs.existsSync(p)) throw new Error(`Missing required input (${label}): ${p}`);
  }

  const data = extractCodevideoData(opts.html);
  const fps = opts.fps;
  const introFrames = Math.round((Number(data.introDuration) || 0) * fps);
  const videoFrames = Math.round((Number(data.videoDuration) || 60) * fps);
  const totalFrames = Math.round(Number(data.duration) * fps);
  const outroStart = (Number(data.introDuration) || 0) + (Number(data.videoDuration) || 60);

  if (videoFrames !== 1440) {
    throw new Error(`Expected 1440 classroom body frames at ${fps}fps, got ${videoFrames}`);
  }

  const workDir = opts.workDir || `/tmp/riemann_codevideo_mp4_${Date.now()}`;
  const rawDir = path.join(workDir, "raw");
  const profilesDir = path.join(workDir, "profiles");
  const seqIntroDir = path.join(workDir, "seq_intro");
  const seqBgDir = path.join(workDir, "seq_bg");
  const seqOvDir = path.join(workDir, "seq_ov");
  const seqOutroDir = path.join(workDir, "seq_outro");
  const outroBgDir = path.join(workDir, "outro_bg");
  const masterWavPath = path.join(workDir, "master_audio_69p5s.wav");
  const coverJpgPath = path.join(workDir, "cover_1080p.jpg");

  fs.mkdirSync(rawDir, { recursive: true });
  fs.mkdirSync(profilesDir, { recursive: true });

  console.log(`=== Riemann Classroom Code-Video 4K MP4 Exporter ===`);
  console.log(`Duration: ${data.duration}s | FPS: ${fps} | Total frames: ${totalFrames} (intro=${introFrames}, body=${videoFrames}, outro=${totalFrames - introFrames - videoFrames})`);
  console.log(`Workers: ${opts.workers} | Codec: libx264 CRF ${opts.crf} (${opts.preset}) | WorkDir: ${workDir}`);

  try {
    // -------------------------------------------------------------------------
    // Step 1: Synthesize Sample-Locked 48kHz 24-bit Stereo Audio Master
    // -------------------------------------------------------------------------
    console.log(`[1/4] Synthesizing 48kHz stereo master audio (Dry JS VO + v2 chamber score @ gain=${opts.bgmGain}) ...`);
    const audioInfo = synthesizeMasterAudio(data, opts.dryVoWav, opts.bgmGain, masterWavPath);
    console.log(
      `  Master WAV ready (${audioInfo.durationSec.toFixed(3)}s, mixPeak=${audioInfo.mixPeakDbfs} dBFS, EBU R128: ${audioInfo.ebur128.join(" | ")})`
    );

    // -------------------------------------------------------------------------
    // Step 2: Parallel 4K RGBA Overlay Capture via Headless Chrome CDP
    // -------------------------------------------------------------------------
    console.log(`[2/4] Capturing ${totalFrames} native 4K (3840x2160) frames across ${opts.workers} Chrome CDP workers ...`);
    const { server, port } = await startStaticServer(path.dirname(opts.html));
    const pageUrl = `http://127.0.0.1:${port}/${path.basename(opts.html)}?render=1&overlay=1`;

    // Interleaved round-robin assignment balances heavy intro/outro vs light HUD frames evenly across workers
    const buckets = Array.from({ length: opts.workers }, () => []);
    for (let idx = 0; idx < totalFrames; idx++) {
      buckets[idx % opts.workers].push(idx);
    }

    let doneCount = 0;
    const captureT0 = Date.now();
    let lastReport = captureT0;
    const onProgress = () => {
      doneCount++;
      const now = Date.now();
      if (doneCount === totalFrames || now - lastReport >= 3500) {
        const elapsed = (now - captureT0) / 1000;
        const rate = doneCount / Math.max(0.1, elapsed);
        const eta = (totalFrames - doneCount) / Math.max(0.1, rate);
        console.log(
          `  Captured ${doneCount}/${totalFrames} (${((doneCount / totalFrames) * 100).toFixed(1)}%) | ${rate.toFixed(1)} fps | ETA ${eta.toFixed(0)}s`
        );
        lastReport = now;
      }
    };

    let allColorTypes;
    try {
      const results = await Promise.all(
        buckets.map((frameIndices, w) =>
          runChromeWorker({
            workerId: w,
            url: pageUrl,
            frameIndices,
            fps,
            rawDir,
            profileDir: path.join(profilesDir, `w_${w}`),
            onProgress,
          })
        )
      );
      allColorTypes = new Map();
      for (const m of results) {
        for (const [k, v] of m.entries()) allColorTypes.set(k, v);
      }
    } finally {
      server.close();
    }

    // Wait briefly for killed Chrome processes to release profile handles
    await new Promise((r) => setTimeout(r, 400));

    // -------------------------------------------------------------------------
    // Step 3: Partition Strictly Uniform Sequences (Opaque Intro | RGBA Mid | Opaque Outro)
    // -------------------------------------------------------------------------
    console.log(`[3/4] Partitioning uniform RGB/RGBA frame sequences & generating outro veil background plates ...`);
    let firstRgba = -1;
    let lastRgba = -1;
    for (let idx = 0; idx < totalFrames; idx++) {
      if (allColorTypes.get(idx) === 6) {
        if (firstRgba === -1) firstRgba = idx;
        lastRgba = idx;
      }
    }
    if (firstRgba < 0 || lastRgba < 0) {
      throw new Error("No transparent RGBA overlay frames detected; check ?render=1&overlay=1 capture");
    }

    // Ensure every frame in [firstRgba .. lastRgba] is RGBA (colorType=6)
    const unexpectedOpaque = [];
    for (let idx = firstRgba; idx <= lastRgba; idx++) {
      if (allColorTypes.get(idx) !== 6) unexpectedOpaque.push(idx);
    }
    if (unexpectedOpaque.length > 0) {
      throw new Error(`Unexpected opaque frames inside RGBA range [${firstRgba}..${lastRgba}]: ${unexpectedOpaque.slice(0, 10).join(", ")}`);
    }

    const introCount = firstRgba;
    const midCount = lastRgba - firstRgba + 1;
    const outroCount = totalFrames - 1 - lastRgba;
    console.log(
      `  Partition: opaque intro=[0..${firstRgba - 1}] (${introCount}), RGBA composite=[${firstRgba}..${lastRgba}] (${midCount}), opaque outro=[${lastRgba + 1}..${totalFrames - 1}] (${outroCount})`
    );
    if (introCount + midCount + outroCount !== totalFrames) {
      throw new Error("Frame partition count mismatch");
    }

    // Generate zoomed + blurred frame_1440 background plates for [introFrames + videoFrames .. lastRgba]
    const outroStartIdx = introFrames + videoFrames;
    const outroBgIndices = [];
    for (let idx = outroStartIdx; idx <= lastRgba; idx++) {
      outroBgIndices.push(idx);
    }
    generateOutroBgPlates({
      frame1440Path: path.join(opts.framesDir, "frame_1440.jpg"),
      outroBgDir,
      outroIndices: outroBgIndices,
      fps,
      outroStart,
    });
    console.log(`  Generated ${outroBgIndices.length} zoomed/blurred outro transition background plates.`);

    // Symlink uniform sequences for FFmpeg
    fs.mkdirSync(seqIntroDir, { recursive: true });
    fs.mkdirSync(seqBgDir, { recursive: true });
    fs.mkdirSync(seqOvDir, { recursive: true });
    fs.mkdirSync(seqOutroDir, { recursive: true });

    for (let i = 0; i < introCount; i++) {
      fs.symlinkSync(
        path.join(rawDir, `f_${String(i).padStart(4, "0")}.png`),
        path.join(seqIntroDir, `f_${String(i + 1).padStart(4, "0")}.png`)
      );
    }
    for (let k = 0; k < midCount; k++) {
      const idx = firstRgba + k;
      fs.symlinkSync(
        path.join(rawDir, `f_${String(idx).padStart(4, "0")}.png`),
        path.join(seqOvDir, `f_${String(k + 1).padStart(4, "0")}.png`)
      );
      let bgSource;
      if (idx < introFrames) {
        bgSource = path.join(opts.framesDir, "frame_0001.jpg");
      } else if (idx < outroStartIdx) {
        const bodyNum = idx - introFrames + 1; // 1..1440
        bgSource = path.join(opts.framesDir, `frame_${String(bodyNum).padStart(4, "0")}.jpg`);
      } else {
        bgSource = path.join(outroBgDir, `outro_bg_${String(idx).padStart(4, "0")}.jpg`);
      }
      fs.symlinkSync(bgSource, path.join(seqBgDir, `b_${String(k + 1).padStart(4, "0")}.jpg`));
    }
    for (let j = 0; j < outroCount; j++) {
      const idx = lastRgba + 1 + j;
      fs.symlinkSync(
        path.join(rawDir, `f_${String(idx).padStart(4, "0")}.png`),
        path.join(seqOutroDir, `f_${String(j + 1).padStart(4, "0")}.png`)
      );
    }

    // Prepare baseline JPEG cover from 4K hero cover PNG
    // Prepare baseline JPEG cover (either supplied 4K PNG, or the exact captured Frame 0 poster)
    if (opts.coverFromFrame0) {
      fs.mkdirSync(path.dirname(opts.coverFromFrame0), { recursive: true });
      fs.copyFileSync(path.join(rawDir, "f_0000.png"), opts.coverFromFrame0);
      opts.coverPng = opts.coverFromFrame0;
      console.log(`  Saved exact Frame 0 4K poster -> ${opts.coverFromFrame0}`);
    }
    makeAttachedCoverJpeg(opts.coverPng, coverJpgPath);

    // -------------------------------------------------------------------------
    // Step 4: FFmpeg Full-RGB Alpha Composite + H.264/AAC Mux + Embedded Cover
    // -------------------------------------------------------------------------
    fs.mkdirSync(path.dirname(opts.outMp4), { recursive: true });
    runFfmpegComposite({
      introSeqPattern: path.join(seqIntroDir, "f_%04d.png"),
      bgSeqPattern: path.join(seqBgDir, "b_%04d.jpg"),
      ovSeqPattern: path.join(seqOvDir, "f_%04d.png"),
      outroSeqPattern: path.join(seqOutroDir, "f_%04d.png"),
      audioWavPath: masterWavPath,
      coverJpgPath,
      outMp4Path: opts.outMp4,
      fps,
      crf: opts.crf,
      preset: opts.preset,
      durationSec: Number(data.duration),
    });

    // Probe and write manifest
    const probe = probeMedia(opts.outMp4);
    const mainV = probe.streams.find((s) => s.codec_type === "video" && !s.disposition?.attached_pic);
    const coverV = probe.streams.find((s) => s.codec_type === "video" && s.disposition?.attached_pic);
    const mainA = probe.streams.find((s) => s.codec_type === "audio");
    const sizeBytes = fs.statSync(opts.outMp4).size;
    if (Number(mainV.nb_frames) !== totalFrames) {
      throw new Error(`Expected exact ${totalFrames} video frames, got ${mainV.nb_frames}`);
    }

    const manifest = {
      path: opts.outMp4,
      bytes: sizeBytes,
      sizeMB: Number((sizeBytes / (1024 * 1024)).toFixed(2)),
      sha256: sha256File(opts.outMp4),
      width: Number(mainV.width),
      height: Number(mainV.height),
      fps: mainV.r_frame_rate,
      nb_frames: Number(mainV.nb_frames),
      duration_seconds: Number(probe.format.duration),
      video_codec: mainV.codec_name,
      pix_fmt: mainV.pix_fmt,
      color_space: mainV.color_space || "bt709",
      audio_codec: mainA.codec_name,
      audio_sample_rate: Number(mainA.sample_rate),
      audio_channels: Number(mainA.channels),
      audio_ebur128: audioInfo.ebur128,
      audio_mix_peak_dbfs: audioInfo.mixPeakDbfs,
      bgm_gain: opts.bgmGain,
      attached_cover_pic: Boolean(coverV),
      cover_dimensions: coverV ? `${coverV.width}x${coverV.height}` : null,
      source_html_sha256: sha256File(opts.html),
      source_cover_png_sha256: sha256File(opts.coverPng),
      elapsed_seconds: Number(((Date.now() - tStart) / 1000).toFixed(1)),
    };

    const manifestPath = opts.outMp4.replace(/\.mp4$/i, ".manifest.json");
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf-8");

    console.log(`\nSUCCESS: Exported 4K MP4 -> ${opts.outMp4} (${manifest.sizeMB} MB)`);
    console.log(`Manifest: ${manifestPath}`);
    console.log(JSON.stringify(manifest, null, 2));
  } finally {
    if (!opts.keepTemp) {
      fs.rmSync(workDir, { recursive: true, force: true });
    } else {
      console.log(`Preserved temporary work directory: ${workDir}`);
    }
  }
}

main().catch((err) => {
  console.error("EXPORT FAILED:", err);
  process.exit(1);
});
