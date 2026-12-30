"""Make a synthetic week for the clinical-meeting mode: four small PCI studies and their reports kept apart.

    python tests/fixtures/make_meeting.py <out dir>

<out>/Studies/Export 1..4/DICOM/...   four studies, each with its own FAKE patient name, number, accession and date
<out>/Reports/*.pdf                   five text PDFs: each study's report found a different way, plus one that matches none

  case 1  report quotes the accession number       operator "Dr Testop" (the user in the test)
  case 2  report quotes the hospital number only
  case 3  report file is named after the (fake) patient
  case 4  report gives only the procedure date and time (no name, number or accession)
  extra   a report from another day: must not be matched

Every identifier is made up. Needs pydicom and numpy.
"""

import datetime as dt
import shutil
import sys
from pathlib import Path

import numpy as np
from pydicom.uid import generate_uid

sys.path.insert(0, str(Path(__file__).parent))
import make_dicom as md  # noqa: E402

CASES = [
    # name, number, accession, start, operator
    ("ALPHATEST^ONE", "90000001", "ACC1001", dt.datetime(2000, 1, 3, 9, 0), "Dr A Testop"),
    ("BRAVOTEST^TWO", "90000002", "ACC1002", dt.datetime(2000, 1, 3, 11, 30), "Dr B Otherdoc"),
    ("CHARLIETEST^THREE", "90000003", "ACC1003", dt.datetime(2000, 1, 4, 10, 0), "Dr C Otherdoc"),
    ("DELTATEST^FOUR", "90000004", "ACC1004", dt.datetime(2000, 1, 5, 14, 0), "Dr A Testop"),
]

BODY = [
    "Allergies: NKDA",
    "CIN risk: Low",
    "Contrast reaction: None",
    "Access: Right radial 6F",
    "Attending: Dr Q Supervisor",
    "Clinical history:",
    "66-year-old male referred with NSTEMI after presenting with chest pain at rest.",
    "Previous PCI to the RCA in 2021, defaulted on medication. Type 2 diabetes and hypertension.",
    "Bloods: Hb 132 g/L, creatinine 88 umol/L, peak troponin 1450 ng/L.",
    "ECG: Sinus rhythm with ST depression in V4 to V6.",
    "Echo: LVEF 50% with anterior hypokinesia.",
    "Case discussed with Dr Uniform Victor.",
    "Oscar Papa",
    "Cardiac Physiologist",
    "Quebec Romeo Radiographer",
    "Sierra Tango RN Scrub",
    "Findings: Severe calcified stenosis of the proximal LAD. Moderate disease in the RCA.",
    "Procedure:",
    "The LAD was wired with a Sion Blue wire.",
    "Victor Whiskey (radiographer) assisted with imaging.",
    "Pre-dilatation with a 2.5 mm NC balloon. Shockwave IVL 3.0 mm, 60 pulses.",
    "A Xience 3.0 x 28 mm stent was deployed, followed by POT with a 3.5 mm NC balloon.",
    "Final angiography showed TIMI 3 flow with no dissection.",
    "Complications: None.",
    "Conclusion: Successful PCI to the proximal LAD after IVL.",
    "Plan: Continue DAPT for 12 months. Staged PCI to the RCA if symptoms persist.",
]


def pdf(lines, path):
    """A minimal one-page text PDF (Helvetica)."""
    esc = lambda t: t.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")  # noqa: E731
    ops, y = ["BT /F1 10 Tf"], 800
    for line in lines:
        ops.append(f"1 0 0 1 50 {y} Tm ({esc(line)}) Tj")
        y -= 15
    ops.append("ET")
    stream = "\n".join(ops).encode("latin-1")
    objs = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
            b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
            b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
            b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream"]
    out, offs = bytearray(b"%PDF-1.4\n"), []
    for i, o in enumerate(objs, 1):
        offs.append(len(out))
        out += b"%d 0 obj\n" % i + o + b"\nendobj\n"
    xref = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objs) + 1)
    for o in offs:
        out += b"%010d 00000 n \n" % o
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objs) + 1, xref)
    path.write_bytes(bytes(out))


def study(out, name, pid, acc, t0, seed):
    """Test shot, 3 diagnostic views, a working view (one fluoro store among the cines), IVUS, 2 final views."""
    md.STUDY = generate_uid()
    md.FAKE_NAME, md.FAKE_ID = name, pid
    seq = [("xa", 0, 0, 4)] + [("xa", p, q, 8) for p, q in [(30, -25), (-20, 30), (45, 0)]] \
        + [("xa", -20, 30, 8)] * 2 + [("fluoro", -20, 30, 8)] + [("xa", -20, 30, 8)] * 2 + [("ivus", 0, 0, 8)] \
        + [("xa", p, q, 8) for p, q in [(-20, 30), (30, -25)]]
    for k, (kind, p, q, n) in enumerate(seq):
        when = t0 + dt.timedelta(minutes=2 * k)
        if kind == "ivus":
            ds = md.base(md.US_MF, "IVUS", k + 1, when)
            md.pixels(ds, md.ivus(48, n), "RGB")
            ds.FrameTime = 33.3
        else:
            ds = md.xa(k + 1, when, 48, n, p, q, seed=seed + k)
            ds.RadiationSetting = "SC" if kind == "fluoro" else "GR"
            ds.IntensifierSize = 250 if k > 3 else 310
        ds.StudyDate, ds.StudyTime, ds.AccessionNumber = t0.strftime("%Y%m%d"), t0.strftime("%H%M%S"), acc
        d = out / "DICOM" / f"SE{k + 1:06d}"
        d.mkdir(parents=True, exist_ok=True)
        ds.save_as(d / "IM000001", enforce_file_format=True)
    return len(seq)


def main(out):
    shutil.rmtree(out, ignore_errors=True)
    (out / "Reports").mkdir(parents=True)
    for i, (name, pid, acc, t0, op) in enumerate(CASES):
        n = study(out / "Studies" / f"Export {i + 1}", name, pid, acc, t0, 10 * i)
        sur, giv = name.split("^")
        head = ["Cardiac catheterisation report", f"Patient name: {sur} {giv}", "DOB: 01/01/1900", f"Operator: {op}"]
        if i == 0:
            head += [f"Accession number: {acc}"]
        elif i == 1:
            head += [f"Hospital number: {pid[:4]} {pid[4:]}"]
        elif i == 3:
            head += [f"Procedure date: {t0:%d/%m/%Y} {t0:%H:%M}"]
        lines = head if i in (0, 1) else [x for x in head if not x.startswith("Patient name")]   # 3: file name only; 4: date + time only
        fname = {0: "Report A.pdf", 1: "Report B.pdf", 2: f"{sur} {giv} cath report.pdf", 3: "Report D.pdf"}[i]
        body = [b.replace("66-year-old male referred", f"Mr {sur.title()} is a 66-year-old male referred") if i == 0 else b for b in BODY]
        pdf(lines + body, out / "Reports" / fname)
        print(f"case {i + 1}: {n} series, report {fname}")
    pdf(["Cardiac catheterisation report", "Operator: Dr Z Elsewhere", "Procedure date: 01/02/2000 09:00"] + BODY,
        out / "Reports" / "Report E.pdf")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
