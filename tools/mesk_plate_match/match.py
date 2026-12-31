#!/usr/bin/env python3
"""mesk_plate_match — مطابقة لوحات مسك الأم بأصول المستودع، بلا تخمين.

يأخذ `INDEX.json` (فهرس لوحات مسك، بصمته 16a19338…، ٣٠٨٢ بايت) عند وصوله، ويخرج جدول
«لوحة أم ← ملفات مشتقة». لا يخمّن: المطابقة تُقبل بواحد من طريقين فقط:

  1) تطابق تام: بصمة sha256 للملف في المستودع = بصمة اللوحة في الفهرس.
  2) إشارة صريحة: بايتات الملف تحتوي بصمة اللوحة (ست عشري، أو ٣٢ بايت خام) داخل
     بيانات وصفية أو شهادة — أي أن الملف يشير إلى اللوحة بنفسه.

ما لا يفعله: لا يقارن شكل الصور ولا يقصّ ولا يعيد الترميز، ولا يخمّن «تشابهًا». ملف بلا
تطابق تام أو إشارة صريحة يبقى «غير مطابق» ويُعرض في قائمة منفصلة.

استخدام:
  python3 tools/mesk_plate_match/match.py --index /path/INDEX.json
  python3 tools/mesk_plate_match/match.py --index INDEX.json --json out.json --md out.md
  python3 tools/mesk_plate_match/match.py --c2pa-inventory        # جرد ما يحمل C2PA في أصول مسك
"""
import argparse, hashlib, json, os, re, sys

DEFAULT_ROOTS = [
    "bayt-games/assets",
    "bayt-games/libs/teacher-mascot-letters/assets",
    "bayt-games/libs/bayt-shared/assets_trial",
    "bayt-games/libs/teacher-mascot-formal",
    "mesk-bag",
    "cert-log",
]
IMG_EXT = (".webp", ".png", ".jpg", ".jpeg", ".avif")
HEX64 = re.compile(rb"[0-9a-fA-F]{64}")

# ---------- قراءة INDEX.json بلا افتراض مخطط واحد ----------
HASH_KEYS = ("sha256", "hash", "digest", "checksum", "sha", "file_sha256", "content_hash")
NAME_KEYS = ("name", "title", "file", "filename", "plate", "id", "path", "label")


def _looks_hash(v):
    return isinstance(v, str) and re.fullmatch(r"[0-9a-fA-F]{64}", v.strip() or "") is not None


def _walk(node, out, path=""):
    """يجمع (اسم، بصمة) من أي شكل معقول للفهرس."""
    if isinstance(node, dict):
        hashes = {k: v for k, v in node.items() if k.lower() in HASH_KEYS and _looks_hash(v)}
        if hashes:
            name = next((node[k] for k in NAME_KEYS if k in node and isinstance(node[k], str)), path or "—")
            h = list(hashes.values())[0].lower()
            out.append({"name": str(name), "sha256": h, "path": path or str(name)})
            return
        # خريطة اسم -> بصمة
        if node and all(_looks_hash(v) for v in node.values()):
            for k, v in node.items():
                if _looks_hash(v):
                    out.append({"name": str(k), "sha256": v.lower(), "path": f"{path}/{k}".strip("/")})
            return
        for k, v in node.items():
            _walk(v, out, f"{path}/{k}".strip("/"))
    elif isinstance(node, list):
        for i, v in enumerate(node):
            _walk(v, out, f"{path}[{i}]")


def read_index(path):
    with open(path, "rb") as f:
        raw = f.read()
    try:
        data = json.loads(raw.decode("utf-8-sig"))
    except Exception as e:
        raise SystemExit("INDEX.json ليس JSON صالحًا: %s" % e)
    plates = []
    _walk(data, plates)
    # إزالة التكرار مع الحفاظ على الترتيب
    seen, uniq = set(), []
    for p in plates:
        if p["sha256"] in seen:
            continue
        seen.add(p["sha256"])
        uniq.append(p)
    if not uniq:
        keys = list(data.keys()) if isinstance(data, dict) else type(data).__name__
        raise SystemExit("لم أجد بصمات sha256 في الفهرس. المفاتيح العليا: %s" % (keys,))
    return {"bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest(), "plates": uniq}


# ---------- فحص الأصول ----------
def iter_assets(roots):
    for r in roots:
        if not os.path.isdir(r):
            continue
        for base, _dirs, files in os.walk(r):
            for fn in files:
                if fn.lower().endswith(IMG_EXT):
                    yield os.path.join(base, fn)


def scan_assets(roots, plates):
    by_hash = {p["sha256"]: p for p in plates}
    raws = {bytes.fromhex(p["sha256"]): p for p in plates}
    matches = {p["sha256"]: [] for p in plates}
    scanned = 0
    c2pa = []
    for path in iter_assets(roots):
        scanned += 1
        try:
            with open(path, "rb") as f:
                b = f.read()
        except OSError:
            continue
        digest = hashlib.sha256(b).hexdigest()
        if digest in by_hash:                                   # ١) تطابق تام
            matches[digest].append({"file": path, "bytes": len(b), "how": "exact-sha256"})
            continue
        hit = False
        for h in HEX64.findall(b):                              # ٢أ) بصمة مكتوبة داخل الملف
            hs = h.decode().lower()
            if hs in by_hash:
                matches[hs].append({"file": path, "bytes": len(b), "how": "embedded-hex"})
                hit = True
        for raw_hash, p in raws.items():                        # ٢ب) بصمة خامة داخل بيانات وصفية
            if raw_hash in b:
                matches[p["sha256"]].append({"file": path, "bytes": len(b), "how": "embedded-raw"})
                hit = True
        low = b.lower()
        if b"jumbf" in low or b"c2pa" in low:
            c2pa.append({"file": path, "bytes": len(b), **_c2pa_strings(b)})
    return {"scanned": scanned, "matches": matches, "c2pa": c2pa}


def _c2pa_strings(b, window=6000):
    """استخراج نصي محدود من صندوق C2PA — للعرض لا للتحقق التشفيري."""
    i = b.lower().find(b"jumbf")
    seg = b[max(0, i - 16): i + window] if i >= 0 else b

    def first(pat, default=None):
        m = re.search(pat, seg)
        return m.group(1).decode("latin-1") if m else default

    gen = first(rb"(OpenAI Media Service)") or first(rb"(Anthropic Files[^\x00-\x1f]{0,20})")
    iss = first(rb"(OpenAI OpCo, LLC)") or first(rb"(Anthropic, PBC)")
    # dc:title موجود في الشهادة لكن استخراجه من CBOR غير موثوق (بايتات طول تسبقه)،
    # فلا نعرضه بدل عرض ضجيج. المولّد والجهة والخوارزمية تُقرأ بثبات.
    return {
        "generator": gen,
        "issuer": iss,
        "alg": first(rb"(sha256)"),
        "spec": first(rb"specVersion[\x00-\x1f]?(?:e)?([0-9.]+)"),
        "note": "استخراج نصي محدود، ليس تحققًا تشفيريًا",
    }


def to_markdown(rep):
    lines = ["# مطابقة لوحات مسك — تقرير آلي", ""]
    idx = rep["index"]
    if idx["plates"]:
        lines += ["**الفهرس:** %s · %s بايت · بصمته `%s` · %d لوحة" % (idx["path"], idx["bytes"], idx["sha256"], len(idx["plates"])), ""]
        lines += ["| اللوحة | بصمتها | ملفات مشتقة | كيف |", "|---|---|---|---|"]
        for p in idx["plates"]:
            ms = rep["matches"].get(p["sha256"], [])
            if ms:
                for m in ms:
                    lines.append("| %s | `%s…` | `%s` | %s |" % (p["name"], p["sha256"][:12], m["file"], m["how"]))
            else:
                lines.append("| %s | `%s…` | — | غير مطابقة |" % (p["name"], p["sha256"][:12]))
        unmatched = [p["name"] for p in idx["plates"] if not rep["matches"].get(p["sha256"])]
        lines += ["", "**لوحات بلا مطابقة: %d من %d** — لم تُخمَّن، ولم تُقارن بالشكل." % (len(unmatched), len(idx["plates"])), ""]
    else:
        lines += ["**بلا فهرس:** جرد فقط. لم يُمرَّر `INDEX.json`، فلا مطابقة ولا تخمين.", ""]
    lines += ["**أصول مفحوصة:** %d ملف صورة." % rep["scanned"], ""]
    if rep.get("c2pa"):
        lines += ["## أصول تحمل C2PA (جرد)", "", "| الملف | المولّد | الجهة | الخوارزمية |", "|---|---|---|---|"]
        for c in rep["c2pa"][:40]:
            lines.append("| `%s` | %s | %s | %s |" % (c["file"], c.get("generator") or "—", c.get("issuer") or "—", c.get("alg") or "—"))
    return "\n".join(lines) + "\n"


def main(argv=None):
    ap = argparse.ArgumentParser(description="مطابقة لوحات مسك الأم بأصول المستودع بلا تخمين")
    ap.add_argument("--index", help="مسار INDEX.json")
    ap.add_argument("--root", action="append", default=None, help="جذر للفحص (يتكرر)")
    ap.add_argument("--json", dest="json_out", help="ملف تقرير JSON")
    ap.add_argument("--md", dest="md_out", help="ملف تقرير Markdown")
    ap.add_argument("--c2pa-inventory", action="store_true", help="جرد الأصول التي تحمل C2PA بلا فهرس")
    a = ap.parse_args(argv)

    roots = a.root or DEFAULT_ROOTS
    if a.c2pa_inventory and not a.index:
        scan = scan_assets(roots, [])
        rep = {"index": {"path": "—", "bytes": 0, "sha256": "", "plates": []}, "matches": {}, "scanned": scan["scanned"], "c2pa": scan["c2pa"]}
    else:
        if not a.index:
            ap.error("مرّر --index أو --c2pa-inventory")
        idx = read_index(a.index)
        idx["path"] = a.index
        scan = scan_assets(roots, idx["plates"])
        rep = {"index": idx, "matches": scan["matches"], "scanned": scan["scanned"], "c2pa": scan["c2pa"]}

    matched = sum(1 for v in rep["matches"].values() if v)
    print("فهرس: %s · لوحات %d · مطابقة %d · أصول مفحوصة %d · منها %d بـC2PA" %
          (rep["index"]["path"], len(rep["index"]["plates"]), matched, rep["scanned"], len(rep["c2pa"])))
    for p in rep["index"]["plates"]:
        ms = rep["matches"].get(p["sha256"], [])
        print("  %-28s %s  %s" % (p["name"][:28], p["sha256"][:12] + "…", ("، ".join(m["file"] for m in ms) or "غير مطابقة")))
    if a.json_out:
        with open(a.json_out, "w", encoding="utf-8") as f:
            json.dump(rep, f, ensure_ascii=False, indent=1)
        print("كُتب", a.json_out)
    if a.md_out:
        with open(a.md_out, "w", encoding="utf-8") as f:
            f.write(to_markdown(rep))
        print("كُتب", a.md_out)
    return 0 if (matched or a.c2pa_inventory) else 2


if __name__ == "__main__":
    sys.exit(main())
