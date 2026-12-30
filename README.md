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

### Mac

To build the Mac package, run `python tools/build_offline.py --all-in-one`, which also writes
`dist/PCI-Case-Deck-Mac.zip`. To install it, unzip it, then right-click
**Start PCI Case Deck.command** → Open (macOS asks this only the first time). The launcher opens
the app in Chrome, or in Edge if Chrome isn't installed, with the same settings as the Windows
launcher: its own profile, no extensions or sync, and every internet lookup blocked. Safari is not
supported. `.github/workflows/mac-test.yml` runs on a fresh Mac and:

1. builds the app,
2. checks it is byte-identical to the released file,
3. unzips it the way Finder does,
4. checks the launcher, and
5. runs the full end-to-end test in both Chrome and Edge.

### Quick deck: report + one click

For a whole study exported from Synapse (DICOM):

1. Once: **Set exports folder** → the folder on the external drive that Synapse exports into.
2. Paste the scribe's report into the Quick deck box (or save it as `.txt` / `.docx` in the study folder).
3. **Make deck from newest study**.

The app reads the newest study straight from the drive (nothing is copied to the PC) and picks
the key runs:

* **Diagnostic:** runs up to the first repeated projection (up to 4).
* **Procedure:** the last shot of each working-view streak.
* **Final:** the trailing views back to the first repeat (up to 3).
* **IVUS:** up to 2 runs.
* **Left out:** test shots and screen captures.

The deck has 12 runs at most. Each report sentence goes to the baseline / procedure / IVUS / final
group in report order, and the procedure slides are named Wiring, Lesion prep or Stenting from
their sentences. Lines such as `Patient name:`, `DOB:` and `Hospital number:`, and any sentence
that looks like a name, date or long number, never reach a slide. The `.pptx` is saved into the
study folder. Tick **Let me check the picked runs** to review the run grid before it builds.

### Clinical meeting: the whole week in one go

For the weekly meeting (13–40 cases). The app pairs each study with its report, picks the key runs,
and builds one PowerPoint per case plus an agenda deck. The fellow can then run the meeting from
PowerPoint without a radiographer driving Synapse.

1. **Meeting** tab. Type your surname as it appears in the reports' operator line (once; it is remembered).
   * **One click each week:** set the meeting drive folder once (the drive, or the folder holding the
     year folders such as `WJM 2025`, `WJM 2026`). From then on, **Prepare this week's meeting** goes to
     the newest year › month › week folder (dates read from names like `28th December`, `Week 4` or
     `28.12.26`).
     * It takes the list with a matching reports folder (`Angio` + `Angio reports`), skips EP/device
       lists, and remembers your choice.
     * Optionally it builds straight away when every case has a sure report match.
     * Steps 2–3 below are the manual way.
2. **Choose the studies folder**: the folder on the external drive that holds the week's DICOM exports
   (one folder per study, or all mixed: studies are grouped by their DICOM study ID).
3. **Choose the reports folder**: PDF (with text, not scans), Word, .rtf or .txt.
4. Check the case list. Each study shows its date, accession number, run count and how its report
   was found:
   * accession number in the report or its file name
   * hospital number in the report
   * patient name in the report or its file name (surname + initial; a surname alone only if unique that week, marked *check*)
   * procedure date and time (marked *check*)
   * Fix a wrong or missing pair with the drop-down.
   * Untick a case to leave it out.
5. **Your cases** (your surname on the operator line) are ticked under *Yours*. Press **Pick runs**,
   click runs to keep or drop, then **Back to meeting**. Your picks also teach the automatic picker.
6. **Build all decks**. Decks go into `Meeting <date>` inside the week folder (or the studies folder you chose):
   * `00_Agenda.pptx`: click a case to open it; PowerPoint comes back to the agenda when it ends.
     Keep the folder together, because the links are relative.
   * `01_Acc-…pptx` and on, each with:
     * first slide, the presentation: (name and hospital number if ticked), diagnosis (STEMI, NSTEMI,
       unstable angina, stable coronary disease, heart failure, CTO…), the admission story, risk factors,
       ECG, echo, troponin and other bloods. An item the report lacks says *not in the report*.
       Checklist fields such as allergy, CIN risk and access are left out.
     * the diagnostic angiogram views, with the report's angiographic findings
     * the procedure runs, titled by vessel and step from the report, for example *OM1 · Wiring*,
       *LAD · Stent deployment and post-dilatation*. The report's procedure narrative is cut into
       steps (access, wiring, pre-dilatation, lesion preparation, stent deployment, post-dilatation,
       IVUS, complication) and placed on the runs in time order; your stage labels and the picture
       measurements tip the fit. Bullets are shortened to report-summary style without changing a
       number; the full sentences are in the speaker notes. Staff names are removed: role lines (radiographer, scrub, CVT, physiologist…), lines that are only a name, and "Dr …" in a sentence.
     * IVUS with the IVUS findings, each with its vessel
     * the final views with the final result (final IVUS, TIMI flow)
     * access-site complications (haematoma, bleeding, closure) on their own slide, when there are any
     * IVUS
     * the final views
     * the same projection before and after, side by side
     * summary and plan: the report's summary, what was stented (each vessel, from the procedure),
       the result (final IVUS, TIMI flow), complications (none reported, if none) and the plan

   A second press skips decks already made. After you change picks or a report, only that case is rebuilt.

What the app reads and what it shows:

* **Shown:** slides show the accession number, with the footer *Clinical meeting · not for diagnosis*.
  Tick **Name and hospital number on each case's first slide** (only where information governance
  has approved it for the meeting) to add the patient's name and hospital number, from the DICOM
  header, to the first slide of each case and to the agenda. No other slide carries them, and file
  names stay accession number only. The tick is remembered on that computer.
* **Read in memory only:** without that tick, the patient name and hospital number in the DICOM
  headers are used only to find the report, never shown, saved or put in a deck.
* **Removed from the slides:**
  * any report line that contains the patient's name or number
  * name, date of birth, number, address and operator lines
* **Philips:** the run type (cine or fluoro store) and the field of view are read.
  * Fluoro stores are not auto-picked as baseline or final views.
  * Both feed the learned picker.
* **Not for diagnosis:** the cines are compressed video for discussion. Open the original in Synapse
  when a detail matters.
* **Save run profiles** writes run timings, views and picks only (no images, names, numbers,
  dates or accession numbers). It is for tuning the picks; check the file before sharing it.

### Testing and learning the run picks

The rule reads acquisition order, projections and timing, and (stage 1) twelve measurements taken from each
run's own frames: how much of the vessel tree fills with contrast and how fast it arrives and washes out, dense
objects that stay put through the run (catheter, wire, balloon, stent markers), how wide they are, small marker
dots, motion, noise and brightness. Ten frames per run are shrunk to 192 × 192 and measured on this computer;
only the numbers are kept. They choose the best-filled diagnostic and final views and, among the working
shots, the runs that show a device. Treat it as a starting guess until your own cases have tested it.

**Stage 2: learning the stages from you.** On **Pick runs**, put each kept run on its stage (Baseline,
Wiring, Lesion prep, Stenting, IVUS, Final). From 3 reviewed cases on, a small model (multinomial logistic
regression, on this computer) learns the stage from the run's numbers and picture measurements. It is tested
on your cases held out, and only used when it beats what the app offered before. After each case the
meeting tab says how often the app's offer was already right: *the picker agreed with you on 9 of 12 runs
(this meeting so far: 41 of 46)*.

1. Tick **Let me check the picked runs**, fix the picks, then build.
2. Each reviewed case is scored against your choices: *the rule caught X% of the runs you kept*.
3. From 3 reviewed cases on, the app trains a small model on those cases (logistic regression, on
   this computer). It tests the model on each case with that case held out.
4. It switches to the learned picks only when they match you better than the rule did. The note
   under **Pick runs** always says which one is in use.

What the model learns from, per run:

* position in the case and the phase from the rule
* whether it starts or ends a streak of the same view, and how often that view was used
* first or last use of its view
* length
* the time gap before and after the run
* contrast filling (frame 0 compared with the middle frame)
* still image or screen capture
* fluoro store or cine, and the field of view (magnification), where the X-ray system records them
* the twelve picture measurements above (stage 1)

Only these numbers are stored. No images, captions, angles, dates or names. **Forget my picks** clears them.

### Step by step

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
