/*
 * Real-browser checks for Echo Dungeon using Chrome DevTools Protocol.
 * Prerequisite: a headless Edge/Chromium started with --remote-debugging-port=9333
 * and the local HTTP server serving reference-solution/ at http://127.0.0.1:8765.
 * Usage: ECHO_CDP_PORT=9333 node tests/browser_checks.mjs
 * Uses only built-in Node.js 24 WebSocket/fetch (no npm packages).
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'tests', 'screenshots');
const PORT = process.env.ECHO_CDP_PORT || '9333';
const APP = process.env.ECHO_APP_URL || 'http://127.0.0.1:8765/?seed=7&difficulty=normal';
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
let target = targets.find((t) => t.type === 'page');
assert.ok(target, 'a headless page target is available');
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });

let nextId = 0;
const pending = new Map();
const errors = [];
const requests = [];
socket.onmessage = (event) => {
  const msg = JSON.parse(String(event.data));
  if (msg.id) {
    const waiter = pending.get(msg.id);
    if (waiter) {
      pending.delete(msg.id);
      if (msg.error) waiter.reject(new Error(JSON.stringify(msg.error))); else waiter.resolve(msg.result);
    }
    return;
  }
  if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.text + ': ' + (msg.params.exceptionDetails.exception?.description || ''));
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') errors.push('console.error: ' + msg.params.args.map((a) => a.value || a.description).join(' '));
  if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') errors.push('log.error: ' + msg.params.entry.text);
  if (msg.method === 'Network.requestWillBeSent') requests.push(msg.params.request.url);
};
function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const out = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (out.exceptionDetails) throw new Error('Runtime exception: ' + (out.exceptionDetails.exception?.description || out.exceptionDetails.text));
  return out.result.value;
}
async function state() { return evaluate('window.EchoDungeon.getState()'); }
async function waitFor(expression, timeout = 8000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try { if (await evaluate(expression)) return; } catch (ignore) {}
    await wait(100);
  }
  throw new Error('Timed out waiting for: ' + expression);
}
async function press(key, code, vk, text) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, text: text || undefined });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
}
async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  const file = path.join(OUT, name);
  fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
  return file;
}

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');
await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: APP });
await waitFor("window.EchoDungeon && document.body.dataset.ready === 'true'");
await wait(450);

let s0 = await state();
assert.equal(s0.seed, 7); assert.equal(s0.difficulty, 'normal'); assert.equal(s0.size, 15);
assert.deepEqual(s0.player, { x: 1, y: 1 }); assert.equal(s0.steps, 0); assert.equal(s0.hintsUsed, 0); assert.equal(s0.completed, false); assert.ok(s0.optimalSteps > 5);
const layout = await evaluate(`(() => {
  const ids = ['board', 'mazeCanvas', 'statusText', 'hintBtn', 'difficulty', 'seedInput', 'applyBtn', 'restartBtn'];
  const rects = {};
  for (const id of ids) { const r = document.getElementById(id).getBoundingClientRect(); rects[id] = { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height), inViewport: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && r.width > 0 && r.height > 0 }; }
  return { innerWidth, innerHeight, scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight, ready: document.body.dataset.ready, rects };
})()`);
assert.equal(layout.ready, 'true');
assert.ok(layout.scrollWidth <= layout.innerWidth, `no horizontal overflow: ${JSON.stringify(layout)}`);
assert.ok(layout.scrollHeight <= layout.innerHeight, `no vertical overflow: ${JSON.stringify(layout)}`);
for (const id of ['board', 'hintBtn', 'difficulty', 'seedInput', 'applyBtn', 'restartBtn']) assert.ok(layout.rects[id].inViewport, `${id} is fully visible at 1280x720`);
const shot1 = await screenshot('01-initial-1280x720.png');

// Keyboard: arrow into the top border wall must not move or start the timer.
await press('ArrowUp', 'ArrowUp', 38);
await wait(120);
let wall = await state();
assert.deepEqual(wall.player, { x: 1, y: 1 }); assert.equal(wall.steps, 0); assert.equal(wall.started, false);
assert.ok((await evaluate("document.getElementById('statusText').textContent")).includes('石墙'));

// Keyboard: take the first step of the actual shortest path and check HUD updates.
const solution = await evaluate('window.EchoDungeon.shortestPathFromPlayer()');
const first = solution.path[1];
const dirKeys = { '0,-1': ['ArrowUp', 'ArrowUp', 38], '1,0': ['ArrowRight', 'ArrowRight', 39], '0,1': ['ArrowDown', 'ArrowDown', 40], '-1,0': ['ArrowLeft', 'ArrowLeft', 37] };
const keyInfo = dirKeys[`${first.x - 1},${first.y - 1}`];
await press(keyInfo[0], keyInfo[1], keyInfo[2]);
await wait(280);
let moved = await state();
assert.deepEqual(moved.player, first); assert.equal(moved.steps, 1); assert.equal(moved.started, true); assert.ok(moved.elapsedMs >= 150);
assert.equal(await evaluate("document.getElementById('steps').textContent"), '1');
assert.equal(await evaluate("document.getElementById('runState').textContent"), '正在探索');

// Keyboard: R resets position, steps, hints, timer and completion state.
await press('r', 'KeyR', 82, 'r');
await wait(100);
let reset = await state();
assert.deepEqual(reset.player, { x: 1, y: 1 }); assert.equal(reset.steps, 0); assert.equal(reset.started, false); assert.equal(reset.elapsedMs, 0);
assert.equal(await evaluate("document.getElementById('timer').textContent"), '00:00.0');
assert.equal(await evaluate("document.getElementById('winOverlay').hidden"), true);

// Keyboard H shows the BFS path; the flag stays active briefly.
await press('h', 'KeyH', 72, 'h');
await wait(160);
let hinted = await state();
assert.equal(hinted.hintsUsed, 1); assert.equal(hinted.hintActive, true); assert.ok(hinted.hintPathLength > 1);
assert.ok((await evaluate("document.getElementById('statusText').textContent")).includes('最短路线'));
const shot2 = await screenshot('02-hint-active-1280x720.png');
await wait(1900);
const hintExpired = await state();
assert.equal(hintExpired.hintActive, false, 'hint overlay expires after its time window');
assert.equal(hintExpired.hintsUsed, 1);

// Restart and take a shortest route: expect completion, 3 stars, stopped timer.
await evaluate('window.EchoDungeon.restart()');
await wait(80);
let clean = await state();
assert.equal(clean.hintsUsed, 0); assert.equal(clean.steps, 0);
await press(keyInfo[0], keyInfo[1], keyInfo[2]);
await wait(520);
const moveResult = await evaluate(`(() => {
  const s = window.EchoDungeon.shortestPathFromPlayer();
  for (let i = 1; i < s.path.length; i++) {
    const dx = s.path[i].x - s.path[i - 1].x;
    const dy = s.path[i].y - s.path[i - 1].y;
    const ok = window.EchoDungeon.move(dx, dy);
    if (!ok) throw new Error('A shortest-path move was rejected at index ' + i);
  }
  return window.EchoDungeon.getState();
})()`);
assert.equal(moveResult.completed, true); assert.equal(moveResult.steps, moveResult.optimalSteps); assert.equal(moveResult.stars, 3); assert.equal(moveResult.hintsUsed, 0); assert.ok(moveResult.elapsedMs >= 450);
assert.equal(await evaluate("document.getElementById('winOverlay').hidden"), false);
assert.equal(await evaluate("document.getElementById('runState').textContent"), '已通关');
assert.equal(await evaluate("document.getElementById('winStars').textContent"), '★★★');
assert.equal(await evaluate("document.getElementById('hintBtn').disabled"), true);
const moveAfterCompletion = await evaluate('window.EchoDungeon.move(1, 0)');
assert.equal(moveAfterCompletion, false, 'movement is rejected after completion');
const elapsedAtWin = moveResult.elapsedMs;
await wait(420);
const afterWait = await state();
assert.equal(afterWait.completed, true);
assert.ok(Math.abs(afterWait.elapsedMs - elapsedAtWin) < 30, 'timer is frozen after completion');
const shot3 = await screenshot('03-completed-1280x720.png');

// "再入一座迷宫": new deterministic seed, all round state cleared.
const expectedNext = await evaluate('window.EchoDungeon.nextSeed()');
await evaluate("document.getElementById('playAgainBtn').click()");
await wait(120);
let again = await state();
assert.notEqual(again.seed, s0.seed); assert.equal(again.seed, expectedNext); assert.equal(again.steps, 0); assert.equal(again.completed, false); assert.equal(await evaluate("document.getElementById('winOverlay').hidden"), true);

// UI controls: difficulty change regenerates size; seed input + apply button uses both controls.
await evaluate("(() => { const d = document.getElementById('difficulty'); d.value = 'easy'; d.dispatchEvent(new Event('change', { bubbles: true })); })()");
await wait(100);
let easy = await state();
assert.equal(easy.difficulty, 'easy'); assert.equal(easy.size, 11); assert.ok(easy.optimalSteps > 0);
await evaluate("(() => { document.getElementById('seedInput').value = '123'; document.getElementById('applyBtn').click(); })()");
await wait(120);
let seeded = await state();
assert.equal(seeded.seed, 123); assert.equal(seeded.difficulty, 'easy'); assert.equal(seeded.size, 11);
assert.ok((await evaluate('location.search')).includes('seed=123'));
assert.ok((await evaluate("document.getElementById('seedLabel').textContent")).includes('123'));

// Touch-direction buttons: clicking right/down/left/up works through the same movement path.
await evaluate("window.EchoDungeon.newGame(7, 'normal')");
await wait(80);
const beforeDpad = await state();
const dpadSolution = await evaluate('window.EchoDungeon.shortestPathFromPlayer()');
const dpadNext = dpadSolution.path[1];
const dpadDir = dpadNext.x > beforeDpad.player.x ? 'right' : dpadNext.x < beforeDpad.player.x ? 'left' : dpadNext.y > beforeDpad.player.y ? 'down' : 'up';
await evaluate(`document.querySelector('[data-dir="${dpadDir}"]').click()`);
await wait(80);
const afterDpad = await state();
assert.deepEqual(afterDpad.player, dpadNext);
assert.equal(afterDpad.steps, 1);

const externalRequests = requests.filter((u) => !u.startsWith('http://127.0.0.1:8765') && !u.startsWith('data:') && u !== 'about:blank');
assert.equal(externalRequests.length, 0, 'no external network requests: ' + JSON.stringify(externalRequests));
assert.equal(errors.length, 0, 'no console/runtime/log errors: ' + JSON.stringify(errors));

const evidence = {
  status: 'PASS', app: APP, viewport: { width: 1280, height: 720 }, layout,
  initial_state: s0, after_wall_bump: wall, after_keyboard_step: moved, after_reset: reset, after_hint: hinted, after_hint_expired: hintExpired,
  completion: moveResult, timer_was_frozen: Math.abs(afterWait.elapsedMs - elapsedAtWin) < 30,
  move_after_completion: moveAfterCompletion,
  after_play_again_seed: again.seed, after_difficulty_change: { difficulty: easy.difficulty, size: easy.size }, after_seed_apply: { seed: seeded.seed, difficulty: seeded.difficulty },
  after_dpad_click_steps: afterDpad.steps, external_requests: externalRequests, console_errors: errors,
  screenshots: ['01-initial-1280x720.png', '02-hint-active-1280x720.png', '03-completed-1280x720.png']
};
fs.writeFileSync(path.join(ROOT, 'tests', 'browser-evidence.json'), JSON.stringify(evidence, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ status: 'PASS', checks: 'browser interactions, layout, no overflow, screenshots', screenshots: evidence.screenshots, viewport: evidence.viewport, scrollHeight: layout.scrollHeight }, null, 2));
socket.close();
