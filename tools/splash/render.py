"""Render nine interlocking launch pieces from the square tile deck."""
import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
TILE = 116
SIDE = 3 * TILE
OUTPUT = (576, 443)
ORIGIN = ((OUTPUT[0] - SIDE) // 2, (OUTPUT[1] - SIDE) // 2)
LAYOUT = json.loads(Path(__file__).with_name('tiles.json').read_text())
SOURCE = ROOT / 'app/src/main/assets/tiles'
DELAYS = ((170, 45, 205), (85, 0, 115), (255, 145, 290))


def piece_owners():
    owners = Image.new('L', (SIDE, SIDE))
    pen = ImageDraw.Draw(owners)
    for y in range(3):
        for x in range(3):
            pen.rectangle((x*TILE, y*TILE, (x+1)*TILE-1, (y+1)*TILE-1), fill=1+y*3+x)

    # Each seam transfers pixels to one piece, making its neighbor's socket from the same boundary.
    for seam in (1, 2):
        for lane in range(3):
            across = seam * TILE
            along = lane * TILE + TILE // 2
            reverse = (seam + lane) % 2
            left = lane * 3 + seam
            above = (seam - 1) * 3 + lane + 1
            pen.rectangle((across-6, along-8, across+6, along+8), fill=left+reverse)
            center = across + (1 - 2*reverse) * 10
            pen.ellipse((center-13, along-13, center+13, along+13), fill=left+reverse)
            pen.rectangle((along-8, across-6, along+8, across+6), fill=above+3*reverse)
            pen.ellipse((along-13, center-13, along+13, center+13), fill=above+3*reverse)
    return owners


def main(source):
    board = Image.new('RGB', (SIDE, SIDE))
    for y, row in enumerate(LAYOUT):
        for x, (tile, rotation) in enumerate(row):
            with Image.open(source / f'{tile}.webp') as img:
                square = img.convert('RGB').resize((TILE, TILE), Image.Resampling.LANCZOS)
                board.paste(square.rotate(-90 * rotation), (x * TILE, y * TILE))

    owners = piece_owners()
    artwork = Image.new('RGBA', OUTPUT)
    frames = []
    for index in range(9):
        x, y = index % 3, index // 3
        mask = owners.point([255 if label == index + 1 else 0 for label in range(256)])
        inner = mask.filter(ImageFilter.MinFilter(3))
        sprite = Image.new('RGBA', (SIDE, SIDE), (72, 50, 37, 255))
        sprite.paste(board, mask=inner)
        sprite.putalpha(mask)
        bounds = mask.getbbox()
        piece = sprite.crop(bounds)
        anchor = (ORIGIN[0] + bounds[0], ORIGIN[1] + bounds[1])
        artwork.alpha_composite(piece, anchor)
        frames.append((piece, anchor, ((x - 1) * 122, (y - 1) * 100), DELAYS[y][x]))

    # A single texture serves all nine sprites. Its gutters isolate the pieces during filtering.
    cell_width = max(sprite.width for sprite, *_ in frames) + 4
    cell_height = max(sprite.height for sprite, *_ in frames) + 4
    atlas = Image.new('RGBA', (3 * cell_width, 3 * cell_height))
    tiles = []
    for index, (sprite, anchor, travel, delay) in enumerate(frames):
        sx, sy = index % 3 * cell_width + 2, index // 3 * cell_height + 2
        atlas.paste(sprite, (sx, sy))
        tiles.append(dict(frame=[sx, sy, sprite.width, sprite.height], anchor=anchor, travel=travel, delay=delay))
    web = ROOT / 'web'
    artwork.save(web / 'splash-landscape.webp', 'WEBP', quality=84, method=6)
    atlas.save(web / 'splash-tiles.webp', 'WEBP', quality=84, method=6)
    (web / 'splash-tiles.json').write_text(json.dumps(dict(size=OUTPUT, atlas=atlas.size,
        duration=420, tiles=tiles), separators=(',', ':')) + '\n', encoding='utf-8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--tiles', type=Path, default=SOURCE)
    main(parser.parse_args().tiles)
