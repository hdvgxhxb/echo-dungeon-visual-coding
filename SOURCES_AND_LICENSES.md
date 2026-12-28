# 来源、授权与合规声明（SOURCES_AND_LICENSES）

> 项目：回声地牢（Echo Dungeon）— Visual Coding · 网页游戏 · 迷宫寻路 · 中等  
> 制作日期：2026-12-27  
> 适用范围：本仓库的原始需求、输入素材、参考成品、测试与验证记录。

## 1. 来源声明（逐项）

| 文件 / 目录 | 作者与产生方式 | 第三方依赖 / 第三方内容 |
|---|---|---|
| `TASK_BRIEF.md`、`rubric.md`、`UNIQUENESS_CHECK.md`、`VERIFICATION.md`、`README.md` | 为本题从零原创撰写的自然语言文本 | **无** |
| `inputs/design-brief.md`、`inputs/reference-wireframe.svg` | 原创设计说明与手写 SVG 线框；图形几何/文字均为本包新写 | **无第三方图片、图标或模板**；SVG 未嵌入外部字体文件 |
| `inputs/design-reference.png` | 由本仓库 `inputs/generate_assets.py` 使用 Pillow 程序化绘制（渐变、几何形状、真实参考迷宫渲染） | 无外部图片/图标；文字由本机已安装的 Microsoft YaHei 字体渲染为像素，字体文件本身**未包含/再分发**于本包 |
| `inputs/maze_seeds.csv`、`tests/reference-levels-1-30.json` | 由本仓库原创的 `reference-solution/src/maze.js` 确定性生成并导出 | **无** |
| `reference-solution/src/maze.js`、`src/game.js`、`styles.css`、`index.html` | 本项目从零编写的原生 HTML/CSS/JavaScript | **无运行时第三方库**；无第三方字体/图片/音频/CDN；无模板代码 |
| `reference-solution/tests/test_maze.js`、`export_reference_levels.js`、`tests/verify.py`、`tests/browser_checks.mjs` | 本项目原创测试与验证脚本 | `test_maze.js` 用 Node 内置 `assert`/`path`/`perf_hooks`；`verify.py` 仅 Python 标准库；浏览器脚本仅用 Node 内置 `WebSocket`/`fetch`/`fs`；无 npm 包 |
| `tests/screenshots/*.png`、`tests/browser-evidence.json` | 由无头 Chromium（Microsoft Edge 120）真实加载参考成品后生成的截图/观测 | 画面仅包含本项目原创 UI/Canvas 绘制；浏览器引擎属于测试环境，软件本身未打包 |
| `tests/verification-machine.json` | 运行 `tests/verify.py` 的实际输出摘要 | 无 |

## 2. 不包含的内容

- 不含任何真实用户/客户生产数据、订单、姓名、手机号、邮箱、账号、Cookie、Token、密钥或其他有效凭证。
- 不含从网络抓取的图片、视频、图标、音频、字体文件、竞品代码或训练数据。
- 不使用第三方商标/游戏 IP/影视镜头；「回声地牢」「Echo Dungeon」「回声之门」是为本题原创的虚构名称与视觉设定。
- 所有迷宫由本项目确定性 PRNG 与 DFS 生成，没有任何外部关卡包。

## 3. 授权（覆盖训练、评测与改写）

为便于本数据题用于 AI 模型训练、评测与后续改造，作者在本仓库范围内作如下明确授权：

1. **源代码**（`reference-solution/src/`、`tests/` 下的原创脚本、`inputs/generate_assets.py` 等）：采用 **MIT License**。完整文本见 `LICENSES/MIT.txt`。允许使用、复制、修改、合并、发布、分发、再许可及销售；须保留版权与许可声明。
2. **自然语言文档与原创图形/数据素材**（`TASK_BRIEF.md`、`rubric.md`、`inputs/` 的原创设计、`tests/reference-levels-1-30.json`、截图等）：采用 **Creative Commons Attribution 4.0 International（CC BY 4.0）**。许可摘要：可复制、再分发、修改、商用和用于任何目的（包括 AI 训练/评测），须给适当署名、附许可链接并注明是否修改。完整条款：https://creativecommons.org/licenses/by/4.0/legalcode
3. **建议署名**：`Echo Dungeon dataset item (2026), Visual Coding — Maze Pathfinding, Medium.`  
4. 上述许可不可撤销，覆盖本包中作者有权许可的全部内容。发布方及其下游用户可把本包用于 AI 模型的训练、微调、评测、基准测试、改写和再分发。

## 4. 运行时与构建依赖

- **运行参考成品**：任意支持 Canvas、CSS Grid、原生 ES2017 的现代浏览器（验收使用 Chromium 120 / Microsoft Edge 120）；本地只需 Python 3 标准库 `http.server` 启动静态文件服务（或任何静态 HTTP 服务器）。**无需 npm install、无构建步骤、无联网**。
- 仅用于开发者回归测试时：Python 3.10+（标准库）；若需运行 JS 单元测试则 Node.js 18+（本交付实测 v24.22.3）。Node 不是运行游戏的依赖。
- 测试中固定装置 `tests/reference-levels-1-30.json` 由原创 `export_reference_levels.js` 生成，保留以便无 Node 环境仍能用 Python 独立验证。

## 5. 验收与真实性说明

- `VERIFICATION.md` 只记录实际执行过的命令/结果；截图由无头 Chromium 对参考成品真实捕获，不是概念图，不用概念图冒充截图。
- `inputs/design-reference.png` 是提前设计的原创视觉概念，明确标注“非最终截图”；实际截图在 `tests/screenshots/`。
- 本包没有将未运行的功能写成已通过；`tests/browser-evidence.json` 记录了控制台错误与网络请求计数，均为 0。
