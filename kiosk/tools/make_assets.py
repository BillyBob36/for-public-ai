"""Turn the published voice and dictionaries into the files the browser downloads.

  python tools/make_assets.py --kitten DIR --misaki DIR --voice danny --weights int4

--kitten  a copy of huggingface.co/KittenML/kitten-tts-2-nano
          at commit 0843ae614780b04e4260c91b601e374c4b81250d (Apache-2.0)
--misaki  the data folder of the misaki 0.9.4 package (Apache-2.0)
"""

import argparse
import gzip
import hashlib
import json
import struct
import tempfile
from pathlib import Path

import numpy as np
import onnxruntime

HERE = Path(__file__).resolve().parent.parent
ROWS = 368  # style rows kept: one per phoneme count, a chunk never goes past 350


def read_safetensors(path):
    raw = Path(path).read_bytes()
    size = struct.unpack("<Q", raw[:8])[0]
    head = json.loads(raw[8 : 8 + size])
    out = {}
    for name, info in head.items():
        if name == "__metadata__":
            continue
        a, b = info["data_offsets"]
        kind = {"F32": np.float32, "F16": np.float16}[info["dtype"]]
        out[name] = np.frombuffer(raw[8 + size + a : 8 + size + b], kind).reshape(info["shape"])
    return out


def lexicon(misaki, kitten):
    """Three sorted blocks: gold, silver, CMUdict. One word per line, then its phonemes."""

    def grown(d):
        extra = {}
        for k, v in d.items():
            if len(k) < 2:
                continue
            if k == k.lower():
                extra[k.capitalize()] = v
            elif k == k.lower().capitalize():
                extra[k.lower()] = v
        return {**extra, **d}

    gold = json.loads((misaki / "us_gold.json").read_text(encoding="utf-8"))
    silver = json.loads((misaki / "us_silver.json").read_text(encoding="utf-8"))
    cmu = json.loads((kitten / "g2p/cmu_misaki_us.json").read_text(encoding="utf-8"))
    known = grown(gold)
    silver = {k: v for k, v in silver.items() if k not in known}
    known |= grown(silver)
    cmu = {k: v for k, v in cmu.items() if k not in known}

    def line(k, v):
        assert "\t" not in k and "\n" not in k, k
        if isinstance(v, str):
            return f"{k}\t{v}"
        # an empty variant means "spell the letters"
        rest = "".join(f"|{tag}:{ps or ''}" for tag, ps in v.items() if tag != "DEFAULT")
        return f"{k}\t{v['DEFAULT']}{rest}"

    blocks = ["\n".join(line(k, d[k]) for k in sorted(d)) for d in (gold, silver, cmu)]
    print("words", len(gold), len(silver), len(cmu))
    return "\0".join(blocks).encode("utf-8")


def speller(kitten):
    """The small model that spells unknown words, one byte per weight, one scale per row."""
    folder = kitten / "g2p/g2p_bart_en_us"
    config = json.loads((folder / "config.json").read_text(encoding="utf-8"))
    weights = read_safetensors(folder / "model.safetensors")
    skip = {"model.encoder.embed_tokens.weight", "model.decoder.embed_tokens.weight", "lm_head.weight"}
    head, blob = {}, bytearray()
    for name in sorted(weights):
        if name in skip and "model.shared.weight" in weights:
            continue
        w = weights[name].astype(np.float32)
        short = name.removeprefix("model.")
        while len(blob) % 4:
            blob.append(0)
        if w.ndim == 2 and min(w.shape) > 1:
            scale = np.abs(w).max(axis=1) / 127
            scale[scale == 0] = 1
            q = np.clip(np.round(w / scale[:, None]), -127, 127).astype(np.int8)
            head[short] = {"shape": list(w.shape), "scale": len(blob), "at": len(blob) + 4 * len(scale)}
            blob += scale.astype("<f4").tobytes() + q.tobytes()
        else:
            head[short] = {"shape": list(w.reshape(-1).shape), "at": len(blob)}
            blob += w.astype("<f4").tobytes()
    meta = json.dumps(
        {"graphemes": config["grapheme_chars"], "phonemes": config["phoneme_chars"], "tensors": head},
        ensure_ascii=False,
    ).encode("utf-8")
    meta += b" " * (-(len(meta) + 4) % 4)
    return struct.pack("<I", len(meta)) + meta + bytes(blob)


def prepared(path):
    """The same weights, with the graph already simplified: the browser opens it faster."""
    options = onnxruntime.SessionOptions()
    options.graph_optimization_level = onnxruntime.GraphOptimizationLevel.ORT_ENABLE_EXTENDED
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        options.optimized_model_filepath = str(Path(folder) / "model.onnx")
        onnxruntime.InferenceSession(str(path), options, providers=["CPUExecutionProvider"])
        return Path(options.optimized_model_filepath).read_bytes()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--kitten", type=Path, required=True)
    parser.add_argument("--misaki", type=Path, required=True)
    parser.add_argument("--voice", default="danny")
    parser.add_argument("--weights", default="int4", choices=["int4", "int8"])
    args = parser.parse_args()

    packs = np.load(args.kitten / "voices_en.npz")
    vocab = json.loads((args.kitten / "vocab.json").read_text(encoding="utf-8"))
    onnx = next(args.kitten.rglob(f"*en*{args.weights}*.onnx"), None) or next(args.kitten.rglob(f"*{args.weights}*.onnx"))
    pack = packs[args.voice].astype(np.float32).reshape(-1, 256)[:ROWS]
    files = {
        "model": prepared(onnx),
        "voice": pack.astype("<f2").tobytes(),
        "lexicon": lexicon(args.misaki, args.kitten),
        "speller": speller(args.kitten),
    }
    out = HERE / "src/data"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob("*"):
        old.unlink()
    index = {"voice": args.voice, "weights": args.weights, "vocab": vocab, "files": {}}
    for name, raw in files.items():
        packed = gzip.compress(raw, 9, mtime=0)
        file = f"{name}-{hashlib.sha256(packed).hexdigest()[:10]}.gz"
        (out / file).write_bytes(packed)
        index["files"][name] = {"file": file, "bytes": len(packed), "raw": len(raw)}
        print(f"{name:8} {len(raw):>10} -> {len(packed):>10}  {file}")
    (out / "index.json").write_text(json.dumps(index), encoding="utf-8", newline="\n")


main()
