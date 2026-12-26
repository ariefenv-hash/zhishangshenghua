# 迁移说明：原生 JS → TS + React + Vite

日期：2026-12-27。目标：把 `zhishangshenghua` 从「`public/game/` 下 20 个零构建静态文件」变成与实验田同构的 React 工程，为接入 `md3e-try@glass-lab` 的液态玻璃融合版做准备。**算法零改动、视觉逐位一致、功能不裁剪**。

## 1. 迁移前的真实上线形态

原仓库 166 文件 / 18 MB，但 `.github/workflows/deploy-pages.yml` 只上传 `public/game/`：

- 实际上线：**20 文件 / 109,171 B**，8 个 `<script defer>` + 4 份 CSS + PWA 三件套 + 5 枚图标
- `src/`（Next 16 / shadcn / Prisma）、`.zscripts/`、`Caddyfile`、`scripts/` 的 PNG 实拍等 **156 文件从未参与部署**

## 2. 逐文件映射

| 原文件 | 新文件 | 处理 |
| --- | --- | --- |
| `js/pieces.js` | `src/game/pieces.ts` | 逐行迁移 + 类型；`PIECE_RAW` / `PIECE_CENTERED` / 11 个几何函数导出 |
| `js/levels.js` | `src/game/levels.ts` | **19 关数据逐字节保留**，仅 `const` → `export const` + `Level[]` 类型 |
| `js/audio.js` | `src/game/audio.ts` | Web Audio 合成音效逐个保留；`webkitAudioContext` 显式声明 |
| `js/storage.js` | `src/game/storage.ts` | 两个 localStorage key、解锁 / 星级 / 静音逻辑不变 |
| `js/fx.js` | `src/game/fx.ts` | `GRAIN_DATA_URI` 内联 PNG 逐字节保留；`buildDefs` / `createPieceGroup` / `confetti` / `shade` 不变 |
| `js/board.js` | `src/game/board.ts` | 引擎主体逐行保留；`document.querySelector` 全局 ID 改为注入 `host` + `hooks` |
| `js/freecreate.js` | `src/game/freecreate.ts` | 同上；三个宿主 `board/palette/colors` 注入；导出 PNG 逻辑不变 |
| `js/main.js` | `src/App.tsx` + `src/game/homeCat.ts` | 屏幕切换 / 弹窗 / 选关 / 键盘 / 声音 / 启动拆成 React 状态与组件；`buildHomeCat` 独立成模块 |
| `index.html` | `index.html` + 5 个组件 | head 元数据、PWA 链接、字体异步加载逐条保留；body 结构改 React JSX |
| `css/base.css` 等 4 份 | `src/styles/*.css` | **逐字节一致**，按 base→paper→screens→game 顺序 import |
| `manifest.webmanifest` | `public/manifest.webmanifest` | 逐字节一致 |
| `icons/*.png` × 5 | `public/icons/*.png` | 逐字节一致 |
| `sw.js` | `public/sw.js` | 见 §4 |
| `scripts/*.py` 等 11 份 | `tools/` | 关卡生成 / 校验工具与 `grown_silhouettes.json`，史料留存，不参与构建 |
| `download/纸上几何-游戏源码.zip` | `docs/纸上几何-原始游戏源码.zip` | 逐字节一致 |
| 其余 154 文件 | 删除 | AI Studio 模板壳、Next/Prisma/Caddy、56 张调试 PNG 实拍 |

## 3. React 化的边界（关键决策）

命令式 SVG 引擎**不重写**：`board.ts` / `freecreate.ts` 仍用 `svgEl` + `pointerdown` + rAF 合帧 + `getScreenCTM().inverse()` 直接操作 SVG DOM，React 只负责：

- 提供常驻宿主节点（`.screen.active` 语义不变，4 屏始终在 DOM）
- 屏幕状态、弹窗开关、HUD 文本、toast、静音、选关网格 JSX、首页猫咪宿主
- 通过 `BoardHooks` / `FreeHooks` 接收引擎事件（`onProgress` / `onStars` / `onWin` / `onToast` / `onCount`）

这样几何、吸附 IoU、16 变换搜索、双击旋转判定、纸纹 defs 命名空间（`bd` / `fc` / `hc`）全部与旧版一致，同时 React 组件可被 `withLiquidGlass` 之类的 HOC 包装。

## 4. 两处必要变更（非视觉）

**① SW 缓存策略**：旧 `sw.js` 写死 19 个 SHELL 文件名；Vite 产出带 hash 的 `index-*.js` / `index-*.css`，写死清单会漏缓存。新 `sw.js` 改为 install 预缓存 `index.html` + `manifest`，同源 GET 运行时入缓存，导航 network-first 回退缓存，跨域放行。`CACHE` 升 `paper-geometry-v3-react`。

**② SW 注册时机（唯一功能 bug 修复）**：原版脚本 `defer` 在 `DOMContentLoaded` 内挂 `load` 监听，必能触发；React `useEffect` 挂载可能晚于 `load`，导致注册监听错过。改为 `document.readyState === 'complete'` 时立即注册，否则 `addEventListener('load', ..., {once:true})`。真浏览器实测 `getRegistration()` 非空。

其余行为差异：toast 由 React state 驱动（原为两处各持一个 timer），视觉与 1600ms 时长一致。

## 5. 验证

```
tsc --noEmit --strict           0 错
vite build                      46 modules / 274.89 kB JS + 14.64 kB CSS
真 Chrome + Playwright          52/52，在 dist/ 静态服务上跑
```

覆盖：4 屏结构、首页猫咪 7 块与 `hc` defs、19 关网格与 133 个缩略多边形、解锁判定、棋盘 7 拼板 / 14 剪影 / 7 提示虚线、选中置顶后的旋转与翻面 transform、提示层、重开弹窗、键盘、自由创作 5 chip / 10 色 / 取片 / 换色 / 删除 / 清空 / 导出 PNG 下载事件、声音开关、manifest 与 sw.js 200、SW 已注册、375/768/1440 三视口零溢出、pageerror 0、同源请求失败 0、HTTP≥400 0。

补充一轮深度核查（见 `docs/AUDIT.md`）：真浏览器完整通关第 1 关（7 块真实 pointer 拖拽 → 吸附 → 3 星 → 解锁 → reload 持久化）、SW 断网 reload 离线可玩、`base: './'` 子路径部署、原版 12 项 computed/DOM 同口径对照、7 档视口零溢出，**46/46**。

断言里 5 个初版「失败」经核查均为断言口径错误（原版就是 19 关、选中块会 `appendChild` 置顶、`clearAll` 删的是内层 `g.piece` 而非 `piece-wrap`），已按原版语义修正，未改实现以迎合断言。

## 6. 留口

- 浏览器覆盖为桌面 Chrome 153；iOS Safari / Firefox 真内核、真机 DPR>2、触屏 `pointercancel` 频率未实测。
- Google Fonts 外链在受限网络下可能失败，回退栈已就位。
- `tools/verify_levels.py` 已改读 `src/game/levels.ts`，并修正末关（数组最后一项 `}` 后无逗号）漏检的正则，19/19 关全部通过；帆船 / 群山连通分量=2 属关卡设计，校验器只报告不判错。
