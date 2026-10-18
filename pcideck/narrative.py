"""Turn the operator's learning points + media into a slide-by-slide narrative.

Two paths:
  * Claude (if ANTHROPIC_API_KEY is set and --no-ai is not passed): sends the
    de-identified key frames, the operator's captions and learning points, and
    gets back a structured JSON narrative.
  * Template: builds the same structure deterministically from case.yaml.

Both return the same dict shape, so the deck builder doesn't care which ran.
"""

from __future__ import annotations

import base64
import io
import json
import os

from PIL import Image

from .media import MediaItem

MODEL = os.environ.get("PCIDECK_MODEL", "claude-opus-5-5")

SCHEMA = {
    "type": "object",
    "properties": {
        "deck_title": {"type": "string"},
        "subtitle": {"type": "string"},
        "case_summary": {"type": "array", "items": {"type": "string"}},
        "slides": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "media_id": {"type": "string"},
                    "title": {"type": "string"},
                    "bullets": {"type": "array", "items": {"type": "string"}},
                    "speaker_notes": {"type": "string"},
                },
                "required": ["media_id", "title", "bullets", "speaker_notes"],
                "additionalProperties": False,
            },
        },
        "learning_points": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "point": {"type": "string"},
                    "explanation": {"type": "string"},
                },
                "required": ["point", "explanation"],
                "additionalProperties": False,
            },
        },
        "quiz": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "question": {"type": "string"},
                    "options": {"type": "array", "items": {"type": "string"}},
                    "answer": {"type": "string"},
                    "explanation": {"type": "string"},
                },
                "required": ["question", "options", "answer", "explanation"],
                "additionalProperties": False,
            },
        },
        "reviewer_flags": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["deck_title", "subtitle", "case_summary", "slides",
                 "learning_points", "quiz", "reviewer_flags"],
    "additionalProperties": False,
}

SYSTEM = """You are an interventional cardiology educator building a teaching deck \
for a complex PCI case (audience: cardiology trainees and cath lab staff).

Rules that override style:
- The operator's captions, case notes and learning points are the ground truth. \
Never invent clinical facts (lesion severity, equipment, pressures, doses, \
complications, outcomes) that are not stated in the notes.
- Angiographic interpretation from single key frames is unreliable. You may \
describe what is plainly visible, but anything you infer from an image and \
that is not in the notes must be phrased tentatively and listed in reviewer_flags.
- Use standard terminology (J-CTO, ADR, antegrade wire escalation, retrograde, \
IVUS/OCT, MSA, stent expansion, TIMI flow, Medina, DK-crush, etc.) only where it is \
supported by the notes.
- Build a narrative arc: clinical problem -> strategy -> key procedural moments \
-> result -> lessons. Each media slide gets a short title (<= 8 words), 2-4 terse \
bullets, and speaker notes (3-6 sentences) the presenter can read aloud.
- Use every media_id exactly once, in the order that best tells the story \
(normally chronological; keep the given order unless the notes justify a change).
- learning_points: expand each operator learning point (keep their meaning) with \
a one-to-two sentence mechanistic explanation from first principles.
- quiz: 2-3 single-best-answer questions drawn from the learning points.
- UK English."""


def _thumb_b64(path, max_side=768) -> str:
    img = Image.open(path).convert("RGB")
    img.thumbnail((max_side, max_side))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=85)
    return base64.standard_b64encode(buf.getvalue()).decode()


def _case_text(case: dict, items: list[MediaItem]) -> str:
    lines = [f"Case title (working): {case.get('title', '')}"]
    for key in ("presentation", "indication", "anatomy", "strategy",
                "equipment", "procedure_notes", "outcome"):
        if case.get(key):
            lines.append(f"{key.replace('_', ' ').title()}: {case[key]}")
    lines.append("Operator learning points:")
    lines += [f"  - {p}" for p in case.get("learning_points", [])]
    lines.append("Media (in acquisition order):")
    for it in items:
        desc = f"  {it.id}: {it.kind}, file '{it.source.name}'"
        if it.kind == "video":
            desc += f", {it.duration:.1f}s @ {it.fps:.0f} fps (image shown = peak-opacification frame)"
        if it.phase:
            desc += f", phase: {it.phase}"
        if it.caption:
            desc += f", operator caption: {it.caption}"
        lines.append(desc)
    return "\n".join(lines)


def claude_narrative(case: dict, items: list[MediaItem], log=print) -> dict:
    import anthropic

    content: list[dict] = []
    for it in items:
        content.append({"type": "text", "text": f"[{it.id}]"})
        content.append({"type": "image", "source": {
            "type": "base64", "media_type": "image/jpeg", "data": _thumb_b64(it.poster)}})
    content.append({"type": "text", "text": _case_text(case, items)})

    client = anthropic.Anthropic()
    log(f"  asking {MODEL} for the narrative ({len(items)} images)...")
    with client.beta.messages.stream(
        model=MODEL,
        max_tokens=32000,
        system=SYSTEM,
        thinking={"type": "adaptive"},
        output_config={"effort": "high",
                       "format": {"type": "json_schema", "schema": SCHEMA}},
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        messages=[{"role": "user", "content": content}],
    ) as stream:
        msg = stream.get_final_message()

    if msg.stop_reason == "refusal":
        raise RuntimeError("Claude declined the request; falling back to template.")
    if msg.stop_reason == "max_tokens":
        raise RuntimeError("Narrative truncated (max_tokens); falling back to template.")
    text = next(b.text for b in msg.content if b.type == "text")
    data = json.loads(text)
    return _reconcile(data, items)


def _reconcile(data: dict, items: list[MediaItem]) -> dict:
    """Guarantee every media item appears exactly once, whatever the model returned."""
    by_id = {it.id: it for it in items}
    seen, slides = set(), []
    for s in data.get("slides", []):
        if s.get("media_id") in by_id and s["media_id"] not in seen:
            seen.add(s["media_id"])
            slides.append(s)
    for it in items:
        if it.id not in seen:
            slides.append(_template_slide(it))
    data["slides"] = slides
    return data


def _template_slide(it: MediaItem) -> dict:
    title = it.phase or it.source.stem.replace("_", " ")
    bullets = [it.caption] if it.caption else []
    return {"media_id": it.id, "title": title, "bullets": bullets,
            "speaker_notes": it.caption}


def template_narrative(case: dict, items: list[MediaItem]) -> dict:
    summary = [case[k] for k in ("presentation", "indication", "anatomy", "strategy", "outcome")
               if case.get(k)]
    return {
        "deck_title": case.get("title", "Complex PCI case"),
        "subtitle": case.get("subtitle", ""),
        "case_summary": summary,
        "slides": [_template_slide(it) for it in items],
        "learning_points": [{"point": p, "explanation": ""} for p in case.get("learning_points", [])],
        "quiz": case.get("quiz", []),
        "reviewer_flags": [],
    }


def build_narrative(case: dict, items: list[MediaItem], use_ai: bool, log=print) -> tuple[dict, str]:
    if use_ai and os.environ.get("ANTHROPIC_API_KEY"):
        try:
            return claude_narrative(case, items, log), "claude"
        except Exception as e:  # never lose the day's deck because the API hiccuped
            log(f"  narrative via Claude failed ({e}); using template.")
    elif use_ai:
        log("  ANTHROPIC_API_KEY not set; using template narrative.")
    return template_narrative(case, items), "template"
