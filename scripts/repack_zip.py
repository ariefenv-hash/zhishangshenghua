# -*- coding: utf-8 -*-
"""重新打包游戏源码 ZIP (19 关版本)"""
import zipfile, os

SRC = '/home/z/my-project/public/game'
OUT = '/home/z/my-project/download/纸上几何-游戏源码.zip'

README = """# 纸上几何 · 七巧板创意拼图

纸质手感的七巧板创意拼图小游戏, 纯原生多文件网页实现 (无构建/无依赖)。

## 运行方式
任选其一:
- 直接双击打开 index.html (全部资源本地加载, 无需服务器)
- 或部署到任意静态目录 / 服务器

## 玩法
- 挑战剪纸图样: 把托盘里的七块纸片拖到剪影上, 拼回原样
  - 拖动移动; 双击纸片旋转 45°; 按钮/Q,E 旋转; F 翻面 (平行四边形需要)
  - 靠近正确位置会自动吸附; 三星结算, 通关解锁下一关, 进度本地保存
- 自由创作: 无限取纸片 + 10 色纸盘, 旋转/翻面/删除/清空, 可导出 PNG

## 性能与终端体验
- 字体异步加载, 不阻塞首屏; 纸纹为预渲染 PNG 平铺, 拖拽 rAF 合帧
- PWA: 可安装到主屏幕 (manifest + sw.js), 离线可玩, 二次打开秒开
- 移动端: 触觉反馈, 双击旋转手势, 触屏专属提示文案, 安全区/热区适配
- 尊重 prefers-reduced-motion (减少动态偏好时关闭装饰动画)

## 关卡 (19 关, 由易到难)
1 正方形 · 2 小屋 · 3 小鱼 · 4 火箭 · 5 帆船 · 6 猫咪 · 7 群山 · 8 平行四边形
9 箭头 · 10 海马 · 11 狐狸 · 12 松鼠 · 13 鲨鱼 · 14 风筝 · 15 舞者 · 16 翠鸟
17 鲸鱼 · 18 天鹅 · 19 猎豹

所有关卡数据 (js/levels.js) 均经过几何校验:
形状边长/角度匹配、两两无重叠、总面积恒为 16 (标准七巧板), 且整图边连通。

## 文件结构
index.html          入口
css/base.css        重置与排版
css/paper.css       纸质主题 (纸纹/胶带/撕纸边/印章)
css/screens.css     首页/选关/弹窗
css/game.css        对局界面
js/pieces.js        七巧板几何定义与工具
js/levels.js        关卡数据 (19 关)
js/board.js         挑战模式引擎 (拖拽/吸附/IoU 判定/提示/胜利)
js/freecreate.js    自由创作模式
js/fx.js            纸屑/入场动画等特效
js/audio.js         Web Audio 合成音效
js/storage.js       进度存档
js/main.js          界面调度与启动
"""

with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('纸上几何/README.md', README)
    for root, dirs, files in os.walk(SRC):
        for f in sorted(files):
            full = os.path.join(root, f)
            rel = os.path.relpath(full, SRC)
            z.write(full, '纸上几何/' + rel)

print('打包完成:', OUT)
z = zipfile.ZipFile(OUT)
print('文件数:', len(z.namelist()))
for n in z.namelist(): print(' ', n)
