#!/usr/bin/env python3
"""اختبار أداة مطابقة لوحات مسك — ملفات وهمية في مجلد مؤقت، بلا شبكة وبلا أصول حقيقية.
التشغيل: python3 tools/mesk_plate_match/test_match.py"""
import hashlib, json, os, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
TOOL = os.path.join(HERE, "match.py")
passed = failed = 0


def ok(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
        print("  ok   " + name)
    else:
        failed += 1
        print("  FAIL " + name + (" — " + detail if detail else ""))


def run(args):
    return subprocess.run([sys.executable, TOOL] + args, capture_output=True, text=True)


def main():
    tmp = tempfile.mkdtemp(prefix="plate-match-")
    assets = os.path.join(tmp, "assets")
    os.makedirs(assets, exist_ok=True)

    # لوحة أ: تطابق تام (الملف نفسه)
    exact_bytes = b"PLATE-A-IMAGE-BYTES"
    open(os.path.join(assets, "a.png"), "wb").write(exact_bytes)
    plate_a = hashlib.sha256(exact_bytes).hexdigest()

    # لوحة ب: بصمتها مكتوبة داخل ملف آخر (إشارة صريحة)
    plate_b = hashlib.sha256(b"PLATE-B-ORIGINAL").hexdigest()
    open(os.path.join(assets, "b.webp"), "wb").write(b"RIFF....WEBP" + plate_b.encode() + b"rest")

    # لوحة ج: لا وجود لها
    plate_c = hashlib.sha256(b"PLATE-C-NOWHERE").hexdigest()

    # لوحة د: بصمة خامة ٣٢ بايت داخل بيانات وصفية
    plate_d = hashlib.sha256(b"PLATE-D-ORIGINAL").hexdigest()
    open(os.path.join(assets, "d.png"), "wb").write(b"\x89PNG" + bytes.fromhex(plate_d) + b"tail")

    idx = os.path.join(tmp, "INDEX.json")
    json.dump({"plates": [
        {"name": "لوحة أ", "sha256": plate_a},
        {"name": "لوحة ب", "sha256": plate_b},
        {"name": "لوحة ج", "sha256": plate_c},
        {"name": "لوحة د", "sha256": plate_d},
    ]}, open(idx, "w"), ensure_ascii=False)

    out = os.path.join(tmp, "rep.json")
    md = os.path.join(tmp, "rep.md")
    r = run(["--index", idx, "--root", assets, "--json", out, "--md", md])
    ok("الأداة تنتهي بنجاح عند وجود مطابقة", r.returncode == 0, r.stderr[-300:])
    rep = json.load(open(out))
    ok("عدد اللوحات المقروء ٤", len(rep["index"]["plates"]) == 4)
    ok("لوحة أ: تطابق تام", [m["how"] for m in rep["matches"][plate_a]] == ["exact-sha256"])
    ok("لوحة ب: إشارة صريحة ست عشرية", [m["how"] for m in rep["matches"][plate_b]] == ["embedded-hex"])
    ok("لوحة د: إشارة صريحة خامة", [m["how"] for m in rep["matches"][plate_d]] == ["embedded-raw"])
    ok("لوحة ج: بلا مطابقة ولا تخمين", rep["matches"][plate_c] == [])
    ok("التقرير النصي يذكر غير المطابقة", "غير مطابقة" in open(md).read())
    ok("لا يُنسب ملف لأكثر من لوحة بالخطأ", rep["matches"][plate_a][0]["file"].endswith("a.png"))

    # شكل ثانٍ للفهرس: خريطة اسم → بصمة
    idx2 = os.path.join(tmp, "INDEX2.json")
    json.dump({"mesk-sheets": {"plate-a.png": plate_a, "plate-c.png": plate_c}}, open(idx2, "w"))
    r2 = run(["--index", idx2, "--root", assets, "--json", os.path.join(tmp, "rep2.json")])
    rep2 = json.load(open(os.path.join(tmp, "rep2.json")))
    ok("شكل الخريطة يُقرأ", len(rep2["index"]["plates"]) == 2)
    ok("ويطابق أيضًا", len(rep2["matches"][plate_a]) == 1)

    # فهرس بلا بصمات: يرفض بوضوح ولا يخمّن
    idx3 = os.path.join(tmp, "INDEX3.json")
    json.dump({"plates": [{"name": "لوحة بلا بصمة"}]}, open(idx3, "w"))
    r3 = run(["--index", idx3, "--root", assets])
    ok("فهرس بلا بصمات يُرفض برسالة", r3.returncode != 0 and "لم أجد بصمات" in (r3.stdout + r3.stderr))

    # فهرس غير JSON
    idx4 = os.path.join(tmp, "INDEX4.json")
    open(idx4, "w").write("not json")
    r4 = run(["--index", idx4, "--root", assets])
    ok("ملف ليس JSON يُرفض برسالة", r4.returncode != 0 and "ليس JSON" in (r4.stdout + r4.stderr))

    # جرد C2PA بلا فهرس
    open(os.path.join(assets, "c2pa.png"), "wb").write(b"\x89PNGjumbfc2pa.claim.v2OpenAI Media Service")
    r5 = run(["--c2pa-inventory", "--root", assets, "--json", os.path.join(tmp, "rep5.json")])
    rep5 = json.load(open(os.path.join(tmp, "rep5.json")))
    ok("جرد C2PA يعمل بلا فهرس", r5.returncode == 0 and len(rep5["c2pa"]) == 1, r5.stderr[-200:])
    ok("ويستخرج المولّد نصيًا", "OpenAI" in (rep5["c2pa"][0].get("generator") or ""))

    print("\nالنتيجة: %d ناجح · %d فاشل" % (passed, failed))
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
