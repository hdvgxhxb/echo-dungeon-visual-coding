# 回声地牢 · 参考成品

Visual Coding · 网页游戏 · 迷宫寻路 · 中等。零运行时依赖的参考实现，**不需要 `npm install`、不需要构建、不需要联网**。

![初始界面 1280×720](../tests/screenshots/01-initial-1280x720.png)

## 启动（干净环境）

要求：Python 3（自带标准库即可）+ 任意现代浏览器（Chrome / Edge / Firefox / Safari 新版）。可选：Node.js ≥18 仅用于运行 JS 单元测试。

```powershell
cd reference-solution
python -m http.server 8000 --bind 127.0.0.1
```

浏览器打开：

- 默认：<http://127.0.0.1:8000/>
- 可复现示例：<http://127.0.0.1:8000/?seed=7&difficulty=normal>
- 三档难度：`easy`（11×11）、`normal`（15×15）、`hard`（19×19）

也可以直接双击 `index.html`，但推荐通过本地 HTTP 服务打开，以便由 URL 参数复现种子/难度。

## 操作

| 操作 | 键盘 / 鼠标 / 触控 |
|---|---|
| 上/右/下/左移动 | 方向键 或 `W A S D`；或右侧触控方向盘的四向按钮 |
| 点亮最短路径 | `H` 或点击「点亮最短路径」（金色 BFS 光迹约 1.8 秒） |
| 重走当前迷宫 | `R` 或「重走当前」 |
| 新迷宫 | 输入种子/选难度后「生成新迷宫」；通关后「再入一座迷宫」用确定性 nextSeed |
| 撞墙 | 玩家不动、不计步、状态提示；若计时尚未开始也不会开始 |

计时只从第一步成功移动开始，到达终点后停止。步数与提示次数在同一局内累加；重走/新迷宫均归零。

### 星级规则

- ★★★：`步数 === 最短路步数` 且 `提示次数 === 0`
- ★★：未达三星，且 `步数 <= ceil(最短步数 × 1.5)`
- ★：其余通关情况

## 文件结构

```
reference-solution/
├── index.html                 语义化页面：舞台/画布/状态/设置/触控方向盘
├── styles.css                 深色地牢视觉、响应式 1280×720 与移动端
├── src/
│   ├── maze.js                纯函数：种子 PRNG、DFS 迷宫、BFS、星级（浏览器+Node）
│   └── game.js                Canvas 渲染、键盘/触控、计时、界面状态、调试快照
├── tests/
│   ├── test_maze.js           Node 单元/性质测试（90 关+手工网格）
│   └── export_reference_levels.js  导出 90 条可复核向量
└── README.md                  本文件
```

仓库根目录另有 `TASK_BRIEF.md`、`rubric.md`、`inputs/`、`tests/verify.py`、`tests/browser_checks.mjs` 及证据。

## 可复现性

- 随机数：Mulberry32，相同种子返回相同序列；迷宫为奇数格点的深度优先回溯生成，所有奇数格点连通，起点/终点必可达。
- URL 参数：`?seed=<uint32>&difficulty=easy|normal|hard`；新游戏后用 `history.replaceState` 同步，刷新即可重放同一迷宫。
- `nextSeed = (seed * 1664525 + 1013904223) >>> 0`（0 时取 1），用于「再入一座迷宫」。

## 自动验证钩子（只读快照与确定性动作）

```js
window.EchoDungeon.getState()
// { seed, difficulty, size, player:{x,y}, start, goal, steps, hintsUsed, started,
//   completed, elapsedMs, optimalSteps, stars, trailLength, hintActive, hintPathLength }

window.EchoDungeon.move(dx, dy)          // 成功返回 true；撞墙/已通关返回 false
window.EchoDungeon.hint()                // 点亮 BFS 提示并 +1 次；已通关返回 false
window.EchoDungeon.restart()             // 重走当前迷宫
window.EchoDungeon.newGame(seed, 'easy') // 新开指定种子/难度
window.EchoDungeon.nextSeed()            // 当前种子的下一个确定性种子
window.EchoDungeon.shortestPathFromPlayer() // {distance, path:[{x,y},...]}
```

`window.EchoMaze` 暴露纯算法函数：`generateMaze({seed,difficulty,size})`、`shortestPath(grid,start,goal)`、`starsFor(steps,optimalSteps,hintsUsed)`、`createRng(seed)`、`normalizeSeed(value)`、`DIFFICULTIES`、`DIRECTIONS`。

## 测试方式

从**仓库根目录**运行（推荐，主验证不依赖 Node）：

```powershell
python tests/verify.py
```

它用独立的 Python BFS 核对 `tests/reference-levels-1-30.json` 的 90 条向量；若 PATH 中存在 Node（或设置 `ECHO_NODE`），也会自动运行参考成品的 JS 单元测试。也可以单独运行：

```powershell
node reference-solution/tests/test_maze.js
# {"status":"PASS", ... "generated_levels":90, ...}
```

真实浏览器交互/响应式回归需要先启动 Chromium 无头调试端口和本地 HTTP 服务，然后见仓库 `tests/browser_checks.mjs` 与 `VERIFICATION.md` 的可复现步骤。

## 设计取舍（中等难度）

- 选用纯 HTML/CSS/JS + Canvas：开箱即跑、无供应链依赖，同时覆盖状态管理、Canvas、键盘/触控、BFS、确定性随机和响应式，足以定位中等前端视觉编程题。
- 不做用户账号、后端、排行榜、付费、音效或复杂 3D：这些不增加寻路教学目标，反而抬高环境与验收成本。
- 迷宫是完美迷宫（生成树）：一定有且仅有一条简单最短路径，便于用独立 BFS 验证；提示从玩家**当前位置**计算，不写死答案。
- 美工由 Canvas 几何/渐变程序化绘制、界面只用系统字体；全包没有外部图片/字体/音频/网络请求。
