#!/usr/bin/env python3
"""Third pass: derive the rig data the engine needs from the measurements.

Adds to data/bag_geometry.v1.json:
  zipLine       the line items cross (top of the mouth hole)
  straps        strap band boxes (on-back state) for collision
  interiorSlots item slots packed inside the measured cavity (normalised + frame px)
  interaction   reach_in / put_in / take_out frame sequences built ONLY from frames that
                exist in manifest.batch01.json, with the timings the manifest already
                registers (b1.motions.stash / openFurniture). Every frame name is checked
                against the manifest; a missing frame fails the build instead of shipping.
"""
import json, os, math

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
GEO = os.path.join(ROOT, "data/bag_geometry.v1.json")
MAN = os.path.join(ROOT, "manifest.batch01.json")


def main():
    geo = json.load(open(GEO, encoding="utf-8"))
    man = json.load(open(MAN, encoding="utf-8"))
    frames = man["frames"]
    motions = man["b1"]["motions"]

    mouth = geo["mouth"]
    x0, y0, x1, y1 = mouth["bbox"]
    geo["zipLine"] = {
        "frame": "b1_bag_open_front",
        "line": [x0, y0, x1, y0],
        "pivot": [round((x0 + x1) / 2, 1), y0],
        "role": "the line an item crosses: above it the item is still in the hand, below it the item is in the bag",
    }

    # ---- interior slots: shelf packing inside the measured cavity spans
    spans = {s[0]: (s[1], s[2]) for s in mouth["rowSpans"]}
    rows = sorted(spans)
    # slot layout: the cavity is a crescent (measured), so slots go in the widest band
    cav_w, cav_h = x1 - x0, y1 - y0
    widths = [(s[2] - s[1], s[0], s[1], s[2]) for s in mouth["rowSpans"]]
    max_w = max(w for w, _, _, _ in widths)
    band = [(w, y, a, b) for (w, y, a, b) in widths if w >= max_w * 0.55]
    band_top, band_bottom = band[0][1], band[-1][1]
    band_left = min(a for _, _, a, _ in band)
    band_right = max(b for _, _, _, b in band)
    size = min(band_bottom - band_top + 1, (band_right - band_left) // 2 - 3)
    size = max(16, min(size, 56))
    slots = []
    gap = 3
    total = 2 * size + gap
    ox = band_left + ((band_right - band_left) - total) // 2
    oy = band_top + ((band_bottom - band_top + 1) - size) // 2
    for c in range(2):
        sx = ox + c * (size + gap)
        slots.append({"frame": "b1_bag_open_front", "rect": [sx, oy, sx + size, oy + size]})
    slot_w = slot_h = size
    geo_band = {"top": band_top, "bottom": band_bottom, "left": band_left, "right": band_right,
                "widthPx": band_right - band_left, "heightPx": band_bottom - band_top + 1,
                "widestRow": max(widths)[1], "widestPx": max_w}
    norm = []
    for s in slots:
        r = s["rect"]
        norm.append([round((r[0] - x0) / (x1 - x0), 4), round((r[1] - y0) / (y1 - y0), 4),
                     round((r[2] - x0) / (x1 - x0), 4), round((r[3] - y0) / (y1 - y0), 4)])
    geo["interiorSlots"] = {
        "slotPx": [slot_w, slot_h], "gapPx": 4,
        "count": len(slots), "slots": slots, "slotsNormalised": norm,
        "cavityPx": [x1 - x0, y1 - y0],
        "band": geo_band,
        "note": "the mouth hole is a crescent %d x %d px (widest %d px at row %d), so the world-scale bag shows %d item slots in its widest band; a magnified interior panel can show the same slots larger" % (x1 - x0, y1 - y0, max_w, max(widths)[1], len(slots)),
    }

    # ---- straps (on-back): the band across each shoulder, measured from the on-back silhouette
    ob = geo["bagSilhouette"]["b1_bag_on_back"]
    box = ob["bagBox"]
    geo["straps"] = {
        "frame": "b1_bag_on_back",
        "band": [box[0], box[1], box[2], box[3]],
        "note": "the on-back silhouette includes both straps; the band is the collision extent of the worn bag",
    }

    # ---- interaction sequences: existing frames only
    stash, furn = motions["stash"], motions["openFurniture"]
    need = [stash["open"], stash["close"], stash["back"], furn["reach"], furn["grip"],
            motions["pickUp"]["carry"], motions["pickUp"]["rise"]]
    missing = [n for n in need if n not in frames]
    if missing:
        raise SystemExit("manifest is missing frames the interaction needs: %s" % missing)
    geo["interaction"] = {
        "reach_in": {
            "frames": [stash["open"], furn["reach"], stash["open"]],
            "ms": [0, furn["reachMs"], furn["reachMs"] + 120],
            "note": "the free hand goes to the mouth and comes back; the bag stays open",
        },
        "put_in": {
            "frames": [stash["open"], furn["reach"], stash["open"], stash["close"], stash["back"]],
            "ms": [0, furn["reachMs"], furn["reachMs"] + stash["putMs"], furn["reachMs"] + stash["putMs"] + stash["closeMs"],
                   furn["reachMs"] + stash["putMs"] + stash["closeMs"] + stash["backMs"]],
            "note": "reach, the item crosses the mouth, close, then the bag returns to the back",
        },
        "take_out": {
            "frames": [stash["back"], stash["open"], furn["reach"], motions["pickUp"]["carry"], stash["close"], stash["back"]],
            "ms": [0, stash["backMs"], stash["backMs"] + furn["reachMs"],
                   stash["backMs"] + furn["reachMs"] + 200,
                   stash["backMs"] + furn["reachMs"] + 200 + stash["closeMs"],
                   stash["backMs"] + furn["reachMs"] + 200 + stash["closeMs"] + stash["backMs"]],
            "note": "the bag comes forward, the hand enters, the item leaves at the mouth, then the bag closes and returns",
        },
        "timingsAreTestValues": True,
        "source": "manifest.batch01.json .b1.motions (stash / openFurniture / pickUp)",
    }

    # ---- frame inventory: what the manifest actually offers (validated against, never assumed)
    geo["framesAvailable"] = sorted(frames.keys())
    geo["anchors_from_manifest"] = man["b1"]["anchors"]

    # ---- drop states (three): geometry only; the state machine lives in bag_rig.mjs
    geo["dropStates"] = {
        "over": {"test": "point inside the mouth box grown by hoverPadPx", "box": mouth["bbox"], "hoverPadPx": 24},
        "inside": {"test": "point inside the cavity polygon and below the zip line", "line": geo["zipLine"]["line"]},
        "reject": {"test": "any point outside the grown mouth box", "note": "the item returns to where the drag started"},
    }
    with open(GEO, "w", encoding="utf-8") as f:
        json.dump(geo, f, ensure_ascii=False, indent=1)
    print("slots", len(slots), "cavity", x1 - x0, "x", y1 - y0)
    print("zipLine", geo["zipLine"]["line"], "interaction frames ok:", all(n in frames for n in need))
    print("interaction", {k: v["frames"] for k, v in geo["interaction"].items() if isinstance(v, dict)})


if __name__ == "__main__":
    main()
