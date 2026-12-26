# -*- coding: utf-8 -*-
"""七巧板剪影随机生长生成器
逐块随机拼合(新块必须与已有块共享整条边), 天然保证:
  - 无重叠  - 总面积 16  - 边连通(整条边贴合)
产出全部不同 silhouette, 渲染 contact sheet 供人工挑选具象图形
"""
import random, json, hashlib
from gen_levels import TEMPLATES, PIECE_CELL_N, poly_cells

random.seed(20261017)

WIN = 13          # 坐标窗口 0..WIN
NEED = {'LT': 2, 'MT': 1, 'ST': 2, 'SQ': 1, 'PA': 1}
TYPES = list(NEED.keys())

# ---- 预枚举窗口内所有合法放置 ----
print('枚举窗口放置...', flush=True)
ALL_PL = []       # (type, cells frozenset, poly, edge_cells)
for t, variants in TEMPLATES.items():
    for base in variants:
        for tx in range(-2, WIN + 1):
            for ty in range(-2, WIN + 1):
                poly = [(x + tx, y + ty) for x, y in base]
                cells = poly_cells(poly)
                if not cells: continue
                ok = True
                for (i, j, o) in cells:
                    if not (-1 <= i <= WIN and -1 <= j <= WIN):
                        ok = False; break
                if ok:
                    ALL_PL.append((t, frozenset(cells), poly))
print(f'窗口放置共 {len(ALL_PL)}', flush=True)

BY_TYPE = {}
for idx, (t, cells, poly) in enumerate(ALL_PL):
    BY_TYPE.setdefault(t, []).append(idx)

# cell -> 相邻 cell (共享整条小三角边)
def cell_neighbors(c):
    i, j, o = c
    if o == 'N': return [(i, j - 1, 'S'), (i - 1, j, 'E'), (i + 1, j, 'W')]
    if o == 'S': return [(i, j + 1, 'N'), (i - 1, j, 'E'), (i + 1, j, 'W')]
    if o == 'W': return [(i - 1, j, 'E'), (i, j - 1, 'S'), (i, j + 1, 'N')]
    if o == 'E': return [(i + 1, j, 'W'), (i, j - 1, 'S'), (i, j + 1, 'N')]

# 放置的格子所处的"邻接接触面": 用放置格子集合的边界格近似
# 为提速: 预存每个放置的所有格子的邻居集合
PL_NB = []
for t, cells, poly in ALL_PL:
    nbs = set()
    for c in cells:
        nbs.update(cell_neighbors(c))
    PL_NB.append(nbs - cells)   # 与放置相邻的外部格

def grow():
    """随机生长一个 7 块拼合; 失败返回 None"""
    order = []
    for t, n in NEED.items():
        order += [t] * n
    random.shuffle(order)
    # 起始块偏好大块(LT)让形状舒展
    if random.random() < 0.7:
        order.remove('LT'); order.insert(0, 'LT')
    used = set()
    counts = dict(NEED)
    chosen = []
    for t in order:
        cand = BY_TYPE[t]
        random.shuffle(cand)
        placed = False
        for idx in cand[:4000 if not chosen else len(cand)]:
            _, cells, poly = ALL_PL[idx]
            if used & cells: continue
            if chosen:
                # 必须与已有 union 共享整条边: 即放置的邻居格与 used 有交
                if not (PL_NB[idx] & used): continue
            used |= cells
            counts[t] -= 1
            chosen.append((t, poly))
            placed = True
            break
        if not placed:
            return None
    return chosen

def bbox_ok(chosen):
    xs = []; ys = []
    for _, poly in chosen:
        for x, y in poly:
            xs.append(x); ys.append(y)
    w = max(xs) - min(xs); h = max(ys) - min(ys)
    return max(w, h) <= 11 and min(w, h) >= 2

def silhouette_key(chosen):
    cells = frozenset().union(*[poly_cells(poly) for _, poly in chosen])
    # 平移归一化
    mi = min(c[0] for c in cells); mj = min(c[1] for c in cells)
    return frozenset((i - mi, j - mj, o) for (i, j, o) in cells)

def main():
    seen = {}
    tries = 0
    target_samples = 3000
    while len(seen) < target_samples and tries < 900000:
        tries += 1
        if tries % 100000 == 0:
            print(f'  tries={tries} unique={len(seen)}', flush=True)
        ch = grow()
        if not ch: continue
        if not bbox_ok(ch): continue
        key = silhouette_key(ch)
        if key in seen: continue
        seen[key] = ch
    print(f'尝试 {tries} 次, 得到 {len(seen)} 个不同剪影', flush=True)

    # 序列化
    out = []
    for key, ch in seen.items():
        # 平移到 >=0
        mx = min(p[0] for _, poly in ch for p in poly)
        my = min(p[1] for _, poly in ch for p in poly)
        out.append([[t, [[x - mx, y - my] for x, y in poly]] for t, poly in ch])
    with open('/home/z/my-project/scripts/grown_silhouettes.json', 'w', encoding='utf-8') as f:
        json.dump(out, f)
    print('已保存 grown_silhouettes.json', flush=True)

if __name__ == '__main__':
    main()
