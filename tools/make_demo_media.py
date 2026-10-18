"""Generate synthetic angiogram-like cines + a still so the pipeline can be tried
without patient data:  python tools/make_demo_media.py cases/example_case/media"""

import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

S, FPS, SECS = 512, 15, 4


def frame(fill: float, seed: int) -> Image.Image:
    rng = np.random.default_rng(seed)
    base = (170 + rng.normal(0, 6, (S, S))).clip(0, 255).astype(np.uint8)
    img = Image.fromarray(base, "L")
    d = ImageDraw.Draw(img)
    # crude coronary tree that opacifies proportionally to `fill`
    pts = [(250, 60), (230, 160), (260, 260), (220, 360), (240, 470)]
    n = max(2, int(len(pts) * fill) + 1)
    if fill > 0.05:
        d.line(pts[:n], fill=int(170 - 120 * fill), width=14)
        d.line([(230, 160), (120, 230), (90, 330)][: max(2, n - 1)], fill=int(170 - 110 * fill), width=8)
    d.text((8, 8), "PATIENT NAME  ID 1234567", fill=255)   # fake burned-in PHI
    d.text((S - 150, 8), "18-OCT-2026", fill=255)
    return img


def cine(path: Path, seed: int) -> None:
    n = FPS * SECS
    proc = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "gray",
                             "-s", f"{S}x{S}", "-r", str(FPS), "-i", "-", "-c:v", "mjpeg", "-q:v", "3",
                             str(path)], stdin=subprocess.PIPE)
    for i in range(n):
        t = i / n
        fill = max(0.0, min(1.0, (t - 0.15) * 3)) * (1 - max(0.0, t - 0.7) * 3)
        proc.stdin.write(frame(fill, seed + i).tobytes())
    proc.stdin.close()
    proc.wait()


if __name__ == "__main__":
    out = Path(sys.argv[1] if len(sys.argv) > 1 else "cases/example_case/media")
    out.mkdir(parents=True, exist_ok=True)
    for k, name in enumerate(["01_dual_injection", "02_antegrade_wire", "03_retrograde_septal", "05_final"]):
        cine(out / f"{name}.avi", k * 1000)
    frame(1.0, 7).convert("RGB").save(out / "04_ivus.jpg", quality=90)
    print(f"demo media written to {out}")
