"""Build the offline speech pack: Whisper (base.en) + the runtime that runs it in the browser.

    python tools/build_speech_pack.py --transformers <dir> --model <dir>
        ->  dist/pci-speech-pack.bin   and   dist/pci-speech-pack.sha256

<dir> for --transformers is node_modules/@huggingface/transformers (npm i @huggingface/transformers@3.8.1).
<dir> for --model is a download of onnx-community/whisper-base.en at commit
51eefc0af78b103839eda9e7e4f4186acc6517fe (the json files plus onnx/encoder_model_quantized.onnx and
onnx/decoder_model_merged_quantized.onnx).

Format: b"PCISPEECH1\\n", an 8-byte little-endian header length, a JSON header listing each file's
name, offset, size and whether it is gzipped, then the file bytes. The app checks the whole file's
SHA-256 against the value built into it before it runs anything from the pack.
Licences: Whisper weights MIT (OpenAI); transformers.js and onnxruntime-web Apache-2.0 / MIT.
"""

import argparse
import gzip
import hashlib
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "dist" / "pci-speech-pack.bin"
MODEL_FILES = ["config.json", "generation_config.json", "preprocessor_config.json", "tokenizer.json",
               "tokenizer_config.json", "onnx/encoder_model_quantized.onnx", "onnx/decoder_model_merged_quantized.onnx"]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--transformers", required=True, type=Path)
    ap.add_argument("--model", required=True, type=Path)
    a = ap.parse_args()
    dist = a.transformers / "dist"
    entries = [("transformers.min.js", dist / "transformers.min.js"),
               ("ort.mjs", dist / "ort-wasm-simd-threaded.jsep.mjs"),
               ("ort.wasm", dist / "ort-wasm-simd-threaded.jsep.wasm")]
    entries += [(f"model/{f}", a.model / f) for f in MODEL_FILES]
    for lic in ("LICENSE",):
        if (a.transformers / lic).exists():
            entries.append(("LICENSE-transformers.txt", a.transformers / lic))

    blobs, header, off = [], {"version": 1, "model": "whisper-base.en", "files": []}, 0
    for name, path in entries:
        data = path.read_bytes()
        gz = not name.endswith(".onnx")             # onnx weights barely compress; the rest shrinks a lot
        if gz:
            data = gzip.compress(data, 9, mtime=0)  # mtime=0 keeps the build reproducible
            data = data[:8] + b"\x02\xff" + data[10:]  # gzip XFL/OS bytes differ by OS and Python version; pin them so every system builds the same bytes
        header["files"].append({"name": name, "offset": off, "size": len(data), "gzip": gz})
        blobs.append(data)
        off += len(data)
    head = json.dumps(header, separators=(",", ":")).encode()
    OUT.parent.mkdir(exist_ok=True)
    with OUT.open("wb") as f:
        f.write(b"PCISPEECH1\n" + struct.pack("<Q", len(head)) + head)
        for b in blobs:
            f.write(b)
    sha = hashlib.sha256(OUT.read_bytes()).hexdigest()
    (OUT.parent / "pci-speech-pack.sha256").write_text(sha + "\n", newline="\n")
    print(f"{OUT.relative_to(ROOT)}  ({OUT.stat().st_size / 1e6:.1f} MB)  sha256 {sha}")


if __name__ == "__main__":
    main()
