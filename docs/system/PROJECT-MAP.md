# PROJECT-MAP — خريطة المستودع

الأرقام من شجرة `main` عند `a7e8450` (٣٦٩٣ ملفًا في الشجرة غير المتفرعة). الغرض: أن يعرف العامل مكان الشيء قبل أن يبحث.

## 1) الجذر

| الملف | الوصف |
|---|---|
| `index.html` | نقطة الدخول الوحيدة للتطبيق |
| `script.js` (١٫٩ م.ب) | التطبيق كله: الأقسام، الأنشطة، لوحة المعلم، `StudentData`، سجل المكافآت |
| `style.css`, `numact.css`, `numhub.css` | الأنماط |
| `nav.js`, `ui2.js`, `ui2.css` | التنقل والواجهة المشتركة |
| `wbk2/3/4.js`, `-data.js`, `.css` | كتب التمارين وبياناتها |
| `service-worker.js`, `pwa-install.js`, `manifest.json` | العمل دون اتصال والتثبيت |
| `knight-app.js`, `knight-assets.js`, `qafiz-app.js`, `qafiz-assets.js`, `bk-app.js`, `heroes-app.js` | جسور الأقسام المدمجة |
| `submarine.js/.css`, `bayt-section-trial.js/.css` | تجارب أقسام |
| `404.html`, `credits.html`, `audio-diag.html`, `l4-audio-check.html` | صفحات مساندة وأدوات فحص صوت |
| `_headers`, `_redirects` | إعداد الاستضافة (حساس) |
| `PROJECT_RULES.md`, `CLAUDE.md`, `AUDIO_CHANGELOG.md`, `SUBTRACTION_WORD_PROBLEMS_NOTES.md`, `THIRD-PARTY-NOTICES.txt` | وثائق ملزمة وحقوق |

## 2) محرّكات الألعاب — `bayt-games/`

| المسار | الوصف |
|---|---|
| `index.html`, `hub.js`, `hub.css` | مركز الألعاب |
| `garden/` | الحديقة — `engine.bundle.js` |
| `islands/` | الجزر — `engine.bundle.js` |
| `mesk/` | مسك — `engine.bundle.js` + `r17c-drawing.mjs` |
| `lion/` | الأسد — `bundle.js` |
| `wheel/` | العجلة — `engine.js`, `input.js`, `sfx.js`, `teacher.js`, `hublog.js` |
| `animal-world/` | عالم الحيوان — `world.js` |
| `libs/` (٦٤٨) | شخصية المعلّم والمكتبات المشتركة — التفصيل في `ENGINE-REGISTRY.md` |
| `assets/` (١٦٩٩) | أصول الألعاب: صور، إيموجي (Twemoji)، خطوط، مقاطع |
| `data/` (٧) | بيانات الألعاب |
| `docs/review_v7/` | ملفات `MESK_TRIAL_PLACEMENTS_*.json` (مراجعة v7 — بيانات قرار، لا تُحذف) |
| `src/core/blocked_audio.js` | حجب الصوت |

## 3) الأقسام المستقلة

| المسار | الوصف |
|---|---|
| `knight-counting/` (١١٤) | عدّ ثلاثي الأبعاد: `js/three.module.js`, `GLTFLoader`, `OrbitControls` |
| `beit-al-kalimat/` (٩٣) | بيت الكلمات + `IMAGE-RIGHTS.md` + تراخيصه + حزم صور في IndexedDB (`wsb-image-packs`) |
| `qafiz-platformer/` (٤١) | لعبة منصات (حِزم مبنية) + `qafiz-integration-notes/` |
| `reading-letters-trial/` | تجربة تتبّع الحروف (`src/reading-drive.js`, `reading-painters.js`) |
| `reading-race/`, `reading-race-data/` | سباق القراءة وبياناته |
| `addition-heroes/` | أبطال الجمع |
| `assets/` (٩٥٨) | أصول التطبيق الأساسية |
| `source-audio/`, `sound/` | مصادر صوتية وأصوات |
| `icons/`, `licenses/` | أيقونات التثبيت ونصوص التراخيص |
| `scripts/gen-qafiz-assets.js` | مولّد أصول قافز |

## 4) ما لا يُلمس

- `CLAUDE.md` ومسارات Claude/Muse.
- أي أصل أو تسجيل أو شخصية معتمدة (قفل/بصمة).
- `_headers`, `_redirects`, `service-worker.js` (بوابة نشر).
- `bayt-games/docs/review_v7/` (بيانات قرار).
