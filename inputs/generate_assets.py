#!/usr/bin/env python3
"""Generate original Echo Dungeon input assets (CSV + concept art).

Requires Pillow only for the PNG. All artwork is drawn procedurally from code;
no third-party image, icon, audio, or font file is included in the dataset.
Run from the repository root: python inputs/generate_assets.py
"""
from __future__ import annotations
import csv
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "inputs"
FIXTURE = ROOT / "tests" / "reference-levels-1-30.json"
FONT_DIR = Path("C:/Windows/Fonts")


def load_font(size: int, bold: bool = False):
    candidates = ["msyhbd.ttc", "msyh.ttc", "simhei.ttf"] if bold else ["msyh.ttc", "simhei.ttf", "arial.ttf"]
    for filename in candidates:
        p = FONT_DIR / filename
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size=size)
            except Exception:
                pass
    return ImageFont.load_default()


def make_csv():
    data = json.loads(FIXTURE.read_text(encoding="utf-8"))
    rows = []
    for difficulty in ("easy", "normal", "hard"):
        for r in sorted((x for x in data["records"] if x["difficulty"] == difficulty), key=lambda x: x["seed"]):
            rows.append([difficulty, r["size"], r["seed"], r["optimalSteps"]])
    with (INPUT / "maze_seeds.csv").open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(["difficulty", "size", "seed", "expected_optimal_steps"])
        writer.writerows(rows)


def rounded(draw, box, radius, fill=None, outline=None, width=1):
    draw.rounded_rectangle(tuple(int(v) for v in box), radius=radius, fill=fill, outline=outline, width=width)


def make_concept_art():
    W, H = 1280, 800
    # Background: deep navy with teal/violet light leaks, built from procedural gradients only.
    top, bottom = (7, 11, 22), (15, 25, 46)
    base = Image.new("RGB", (W, H))
    pix = base.load()
    for y in range(H):
        t = y / (H - 1)
        for x in range(W):
            # Diagonal subtle shift prevents a flat background.
            q = min(1.0, max(0.0, t * 0.86 + x / W * 0.14))
            pix[x, y] = tuple(int(top[i] + (bottom[i] - top[i]) * q) for i in range(3))
    for cx, cy, rx, ry, col, blur in [
        (210, 90, 390, 240, (34, 211, 238, 52), 120),
        (1090, 130, 340, 250, (139, 92, 246, 58), 130),
        (640, 880, 520, 250, (245, 158, 11, 30), 140),
    ]:
        glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        gd = ImageDraw.Draw(glow)
        gd.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=col)
        glow = glow.filter(ImageFilter.GaussianBlur(blur))
        base = Image.alpha_composite(base.convert("RGBA"), glow).convert("RGB")
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(overlay)

    # Header / brand lockup.
    rounded(d, (35, 29, 91, 85), 17, fill=(125, 243, 232, 255))
    def star(cx, cy, outer, inner, fill, points=4):
        import math
        vertices = []
        for i in range(points * 2):
            angle = -math.pi / 2 + i * math.pi / points
            radius = outer if i % 2 == 0 else inner
            vertices.append((cx + math.cos(angle) * radius, cy + math.sin(angle) * radius))
        d.polygon(vertices, fill=fill)

    star(63, 57, 15, 4.5, (5, 42, 45, 255))
    d.text((105, 27), "ECHO DUNGEON  /  可复现迷宫寻路实验室", font=load_font(15, True), fill=(144, 165, 197, 255))
    d.text((103, 47), "回声地牢", font=load_font(39, True), fill=(241, 249, 255, 255))
    rounded(d, (1068, 42, 1243, 78), 18, fill=(17, 25, 43, 230), outline=(251, 191, 36, 95), width=2)
    d.text((1081, 49), "Visual Coding · 中等", font=load_font(15, True), fill=(253, 230, 138, 255))

    # Stage panel.
    rounded(d, (34, 104, 722, 770), 26, fill=(12, 22, 40, 238), outline=(147, 197, 253, 45), width=2)
    d.ellipse((58, 128, 69, 139), fill=(94, 234, 212, 255))
    d.text((78, 121), "地牢实时画面", font=load_font(16, True), fill=(219, 234, 254, 255))
    rounded(d, (500, 119, 623, 145), 9, fill=(15, 23, 42, 235), outline=(147, 197, 253, 38), width=1)
    d.text((511, 123), "探险家 · 15×15", font=load_font(13), fill=(159, 182, 217, 255))
    rounded(d, (630, 119, 706, 145), 9, fill=(15, 23, 42, 235), outline=(147, 197, 253, 38), width=1)
    d.text((638, 123), "种子 7", font=load_font(13), fill=(159, 182, 217, 255))

    # Board uses a real deterministic reference maze from the submitted generator.
    records = json.loads(FIXTURE.read_text(encoding="utf-8"))["records"]
    rec = next(r for r in records if r["difficulty"] == "normal" and r["seed"] == 7)
    grid, path = rec["grid"], rec["shortestPath"]
    bx, by, side = 78, 160, 590
    cell = side / len(grid)
    rounded(d, (bx - 3, by - 3, bx + side + 3, by + side + 3), 19, fill=(6, 11, 22, 255), outline=(125, 211, 252, 50), width=2)
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            px, py = bx + x * cell, by + y * cell
            if ch == "1":
                fill = (12, 22, 41, 255) if (x + y) % 2 == 0 else (10, 19, 36, 255)
                d.rectangle((int(px), int(py), int(px + cell + 1), int(py + cell + 1)), fill=fill)
            else:
                inset = cell * 0.065
                fill = (27, 51, 84, 255) if (x + y) % 2 == 0 else (20, 39, 65, 255)
                rounded(d, (px + inset, py + inset, px + cell - inset, py + cell - inset), int(cell * 0.15), fill=fill, outline=(125, 211, 252, 26), width=1)
    # Start beacons and goal glow.
    def center(pt):
        return (bx + (pt["x"] + 0.5) * cell, by + (pt["y"] + 0.5) * cell)
    sc = center({"x": 1, "y": 1})
    d.ellipse((sc[0] - 9, sc[1] - 5, sc[0] + 9, sc[1] + 13), fill=(52, 211, 153, 42))
    gc = center({"x": len(grid) - 2, "y": len(grid) - 2})
    glowg = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gg = ImageDraw.Draw(glowg)
    gg.ellipse((gc[0] - 30, gc[1] - 30, gc[0] + 30, gc[1] + 30), fill=(251, 191, 36, 105))
    glowg = glowg.filter(ImageFilter.GaussianBlur(13))
    overlay = Image.alpha_composite(overlay, glowg)
    d = ImageDraw.Draw(overlay)
    k = 12
    d.polygon([(gc[0], gc[1] - k), (gc[0] + k, gc[1]), (gc[0], gc[1] + k), (gc[0] - k, gc[1])], fill=(251, 191, 36, 255))
    k = 6
    d.polygon([(gc[0], gc[1] - k), (gc[0] + k, gc[1]), (gc[0], gc[1] + k), (gc[0] - k, gc[1])], fill=(254, 243, 199, 255))
    # Soft echo-path preview and breadcrumbs.
    pos = min(len(path) - 1, int(len(path) * 0.48))
    pts = [center(p) for p in path[pos:]]
    d.line(pts, fill=(251, 191, 36, 152), width=max(4, int(cell * 0.12)), joint="curve")
    for i, pt in enumerate(path[: pos + 1]):
        c = center(pt)
        rr = 2.6 + 1.5 * (i / max(1, pos))
        d.ellipse((c[0] - rr, c[1] - rr, c[0] + rr, c[1] + rr), fill=(94, 234, 212, int(80 + 85 * i / max(1, pos))))
    me = center(path[pos])
    r = cell * 0.29
    d.ellipse((me[0] - r - 9, me[1] - r - 9, me[0] + r + 9, me[1] + r + 9), fill=(34, 211, 238, 32))
    d.ellipse((me[0] - r, me[1] - r, me[0] + r, me[1] + r), fill=(103, 232, 249, 255), outline=(240, 253, 255, 255), width=2)
    d.ellipse((me[0] - r * 0.5, me[1] - r * 0.55, me[0] - r * 0.1, me[1] - r * 0.15), fill=(240, 253, 255, 255))
    d.ellipse((me[0] - r * 0.34, me[1] + r * 0.02, me[0] - r * 0.17, me[1] + r * 0.19), fill=(14, 49, 72, 255))
    d.ellipse((me[0] + r * 0.17, me[1] + r * 0.02, me[0] + r * 0.34, me[1] + r * 0.19), fill=(14, 49, 72, 255))

    # Right side: compact status concept cards.
    # Status card.
    rounded(d, (742, 104, 1244, 329), 23, fill=(15, 24, 43, 238), outline=(147, 197, 253, 42), width=2)
    d.text((762, 119), "探险记录", font=load_font(18, True), fill=(219, 234, 254, 255))
    rounded(d, (1143, 120, 1223, 145), 12, fill=(45, 212, 191, 24), outline=(94, 234, 212, 55), width=1)
    d.text((1154, 123), "正在探索", font=load_font(12), fill=(94, 234, 212, 255))
    stats = [("步数", str(pos)), ("用时", "00:36.4"), ("回声提示", "1"), ("理论最短路", str(rec["optimalSteps"]))]
    for i, (label, value) in enumerate(stats):
        sx = 762 + (i % 2) * 126
        sy = 153 + (i // 2) * 58
        rounded(d, (sx, sy, sx + 116, sy + 48), 12, fill=(2, 6, 23, 120), outline=(148, 163, 184, 28), width=1)
        d.text((sx + 9, sy + 5), label, font=load_font(11), fill=(144, 165, 197, 255))
        d.text((sx + 9, sy + 19), value, font=load_font(21, True), fill=(165, 243, 252, 255))
    rounded(d, (762, 273, 1000, 312), 12, fill=(92, 48, 21, 180), outline=(251, 191, 36, 72), width=1)
    star(788, 292, 8, 2.8, (254, 243, 199, 255))
    d.text((802, 281), "点亮最短路径   H", font=load_font(14, True), fill=(254, 243, 199, 255))
    # D-pad hint on concept card.
    for label, dx, dy in [("↑", 1031, 216), ("←", 1007, 248), ("↓", 1031, 248), ("→", 1055, 248)]:
        rounded(d, (dx, dy, dx + 22, dy + 27), 7, fill=(15, 30, 54, 255), outline=(147, 197, 253, 42), width=1)
        d.text((dx + 6, dy + 3), label, font=load_font(14, True), fill=(207, 250, 254, 255))
    # Settings card.
    rounded(d, (742, 341, 1244, 571), 23, fill=(15, 24, 43, 238), outline=(147, 197, 253, 42), width=2)
    d.text((762, 355), "地牢工坊", font=load_font(18, True), fill=(219, 234, 254, 255))
    for i, (label, value) in enumerate([("难度", "探险家 · 15×15"), ("种子", "7")]):
        yy = 393 + i * 46
        d.text((762, yy + 7), label, font=load_font(14), fill=(144, 165, 197, 255))
        rounded(d, (819, yy, 984 if i == 0 else 927, yy + 34), 10, fill=(12, 23, 42, 255), outline=(147, 197, 253, 46), width=1)
        d.text((831, yy + 6), value, font=load_font(14), fill=(226, 232, 240, 255))
    rounded(d, (762, 501, 978, 544), 12, fill=(94, 234, 212, 255))
    d.text((790, 511), "生成新迷宫", font=load_font(15, True), fill=(6, 42, 45, 255))
    rounded(d, (989, 501, 1218, 544), 12, fill=(2, 6, 23, 95), outline=(147, 197, 253, 46), width=1)
    d.text((1016, 511), "重走当前  R", font=load_font(15, True), fill=(203, 213, 225, 255))
    # Legend + bottom control strip.
    for i, (label, col) in enumerate([("塔门起点", (52, 211, 153)), ("回声之门", (251, 191, 36)), ("你", (165, 243, 252))]):
        x = 760 + i * 145
        d.ellipse((x, 592, x + 10, 602), fill=col + (255,))
        d.text((x + 17, 588), label, font=load_font(13), fill=(144, 165, 197, 255))
    d.text((153, 778), "方向键 / WASD 移动   ·   H 回声提示   ·   R 重走", font=load_font(12), fill=(144, 165, 197, 255))
    d.text((1006, 779), "原创视觉概念 · 非最终截图", font=load_font(11), fill=(101, 123, 158, 255))

    final = Image.alpha_composite(base.convert("RGBA"), overlay).convert("RGB")
    final.save(INPUT / "design-reference.png", optimize=True)


if __name__ == "__main__":
    INPUT.mkdir(exist_ok=True)
    make_csv()
    make_concept_art()
    print("generated inputs/maze_seeds.csv and inputs/design-reference.png")
