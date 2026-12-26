# -*- coding: utf-8 -*-
"""七巧板关卡几何校验器 — 直接解析 src/game/levels.ts (单一数据源)
验证每个关卡:
  1. 每个多边形确实是对应拼板形状(边长/角度)
  2. 任意两块拼板不重叠(线段相交 + 网格采样双重检验)
  3. 总面积 == 16
  4. 连通性报告
"""
import math, itertools, re, json
from pathlib import Path

SQ2 = math.sqrt(2.0)
LEVELS_PATH = Path(__file__).resolve().parent.parent / 'src' / 'game' / 'levels.ts'

def load_levels():
    src = open(LEVELS_PATH, encoding='utf-8').read()
    levels = []
    for m in re.finditer(r"id:\s*'([^']+)',\s*title:\s*'([^']+)'.*?pieces:\s*\[(.*?)\]\s*,?\s*\}\s*,?", src, re.S):
        lid, title, body = m.group(1), m.group(2), m.group(3)
        pieces = []
        for pm in re.finditer(r"\['(\w+)'\s*,\s*", body):
            ptype = pm.group(1)
            # 从多边形起始 [ 开始做括号平衡扫描
            start = body.index('[', pm.end())
            depth = 0
            end = start
            for k in range(start, len(body)):
                if body[k] == '[': depth += 1
                elif body[k] == ']': depth -= 1
                if depth == 0:
                    end = k + 1
                    break
            arr = body[start:end]
            nums = re.findall(r'\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]', arr)
            poly = [(int(a), int(b)) for a, b in nums]
            pieces.append((ptype, poly))
        levels.append((lid, title, pieces))
    return levels

def canonLen(v):
    v = sorted(v)
    return tuple(round(x / v[0], 2) for x in v)

def dist(p, q):
    return math.hypot(p[0]-q[0], p[1]-q[1])

def shoelace(poly):
    s = 0
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i+1) % n]
        s += x1*y2 - x2*y1
    return abs(s) / 2.0

def polyAngles(poly):
    n = len(poly)
    a = []
    for i in range(n):
        p0, p1, p2 = poly[i-1], poly[i], poly[(i+1) % n]
        v1 = (p0[0]-p1[0], p0[1]-p1[1])
        v2 = (p2[0]-p1[0], p2[1]-p1[1])
        d = (v1[0]*v2[0]+v1[1]*v2[1])/(dist(p0,p1)*dist(p1,p2)+1e-12)
        a.append(round(math.degrees(math.acos(max(-1.0, min(1.0, d)))), 1))
    return sorted(a)

def segCross(p1, p2, p3, p4):
    def d(a, b, c):
        return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
    d1 = d(p3, p4, p1); d2 = d(p3, p4, p2)
    d3 = d(p1, p2, p3); d4 = d(p1, p2, p4)
    return ((d1>0 and d2<0) or (d1<0 and d2>0)) and ((d3>0 and d4<0) or (d3<0 and d4>0))

def pointInPoly(pt, poly, eps=1e-9):
    x, y = pt
    inside = False
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]
        x2, y2 = poly[(i+1) % n]
        if (y1 > y) != (y2 > y):
            xin = x1 + (y - y1) * (x2 - x1) / (y2 - y1 + 1e-15)
            if x < xin - eps:
                inside = not inside
    return inside

def onBoundary(pt, poly, tol=1e-7):
    x, y = pt
    n = len(poly)
    for i in range(n):
        x1, y1 = poly[i]; x2, y2 = poly[(i+1) % n]
        if abs((x2-x1)*(y-y1) - (y2-y1)*(x-x1)) > tol: continue
        if min(x1,x2)-tol <= x <= max(x1,x2)+tol and min(y1,y2)-tol <= y <= max(y1,y2)+tol:
            return True
    return False

SPECS = {
    'LT': (canonLen([4, 2*SQ2, 2*SQ2]), sorted([45.0, 45.0, 90.0])),
    'MT': (canonLen([2*SQ2, 2, 2]),     sorted([45.0, 45.0, 90.0])),
    'ST': (canonLen([2, SQ2, SQ2]),     sorted([45.0, 45.0, 90.0])),
    'SQ': (canonLen([SQ2]*4),           sorted([90.0]*4)),
    'PA': (canonLen([2, 2, SQ2, SQ2]),  sorted([45.0, 45.0, 135.0, 135.0])),
}
REQUIRED = {'LT': 2, 'MT': 1, 'ST': 2, 'SQ': 1, 'PA': 1}

def validateLevel(lid, title, pieces):
    errs = []
    counts = {k: 0 for k in SPECS}
    for idx, (ptype, poly) in enumerate(pieces):
        n = len(poly)
        for i in range(n):
            for j in range(i+1, n):
                if j == i+1 or (i == 0 and j == n-1): continue
                if segCross(poly[i], poly[(i+1)%n], poly[j], poly[(j+1)%n]):
                    errs.append(f"  [{idx}] {ptype} 自相交")
        lens = [dist(poly[i], poly[(i+1) % n]) for i in range(n)]
        sig = canonLen(lens)
        ang = polyAngles(poly)
        expSig, expAng = SPECS[ptype]
        if sig != expSig:
            errs.append(f"  [{idx}] {ptype} 边长不符: {sig} 期望 {expSig}")
        if [round(a) for a in ang] != [round(a) for a in expAng]:
            errs.append(f"  [{idx}] {ptype} 角度不符: {ang} 期望 {expAng}")
        counts[ptype] += 1
    for k, v in REQUIRED.items():
        if counts[k] != v:
            errs.append(f"  数量错误: {k} 有 {counts[k]}, 应为 {v}")
    total = sum(shoelace(p[1]) for p in pieces)
    if abs(total - 16.0) > 1e-6:
        errs.append(f"  总面积 {total} != 16")
    polys = [p[1] for p in pieces]
    for (i, pi), (j, pj) in itertools.combinations(enumerate(polys), 2):
        bad = any(segCross(pi[a], pi[(a+1)%len(pi)], pj[b], pj[(b+1)%len(pj)])
                  for a in range(len(pi)) for b in range(len(pj)))
        if not bad:
            xs = [v[0] for v in pi+pj]; ys = [v[1] for v in pi+pj]
            step = 0.04
            x = math.floor(min(xs)/step)*step
            while x <= max(xs) and not bad:
                y = math.floor(min(ys)/step)*step
                while y <= max(ys):
                    pt = (round(x,4), round(y,4))
                    if pointInPoly(pt, pi) and pointInPoly(pt, pj):
                        bad = True; break
                    y += step
                x += step
        if bad:
            errs.append(f"  拼板 {i}({pieces[i][0]}) 与 {j}({pieces[j][0]}) 重叠!")
    parent = list(range(len(polys)))
    def find(x):
        while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for i, j in itertools.combinations(range(len(polys)), 2):
        if any(onBoundary(a, polys[j], 1e-6) for a in polys[i]) or \
           any(onBoundary(b, polys[i], 1e-6) for b in polys[j]):
            parent[find(i)] = find(j)
    comps = len({find(i) for i in range(len(polys))})
    ok = not errs
    print(f"[{'PASS' if ok else 'FAIL'}] {title}({lid})  连通分量={comps}  总面积={total}")
    for e in errs: print(e)
    return ok

levels = load_levels()
print(f"从 levels.ts 解析到 {len(levels)} 个关卡\n")
ok = all([validateLevel(*lv) for lv in levels])
print("\n===", "全部关卡通过" if ok else "存在失败关卡!", "===")
