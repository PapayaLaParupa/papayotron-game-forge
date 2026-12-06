"""Torna uma textura gerada tileável e deriva normal + roughness.

Uso: python -P seamless.py entrada.png pasta_saida [--size 1024] [--normal-strength 2.0]
Saída: albedo.png, normal.png (OpenGL, Y+), roughness.png, preview_2x2.png
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image


def make_seamless(img):
    # copia deslocada pela metade: as bordas originais vão para o centro;
    # a máscara usa a original no miolo e a deslocada perto das bordas
    h, w = img.shape[:2]
    shifted = np.roll(img, (h // 2, w // 2), axis=(0, 1))
    y = np.abs(np.linspace(-1, 1, h))[:, None]
    x = np.abs(np.linspace(-1, 1, w))[None, :]
    edge = np.clip((np.maximum(x, y) - 0.55) / 0.4, 0, 1)
    mask = (edge * edge * (3 - 2 * edge))[..., None]
    return img * (1 - mask) + shifted * mask


def height_to_normal(height, strength):
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * strength
    n = np.dstack((-dx, dy, np.ones_like(height)))
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return (n * 0.5 + 0.5) * 255


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--size", type=int, default=1024)
    ap.add_argument("--normal-strength", type=float, default=2.0)
    a = ap.parse_args()

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    src = Image.open(a.src).convert("RGB").resize((a.size, a.size), Image.LANCZOS)
    albedo = make_seamless(np.asarray(src, dtype=np.float32))

    lum = albedo @ np.array([0.299, 0.587, 0.114], dtype=np.float32) / 255.0
    lum = (lum - lum.min()) / max(lum.max() - lum.min(), 1e-6)
    # buracos e frestas (escuro) = mais fundo e mais áspero
    rough = 0.55 + 0.4 * (1 - lum)

    Image.fromarray(albedo.clip(0, 255).astype(np.uint8)).save(out / "albedo.png")
    Image.fromarray(height_to_normal(lum, a.normal_strength).astype(np.uint8)).save(out / "normal.png")
    Image.fromarray((rough.clip(0, 1) * 255).astype(np.uint8)).save(out / "roughness.png")
    tile = Image.open(out / "albedo.png")
    prev = Image.new("RGB", (a.size * 2, a.size * 2))
    for i in range(2):
        for j in range(2):
            prev.paste(tile, (i * a.size, j * a.size))
    prev.resize((a.size, a.size)).save(out / "preview_2x2.png")
    print("ok:", out)


if __name__ == "__main__":
    main()
