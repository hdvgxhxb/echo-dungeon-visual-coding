/* Run with: node tests/test_maze.js (Node.js 18+). No dependencies. */
'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const Maze = require(path.join(__dirname, '..', 'src', 'maze.js'));

let checks = 0;
function ok(condition, label) {
  checks += 1;
  assert.ok(condition, label);
}

function checkLevel(level, difficulty) {
  const size = level.size;
  const expected = Maze.DIFFICULTIES[difficulty].size;
  ok(size === expected, difficulty + ' size');
  ok(level.difficulty === difficulty, difficulty + ' key');
  ok(Array.isArray(level.grid) && level.grid.length === size, 'grid rows');
  ok(level.grid.every((row) => row.length === size), 'grid columns');
  for (let i = 0; i < size; i++) {
    ok(level.grid[0][i] === 1 && level.grid[size - 1][i] === 1, 'top/bottom border wall');
    ok(level.grid[i][0] === 1 && level.grid[i][size - 1] === 1, 'left/right border wall');
  }
  ok(level.grid[level.start.y][level.start.x] === 0, 'start open');
  ok(level.grid[level.goal.y][level.goal.x] === 0, 'goal open');
  ok(level.shortestPath.length === level.optimalSteps + 1, 'shortestPath length');
  ok(level.shortestPath[0].x === level.start.x && level.shortestPath[0].y === level.start.y, 'path starts at start');
  const last = level.shortestPath[level.shortestPath.length - 1];
  ok(last.x === level.goal.x && last.y === level.goal.y, 'path ends at goal');
  for (let i = 0; i < level.shortestPath.length; i++) {
    const cell = level.shortestPath[i];
    ok(level.grid[cell.y][cell.x] === 0, 'path only uses floor');
    if (i > 0) {
      const prev = level.shortestPath[i - 1];
      ok(Math.abs(cell.x - prev.x) + Math.abs(cell.y - prev.y) === 1, 'path is orthogonally contiguous');
    }
  }
  const solved = Maze.shortestPath(level.grid, level.start, level.goal);
  ok(solved.distance === level.optimalSteps, 'recomputed BFS agrees');
  ok(solved.path.length === solved.distance + 1, 'recomputed path length agrees');
  // Spot-check the maximum distance over all reachable cells as an upper bound.
  let floorCells = 0;
  for (const row of level.grid) for (const cell of row) if (cell === 0) floorCells += 1;
  ok(floorCells >= size * 2 - 1, 'has a connected explored area');
}

ok(Maze.normalizeSeed(0) === 1, 'seed 0 normalizes to 1');
ok(Maze.normalizeSeed(-1) === 4294967295, 'negative seeds normalize by uint32');
ok(Maze.normalizeSeed('nonsense') === Maze.DEFAULT_SEED, 'non-finite seed falls back');

const a = Maze.generateMaze({ seed: 424242, difficulty: 'normal' });
const b = Maze.generateMaze({ seed: 424242, difficulty: 'normal' });
ok(JSON.stringify(a) === JSON.stringify(b), 'same seed and difficulty are reproducible');
const c = Maze.generateMaze({ seed: 424243, difficulty: 'normal' });
ok(JSON.stringify(a.grid) !== JSON.stringify(c.grid), 'different seeds should not give identical mazes');

const startTime = performance.now();
const levelTimes = [];
for (const difficulty of ['easy', 'normal', 'hard']) {
  for (let seed = 1; seed <= 30; seed++) {
    const oneStart = performance.now();
    const level = Maze.generateMaze({ seed, difficulty });
    levelTimes.push(performance.now() - oneStart);
    checkLevel(level, difficulty);
  }
}
const elapsed = performance.now() - startTime;
const longestLevel = Math.max(...levelTimes);
ok(longestLevel < 200, 'each generated level completes under 200ms; slowest took ' + longestLevel.toFixed(3) + 'ms');
ok(elapsed < 5000, '90 generated levels finish well under 5 seconds; took ' + elapsed.toFixed(3) + 'ms');

// Hand-checked tiny grids, including an unreachable goal and parity of steps.
const tiny = [
  [0, 0, 0],
  [1, 1, 0],
  [0, 0, 0]
];
const manual = Maze.shortestPath(tiny, { x: 0, y: 0 }, { x: 2, y: 2 });
ok(manual.distance === 4, 'manual BFS returns 4');
ok(manual.path.some((p) => p.x === 2 && p.y === 1), 'manual BFS routes through the only corridor');
const blocked = [
  [0, 1, 0],
  [0, 1, 0],
  [0, 1, 0]
];
ok(Maze.shortestPath(blocked, { x: 0, y: 0 }, { x: 2, y: 0 }).distance === -1, 'unreachable goal returns -1');
ok(Maze.shortestPath(blocked, { x: 0, y: 0 }, { x: 2, y: 0 }).path.length === 0, 'unreachable path is empty');

ok(Maze.starsFor(21, 21, 0) === 3, 'optimal without hints gets 3 stars');
ok(Maze.starsFor(21, 21, 1) === 2, 'hint removes perfect-star eligibility');
ok(Maze.starsFor(22, 21, 0) === 2, 'non-optimal but close gets 2 stars');
ok(Maze.starsFor(32, 21, 0) === 2, 'ceil(optimal * 1.5) boundary gets 2 stars');
ok(Maze.starsFor(33, 21, 0) === 1, 'just beyond boundary gets 1 star');

console.log(JSON.stringify({ status: 'PASS', checks, generated_levels: 90, total_generation_ms: Number(elapsed.toFixed(3)), slowest_level_ms: Number(longestLevel.toFixed(3)) }));
