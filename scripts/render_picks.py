# -*- coding: utf-8 -*-
"""放大渲染挑选出的候选剪影, 供最终确认"""
import json
from PIL import Image, ImageDraw, ImageFont

PICKS = [2137, 224, 59, 2502, 218, 1889, 2494, 2746, 1884, 2378, 1653, 1807, 643, 476]
SILS = json.load(open('/home/z/my-project/scripts/grown_silhouettes.json', encoding='utf-8'))

try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except Exception:
    font = ImageFont.load_default()

CELL = 46
COLS = 4
ROWS = (len(PICKS) + COLS - 1) // COLS
CW, CH = CELL * 13, CELL * 12 + 40
img = Image.new('RGB', (COLS * CW, ROWS * CH), '#f5efe2')
dr = ImageDraw.Draw(img)
for k, idx in enumerate(PICKS):
    sil = SILS[idx]
    xs = [p[0] for _, poly in sil for p in poly]
    ys = [p[1] for _, poly in sil for p in poly]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    cx = (k % COLS) * CW
    cy = (k // COLS) * CH
    offx = cx + (CW - w * CELL) / 2 - min(xs) * CELL
    offy = cy + (CH - 40 - h * CELL) / 2 - min(ys) * CELL
    for t, poly in sil:
        pts = [(offx + x * CELL, offy + y * CELL) for x, y in poly]
        dr.polygon(pts, fill='#8a7a5c', outline='#5c503a')
    dr.text((cx + 10, cy + CH - 34), f'#{idx}  w={w} h={h}', fill='#333', font=font)
img.save('/home/z/my-project/scripts/picks.png')
print('saved picks.png')
