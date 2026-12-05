#!/usr/bin/env python3
"""Pack all RTS .webp sprites into a single power-of-two RGBA atlas + UV manifest."""

from __future__ import annotations

import json
import math
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC_DIR = ROOT / "app" / "src" / "main" / "assets" / "rts"
WEB_DIR = ROOT / "web" / "rts"
PADDING = 2


def next_pow2(n: int) -> int:
    p = 1
    while p < n:
        p <<= 1
    return p


def pack_sprites() -> None:
    files = sorted(
        p for p in SRC_DIR.glob("*.webp") if p.name != "rts_atlas.webp"
    )
    if not files:
        raise SystemExit(f"No .webp sprites found in {SRC_DIR}")

    sprites = []
    for p in files:
        with Image.open(p) as im:
            rgba = im.convert("RGBA")
            sprites.append((p.stem, rgba))

    # Shelf-pack from tallest to shortest for tight packing
    sprites.sort(key=lambda item: (-item[1].height, item[0]))

    total_area = sum((im.width + PADDING * 2) * (im.height + PADDING * 2) for _, im in sprites)
    min_side = max(
        next_pow2(int(math.ceil(math.sqrt(total_area)))),
        max(next_pow2(im.width + PADDING * 2) for _, im in sprites),
    )

    atlas_w = min_side
    while True:
        x = PADDING
        y = PADDING
        row_h = 0
        placements = []
        for stem, im in sprites:
            w, h = im.size
            if x + w + PADDING > atlas_w:
                x = PADDING
                y += row_h + PADDING
                row_h = 0
            placements.append((stem, im, x, y, w, h))
            x += w + PADDING
            row_h = max(row_h, h)
        needed_h = next_pow2(y + row_h + PADDING)
        if needed_h <= atlas_w or atlas_w >= 4096:
            atlas_h = needed_h
            break
        atlas_w *= 2

    atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    manifest_sprites = {}
    for stem, im, px, py, w, h in placements:
        atlas.paste(im, (px, py))
        manifest_sprites[stem] = {
            "x": px,
            "y": py,
            "w": w,
            "h": h,
            "u0": round(px / atlas_w, 6),
            "v0": round(py / atlas_h, 6),
            "u1": round((px + w) / atlas_w, 6),
            "v1": round((py + h) / atlas_h, 6),
        }

    manifest = {
        "width": atlas_w,
        "height": atlas_h,
        "count": len(placements),
        "sprites": manifest_sprites,
    }

    WEB_DIR.mkdir(parents=True, exist_ok=True)
    for out_dir in (SRC_DIR, WEB_DIR):
        atlas_path = out_dir / "rts_atlas.webp"
        json_path = out_dir / "rts_atlas.json"
        atlas.save(atlas_path, format="WEBP", quality=86, method=6)
        json_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

    print(f"Packed {len(placements)} sprites into {atlas_w}x{atlas_h} atlas -> {SRC_DIR / 'rts_atlas.webp'}")


if __name__ == "__main__":
    pack_sprites()
