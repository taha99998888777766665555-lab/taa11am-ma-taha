#!/bin/sh
# مشغّل حارس أزواج الكلمة والحرف في «ألوان الحروف».
# يبني الشجرة المشحونة (integration/taallam-games/source) ثم يشغّل اختبار الحارس على البناء الناتج نفسه.
# الاستخدام:  ./tests/run_colour_guard.sh [مجلد-البناء]
# الخروج: 0 = الحارس ناجح، 1 = فشل (يُطبع JSON النتيجة كاملًا في الحالتين).
set -e
OUT="${1:-/tmp/colour-guard-build}"
cd "$(dirname "$0")/.."
./tests/ship_build.sh "$OUT" >/dev/null
HUBROOT="$OUT" node tests/hub.js "$(cat tests/ship_colour_pair_guard.body.js)" colour_guard 2>/dev/null | tail -1 > /tmp/colour_guard_result.json
cat /tmp/colour_guard_result.json
grep -q '"ok":true' /tmp/colour_guard_result.json
