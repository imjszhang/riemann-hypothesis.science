#!/usr/bin/env python3
"""Build the pure-code HTML video stage (`riemann-classroom-codevideo.html`) and clean dry JS voiceover stems.

Architecture (inspired by `js-video` Code Video):
  1. Assembles a 65.000s (48 kHz) DRY JS voiceover stem (`js_vo_dry_65s.wav` & `js_vo_dry_65s.m4a`) directly from
     the 5 verified `tempo=1.000` takes (`beat_{1..5}_final.wav`), with zero pre-baked background music.
  2. Extracts verified Whisper word-level timestamps (`beat_{1..5}_meta.json`), frozen mathematical series
     (`data/legacy-classroom/results/*.csv`, read-only), and official Open-Science / AIPOCH vector brand marks
     (`LOGO_DOTS`, `open-science-lockup-black.svg`, `aipoch-logo-primary.svg`, read-only).
  3. Bundles `codevideo_score.js` (100% pure-JS 48 kHz procedural popular-science soundtrack synthesizer) and
     `codevideo_stage.js` (deterministic `window.__frameAt(t)` Style-A translucent cinema HUD + word-synced
     bilingual subtitles + 60–65s official `#F7F7F5` Open-Science end-card) into
     `.local/deliverables/riemann-classroom-codevideo.html`.
"""
from __future__ import annotations

import argparse
import base64
import csv
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

THIS_DIR = Path(__file__).resolve().parent
sys.path.insert(0, str(THIS_DIR))

import spec
from generate_assets import read_mono_wav_float32, soft_hpf_normalize_js_voice
from render_brand_outro import extract_brand_sources

FFMPEG_BIN = os.environ.get("FFMPEG_BIN") or shutil.which("ffmpeg") or "ffmpeg"
INTRO_DURATION_S = 4.5
VIDEO_DURATION_S = 60.0
OUTRO_DURATION_S = 5.0
TOTAL_DURATION_S = INTRO_DURATION_S + VIDEO_DURATION_S + OUTRO_DURATION_S  # 69.5s
SAMPLE_RATE = 48000


def sha256_bytes(payload: bytes) -> str:
    return hashlib.sha256(payload).hexdigest()


def _strip_terminal_punct(text: str) -> str:
    """Remove trailing sentence-ending periods/commas per clean cinema subtitle style."""
    return text.strip().rstrip("。，；,.;")


def build_refined_cinema_cues(prov_cues: list[dict], beat_timings: list[dict]) -> list[dict]:
    """Split long 36-46 char subtitle lines into 15 concise single-line cues (12-28 CN chars)
    anchored to verified Whisper word timestamps, stripping trailing periods/commas."""
    # Map each beat's word stream for exact clause-boundary lookup
    words_by_beat = {b["beat"]: b["words"] for b in beat_timings}

    def find_word_start(beat_idx: int, needle: str, min_t: float, max_t: float, fallback_t: float) -> float:
        ws = words_by_beat.get(beat_idx) or []
        norm_needle = re.sub(r"\s+", "", needle.lower())
        for i in range(len(ws)):
            if ws[i]["s"] < min_t or ws[i]["s"] > max_t:
                continue
            window = "".join(re.sub(r"[\s，。！？、,.!?;；:：]", "", x["w"].lower()) for x in ws[i : i + 4])
            if window.startswith(norm_needle):
                return float(ws[i]["s"])
        return fallback_t

    # Exact semantic sub-cue definitions anchored to the 10 verified provenance cues
    split_specs = {
        2: (
            "控制",
            6.30,
            ("1859 年，黎曼在手稿里猜想", "In 1859, Riemann conjectured in his memoir"),
            ("控制素数的神秘零点，全落在实部等于二分之一的中线上", "that the mysterious zeros governing primes all lie on Re(s) = 1/2"),
        ),
        4: (
            "人类",
            19.42,
            ("167 年来，它稳居千禧难题之首", "For 167 years, it has stood atop the Millennium Prize problems"),
            ("人类算了上万亿个零点，却仍跨不过无穷的门槛", "Trillions of zeros have been computed, yet finite checks can never reach infinity"),
        ),
        6: (
            "12",
            31.88,
            ("OpenAI 九月底先攻克大于 7/8 的无零区", "OpenAI proved a >7/8 zero-free strip in late September"),
            ("十二月十二日又给出更强的扩展黎曼猜想证明", "then delivered a stronger Extended RH proof on December 12"),
        ),
        7: (
            "并",
            39.58,
            ("这不只是论文，还附带近二十万行形式化证明代码（Lean 4）", "More than a paper, it ships ~200,000 lines of formal Lean 4 proof code"),
            ("并通过麻省理工多内核独立验证", "independently verified across multiple MIT kernels"),
        ),
        9: (
            "无数",
            50.28,
            ("它的意义远不止解开百年谜题", "Its impact goes far beyond solving a century-old mystery"),
            ("无数建立其上的数论与密码学根基有望尘埃落定", "Countless foundations in number theory and cryptography stand to be settled"),
        ),
    }

    refined: list[dict] = []
    for c in prov_cues:
        idx = int(c["index"])
        beat_idx = int(c["beat"])
        s0 = float(c["start_s"])
        e0 = float(c["end_s"])
        if idx in split_specs:
            needle, fb_rel, (cn_a, en_a), (cn_b, en_b) = split_specs[idx]
            t_mid = find_word_start(beat_idx, needle, s0 + 0.8, e0 - 0.8, fb_rel + INTRO_DURATION_S)
            a_end = round(max(s0 + 0.6, t_mid - 0.04), 3)
            b_start = round(t_mid, 3)
            pairs = [(s0, a_end, cn_a, en_a), (b_start, e0, cn_b, en_b)]
        else:
            pairs = [(s0, e0, c["text_cn"], c["text_en"])]

        for ps, pe, cn_raw, en_raw in pairs:
            cn_clean = _strip_terminal_punct(cn_raw)
            en_clean = _strip_terminal_punct(en_raw)
            if cn_clean.endswith(("。", "，", "；", ".", ",")):
                raise AssertionError(f"Subtitle cue still ends with terminal punctuation: {cn_clean}")
            if len(cn_clean) > 30:
                raise AssertionError(f"Subtitle cue too long ({len(cn_clean)} chars): {cn_clean}")
            refined.append({
                "index": len(refined) + 1,
                "beat": beat_idx,
                "tempo": float(c["tempo"]),
                "start_s": round(ps, 3),
                "end_s": round(pe, 3),
                "dur_s": round(pe - ps, 3),
                "text_cn": cn_clean,
                "text_en": en_clean,
            })
    return refined


def build_dry_js_voiceover_stem(out_assets_dir: Path) -> dict:
    """Assemble a clean 65.000s dry JS voiceover stem (zero background music) from verified beat_{1..5}_final.wav."""
    out_assets_dir.mkdir(parents=True, exist_ok=True)
    prov_path = spec.AUDIO_DIR / "js_voice_provenance.json"
    if not prov_path.is_file():
        raise FileNotFoundError(f"Missing JS voice provenance: {prov_path}")

    prov = json.loads(prov_path.read_text(encoding="utf-8"))
    takes_dir = spec.AUDIO_DIR / "js_takes"

    total_samples = int(round(TOTAL_DURATION_S * SAMPLE_RATE))
    vo_mono = np.zeros(total_samples, dtype=np.float32)

    beat_timings = []
    all_words = []

    for b in prov["beats"]:
        b_idx = int(b["beat"])
        start_s = INTRO_DURATION_S + float(b["start_s"])
        final_wav = takes_dir / f"beat_{b_idx}_final.wav"
        meta_path = takes_dir / f"beat_{b_idx}_meta.json"
        if not final_wav.is_file() or not meta_path.is_file():
            raise FileNotFoundError(f"Missing verified take or meta for beat {b_idx}: {final_wav}")

        actual_sha = sha256_bytes(final_wav.read_bytes())
        if actual_sha != b["final_wav_sha256"]:
            raise AssertionError(f"Beat {b_idx} SHA-256 mismatch: {actual_sha} != {b['final_wav_sha256']}")

        samples = soft_hpf_normalize_js_voice(read_mono_wav_float32(final_wav, SAMPLE_RATE), sr=SAMPLE_RATE)
        # Apply 12ms micro fade-in/out on each beat take to guarantee zero click at boundaries
        edge = min(int(0.012 * SAMPLE_RATE), len(samples) // 8)
        if edge > 4:
            ramp = np.linspace(0.0, 1.0, edge, dtype=np.float32)
            samples[:edge] *= ramp
            samples[-edge:] *= ramp[::-1]

        i0 = int(round(start_s * SAMPLE_RATE))
        i1 = i0 + len(samples)
        if i1 > int(round((INTRO_DURATION_S + VIDEO_DURATION_S) * SAMPLE_RATE)):
            raise AssertionError(f"Beat {b_idx} spills past main body end ({i1 / SAMPLE_RATE:.3f}s)")
        vo_mono[i0:i1] += samples

        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        beat_words = []
        for seg in (meta.get("asr") or {}).get("segments") or []:
            for w in seg.get("words") or []:
                tok = (w.get("word") or "").strip()
                if not tok:
                    continue
                ws = round(start_s + float(w.get("start") or 0.0), 3)
                we = round(start_s + float(w.get("end") or ws), 3)
                entry = {"w": tok, "s": ws, "e": max(ws + 0.04, we), "beat": b_idx}
                beat_words.append(entry)
                all_words.append(entry)

        beat_timings.append({
            "beat": b_idx,
            "start_s": round(start_s, 3),
            "end_s": round(i1 / SAMPLE_RATE, 3),
            "split_s": round(start_s + float(b["split_offset_s"]), 3),
            "tempo": float(b["tempo"]),
            "words": beat_words,
        })

    # Subtle classroom early-reflection air (-21.5 dB @ 17ms/29ms) so voice sits naturally in the 3D room
    vo_stereo = np.stack([vo_mono, vo_mono], axis=-1)
    d1, d2 = int(0.017 * SAMPLE_RATE), int(0.029 * SAMPLE_RATE)
    vo_stereo[d1:, 0] += vo_mono[:-d1] * 0.078
    vo_stereo[d2:, 1] += vo_mono[:-d2] * 0.078

    pre_wav = out_assets_dir / ".vo_dry_pre.wav"
    pcm16 = np.clip(np.round(vo_stereo * 32767.0), -32767, 32767).astype(np.int16)
    with wave.open(str(pre_wav), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        wf.writeframes(pcm16.tobytes())

    dry_wav = out_assets_dir / "js_vo_dry_69p5s.wav"
    dry_m4a = out_assets_dir / "js_vo_dry_69p5s.m4a"
    target_peak = 10.0 ** (-1.2 / 20.0)

    # Gentle vocal leveling & true-peak limit (speech-only stem, silent after 59.65s)
    subprocess.run(
        [
            FFMPEG_BIN, "-y", "-loglevel", "error",
            "-i", str(pre_wav),
            "-af", (
                f"highpass=f=72,"
                f"acompressor=threshold=-21dB:ratio=2.2:attack=10:release=150:makeup=2.6dB,"
                f"alimiter=limit={target_peak:.6f}:level=false"
            ),
            "-ar", str(SAMPLE_RATE), "-ac", "2", "-c:a", "pcm_s16le",
            "-t", f"{TOTAL_DURATION_S:.3f}",
            str(dry_wav),
        ],
        check=True,
    )
    pre_wav.unlink(missing_ok=True)

    # Encode compact high-clarity 96kbps 48kHz AAC stem for zero-CORS offline browser decode & external playback
    subprocess.run(
        [
            FFMPEG_BIN, "-y", "-loglevel", "error",
            "-i", str(dry_wav),
            "-ar", str(SAMPLE_RATE), "-ac", "1",
            "-c:a", "aac", "-b:a", "96k",
            "-movflags", "+faststart",
            str(dry_m4a),
        ],
        check=True,
    )

    eb = subprocess.run(
        [FFMPEG_BIN, "-hide_banner", "-nostats", "-i", str(dry_wav), "-af", "ebur128=peak=true", "-f", "null", "-"],
        capture_output=True, text=True, check=True,
    )
    lufs_lines = [ln.strip() for ln in eb.stderr.splitlines() if ln.strip().startswith(("I:", "Peak:"))]

    # Shift provenance cues by INTRO_DURATION_S before building refined single-line cinema cues
    shifted_prov_cues = [
        {
            **c,
            "start_s": round(float(c["start_s"]) + INTRO_DURATION_S, 3),
            "end_s": round(float(c["end_s"]) + INTRO_DURATION_S, 3),
        }
        for c in prov["cues"]
    ]
    refined_cues = build_refined_cinema_cues(shifted_prov_cues, beat_timings)

    return {
        "dry_wav_path": dry_wav,
        "dry_m4a_path": dry_m4a,
        "dry_wav_sha256": sha256_bytes(dry_wav.read_bytes()),
        "dry_m4a_sha256": sha256_bytes(dry_m4a.read_bytes()),
        "dry_m4a_bytes": dry_m4a.stat().st_size,
        "ebur128": lufs_lines,
        "voiceProfile": prov.get("voiceProfile", "js-zh-20261030-v2"),
        "humanListeningApproved": bool(prov.get("humanListeningApproved", False)),
        "beats": beat_timings,
        "cues": refined_cues,
        "words": all_words,
    }


def load_math_overlay_series() -> dict:
    """Read frozen mathematical data from data/legacy-classroom/results/ (strictly read-only)."""
    res_dir = spec.REPO_ROOT / "data" / "legacy-classroom" / "results"

    primes_rows = []
    with (res_dir / "primes.csv").open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            x = int(row["x"])
            if x <= 60:
                primes_rows.append({
                    "x": x,
                    "pi": int(row["pi"]),
                    "li": round(float(row["li"]), 4),
                })

    zeros_list = []
    with (res_dir / "zeros.csv").open("r", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            idx = int(row["index"])
            if idx <= 24:
                zeros_list.append({
                    "n": idx,
                    "gamma": round(float(row["height"]), 6),
                })

    hardy_curve = []
    with (res_dir / "critical_line.csv").open("r", encoding="utf-8") as f:
        rows = list(csv.DictReader(f))
        step = max(1, len(rows) // 180)
        for row in rows[::step]:
            t_val = float(row["t"])
            if t_val <= 52.0:
                hardy_curve.append([round(t_val, 3), round(float(row["Hardy_Z"]), 4)])

    return {
        "primesUpTo60": primes_rows,
        "primeNumbers": [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59],
        "zeros24": zeros_list,
        "hardyZ": hardy_curve,
    }


def assemble_html(stem_info: dict, math_data: dict, out_html_path: Path, intro_variant: str = "A") -> None:
    """Bundle procedural score JS + deterministic HUD/End-Card stage JS + embedded metadata into one HTML file."""
    score_js_path = THIS_DIR / "codevideo_score.js"
    stage_js_path = THIS_DIR / "codevideo_stage.js"
    if not score_js_path.is_file() or not stage_js_path.is_file():
        raise FileNotFoundError(
            f"Missing JS runtime modules: {score_js_path.name} ({score_js_path.is_file()}), "
            f"{stage_js_path.name} ({stage_js_path.is_file()})"
        )

    film_ref_html = spec.REPO_ROOT / "data" / "media" / "riemann-research-film.html"
    logo_dots, svgs = extract_brand_sources(film_ref_html)

    vo_b64 = base64.b64encode(stem_info["dry_m4a_path"].read_bytes()).decode("ascii")
    os_lockup_b64 = base64.b64encode(svgs["open-science-lockup-black.svg"]).decode("ascii")
    os_symbol_b64 = base64.b64encode(svgs["open-science-symbol-black.svg"]).decode("ascii")
    aipoch_b64 = base64.b64encode(svgs["aipoch-logo-primary.svg"]).decode("ascii")

    payload = {
        "title": "2026.12.12 热点：一分钟看懂黎曼猜想与 OpenAI 扩展黎曼突破",
        "subtitle": "Code-Driven 4K Classroom · 4.5s Breaking Intro + Procedural Chamber Score + Mobile-First HUD",
        "duration": TOTAL_DURATION_S,
        "introDuration": INTRO_DURATION_S,
        "introVariant": intro_variant,
        "videoDuration": VIDEO_DURATION_S,
        "fps": 24,
        "sampleRate": SAMPLE_RATE,
        "videoSrc": "./riemann-classroom-4k-60s-clean.mp4",
        "voExternalSrc": "./codevideo-assets/js_vo_dry_69p5s.m4a",
        "voBase64Mime": "audio/mp4",
        "voBase64": vo_b64,
        "voiceProfile": stem_info["voiceProfile"],
        "humanListeningApproved": stem_info["humanListeningApproved"],
        "beats": stem_info["beats"],
        "cues": stem_info["cues"],
        "words": stem_info["words"],
        "math": math_data,
        "brand": {
            "logoDots": logo_dots,
            "openScienceLockupDataUri": f"data:image/svg+xml;base64,{os_lockup_b64}",
            "openScienceSymbolDataUri": f"data:image/svg+xml;base64,{os_symbol_b64}",
            "aipochLogoDataUri": f"data:image/svg+xml;base64,{aipoch_b64}",
            "eyebrow": "MADE WITH",
            "leadin": "Open-source, local-first",
            "category": "AI Research Workbench",
            "motto": "Science, Open to All",
            "urlText": "github.com/aipoch/open-science",
            "urlHref": "https://github.com/aipoch/open-science",
            "starsText": "5k+",
        },
        "chapters": [
            {"id": "intro", "t": 0.0, "label": "00 · 2026.12.12 热点片头"},
            {"id": "act1", "t": round(INTRO_DURATION_S, 2), "label": "01 · 素数原子与 1859 临界线"},
            {"id": "act2", "t": round(INTRO_DURATION_S + 12.0, 2), "label": "02 · 零点音符与万亿验证极限"},
            {"id": "act3", "t": round(INTRO_DURATION_S + 24.0, 2), "label": "03 · 2026 突破：>7/8 与扩展黎曼"},
            {"id": "act4", "t": round(INTRO_DURATION_S + 36.0, 2), "label": "04 · 20 万行 Lean 4 与学界审定"},
            {"id": "act5", "t": round(INTRO_DURATION_S + 48.0, 2), "label": "05 · 密码学根基与数学新时代"},
            {"id": "act6", "t": round(INTRO_DURATION_S + 60.0, 2), "label": "06 · Open-Science 品牌尾卡"},
        ],
    }

    score_js = score_js_path.read_text(encoding="utf-8")
    stage_js = stage_js_path.read_text(encoding="utf-8")
    payload_json = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))

    html_doc = f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>黎曼猜想：从 1859 手稿到 2026 形式化突破 · Open-Science Code Video</title>
<style>
  :root {{
    --bg-outer: #080c0c;
    --panel-bg: rgba(14, 21, 20, 0.86);
    --panel-border: rgba(230, 200, 136, 0.22);
    --gold: #e6c888;
    --emerald: #5ed2b2;
    --amber: #de8400;
    --paper: #f7f7f5;
    --ink: #111111;
    --text-main: #f2f5f2;
    --text-dim: #9aa7a2;
  }}
  * {{ box-sizing: border-box; }}
  html, body {{
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    background: var(--bg-outer);
    color: var(--text-main);
    font-family: "PingFang SC", "Hiragino Sans GB", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif;
    overflow: hidden;
    user-select: none;
    -webkit-font-smoothing: antialiased;
  }}
  .app-shell {{
    display: flex;
    flex-direction: column;
    width: 100vw;
    height: 100vh;
    align-items: center;
    justify-content: space-between;
    padding: 12px 18px 14px;
    gap: 10px;
  }}
  .topbar {{
    width: min(100%, calc((100vh - 118px) * 16 / 9));
    max-width: 1720px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 6px 14px;
    border-radius: 10px;
    background: var(--panel-bg);
    border: 1px solid var(--panel-border);
    backdrop-filter: blur(14px);
    font-size: 13px;
  }}
  .topbar-left {{
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }}
  .badge-pill {{
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.05em;
    background: rgba(94, 210, 178, 0.14);
    color: var(--emerald);
    border: 1px solid rgba(94, 210, 178, 0.34);
    white-space: nowrap;
  }}
  .topbar-title {{
    font-weight: 600;
    color: var(--text-main);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }}
  .topbar-right {{
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 12px;
    color: var(--text-dim);
    white-space: nowrap;
  }}
  .stage-wrap {{
    position: relative;
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 100%;
    min-height: 0;
  }}
  .stage {{
    position: relative;
    container-type: inline-size;
    aspect-ratio: 16 / 9;
    width: min(100%, calc((100vh - 118px) * 16 / 9));
    max-width: 1720px;
    max-height: 100%;
    background: #050808;
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 22px 64px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(230, 200, 136, 0.18);
  }}
  #broll-video {{
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    transform-origin: 50% 50%;
    will-change: transform, filter;
    pointer-events: none;
    background: #050808;
  }}
  #hud-canvas {{
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }}
  #subtitle-layer {{
    position: absolute;
    left: 4%;
    right: 4%;
    bottom: 2.3%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    text-align: center;
    pointer-events: none;
    z-index: 4;
    transition: opacity 0.12s linear;
  }}
  .sub-box {{
    padding: 0.72cqw 1.65cqw 0.84cqw;
    border-radius: 0.75cqw;
    background: linear-gradient(180deg, rgba(6, 10, 10, 0.62) 0%, rgba(5, 8, 8, 0.82) 100%);
    border: 1px solid rgba(230, 200, 136, 0.20);
    backdrop-filter: blur(6px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.48);
    max-width: 94%;
  }}
  .sub-cn {{
    font-size: clamp(12px, 2.32cqw, 44px);
    font-weight: 700;
    line-height: 1.32;
    letter-spacing: 0.02em;
    color: rgba(242, 247, 249, 0.88);
    text-shadow: 0 2px 8px rgba(0, 0, 0, 0.94);
    text-wrap: balance;
    white-space: nowrap;
  }}
  @container (max-width: 520px) {{
    .sub-cn {{
      white-space: normal;
      font-size: clamp(11px, 3.0cqw, 15px);
    }}
    .sub-en {{
      display: none;
    }}
  }}
  .sub-cn .spoken {{
    color: #ffffff;
    text-shadow: 0 0 16px rgba(230, 200, 136, 0.35), 0 2px 8px rgba(0, 0, 0, 0.95);
  }}
  .sub-cn .active-word {{
    color: #ffe4a8;
  }}
  .sub-en {{
    margin-top: 0.24cqw;
    font-family: Georgia, "Times New Roman", serif;
    font-style: italic;
    font-size: clamp(9px, 1.24cqw, 24px);
    line-height: 1.26;
    color: #d3e3d8;
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.92);
    text-wrap: balance;
  }}
  #endcard-layer {{
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 6;
    opacity: 0;
    overflow: hidden;
  }}
  #endcard-paper {{
    position: absolute;
    inset: 0;
    background-color: #f7f7f5;
    background-image:
      radial-gradient(ellipse 36% 38% at 50% 49%, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.68) 54%, rgba(255,255,255,0) 100%),
      radial-gradient(circle, rgba(17,17,17,0.145) 1.15px, transparent 1.25px);
    background-size: 100% 100%, 2.0833% 3.7037%;
    background-position: center center, center center;
    box-shadow: inset 0 0 90px rgba(17, 17, 17, 0.05);
  }}
  #endcard-canvas {{
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
  }}
  .endcard-dom {{
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-start;
  }}
  .ec-eyebrow {{
    position: absolute;
    top: 18.0%;
    display: flex;
    align-items: center;
    gap: 0.85cqw;
    font-family: "SF Mono", Menlo, Monaco, Consolas, monospace;
    font-size: clamp(8px, 1.12cqw, 22px);
    font-weight: 600;
    letter-spacing: 0.24em;
    color: #706f69;
    text-transform: uppercase;
    opacity: 0;
    white-space: nowrap;
  }}
  .ec-eyebrow::before,
  .ec-eyebrow::after {{
    content: "";
    display: inline-block;
    width: 2.1cqw;
    height: 1px;
    background: rgba(17, 17, 17, 0.22);
  }}
  .ec-lockup {{
    position: absolute;
    top: 23.6%;
    height: 11.2%;
    width: auto;
    opacity: 0;
  }}
  .ec-positioning {{
    position: absolute;
    top: 39.8%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.42cqw;
    opacity: 0;
    white-space: nowrap;
  }}
  .ec-leadin {{
    font-family: "Helvetica Neue", -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: clamp(10px, 1.88cqw, 36px);
    font-weight: 500;
    letter-spacing: 0.02em;
    color: #55544e;
    line-height: 1.18;
  }}
  .ec-made {{
    font-family: Georgia, "Times New Roman", serif;
    font-size: clamp(15px, 3.82cqw, 73px);
    letter-spacing: -0.015em;
    color: #111111;
    font-weight: 400;
    line-height: 1.10;
  }}
  .ec-pill {{
    position: absolute;
    top: 59.2%;
    display: inline-flex;
    align-items: center;
    padding: 0;
    border-radius: 999px;
    background: #111111;
    color: #ffffff;
    border: 1px solid rgba(17, 17, 17, 0.92);
    box-shadow: 0 10px 26px rgba(17, 17, 17, 0.16);
    opacity: 0;
    pointer-events: auto;
    text-decoration: none;
    white-space: nowrap;
    overflow: hidden;
  }}
  .ec-gh-left {{
    display: inline-flex;
    align-items: center;
    gap: 0.72cqw;
    padding: 0.80cqw 1.55cqw 0.80cqw 1.65cqw;
    font-family: "SF Mono", Menlo, Monaco, Consolas, monospace;
    font-size: clamp(8px, 1.50cqw, 29px);
    font-weight: 500;
    letter-spacing: 0.015em;
    color: #f7f7f5;
  }}
  .ec-gh-icon {{
    width: 1.68cqw;
    height: 1.68cqw;
    min-width: 11px;
    min-height: 11px;
    flex-shrink: 0;
    fill: #ffffff;
  }}
  .ec-gh-stars {{
    display: inline-flex;
    align-items: center;
    gap: 0.42cqw;
    padding: 0.80cqw 1.48cqw 0.80cqw 1.28cqw;
    border-left: 1px solid rgba(255, 255, 255, 0.18);
    background: rgba(236, 178, 38, 0.14);
    font-family: "SF Mono", Menlo, Monaco, Consolas, monospace;
    font-size: clamp(8px, 1.50cqw, 29px);
    font-weight: 700;
    letter-spacing: 0.02em;
    color: #ffe39b;
  }}
  .ec-star-icon {{
    width: 1.38cqw;
    height: 1.38cqw;
    min-width: 9px;
    min-height: 9px;
    flex-shrink: 0;
    fill: #ecb226;
  }}
  .ec-footer-row {{
    position: absolute;
    top: 74.2%;
    display: flex;
    align-items: center;
    gap: 1.35cqw;
    opacity: 0;
    white-space: nowrap;
  }}
  .ec-aipoch {{
    height: 2.42cqw;
    min-height: 14px;
    width: auto;
    display: block;
  }}
  .ec-footer-div {{
    width: 1px;
    height: 1.75cqw;
    min-height: 10px;
    background: rgba(17, 17, 17, 0.22);
    display: inline-block;
  }}
  .ec-motto-wrap {{
    display: inline-flex;
    align-items: center;
    gap: 0.58cqw;
  }}
  .ec-sq {{
    width: 0.52cqw;
    height: 0.52cqw;
    min-width: 4px;
    min-height: 4px;
    background: #ecb226;
    display: inline-block;
  }}
  .ec-motto {{
    font-family: "Helvetica Neue", -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: clamp(8px, 1.48cqw, 28px);
    letter-spacing: 0.025em;
    color: #5c5b56;
    font-weight: 500;
  }}
  .stage-play-overlay {{
    position: absolute;
    inset: 0;
    display: flex;
    align-items: flex-end;
    justify-content: flex-end;
    padding: 2.0cqw 2.4cqw;
    background: transparent;
    z-index: 8;
    cursor: pointer;
    transition: opacity 0.22s ease;
  }}
  .stage-play-overlay.hidden {{
    opacity: 0;
    pointer-events: none;
  }}
  .big-play-btn {{
    display: flex;
    align-items: center;
    gap: 0.65cqw;
    padding: 0.68cqw 1.45cqw;
    border-radius: 999px;
    background: rgba(10, 18, 17, 0.84);
    border: 1.5px solid rgba(232, 208, 152, 0.68);
    color: #fff3d4;
    font-size: clamp(12px, 1.18cqw, 22px);
    font-weight: 650;
    letter-spacing: 0.04em;
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
    backdrop-filter: blur(10px);
    transition: transform 0.16s ease, background 0.16s ease;
  }}
  .stage-play-overlay:hover .big-play-btn {{
    background: rgba(20, 34, 31, 0.92);
    transform: translateY(-1px);
  }}
  .controls-bar {{
    width: min(100%, calc((100vh - 118px) * 16 / 9));
    max-width: 1720px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 8px 14px 10px;
    border-radius: 10px;
    background: var(--panel-bg);
    border: 1px solid var(--panel-border);
    backdrop-filter: blur(14px);
  }}
  .timeline-row {{
    position: relative;
    display: flex;
    align-items: center;
    gap: 10px;
  }}
  #scrubber {{
    flex: 1;
    accent-color: var(--gold);
    cursor: pointer;
    height: 5px;
  }}
  .ctrl-row {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    font-size: 12.5px;
  }}
  .ctrl-group {{
    display: flex;
    align-items: center;
    gap: 8px;
  }}
  button.ctrl-btn, select.ctrl-select {{
    background: rgba(255, 255, 255, 0.06);
    color: var(--text-main);
    border: 1px solid rgba(230, 200, 136, 0.25);
    border-radius: 7px;
    padding: 4px 10px;
    font-size: 12px;
    font-family: inherit;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;
  }}
  button.ctrl-btn:hover, select.ctrl-select:hover {{
    background: rgba(230, 200, 136, 0.16);
    border-color: rgba(230, 200, 136, 0.5);
  }}
  button.ctrl-btn.primary {{
    background: rgba(230, 200, 136, 0.2);
    border-color: rgba(230, 200, 136, 0.55);
    color: #fff5dd;
    font-weight: 600;
  }}
  .timecode {{
    font-family: "SF Mono", Menlo, Monaco, Consolas, monospace;
    font-size: 12px;
    color: var(--gold);
    min-width: 104px;
  }}
  .bgm-slider {{
    width: 78px;
    accent-color: var(--emerald);
    cursor: pointer;
  }}
  /* Pure render/capture mode (?render=1 or body.render): stage fills 100% viewport with zero player chrome */
  body.render .topbar,
  body.render .controls-bar,
  body.render .stage-play-overlay {{
    display: none !important;
  }}
  body.render #subtitle-layer {{
    transition: none !important;
  }}
  body.render .app-shell {{
    padding: 0;
    gap: 0;
  }}
  body.render .stage {{
    width: 100vw;
    height: 100vh;
    max-width: none;
    max-height: none;
    border-radius: 0;
    box-shadow: none;
  }}
  /* Transparent RGBA overlay-only export mode (?render=1&overlay=1) for lossless native-4K FFmpeg compositing */
  html.overlay-only,
  body.overlay-only,
  body.overlay-only .stage {{
    background: transparent !important;
  }}
  body.overlay-only #broll-video {{
    display: none !important;
  }}
</style>
</head>
<body>
<div class="app-shell">
  <header class="topbar">
    <div class="topbar-left">
      <span class="badge-pill">CODE VIDEO · 4K 69.5s</span>
      <span class="topbar-title">2026.12.12 热点：一分钟看懂黎曼猜想与 OpenAI 扩展黎曼突破</span>
    </div>
    <div class="topbar-right">
      <span id="synth-status">正在合成 48kHz 室内乐程序化配乐…</span>
      <span>|</span>
      <span id="chapter-indicator">00 · 2026.12.12 热点片头</span>
    </div>
  </header>

  <main class="stage-wrap">
    <div class="stage" id="stage">
      <video id="broll-video" src="./riemann-classroom-4k-60s-clean.mp4" muted playsinline preload="auto"></video>
      <canvas id="hud-canvas" width="1920" height="1080"></canvas>

      <div id="subtitle-layer">
        <div class="sub-box" id="sub-box" style="display:none;">
          <div class="sub-cn" id="sub-cn"></div>
          <div class="sub-en" id="sub-en"></div>
        </div>
      </div>

      <div id="endcard-layer">
        <div id="endcard-paper"></div>
        <canvas id="endcard-canvas" width="1920" height="1080"></canvas>
        <div class="endcard-dom">
          <div id="ec-eyebrow" class="ec-eyebrow">MADE WITH</div>
          <img id="ec-lockup" class="ec-lockup" alt="Open-Science" />
          <div id="ec-positioning" class="ec-positioning">
            <div id="ec-leadin" class="ec-leadin">Open-source, local-first</div>
            <div id="ec-made" class="ec-made">AI Research Workbench</div>
          </div>
          <a id="ec-pill" class="ec-pill" href="https://github.com/aipoch/open-science" target="_blank" rel="noopener">
            <span class="ec-gh-left">
              <svg class="ec-gh-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>
              <span id="ec-url-text">github.com/aipoch/open-science</span>
            </span>
            <span class="ec-gh-stars">
              <svg class="ec-star-icon" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z"/></svg>
              <span id="ec-stars-text">5k+</span>
            </span>
          </a>
          <div id="ec-footer-row" class="ec-footer-row">
            <img id="ec-aipoch" class="ec-aipoch" alt="AIPOCH" />
            <span class="ec-footer-div"></span>
            <span class="ec-motto-wrap">
              <span class="ec-sq"></span>
              <span id="ec-motto" class="ec-motto">Science, Open to All</span>
            </span>
          </div>
        </div>
      </div>

      <div class="stage-play-overlay" id="play-overlay">
        <div class="big-play-btn">
          <span>▶</span>
          <span id="overlay-label">播放影片</span>
        </div>
      </div>
    </div>
  </main>

  <footer class="controls-bar">
    <div class="timeline-row">
      <input type="range" id="scrubber" min="0" max="69.5" step="0.02" value="0" />
    </div>
    <div class="ctrl-row">
      <div class="ctrl-group">
        <button class="ctrl-btn primary" id="btn-play">▶ 播放</button>
        <button class="ctrl-btn" id="btn-restart">↺ 重播</button>
        <span class="timecode" id="timecode">00.0s / 69.5s</span>
        <select class="ctrl-select" id="chapter-select" title="章节跳转"></select>
      </div>
      <div class="ctrl-group">
        <label for="audio-mode" style="color:var(--text-dim);">音轨:</label>
        <select class="ctrl-select" id="audio-mode">
          <option value="mix" selected>人声 + 程序化配乐</option>
          <option value="bgm">仅听程序化配乐 (Solo)</option>
          <option value="vo">仅听 JS 口播 (Dry)</option>
        </select>
        <label for="bgm-gain" style="color:var(--text-dim);">配乐音量:</label>
        <input type="range" class="bgm-slider" id="bgm-gain" min="0" max="1.8" step="0.05" value="1.05" />
        <button class="ctrl-btn" id="btn-hud">HUD: 开</button>
        <button class="ctrl-btn" id="btn-dl-bgm" title="导出纯代码实时合成的 48kHz 立体声科普配乐 WAV">⬇ 配乐 WAV</button>
        <button class="ctrl-btn" id="btn-fs">⛶ 全屏</button>
      </div>
    </div>
  </footer>
</div>

<script>
window.__CODEVIDEO_DATA = {payload_json};
</script>
<script>
{score_js}
</script>
<script>
{stage_js}
</script>
</body>
</html>
"""
    out_html_path.parent.mkdir(parents=True, exist_ok=True)
    out_html_path.write_text(html_doc, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Build clean dry JS voiceover stems and pure-code HTML video stage.")
    parser.add_argument(
        "--stems-only",
        action="store_true",
        help="Only build and verify the 65s dry JS voiceover stems and timing manifest.",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=spec.REPO_ROOT / ".local" / "deliverables",
        help="Deliverables output directory (default: .local/deliverables).",
    )
    parser.add_argument(
        "--intro-variant",
        choices=["A", "B"],
        default="A",
        help="A = chamber breaking-news intro (riemann-classroom-codevideo.html); "
        "B = 'Zero Ignition' kinetic trailer intro (riemann-classroom-codevideo-introB.html).",
    )
    args = parser.parse_args()

    out_dir: Path = args.out_dir.resolve()
    assets_dir = out_dir / "codevideo-assets"

    print("[1/3] Building 65.000s dry JS voiceover stem (zero BGM) & extracting Whisper word timestamps ...")
    stem_info = build_dry_js_voiceover_stem(assets_dir)
    print(
        f"  Dry WAV: {stem_info['dry_wav_path'].name} | Dry M4A: {stem_info['dry_m4a_path'].name} "
        f"({stem_info['dry_m4a_bytes'] / 1024:.1f} KB) | EBU R128: {', '.join(stem_info['ebur128'])} | "
        f"Words: {len(stem_info['words'])}"
    )

    print("[2/3] Loading read-only mathematical series from data/legacy-classroom/results/ ...")
    math_data = load_math_overlay_series()
    print(
        f"  Primes<=60 rows: {len(math_data['primesUpTo60'])} | "
        f"Zeros: {len(math_data['zeros24'])} | Hardy Z samples: {len(math_data['hardyZ'])}"
    )

    manifest_out = assets_dir / "codevideo_manifest.json"
    manifest_payload = {
        "dryWav": stem_info["dry_wav_path"].name,
        "dryWavSha256": stem_info["dry_wav_sha256"],
        "dryM4a": stem_info["dry_m4a_path"].name,
        "dryM4aSha256": stem_info["dry_m4a_sha256"],
        "dryM4aBytes": stem_info["dry_m4a_bytes"],
        "ebur128": stem_info["ebur128"],
        "voiceProfile": stem_info["voiceProfile"],
        "humanListeningApproved": stem_info["humanListeningApproved"],
        "wordCount": len(stem_info["words"]),
        "cueCount": len(stem_info["cues"]),
    }
    manifest_out.write_text(json.dumps(manifest_payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    if args.stems_only:
        print(f"SUCCESS (--stems-only): Wrote stems & manifest to {assets_dir}")
        return

    out_name = "riemann-classroom-codevideo.html" if args.intro_variant == "A" else "riemann-classroom-codevideo-introB.html"
    out_html = out_dir / out_name
    print(f"[3/3] Bundling pure-code procedural score + Style-A HUD stage (intro {args.intro_variant}) -> {out_html} ...")
    assemble_html(stem_info, math_data, out_html, intro_variant=args.intro_variant)
    size_mb = out_html.stat().st_size / (1024 * 1024)
    print(f"SUCCESS: Built {out_html} ({size_mb:.2f} MB)")


if __name__ == "__main__":
    main()
