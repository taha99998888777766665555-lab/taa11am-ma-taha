#!/bin/sh
# Build the SHIPPED variant of Bayt al-huruf (integration/taallam-games/source) into a folder the test harness can serve.
# The app that ships is esbuild of integration/taallam-games/source/src/hub/hub.js (see build/taallam_full_app.py,
# recipes: app/bayt-games/hub.js <- src/hub/hub.js). The repo's dist/ is built from src/, which is a DIFFERENT, older
# tree: tests run against dist/ never touch the code the owner plays. This script closes that gap.
#   ./tests/ship_build.sh /tmp/shipdist
#   HUBROOT=/tmp/shipdist node tests/hub.js "$(cat tests/ship_colour_fanus.body.js)" ship_colour_fanus
set -e
OUT=${1:-/tmp/shipdist}
cd "$(dirname "$0")/.."
mkdir -p "$OUT"
BUILD=$(git rev-parse --short HEAD 2>/dev/null || echo dev)
if [ -n "$(git status --porcelain --untracked-files=no -- integration/taallam-games/source src 2>/dev/null)" ]; then BUILD="$BUILD-dirty"; fi
npx esbuild integration/taallam-games/source/src/hub/hub.js --bundle --minify --target=es2020 --define:__BUILD__="\"$BUILD\"" --outfile="$OUT/hub.js"
cp src/hub.html "$OUT/index.html"
cp src/hub.css "$OUT/hub.css"
rm -rf "$OUT/assets"; cp -r assets "$OUT/assets"
cp dist/assets/data/letters.json "$OUT/assets/data/letters.json" 2>/dev/null || true
# data files the shipped hub asks for and that dist/ does not carry
mkdir -p "$OUT/data"
for f in letter_name_audio.json world_routes.json; do [ -f "integration/taallam-games/runtime/app/data/$f" ] && cp "integration/taallam-games/runtime/app/data/$f" "$OUT/data/"; done
mkdir -p "$OUT/assets/data" "$OUT/assets/ui"
cp integration/taallam-games/runtime/app/assets/data/*.json "$OUT/assets/data/" 2>/dev/null || true
cp integration/taallam-games/runtime/app/assets/ui/*.svg "$OUT/assets/ui/" 2>/dev/null || true
echo "shipped variant built at $OUT"
