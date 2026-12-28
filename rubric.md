# 验收 Rubric：回声地牢

> 每题只以「是 / 否」判定。每项均写明复现步骤与可核对证据。  
> 参考成品应满足全部 V、F、Q 项；验收者可在 1280×720、`?seed=7&difficulty=normal` 起手，再按 Q 项扫 seeds。

## A. 视觉 Rubric（Visual）

| ID | 是/否达标条件 | 复现步骤 / 证据 |
|---|---|---|
| V-01 | **是**：1280×720 视口下页面无横向或纵向滚动条，且迷宫、步数、用时、提示次数、理论最短路、提示按钮、难度、种子、生成和重走按钮均完整在视口内。 | 浏览器 DevTools 设 1280×720；读取 `document.documentElement.scrollWidth/scrollHeight` 和关键控件 `getBoundingClientRect()`。参考证据：`tests/browser-evidence.json -> layout`，`scrollWidth=1280, scrollHeight=720`，8 个关键元素 `inViewport=true`。 |
| V-02 | **是**：初始画面可一眼区分墙、可行走地面、起点、终点和玩家；玩家是青蓝色发光圆形，终点是金色菱形，位于右下区域。 | 截屏 `tests/screenshots/01-initial-1280x720.png`：深色砖墙、蓝色圆角地砖、左上青色玩家、右下金色菱形；无需放大即可区分。 |
| V-03 | **是**：点击提示后，棋盘上出现从玩家当前位置到终点的金色发光路径，路径严格沿格子中心且不穿墙；约 1.8 秒后自动消失。 | 按 H 后 160ms 内截图 `02-hint-active-1280x720.png`；状态文字“回声勾勒出 56 步的最短路线”；450ms 截图仍有光迹，1.8s 后消失。 |
| V-04 | **是**：到达终点后出现居中的通关界面，含标题、星级、步数/用时/理论最短路摘要和「再入一座迷宫」按钮；遮罩不能让页面布局跳动。 | 截图 `03-completed-1280x720.png`；`#winOverlay.hidden === false`、`#winStars.textContent === '★★★'`。 |

## B. 功能 Rubric（Functional）

| ID | 是/否达标条件 | 复现步骤 / 证据 |
|---|---|---|
| F-01 | **是**：初始 `seed=7,difficulty=normal` 为 15×15；玩家在 `(1,1)`，步数 0，提示 0，状态未通关，理论最短路 56，且计时未启动。 | 打开 `/?seed=7&difficulty=normal`，`EchoDungeon.getState()`；证据 `tests/browser-evidence.json -> initial_state`。 |
| F-02 | **是**：从起点按 **↑ 撞上边界墙** 时，玩家仍为 `(1,1)`、步数仍 0、计时仍未启动，状态栏出现“石墙挡住了去路”。 | CDP 发送 `ArrowUp` keyDown/keyUp，读取快照和 `#statusText`；证据 `after_wall_bump`。 |
| F-03 | **是**：按「最短路径的第一步方向」发送键盘事件后，玩家前进一步、步数变 1、计时开始，右侧步数显示 1，运行状态变为「正在探索」。 | CDP 发送对应方向键并等 280ms；证据 `after_keyboard_step` 及 `#steps`/`#runState` 文本。 |
| F-04 | **是**：按 R（键）或点「重走当前」后，玩家回到起点、步数=0、提示次数=0、计时为 `00:00.0`、`started=false`、通关层隐藏。 | CDP 发送 `r` 后读取快照与 DOM；证据 `after_reset`、`#timer`、`#winOverlay.hidden`。 |
| F-05 | **是**：按 H 或点「点亮最短路径」：提示次数 +1，`hintActive=true`，`hintPathLength>1`，状态文字包含“最短路线”，玩家位置和步数不变。 | CDP 发送 `h` 后 160ms 读取 `after_hint`；截图 `02-hint-active-1280x720.png`。 |
| F-06 | **是**：从起点沿参考算法给出的一条最短路走完全程后，`completed=true`、`steps=optimalSteps`、`stars=3`、`hintsUsed=0`，通关层显示，运行状态为「已通关」，提示按钮 `disabled=true`。 | 重走后先按键盘第一步，等待 520ms，再调用 `move(dx,dy)` 逐格走剩余最短路；证据 `completion`、`#runState`、`#hintBtn.disabled`。 |
| F-07 | **是**：通关后计时冻结：再等 420ms，读取 `elapsedMs` 与通关时相差 `<30ms`；继续调用移动返回 `false`。 | 参考证据 `timer_was_frozen=true`；等待后截图显示同一用时 `00:00.5`。 |
| F-08 | **是**：通关后点「再入一座迷宫」：生成的新 `seed` 等于通关前的 `nextSeed()`，且 `steps=0`、`completed=false`、通关层隐藏。 | 点击 `#playAgainBtn`；证据 `after_play_again_seed` 与状态检查。 |
| F-09 | **是**：把难度下拉切到「见习者」即时得到 `size=11,difficulty=easy,optimalSteps>0`；在种子框输入 `123` 并点「生成新迷宫」得到 `seed=123, difficulty=easy, size=11`，`location.search` 与种子标签均含 123。 | 修改控件值并派发 `change`/`click`；证据 `after_difficulty_change`、`after_seed_apply`、`location.search`。 |
| F-10 | **是**：点击页面内触屏方向盘朝可走方向的一格后，玩家坐标移动到相邻格且步数=1；朝墙方向被拦截时不改变状态。 | 新开 `seed=7,normal` 后读取最短路第一步，点击对应 `[data-dir]` 按钮；证据 `after_dpad_click_steps=1` 和移动前后快照。 |
| F-11 | **是**：在种子/难度输入控件中键入不会触发角色移动；方向键、WASD、H、R 在普通焦点下可用；按钮和表单有可见文字/标签。 | 检查 `handleKey` 在 INPUT/SELECT/TEXTAREA 时直接返回；HTML label/for、aria-label、role=status；代码审阅即可，无歧义。 |

## C. 定量 Rubric（Quantitative）

| ID | 是/否达标条件 | 复现步骤 / 证据 |
|---|---|---|
| Q-01 | **是**：seeds 1..30 × 三档难度共 90 条向量，独立 Python BFS 得到的距离都等于记录的 `optimalSteps`（>0），且 `shortestPath` 长度 = 距离+1。 | 在仓库根目录运行 `python tests/verify.py`；证据 `tests/verification-machine.json -> independent_bfs_vectors_checked=90`、`status=PASS`。 |
| Q-02 | **是**：90 个关卡的四周全为墙（`1`），起点 `(1,1)` 与终点 `(size-2,size-2)` 为开放地面（`0`）；路径每一步四邻接且全在 `0` 上。 | 同一 Python 脚本逐条断言；独立 BFS 之外的边界/路径检查。 |
| Q-03 | **是**：相同种子 + 难度生成完全相同的序列化迷宫；不同种子生成不同布局；同难度 30 个种子的网格互不相同。 | `node reference-solution/tests/test_maze.js` 或 `python tests/verify.py`（检测到 Node 时自动调用）；证据 `javascript_regression.result.status=PASS`。 |
| Q-04 | **是**：逐个生成 90 个关卡都能在 200ms 内完成生成+求解；参考环境的实测最慢单关应远低于阈值。 | `reference-solution/tests/test_maze.js` 用 `performance.now()` 逐关计时并断言 `longestLevel < 200ms`；实测见 `VERIFICATION.md` 与 `tests/verification-machine.json`。 |
| Q-05 | **是**：星级函数满足边界：`starsFor(21,21,0)=3`；`starsFor(21,21,1)=2`；`starsFor(22,21,0)=2`；`starsFor(32,21,0)=2`；`starsFor(33,21,0)=1`；通关最短无提示实例为 3 星。 | Node 单元测试 + 真实浏览器核对 F-06；阈值 `ceil(1.5×21)=32`。 |
| Q-06 | **是**：真实浏览器在 1280×720 完成初始→撞墙→移动→重走→提示→最短通关→再开→难度/种子切换→触屏按钮全流程期间，`console/runtime/log error = 0`，外部网络请求 `= 0`。 | `tests/browser_checks.mjs` 经 CDP 实测并写 `tests/browser-evidence.json`；要求 `external_requests=[]`、`console_errors=[]`。 |
| Q-07 | **是**：计时精度显示到 0.1 秒且格式为 `mm:ss.t`；成功移动时步数增量恰好 +1，撞墙时增量 0；提示一次计数恰好 +1。 | DevTools/CDP 取 `#timer` 格式与 `EchoDungeon.getState()` 的 `steps/hintsUsed` 在 F-02/F-03/F-05 前后作差。 |

## 总验收规则

- 参考成品必须同时通过 **V-01..V-04、F-01..F-11、Q-01..Q-07**，才判为满足本次交付。
- 任一硬性项为「否」：记录对应 ID、期望/实际、截图或 stdout；修复后重跑。不得以“看起来差不多”代替可判定阈值，也不能用相似款实现代替原要求。
- 验收顺序：先静态打开 V-01/V-02（无须交互），再 F-01→F-10 手动/自动交互，最后运行 Q 脚本并对照 `VERIFICATION.md`。
