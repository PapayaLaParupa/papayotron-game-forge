"""Build matched visual comparison boards from existing images. No image generation.

Metrics are descriptive 8-bit sRGB luma (Pillow L/Rec.601), not an artistic score.
Requires Pillow. All input files stay unchanged. Outputs a board and a JSON sidecar.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps


def parse_row(value: str) -> tuple[str, list[Path]]:
    parts = value.split("|")
    if len(parts) not in (3, 4) or not parts[0].strip() or any(not p.strip() for p in parts[1:]):
        raise argparse.ArgumentTypeError("Use 'title|reference|game' or 'title|reference|before|after'")
    return parts[0].strip(), [Path(p.strip()) for p in parts[1:]]


def metrics(img: Image.Image) -> dict:
    hist = img.convert("L").histogram()
    count = sum(hist)
    def pct(quantile: float) -> float:
        threshold = count * quantile
        acc = 0
        for value, frequency in enumerate(hist):
            acc += frequency
            if acc >= threshold:
                return round(value / 255, 4)
        return 1.0
    return {
        "width": img.width,
        "height": img.height,
        "mean_luma": round(sum(i * n for i, n in enumerate(hist)) / (count * 255), 4),
        "p05_luma": pct(.05),
        "p50_luma": pct(.50),
        "p95_luma": pct(.95),
        "pct_luma_below_0.05": round(100 * sum(hist[:13]) / count, 2),
        "pct_luma_above_0.95": round(100 * sum(hist[243:]) / count, 2)
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--row", type=parse_row, action="append", required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--labels", help="Optional comma-separated column labels, e.g. Before,After")
    parser.add_argument("--width", type=int, default=720, help="Cell width in pixels")
    parser.add_argument("--height", type=int, default=405, help="Cell height in pixels")
    args = parser.parse_args()
    if not (240 <= args.width <= 1920 and 160 <= args.height <= 1200 and len(args.row) <= 16):
        parser.error("Use width 240–1920, height 160–1200 and at most 16 rows")
    out = args.out.resolve()
    sidecar = out.with_suffix(".json")
    if out.suffix.lower() not in (".jpg", ".jpeg", ".png"):
        parser.error("Output must be .jpg, .jpeg or .png")
    if out.exists() or sidecar.exists():
        parser.error("Choose a fresh output filename (board or sidecar already exists)")
    if not out.parent.is_dir():
        parser.error("Output directory must already exist")
    columns = len(args.row[0][1])
    if any(len(paths) != columns for _, paths in args.row):
        parser.error("Each row must have the same number of images")
    labels = ([s.strip() for s in args.labels.split(",")] if args.labels
              else (["REFERENCE", "GAME"] if columns == 2 else ["REFERENCE", "BEFORE", "AFTER"]))
    if len(labels) != columns or not all(labels):
        parser.error("Supply one label per column")
    w, h, margin, title_h, label_h = args.width, args.height, 12, 34, 28
    total_w = columns * w + (columns + 1) * margin
    total_h = len(args.row) * (title_h + label_h + h + margin) + margin
    if total_w * total_h > 70_000_000:
        parser.error("Requested board too large; split rows or reduce cell dimensions")
    board = Image.new("RGB", (total_w, total_h), "#171d23")
    draw = ImageDraw.Draw(board)
    try:
        title_font = ImageFont.truetype("arial.ttf", 19)
        label_font = ImageFont.truetype("arial.ttf", 15)
    except OSError:
        title_font = ImageFont.load_default(size=19)
        label_font = ImageFont.load_default(size=15)
    report = {
        "note": "Metrics are descriptive of source images, including HUD/letterboxing where present; no quality grade. Compare matched cameras and conditions.",
        "rows": []
    }
    for ri, (title, paths) in enumerate(args.row):
        y = margin + ri * (title_h + label_h + h + margin)
        draw.text((margin, y+4), title, fill="white", font=title_font)
        row_report = {"title": title, "images": []}
        for ci, path in enumerate(paths):
            actual = path.resolve(strict=True)
            if actual in (out, sidecar):
                parser.error("Input cannot also be output")
            with Image.open(actual) as raw:
                img = ImageOps.exif_transpose(raw).convert("RGB")
            x = margin + ci * (w + margin)
            draw.text((x+5, y+title_h+4), labels[ci], fill="#b6d6e9", font=label_font)
            # Contain instead of cropping/stretching. Black bars are not in metrics.
            preview = ImageOps.contain(img, (w, h), method=Image.Resampling.LANCZOS)
            board.paste(preview, (x + (w-preview.width)//2, y+title_h+label_h + (h-preview.height)//2))
            row_report["images"].append({"label": labels[ci], "source": str(actual), **metrics(img)})
        report["rows"].append(row_report)
    if out.suffix.lower() == ".png":
        board.save(out)
    else:
        board.save(out, quality=92, subsampling=0)
    sidecar.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Board: {out}\nMetrics: {sidecar}")


if __name__ == "__main__":
    main()
