# 接入 `md3e-try@glass-lab` 的准备说明

本轮**只做工程迁移，未接玻璃层**。这份文档把「为什么现在能直接接」和「接的时候要守什么」写清，供下一轮按实验田纪律执行。

## 1. 为什么迁移后就能接

`glass-lab` 的 `drop-in/glass/withLiquidGlass.tsx` 是 **React HOC**，包装 `drop-in/components/` 下 26 个可渲染组件，导出 26 个 `XGlass`。旧版是 `<script defer>` 原生 DOM，没有组件边界可包；现在：

- 5 个屏幕组件 + 3 个弹窗组件都有明确 React 边界
- 引擎宿主节点由 React `ref` 持有，HOC 可在外层包 `GlassSurface` / `GlassFieldScope`
- `src/App.tsx` 单一装配层，接 `LiquidGlassScope` 只需一处

## 2. 可挂玻璃的 DOM 节点清单（逐节点，非估算）

| 挂点 | 选择器 / 组件 | 建议档位（对照 `componentSpecs.ts`） |
| --- | --- | --- |
| 首页主卡 | `.home-inner.paper-card` | card |
| 3 个弹窗纸卡 | `.dialog-paper.paper-card` | card |
| 首页 2 按钮 | `.paper-btn` × 2 | control |
| 弹窗按钮 | `.paper-btn.ghost` × 7 | control |
| 选关 19 卡 | `.level-card` × 19 | card |
| 游戏顶栏 / 自由顶栏 | `.topbar` × 2 | panel |
| HUD 徽标 | `.hud` × 4 | control |
| 底部控制条 | `.controls` / `.free-bar` | panel |
| 图标按钮 | `.icon-btn` × 15 | control |
| 色盘 swatch | `.swatch` × 10 | control |
| 纸片 chip | `.piece-chip` × 5 | control |
| toast | `#toast` | ambient |

合计与实验田 26 条逐组件规格表量级相当，可做成一份「逐挂点规格表」对齐纪律。

## 3. 色源：不要手写糖果色

玻璃层色值一律由 `M3ThemeTokens` 的 `--md-*` 提供。本项目可用两条种子：

- `--seal: #b5543b`（朱砂印章，高彩度）
- `--desk: #e9dcc0`（桌面纸色，低彩度暖色）

经 `buildM3Theme(seedHex, variant, isDark)` 生成 HCT 五支 TonalPalette 与明暗 tokens，再叠 `dessertTheme.ts` 的三态 / 10 口味 / 甜度厚度霜度。`base.css` 现有 13 个 CSS 变量保持不动，玻璃层新增 `--md-*` 一层，两层不抢活。

## 4. 零渐变契约的分层裁决

`glass-lab` 硬契约：**玻璃层零 CSS 渐变、零硬编码糖果色 HEX、零降采样、cap=3、静止态 `backdrop-filter:none`、几何 0px 偏移**。

本项目 4 份 CSS 共 **17 处 `gradient(`**（纸纹、胶带、卡片底、按钮高光）+ 1 处 `backdrop-filter`。裁决：

- 这 17 处属**底图与装饰层**，是「纸质感」的来源，删掉就不是纸上几何了 → 保留，按顶替基线登记
- 零渐变契约只约束**新加的玻璃折射层**；`withLiquidGlass` 的位移图用 canvas 烘焙 + `feDisplacementMap`，不写渐变
- `sourceSha256` 或哈希锁要锁 4 份 CSS，证明迁移与接玻璃两轮都没改它们

## 5. 交互与性能注意点

- 游戏本体已有 rAF 合帧拖拽、缓存 `ctmInv`、双击 400ms 判定、`pointercancel` 兜底；玻璃层 `acquireLens` / 弹簧光学 `+20% scale` 也在 rAF 里写 SVG 属性，**两套 rAF 不能互相 setState**，需按 `controlBridge.ts` / `motionWarp.ts` 的命令式桥接口径接
- `activeLensCap = 3`，拖拽中最多 1 个 lens 活跃；`prefers-reduced-motion` 下收敛
- `index.html` 有 `maximum-scale=1.0` 与 `overflow:hidden`，`IntersectionObserver` 视口裁剪与 `ResizeObserver` 尺寸真变判定要单独验
- SW 缓存已改为运行时缓存；接玻璃层若新增 hashed chunk，**无需改 SHELL**，但 `CACHE` 建议随版本递增以强制刷新

## 6. 验收建议（下一轮按 DISCIPLINE 全量核查）

1. 逐节点几何 `delta = 0px`（尤其 `.icon-btn` 44px 触达区、`.swatch`、`.piece-chip`）
2. 玻璃层零渐变 / 零硬编码色 / 静止零 filter / 位图尺寸 = CSS × DPR
3. 拖拽期间玻璃层不打断 `getScreenCTM` 逆矩阵缓存与吸附 IoU 判定
4. 3 视口 × 明暗 × 三态（matte/liquid/dessert）截图矩阵
5. Pages 部署树与 `dist/` 逐位一致、CI `npm run build` 全绿
