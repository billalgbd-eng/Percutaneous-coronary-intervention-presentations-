"""Build the offline, single-file version of the app.

    python tools/build_offline.py        ->  dist/pci-case-deck-offline.html
    python tools/build_offline.py --all-in-one
        ->  also dist/PCI-Case-Deck.html (speech engine inside, ~110 MB)
            and dist/PCI-Case-Deck-Windows.zip (that file + desktop launcher + read-me)

The result has every library inlined and a Content-Security-Policy that forbids
all network connections, so patient media opened in it cannot leave the computer.
Open it by double-clicking (Chrome or Edge).
"""

import base64
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "app" / "pci-case-deck.html"
VENDOR = ROOT / "app" / "vendor"
OUT = ROOT / "dist" / "pci-case-deck-offline.html"

# No connect-src/default-src sources: fetch, XHR, WebSocket, remote images/fonts all blocked.
# connect-src allows only blob: (in-memory objects, never the network) so the engine can read its own
# binary from memory. 'wasm-unsafe-eval' and blob: let the speech engine (WebAssembly + scripts held in memory, from the
# hash-checked speech pack) run; neither can reach the network.
CSP = ("default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'unsafe-inline'; "
       "img-src data: blob:; media-src data: blob:; font-src data:; worker-src blob:; "
       "connect-src blob:; form-action 'none'; base-uri 'none'")

LIBS = {
    "jszip.min.js": "jszip.min.js",
    "pptxgen.bundle.js": "pptxgen.bundle.js",
    "mp4-muxer.js": "mp4-muxer.js",
    "pako_inflate.min.js": "pako_inflate.min.js",
    "UTIF.js": "UTIF.js",
    "openjpegwasm_decode.js": "openjpegwasm_decode.js",   # DICOM JPEG 2000
    "charlswasm_decode.js": "charlswasm_decode.js",       # DICOM JPEG-LS
    "pdf.min.js": "pdf.min.js",                           # reading PDF reports (pdf.js)
}


def main() -> None:
    page = SRC.read_text(encoding="utf-8")

    # Drop web fonts; the system font stack in the CSS takes over.
    page = re.sub(r'<link[^>]+fonts\.(googleapis|gstatic)\.com[^>]*>\n?', "", page)

    def inline(m: re.Match) -> str:
        name = m.group(1).rsplit("/", 1)[-1]
        if name not in LIBS:
            sys.exit(f"unknown external script: {m.group(1)}")
        code = (VENDOR / LIBS[name]).read_text(encoding="utf-8")
        code = code.replace("</script", "<\\/script")  # keep the HTML parser out of the code
        return f"<script>/* {name} (see app/vendor for licence) */\n{code}\n</script>"

    sha_file = ROOT / "dist" / "pci-speech-pack.sha256"
    if not sha_file.exists():
        sys.exit("build the speech pack first: python tools/build_speech_pack.py ...")
    page = page.replace("__SPEECH_SHA__", sha_file.read_text().strip())

    page, n = re.subn(r'<script src="(https://[^"]+)"></script>', inline, page)

    # ES-module libraries: the page imports them from a CDN online; offline they are inlined as classic scripts
    def module(m: re.Match) -> str:
        code = (VENDOR / m.group(1)).read_text(encoding="utf-8").replace("</script", "<\\/script")
        return f"<script>/* {m.group(1)} (see app/vendor for licence) */\n{code}\n</script>"
    page, k = re.subn(r'<script type="module" data-vendor="([^"]+)">.*?</script>', module, page, flags=re.S)
    if k != 1:
        sys.exit(f"expected 1 module library, inlined {k}")

    # WebAssembly decoders: carried inside the page as base64 data (never executed as script)
    def wasm(m: re.Match) -> str:
        data = base64.b64encode((VENDOR / m.group(2)).read_bytes()).decode("ascii")
        return f'<script type="application/octet-stream" id="{m.group(1)}">{data}</script>'
    page, w = re.subn(r'<script type="application/octet-stream" id="(wasm-[a-z0-9]+)" data-src="https://[^"]+/([^"/]+)"></script>', wasm, page)
    if w != 2:
        sys.exit(f"expected 2 WebAssembly decoders, embedded {w}")
    # Worker code kept as text and started from a blob: URL (the PDF reader's worker)
    def worker(m: re.Match) -> str:
        code = (VENDOR / m.group(2)).read_text(encoding="utf-8").replace("</script", "<\\/script")
        return f'<script type="text/plain" id="{m.group(1)}">{code}</script>'
    page, wk = re.subn(r'<script type="text/plain" id="(lib-[a-z0-9]+)" data-src="https://[^"]+/([^"/]+)"></script>', worker, page)
    if wk != 1:
        sys.exit(f"expected 1 worker library, inlined {wk}")
    if n != len(LIBS):
        sys.exit(f"expected {len(LIBS)} external scripts, inlined {n}")
    if re.search(r'(src|href)="https?://', page) or "cdn.jsdelivr" in page or "cdnjs.cloudflare" in page:
        sys.exit("an external reference is still in the page")

    doc = ("<!doctype html><html lang=en><head><meta charset=utf-8>"
           f'<meta http-equiv="Content-Security-Policy" content="{CSP}">'
           '<meta name=viewport content="width=device-width,initial-scale=1">'
           "<style>body{margin:0}[hidden]{display:none!important}img{max-width:100%}</style>"
           f"</head><body>{page}</body></html>")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(doc, encoding="utf-8", newline="\n")   # same bytes on Windows and Linux
    print(f"{OUT.relative_to(ROOT)}  ({OUT.stat().st_size / 1024:.0f} KB)")
    if "--all-in-one" in sys.argv:
        all_in_one(doc, sha_file.read_text().strip())


def all_in_one(doc: str, sha: str) -> None:
    """One file holding app + speech engine. The engine is a non-script data block
    (type=application/octet-stream never runs); the app checks its SHA-256 before use."""
    import hashlib
    pack = (ROOT / "dist" / "pci-speech-pack.bin").read_bytes()
    if hashlib.sha256(pack).hexdigest() != sha:
        sys.exit("dist/pci-speech-pack.bin does not match dist/pci-speech-pack.sha256")
    blob = base64.b64encode(pack).decode("ascii")
    one = ROOT / "dist" / "PCI-Case-Deck.html"
    with one.open("w", encoding="utf-8", newline="\n") as f:
        f.write(doc[: -len("</body></html>")])
        f.write('<script type="application/octet-stream" id="speechpack-embed">')
        f.write(blob)
        f.write("</script></body></html>")
    print(f"{one.relative_to(ROOT)}  ({one.stat().st_size / 1e6:.0f} MB)")
    (ROOT / "dist" / "PCI-Case-Deck.sha256").write_text(hashlib.sha256(one.read_bytes()).hexdigest() + "\n", newline="\n")
    win = ROOT / "tools" / "windows"
    z = ROOT / "dist" / "PCI-Case-Deck-Windows.zip"
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        zf.write(one, "PCI-Case-Deck/PCI-Case-Deck.html")
        for name in ("Start PCI Case Deck.bat", "READ ME.txt", "FELLOW GUIDE - clinical meeting.txt"):
            # Windows line endings so Notepad and cmd.exe read them properly
            zf.writestr("PCI-Case-Deck/" + name, (win / name).read_text(encoding="utf-8").replace("\r\n", "\n").replace("\n", "\r\n"))
    print(f"{z.relative_to(ROOT)}  ({z.stat().st_size / 1e6:.0f} MB)")
    mac = ROOT / "tools" / "mac"
    zm = ROOT / "dist" / "PCI-Case-Deck-Mac.zip"
    with zipfile.ZipFile(zm, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        zf.write(one, "PCI-Case-Deck/PCI-Case-Deck.html")
        for name, mode in (("Start PCI Case Deck.command", 0o755), ("READ ME.txt", 0o644)):
            info = zipfile.ZipInfo("PCI-Case-Deck/" + name, date_time=(2026, 1, 1, 0, 0, 0))
            info.external_attr = (0o100000 | mode) << 16      # executable bit survives Archive Utility
            info.create_system = 3                            # unix permissions
            info.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(info, (mac / name).read_text(encoding="utf-8").replace("\r\n", "\n"))
    print(f"{zm.relative_to(ROOT)}  ({zm.stat().st_size / 1e6:.0f} MB)")


if __name__ == "__main__":
    main()
