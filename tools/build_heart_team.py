"""Build the Heart Team app from app/heart-team/ into dist/heart-team/.

    python tools/build_heart_team.py

  Heart-Team-Offline.html   hospital PC, double-click. The page's own policy blocks every network connection.
  Heart-Team-Online.html    the same plus the optional AI draft. It can reach api.anthropic.com and nothing else.
  iphone/                   static files for any https host. Open once in Safari, Add to Home Screen, then it runs with no signal.
  claude-page.html          version for a private claude.ai page (AI draft through the viewer's own account).

The angiogram decoders are taken from app/pci-case-deck.html at build time, so there is one copy to maintain.
"""
import base64, hashlib, json, re, struct, sys, zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC, VENDOR, OUT = ROOT / "app" / "heart-team", ROOT / "app" / "vendor", ROOT / "dist" / "heart-team"
AI, NETS = ROOT / "build" / "heart-team-ai", ("ort", "wasm", "anat", "sten")
VERSION = "2.0"
CSP = ("default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'unsafe-inline'; img-src data: blob:; "
       "media-src blob:; worker-src blob:; connect-src {connect}; {extra}form-action 'none'; base-uri 'none'")


def decoders() -> str:
    deck = (ROOT / "app" / "pci-case-deck.html").read_text(encoding="utf-8")
    a = deck.index("const STD_DHT")
    b = deck.index("function synth(c, i)")
    code = deck[a:b]
    code = re.sub(r"if \(location\.hash === '#selftest'\) window\.__pciTest.*\n", "", code)
    code = code.replace("  else img = synth(c, i);\n", "")
    if "synth(" in code or "function dcmOpen" not in code or "function seek" not in code:
        sys.exit("the decoder block in app/pci-case-deck.html has changed; check decoders()")
    # any series description that could hold a name is dropped
    return "const nameRisk = t => !/^[a-z0-9 .\\-/]{1,30}$/i.test(t) || /\\d{5,}/.test(t) || /[A-Z]{4,}/.test(t);\n" + code


def script(code: str) -> str:
    return "<script>" + code.replace("</script", "<\\/script") + "</script>"


def libs() -> str:
    out = [script((VENDOR / n).read_text(encoding="utf-8")) for n in
           ("pako_inflate.min.js", "UTIF.js", "openjpegwasm_decode.js", "charlswasm_decode.js", "jpeg-lossless.js")]
    for i, n in (("wasm-j2k", "openjpegwasm_decode.wasm"), ("wasm-jls", "charlswasm_decode.wasm")):
        out.append(f'<script type="application/octet-stream" id="{i}">{base64.b64encode((VENDOR / n).read_bytes()).decode()}</script>')
    return "\n".join(out)


def models(inline: bool) -> str:
    if not (AI / "anat.bin").exists():
        sys.exit("run python tools/heart_team_model.py first")
    return "\n" + "\n".join(f'<script type="application/octet-stream" id="ai-{n}">{base64.b64encode((AI / (n + ".bin")).read_bytes()).decode()}</script>' for n in NETS) if inline else ""


def page(edition: str, head: str, inline: bool = False) -> str:
    s = (SRC / "index.html").read_text(encoding="utf-8")
    app = (SRC / "app.js").read_text(encoding="utf-8").replace("__EDITION__", edition).replace("__VERSION__", VERSION)
    for mark, body in (("<!--HEAD-->", head), ("<!--LIBS-->", libs() + models(inline)), ("<script>/*SYNTAX*/</script>", script((SRC / "syntax.js").read_text(encoding="utf-8"))),
                       ("<script>/*GUIDELINES*/</script>", script((SRC / "guidelines.js").read_text(encoding="utf-8"))),
                       ("<script>/*DECODERS*/</script>", script(decoders())), ("<script>/*APP*/</script>", script(app)), ("<script>/*READER*/</script>", script((SRC / "reader.js").read_text(encoding="utf-8"))),
                       ("<script>/*VIEW*/</script>", script("const AUTO_VIEW = " + (SRC / "view.json").read_text(encoding="utf-8") + ";\nconst AUTO_VALID = " + json.dumps((SRC / "validation.html").read_text(encoding="utf-8")) + ";")),
                       ("/*AUTO*/", (SRC / "auto.js").read_text(encoding="utf-8"))):
        if s.count(mark) != 1:
            sys.exit(f"marker {mark} not found once")
        s = s.replace(mark, body)
    return s


def meta(connect: str, extra: str = "") -> str:
    return f'<meta http-equiv="Content-Security-Policy" content="{CSP.format(connect=connect, extra=extra)}"><meta name="referrer" content="no-referrer">'


def icon(n: int) -> bytes:      # white tile with a red forked vessel
    def dist(px, py, ax, ay, bx, by):
        t = max(0, min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)))
        return ((px - ax - t * (bx - ax)) ** 2 + (py - ay - t * (by - ay)) ** 2) ** .5
    segs = [(.5, .14, .5, .42, .075), (.5, .42, .28, .84, .055), (.5, .42, .74, .82, .055), (.62, .61, .82, .58, .035)]
    rows = b""
    for y in range(n):
        rows += b"\0"
        for x in range(n):
            u, v = (x + .5) / n, (y + .5) / n
            c = max(0, min(1, max(w - dist(u, v, a, b, e, f) for a, b, e, f, w in segs) * n + .5))
            rows += bytes(round(255 + (k - 255) * c) for k in (184, 15, 28))
    ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", n, n, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(rows, 9)) + ch(b"IEND", b"")


SW = """// Keeps the app on the device. It holds the program only, never case data.
const V = 'heart-team-__HASH__', FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'ai/ort.bin', 'ai/wasm.bin', 'ai/anat.bin', 'ai/sten.bin'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('heart-team-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, {ignoreSearch: true}).then(r => r || fetch(e.request))); });
"""


def write(p: Path, data) -> None:
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(data if isinstance(data, bytes) else data.encode("utf-8"))
    print(f"{p.relative_to(ROOT)}  {p.stat().st_size / 1024:.0f} KB")


def main() -> None:
    write(OUT / "Heart-Team-Offline.html", page("offline", meta("blob:"), True))
    write(OUT / "Heart-Team-Online.html", page("online", meta("https://api.anthropic.com blob:"), True))
    write(OUT / "claude-page.html", page("claude", ""))
    for e, c in (("offline", "blob:"), ("online", "https://api.anthropic.com blob:")):      # the same pages without the 73 MB of networks, for quick tests
        write(ROOT / "build" / "test" / f"{e}.html", page(e, meta(c)))
    for n in NETS:
        for d in ("iphone/ai", "ai"):
            write(OUT / d / (n + ".bin"), (AI / (n + ".bin")).read_bytes())
    phone = page("offline", meta("'self'", "worker-src 'self' blob:; manifest-src 'self'; ").replace("img-src data: blob:", "img-src 'self' data: blob:") +
                 '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">'
                 '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Heart Team">')
    write(OUT / "iphone" / "index.html", phone.replace("worker-src blob:; ", "", 1))
    write(OUT / "iphone" / "sw.js", SW.replace("__HASH__", hashlib.sha256(phone.encode()).hexdigest()[:12]))
    write(OUT / "iphone" / "manifest.webmanifest", json.dumps({"name": "Heart Team angiogram review", "short_name": "Heart Team", "start_url": "./", "display": "standalone", "background_color": "#ffffff", "theme_color": "#ffffff",
          "icons": [{"src": "icon-180.png", "sizes": "180x180", "type": "image/png"}, {"src": "icon-512.png", "sizes": "512x512", "type": "image/png"}]}, indent=1))
    write(OUT / "iphone" / "icon-180.png", icon(180))
    write(OUT / "iphone" / "icon-512.png", icon(512))


if __name__ == "__main__":
    main()
