/* Echo Dungeon — browser controller and Canvas renderer. MIT licensed. */
(function () {
  'use strict';

  var Maze = window.EchoMaze;
  if (!Maze) throw new Error('EchoMaze script must load before game.js');

  var LOGICAL = 900;
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('mazeCanvas');
  var context = canvas.getContext('2d');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var ui = {
    board: $('board'), overlay: $('winOverlay'), winStars: $('winStars'), winStats: $('winStats'), winNote: $('winNote'),
    levelLabel: $('levelLabel'), seedLabel: $('seedLabel'), steps: $('steps'), timer: $('timer'), hintCount: $('hintCount'),
    optimalSteps: $('optimalSteps'), hintBtn: $('hintBtn'), status: $('statusText'), runState: $('runState'),
    difficulty: $('difficulty'), seedInput: $('seedInput'), applyBtn: $('applyBtn'), restartBtn: $('restartBtn'), playAgainBtn: $('playAgainBtn')
  };

  var state = null;
  var pixelRatio = 1;
  var frameRequested = false;

  var KEY_DIRECTIONS = {
    ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0],
    w: [0, -1], d: [1, 0], s: [0, 1], a: [-1, 0]
  };
  var DPAD_DIRECTIONS = { up: [0, -1], right: [1, 0], down: [0, 1], left: [-1, 0] };

  function fitCanvas() {
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    var pixelSize = Math.round(LOGICAL * pixelRatio);
    if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
      canvas.width = pixelSize;
      canvas.height = pixelSize;
    }
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  }

  function formatTime(ms) {
    var tenths = Math.floor(Math.max(0, ms) / 100);
    var minutes = Math.floor(tenths / 600);
    var seconds = Math.floor((tenths % 600) / 10);
    var tenth = tenths % 10;
    return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0') + '.' + tenth;
  }

  function setStatus(message, tone) {
    ui.status.textContent = message;
    ui.status.classList.remove('warn', 'good');
    if (tone) ui.status.classList.add(tone);
  }

  function setRunState(label, completed) {
    ui.runState.textContent = label;
    ui.runState.classList.toggle('completed', Boolean(completed));
  }

  function snapshot() {
    var elapsed = state.finalElapsedMs;
    if (!state.completed && state.startedAt !== null) elapsed = performance.now() - state.startedAt;
    return {
      seed: state.maze.seed,
      difficulty: state.maze.difficulty,
      size: state.maze.size,
      player: { x: state.player.x, y: state.player.y },
      start: { x: state.maze.start.x, y: state.maze.start.y },
      goal: { x: state.maze.goal.x, y: state.maze.goal.y },
      steps: state.steps,
      hintsUsed: state.hintsUsed,
      started: state.startedAt !== null,
      completed: state.completed,
      elapsedMs: elapsed,
      optimalSteps: state.maze.optimalSteps,
      stars: state.stars,
      trailLength: state.trail.length,
      hintActive: performance.now() < state.hintUntil,
      hintPathLength: state.hintPath.length
    };
  }

  function newGame(seedValue, difficultyValue) {
    var difficulty = Maze.DIFFICULTIES[difficultyValue] ? difficultyValue : 'normal';
    var seed = Maze.normalizeSeed(seedValue);
    var maze = Maze.generateMaze({ difficulty: difficulty, seed: seed });
    state = {
      maze: maze, player: { x: maze.start.x, y: maze.start.y }, steps: 0, hintsUsed: 0, trail: [{ x: maze.start.x, y: maze.start.y }],
      completed: false, startedAt: null, finalElapsedMs: 0, stars: 0, hintPath: [], hintUntil: 0
    };
    ui.difficulty.value = difficulty;
    ui.seedInput.value = String(seed);
    ui.levelLabel.textContent = maze.difficulty === 'easy' ? '见习者 · 11×11' : maze.difficulty === 'normal' ? '探险家 · 15×15' : '地牢大师 · 19×19';
    ui.seedLabel.textContent = '种子 ' + seed;
    ui.board.classList.remove('shake');
    ui.overlay.hidden = true;
    ui.hintBtn.disabled = false;
    setRunState('等待出发', false);
    setStatus('用方向键或 WASD 出发；计时从第一步开始。', '');
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
      try { window.history.replaceState(null, '', '?seed=' + encodeURIComponent(seed) + '&difficulty=' + encodeURIComponent(difficulty)); } catch (ignore) {}
    }
    updateHud();
    render(performance.now());
  }

  function resetRound() {
    if (!state) return;
    state.player = { x: state.maze.start.x, y: state.maze.start.y };
    state.steps = 0;
    state.hintsUsed = 0;
    state.trail = [{ x: state.maze.start.x, y: state.maze.start.y }];
    state.completed = false;
    state.startedAt = null;
    state.finalElapsedMs = 0;
    state.stars = 0;
    state.hintPath = [];
    state.hintUntil = 0;
    ui.overlay.hidden = true;
    ui.hintBtn.disabled = false;
    ui.board.classList.remove('shake');
    setRunState('等待出发', false);
    setStatus('回到塔门。用方向键或 WASD 重新出发；计时与步数归零。', '');
    updateHud();
    render(performance.now());
  }

  function updateHud() {
    if (!state) return;
    ui.steps.textContent = String(state.steps);
    ui.hintCount.textContent = String(state.hintsUsed);
    ui.optimalSteps.textContent = String(state.maze.optimalSteps);
    ui.timer.textContent = formatTime(state.completed ? state.finalElapsedMs : state.startedAt === null ? 0 : performance.now() - state.startedAt);
  }

  function bumpWall() {
    ui.board.classList.remove('shake');
    void ui.board.offsetWidth;
    ui.board.classList.add('shake');
    window.setTimeout(function () { ui.board.classList.remove('shake'); }, 190);
  }

  function completeRound() {
    state.completed = true;
    state.finalElapsedMs = state.startedAt === null ? 0 : performance.now() - state.startedAt;
    state.stars = Maze.starsFor(state.steps, state.maze.optimalSteps, state.hintsUsed);
    state.hintPath = [];
    state.hintUntil = 0;
    ui.hintBtn.disabled = true;
    ui.winStars.textContent = '★'.repeat(state.stars) + '☆'.repeat(3 - state.stars);
    ui.winStars.setAttribute('aria-label', String(state.stars) + ' 星，满分 3 星');
    ui.winStats.textContent = state.steps + ' 步 · ' + formatTime(state.finalElapsedMs) + ' · 理论最短路 ' + state.maze.optimalSteps + ' 步';
    ui.winNote.textContent = state.stars === 3 ? '完美路线！没有使用提示，也没有多走一步。' : state.stars === 2 ? '稳稳通关。再试一次，也许能拿到三星。' : '找到出口就是胜利。下一次跟着回声走，会更短一些。';
    ui.overlay.hidden = false;
    setRunState('已通关', true);
    setStatus('回声之门已开启！本局记录已保存到右侧面板。', 'good');
    updateHud();
  }

  function move(dx, dy) {
    if (!state || state.completed) return false;
    if ((dx === 0 && dy === 0) || Math.abs(dx) + Math.abs(dy) !== 1) return false;
    var nx = state.player.x + dx;
    var ny = state.player.y + dy;
    if (ny < 0 || ny >= state.maze.size || nx < 0 || nx >= state.maze.size || state.maze.grid[ny][nx] === 1) {
      bumpWall();
      setStatus('石墙挡住了去路。换一个方向试试。', 'warn');
      return false;
    }
    if (state.startedAt === null) state.startedAt = performance.now();
    state.player.x = nx;
    state.player.y = ny;
    state.steps += 1;
    state.trail.push({ x: nx, y: ny });
    state.hintPath = [];
    state.hintUntil = 0;
    if (nx === state.maze.goal.x && ny === state.maze.goal.y) {
      completeRound();
    } else {
      if (ui.runState.textContent === '等待出发') setRunState('正在探索', false);
      setStatus('脚步声在走廊里回响。' + (state.hintsUsed ? '回声提示已使用 ' + state.hintsUsed + ' 次。' : ''), '');
    }
    updateHud();
    render(performance.now());
    return true;
  }

  function showHint() {
    if (!state || state.completed) return false;
    var solution = Maze.shortestPath(state.maze.grid, state.player, state.maze.goal);
    if (solution.distance < 0) {
      setStatus('回声沉默了……当前路径无法到达终点。', 'warn');
      return false;
    }
    state.hintsUsed += 1;
    state.hintPath = solution.path;
    state.hintUntil = performance.now() + 1800;
    setStatus('回声勾勒出 ' + solution.distance + ' 步的最短路线，光迹会停留片刻。', 'good');
    updateHud();
    render(performance.now());
    return true;
  }

  function nextSeed() {
    var value = (Math.imul(state.maze.seed, 1664525) + 1013904223) >>> 0;
    return value === 0 ? 1 : value;
  }

  function roundedRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function cellCenter(cell, cellSize) {
    return { x: (cell.x + 0.5) * cellSize, y: (cell.y + 0.5) * cellSize };
  }

  function drawGoal(cellSize, now) {
    var center = cellCenter(state.maze.goal, cellSize);
    var pulse = reduceMotion ? 0 : Math.sin(now / 460);
    var radius = cellSize * (0.43 + pulse * 0.025);
    var glow = context.createRadialGradient(center.x, center.y, 1, center.x, center.y, radius);
    glow.addColorStop(0, 'rgba(254, 243, 199, 0.46)');
    glow.addColorStop(0.38, 'rgba(251, 191, 36, 0.23)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    context.fillStyle = glow;
    context.fillRect(center.x - radius, center.y - radius, radius * 2, radius * 2);

    context.save();
    context.translate(center.x, center.y);
    context.rotate(Math.PI / 4);
    context.shadowColor = '#fbbf24';
    context.shadowBlur = 14 + pulse * 4;
    context.fillStyle = '#f59e0b';
    roundedRect(context, -cellSize * 0.19, -cellSize * 0.19, cellSize * 0.38, cellSize * 0.38, cellSize * 0.07);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = '#fef3c7';
    roundedRect(context, -cellSize * 0.095, -cellSize * 0.095, cellSize * 0.19, cellSize * 0.19, cellSize * 0.035);
    context.fill();
    context.restore();
  }

  function drawPlayer(cellSize, now) {
    var center = cellCenter(state.player, cellSize);
    var pulse = reduceMotion ? 0 : Math.sin(now / 310) * 0.02;
    var radius = cellSize * (0.29 + pulse);
    var halo = context.createRadialGradient(center.x, center.y, 1, center.x, center.y, cellSize * 0.58);
    halo.addColorStop(0, 'rgba(103, 232, 249, 0.46)');
    halo.addColorStop(0.5, 'rgba(34, 211, 238, 0.17)');
    halo.addColorStop(1, 'rgba(34, 211, 238, 0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(center.x, center.y, cellSize * 0.58, 0, Math.PI * 2);
    context.fill();

    context.save();
    context.shadowColor = '#22d3ee';
    context.shadowBlur = 18;
    var body = context.createRadialGradient(center.x - radius * 0.36, center.y - radius * 0.4, 1, center.x, center.y, radius * 1.35);
    body.addColorStop(0, '#f0fdff');
    body.addColorStop(0.26, '#a5f3fc');
    body.addColorStop(0.72, '#22d3ee');
    body.addColorStop(1, '#0e7490');
    context.fillStyle = body;
    context.beginPath();
    context.arc(center.x, center.y, radius, 0, Math.PI * 2);
    context.fill();
    context.restore();

    context.fillStyle = 'rgba(255,255,255,0.88)';
    context.beginPath();
    context.arc(center.x - radius * 0.28, center.y - radius * 0.32, radius * 0.19, 0, Math.PI * 2);
    context.fill();

    var ex = cellSize * 0.09;
    context.fillStyle = '#0e3148';
    context.beginPath();
    context.arc(center.x - ex, center.y + cellSize * 0.015, cellSize * 0.034, 0, Math.PI * 2);
    context.arc(center.x + ex, center.y + cellSize * 0.015, cellSize * 0.034, 0, Math.PI * 2);
    context.fill();
  }

  function render(now) {
    if (!state) return;
    fitCanvas();
    var maze = state.maze;
    var size = maze.size;
    var cell = LOGICAL / size;

    context.fillStyle = '#060b16';
    context.fillRect(0, 0, LOGICAL, LOGICAL);

    // Dungeon wall bricks and floor tiles are drawn procedurally; no external images are used.
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var px = x * cell;
        var py = y * cell;
        if (maze.grid[y][x] === 1) {
          context.fillStyle = (x + y) % 2 === 0 ? '#0c1629' : '#0a1324';
          context.fillRect(px, py, cell + 0.3, cell + 0.3);
          context.strokeStyle = 'rgba(148, 163, 184, 0.075)';
          context.lineWidth = 1;
          context.beginPath();
          context.moveTo(px + 1, py + cell - 0.5);
          context.lineTo(px + cell - 1, py + cell - 0.5);
          context.stroke();
          if ((x * 17 + y * 31) % 11 === 0) {
            context.fillStyle = 'rgba(125, 211, 252, 0.16)';
            context.beginPath();
            context.arc(px + cell * 0.28, py + cell * 0.45, Math.max(1, cell * 0.035), 0, Math.PI * 2);
            context.fill();
          }
        } else {
          var inset = cell * 0.065;
          var tile = context.createLinearGradient(px, py, px + cell, py + cell);
          if ((x + y) % 2 === 0) {
            tile.addColorStop(0, '#1b3354');
            tile.addColorStop(1, '#132642');
          } else {
            tile.addColorStop(0, '#172d4c');
            tile.addColorStop(1, '#102039');
          }
          context.fillStyle = tile;
          roundedRect(context, px + inset, py + inset, cell - inset * 2, cell - inset * 2, cell * 0.15);
          context.fill();
          context.strokeStyle = 'rgba(125, 211, 252, 0.075)';
          context.lineWidth = Math.max(1, cell * 0.018);
          context.stroke();
        }
      }
    }

    // A soft vignette makes the bright hero, trail and echo-gate readable.
    var vignette = context.createRadialGradient(LOGICAL / 2, LOGICAL / 2, LOGICAL * 0.24, LOGICAL / 2, LOGICAL / 2, LOGICAL * 0.72);
    vignette.addColorStop(0, 'rgba(2, 6, 23, 0)');
    vignette.addColorStop(1, 'rgba(2, 6, 23, 0.38)');
    context.fillStyle = vignette;
    context.fillRect(0, 0, LOGICAL, LOGICAL);

    var start = cellCenter(maze.start, cell);
    var startGlow = context.createRadialGradient(start.x, start.y, 1, start.x, start.y, cell * 0.55);
    startGlow.addColorStop(0, 'rgba(52, 211, 153, 0.34)');
    startGlow.addColorStop(1, 'rgba(52, 211, 153, 0)');
    context.fillStyle = startGlow;
    context.fillRect(start.x - cell * 0.55, start.y - cell * 0.55, cell * 1.1, cell * 1.1);
    context.fillStyle = '#34d399';
    context.beginPath();
    context.arc(start.x, start.y, cell * 0.15, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(167, 243, 208, 0.74)';
    context.lineWidth = Math.max(1.2, cell * 0.035);
    context.beginPath();
    context.arc(start.x, start.y, cell * 0.28, 0, Math.PI * 2);
    context.stroke();

    drawGoal(cell, now);

    // Trail: one softly glowing breadcrumb per visited cell, newest last.
    context.save();
    for (var t = 0; t < state.trail.length - 1; t++) {
      var crumb = cellCenter(state.trail[t], cell);
      context.fillStyle = 'rgba(94, 234, 212, ' + (0.25 + (t / Math.max(1, state.trail.length - 1)) * 0.22).toFixed(3) + ')';
      context.beginPath();
      context.arc(crumb.x, crumb.y, cell * 0.095, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();

    if (state.hintPath.length > 1 && now < state.hintUntil) {
      var fade = Math.min(1, (state.hintUntil - now) / 250);
      context.save();
      context.globalAlpha = fade;
      context.strokeStyle = '#fde68a';
      context.shadowColor = '#f59e0b';
      context.shadowBlur = cell * 0.55;
      context.lineWidth = Math.max(2.5, cell * 0.17);
      context.lineCap = 'round';
      context.lineJoin = 'round';
      context.setLineDash([cell * 0.22, cell * 0.16]);
      context.lineDashOffset = reduceMotion ? 0 : -(now / 24) % (cell * 0.38);
      context.beginPath();
      for (var h = 0; h < state.hintPath.length; h++) {
        var hp = cellCenter(state.hintPath[h], cell);
        if (h === 0) context.moveTo(hp.x, hp.y); else context.lineTo(hp.x, hp.y);
      }
      context.stroke();
      context.restore();
    }

    drawPlayer(cell, now);
    // Frame rail: an intentional visual border shared by every difficulty.
    context.strokeStyle = 'rgba(125, 211, 252, 0.12)';
    context.lineWidth = 2;
    roundedRect(context, 1, 1, LOGICAL - 2, LOGICAL - 2, 24);
    context.stroke();
  }

  function frame(now) {
    if (state && !state.completed && state.startedAt !== null) {
      ui.timer.textContent = formatTime(now - state.startedAt);
    }
    render(now);
    window.requestAnimationFrame(frame);
  }

  function handleKey(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    var tag = event.target && event.target.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    var key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (Object.prototype.hasOwnProperty.call(KEY_DIRECTIONS, key)) {
      event.preventDefault();
      move(KEY_DIRECTIONS[key][0], KEY_DIRECTIONS[key][1]);
    } else if (key === 'h') {
      event.preventDefault();
      showHint();
    } else if (key === 'r') {
      event.preventDefault();
      resetRound();
    }
  }

  function loadFromQuery() {
    var params = new URLSearchParams(window.location.search);
    var difficulty = Maze.DIFFICULTIES[params.get('difficulty')] ? params.get('difficulty') : 'normal';
    newGame(params.has('seed') ? params.get('seed') : Maze.DEFAULT_SEED, difficulty);
  }

  ui.applyBtn.addEventListener('click', function () { newGame(ui.seedInput.value, ui.difficulty.value); });
  ui.restartBtn.addEventListener('click', resetRound);
  ui.hintBtn.addEventListener('click', showHint);
  ui.playAgainBtn.addEventListener('click', function () { newGame(nextSeed(), ui.difficulty.value); });
  ui.difficulty.addEventListener('change', function () { newGame(ui.seedInput.value, ui.difficulty.value); });
  ui.seedInput.addEventListener('keydown', function (event) { if (event.key === 'Enter') { event.preventDefault(); newGame(ui.seedInput.value, ui.difficulty.value); } });
  window.addEventListener('keydown', handleKey);
  window.addEventListener('resize', function () { fitCanvas(); render(performance.now()); });

  Array.prototype.forEach.call(document.querySelectorAll('[data-dir]'), function (button) {
    button.addEventListener('click', function () {
      var pair = DPAD_DIRECTIONS[button.getAttribute('data-dir')];
      if (pair) move(pair[0], pair[1]);
    });
  });

  // Read-only state + deterministic action hooks for reviewers and automated checks.
  window.EchoDungeon = Object.freeze({
    getState: snapshot,
    move: move,
    hint: showHint,
    restart: resetRound,
    newGame: newGame,
    nextSeed: nextSeed,
    shortestPathFromPlayer: function () {
      if (!state) return { distance: -1, path: [] };
      return Maze.shortestPath(state.maze.grid, state.player, state.maze.goal);
    }
  });

  loadFromQuery();
  document.body.dataset.ready = 'true';
  if (!frameRequested) {
    frameRequested = true;
    window.requestAnimationFrame(frame);
  }
})();
