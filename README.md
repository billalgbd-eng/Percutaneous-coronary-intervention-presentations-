# PCI case deck

Two ways to turn a complex PCI case into a teaching PowerPoint:

| | Offline app (recommended) | Python command line |
|---|---|---|
| File | `dist/pci-case-deck-offline.html` | `python -m pcideck` |
| Runs | double-click, Chrome or Edge | needs Python + ffmpeg |
| Network | **none: blocked by the page itself** | none with `--no-ai` |
| Reads | MJPEG/uncompressed AVI, MP4, JPEG/PNG, TIFF (8/16-bit; multi-frame TIFF plays as a cine at 15 fps) | anything ffmpeg reads, incl. WMV3 |
| AI writing | no | optional (`ANTHROPIC_API_KEY`) |

## Offline app

1. Copy `dist/pci-case-deck-offline.html` to the cath lab PC and double-click it.
   The green "Offline · nothing leaves this computer" badge confirms it is the local build.
2. **Case**: type the outline and learning points, paste the procedure report.
3. **Clips**: press **Choose case folder** (or drop the folder). Name the files with a number
   and a few words and the app orders, tags and captions them for you:

   | Filename | Order | Phase | Caption |
   |---|---|---|---|
   | `01 pre-angio LCA.avi` | 1 | Baseline | Pre-angio LCA |
   | `05 ballooning pre-stent LCx.avi` | 5 | Lesion prep | Ballooning pre-stent LCx |
   | `09 stent 1 positioning.avi` | 9 | Stenting | Stent 1 positioning |
   | `11 post-dilatation POT.avi` | 11 | Stenting | Post-dilatation POT |
   | `13 IVUS run post.tif` | 13 | IVUS | IVUS run post |
   | `14 final LCx OM1.avi` | 14 | Final | Final LCx OM1 |

   Keywords: *pre-angio, baseline, diagnostic* → Baseline · *wire, wiring, crossing, retrograde* →
   Wiring · *pre-stent, predilatation, balloon, cutting, scoring, IVL, rota* → Lesion prep ·
   *stent, positioning, deployed, DEB/DCB, post-dilatation, POT, kissing* → Stenting · *IVUS, OCT* →
   IVUS · *final, result, post-angio* → Final. A single `.txt` file in the folder is loaded as the
   report. A name that might contain a patient name or number (unknown capitals, long numbers,
   dates) is not used as a caption. Tap a tag or drag to fix anything.
4. **Story**: the report is split into sentences and matched to clips in order, using
   section headings ("Baseline … findings", "IVUS", "Final"), phase words, vessels (LAD, LCx,
   OM, RCA …) and the words in your clip captions. A 3–5 word caption per clip ("Xience LCx and
   POT", "Kissing balloon", "Final MSA") is the single best way to get every sentence on the right
   slide. Conclusions, Recommendations, medication and discharge sections, table rows, page
   footers and the report header are left out automatically (listed under "Left out").
   Sentences with a date, a long number or a possible name are flagged "Check". Sentences that
   fit no tagged clip are shown as "Not placed". Move any with ↑ ↓.
   **Dictation** (Story step): dictate what each slide should say. "Slide 5" (your file number)
   or "next slide" moves on, "case slide" fills the opening summary, "learning points" the
   take-home slide. A short first sentence becomes the slide title; "title …", "difficulty …",
   "why …" and "learning point …" label a line; "new line" or "full stop" separates points.
   Dictated text replaces the report sentences on that slide, and the report moves to the
   speaker notes. You don't have to use those commands: speak through the case naturally, in
   order, and each sentence is placed by content (procedure step, vessels, devices, your file
   names). Opening patient-background sentences go to the case slide, "always / never / make
   sure / the lesson is…" to learning points, "difficult / couldn't / plaque shift…" become
   *Challenge:* lines and "because…" becomes *Why:*.

   **Voice notes, transcribed offline.** Load `dist/pci-speech-pack.bin` once (Story step ›
   Load speech pack); the browser keeps it. Then press **Record**, or **Transcribe a voice note
   file** (M4A, MP3, WAV). Whisper base.en runs inside the page in a background worker on the
   CPU; nothing is sent anywhere. The app checks the pack's SHA-256 against the value built into
   it before running anything from it. Build the pack with `tools/build_speech_pack.py` (see its
   header for the exact model commit and library version).

   **Complex-PCI vocabulary.** The transcriber is primed with interventional terms (Sion Blue,
   Gaia, Corsair, Xience, Resolute Onyx, NC / cutting / scoring balloon, IVL Shockwave,
   rotational atherectomy, no-reflow, thrombus burden, concentric / eccentric calcification,
   MSA, MLA…) plus the words in your clip captions, and typical mishearings are corrected
   ("constipation" → calcification, "IBL" → IVL, "science 3.0" → Xience, "resident Onyx" →
   Resolute Onyx). Add your own under **My vocabulary**: one term per line (`Suoh 03`) or
   `misheard = correct` (`sigh on black = Sion Black`). It is kept in this browser only.

   **One-program Windows version.** `python tools/build_offline.py --all-in-one` also makes
   `dist/PCI-Case-Deck.html` (app and speech engine in one ~110 MB file; the engine is
   checksum-verified on every start) and `dist/PCI-Case-Deck-Windows.zip` (63 MB) with a
   `Start PCI Case Deck.bat` launcher: it opens the app in its own Edge window with a separate
   profile, no extensions or sync, and all internet name lookups blocked. Everything in it is
   free and open-source; no account or internet is needed.
5. **IVUS** (optional): frames tagged IVUS are lettered A, B, C. Pick the angiogram, press
   Place and click where each frame sits; the deck gets one co-registration slide with arrows
   and the cross-sections side by side (arrows and letters stay editable in PowerPoint).
6. **Export**: the deck is saved to your downloads folder.

**DICOM: the whole study in one go.** Export the study from Synapse (or the cath-lab system) as
DICOM to a folder, then choose that folder. Runs appear in acquisition order, captioned with their
projection (LAO 30 CAU 25) and played at their recorded frame rate. **Pick runs** shows every run
as a tile: click to keep or skip, hover to play; only kept runs are converted and become slides.
Test shots under 8 frames start skipped; ECGs, reports and dose objects are ignored; screen captures
are flagged because they can show patient details. Supported: uncompressed, RLE, JPEG baseline,
JPEG lossless, JPEG-LS and JPEG 2000 (decoders built in, offline). Not yet: 12-bit JPEG extended.
Only image tags are read; patient name, ID, birth date and other identifying fields are skipped
unread. Frames are read from disk on demand, so a 50-run study (~850 MB) opens in seconds.
Test data: `tests/fixtures/make_dicom.py` builds a synthetic study shaped like a Synapse export.

**Concise slide text.** Dictated sentences are condensed into slide bullets: filler and
narration removed ("so basically we went ahead and…"), findings as "IVUS: …", "so we did X"
as "→ X", standard notation (4.0 × 23 mm, 16 atm, MSA, NC, DEB, LCx). The condenser only
deletes and reformats words; if a number would change or disappear, that bullet keeps the words
as spoken. Your words as spoken always go into the speaker notes. Switch to *As spoken* under the
dictation box.

**Blank start (offline app).** Case text, report, dictation and storyboard are held in memory
only: every start is blank, nothing about a case is written to the computer, and closing the
window erases it (the app asks first). Only redaction-box positions and your vocabulary are kept.

**Case files** (`.pcicase.json`, Case step) keep the text, tags, order, captions, storyboard and
IVUS map, never images. Open one and drop the same files back in to rebuild or re-style a deck.
Tags are also written into the PowerPoint's Subject field, so Windows search finds decks by tag.

**Why it is safe to use with patient media:** every library is inlined and the page carries a
Content-Security-Policy with `connect-src 'none'` and no external sources, so the browser
refuses any network request from it. IT can verify this by opening it with the network
disconnected, or by watching the browser's network panel (it stays empty). The policy allows
WebAssembly and in-memory (`blob:`) scripts so the speech engine can run; neither can reach the
network, and the policy is inherited by the speech worker (tested: the same worker code on a page
without the policy reached a local test server five ways; inside the app, zero).

Rebuild after changing `app/pci-case-deck.html`: `python tools/build_offline.py`.
The same source is also published as a claude.ai artifact, where "Polish with Claude"
is available; that version is **not** for identifiable material.

---

# Python command line: pcideck

You drop the day's cath-lab exports (AVI/MP4 cines, JPEG stills) and a short
`case.yaml` with your learning points into a folder. One command turns that
into a 16:9 dark-theme `.pptx` with:

- **embedded cine loops** (H.264 MP4, auto-play and loop when the slide opens)
- the **peak-opacification frame** picked automatically as each cine's poster/still
- optional extra **key-frame strips** at timestamps you choose
- a **narrative**: title, case summary, one slide per clip (title, bullets,
  speaker notes), expanded learning points and a short quiz
- **burned-in identifiers boxed out** and file metadata stripped

## Install (once)

```bash
# ffmpeg: macOS `brew install ffmpeg` · Windows `winget install ffmpeg` · Linux `apt install ffmpeg`
pip install -r requirements.txt
export ANTHROPIC_API_KEY=sk-ant-...      # optional; without it you get the template narrative
```

## Daily workflow

```bash
python -m pcideck new inbox/2026-10-18_RCA_CTO   # creates case.yaml + media/
#   copy the cines/stills into inbox/2026-10-18_RCA_CTO/media/
#   fill in case.yaml: learning points, a caption per clip, redaction boxes
python -m pcideck daily inbox/                   # builds every case that has no deck yet
```

Each case folder then contains `<folder>.pptx`, plus `build/narrative.json`
(the text that went into the slides) and `build/media/` (the processed cines and frames).

Other commands:

| Command | What it does |
|---|---|
| `python -m pcideck build <case>` | build one case (`-o file.pptx` to choose the output) |
| `--no-ai` | template narrative only; **no data leaves your machine** |
| `--no-autoplay` | cines play on click instead of auto-looping |
| `daily --force` | rebuild decks that already exist |

To try it without patient data: `python tools/make_demo_media.py && python -m pcideck build cases/example_case`.

## case.yaml

See `cases/example_case/case.yaml` (fully commented). The essentials:

- `learning_points:` your 2–5 teaching points. These drive the deck.
- `clips:` sets the order, plus `phase`, `caption`, and optional `start`/`end` trim,
  `stills: [sec, ...]`, `key_frame: sec`, `skip: true` per file.
  Files you don't list are added in filename order.
- `redact:` black boxes as `[x, y, w, h]` fractions of the frame. Calibrate
  once per X-ray system: open one export and measure where the demographics sit.
- `inverted_display: true` if your lab exports white-vessel cines (this flips
  the key-frame detector).

## How the key frame is chosen

Iodinated contrast attenuates X-rays, so opacified vessels darken the image.
For each cine the tool measures how much the central field darkens compared
with the first ~10% of frames (pre-injection), and adds a small bonus for
texture so a global exposure change doesn't win. The frame with the highest
score is used. Panning runs and runs with no baseline frames before injection
can fool it. In those cases set `key_frame:` by hand.

## What the AI narrative does and doesn't do

When `ANTHROPIC_API_KEY` is set, the de-identified key frames (downscaled),
your captions, notes and learning points are sent to Claude, which returns a
structured narrative. It is told your notes are the ground truth: it must not
invent lesion data, equipment, doses or outcomes, and anything it infers from
an image goes into `reviewer_flags`, which are printed as `REVIEW:` lines.
**Read every deck before presenting it.** Reading an angiogram from one frame
is not reliable, so the captions you write carry the clinical accuracy.

If the API call fails for any reason the deck is still built from the template.

## Information governance

- Redaction boxes cover burned-in text only. They do **not** de-identify
  anatomy, dates in filenames, or identifiers in DICOM headers. Export to
  AVI/MP4/JPEG (not DICOM), name the files neutrally, and check the first frame
  of every deck.
- Sending images to any external API (including Anthropic's) is data
  processing that your trust's IG/Caldicott process may need to approve, even
  when the images are de-identified. Until it is approved, use `--no-ai`.
- `.gitignore` keeps `media/`, `build/` and decks out of git. Don't override it.

# Heart Team angiogram review

A separate app in `dist/heart-team/`. The operator enters the clinical details, loads the angiogram (iPhone MOV/MP4,
photos, AVI or DICOM), marks each lesion on a coronary map, and gets the SYNTAX score, the ESC guidance and trial
evidence that fit the case, an MDT report and a plain-English patient leaflet.

| File | Use |
|---|---|
| `Heart-Team-Offline.html` | Hospital PC. Double-click. The page blocks its own network access. |
| `Heart-Team-Online.html` | The same, plus an optional AI draft of the lesions. It can reach `api.anthropic.com` only and needs an API key. |
| `iphone/` | Put on any https host, open once in Safari, Share, Add to Home Screen. It then runs with no signal. |
| `claude-page.html` | Source of a private claude.ai page. |

**It is decision support, not a certified medical device.** In the UK, clinical use needs your trust's governance approval.

- **Automatic reading** runs on the device: it names the vessels, marks suspected lesions, reads dominance and drafts the score; the cardiologist confirms or rejects each one.
  On 20 held-out studies it found 41% of expert lesions and none of 5 left main lesions, and its unconfirmed score did not track the experts. See `tests/heart-team/VALIDATION.md`.
  Reports stay locked until every lesion is confirmed and the cardiologist ticks that every segment was checked.
- The optional second reading by Claude has not been validated.
- **MDT page:** lists what is still missing, records who was present, how the team met and what matters to the patient, and shows discussion points for the case.
  The points paraphrase Bakhshi H et al., JACC Adv 2026;5(12):103428 (expert review). They never change the ESC classes or headline.
- **Learning:** each finished case adjusts how readily each segment is suggested, and the "How well it reads" page compares methods and views. The networks themselves are not retrained.
- The score arithmetic reproduces two published worked examples: 54.5 (Sianos 2005, Figure 5) and 48.5 (Serruys 2009, Figure 1).
  The total of 17 in Sianos 2005, Figure 6 does not match its own line items, so it is not used.
- STS, EuroSCORE II and SYNTAX II 2020 are entered by hand from their official calculators.
- Guidance: ESC 2024 chronic coronary syndromes (Tables 17, 22 and 23, read in full) and ESC 2023 acute coronary syndromes
  (checked against indexed text, not the full PDF). Reviewed 23 December 2026. Review `app/heart-team/guidelines.js` when ESC publishes again.
- The name is used on the patient leaflet only. It is left out of the MDT report, the case file and every AI request.
  A learning log (segments, views, outcomes; no identifiers) is kept in the browser. No other case data is stored unless you save a case file, which is encrypted (AES-256-GCM, PBKDF2 with 600,000 rounds). Printed or saved reports are not encrypted.
- Masks are burned into kept frames. Filmed screens lose detail: use a DICOM export where you can. 12-bit JPEG DICOM is not supported.

```
pip install onnx numpy && python tools/heart_team_model.py   # once: fetches and shrinks the networks
python tools/build_heart_team.py
node tests/heart-team/unit.js        # score and guideline rules
node tests/heart-team/e2e.js         # built files in Chromium (needs playwright)
```

The two single-file editions are about 73 MB because the networks are inside, so they are built locally and not kept in git.
Networks: DxAssist angiography v0.3.0 (MIT). Runtime: ONNX Runtime Web (MIT). Validation data: CardioSyntax (CC BY 4.0).
