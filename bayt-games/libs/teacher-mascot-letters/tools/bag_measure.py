#!/usr/bin/env python3
"""Measure the Mesk bag geometry from the EXISTING art. No drawing, no generation.

Inputs (read-only): bayt-games/libs/teacher-mascot-letters/assets/batch01/b1_bag_*.webp
plus the already-registered anchors in manifest.batch01.json (.b1.anchors).

Output: bag_geometry.v1.json — hinges/pivots, occlusion masks, collision boxes,
interior (cavity) spans, all in FRAME PIXELS, with the manifest's feet-anchor
convention (x right, y up = negative) alongside frame-pixel coordinates.

Method (measured, not eyeballed):
  * alpha threshold 8/255
  * "outside" = transparent pixels reachable from the border (flood fill)
  * holes = transparent pixels NOT reachable from the border -> the bag mouth
  * hinge = the straight top edge of the front shell above the mouth hole
  * collision boxes = alpha bbox per state, mouth bbox, strap band
Run: python3 tools/bag_measure.py
"""
import json, hashlib, sys, os
from collections import deque
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
B01 = os.path.join(ROOT, "assets/batch01")
MAN = os.path.join(ROOT, "manifest.batch01.json")
OUT = os.path.join(ROOT, "data/bag_geometry.v1.json")
A_THRESH = 8


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load(name):
    p = os.path.join(B01, name + ".webp")
    im = Image.open(p).convert("RGBA")
    return p, im


def alpha_mask(im):
    a = im.split()[3]
    return [[1 if a.getpixel((x, y)) >= A_THRESH else 0 for x in range(im.width)] for y in range(im.height)]


def bbox(mask):
    ys = [y for y, row in enumerate(mask) if any(row)]
    if not ys:
        return None
    xs = [x for row in mask for x, v in enumerate(row) if v]
    return [min(xs), min(ys), max(xs), max(ys)]


def flood_outside(mask):
    h, w = len(mask), len(mask[0])
    out = [[0] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not mask[y][x] and not out[y][x]:
                out[y][x] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not mask[y][x] and not out[y][x]:
                out[y][x] = 1
                q.append((x, y))
    while q:
        x, y = q.popleft()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = x + dx, y + dy
            if 0 <= nx < w and 0 <= ny < h and not mask[ny][nx] and not out[ny][nx]:
                out[ny][nx] = 1
                q.append((nx, ny))
    return out


def holes(mask):
    """Transparent pixels that the outside cannot reach: enclosed cavities."""
    h, w = len(mask), len(mask[0])
    out = flood_outside(mask)
    return [[1 if (not mask[y][x] and not out[y][x]) else 0 for x in range(w)] for y in range(h)]


def row_spans(m):
    spans = []
    for y, row in enumerate(m):
        xs = [x for x, v in enumerate(row) if v]
        if xs:
            spans.append([y, min(xs), max(xs), len(xs)])
    return spans


def comps(m):
    h, w = len(m), len(m[0])
    seen = [[0] * w for _ in range(h)]
    res = []
    for y in range(h):
        for x in range(w):
            if m[y][x] and not seen[y][x]:
                q = deque([(x, y)]); seen[y][x] = 1; px = []
                while q:
                    cx, cy = q.popleft(); px.append((cx, cy))
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and m[ny][nx] and not seen[ny][nx]:
                            seen[ny][nx] = 1; q.append((nx, ny))
                xs = [p[0] for p in px]; ys = [p[1] for p in px]
                res.append({"area": len(px), "bbox": [min(xs), min(ys), max(xs), max(ys)],
                            "centroid": [round(sum(xs) / len(px), 1), round(sum(ys) / len(px), 1)]})
    res.sort(key=lambda c: -c["area"])
    return res


def hull(points):
    pts = sorted(set(points))
    if len(pts) <= 2:
        return pts

    def cross(o, a, b):
        return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])

    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0:
            lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0:
            upper.pop()
        upper.append(p)
    return lower[:-1] + upper[:-1]


def boundary(m, step=2):
    h, w = len(m), len(m[0])
    pts = []
    for y in range(h):
        row = m[y]
        xs = [x for x, v in enumerate(row) if v]
        if not xs:
            continue
        if y % step == 0:
            pts.append((xs[0], y)); pts.append((xs[-1], y))
        for x, v in enumerate(row):
            if v and ((x == 0 or not row[x - 1]) or (x == w - 1 or not row[x + 1])):
                pts.append((x, y))
    return pts


def simplify(poly, maxpts=28):
    """Keep the hull's extremes: evenly sample the hull by index if too long."""
    if len(poly) <= maxpts:
        return poly
    k = len(poly) / maxpts
    return [poly[int(i * k)] for i in range(maxpts)]


def main():
    man = json.load(open(MAN, encoding="utf-8"))
    anc = man["b1"]["anchors"]
    frames = ["b1_bag_close", "b1_bag_open", "b1_bag_open_front", "b1_bag_open_back", "b1_bag_on_back"]
    out = {"schema": "mesk_bag_geometry_v1", "measured_by": "tools/bag_measure.py (PIL, alpha>=%d)" % A_THRESH,
           "source_manifest": "manifest.batch01.json", "note": "Measured from the delivered art. Nothing redrawn or generated.",
           "frames": {}, "anchors_from_manifest": {k: v for k, v in anc.items() if k.startswith("b1_bag")}}
    data = {}
    for name in frames:
        p, im = load(name)
        mask = alpha_mask(im)
        b = bbox(mask)
        data[name] = {"path": p, "im": im, "mask": mask, "bbox": b}
        out["frames"][name] = {
            "file": "assets/batch01/" + name + ".webp", "sha256": sha256(p),
            "w": im.width, "h": im.height, "bbox": b,
            "opaquePx": sum(sum(r) for r in mask),
            "registeredAnchorFrame": man["frames"][name].get("ax") and [man["frames"][name]["ax"], man["frames"][name]["ay"]],
        }

    # --- the mouth: the enclosed transparent cavity of the open front shell
    front = data["b1_bag_open_front"]
    hol = holes(front["mask"])
    cl = comps(hol)
    mouth = cl[0] if cl else None
    if mouth:
        mouth_mask = [[0] * front["im"].width for _ in range(front["im"].height)]
        x0, y0, x1, y1 = mouth["bbox"]
        # rebuild the largest component only
        seen = [[0] * front["im"].width for _ in range(front["im"].height)]
        q = deque([tuple(map(int, mouth["centroid"]))]); seen[q[0][1]][q[0][0]] = 1
        while q:
            cx, cy = q.popleft(); mouth_mask[cy][cx] = 1
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = cx + dx, cy + dy
                if 0 <= nx < front["im"].width and 0 <= ny < front["im"].height and hol[ny][nx] and not seen[ny][nx]:
                    seen[ny][nx] = 1; q.append((nx, ny))
        spans = row_spans(mouth_mask)
        poly = simplify(hull(boundary(mouth_mask)), 28)
        out["mouth"] = {
            "frame": "b1_bag_open_front",
            "bbox": mouth["bbox"], "areaPx": mouth["area"],
            "centroid": mouth["centroid"],
            "rowSpans": spans,
            "polygon": poly,
            "holesFound": len(cl),
            "holes": cl[:4],
        }
        # mouth top edge -> hinge: the highest opaque row directly above the hole, per column
        hinge_row = None
        for y in range(mouth["bbox"][1], 0, -1):
            if any(front["mask"][y][x] for x in range(mouth["bbox"][0], mouth["bbox"][2] + 1)):
                hinge_row = y
                break
        if hinge_row is not None:
            row = front["mask"][hinge_row]
            xs = [x for x in range(mouth["bbox"][0], mouth["bbox"][2] + 1) if row[x]]
            out["hinge"] = {
                "frame": "b1_bag_open_front",
                "line": [min(xs), hinge_row, max(xs), hinge_row],
                "pivot": [round((min(xs) + max(xs)) / 2, 1), hinge_row],
                "lengthPx": max(xs) - min(xs),
                "axis": "x",
                "note": "top edge of the front shell directly above the mouth hole = flap fold line",
            }
    # --- collision boxes per state
    def box_of(name, shrink=0):
        b = data[name]["bbox"]
        return [b[0] + shrink, b[1] + shrink, b[2] - shrink, b[3] - shrink]

    closed, opened, onback = box_of("b1_bag_close"), box_of("b1_bag_open"), box_of("b1_bag_on_back")
    out["collision"] = {
        "closed": {"box": closed, "frame": "b1_bag_close"},
        "open": {"box": opened, "frame": "b1_bag_open"},
        "onBack": {"box": onback, "frame": "b1_bag_on_back"},
        "mouth": {"box": out["mouth"]["bbox"] if mouth else None, "frame": "b1_bag_open_front"},
        "sweep": {"box": [min(closed[0], opened[0], onback[0]), min(closed[1], opened[1], onback[1]),
                          max(closed[2], opened[2], onback[2]), max(closed[3], opened[3], onback[3])],
                  "note": "union of the three states: the area the bag may occupy while opening/closing"},
    }
    # --- interior: usable cavity spans (mouth hole), and the back lining box behind it
    if mouth:
        back = data["b1_bag_open_back"]
        out["interior"] = {
            "cavitySpans": out["mouth"]["rowSpans"],
            "cavityBbox": out["mouth"]["bbox"],
            "liningFrame": "b1_bag_open_back",
            "liningBbox": back["bbox"],
            "liningOpaquePx": sum(sum(r) for r in back["mask"]),
            "registeredLiningPx": man["b1"].get("lining_px"),
        }
    # --- frame-pixel -> feet-anchor relative (manifest convention: y up is negative)
    for name in frames:
        b = data[name]["bbox"]
        ax = man["frames"][name].get("ax"); ay = man["frames"][name].get("ay")
        if ax is None:
            continue
        out["frames"][name]["bboxRelFeet"] = [round(b[0] - ax, 1), round(-(b[1] - ay), 1),
                                              round(b[2] - ax, 1), round(-(b[3] - ay), 1)]
        out["frames"][name]["bboxRelFeetXYWH"] = [round(b[0] - ax, 1), round(-(b[1] - ay), 1),
                                                  round(b[2] - b[0], 1), round(b[3] - b[1], 1)]
    if "hinge" in out:
        ax, ay = man["frames"]["b1_bag_open_front"]["ax"], man["frames"]["b1_bag_open_front"]["ay"]
        hx, hy = out["hinge"]["pivot"]
        out["hinge"]["pivotRelFeet"] = [round(hx - ax, 1), round(-(hy - ay), 1)]
        mx, my = out["mouth"]["centroid"]
        out["mouth"]["centroidRelFeet"] = [round(mx - ax, 1), round(-(my - ay), 1)]
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print("wrote", OUT)
    print("mouth bbox", out.get("mouth", {}).get("bbox"), "holes", out.get("mouth", {}).get("holesFound"))
    print("hinge", out.get("hinge", {}).get("line"), "pivot", out.get("hinge", {}).get("pivot"), "relFeet", out.get("hinge", {}).get("pivotRelFeet"))
    print("boxes", {k: v.get("box") for k, v in out["collision"].items()})
    print("cavity spans", len(out.get("mouth", {}).get("rowSpans", [])))


if __name__ == "__main__":
    main()
