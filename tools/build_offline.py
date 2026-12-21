"""Build the offline, single-file version of the app.

    python tools/build_offline.py        ->  dist/pci-case-deck-offline.html

The result has every library inlined and a Content-Security-Policy that forbids
all network connections, so patient media opened in it cannot leave the computer.
Open it by double-clicking (Chrome or Edge).
"""

import re
import sys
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
    if n != len(LIBS):
        sys.exit(f"expected {len(LIBS)} external scripts, inlined {n}")
    if re.search(r'(src|href)="https?://', page):
        sys.exit("an external reference is still in the page")

    doc = ("<!doctype html><html lang=en><head><meta charset=utf-8>"
           f'<meta http-equiv="Content-Security-Policy" content="{CSP}">'
           '<meta name=viewport content="width=device-width,initial-scale=1">'
           "<style>body{margin:0}[hidden]{display:none!important}img{max-width:100%}</style>"
           f"</head><body>{page}</body></html>")
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(doc, encoding="utf-8")
    print(f"{OUT.relative_to(ROOT)}  ({OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
