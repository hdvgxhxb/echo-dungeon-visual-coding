# 回声地牢（Echo Dungeon）

**Visual Coding · 网页游戏 · 迷宫寻路 · 中等** 的一件完整、原创、可复核的数据题包：原始需求、输入素材、可运行参考成品、二值 rubric、来源授权与自动验证报告同目录交付。

![实际参考成品 · 1280×720](tests/screenshots/01-initial-1280x720.png)

## 一分钟看懂交付

| 题目要求的部分 | 位置 | 说明 |
|---|---|---|
| 1. 原始需求 | [`TASK_BRIEF.md`](TASK_BRIEF.md) | 真实委托口吻的背景、两轮演进、FR/NFR 编号、范围与不做项 |
| 2. 输入素材 | [`inputs/`](inputs/)（见下） | 原创概念图、低保真线框、设计简报、90 条种子对照表、生成脚本 |
| 3. 参考成品 | [`reference-solution/`](reference-solution/) | 零依赖纯 HTML/CSS/JS + Canvas；可玩、可复现、可自动验证 |
| 4. 验收 rubric | [`rubric.md`](rubric.md) | 视觉 V-01..04、功能 F-01..11、定量 Q-01..07，全为是/否判据 |
| 来源与授权 | [`SOURCES_AND_LICENSES.md`](SOURCES_AND_LICENSES.md)、[`LICENSES/`](LICENSES/) | 全部原创；代码 MIT，文档/图形/数据 CC BY 4.0，明示可用于 AI 训练评测与改写 |
| 唯一性/范围自检 | [`UNIQUENESS_CHECK.md`](UNIQUENESS_CHECK.md) | 场景—题型—难度映射、原创性核查维度与哈希方法 |
| 实测证据 | [`VERIFICATION.md`](VERIFICATION.md)、[`tests/`](tests/) | 独立 Python BFS 报告、Node 测试、真实 Chromium 截图与逐项操作记录 |

## 选题一句话

《回声地牢：可复现迷宫寻路实验室》——一个零依赖的浏览器迷宫游戏：用方向键/WASD/触控在确定种子的地牢中从塔门走到「回声之门」，记录步数与时间；按 `H` 后以金色光迹显示用 BFS 算出的当前位置到终点的最短路线；越接近最优且不使用提示，星级越高。

- 三档难度：见习者 11×11 / 探险家 15×15 / 地牢大师 19×19
- 可复现：`?seed=7&difficulty=normal` 或种子输入框；同参数同迷宫
- 可验证：`window.EchoDungeon.getState()` 只读快照 + 确定性动作
- 全原创：无第三方图像/字体/音频/代码/网络请求

## 不需要安装任何东西就能玩参考成品

```powershell
cd reference-solution
python -m http.server 8000 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8000/?seed=7&difficulty=normal
```

方向键/`WASD` 移动，`H` 提示，`R` 重走；右侧有触控方向盘、难度和种子设置。详细操作/结构/API 见 [`reference-solution/README.md`](reference-solution/README.md)。

## 目录树

```text
clawhunt-10186-echo-dungeon/
├── README.md                         ← 本文件
├── TASK_BRIEF.md                     ← 原始需求（第一轮/第二轮演进 + FR/NFR）
├── rubric.md                         ← 二值验收 rubric（V/F/Q）
├── SOURCES_AND_LICENSES.md           ← 来源、原创声明、授权范围
├── UNIQUENESS_CHECK.md               ← 指定场景/题型/难度、不重复核验
├── VERIFICATION.md                   ← 实测记录与复现命令
├── inputs/
│   ├── design-brief.md               ← 原创输入：视觉方向与信息层级
│   ├── design-reference.png          ← 原创概念图（非最终截图）
│   ├── reference-wireframe.svg       ← 原创低保真交互线框
│   ├── maze_seeds.csv                ← 3 档×30 种子及期望最短步数
│   └── generate_assets.py            ← 素材生成脚本（Pillow）
├── reference-solution/
│   ├── index.html / styles.css
│   ├── src/maze.js                    ← PRNG/迷宫生成/BFS/星级
│   ├── src/game.js                    ← Canvas 渲染/输入/计时/快照 API
│   ├── tests/test_maze.js             ← Node 单元+性质测试（90 关）
│   ├── tests/export_reference_levels.js
│   └── README.md
├── tests/
│   ├── verify.py                      ← 纯标准库独立校验（主验证命令）
│   ├── reference-levels-1-30.json     ← 90 条参考向量（网格+最短路）
│   ├── browser_checks.mjs             ← CDP 真实浏览器回归脚本
│   ├── browser-evidence.json          ← 浏览器实测快照/断言
│   ├── screenshots/                   ← 实际运行截图（初始/提示/通关）
│   ├── verification-machine.json      ← 独立校验运行摘要
│   └── sha256-manifest.txt            ← 交付文件哈希清单
└── LICENSES/MIT.txt、CC-BY-4.0-NOTICE.txt
```

## 复现验证（在仓库根目录）

```powershell
# 1) 主验证：独立 Python BFS 核对 90 条向量 + 静态素材检查
#    若有 Node，也会自动运行 JS 回归
python tests/verify.py

# 2) 单独运行 JS 算法回归
node reference-solution/tests/test_maze.js

# 3) 真实浏览器交互/布局回归（需按 VERIFICATION.md 启动 HTTP 服务与无头 Edge 9333 调试端口）
node tests/browser_checks.mjs
```

检查结果应分别为 `status: PASS`（Python 独立 BFS 90 向量 + 浏览器全流程）。实际执行环境、命令、stdout 摘要、截图和逐条 rubric 结果均写入 `VERIFICATION.md`；机器可读证据在 `tests/verification-machine.json` 与 `tests/browser-evidence.json`。

## 已知范围 / 明确不做

- 这是一个**可独立运行的教学级参考成品和数据集题**，不是商业生产游戏；不做账号、后端、排行榜、支付、广告、联网遥测。
- 难度定位中等：完成度覆盖视觉、功能、定量三类验收；不靠堆砌无关功能/长度。
- 原创声明与“不与其他单重复”的核验方法见 `UNIQUENESS_CHECK.md`；公开列表不能看到其他投标私有内容，故不虚称与不可见提交绝对不同，但本包确为从零新作并可哈希查重。
