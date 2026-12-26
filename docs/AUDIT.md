# 全面核查报告（TS + React + Vite 迁移版）

日期：2026-12-27。对象：`ariefenv-hash/zhishangshenghua @ 6bf5069`（及其核查后的增量修复）。
口径：先查「本身有没有问题」，发现问题就地修，再修后复验并推送。

## 1. 结论

**项目本身可正常运行，核心玩法闭环完整**。核查发现 **2 个真问题**（都在工程配套层，不在游戏实现层），已修复并推送；修复后静态、构建、浏览器、离线、子路径、原版对照全部通过。

| 层 | 结果 |
| --- | --- |
| 静态 | 50 文件 / 1,060,665 B；远端 tree 与本地 blob sha1 逐位一致 |
| 构建 | `tsc --strict` 0 错；`vite build` 46 modules；CI `npm ci` + build 全绿 |
| 浏览器 | 基础 **52/52** + 深度 **46/46** = **98/98** |
| 关卡 | 几何校验 **19/19**（形状 / 无重叠 / 面积 16 / 数量 2:1:2:1:1） |
| 原版对照 | 12 项 DOM/computed 值逐项相同 |

## 2. 发现的两个真问题

### ① `package-lock.json` 锁死第三方明文镜像（可移植性 / 供应链）

119 个 `resolved` 全是 `http://mirrors.cloud.tencent.com/npm/...`——**明文 HTTP + 第三方镜像**，源于本地安装时用的镜像参数。虽然 CI 当时能跑通，但换网络 / 镜像故障 / 策略变化时 `npm ci` 会挂，且明文传输无完整性保障（仅靠 `integrity` 兜底）。

修复：119 条统一改为 `https://registry.npmjs.org/...`，`integrity` 与版本一字未动。修后复核：非官方源 0、明文 http 0、lockfileVersion 3、119 个 resolved 齐全。推送后 CI 的 `Install (npm ci)` 在官方源下再次成功。

> 上一轮曾尝试改写，但匹配串写成 `https://mirrors...` 而实际是 `http://`，所以漏了；这轮逐条枚举才发现。

### ② `tools/verify_levels.py` 开箱跑不了，且漏检最后一关

- 硬编码 `LEVELS_PATH = '/home/z/my-project/public/game/js/levels.js'`（原 AI Studio 路径），迁移后文件不存在 → `FileNotFoundError`
- 正则结尾要求 `},`；数组最后一项「猎豹」是 `}` 后直接 `]`，导致**只解析 18 关**，最后一关从未被几何校验

修复：路径改为 `Path(__file__).resolve().parent.parent / 'src/game/levels.ts'`；正则改为 `pieces:\s*\[(.*?)\]\s*,?\s*\}\s*,?`。修后 **19/19 全通过**，`猎豹(cheetah)` 补验通过（面积 16、连通分量 1）。用同一脚本指向原版 `levels.js` 对照，结论一致。

> 帆船 / 群山连通分量=2 是关卡设计（分离部件），校验器只报告不判错，非缺陷。

## 3. 静态核查明细

- **原样资源**：4 份 CSS、manifest、5 枚 PWA 图标，与原版 **SHA-256 逐字节一致**；原始源码 zip 48,928 B 存档
- **关卡数据**：`LEVELS` 数组体 6,909 字符**逐字符一致**（19 关、133 个多边形）；`FREE_COLORS` 10 色一致
- **无污染**：0 处 `github_pat_` / `x-access-token`；0 处 `document.querySelector` 残留于 TS/TSX；0 个模板文件（`.env` / `next.config.ts` / `Caddyfile` / `bun.lock` / `components.json` / `.db`）；0 open issue / 0 fork / 0 star
- **CI/Pages**：`Deploy game to GitHub Pages` 三步全 success；Pages 为 workflow 型（status 空属记录口径），单 main 分支、无 tag/release

## 4. 浏览器核查明细

### 基础 52 项（构建产物 `dist/` 静态服务）
4 屏结构 / 首页猫咪 7 块与 `hc` defs / 19 关网格与 133 缩略多边形 / 解锁判定 / 棋盘 7 拼板·14 剪影·7 提示虚线 / 选中置顶后的旋转与翻面 transform / 提示层 / 重开弹窗 / 键盘 / 自由创作 5 chip·10 色·取片·换色·删除·清空·**导出 PNG 下载事件** / 声音开关 / manifest 与 sw.js 200 / SW 已注册 / 375·768·1440 零溢出 / pageerror 0 / 同源请求失败 0 / HTTP≥400 0。

### 深度 46 项
**完整通关闭环**（此前未覆盖）：从页面 DOM 读出 5 类居中多边形与目标多边形，用与引擎同构的质心 / IoU 函数求 16 种(旋转×翻转)最优变换（7 块 IoU = 1.000/0.975/0.941/1.000/1.000/0.941/1.000），再逐块用**真实 mouse pointer 事件**选中 → 点旋转/翻面按钮 → 拖拽到目标质心 → 松手触发吸附：7/7 locked、HUD 7/7、胜利弹窗、3 星、首次通关文案、`localStorage {square:3}`、下一关解锁、reload 后进度仍在。

**离线可玩**：等 `navigator.serviceWorker.controller` 就绪 → `setOffline(true)` → reload，React 仍挂载、猫咪 7 块、无 pageerror（验证运行时缓存确实覆盖 hashed bundle）。

**子路径部署**：把 `dist/` 放到 `/zhishangshenghua/` 模拟 Pages 形态，相对路径资源、manifest、SW 注册、19 关渲染全通过。

**原版对照**：起原版 `public/game/` 静态服务，与新版同口径取 12 项：`screens=4`、`cat=7`、`--paper=#f7efdc`、`bodyBg=rgb(233,220,192)`、字体栈、19 卡、133 多边形、7 拼板、14 剪影、7 提示、5 chip、10 色 —— **逐项相同**。

**视口**：320 / 375 / 414 / 768 / 1024 / 1440 / 1920 七档，横向溢出均为 0。

## 5. 如实留口

- 浏览器内核为桌面 Chrome 153；iOS Safari / Firefox 真内核、真机 DPR>2、触屏 `pointercancel` 频率、折叠屏未实测。
- Google Fonts 外链在受限网络下可能失败，`base.css` 有 `Kaiti SC` / `Songti SC` 兜底；核查中已把字体外链排除出「请求失败 / HTTP≥400」判定。
- 沙盒直连 `github.io` 整域 403、CI artifact 下载被出口策略拦截，故线上真机观感未亲眼确认；等价证据为 CI 逐步 success + main 树逐位一致 + 本地构建产物 98/98。
- `tools/` 其余脚本（关卡生成、资源压测）仍是史料，未纳入 CI，不在本次「本身没问题」的验证范围。
