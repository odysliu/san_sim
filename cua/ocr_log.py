#!/usr/bin/env python3
"""OCR a sequence of battle-log screenshots with RapidOCR.

The game's EJOY2DX client exposes no useful UI Automation tree for log text.
This helper turns a sequence of overlapping screenshots into positioned OCR
lines.  Window chrome, the round tabs, the left timeline and notification
toasts are filtered out by the content-area bounds used by the PC client at
1722x1005.  Callers can then stitch overlapping pages by their own order.

Usage:
  python cua/ocr_log.py MANIFEST.json OUT.json

MANIFEST is a JSON list of image paths (relative to cwd or absolute).  OUT is
written as UTF-8 JSON: {"images":[{file,width,height,lines:[...]}]}.
"""
from __future__ import annotations

import json
import os
import sys

from PIL import Image
from rapidocr_onnxruntime import RapidOCR

# Content pane of the 详细战报 screen (1722x1005 client capture).
# Keep the left content margin (section headings start at x~248) but drop
# the timeline at x<220.  Round tabs end above y=200; a partial bottom line
# is still useful because the next overlapping screen repeats it fully.
MIN_X = 220
MIN_Y = 205
MAX_Y_CENTER = 970


def ocr_image(ocr: RapidOCR, path: str) -> dict:
    with Image.open(path) as im:
        rgb = im.convert("RGB")
        width, height = rgb.size
        res, _ = ocr(rgb)
    lines = []
    for box, text, score in res or []:
        xs = [float(p[0]) for p in box]
        ys = [float(p[1]) for p in box]
        x0, x1 = min(xs), max(xs)
        y0, y1 = min(ys), max(ys)
        cy = (y0 + y1) / 2
        if x0 < MIN_X or cy < MIN_Y or cy > MAX_Y_CENTER:
            continue
        text = "".join(str(text).split())
        if not text:
            continue
        lines.append(
            {
                "text": text,
                "score": round(float(score), 4),
                "box": [round(x0), round(y0), round(x1), round(y1)],
            }
        )
    lines.sort(key=lambda ln: (ln["box"][1], ln["box"][0]))
    return {"file": path.replace("\\", "/"), "width": width, "height": height, "lines": lines}


def main() -> None:
    if len(sys.argv) != 3:
        raise SystemExit("usage: ocr_log.py MANIFEST.json OUT.json")
    manifest_path, out_path = sys.argv[1], sys.argv[2]
    with open(manifest_path, "r", encoding="utf-8") as f:
        paths = json.load(f)
    ocr = RapidOCR()
    out = {"images": []}
    for i, path in enumerate(paths):
        item = ocr_image(ocr, path)
        out["images"].append(item)
        print(f"[{i + 1}/{len(paths)}] {os.path.basename(path)} {len(item['lines'])} lines", flush=True)
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"wrote {out_path} images={len(out['images'])}", flush=True)


if __name__ == "__main__":
    main()
