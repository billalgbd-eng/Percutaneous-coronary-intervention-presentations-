"""PowerPoint assembly (python-pptx). Dark theme: angiograms read best on black."""

from __future__ import annotations

from pathlib import Path

from lxml import etree
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

from .media import MediaItem

BG = RGBColor(0x0B, 0x0F, 0x14)
FG = RGBColor(0xF2, 0xF4, 0xF7)
MUTED = RGBColor(0x9A, 0xA4, 0xB2)
ACCENT = RGBColor(0xE0, 0x3C, 0x31)   # arterial red
ACCENT2 = RGBColor(0x3A, 0x8D, 0xDE)

W, H = Inches(13.333), Inches(7.5)
MARGIN = Inches(0.45)

_P = "http://schemas.openxmlformats.org/presentationml/2006/main"

# "Start: Automatically" + "Loop until stopped" as PowerPoint itself writes it.
_AUTOPLAY_TIMING = f"""
<p:timing xmlns:p="{_P}"><p:tnLst><p:par>
<p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>
 <p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>
  <p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>
    <p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>
   <p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>
    <p:par><p:cTn id="5" presetID="1" presetClass="mediacall" presetSubtype="0" fill="hold" nodeType="afterEffect">
     <p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>
      <p:cmd type="call" cmd="playFrom(0.0)"><p:cBhvr><p:cTn id="6" dur="{{dur}}" fill="hold"/>
       <p:tgtEl><p:spTgt spid="{{spid}}"/></p:tgtEl></p:cBhvr></p:cmd>
     </p:childTnLst></p:cTn></p:par>
   </p:childTnLst></p:cTn></p:par>
  </p:childTnLst></p:cTn></p:par>
 </p:childTnLst></p:cTn>
 <p:prevCondLst><p:cond evt="onPrev" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:prevCondLst>
 <p:nextCondLst><p:cond evt="onNext" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:nextCondLst>
 </p:seq>
 <p:video><p:cMediaNode vol="0"><p:cTn id="7" repeatCount="indefinite" fill="hold" display="0">
   <p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn>
  <p:tgtEl><p:spTgt spid="{{spid}}"/></p:tgtEl></p:cMediaNode></p:video>
</p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>"""


def _set_autoplay_loop(slide, movie, duration_s: float) -> None:
    sld = slide._element
    old = sld.find(f"{{{_P}}}timing")
    xml = _AUTOPLAY_TIMING.replace("{dur}", str(max(1, int(duration_s * 1000)))) \
                          .replace("{spid}", str(movie.shape_id))
    new = etree.fromstring(xml)
    if old is not None:
        old.getparent().replace(old, new)
    else:
        sld.append(new)


def _bg(slide):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = BG


def _text(slide, x, y, w, h, text, size=18, color=FG, bold=False, align=PP_ALIGN.LEFT,
          anchor=MSO_ANCHOR.TOP):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    tf.vertical_anchor = anchor
    p = tf.paragraphs[0]
    p.alignment = align
    r = p.add_run()
    r.text = text
    r.font.size, r.font.bold, r.font.color.rgb = Pt(size), bold, color
    return tb


def _bullets(slide, x, y, w, h, items, size=18, color=FG):
    tb = slide.shapes.add_textbox(x, y, w, h)
    tf = tb.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.space_after = Pt(10)
        dot = p.add_run()
        dot.text = "■  "
        dot.font.size, dot.font.color.rgb = Pt(size - 6), ACCENT
        r = p.add_run()
        r.text = item
        r.font.size, r.font.color.rgb = Pt(size), color
    return tb


def _bar(slide, x, y, w, h, color=ACCENT):
    s = slide.shapes.add_shape(1, x, y, w, h)  # rectangle
    s.fill.solid()
    s.fill.fore_color.rgb = color
    s.line.fill.background()
    return s


def _header(slide, title, tag=""):
    _bar(slide, 0, 0, Inches(0.12), H)
    _text(slide, MARGIN, Inches(0.25), W - 2 * MARGIN, Inches(0.8), title, size=30, bold=True)
    if tag:
        _text(slide, W - Inches(3.5) - MARGIN, Inches(0.3), Inches(3.5), Inches(0.5), tag.upper(),
              size=12, color=MUTED, align=PP_ALIGN.RIGHT)


def _notes(slide, text):
    if text:
        slide.notes_slide.notes_text_frame.text = text


def _fit(w_px, h_px, box_w, box_h):
    """Largest size with the media's aspect ratio inside the box (EMU)."""
    ar = w_px / h_px if h_px else 1.0
    if box_w / box_h > ar:
        return int(box_h * ar), int(box_h)
    return int(box_w), int(box_w / ar)


class DeckBuilder:
    def __init__(self, autoplay: bool = True, footer: str = ""):
        self.prs = Presentation()
        self.prs.slide_width, self.prs.slide_height = W, H
        self.blank = self.prs.slide_layouts[6]
        self.autoplay = autoplay
        self.footer = footer
        self._n = 0

    def _slide(self):
        s = self.prs.slides.add_slide(self.blank)
        _bg(s)
        self._n += 1
        if self.footer:
            _text(s, MARGIN, H - Inches(0.45), Inches(8), Inches(0.35), self.footer, size=10, color=MUTED)
        _text(s, W - Inches(1.2), H - Inches(0.45), Inches(0.8), Inches(0.35), str(self._n),
              size=10, color=MUTED, align=PP_ALIGN.RIGHT)
        return s

    # ---- slide types -------------------------------------------------------
    def title(self, title, subtitle, meta):
        s = self._slide()
        _bar(s, MARGIN, Inches(2.6), Inches(1.2), Inches(0.08))
        _text(s, MARGIN, Inches(2.8), W - 2 * MARGIN, Inches(1.6), title, size=44, bold=True)
        if subtitle:
            _text(s, MARGIN, Inches(4.3), W - 2 * MARGIN, Inches(0.8), subtitle, size=22, color=MUTED)
        if meta:
            _text(s, MARGIN, Inches(5.4), W - 2 * MARGIN, Inches(0.6), meta, size=16, color=ACCENT2)

    def bullets(self, title, items, tag="", notes=""):
        s = self._slide()
        _header(s, title, tag)
        _bullets(s, MARGIN + Inches(0.2), Inches(1.4), W - 2 * MARGIN - Inches(0.4), H - Inches(2.2),
                 items, size=22)
        _notes(s, notes)
        return s

    def media(self, item: MediaItem, title, bullets, notes, tag=""):
        s = self._slide()
        _header(s, title, tag or item.phase)
        top, bottom = Inches(1.25), H - Inches(0.6)
        box_w = W * 0.62 if bullets else W - 2 * MARGIN
        mw, mh = _fit(item.width, item.height, box_w, bottom - top)
        x, y = MARGIN, top + ((bottom - top) - mh) // 2
        if item.kind == "video":
            mv = s.shapes.add_movie(str(item.output), x, y, mw, mh,
                                    poster_frame_image=str(item.poster), mime_type="video/mp4")
            if self.autoplay:
                _set_autoplay_loop(s, mv, item.duration)
        else:
            s.shapes.add_picture(str(item.output), x, y, mw, mh)
        if bullets:
            bx = x + mw + Inches(0.4)
            _bullets(s, bx, top + Inches(0.2), W - bx - MARGIN, bottom - top, bullets, size=18)
        _notes(s, notes)
        return s

    def stills_strip(self, item: MediaItem, title):
        """Key frame + any requested stills side by side (for print / PDF handouts)."""
        frames = [item.poster] + item.extra_stills
        s = self._slide()
        _header(s, title, "frames")
        n = len(frames)
        gap = Inches(0.2)
        cell_w = (W - 2 * MARGIN - gap * (n - 1)) / n
        for i, f in enumerate(frames):
            mw, mh = _fit(item.width, item.height, cell_w, H - Inches(2.2))
            s.shapes.add_picture(str(f), int(MARGIN + i * (cell_w + gap)), Inches(1.4), mw, mh)

    def learning_points(self, points):
        s = self._slide()
        _header(s, "Learning points", "take-home")
        tb = s.shapes.add_textbox(MARGIN + Inches(0.2), Inches(1.35), W - 2 * MARGIN - Inches(0.4), H - Inches(2))
        tf = tb.text_frame
        tf.word_wrap = True
        for i, lp in enumerate(points):
            p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
            p.space_before = Pt(8)
            r = p.add_run()
            r.text = f"{i + 1}.  {lp['point']}"
            r.font.size, r.font.bold, r.font.color.rgb = Pt(21), True, FG
            if lp.get("explanation"):
                q = tf.add_paragraph()
                q.level = 1
                r2 = q.add_run()
                r2.text = "     " + lp["explanation"]
                r2.font.size, r2.font.color.rgb = Pt(15), MUTED

    def quiz(self, q):
        letters = "ABCDE"
        opts = [f"{letters[i]}.  {o}" for i, o in enumerate(q["options"][:5])]
        self.bullets("Quiz", [q["question"]] + opts, "test yourself")
        self.bullets("Answer", [q["answer"], q["explanation"]], "test yourself")

    def save(self, path: Path):
        self.prs.save(path)
