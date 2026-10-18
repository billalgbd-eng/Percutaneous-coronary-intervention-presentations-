"""Media handling: discovery, de-identification, transcoding and key-frame selection.

Everything here shells out to ffmpeg/ffprobe so that any cine format the cath lab
exports (MJPEG AVI, uncompressed AVI, H.264 MP4, WMV ...) ends up as a PowerPoint
compatible H.264 MP4 with burned-in patient identifiers boxed out.
"""

from __future__ import annotations

import json
import subprocess
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

VIDEO_EXT = {".avi", ".mp4", ".mov", ".wmv", ".mpg", ".mpeg", ".m4v", ".mkv"}
IMAGE_EXT = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff"}

# Analysis resolution for key-frame scoring (small = fast).
_ANALYSIS_SIZE = 128


@dataclass
class MediaItem:
    id: str                      # stable short id, e.g. "m03"
    source: Path                 # original file
    kind: str                    # "video" | "image"
    caption: str = ""            # operator's own caption from case.yaml
    phase: str = ""              # e.g. "Baseline", "Wiring", "Final result"
    output: Path | None = None   # processed file (mp4 / jpg)
    poster: Path | None = None   # key frame jpg (videos) or the image itself
    width: int = 0
    height: int = 0
    duration: float = 0.0
    fps: float = 0.0
    extra_stills: list[Path] = field(default_factory=list)


def run(cmd: list[str]) -> str:
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"{cmd[0]} failed:\n{proc.stderr[-2000:]}")
    return proc.stdout


def probe(path: Path) -> tuple[int, int, float, float]:
    out = run([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate:format=duration",
        "-of", "json", str(path),
    ])
    info = json.loads(out)
    st = info["streams"][0]
    num, den = (st.get("r_frame_rate") or "15/1").split("/")
    fps = float(num) / float(den) if float(den) else 15.0
    duration = float(info.get("format", {}).get("duration") or 0.0)
    return int(st["width"]), int(st["height"]), duration, fps


def discover(media_dir: Path) -> list[Path]:
    files = [p for p in media_dir.iterdir()
             if p.is_file() and p.suffix.lower() in VIDEO_EXT | IMAGE_EXT
             and not p.name.startswith(".")]
    return sorted(files, key=lambda p: p.name.lower())


def _drawbox_filter(redact: list[list[float]]) -> str:
    """ffmpeg drawbox chain; boxes are [x, y, w, h] as fractions of the frame."""
    parts = [f"drawbox=x=iw*{x}:y=ih*{y}:w=iw*{w}:h=ih*{h}:color=black:t=fill"
             for x, y, w, h in redact]
    return ",".join(parts)


def redact_image(img: Image.Image, redact: list[list[float]]) -> Image.Image:
    if not redact:
        return img
    img = img.copy()
    d = ImageDraw.Draw(img)
    W, H = img.size
    for x, y, w, h in redact:
        d.rectangle([x * W, y * H, (x + w) * W, (y + h) * H], fill="black")
    return img


def transcode_video(src: Path, dst: Path, redact: list[list[float]],
                    start: float | None, end: float | None, max_height: int) -> None:
    """Re-encode to H.264/yuv420p MP4 (plays in PowerPoint on Windows and Mac).

    Metadata is stripped (-map_metadata -1) and redaction boxes burned in.
    """
    vf = [f"scale=-2:'min({max_height},ih)':flags=lanczos"]
    if redact:
        vf.insert(0, _drawbox_filter(redact))
    vf.append("pad=ceil(iw/2)*2:ceil(ih/2)*2")
    cmd = ["ffmpeg", "-y", "-loglevel", "error"]
    if start is not None:
        cmd += ["-ss", str(start)]
    if end is not None:
        cmd += ["-to", str(end)]
    cmd += ["-i", str(src), "-an", "-map_metadata", "-1",
            "-vf", ",".join(vf),
            "-c:v", "libx264", "-preset", "medium", "-crf", "18",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(dst)]
    run(cmd)


def _gray_frames(path: Path, fps_sample: float) -> np.ndarray:
    """Decode the clip to small grayscale frames: array (n, S, S) uint8."""
    s = _ANALYSIS_SIZE
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path),
         "-vf", f"fps={fps_sample},scale={s}:{s},format=gray",
         "-f", "rawvideo", "-"],
        capture_output=True, check=True).stdout
    n = len(raw) // (s * s)
    return np.frombuffer(raw[: n * s * s], dtype=np.uint8).reshape(n, s, s)


def peak_opacification_time(path: Path, inverted: bool = False,
                            fps_sample: float = 10.0) -> float:
    """Time (s) of the frame with maximal contrast opacification.

    First principles: iodinated contrast attenuates X-rays, so on a standard
    (non-inverted) angiogram the vessels are dark. The frame with peak
    opacification therefore has the lowest mean brightness *relative to the
    pre-injection baseline*, in the central field (edges hold collimator
    shutters and text overlays). We also reward local contrast (std-dev) so a
    frame darkened by table pan/over-exposure change is not preferred over a
    well-filled tree.
    """
    frames = _gray_frames(path, fps_sample).astype(np.float32)
    if len(frames) == 0:
        return 0.0
    if inverted:
        frames = 255.0 - frames
    s = _ANALYSIS_SIZE
    c = frames[:, s // 5: 4 * s // 5, s // 5: 4 * s // 5]
    baseline = c[: max(1, len(c) // 10)].mean(axis=0)
    darkening = (baseline - c).clip(min=0).mean(axis=(1, 2))
    texture = c.std(axis=(1, 2))
    score = darkening + 0.25 * (texture - texture.mean())
    # light temporal smoothing so a single noisy frame does not win
    if len(score) >= 3:
        score = np.convolve(score, np.ones(3) / 3, mode="same")
    return float(np.argmax(score)) / fps_sample


def grab_frame(video: Path, t: float, dst: Path, duration: float = 0.0, fps: float = 15.0) -> None:
    if duration:
        t = max(0.0, min(t, duration - 1.5 / max(fps, 1.0)))  # past the end -> last frame
    run(["ffmpeg", "-y", "-loglevel", "error", "-ss", f"{t:.3f}", "-i", str(video),
         "-frames:v", "1", "-q:v", "2", str(dst)])
    if not dst.exists():
        raise RuntimeError(f"could not extract a frame at {t:.2f}s from {video.name}")


def process_image(src: Path, dst: Path, redact: list[list[float]], max_height: int) -> tuple[int, int]:
    img = Image.open(src)
    img = img.convert("L" if img.mode in ("L", "I;16", "I") else "RGB")
    img = redact_image(img, redact)
    if img.height > max_height:
        img = img.resize((round(img.width * max_height / img.height), max_height), Image.LANCZOS)
    img.save(dst, "JPEG", quality=92)  # re-save drops EXIF / embedded metadata
    return img.size


def process_case_media(items: list[MediaItem], work: Path, redact: list[list[float]],
                       clip_opts: dict[str, dict], inverted: bool, max_height: int,
                       log=print) -> None:
    work.mkdir(parents=True, exist_ok=True)
    for it in items:
        opts = clip_opts.get(it.source.name, {})
        box = opts.get("redact", redact)
        if it.kind == "video":
            it.output = work / f"{it.id}.mp4"
            log(f"  [video] {it.source.name} -> {it.output.name}")
            transcode_video(it.source, it.output, box, opts.get("start"), opts.get("end"), max_height)
            it.width, it.height, it.duration, it.fps = probe(it.output)
            t = opts.get("key_frame")
            if t is None:
                t = peak_opacification_time(it.output, inverted=opts.get("inverted", inverted))
            it.poster = work / f"{it.id}_key.jpg"
            grab_frame(it.output, t, it.poster, it.duration, it.fps)
            for i, ts in enumerate(opts.get("stills", [])):
                p = work / f"{it.id}_still{i + 1}.jpg"
                if float(ts) > it.duration:
                    log(f"    note: still at {ts}s is beyond the {it.duration:.1f}s clip; using last frame")
                grab_frame(it.output, float(ts), p, it.duration, it.fps)
                it.extra_stills.append(p)
        else:
            it.output = work / f"{it.id}.jpg"
            log(f"  [still] {it.source.name} -> {it.output.name}")
            it.width, it.height = process_image(it.source, it.output, box, max_height)
            it.poster = it.output
