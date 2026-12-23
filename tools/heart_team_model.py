"""Fetch the two reading networks and the runtime, check them, shrink them, and store them in build/heart-team-ai/ (not in git).

    pip install onnx numpy && python tools/heart_team_model.py

Networks: DxAssist angiography v0.3.0, MIT licence, huggingface.co/Fmalejki/dxassist-angiography. Runtime: ONNX Runtime Web 1.31.1, MIT.
Weights are stored as 8-bit integers per channel and expanded when loaded; the arithmetic stays 32-bit.
"""
import gzip, hashlib, io, tarfile, urllib.request
from pathlib import Path

import numpy as np
import onnx
from onnx import TensorProto as T, helper as h, numpy_helper as nh

OUT = Path(__file__).resolve().parent.parent / "build" / "heart-team-ai"
HF = "https://huggingface.co/Fmalejki/dxassist-angiography/resolve/main/"
NPM = "https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.31.1.tgz"
SHA = {"anat": "41f116d5f18c0f89226f31dca30fd72be861e828b37d163b023425705fd35f65",
       "sten": "31352c9391e201965acca63b10482a8f0c9e8b2a8985a4bcc6733c3bff42f5f0",
       "ort": "51bd7168175767324ab0acfcfc4ca94a096a3826e3ebac9ccc4f195eb865f8dd",
       "wasm": "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d"}


def get(url: str) -> bytes:
    with urllib.request.urlopen(url) as r:
        return r.read()


def check(name: str, data: bytes) -> bytes:
    if hashlib.sha256(data).hexdigest() != SHA[name]:
        raise SystemExit(f"{name}: the download is not the version this app was tested with")
    return data


def shrink(name: str, data: bytes) -> bytes:
    m = onnx.load_from_string(data)
    g, use, new, pre = m.graph, {}, [], []
    for x in g.node:
        for i in x.input:
            use.setdefault(i, []).append(x.op_type)
    for t in g.initializer:
        a = nh.to_array(t)
        if a.dtype != np.float32 or a.size <= 2000 or a.ndim < 2:
            new.append(t)
            continue
        ax = 1 if all(o == "MatMul" for o in use[t.name]) else 0
        s = np.maximum(np.abs(a).max(tuple(i for i in range(a.ndim) if i != ax)), 1e-12) / 127
        shape = [1] * a.ndim
        shape[ax] = -1
        q = np.clip(np.round(a / s.reshape(shape)), -127, 127).astype(np.int8)
        new += [nh.from_array(q, t.name + "_q"), nh.from_array(s.astype(np.float32), t.name + "_s"), nh.from_array(np.zeros(len(s), np.int8), t.name + "_z")]
        pre.append(h.make_node("DequantizeLinear", [t.name + "_q", t.name + "_s", t.name + "_z"], [t.name], axis=ax, name=t.name + "_dq"))
    nodes = pre + list(g.node)
    if name == "anat":      # pooled encoder features, used to recognise the view
        last = [x for x in g.node if "/enc/" in x.name and x.op_type == "Relu"][-1].output[0]
        nodes.append(h.make_node("GlobalAveragePool", [last], ["feat"]))
        g.output.append(h.make_tensor_value_info("feat", T.FLOAT, [1, 512, 1, 1]))
    del g.initializer[:], g.node[:]
    g.initializer.extend(new)
    g.node.extend(nodes)
    onnx.checker.check_model(m)
    return m.SerializeToString()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    parts = {n: shrink(n, check(n, get(HF + f"seg_model_{n}.onnx"))) for n in ("anat", "sten")}
    with tarfile.open(fileobj=io.BytesIO(get(NPM))) as t:
        parts["ort"] = check("ort", t.extractfile("package/dist/ort.wasm.bundle.min.mjs").read())
        parts["wasm"] = check("wasm", t.extractfile("package/dist/ort-wasm-simd-threaded.wasm").read())
    for n, d in parts.items():
        (OUT / f"{n}.bin").write_bytes(gzip.compress(d, 9, mtime=0))
        print(n, (OUT / f"{n}.bin").stat().st_size)


if __name__ == "__main__":
    main()
