# -*- coding: utf-8 -*-
"""渲染生长剪影 contact sheet 供人工挑选"""
import json
from PIL import Image, ImageDraw, ImageFont
from gen_levels import poly_cells

SILS = json.load(open('/home/z/my-project/scripts/grown_silhouettes.json', encoding='utf-8'))
print(f'载入 {len(SILS)} 个剪影')

def cells_of(sil):
    s = set()
    for _, poly in sil:
        s |= poly_cells(poly)
    return s

def neighbors(c):
    """正确的小三角边邻居: 1 跨方形 + 2 方形内(半对角线)"""
    i, j, o = c
    if o == 'N': return [(i, j-1,'S'), (i, j,'W'), (i, j,'E')]
    if o == 'S': return [(i, j+1,'N'), (i, j,'W'), (i, j,'E')]
    if o == 'W': return [(i-1, j,'E'), (i, j,'N'), (i, j,'S')]
    return [(i+1, j,'W'), (i, j,'N'), (i, j,'S')]

def edge_components(cells):
    cells = set(cells)
    seen = set(); comp = 0
    for c in cells:
        if c in seen: continue
        comp += 1
        stack = [c]
        while stack:
            x = stack.pop()
            if x in seen: continue
            seen.add(x)
            for nb in neighbors(x):
                if nb in cells and nb not in seen:
                    stack.append(nb)
    return comp

def cell_graph_stats(cells):
    nb = {}
    for c in cells:
        n = [x for x in neighbors(c) if x in cells]
        nb[c] = len(n)
    leaves = sum(1 for v in nb.values() if v == 1)
    return leaves

kept = []
for idx, sil in enumerate(SILS):
    cells = cells_of(sil)
    assert len(cells) == 64
    if edge_components(cells) != 1:
        continue
    mi = min(c[0] for c in cells); mj = min(c[1] for c in cells)
    ma = max(c[0] for c in cells) + 1; mb = max(c[1] for c in cells) + 1
    w, h = ma - mi, mb - mj
    if not (3 <= w <= 10 and 3 <= h <= 10): continue
    if not (0.45 <= w / h <= 2.2): continue
    if 16 / (w * h) < 0.36: continue
    if cell_graph_stats(cells) > 8: continue
    kept.append((idx, sil, mi, mj, ma, mb))

print(f'过滤后保留 {len(kept)} 个')

# ---- 渲染 ----
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 14)
except Exception:
    font = ImageFont.load_default()

CELL = 34
COLS, ROWS = 8, 5
PER = COLS * ROWS
for page in range((len(kept) + PER - 1) // PER):
    W = COLS * (CELL * 11 + 30) + 20
    H = ROWS * (CELL * 11 + 46) + 20
    img = Image.new('RGB', (W, H), '#f5efe2')
    dr = ImageDraw.Draw(img)
    for k in range(PER):
        gi = page * PER + k
        if gi >= len(kept): break
        idx, sil, mi, mj, ma, mb = kept[gi]
        cx = (k % COLS) * (CELL * 11 + 30) + 15
        cy = (k // COLS) * (CELL * 11 + 46) + 15
        # 居中
        offx = cx + (11 * CELL - (ma - mi) * CELL) / 2 - mi * CELL
        offy = cy + (9 * CELL - (mb - mj) * CELL) / 2 - mj * CELL
        for t, poly in sil:
            pts = [(offx + x * CELL, offy + y * CELL) for x, y in poly]
            dr.polygon(pts, fill='#8a7a5c', outline='#5c503a')
        dr.text((cx + 4, cy + 9 * CELL + 12), f'#{idx}', fill='#333', font=font)
    out = f'/home/z/my-project/scripts/sheet_{page:02d}.png'
    img.save(out)
    print('saved', out)
