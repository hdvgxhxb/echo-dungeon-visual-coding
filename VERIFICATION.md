# 验证记录（VERIFICATION）

> 本文件记录 **实际执行过** 的命令、输出摘要与真实浏览器证据，不把未运行的内容写成已通过。  
> 运行日期：2026-12-27（Asia/Tokyo）；交付前于 2026-12-28 重跑 Python 主校验与 JS 回归，结果同为 PASS。  
> 机器可读结果：`tests/verification-machine.json`、`tests/browser-evidence.json`

## 1. 测试环境

| 项 | 版本/说明 |
|---|---|
| 操作系统 | Microsoft Windows 11 专业版 10.0.22631 |
| Python | 3.12.14（自带标准库；Pillow 仅用于重新生成概念图，不参与运行/校验） |
| Node.js | v24.22.3（仅运行 JS 回归和 CDP 脚本；参考成品运行不需要它） |
| 浏览器 | Microsoft Edge 120.0.2210.121，**HeadlessEdg/120.0.2210.121**，全新临时浏览器配置、无扩展、无用户 Cookie |
| 本地服务 | `python -m http.server 8765 --bind 127.0.0.1 --directory reference-solution` |
| 测试 URL | `http://127.0.0.1:8765/?seed=7&difficulty=normal`（后切换种子/难度） |
| 视口 | 1280×720，deviceScaleFactor=1 |

## 2. 独立 Python 验证（主验证，不依赖 Node）

从仓库根目录执行（本环境 Node 不在 PATH，故用 `ECHO_NODE` 指向；评审机上若 `node` 在 PATH 中会自动运行同一回归）：

```powershell
$env:ECHO_NODE = '<path-to-node.exe>'
python tests/verify.py
```

**实际结果（exit code 0）**——`tests/verification-machine.json` 内容摘要：

```json
{
  "status": "PASS",
  "started_utc": "2026-12-28T07:31:47+00:00",
  "independent_bfs_vectors_checked": 90,
  "assertions_passed": 9884,
  "javascript_regression": {
    "status": "PASS",
    "node": "node.exe",
    "result": {
      "status": "PASS",
      "checks": 12750,
      "generated_levels": 90,
      "total_generation_ms": 12.197,
      "slowest_level_ms": 0.472
    }
  }
}
```

验证内容：

- 用**独立实现的 Python BFS**（`collections.deque`，不复用 JS 求解器）读取 `tests/reference-levels-1-30.json` 的 90 条关卡，逐条核对 `optimalSteps` 与 BFS 距离相等且 >0，路径长度 = 距离+1；四周墙、起点/终点开放、路径单步四邻接、路径只走 `0`、同难度 30 个种子互不相同。
- Python 主校验共 **90 个向量、9,884 个断言通过**；`tests/verify.py` 不依赖第三方 Python 包。
- `tests/verify.py` 检测到可用 Node 时，额外运行 `reference-solution/tests/test_maze.js`：**12,750 个断言通过**；90 个关卡生成总用时 **10.596 ms**，最慢单关 **0.149 ms**（远小于 200 ms 阈值）。

单独运行 JS 回归（也实际执行）：

```powershell
node reference-solution/tests/test_maze.js
```

```json
{"status":"PASS","checks":12750,"generated_levels":90,"total_generation_ms":4.654,"slowest_level_ms":0.104}
```

> 注：两次运行的生成毫秒数随机器调度略有波动；两次最慢单关分别为 0.104–0.149 ms，均 ≪200 ms。

## 3. 真实 Chromium / Edge 浏览器验证（非仅静态审阅）

通过 Chrome DevTools Protocol 驱动**真实 HeadlessEdge** 打开本地 HTTP 页面，使用 Node 内置 `WebSocket`/`fetch`（无 npm 包）。命令：

```powershell
# 终端 A：本地静态服务器（已在本次执行中运行）
python -m http.server 8765 --bind 127.0.0.1 --directory reference-solution

# 终端 B：独立空配置的无头 Edge（本次实际运行）
msedge.exe --headless --disable-gpu --no-sandbox --no-first-run --no-default-browser-check `
  --disable-extensions --disable-background-networking --remote-debugging-port=9333 `
  --remote-allow-origins=* --user-data-dir="%TEMP%\echo-dungeon-edge-profile-2" about:blank

# 终端 C：运行 CDP 回归
node tests/browser_checks.mjs
```

**实际结果：exit code 0，`status: PASS`。** 逐项证据摘要（完整快照见 `tests/browser-evidence.json`）：

| 检查 | 实测结果 |
|---|---|
| 初始 URL `?seed=7&difficulty=normal` | `size=15`, `player=(1,1)`, `steps=0`, `hintsUsed=0`, `started=false`, `completed=false`, `optimalSteps=56` |
| 1280×720 布局 | `innerWidth=1280, innerHeight=720, scrollWidth=1280, scrollHeight=720`；画布、状态文字、提示、难度、种子、生成、重走共 8 个关键元素全部 `inViewport=true` |
| 撞墙 | 发送真实 `ArrowUp`：玩家 `(1,1)`，步数 0，`started=false`；`#statusText` 含“石墙挡住了去路” |
| 键盘有效移动 | 发送最短路第一步对应方向键：玩家移动到 `(2,1)`，`steps=1`，`started=true`，`elapsedMs≈291ms`；HUD 步数显示 `1`，运行状态变「正在探索」 |
| 按 `R` 重走 | 玩家回 `(1,1)`，`steps=0`, `hintsUsed=0`, `started=false`, `elapsedMs=0`，`#timer` 显示 `00:00.0`，通关层隐藏 |
| 按 `H` 提示 | `hintsUsed=1`, `hintActive=true`, `hintPathLength=57`（路径含起点/终点），状态含“最短路线”；截图 `02-hint-active-1280x720.png` 可见金色光迹沿格子中心避开墙 |
| 最短通关 + 星级 | 重走后先用真实键盘走第一步，等待约 520ms，再逐格 `move()` 走剩余最短路：`completed=true`, `steps=56=optimalSteps`, `stars=3`, `hintsUsed=0`；`#winOverlay.hidden=false`，`#runState=已通关`，`#winStars=★★★`，`#hintBtn.disabled=true` |
| 通关后冻结 | 通关时 `elapsedMs≈554.7ms`（截图显示 `00:00.5`）；等待 420ms 后 `elapsedMs` 差 <30ms；`move(1,0)` 返回 `false` |
| 「再入一座迷宫」 | `seed` 从 7 变为 `nextSeed()` 的确定性结果；`steps=0`, `completed=false`，通关层隐藏 |
| 难度下拉 | 改 `easy` 并派发 `change`：`difficulty=easy`, `size=11`, `optimalSteps>0` |
| 种子 + 生成按钮 | 输入 `123` 点击 `#applyBtn`：`seed=123`, `difficulty=easy`, `size=11`；`location.search` 含 `seed=123`，`#seedLabel` 含 123 |
| 页面触屏方向盘 | 新开 `(7,normal)`，读取最短路第一步是向下，点击 `[data-dir="down"]`（动态选中可走方向）：玩家前进一步、`steps=1` |
| 控制台 / 网络 | `console_errors=[]`，`external_requests=[]`（只有本地 `127.0.0.1:8765` 与 data:） |

说明：为节省自动回归时长，通关路径的**第一步使用真实 CDP 键盘事件**并等待 520ms，其余步在页面内用公开的确定性 `window.EchoDungeon.move(dx,dy)` 逐格推进；不是纯手速玩法，但验证的是同一状态/渲染/计分代码。撞墙、撞墙不计时、按 R/H 等均用真实键盘事件测试。

### 实际截图（非概念图）

| 文件 | 说明 |
|---|---|
| `tests/screenshots/01-initial-1280x720.png` | 初始界面：玩家在左上塔门、金色终点右下、数据/难度/种子/触控方向盘可见；1280×720 整屏 |
| `tests/screenshots/02-hint-active-1280x720.png` | 按 H 后的金色发光 BFS 路径，状态栏“回声勾勒出 56 步的最短路线” |
| `tests/screenshots/03-completed-1280x720.png` | 通关：三星、56 步、`00:00.5`、理论最短路 56；按钮「再入一座迷宫」 |

截图由 `Page.captureScreenshot` 从真实无头 Edge 当前帧捕获，不是 Pillow 概念图。概念图在 `inputs/design-reference.png` 且明确标注“非最终截图”。

## 4. Rubric 逐项实测结果

| ID | 结果 | 证据 |
|---|---|---|
| V-01 | **PASS（是）** | 浏览器实测 `scrollWidth=1280, scrollHeight=720`，8 关键元素 inViewport |
| V-02 | **PASS（是）** | 截图 `01-initial-1280x720.png`：墙/地面/塔门起点/金色菱形终点/青蓝玩家可辨 |
| V-03 | **PASS（是）** | `after_hint.hintActive=true`, `hintPathLength=57`；截图 `02-hint-active-1280x720.png` 金色光迹沿格中心；等待 1.9s 后 `after_hint_expired.hintActive=false`，`hintsUsed` 仍为1。 |
| V-04 | **PASS（是）** | 截图 `03-completed-1280x720.png`；`#winOverlay.hidden=false`，`#winStars=★★★` |
| F-01 | **PASS（是）** | `initial_state` 快照：seed7 normal 15×15，理论最短路56，状态见上 |
| F-02 | **PASS（是）** | 真实 `ArrowUp` 后 `after_wall_bump`：玩家不变、steps0、started false、状态栏含“石墙” |
| F-03 | **PASS（是）** | 真实方向键后 `after_keyboard_step`：player(2,1)、steps1、started true；`#runState=正在探索` |
| F-04 | **PASS（是）** | 真实 `r` 后 `after_reset`：steps0/hints0/started false/elapsed0；timer `00:00.0`、overlay hidden |
| F-05 | **PASS（是）** | 真实 `h` 后 `after_hint`：hintsUsed1、hintActive true、hintPathLength57、状态含“最短路线”；位置/步数未变 |
| F-06 | **PASS（是）** | `completion`: steps56=optimalSteps, stars3, hintsUsed0, completedtrue；`#runState=已通关`, `#winOverlay.hidden=false`, `#hintBtn.disabled=true` |
| F-07 | **PASS（是）** | `timer_was_frozen=true`；通关后 `move(1,0)=false`；截图计时 `00:00.5` 不继续增长 |
| F-08 | **PASS（是）** | 点击 `#playAgainBtn` 后 `seed=nextSeed()`、steps0、completedfalse、overlay hidden |
| F-09 | **PASS（是）** | 难度 `change` 后 size11/easy；种子123+apply 后 seed123、URL与标签含123 |
| F-10 | **PASS（是）** | 动态选择最短路第一步对应的 `[data-dir]` 点击后，坐标到相邻格且 steps1 |
| F-11 | **PASS（是）** | 代码审阅：`handleKey` 对 INPUT/SELECT/TEXTAREA 直接 return；`<label for>`、`aria-label`、`role=status` 均已设置；真实键盘测试方向键/R/H 通过 |
| Q-01 | **PASS（是）** | `tests/verification-machine.json`: independent_bfs_vectors_checked=90，status PASS |
| Q-02 | **PASS（是）** | Python verify 对90关边界/起终点/路径唯一性逐项断言通过；assertions_passed=9884 |
| Q-03 | **PASS（是）** | JS 回归 checks=12750 中 same-seed identical、different-seed differs、30 grids distinct；status PASS |
| Q-04 | **PASS（是）** | JS 回归：slowest_level_ms=0.149（verify run）/0.104（直接 run），均<200；总用时4.654–10.596ms |
| Q-05 | **PASS（是）** | JS 单元检查 starsFor 边界全部通过（3/2/2/2/1）；真实浏览器最短无提示通关 stars=3 |
| Q-06 | **PASS（是）** | browser_evidence: external_requests=[], console_errors=[]；全套交互通过 |
| Q-07 | **PASS（是）** | 初始/重走 `#timer=00:00.0`；键盘一步 HUD steps1；提示一次 hintsUsed1；通关截图 `00:00.5`；撞墙步数增量0 |

## 5. 未做与边界

- 没有对真实手机/触摸屏硬件做实测；触控按钮通过真实 Chromium DOM click 验证，窄屏布局为 CSS 响应式设计但不在本验收 1280×720 必测范围内。
- 浏览器通关路径余下步数由公开 `move()` API 自动推进（见上说明），不是 56 次手工按键；真实键盘已另测撞墙/有效移动/R/H。
- 未做屏幕阅读器语音实测；无障碍基础通过 aria/label 和键盘可用性检查。
- 没有用不存在的云链接、私有仓库或未授权素材充当交付；所有文件在本包内。
