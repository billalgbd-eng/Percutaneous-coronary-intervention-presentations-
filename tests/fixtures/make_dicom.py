"""Make a synthetic DICOM study shaped like a Synapse Cardiovascular CD/folder export.

    python tests/fixtures/make_dicom.py <out dir> [--size 128 --frames 12]
    python tests/fixtures/make_dicom.py <out dir> --workflow     (a whole 30-run case + Word report, for Quick deck)

Everything is synthetic: a drawn "vessel tree" moving on a grey background, a coloured
IVUS-like ring, and a fake screen capture. Each file carries a FAKE patient name and ID so
tests can prove those fields never reach a deck. Needs pydicom, numpy, dcmtk and gdcm tools.

Layout:  <out>/DICOMDIR, <out>/README.TXT, <out>/DICOM/ST000001/SE0000nn/IM000001 (no extensions)
"""

import argparse
import datetime as dt
import math
import shutil
import subprocess
from pathlib import Path

import numpy as np
from pydicom.dataset import Dataset, FileMetaDataset
from pydicom.uid import (ExplicitVRLittleEndian, ImplicitVRLittleEndian, generate_uid)

XA, US_MF, SC, ECG = ("1.2.840.10008.5.1.4.1.1.12.1", "1.2.840.10008.5.1.4.1.1.3.1",
                      "1.2.840.10008.5.1.4.1.1.7", "1.2.840.10008.5.1.4.1.1.9.1.1")
FAKE_NAME, FAKE_ID = "TESTPATIENT^SYNTHETIC", "99999999"
STUDY = generate_uid()
T0 = dt.datetime(2000, 1, 1, 9, 0, 0)


def cine(size, frames, seed, bits=8):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:size, 0:size] / size
    out = []
    for f in range(frames):
        ph = 2 * math.pi * f / frames
        img = 0.62 + 0.05 * rng.standard_normal((size, size))
        for k in range(4):              # a few dark curving "vessels" that move with the cardiac phase
            cx = 0.2 + 0.2 * k + 0.03 * math.sin(ph + k)
            d = np.abs(x - (cx + 0.15 * np.sin(3 * y + k + 0.2 * math.sin(ph))))
            img -= 0.45 * np.exp(-(d / (0.012 + 0.004 * k)) ** 2) * (y > 0.1 * k)
        img = np.clip(img, 0, 1)
        out.append((img * (255 if bits <= 8 else 1023)).astype(np.uint8 if bits <= 8 else np.uint16))   # 16-bit container, 10 bits stored
    return np.stack(out)


def ivus(size, frames):
    y, x = np.mgrid[0:size, 0:size] / size - 0.5
    r = np.hypot(x, y)
    out = []
    for f in range(frames):
        g = np.exp(-((r - 0.22 - 0.01 * math.sin(f)) / 0.03) ** 2)
        rgb = np.stack([g * 230, g * 200 + 20 * (r < 0.1), g * 120], -1)
        out.append(np.clip(rgb, 0, 255).astype(np.uint8))
    return np.stack(out)


def base(sop, modality, series, when, explicit=True):
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = sop
    meta.MediaStorageSOPInstanceUID = generate_uid()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian if explicit else ImplicitVRLittleEndian
    ds = Dataset()
    ds.file_meta = meta
    ds.SOPClassUID, ds.SOPInstanceUID = sop, meta.MediaStorageSOPInstanceUID
    ds.PatientName, ds.PatientID, ds.PatientBirthDate = FAKE_NAME, FAKE_ID, "19000101"
    ds.InstitutionName = "SYNTHETIC TEST HOSPITAL"
    ds.StudyInstanceUID, ds.SeriesInstanceUID = STUDY, generate_uid()
    ds.Modality, ds.SeriesNumber, ds.InstanceNumber = modality, series, 1
    ds.StudyDate = ds.AcquisitionDate = ds.ContentDate = when.strftime("%Y%m%d")
    ds.AcquisitionTime = ds.ContentTime = when.strftime("%H%M%S")
    ds.AcquisitionDateTime = when.strftime("%Y%m%d%H%M%S")
    return ds


def pixels(ds, arr, photometric="MONOCHROME2", bits_stored=None):
    rgb = arr.ndim == 4
    ds.SamplesPerPixel = 3 if rgb else 1
    ds.PhotometricInterpretation = photometric
    if rgb:
        ds.PlanarConfiguration = 0
    ds.NumberOfFrames = arr.shape[0]
    ds.Rows, ds.Columns = arr.shape[1], arr.shape[2]
    ds.BitsAllocated = 8 if arr.dtype == np.uint8 else 16
    ds.BitsStored = bits_stored or ds.BitsAllocated
    ds.HighBit, ds.PixelRepresentation = ds.BitsStored - 1, 0
    ds.PixelData = arr.tobytes()


def xa(series, when, size, frames, primary, secondary, bits=8, explicit=True, seed=1):
    ds = base(XA, "XA", series, when, explicit)
    pixels(ds, cine(size, frames, seed, bits), bits_stored=10 if bits > 8 else 8)
    if bits > 8:
        ds.WindowCenter, ds.WindowWidth = 512, 1024
    ds.FrameTime, ds.CineRate = 66.67, 15
    ds.PositionerPrimaryAngle, ds.PositionerSecondaryAngle = primary, secondary
    ds.SeriesDescription = "Coronary"
    return ds


def run(*cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out")
    ap.add_argument("--size", type=int, default=128)
    ap.add_argument("--frames", type=int, default=12)
    a = ap.parse_args()
    out = Path(a.out)
    shutil.rmtree(out, ignore_errors=True)
    tmp = out / "_tmp"
    tmp.mkdir(parents=True)
    S, F = a.size, a.frames
    t = lambda m: T0 + dt.timedelta(minutes=m)
    # (series, name, dataset, compression step) in acquisition order; series numbers deliberately not in time order
    items = [
        (3, xa(3, t(1), S, F, 30, -25), "native"),                                 # LAO 30 CAU 25, explicit, uncompressed
        (1, xa(1, t(2), S, F, -20, 30, bits=16, explicit=False, seed=2), "native"),  # RAO 20 CRA 30, implicit, 10-bit
        (2, xa(2, t(3), S, F, 0, 40, seed=3), "jpeg-sv1"),                         # AP CRA 40, JPEG lossless SV1 (.70)
        (4, xa(4, t(4), S, F, 45, 0, seed=4), "jpeg-p14"),                         # LAO 45, JPEG lossless process 14 (.57)
        (5, xa(5, t(5), S, F, -30, -20, seed=5), "rle"),                           # RAO 30 CAU 20, RLE
        (6, xa(6, t(6), S, F, 40, 25, seed=6), "j2k"),                             # LAO 40 CRA 25, JPEG 2000 lossless
        (7, xa(7, t(7), S, F, -10, -35, seed=7), "jls"),                           # RAO 10 CAU 35, JPEG-LS
        (8, xa(8, t(8), S, F, 90, 0, seed=8), "jpeg-base"),                        # LAO 90 (lateral), JPEG baseline 8-bit
        (9, xa(9, t(9), S, F, 30, 30, seed=9), "jpeg-12bit"),                      # JPEG extended 12-bit (unsupported, reported)
    ]
    items.append((14, xa(14, t(0.5), S, 4, 0, 0, seed=14), "native"))      # 4-frame test shot: auto-skipped
    iv = base(US_MF, "IVUS", 10, t(10))
    pixels(iv, ivus(S, F), "RGB")
    iv.FrameTime, iv.SeriesDescription = 33.3, "IVUS pullback"
    items.append((10, iv, "native"))
    iv2 = base(US_MF, "IVUS", 11, t(11))
    pixels(iv2, ivus(S, F), "RGB")
    iv2.FrameTime = 33.3
    items.append((11, iv2, "jpeg-base"))
    sc = base(SC, "OT", 12, t(12))
    shot = np.full((1, S, S, 3), 40, np.uint8)
    shot[0, 4:14, 4:S // 2] = 255                     # a white bar where a screen capture would print the name
    pixels(sc, shot, "RGB")
    sc.BurnedInAnnotation, sc.SeriesDescription = "YES", "Screen capture"
    items.append((12, sc, "native"))
    ecg = base(ECG, "ECG", 13, t(13))                  # non-image object: must be skipped, not shown as an error
    items.append((13, ecg, "none"))

    ref = out.parent / (out.name + "-ref")
    shutil.rmtree(ref, ignore_errors=True)
    ref.mkdir()
    from PIL import Image
    for series, ds, how in items:
        if "PixelData" in ds:
            arr = np.frombuffer(ds.PixelData, np.uint8 if ds.BitsAllocated == 8 else np.uint16)
            arr = arr[: ds.Rows * ds.Columns * ds.SamplesPerPixel].reshape(ds.Rows, ds.Columns, -1).squeeze()
            if ds.BitsAllocated == 16:          # window 512 / 1024 -> 0..255
                arr = np.clip(arr.astype(float) / 1024 * 255, 0, 255).astype(np.uint8)
            Image.fromarray(arr).convert("RGB").save(ref / f"SE{series:06d}.png")
    for series, ds, how in items:
        d = out / "DICOM" / "ST000001" / f"SE{series:06d}"
        d.mkdir(parents=True, exist_ok=True)
        dst, src = d / "IM000001", tmp / f"s{series}.dcm"
        ds.save_as(src, enforce_file_format=True)
        cmd = {"native": None, "jpeg-sv1": ["dcmcjpeg", "+e1"], "jpeg-p14": ["dcmcjpeg", "+el", "+sv", "6"],
               "jpeg-base": ["dcmcjpeg", "+eb"], "jpeg-12bit": ["dcmcjpeg", "+ee"], "rle": ["gdcmconv", "--rle"],
               "j2k": ["gdcmconv", "--j2k"], "jls": ["gdcmconv", "--jpegls"], "none": None}[how]
        if cmd:
            run(*cmd, str(src), str(dst))
        else:
            shutil.copy(src, dst)
    shutil.rmtree(tmp)
    run("dcmmkdir", "--recurse", "--input-directory", str(out), "--output-file", str(out / "DICOMDIR"), "+I", "DICOM")
    (out / "README.TXT").write_text("This disc contains DICOM images. Synthetic test export.\n")
    print(f"wrote {sum(1 for p in out.rglob('*') if p.is_file())} files to {out}")


REPORT = ["Cardiac catheterisation report", "Patient name: TESTPATIENT SYNTHETIC", "DOB: 01/01/1900", "Hospital number: 99999999",
          "Findings:", "Severe calcified stenosis of the proximal LAD with a CTO of the mid LAD filling via septal collaterals.",
          "Procedure:", "The CTO was crossed with a Gaia Second wire through a Turnpike Spiral microcatheter.",
          "Lesion preparation with Shockwave IVL 3.0 mm, 80 pulses.",
          "A 3.0 x 38 mm Xience stent was deployed and post-dilated with a 3.5 mm NC balloon at 20 atm.",
          "IVUS showed good expansion with an MSA of 7.2 mm2 and no edge dissection.",
          "Final angiography showed TIMI 3 flow with no residual stenosis.", "Conclusion:", "Successful CTO PCI to the LAD."]


def workflow(out):
    """A whole case the way a lab records it: a test shot, six diagnostic views, a working view used again and
    again (with a second check view), two IVUS pullbacks, four final views and a screen capture, exported as
    JPEG Lossless, plus the scribe's report as a Word file with a FAKE name, date of birth and number in it."""
    import zipfile
    shutil.rmtree(out, ignore_errors=True)
    tmp = out / "_tmp"
    tmp.mkdir(parents=True)
    diag = [(30, -25), (-20, 30), (0, 40), (45, 0), (-30, -20), (40, 25)]
    work = [(-20, 30)] * 5 + [(0, 40)] * 2 + [(-20, 30)] * 6 + [(0, 40)] * 2
    seq = [("xa", 0, 0, 4)] + [("xa", p, q, 10) for p, q in diag] + [("xa", p, q, 10) for p, q in work] + [("ivus", 0, 0, 10)] * 2 \
        + [("xa", p, q, 10) for p, q in [(-20, 30), (0, 40), (30, -25), (45, 0)]] + [("sc", 0, 0, 1)]
    for k, (kind, p, q, n) in enumerate(seq):
        when = T0 + dt.timedelta(minutes=k)
        if kind == "xa":
            ds = xa(k + 1, when, 64, n, p, q, seed=k)
        elif kind == "ivus":
            ds = base(US_MF, "IVUS", k + 1, when)
            pixels(ds, ivus(64, n), "RGB")
            ds.FrameTime = 33.3
        else:
            ds = base(SC, "OT", k + 1, when)
            pixels(ds, np.full((1, 64, 64, 3), 40, np.uint8), "RGB")
            ds.BurnedInAnnotation = "YES"
        d = out / "DICOM" / "ST000001" / f"SE{k + 1:06d}"
        d.mkdir(parents=True, exist_ok=True)
        src = tmp / f"s{k}.dcm"
        ds.save_as(src, enforce_file_format=True)
        if kind == "xa":
            run("dcmcjpeg", "+e1", str(src), str(d / "IM000001"))
        else:
            shutil.copy(src, d / "IM000001")
    shutil.rmtree(tmp)
    run("dcmmkdir", "--recurse", "--input-directory", str(out), "--output-file", str(out / "DICOMDIR"), "+I", "DICOM")
    body = "".join(f'<w:p><w:r><w:t xml:space="preserve">{line}</w:t></w:r></w:p>' for line in REPORT)
    with zipfile.ZipFile(out / "Report.docx", "w") as z:
        z.writestr("[Content_Types].xml", '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>')
        z.writestr("word/document.xml", '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/'
                   f'wordprocessingml/2006/main"><w:body>{body}</w:body></w:document>')
    print(f"wrote {len(seq)} series to {out}")


if __name__ == "__main__":
    import sys
    if "--workflow" in sys.argv:
        workflow(Path(sys.argv[1]))
    else:
        main()
