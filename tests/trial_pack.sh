#!/bin/sh
# حزمة تجريبية لجهاز المالك: كل ملف يحمل بصمة البناء في اسمه، فلا يخدمها كاش قديم.
# السبب المقيس: service worker تطبيق taa11am-ma-taha يستعمل Cache First لكل طلب من نفس الأصل،
# ونطاقه /taa11am-ma-taha/ يغطي bayt-games — فأي hub.js بنفس الاسم يُخدم من الكاش القديم.
#   ./tests/trial_pack.sh /tmp/trial-out
set -e
OUT=${1:-/tmp/trial-out}
cd "$(dirname "$0")/.."
./tests/ship_build.sh "$OUT"
BUILD=$(git rev-parse --short HEAD 2>/dev/null || echo dev)
if [ -n "$(git status --porcelain --untracked-files=no -- integration/taallam-games/source src 2>/dev/null)" ]; then BUILD="$BUILD-dirty"; fi
mv "$OUT/hub.js" "$OUT/hub-$BUILD.js"
mv "$OUT/hub.css" "$OUT/hub-$BUILD.css"
cat > "$OUT/index.html" <<HTML
<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><meta http-equiv="Cache-Control" content="no-store"><meta http-equiv="Pragma" content="no-cache"><title>بيت الحروف — نسخة تجريبية $BUILD</title>
<link rel="stylesheet" href="hub-$BUILD.css?v=$BUILD"></head><body><div id="rot">أدر الجهاز أفقيًا</div><div id="stage"><div id="view"></div></div><script src="hub-$BUILD.js?v=$BUILD"></script></body></html>
HTML
# نسخة ثانية باسم موسوم: تُوضع بجانب index.html الحيّ في مجلد التطبيق دون أن تلمسه
cp "$OUT/index.html" "$OUT/trial-$BUILD.html"
echo "trial pack: $OUT (build $BUILD) — الصفحة الموسومة trial-$BUILD.html"
