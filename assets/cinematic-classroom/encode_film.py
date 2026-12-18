"""Master 4K 24fps MP4 encoder and muxer for the 60s Riemann Hypothesis single-take film.

Validates that all 1,440 4K frames (`3840x2160`) and the `60.000s` `48kHz` stereo audio master
exist on disk, then encodes two cinema-grade deliverables under `.local/deliverables/`:
  1. `riemann-classroom-4k-60s.mp4`       (4K H.264 High@L5.1 + burned-in bilingual ASS subtitles)
  2. `riemann-classroom-4k-60s-clean.mp4` (4K H.264 High@L5.1 textless picture + soft SRT track)
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import spec


def find_tool(name: str, fallback: str) -> str:
    found = shutil.which(name)
    if found:
        return found
    if Path(fallback).exists():
        return fallback
    raise FileNotFoundError(f"Required binary '{name}' not found in PATH or {fallback}")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def probe_media(ffprobe_bin: str, path: Path) -> dict:
    cmd = [
        ffprobe_bin,
        "-v",
        "error",
        "-show_format",
        "-show_streams",
        "-of",
        "json",
        str(path),
    ]
    out = subprocess.check_output(cmd, text=True)
    return json.loads(out)


def verify_frame_sequence(frames_dir: Path, total_frames: int) -> str:
    ext = ".jpg"
    if not (frames_dir / "frame_0001.jpg").exists() and (frames_dir / "frame_0001.png").exists():
        ext = ".png"

    missing: list[int] = []
    for idx in range(1, total_frames + 1):
        fp = frames_dir / f"frame_{idx:04d}{ext}"
        min_bytes = 500 if total_frames < 300 else 10_000
        if not fp.exists() or fp.stat().st_size < min_bytes:
            missing.append(idx)

    if missing:
        preview = ", ".join(str(m) for m in missing[:15])
        raise RuntimeError(f"Missing or incomplete {len(missing)}/{total_frames} frames (first: {preview})")
    return ext


def main() -> int:
    parser = argparse.ArgumentParser(description="Encode 60s/65s 4K Riemann Hypothesis single-take MP4 deliverables.")
    parser.add_argument("--frames-dir", type=Path, default=spec.FRAMES_DIR)
    parser.add_argument("--audio-dir", type=Path, default=spec.AUDIO_DIR)
    parser.add_argument("--output-dir", type=Path, default=spec.DELIVERABLE_DIR)
    parser.add_argument("--outro-dir", type=Path, default=spec.WORK_DIR / "outro")
    parser.add_argument("--with-outro", action="store_true", help="Append the 5s brand outro -> 65s 4K deliverables.")
    parser.add_argument("--crf", type=int, default=15, help="libx264 CRF quality (default 15 for cinema 4K).")
    parser.add_argument("--preset", type=str, default="slow", help="libx264 preset (default slow).")
    args = parser.parse_args()

    ffmpeg_bin = find_tool("ffmpeg", os.environ.get("FFMPEG_BIN", "/opt/homebrew/bin/ffmpeg"))
    ffprobe_bin = find_tool("ffprobe", os.environ.get("FFPROBE_BIN", "/opt/homebrew/bin/ffprobe"))

    frames_dir = args.frames_dir.resolve()
    ass_path = (args.audio_dir / "subtitles_bilingual.ass").resolve()
    srt_path = (args.audio_dir / "subtitles_cn.srt").resolve()
    out_dir = args.output_dir.resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    ext = verify_frame_sequence(frames_dir, spec.TOTAL_FRAMES)
    input_pattern = str(frames_dir / f"frame_%04d{ext}")

    if args.with_outro:
        outro_dir = args.outro_dir.resolve()
        outro_frames_dir = outro_dir / "frames"
        outro_frames_count = 120
        outro_ext = verify_frame_sequence(outro_frames_dir, outro_frames_count)
        outro_pattern = str(outro_frames_dir / f"frame_%04d{outro_ext}")
        audio_wav = (outro_dir / "audio_master_65s.wav").resolve()
        total_seconds = spec.DURATION_SECONDS + 5.0
        expected_frames = spec.TOTAL_FRAMES + outro_frames_count
        clean_mp4 = out_dir / "riemann-classroom-4k-65s-clean.mp4"
        subtitled_mp4 = out_dir / "riemann-classroom-4k-65s.mp4"
        manifest_path = out_dir / "riemann-classroom-4k-65s.manifest.json"
        print(f"[encode_film] Verified {spec.TOTAL_FRAMES} main + {outro_frames_count} outro frames.")
    else:
        audio_wav = (args.audio_dir / "audio_master.wav").resolve()
        total_seconds = float(spec.DURATION_SECONDS)
        expected_frames = spec.TOTAL_FRAMES
        clean_mp4 = out_dir / "riemann-classroom-4k-60s-clean.mp4"
        subtitled_mp4 = out_dir / "riemann-classroom-4k-60s.mp4"
        manifest_path = out_dir / "riemann-classroom-4k-60s.manifest.json"
        print(f"[encode_film] Verified all {spec.TOTAL_FRAMES} frames ({ext}) in {frames_dir}")

    if not audio_wav.exists():
        raise FileNotFoundError(f"Audio master not found: {audio_wav}")
    if not ass_path.exists():
        raise FileNotFoundError(f"Bilingual ASS subtitles not found: {ass_path}")

    # 1. Clean 4K Master (with optional soft SRT subtitle track)
    clean_cmd = [
        ffmpeg_bin,
        "-y",
        "-hide_banner",
        "-framerate",
        str(spec.FPS),
        "-i",
        input_pattern,
    ]
    if args.with_outro:
        clean_cmd += ["-framerate", str(spec.FPS), "-i", outro_pattern]
        a_idx = 2
        clean_cmd += ["-i", str(audio_wav)]
        if srt_path.exists():
            s_idx = 3
            clean_cmd += ["-i", str(srt_path)]
        clean_cmd += [
            "-filter_complex",
            "[0:v]setsar=1,format=yuv420p[v0];[1:v]setsar=1,format=yuv420p[v1];[v0][v1]concat=n=2:v=1:a=0[vout]",
            "-map",
            "[vout]",
            "-map",
            f"{a_idx}:a:0",
        ]
        if srt_path.exists():
            clean_cmd += ["-map", f"{s_idx}:0", "-c:s", "mov_text", "-metadata:s:s:0", "language=zho"]
    else:
        clean_cmd += ["-i", str(audio_wav)]
        if srt_path.exists():
            clean_cmd += ["-i", str(srt_path)]
        clean_cmd += ["-map", "0:v:0", "-map", "1:a:0"]
        if srt_path.exists():
            clean_cmd += ["-map", "2:0", "-c:s", "mov_text", "-metadata:s:s:0", "language=zho"]

    clean_cmd += [
        "-c:v",
        "libx264",
        "-preset",
        args.preset,
        "-crf",
        str(args.crf),
        "-pix_fmt",
        "yuv420p",
        "-profile:v",
        "high",
        "-level:v",
        "5.1",
        "-r",
        str(spec.FPS),
        "-c:a",
        "aac",
        "-b:a",
        "320k",
        "-ar",
        "48000",
        "-t",
        f"{total_seconds:.3f}",
        "-movflags",
        "+faststart",
        str(clean_mp4),
    ]
    print("[encode_film] Encoding clean 4K master ->", clean_mp4)
    subprocess.run(clean_cmd, check=True)

    # 2. Subtitled 4K Master (burned-in 4K bilingual cinema ASS subtitles)
    # Use relative path from repo root so libass filter argument needs no colon escaping.
    rel_ass = ass_path.relative_to(spec.REPO_ROOT).as_posix()
    sub_cmd = [
        ffmpeg_bin,
        "-y",
        "-hide_banner",
        "-framerate",
        str(spec.FPS),
        "-i",
        input_pattern,
    ]
    if args.with_outro:
        sub_cmd += [
            "-framerate",
            str(spec.FPS),
            "-i",
            outro_pattern,
            "-i",
            str(audio_wav),
            "-filter_complex",
            f"[0:v]ass={rel_ass},setsar=1,format=yuv420p[v0];[1:v]setsar=1,format=yuv420p[v1];[v0][v1]concat=n=2:v=1:a=0[vout]",
            "-map",
            "[vout]",
            "-map",
            "2:a:0",
        ]
    else:
        sub_cmd += [
            "-i",
            str(audio_wav),
            "-vf",
            f"ass={rel_ass}",
        ]
    sub_cmd += [
        "-c:v",
        "libx264",
        "-preset",
        args.preset,
        "-crf",
        str(args.crf),
        "-pix_fmt",
        "yuv420p",
        "-profile:v",
        "high",
        "-level:v",
        "5.1",
        "-r",
        str(spec.FPS),
        "-c:a",
        "aac",
        "-b:a",
        "320k",
        "-ar",
        "48000",
        "-t",
        f"{total_seconds:.3f}",
        "-movflags",
        "+faststart",
        str(subtitled_mp4),
    ]
    print("[encode_film] Encoding bilingual-subtitled 4K master ->", subtitled_mp4)
    subprocess.run(sub_cmd, cwd=str(spec.REPO_ROOT), check=True)

    manifest = {}
    for label, path in [("subtitled_4k_master", subtitled_mp4), ("clean_4k_master", clean_mp4)]:
        info = probe_media(ffprobe_bin, path)
        v_stream = next(s for s in info["streams"] if s["codec_type"] == "video")
        a_stream = next(s for s in info["streams"] if s["codec_type"] == "audio")
        manifest[label] = {
            "path": str(path),
            "bytes": path.stat().st_size,
            "sha256": sha256_file(path),
            "width": int(v_stream["width"]),
            "height": int(v_stream["height"]),
            "fps": v_stream["r_frame_rate"],
            "nb_frames": int(v_stream.get("nb_frames", expected_frames)),
            "duration_seconds": float(info["format"]["duration"]),
            "video_codec": v_stream["codec_name"],
            "audio_codec": a_stream["codec_name"],
            "sample_rate": int(a_stream["sample_rate"]),
            "channels": int(a_stream["channels"]),
        }

    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("[encode_film] Wrote deliverable manifest ->", manifest_path)
    print(json.dumps(manifest, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
