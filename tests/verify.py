#!/usr/bin/env python3
"""Independent standard-library verifier for Echo Dungeon.

Usage: python tests/verify.py
The maze checker below is a separate Python BFS implementation; it does not call
the JavaScript solver. If Node.js is available (or ECHO_NODE points to it), the
submitted JavaScript test suite is also run and must report PASS.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
from collections import deque
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / "tests" / "reference-levels-1-30.json"
EXPECTED_SIZES = {"easy": 11, "normal": 15, "hard": 19}
checks = 0


def ok(condition: bool, label: str) -> None:
    global checks
    checks += 1
    if not condition:
        raise AssertionError(label)


def bfs(rows: list[str], start: tuple[int, int], goal: tuple[int, int]):
    height, width = len(rows), len(rows[0])
    if rows[start[1]][start[0]] != "0" or rows[goal[1]][goal[0]] != "0":
        return -1, []
    queue = deque([start])
    dist = {start: 0}
    previous = {}
    while queue:
        x, y = queue.popleft()
        if (x, y) == goal:
            break
        for dx, dy in ((0, -1), (1, 0), (0, 1), (-1, 0)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < width and 0 <= ny < height and rows[ny][nx] == "0" and (nx, ny) not in dist:
                dist[(nx, ny)] = dist[(x, y)] + 1
                previous[(nx, ny)] = (x, y)
                queue.append((nx, ny))
    if goal not in dist:
        return -1, []
    path = [goal]
    while path[-1] != start:
        path.append(previous[path[-1]])
    path.reverse()
    return dist[goal], path


def check_fixture():
    data = json.loads(FIXTURE.read_text(encoding="utf-8"))
    ok(data.get("schema") == "echo-dungeon-reference-levels-v1", "fixture schema")
    records = data.get("records", [])
    ok(len(records) == 90, "90 reference vectors")
    seen = set()
    for record in records:
        difficulty, seed = record["difficulty"], record["seed"]
        key = (difficulty, seed)
        ok(key not in seen, f"unique vector {key}")
        seen.add(key)
        size = EXPECTED_SIZES[difficulty]
        grid = record["grid"]
        ok(record["size"] == size == len(grid), f"size for {key}")
        ok(all(len(row) == size and set(row) <= {"0", "1"} for row in grid), f"row shape/chars for {key}")
        ok(all(ch == "1" for ch in grid[0] + grid[-1]), f"top/bottom walls {key}")
        ok(all(row[0] == "1" and row[-1] == "1" for row in grid), f"left/right walls {key}")
        start = (1, 1)
        goal = (size - 2, size - 2)
        ok(grid[1][1] == "0" and grid[size - 2][size - 2] == "0", f"start/goal open {key}")
        distance, _ = bfs(grid, start, goal)
        ok(distance == record["optimalSteps"] and distance > 0, f"independent BFS distance for {key}: {distance} vs {record['optimalSteps']}")
        path = record["shortestPath"]
        ok(len(path) == distance + 1, f"path length for {key}")
        ok([path[0]["x"], path[0]["y"]] == [1, 1], f"path start {key}")
        ok([path[-1]["x"], path[-1]["y"]] == [size - 2, size - 2], f"path goal {key}")
        for i, cell in enumerate(path):
            x, y = cell["x"], cell["y"]
            ok(0 <= x < size and 0 <= y < size and grid[y][x] == "0", f"path stays on floor {key}")
            if i:
                px, py = path[i - 1]["x"], path[i - 1]["y"]
                ok(abs(x - px) + abs(y - py) == 1, f"orthogonal path step {key}")
    # Distinct seeds should produce distinct layouts (within each difficulty).
    for difficulty in EXPECTED_SIZES:
        grids = [r["grid"] for r in records if r["difficulty"] == difficulty]
        ok(len(set(tuple(g) for g in grids)) == len(grids), f"distinct mazes for {difficulty}")
    return records


def check_artifacts():
    for rel in [
        "TASK_BRIEF.md", "rubric.md", "SOURCES_AND_LICENSES.md", "UNIQUENESS_CHECK.md",
        "inputs/maze_seeds.csv", "inputs/reference-wireframe.svg", "inputs/design-reference.png",
        "reference-solution/index.html", "reference-solution/styles.css",
        "reference-solution/src/maze.js", "reference-solution/src/game.js",
        "reference-solution/README.md", "reference-solution/tests/test_maze.js",
    ]:
        ok((ROOT / rel).is_file(), f"artifact exists: {rel}")
    html = (ROOT / "reference-solution/index.html").read_text(encoding="utf-8")
    css = (ROOT / "reference-solution/styles.css").read_text(encoding="utf-8")
    maze_js = (ROOT / "reference-solution/src/maze.js").read_text(encoding="utf-8")
    game_js = (ROOT / "reference-solution/src/game.js").read_text(encoding="utf-8")
    ok(not re.search(r'(?:src|href)=["\']\s*(?:https?:)?//', html), "HTML has no remote asset")
    ok("@import" not in css and "url(http" not in css, "CSS has no remote asset")
    ok(not re.search(r"\b(fetch|XMLHttpRequest|WebSocket)\s*\(", game_js), "runtime game does not call network APIs")
    ok("EchoDungeon" in game_js and "shortestPath" in maze_js, "public API and solver present")
    ok("requestAnimationFrame" in game_js and "mousemove" not in game_js, "game loop present without extraneous scripts")
    ok("data-dir" in html and "DPAD_DIRECTIONS" in game_js, "on-screen direction controls present")
    rubric = (ROOT / "rubric.md").read_text(encoding="utf-8")
    for marker in ["视觉", "功能", "定量", "是/否"]:
        ok(marker in rubric, f"rubric includes {marker}")
    ok("MIT" in (ROOT / "SOURCES_AND_LICENSES.md").read_text(encoding="utf-8"), "license document mentions MIT")


def check_node():
    node = os.environ.get("ECHO_NODE") or shutil.which("node") or shutil.which("node.exe")
    if not node:
        return {"status": "SKIPPED", "reason": "Node.js not found; Python independent verification already passed."}
    proc = subprocess.run([node, str(ROOT / "reference-solution" / "tests" / "test_maze.js")], cwd=str(ROOT), capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=60)
    if proc.returncode != 0:
        raise AssertionError("JavaScript reference tests failed:\n" + proc.stdout + "\n" + proc.stderr)
    line = [ln for ln in proc.stdout.splitlines() if ln.strip().startswith("{")][-1]
    payload = json.loads(line)
    ok(payload.get("status") == "PASS", "JS test status PASS")
    return {"status": "PASS", "node": Path(node).name, "result": payload}


def main():
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")
    records = check_fixture()
    check_artifacts()
    node_result = check_node()
    summary = {
        "status": "PASS",
        "started_utc": started,
        "finished_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "python_verifier": "tests/verify.py (stdlib only)",
        "independent_bfs_vectors_checked": len(records),
        "assertions_passed": checks,
        "javascript_regression": node_result,
        "note": "BFS distances and shortest paths were checked with a separate Python implementation. See VERIFICATION.md for browser interaction evidence.",
    }
    report = ROOT / "tests" / "verification-machine.json"
    report.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(summary, ensure_ascii=False, indent=2))
    print("PASS: independent Python checks completed.")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print("FAIL:", exc, file=sys.stderr)
        raise
