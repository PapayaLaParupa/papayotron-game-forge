"""Extrai a sujeira de um desenho gerado comparando com o render limpo da peça.

O render limpo precisa ter o mesmo enquadramento do desenho (vista frontal
ortográfica, mesma proporção). Tudo que no desenho está mais escuro que o
limpo vira sujeira.

Uso: python -P dirt_mask.py desenho.png render_limpo.png pasta_saida [--threshold 0.04] [--blur 2]
Saída: dirt_mask.png (branco = sujo), dirt_color.png (cor da sujeira, para projetar)
"""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def lum(img):
    return np.asarray(img, dtype=np.float32) @ np.array([0.299, 0.587, 0.114], dtype=np.float32) / 255.0


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("drawing")
    ap.add_argument("clean")
    ap.add_argument("out")
    ap.add_argument("--threshold", type=float, default=0.04)
    ap.add_argument("--blur", type=float, default=2.0)
    a = ap.parse_args()

    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    clean = Image.open(a.clean).convert("RGB")
    drawing = Image.open(a.drawing).convert("RGB").resize(clean.size, Image.LANCZOS)

    # normaliza a exposição: a mediana do desenho passa a bater com a do limpo
    d, c = lum(drawing), lum(clean)
    d = d * (np.median(c) / max(np.median(d), 1e-6))

    diff = np.clip(c - d - a.threshold, 0, None)
    mask = np.clip(diff / max(np.percentile(diff, 99), 1e-6), 0, 1)
    mask_img = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(a.blur))
    mask_img.save(out / "dirt_mask.png")

    rgba = drawing.copy()
    rgba.putalpha(mask_img)
    rgba.save(out / "dirt_color.png")
    print(f"ok: {out}  cobertura suja = {float((np.asarray(mask_img) > 32).mean()):.1%}")


if __name__ == "__main__":
    main()
