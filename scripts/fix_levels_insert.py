# -*- coding: utf-8 -*-
"""修复 levels.js: 把误插到 FREE_COLORS 的关卡移回 LEVELS 末尾"""
PATH = '/home/z/my-project/public/game/js/levels.js'
src = open(PATH, encoding='utf-8').read()

# 1) 定位 FREE_COLORS 数组并摘出其中误插的关卡对象
fc_start = src.index('const FREE_COLORS = [')
fc_end = src.index('];', fc_start)
fc_body = src[fc_start:fc_end]

# 关卡对象以 "  {\n    id:" 开头 (带缩进), 用标志串定位第一个误插对象
bad_start = fc_body.find("  {\n    id: 'arrow'")
assert bad_start != -1, '未找到误插内容'
# FREE_COLORS 末尾最后一个色值行之后是对象开始; 保留色值部分
colors_part = fc_body[:bad_start].rstrip().rstrip(',')  # 去掉悬挂逗号
snip = fc_body[bad_start:].rstrip()
# snip 末尾可能带逗号
if not snip.endswith(','):
    snip += ','
# 每行缩进从 FREE_COLORS 内的层级还原 (原本就是 LEVELS 的层级, 无需改)
# 去掉末尾多余逗号, 统一在插入时处理
snip = snip.rstrip(',')

# 2) 重建 FREE_COLORS
new_fc = 'const FREE_COLORS = [\n' + colors_part + ',\n'
# 重新格式化成原来的紧凑两行(保持原样即可, 这里保持一行 5 色)
open(PATH, 'w', encoding='utf-8').write(
    src[:fc_start] + new_fc + src[fc_end:])

# 3) 插入 LEVELS 末尾: 找 LEVELS 后第一个 '];'
src = open(PATH, encoding='utf-8').read()
lv_start = src.index('const LEVELS = [')
lv_close = src.index('\n];', lv_start)
new_src = src[:lv_close] + '\n' + snip + src[lv_close:]
open(PATH, 'w', encoding='utf-8').write(new_src)
print('修复完成')
