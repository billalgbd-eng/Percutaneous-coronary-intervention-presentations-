"""Command line entry point.

    python -m pcideck build cases/2026-10-18_RCA_CTO
    python -m pcideck daily inbox/            # every case folder without a deck yet
    python -m pcideck new cases/2026-10-19_LMS_bifurcation
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from datetime import date
from pathlib import Path

import yaml

from .builder import DeckBuilder
from .media import IMAGE_EXT, MediaItem, discover, process_case_media
from .narrative import build_narrative

TEMPLATE = Path(__file__).resolve().parent.parent / "cases" / "example_case" / "case.yaml"


def load_case(case_dir: Path) -> dict:
    f = case_dir / "case.yaml"
    if not f.exists():
        raise SystemExit(f"{f} not found. Create one with: python -m pcideck new {case_dir}")
    return yaml.safe_load(f.read_text()) or {}


def collect_items(case_dir: Path, case: dict) -> list[MediaItem]:
    media_dir = case_dir / "media"
    if not media_dir.is_dir():
        raise SystemExit(f"{media_dir} not found - put the AVI/MP4/JPEG exports there.")
    files = discover(media_dir)
    clips = {c["file"]: c for c in case.get("clips", []) if "file" in c}
    # Order: as listed under clips:, then any unlisted files by filename.
    listed = [media_dir / name for name in clips if (media_dir / name).exists()]
    for name in clips:
        if not (media_dir / name).exists():
            print(f"  warning: clip '{name}' listed in case.yaml but not in media/")
    ordered = listed + [p for p in files if p.name not in clips]
    items = []
    for i, p in enumerate(ordered, 1):
        c = clips.get(p.name, {})
        if c.get("skip"):
            continue
        items.append(MediaItem(
            id=f"m{i:02d}", source=p,
            kind="image" if p.suffix.lower() in IMAGE_EXT else "video",
            caption=c.get("caption", ""), phase=c.get("phase", "")))
    if not items:
        raise SystemExit(f"No media found in {media_dir}")
    return items


def build(case_dir: Path, use_ai: bool = True, autoplay: bool = True, out: Path | None = None) -> Path:
    case_dir = case_dir.resolve()
    print(f"== {case_dir.name}")
    case = load_case(case_dir)
    redact = case.get("redact", [])
    if not redact and not case.get("media_already_anonymised", False):
        print("  WARNING: no 'redact' boxes in case.yaml and 'media_already_anonymised' is not true.\n"
              "           Burned-in patient identifiers will appear in the deck.")
    items = collect_items(case_dir, case)
    clip_opts = {c["file"]: c for c in case.get("clips", []) if "file" in c}

    work = case_dir / "build"
    process_case_media(items, work / "media", redact, clip_opts,
                       inverted=case.get("inverted_display", False),
                       max_height=int(case.get("max_video_height", 1024)))

    narrative, source = build_narrative(case, items, use_ai)
    (work / "narrative.json").write_text(json.dumps(narrative, indent=2, ensure_ascii=False))

    by_id = {it.id: it for it in items}
    meta = " · ".join(str(x) for x in (case.get("presenter"), case.get("date")) if x)
    deck = DeckBuilder(autoplay=autoplay, footer=case.get("footer", "For educational use · de-identified"))
    deck.title(narrative["deck_title"], narrative.get("subtitle", ""), meta)
    if narrative.get("case_summary"):
        deck.bullets("The case", narrative["case_summary"], "presentation")
    for s in narrative["slides"]:
        it = by_id[s["media_id"]]
        deck.media(it, s["title"], s.get("bullets", []), s.get("speaker_notes", ""))
        if it.extra_stills:
            deck.stills_strip(it, s["title"] + " - key frames")
    if narrative.get("learning_points"):
        deck.learning_points(narrative["learning_points"])
    for q in narrative.get("quiz", [])[:3]:
        if q.get("options"):
            deck.quiz(q)

    out = out or case_dir / f"{case_dir.name}.pptx"
    deck.save(out)
    print(f"  narrative: {source}")
    for flag in narrative.get("reviewer_flags", []):
        print(f"  REVIEW: {flag}")
    print(f"  -> {out}")
    return out


def cmd_new(case_dir: Path) -> None:
    (case_dir / "media").mkdir(parents=True, exist_ok=True)
    dst = case_dir / "case.yaml"
    if dst.exists():
        raise SystemExit(f"{dst} already exists")
    text = TEMPLATE.read_text().replace("2026-10-18", date.today().isoformat())
    dst.write_text(text)
    print(f"Created {dst}. Drop the cines and stills into {case_dir / 'media'} and edit case.yaml.")


def cmd_daily(inbox: Path, use_ai: bool, autoplay: bool, force: bool) -> None:
    built, failed = [], []
    for d in sorted(p for p in inbox.iterdir() if (p / "case.yaml").exists()):
        if not force and (d / f"{d.name}.pptx").exists():
            continue
        try:
            built.append(build(d, use_ai, autoplay))
        except Exception as e:  # keep going: one bad export must not block the rest
            print(f"  FAILED: {e}")
            failed.append(d.name)
    print(f"\nBuilt {len(built)} deck(s); {len(failed)} failed {failed if failed else ''}")


def main(argv=None):
    ap = argparse.ArgumentParser(prog="pcideck", description="Complex PCI case -> teaching PowerPoint")
    sub = ap.add_subparsers(dest="cmd", required=True)
    for name in ("build", "daily"):
        p = sub.add_parser(name)
        p.add_argument("path", type=Path)
        p.add_argument("--no-ai", action="store_true", help="template narrative only; nothing leaves this machine")
        p.add_argument("--no-autoplay", action="store_true", help="cines play on click instead of auto-loop")
        if name == "daily":
            p.add_argument("--force", action="store_true", help="rebuild decks that already exist")
        else:
            p.add_argument("-o", "--out", type=Path)
    sub.add_parser("new").add_argument("path", type=Path)
    a = ap.parse_args(argv)

    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            sys.exit(f"{tool} not found on PATH - install ffmpeg first.")
    if a.cmd == "new":
        cmd_new(a.path)
    elif a.cmd == "build":
        build(a.path, not a.no_ai, not a.no_autoplay, a.out)
    else:
        cmd_daily(a.path, not a.no_ai, not a.no_autoplay, a.force)


if __name__ == "__main__":
    main()
