# -*- coding: utf-8 -*-
"""七巧板新关卡自动求解器
思路:
  - 原子格: 每个单位正方形被两条对角线切成 4 个小三角 (面积 1/4)
  - 拼板在整数格上的合法朝向共 21 种: LT×4 / MT×4 / ST×4 / SQ×1 / PA×8
  - 剪影: 顶点为整数的多边形, 边只允许水平/垂直/45°
  - 对剪影做精确覆盖(Algorithm X 回溯), 拼板数量约束 2LT+1MT+2ST+1SQ+1PA
  - 解出后输出 levels.js 追加片段
坐标: 屏幕系 (y 向下), 与 levels.js 一致
"""
import itertools

# ---------- 原子小三角 ----------
# 单位正方形 (i,j)-(i+1,j+1) 的 4 个小三角, 质心用于内含判定
def small_tri_centroid(i, j, o):
    if o == 'N': return (i + 0.5, j + 1.0 / 6.0)
    if o == 'S': return (i + 0.5, j + 5.0 / 6.0)
    if o == 'W': return (i + 1.0 / 6.0, j + 0.5)
    if o == 'E': return (i + 5.0 / 6.0, j + 0.5)
    raise ValueError(o)

ORIENTS = ('N', 'S', 'W', 'E')

def point_in_poly(pt, poly, eps=1e-9):
    """ray casting, 严格内部(不含边界)"""
    x, y = pt
    inside = False
    n = len(poly)
    for k in range(n):
        x1, y1 = poly[k]
        x2, y2 = poly[(k + 1) % n]
        if (y1 > y) != (y2 > y):
            xin = x1 + (y - y1) * (x2 - x1) / (y2 - y1 + 1e-15)
            if x < xin - eps:
                inside = not inside
    return inside

def poly_cells(poly):
    """多边形覆盖的小三角集合"""
    xs = [p[0] for p in poly]; ys = [p[1] for p in poly]
    cells = set()
    for i in range(int(min(xs)) - 1, int(max(xs)) + 2):
        for j in range(int(min(ys)) - 1, int(max(ys)) + 2):
            for o in ORIENTS:
                if point_in_poly(small_tri_centroid(i, j, o), poly):
                    cells.add((i, j, o))
    return cells

def poly_area(poly):
    s = 0; n = len(poly)
    for k in range(n):
        x1, y1 = poly[k]; x2, y2 = poly[(k + 1) % n]
        s += x1 * y2 - x2 * y1
    return abs(s) / 2.0

# ---------- 拼板朝向模板 ----------
def rot90(poly):   return [(-y, x) for x, y in poly]
def flipx(poly):   return [(-x, y) for x, y in poly]
def canon(poly):
    mx = min(p[0] for p in poly); my = min(p[1] for p in poly)
    return tuple(sorted((x - mx, y - my) for x, y in poly))

BASE = {
    'LT': [(0, 0), (4, 0), (2, 2)],
    'MT': [(0, 0), (2, 0), (0, 2)],
    'ST': [(0, 0), (2, 0), (1, 1)],
    'SQ': [(0, 0), (1, 1), (2, 0), (1, -1)],
    'PA': [(0, 0), (2, 0), (3, 1), (1, 1)],
}

def build_templates():
    tmpls = {}
    for t, raw in BASE.items():
        variants = []
        p = raw
        seen = set()
        polys = []
        cur = raw
        for _ in range(4):
            polys.append(cur)
            polys.append(flipx(cur))
            cur = rot90(cur)
        for p in polys:
            c = canon(p)
            if c in seen: continue
            seen.add(c)
            variants.append(p)
        tmpls[t] = variants
    return tmpls

TEMPLATES = build_templates()   # type -> list of 多边形(顶点整数)

# ---------- 精确覆盖 ----------
PIECE_CELL_N = {'LT': 16, 'MT': 8, 'ST': 4, 'SQ': 8, 'PA': 8}

def enumerate_placements(tgt_cells):
    xs = []; ys = []
    for (i, j, o) in tgt_cells:
        xs += [i, i + 1]; ys += [j, j + 1]
    lo = int(min(xs + ys)) - 6; hi = int(max(xs + ys)) + 6
    placements = []
    for t, variants in TEMPLATES.items():
        for base in variants:
            for tx in range(lo, hi + 1):
                for ty in range(lo, hi + 1):
                    poly = [(x + tx, y + ty) for x, y in base]
                    cells = poly_cells(poly)
                    if cells and cells <= tgt_cells and len(cells) == PIECE_CELL_N[t]:
                        placements.append((t, frozenset(cells), poly))
    return placements

def solve_cells(tgt_cells, timeout_iters=400000):
    placements = enumerate_placements(tgt_cells)
    need = {'LT': 2, 'MT': 1, 'ST': 2, 'SQ': 1, 'PA': 1}
    # 每个格子 -> 覆盖它的放置索引
    cell_to_pl = {}
    for idx, (t, cells, _) in enumerate(placements):
        for c in cells:
            cell_to_pl.setdefault(c, []).append(idx)

    remaining = set(tgt_cells)
    counts = dict(need)
    chosen = []
    iters = [0]

    def pick_cell():
        best, best_n = None, 10 ** 9
        for c in remaining:
            n = 0
            for idx in cell_to_pl.get(c, ()):
                if counts[placements[idx][0]] == 0: continue
                if placements[idx][1] <= remaining: n += 1
            if n < best_n:
                best, best_n = c, n
                if n <= 1: break
        return best, best_n

    def rec():
        iters[0] += 1
        if iters[0] > timeout_iters:
            raise TimeoutError
        if not remaining:
            return True
        cell, n = pick_cell()
        if n == 0:
            return False
        cands = []
        for idx in cell_to_pl.get(cell, ()):
            t, cells, poly = placements[idx]
            if counts[t] == 0 or not cells <= remaining: continue
            cands.append(idx)
        for idx in cands:
            t, cells, poly = placements[idx]
            remaining.difference_update(cells)
            counts[t] -= 1
            chosen.append((t, poly))
            if rec():
                return True
            chosen.pop()
            counts[t] += 1
            remaining.update(cells)
        return False

    try:
        ok = rec()
    except TimeoutError:
        return None, '搜索超时'
    if not ok:
        return None, '无解'
    return list(chosen), f'共尝试 {iters[0]} 步'

def solve(target, timeout_iters=400000):
    tgt_cells = poly_cells(target)
    area = poly_area(target)
    if abs(area - 16.0) > 1e-9:
        return None, f'面积 {area} != 16'
    if len(tgt_cells) != 64:
        return None, f'原子格 {len(tgt_cells)} != 64 (边必须落在网格/对角线上)'
    return solve_cells(tgt_cells, timeout_iters)

# ---------- 候选剪影 (y 向下, 顶点整数, 边仅水平/垂直/45°) ----------
CANDIDATES = [
    ('bigtri',  '大三角', '最经典的挑战', 3,
     [(0, 4), (8, 4), (4, 0)]),
    ('gate',    '牌坊',  '中式石门', 2,
     [(0, 2), (6, 2), (6, 6), (5, 6), (5, 4), (1, 4), (1, 6), (0, 6)]),
    ('candle',  '蜡烛',  '一点烛光', 2,
     [(3, 2), (4, 4), (5, 4), (5, 7), (6, 7), (6, 8), (1, 8), (1, 7), (2, 7), (2, 4)]),
    ('mushroom', '蘑菇', '雨后的纸蘑菇', 2,
     [(2, 2), (4, 2), (6, 4), (4, 4), (4, 8), (2, 8), (2, 4), (0, 4)]),
    ('bird',    '小鸟',  '枝头鸣唱', 3,
     [(3, 2), (4, 3), (5, 2), (6, 3), (8, 3), (6, 5), (4, 7), (2, 5), (2, 3)]),
    ('arrow',   '箭头',  '一箭穿纸', 3,
     [(3, 1), (5, 3), (4, 3), (4, 9), (2, 9), (2, 3), (1, 3)]),
    ('umbrella', '雨伞', '纸伞挡雨', 3,
     [(0, 4), (2, 2), (6, 2), (8, 4), (5, 4), (5, 8), (4, 8), (4, 4)]),
    ('pagoda',  '宝塔',  '层叠纸塔', 3,
     [(4, 1), (6, 3), (4, 3), (4, 5), (5, 5), (5, 7), (1, 7), (1, 5), (2, 5), (2, 3)]),
    ('pants',   '裤子',  '晾在纸绳上', 3,
     [(1, 0), (5, 0), (5, 5), (4, 5), (4, 3), (2, 3), (2, 5), (1, 5)]),
    ('goblet',  '高脚杯', '纸上的晚宴', 4,
     [(0, 1), (6, 1), (4, 3), (4, 6), (6, 6), (6, 7), (1, 7), (1, 6), (3, 6), (3, 3), (2, 3)]),
    ('bridge',  '小桥',  '拱桥连两岸', 4,
     [(0, 4), (2, 2), (6, 2), (8, 4), (8, 6), (7, 6), (7, 4), (1, 4), (1, 6), (0, 6)]),
    ('swan',    '天鹅',  '曲项向天歌', 4,
     [(4, 0), (5, 1), (4, 1), (4, 3), (4, 5), (2, 7), (0, 5), (-1, 4), (0, 3), (3, 3), (3, 1)]),
    # ---- 几何基元 ----
    ('rect82',  '长方块', '宽宽的纸桥面', 2,
     [(0, 0), (8, 0), (8, 2), (0, 2)]),
    ('trapezoid', '梯形',  '稳稳的堤坝', 3,
     [(2, 0), (8, 0), (10, 2), (0, 2)]),
    ('cross',   '十字',  '纸上的坐标', 3,
     [(3, 1), (5, 1), (5, 4), (6, 4), (6, 6), (5, 6), (5, 7), (3, 7), (3, 6), (2, 6), (2, 4), (3, 4)]),
    ('chair',   '躺椅',  '靠着晒太阳', 3,
     [(0, 0), (2, 0), (2, 3), (5, 3), (5, 5), (0, 5)]),
    ('squat',   '矮屋',  '屋顶烟囱小院子', 2,
     [(4, 2), (6, 4), (6, 7), (2, 7), (2, 4)]),
]

def fmt_level(lid, title, sub, diff, sol):
    # 归一化: x/y 平移到 >= 0
    mx = min(p[0] for _, poly in sol for p in poly)
    my = min(p[1] for _, poly in sol for p in poly)
    lines = []
    for t, poly in sol:
        pts = ', '.join(f'[{x - mx},{y - my}]' for x, y in poly)
        lines.append(f'      [\'{t}\', [{pts}]],')
    body = '\n'.join(lines)
    return (f"  {{\n    id: '{lid}', title: '{title}', sub: '{sub}',\n"
            f"    diff: {diff},\n    pieces: [\n{body},\n    ],\n  }}")

def main():
    # ---- 基准测试: 现有 8 关必须可解 (验证求解器正确性) ----
    import re
    src = open('/home/z/my-project/public/game/js/levels.js', encoding='utf-8').read()
    ref_levels = []
    for m in re.finditer(r"id:\s*'([^']+)'.*?pieces:\s*\[(.*?)\],\s*\},", src, re.S):
        body = m.group(2)
        pieces = []
        for pm in re.finditer(r"\['(\w+)'\s*,\s*", body):
            start = body.index('[', pm.end())
            depth = 0
            for k in range(start, len(body)):
                if body[k] == '[': depth += 1
                elif body[k] == ']': depth -= 1
                if depth == 0:
                    arr = body[start:k + 1]; break
            pts = re.findall(r'\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]', arr)
            pieces.append((pm.group(1), [(int(a), int(b)) for a, b in pts]))
        ref_levels.append((m.group(1), pieces))
    print('==== 基准: 现有关卡 ====')
    all_ok = True
    for lid, pieces in ref_levels:
        tgt = set()
        for t, poly in pieces:
            tgt |= poly_cells(poly)
        if len(tgt) != 64:
            print(f'[WARN] {lid}: 原子格 {len(tgt)} != 64')
            all_ok = False
            continue
        sol, msg = solve_cells(tgt)
        print(f"[{'PASS' if sol else 'FAIL'}] 基准 {lid}: {msg}")
        all_ok = all_ok and sol is not None
    print(f'==== 基准 {"全部通过" if all_ok else "存在失败"} ====\n')

    solved = []
    for lid, title, sub, diff, poly in CANDIDATES:
        sol, msg = solve(poly)
        if sol is None:
            print(f'[FAIL] {title}({lid}): {msg}')
        else:
            print(f'[PASS] {title}({lid}): {msg}')
            solved.append((lid, title, sub, diff, sol))
    print(f'\n== {len(solved)}/{len(CANDIDATES)} 个候选有解 ==\n')
    out = ',\n'.join(fmt_level(*s) for s in solved)
    with open('/home/z/my-project/scripts/new_levels_snippet.txt', 'w', encoding='utf-8') as f:
        f.write(out + ',\n')
    print('片段已写入 scripts/new_levels_snippet.txt')

if __name__ == '__main__':
    main()
