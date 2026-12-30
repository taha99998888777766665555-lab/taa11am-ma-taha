# ENGINE-REGISTRY — المحرّكات ومداخلها

القاعدة: المحرّك وحدة قابلة للتشغيل وحدها داخل `bayt-games/` أو مجلد قسم. لا يُعدَّل محرّك من داخل محرّك آخر.

## 1) محرّكات بيت الحروف

| المحرّك | المسار | المدخل | التقنية | الحالة |
|---|---|---|---|---|
| المركز | `bayt-games/` | `index.html` + `hub.js` + `hub.css` | DOM | يعمل |
| الحديقة | `bayt-games/garden/` | `engine.bundle.js` | حزمة مبنية | يعمل |
| الجزر | `bayt-games/islands/` | `engine.bundle.js` | حزمة مبنية | يعمل |
| مسك | `bayt-games/mesk/` | `engine.bundle.js` + `r17c-drawing.mjs` | حزمة مبنية | يعمل؛ عيّنة القياس الصغرى معلَّقة (T-03) |
| الأسد | `bayt-games/lion/` | `bundle.js` | حزمة مبنية | يعمل |
| العجلة | `bayt-games/wheel/` | `engine.js` | وحدات: `input.js`, `sfx.js`, `teacher.js`, `hublog.js` | يعمل |
| عالم الحيوان | `bayt-games/animal-world/` | `world.js` | DOM/canvas | يعمل |

ملاحظة: الحزم المبنية (`*.bundle.js`, `bundle.js`) لا تُعدَّل يدويًا إلا بقرار؛ مصدرها مسار التطوير الأصلي، وتعديلها داخل هذا المستودع يعني فقد الأصل.

## 2) مكتبات شخصية المعلّم — `bayt-games/libs/`

| الحزمة | الملفات | المدخل |
|---|---|---|
| `teacher-mascot-formal` | ١٨٠ | `engine/mascot.js`, `engine/hint.js`, `engine/scene-adapter.js` |
| `teacher-mascot-formal-adapter` | ١٣٣ | نفس البنية (طبقة توافق) |
| `teacher-mascot-letters` | ٢٤٤ | نفس البنية + `bagstore.experimental.js`, `bagstore_mount.experimental.js`, `layered_teacher.js` |
| `bayt-shared` | ٩١ | `harness/hands_swap.mjs` وأدوات مشتركة |

`bagstore.experimental.js` يخصّ حقيبة الشخصية، ونموذجه مختلف عن حالة العناصر في عالم مسك؛ لا يُستبدل أحدهما بالآخر.

## 3) محرّكات الأقسام المستقلة

| القسم | المسار | التقنية | ملاحظة |
|---|---|---|---|
| عدّ الفارس | `knight-counting/` | three.js (`js/three.module.js`, `GLTFLoader`, `OrbitControls`) | كاش مستقل `taha-knight-game-v3` |
| بيت الكلمات | `beit-al-kalimat/` | DOM + IndexedDB (`wsb-image-packs`) | `IMAGE-RIGHTS.md` داخل المجلد |
| قافز المنصات | `qafiz-platformer/` | حزم مبنية + `scripts/gen-qafiz-assets.js` | كاش مستقل `taha-qafiz-game-v1` |
| تتبّع الحروف | `reading-letters-trial/` | `src/reading-drive.js`, `reading-painters.js` | تجربة |
| سباق القراءة | `reading-race/`, `reading-race-data/` | DOM | — |
| أبطال الجمع | `addition-heroes/` | DOM | — |
| كتب التمارين | `wbk2/3/4.js` + `-data.js` | DOM | داخل `script.js` |

## 4) قواعد التعديل

1. لا تعديل على حزمة مبنية بلا مصدرها.
2. تغيير ملف داخل مجلد مخزون ⇒ رفع رقم كاشه في `service-worker.js` (بوابة نشر).
3. كل محرّك يُختبر وحدَه أولًا، ثم من المركز، ثم من التطبيق.
