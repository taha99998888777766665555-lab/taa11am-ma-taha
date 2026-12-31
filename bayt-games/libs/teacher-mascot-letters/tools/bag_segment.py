#!/usr/bin/env python3
"""Second measurement pass: isolate the BAG itself inside each full-body frame.

The batch01 bag frames are full-body drawings of the teacher wearing/holding the bag,
so the alpha bbox of a frame is the whole character, not the bag. This pass finds the
bag by its own material: the orange trim (zip / buckle / pocket edge) exists nowhere
else on the character, so it seeds a flood fill through the neutral dark leather.
Trousers (purple: b noticeably above r), hair and shoes (warm brown) are excluded by
hue, not by hand.

Writes into data/bag_geometry.v1.json:
  bagSilhouette.<frame>  bag box, row spans, polygon, area
  hinges                 rim / front-panel / carry-on-back pivots (frame px + feet-relative)
  collisionMeasured      bag body box per state + mouth box + sweep box
and docs/proof/bag-mask-<frame>.png overlays so the owner can see what was selected.
"""
import json, os
from collections import deque
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B01 = os.path.join(ROOT, "assets/batch01")
OUT_JSON = os.path.join(ROOT, "data/bag_geometry.v1.json")
PROOF_DIR = os.path.join(ROOT, "docs/proof")
FRAMES = ["b1_bag_close", "b1_bag_open", "b1_bag_open_front", "b1_bag_open_back", "b1_bag_on_back"]


def orange(r, g, b):
    return r > 140 and 55 <= g <= 175 and b < 100 and (r - b) > 85


def leather(r, g, b):
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    if lum >= 95:
        return False
    if (b - r) >= 6:          # purple trousers / tie
        return False
    if r > g + 18 and r > b + 18:  # warm brown: hair, shoes, skin shadow
        return False
    return True


def masks(im):
    w, h = im.size
    px = im.load()
    O = [[0] * w for _ in range(h)]
    D = [[0] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a < 8:
                continue
            if orange(r, g, b):
                O[y][x] = 1
            elif leather(r, g, b):
                D[y][x] = 1
    return O, D


def flood(D, seeds):
    h, w = len(D), len(D[0])
    out = [[0] * w for _ in range(h)]
    q = deque()
    for (x, y) in seeds:
        if D[y][x] and not out[y][x]:
            out[y][x] = 1; q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and D[ny][nx] and not out[ny][nx]:
                    out[ny][nx] = 1; q.append((nx, ny))
    return out


def keep_components(m, minarea):
    h, w = len(m), len(m[0])
    seen = [[0] * w for _ in range(h)]
    keep = []
    for y in range(h):
        for x in range(w):
            if m[y][x] and not seen[y][x]:
                q = deque([(x, y)]); seen[y][x] = 1; pts = []
                while q:
                    cx, cy = q.popleft(); pts.append((cx, cy))
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < w and 0 <= ny < h and m[ny][nx] and not seen[ny][nx]:
                                seen[ny][nx] = 1; q.append((nx, ny))
                if len(pts) >= minarea:
                    keep.extend(pts)
    out = [[0] * w for _ in range(h)]
    for (x, y) in keep:
        out[y][x] = 1
    return out


def largest_component(m):
    h, w = len(m), len(m[0])
    seen = [[0] * w for _ in range(h)]
    best = None
    for y in range(h):
        for x in range(w):
            if m[y][x] and not seen[y][x]:
                q = deque([(x, y)]); seen[y][x] = 1; pts = []
                while q:
                    cx, cy = q.popleft(); pts.append((cx, cy))
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < w and 0 <= ny < h and m[ny][nx] and not seen[ny][nx]:
                                seen[ny][nx] = 1; q.append((nx, ny))
                if best is None or len(pts) > len(best):
                    best = pts
    out = [[0] * w for _ in range(h)]
    for (x, y) in (best or []):
        out[y][x] = 1
    return out


def main():
    geo = json.load(open(OUT_JSON, encoding="utf-8"))
    man = json.load(open(os.path.join(ROOT, "manifest.batch01.json"), encoding="utf-8"))
    os.makedirs(PROOF_DIR, exist_ok=True)
    res = {}
    for name in FRAMES:
        p = os.path.join(B01, name + ".webp")
        im = Image.open(p).convert("RGBA")
        w, h = im.size
        O, D = masks(im)
        # seeds: leather pixels within 5 px of orange trim
        seeds = []
        for y in range(h):
            for x in range(w):
                if O[y][x]:
                    for dx in range(-5, 6):
                        for dy in range(-5, 6):
                            nx, ny = x + dx, y + dy
                            if 0 <= nx < w and 0 <= ny < h and D[ny][nx]:
                                seeds.append((nx, ny))
        bag = flood(D, seeds)
        # keep only the largest connected component: the glasses frame and other small
        # neutral-dark specks are not part of the bag
        bag = keep_components(bag, 1200)
        # add the orange trim that sits on the bag (inside the filled bbox)
        xs = [x for y in range(h) for x in range(w) if bag[y][x]]
        ys = [y for y in range(h) for x in range(w) if bag[y][x]]
        if xs:
            bx = [min(xs), min(ys), max(xs), max(ys)]
            for y in range(max(0, bx[1] - 4), min(h, bx[3] + 5)):
                for x in range(max(0, bx[0] - 4), min(w, bx[2] + 5)):
                    if O[y][x] and (bag[y][x] or any(bag[yy][xx] for xx, yy in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)) if 0 <= xx < w and 0 <= yy < h)):
                        bag[y][x] = 1
        sp = []
        for y in range(h):
            row = [x for x in range(w) if bag[y][x]]
            if row:
                sp.append([y, min(row), max(row)])
        box = None
        area = sum(sum(r) for r in bag)
        if sp:
            box = [min(s[1] for s in sp), sp[0][0], max(s[2] for s in sp), sp[-1][0]]
        entry = {"frame": name, "sha256": geo["frames"][name]["sha256"], "bagBox": box,
                 "bagAreaPx": area, "rowSpans": sp}
        if sp:
            entry["topRimRow"] = sp[0][0]
            entry["bottomRow"] = sp[-1][0]
            pts = [(s[1], s[0]) for s in sp] + [(s[2], s[0]) for s in sp]
            entry["polygon"] = convex(pts)
        res[name] = entry
        proof = im.copy(); ppx = proof.load()
        for y in range(h):
            for x in range(w):
                if bag[y][x]:
                    r, g, b, a = ppx[x, y]
                    ppx[x, y] = (255, 0, 255, max(a, 200))
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255)); bg.alpha_composite(proof)
        bg.convert("RGB").save(os.path.join(PROOF_DIR, "bag-mask-" + name + ".png"))
    geo["bagSilhouette"] = res

    def line_at(name, row, role):
        e = res[name]
        sp = [s for s in e["rowSpans"] if s[0] == row]
        if not sp:
            return None
        a, b = sp[0][1], sp[0][2]
        return {"frame": name, "row": row, "line": [a, row, b, row],
                "pivot": [round((a + b) / 2, 1), row], "role": role, "widthPx": b - a}

    def widest_row(name, frac):
        e = res[name]
        mx = max(s[2] - s[1] for s in e["rowSpans"])
        rows = [s[0] for s in e["rowSpans"] if (s[2] - s[1]) >= mx * frac]
        return rows

    def rel(d, frame):
        if not d:
            return d
        ax, ay = man["frames"][frame]["ax"], man["frames"][frame]["ay"]
        d["pivotRelFeet"] = [round(d["pivot"][0] - ax, 1), round(-(d["pivot"][1] - ay), 1)]
        return d

    # 1. rim / zip line: the measured top edge of the mouth hole (where the shell folds back)
    m = geo["mouth"]["bbox"]
    rim = {"frame": "b1_bag_open_front", "row": m[1], "line": [m[0], m[1], m[2], m[1]],
           "pivot": [round((m[0] + m[2]) / 2, 1), m[1]], "widthPx": m[2] - m[0],
           "role": "zip line: the top edge of the opening; the shell folds here and items cross it"}
    rel(rim, "b1_bag_open_front")
    # 2. strap tip in the open frame: where the bag hangs from the shoulder
    strap = line_at("b1_bag_open_front", res["b1_bag_open_front"]["topRimRow"],
                    "strap tip in the open pose: the bag hangs from this point")
    rel(strap, "b1_bag_open_front")
    # 3. shoulder line when the bag is worn on the back
    ob_rows = widest_row("b1_bag_on_back", 0.5)
    shoulder = line_at("b1_bag_on_back", ob_rows[0], "shoulder line of the worn bag: the swing pivot back-to-front") if ob_rows else None
    rel(shoulder, "b1_bag_on_back")
    # 4. the mouth's widest row: the visual centre of the opening (slot band)
    mrows = widest_row("b1_bag_open_front", 0.0)
    widest = max(res["b1_bag_open_front"]["rowSpans"], key=lambda s: s[2] - s[1])
    geo["hinges"] = {
        "rim": rim,
        "strapTip": strap,
        "shoulder": shoulder,
        "registeredMouth": man["b1"]["anchors"]["b1_bag_open"]["mouth"],
        "registeredRim": man["b1"]["anchors"]["b1_bag_open"].get("rim"),
        "openingWidestRow": {"row": widest[0], "left": widest[1], "right": widest[2], "widthPx": widest[2] - widest[1]},
    }
    coll = {}
    for st, name in (("closed", "b1_bag_close"), ("open", "b1_bag_open"), ("openFront", "b1_bag_open_front"), ("onBack", "b1_bag_on_back")):
        b = res[name]["bagBox"]
        if b:
            coll[st] = {"box": b, "frame": name, "areaPx": res[name]["bagAreaPx"]}
    boxes = [v["box"] for v in coll.values()]
    coll["sweep"] = {"box": [min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes)],
                     "note": "union of every bag state: where the bag may be while opening, closing or turning"}
    if "mouth" in geo:
        coll["mouth"] = {"box": geo["mouth"]["bbox"], "frame": "b1_bag_open_front", "role": "drop target"}
    geo["collisionMeasured"] = coll
    with open(OUT_JSON, "w", encoding="utf-8") as f:
        json.dump(geo, f, ensure_ascii=False, indent=1)
    for k, v in res.items():
        print(k, "box", v["bagBox"], "area", v["bagAreaPx"], "rim", v.get("topRimRow"))
    print("hinges", {k: (v.get("pivot") if isinstance(v, dict) else v) for k, v in geo["hinges"].items() if isinstance(v, dict) and "pivot" in v})
    print("collision", {k: v.get("box") for k, v in geo["collisionMeasured"].items()})


def convex(points):
    pts = sorted(set(map(tuple, points)))
    if len(pts) <= 2:
        return [list(p) for p in pts]

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lo, up = [], []
    for p in pts:
        while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0:
            lo.pop()
        lo.append(p)
    for p in reversed(pts):
        while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0:
            up.pop()
        up.append(p)
    return [list(p) for p in (lo[:-1] + up[:-1])]


if __name__ == "__main__":
    main()
