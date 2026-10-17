# -*- coding: utf-8 -*-
"""把挑选的剪影写入 levels.js (追加在末尾) 并校验"""
import json, re
from gen_levels import poly_cells

# (样本索引, id, 标题, 副标题, 难度)  按难度递进排序
PICKS = [
    (2137, 'arrow',      '箭头', '指向下一场冒险', 2),
    (224,  'seahorse',   '海马', '在海草间慢慢游', 3),
    (59,   'fox',        '狐狸', '低头嗅嗅纸屑', 3),
    (1653, 'squirrel',   '松鼠', '尾巴竖成问号', 3),
    (643,  'shark',      '鲨鱼', '纸海里的大胃口', 3),
    (2378, 'kite',       '风筝', '拽着春风跑', 3),
    (1889, 'dancer',     '舞者', '转一个纸圈圈', 3),
    (218,  'kingfisher', '翠鸟', '枝头蓄势待发', 3),
    (2494, 'whale',      '鲸鱼', '喷出一朵纸水花', 4),
    (2502, 'swan',       '天鹅', '曲项向天歌', 4),
    (2746, 'cheetah',    '猎豹', '风一样掠过纸面', 4),
]

SILS = json.load(open('/home/z/my-project/scripts/grown_silhouettes.json', encoding='utf-8'))
LEVELS_PATH = '/home/z/my-project/public/game/js/levels.js'

def cells_of(sil):
    s = set()
    for _, poly in sil:
        s |= poly_cells(poly)
    return s

def neighbors(c):
    """小三角的 3 个边邻居: 1 个跨正方形 + 同正方形内 2 个(共享半对角线)"""
    i, j, o = c
    if o == 'N': return [(i, j-1,'S'), (i, j,'W'), (i, j,'E')]
    if o == 'S': return [(i, j+1,'N'), (i, j,'W'), (i, j,'E')]
    if o == 'W': return [(i-1, j,'E'), (i, j,'N'), (i, j,'S')]
    return [(i+1, j,'W'), (i, j,'N'), (i, j,'S')]

def edge_components(cells):
    """边邻接连通分量数"""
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

snip_parts = []
for idx, lid, title, sub, diff in PICKS:
    sil = SILS[idx]
    cells = cells_of(sil)
    assert len(cells) == 64, f'#{idx} 格数 {len(cells)}'
    comp = edge_components(cells)
    assert comp == 1, f'#{idx} 边连通分量 {comp} != 1'
    # 归一化: 平移到 min=(0,0)
    mx = min(p[0] for _, poly in sil for p in poly)
    my = min(p[1] for _, poly in sil for p in poly)
    lines = []
    for t, poly in sil:
        pts = ', '.join(f'[{x - mx},{y - my}]' for x, y in poly)
        lines.append(f"      ['{t}', [{pts}]],")
    body = '\n'.join(lines)
    snip_parts.append(
        f"  {{\n    id: '{lid}', title: '{title}', sub: '{sub}',\n"
        f"    diff: {diff},\n    pieces: [\n{body}\n    ],\n  }},")
    print(f'#{idx} -> {title}({lid}) OK 连通=1')

snippet = '\n'.join(snip_parts) + '\n'

src = open(LEVELS_PATH, encoding='utf-8').read()
assert "id: 'eagle'" not in src, '已经写入过'
marker = "];"
pos = src.rindex(marker)
new_src = src[:pos] + snippet + src[pos:]
# 更新头部注释
new_src = new_src.replace('const LEVELS = [', 'const LEVELS = [', 1)
open(LEVELS_PATH, 'w', encoding='utf-8').write(new_src)
print('\nlevels.js 已追加', len(PICKS), '个新关卡')
