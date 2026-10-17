# -*- coding: utf-8 -*-
"""把 levels.js 中所有关卡多边形做 y 镜像(y -> -y),
使数学坐标(y向上)的设计在 SVG(y向下)中正确显示。
同时改写 verify_levels.py 让它直接读取 levels.js 校验(单一数据源)。
"""
import re

PATH = '/home/z/my-project/public/game/js/levels.js'
src = open(PATH, encoding='utf-8').read()

# 只处理 pieces: 内的整数坐标对
def flip_block(m):
    block = m.group(0)
    def flip_pair(pm):
        x, y = int(pm.group(1)), int(pm.group(2))
        return f'[{x},{-y}]'
    return re.sub(r'\[\s*(-?\d+)\s*,\s*(-?\d+)\s*\]', flip_pair, block)

out = re.sub(r'pieces:\s*\[.*?\],\n\s*\},', flip_block, src, flags=re.S)
open(PATH, 'w', encoding='utf-8').write(out)

# 打印小屋关卡确认
i = out.find("id: 'house'")
print(out[i:i+420])
print('--- y-flip done ---')
