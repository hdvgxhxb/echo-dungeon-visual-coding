/*
 * Echo Dungeon - deterministic maze generation and BFS helpers.
 * Pure JavaScript, no dependencies. Works in browsers and Node.js.
 * License: MIT (see repository SOURCES_AND_LICENSES.md).
 */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.EchoMaze = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DIFFICULTIES = Object.freeze({
    easy: Object.freeze({ key: 'easy', label: '见习者', size: 11, blurb: '11×11 · 适合第一次下地牢' }),
    normal: Object.freeze({ key: 'normal', label: '探险家', size: 15, blurb: '15×15 · 推荐的标准挑战' }),
    hard: Object.freeze({ key: 'hard', label: '地牢大师', size: 19, blurb: '19×19 · 给熟悉迷宫的你' })
  });

  var DEFAULT_SEED = 20261227;
  var DIRECTIONS = Object.freeze([
    Object.freeze({ dx: 0, dy: -1, key: 'up' }),
    Object.freeze({ dx: 1, dy: 0, key: 'right' }),
    Object.freeze({ dx: 0, dy: 1, key: 'down' }),
    Object.freeze({ dx: -1, dy: 0, key: 'left' })
  ]);

  function normalizeSeed(value) {
    var n = Number(value);
    if (!Number.isFinite(n)) n = DEFAULT_SEED;
    n = Math.trunc(n) >>> 0;
    return n === 0 ? 1 : n;
  }

  // Mulberry32: tiny, deterministic PRNG with good statistical quality for level generation.
  function createRng(seed) {
    var state = normalizeSeed(seed) >>> 0;
    return function next() {
      state = (state + 0x6D2B79F5) >>> 0;
      var t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function inBounds(grid, x, y) {
    return y >= 0 && y < grid.length && x >= 0 && x < grid[0].length;
  }

  // Breadth-first search on a grid where 1 = wall and 0 = open.
  // Returns the shortest number of orthogonal steps and the full path (start and goal included).
  function shortestPath(grid, start, goal) {
    var height = grid.length;
    var width = grid[0].length;
    if (!inBounds(grid, start.x, start.y) || !inBounds(grid, goal.x, goal.y)) {
      return { distance: -1, path: [] };
    }
    if (grid[start.y][start.x] !== 0 || grid[goal.y][goal.x] !== 0) {
      return { distance: -1, path: [] };
    }
    var previous = new Int32Array(width * height);
    previous.fill(-1);
    var distance = new Int32Array(width * height);
    distance.fill(-1);
    var queue = new Int32Array(width * height);
    var head = 0;
    var tail = 0;
    var startIndex = start.y * width + start.x;
    var goalIndex = goal.y * width + goal.x;
    queue[tail++] = startIndex;
    distance[startIndex] = 0;
    var offsets = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    while (head < tail) {
      var current = queue[head++];
      if (current === goalIndex) break;
      var cx = current % width;
      var cy = (current - cx) / width;
      for (var i = 0; i < offsets.length; i++) {
        var nx = cx + offsets[i][0];
        var ny = cy + offsets[i][1];
        if (ny < 0 || ny >= height || nx < 0 || nx >= width) continue;
        if (grid[ny][nx] !== 0) continue;
        var next = ny * width + nx;
        if (distance[next] !== -1) continue;
        distance[next] = distance[current] + 1;
        previous[next] = current;
        queue[tail++] = next;
      }
    }
    if (distance[goalIndex] === -1) return { distance: -1, path: [] };
    var reversed = [];
    var cursor = goalIndex;
    while (cursor !== -1) {
      var x = cursor % width;
      var y = (cursor - x) / width;
      reversed.push({ x: x, y: y });
      if (cursor === startIndex) break;
      cursor = previous[cursor];
    }
    reversed.reverse();
    return { distance: distance[goalIndex], path: reversed };
  }

  // Deterministic depth-first carving of a perfect maze on an odd-sized grid.
  // All odd-coordinate cells are connected; even-coordinate cells are walls or doorways.
  function generateMaze(options) {
    var opts = options || {};
    var difficultyKey = DIFFICULTIES[opts.difficulty] ? opts.difficulty : 'normal';
    var size = Number.isInteger(opts.size) ? opts.size : DIFFICULTIES[difficultyKey].size;
    if (size < 5 || size > 51 || size % 2 === 0) {
      throw new RangeError('Maze size must be an odd integer between 5 and 51.');
    }
    var seed = normalizeSeed(opts.seed);
    var rng = createRng(seed);
    var grid = Array.from({ length: size }, function () { return new Array(size).fill(1); });
    var start = { x: 1, y: 1 };
    var goal = { x: size - 2, y: size - 2 };
    grid[start.y][start.x] = 0;
    var stack = [start];
    var steps = [[2, 0], [-2, 0], [0, 2], [0, -2]];
    while (stack.length > 0) {
      var current = stack[stack.length - 1];
      var candidates = [];
      for (var i = 0; i < steps.length; i++) {
        var nx = current.x + steps[i][0];
        var ny = current.y + steps[i][1];
        if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && grid[ny][nx] === 1) {
          candidates.push({ x: nx, y: ny });
        }
      }
      if (candidates.length === 0) {
        stack.pop();
        continue;
      }
      var chosen = candidates[Math.floor(rng() * candidates.length)];
      grid[current.y + (chosen.y - current.y) / 2][current.x + (chosen.x - current.x) / 2] = 0;
      grid[chosen.y][chosen.x] = 0;
      stack.push(chosen);
    }
    grid[goal.y][goal.x] = 0;
    var solved = shortestPath(grid, start, goal);
    if (solved.distance < 0) throw new Error('Generated maze must be solvable.');
    return {
      size: size,
      seed: seed,
      difficulty: difficultyKey,
      grid: grid,
      start: start,
      goal: goal,
      optimalSteps: solved.distance,
      shortestPath: solved.path
    };
  }

  function starsFor(steps, optimalSteps, hintsUsed) {
    if (steps === optimalSteps && hintsUsed === 0) return 3;
    if (steps <= Math.ceil(optimalSteps * 1.5)) return 2;
    return 1;
  }

  function cloneGrid(grid) {
    return grid.map(function (row) { return row.slice(); });
  }

  return Object.freeze({
    DIFFICULTIES: DIFFICULTIES,
    DEFAULT_SEED: DEFAULT_SEED,
    DIRECTIONS: DIRECTIONS,
    normalizeSeed: normalizeSeed,
    createRng: createRng,
    generateMaze: generateMaze,
    shortestPath: shortestPath,
    starsFor: starsFor,
    cloneGrid: cloneGrid
  });
});
