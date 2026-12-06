#!/usr/bin/env python3
"""Baixa os GGUFs do Hugging Face com retomada e confere o SHA-256 informado pela API do HF.

Uso: fetch_models.py RAIZ_DO_GEMX
"""
import hashlib
import json
import sys
import urllib.request
from pathlib import Path

MODELS = [
    # (repositorio, arquivo, destino relativo a RAIZ)
    ("LocalAI-io/GEM-X-GGUF", "gem-x-contact-f32.gguf", "generated/reference"),
    ("LocalAI-io/GEM-X-GGUF", "vitpose-f32.gguf", "generated/reference"),
    ("LocalAI-io/GEM-X-GGUF", "yolox-f32.gguf", "generated/reference"),
    ("LocalAI-io/sam-3d-body-dinov3-GGUF", "body-dinov3-f32.gguf", "sam3d.cpp/generated/models/sam-3d-body-dinov3"),
    ("LocalAI-io/sam-3d-body-dinov3-GGUF", "body-pose-branch-f32.gguf", "sam3d.cpp/generated/models/sam-3d-body-dinov3"),
    ("LocalAI-io/sam-3d-body-dinov3-GGUF", "mhr-lod1-f32.gguf", "sam3d.cpp/generated/models/mhr-public"),
]


def remote_info(repo):
    with urllib.request.urlopen(f"https://huggingface.co/api/models/{repo}?blobs=true", timeout=60) as r:
        data = json.load(r)
    return {s["rfilename"]: (s.get("size"), (s.get("lfs") or {}).get("sha256")) for s in data["siblings"]}


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(8 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url, dest, size):
    part = dest.with_suffix(dest.suffix + ".part")
    have = part.stat().st_size if part.exists() else 0
    req = urllib.request.Request(url)
    if have:
        req.add_header("Range", f"bytes={have}-")
    with urllib.request.urlopen(req, timeout=120) as r:
        mode = "ab" if have and r.status == 206 else "wb"
        if mode == "wb":
            have = 0
        with open(part, mode) as f:
            last = -1
            while True:
                chunk = r.read(8 << 20)
                if not chunk:
                    break
                f.write(chunk)
                have += len(chunk)
                pct = int(100 * have / size) if size else 0
                if pct // 10 != last:
                    last = pct // 10
                    print(f"    {dest.name}: {pct}%", flush=True)
    part.replace(dest)


def main():
    root = Path(sys.argv[1]).resolve()
    infos = {}
    for repo, name, sub in MODELS:
        if repo not in infos:
            infos[repo] = remote_info(repo)
        size, digest = infos[repo][name]
        dest = root / sub / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        if dest.exists() and dest.stat().st_size == size:
            print(f"  ok (ja existe): {name}")
            continue
        print(f"  baixando {name} ({size / 1e6:.0f} MB)", flush=True)
        for attempt in range(1, 4):
            try:
                download(f"https://huggingface.co/{repo}/resolve/main/{name}", dest, size)
                break
            except OSError as e:
                print(f"    falhou ({e}); tentativa {attempt}/3, retomando...", flush=True)
        else:
            sys.exit(f"nao consegui baixar {name}")
        if dest.stat().st_size != size or (digest and sha256(dest) != digest):
            dest.unlink()
            sys.exit(f"{name}: tamanho ou SHA-256 nao confere; apaguei para baixar de novo")
        print(f"  ok: {name} (SHA-256 conferido)")


if __name__ == "__main__":
    main()
