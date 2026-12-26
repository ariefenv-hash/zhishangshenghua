# 纸上几何 · 七巧板创意拼图

> 一 剪 一 拼 · 纸 上 生 花

纸质手感的七巧板创意拼图：19 张剪纸图样挑战，或自由拼贴创作（60 片上限、换色、导出 PNG）。

**在线体验**：<https://ariefenv-hash.github.io/zhishangshenghua/>

## 技术栈

TypeScript + React 19 + Vite 6，**纯前端、PWA 离线可玩**。2026-12-27 由原生 JS + `<script defer>` 版本完整迁移，算法与视觉逐值保留，DOM 层改为 React 组件。详见 [迁移说明](docs/MIGRATION.md) 与 [玻璃层接入准备](docs/DROPIN-READY.md)。

## 本地运行

```bash
npm ci
npm run dev        # http://localhost:5173
npm run build      # tsc --noEmit && vite build -> dist/
npm run preview    # 预览构建产物
```

`vite.config.ts` 用 `base: './'`，构建产物为相对路径，适配 GitHub Pages 子路径与 `file://` 直开。

## 目录

| 路径 | 内容 |
| --- | --- |
| `src/game/` | 8 个引擎模块（几何 / 关卡 / 音效 / 存储 / 特效 / 挑战 / 自由 / 首页动画） |
| `src/components/` | 5 个屏幕与弹窗组件 + 内联 SVG 图标 |
| `src/styles/` | 4 份 CSS，与原版逐字节一致 |
| `public/` | manifest / sw.js / 5 枚 PWA 图标 |
| `tools/` | 原仓库关卡生成与校验脚本（史料，不参与构建） |
| `docs/` | 迁移说明、玻璃层接入准备、原始源码归档 |

## 部署

push 到 `main` 触发 `.github/workflows/deploy-pages.yml`：Node 22 → `npm ci` → `npm run build` → 上传 `dist/` → `actions/deploy-pages@v4`。

## 验证口径

真 Chrome + Playwright 在**构建产物**上跑 52 项断言：结构 / 19 关网格 / 挑战拖拽旋转翻面提示重开 / 自由创作取片换色删除清空导出 PNG / 声音开关 / SW 注册 / 3 视口零溢出 / 零 pageerror / 零同源请求失败。浏览器级验证脚本不在仓库内（一次性取证），结论见 `docs/MIGRATION.md`。

## 如实留口

- Google Fonts 外链在受限网络下可能失败，`base.css` 有 `Kaiti SC` / `Songti SC` 本地楷宋兜底。
- 无 iOS Safari / Firefox 真内核实测；`fx.ts` 的 `feDropShadow` 与 `getScreenCTM` 按其标准能力接线。
- 关卡数据经 `tools/verify_levels.py` 逐关几何校验：**19/19 通过**（含此前被正则漏检的末关「猎豹」）；该工具已改为直接读 `src/game/levels.ts`。
