# ملحق Instinct — حسم تعارضات وبند ١٣

## ١) التفاح: Poly Haven لا ambientCG
نُزّل مرشحان وقورنا: ambientCG 3DApple002
https://ambientcg.com/view?id=3DApple002 رُفض بصريًا (باهت مبقع)،
وPoly Haven Food Apple 01 https://polyhaven.com/a/food_apple_01
قُبل. الدليل المربوط: سكربت prep_textures.py (بصمة
90d8c98cfa2072aa7aed7afd30175340c2bf395f39360ca3aba7ece9ef8f190f)
يفتح حرفيًا polyhaven_food_apple_01_2k/textures/food_apple_01_diff_2k.jpg
لإعادة تلوين الأخضر، وتنزيلات المصدر ببصمات في
research-assets/downloads/SHA256SUMS.txt، وسجل artpass يسمي المصدر
والترخيص CC0. مشتقا الحزمة أحمر 1070c972… وأخضر 3e2cd8ad….
نصا الترخيص المحفوظان ببصمتيهما: cc0-1.0_deed.html ‏4b4d86b4…،
polyhaven_license_page.html ‏eb743810…، ambientcg_license_page.html
‏86d690c1… (لمرشح مرفوض وخشب Planks021)، cc-by-4.0_deed.html
‏51184d12… (Vinish مقارنة فقط، خارج الإنتاج).

## ٢) برتقال: خامات إجرائية بلا مصدر خارجي
السكربت نفسه أعلاه، قسم «برتقال إجرائي» أسطر ١١٠–١٤٤: بذرة
random.Random(7)، خريطة ارتفاع 1024² بتموج جيبي و٢٦٬٠٠٠ مسام،
منها لون orange_peel_color.jpg وخشونة orange_peel_rough.jpg
وNormal ‏orange_peel_normal.png حسابيًا. لا صورة مدخلة في هذا
القسم إطلاقًا؛ مصدر الخامات رياضيات السكربت وحده. مشتق GLB
5a4d00fc…. هندسة البرتقالة نفسها داخلية بسجل artpass.

## ٣) الرف: الأصل والمشتقات
الأصل البنائي: shelf-artpass-C-game-full.glb بصمة 695bb06d…
(وفارغه a0a9300c…، وعاليه c91368e1…) من build_direction.py
بصمة 769f82f9…. مشتقات أداء: C-lod1-webp.glb ‏41c00fcd… ثم
C-lod1-webp-meshopt.glb ‏36e812ef… (٤٨١٬٤٨٠ بايت) وهي نسخة
v5 meshopt نفسها بايتًا. نسخة تشغيل الحزمة shelf-H-lod1-webp.glb
‏c0535fd3… (٦١٥٬٩٢٠) مشتقة WebP أخرى من العائلة نفسها في v5،
ليست الأصل ولا مطابقة C-lod1-webp؛ سلسلة تحويلها الدقيقة غير
موثقة بسكربت، لذا بند ٨ يبقى مفتوحًا جزئيًا رغم حسم الأصل.

## ٤) الأصول الداخلية الخمسة (بنود ١٠–١٣)
تنبيه صدق: السجل الأصلي لم يسمِّ الخمسة فرديًا؛ وصفها «نور/LOD/
عباءة» فقط. المرشحات الفعلية في v36 (آخر إصدار كامل) هي:
١ noor-v36.glb — madina-market-corner-v36/noor-v36/assets/ —
  ٦٬٥٩٨٬٧٠٨ بايت — 2f03c271… — بناء Blender إجرائي من مراجع
  HERO-001، طول ١٣٠سم، Rig وSkinning وحركات.
٢ noor-v36-lod1.glb — المسار نفسه — ٤٬٧٠٢٬٦٢٨ — ebe64d10… —
  تخفيض LOD من الأول.
٣ noor-v36-lod2.glb — ٤٬٣٥٨٬٨٧٦ — a675fc7f… — LOD أبعد.
٤ noor-cape-accessory.glb — ١٥٤٬٦٩٢ — 1ce49255… — عباءة ذهبية
  ملحق مستقل مخفي، لا تسوق عادي.
٥ noor-v36-parts.blend — ٤٬٩٢١٬٥٢٥ — ba8b8044… — مصدر أجزاء
  قابل تعديل (أو noor-v36.blend مصدر كامل؛ السجل لا يحسم أيهما
  عُدّ خامسًا، وإفادة المالك تحسم).
صور تعريف: noor-v36/images/render-front.png بصمة 23d54ca9…
وrender-back/side/three-quarter.png في المجلد نفسه.
طريقة الإنشاء: نمذجة إجرائية Blender بسلسلة v9–v36 من مراجع
HERO-001 الأصلية، Blockout-plus دون مرجع N02، لا مجسم خارجي
معلن في سجلات البناء. المطلوب من المالك: تأكيد أن هذه الخمسة هي
المقصودة، وملكية HERO-001، ومؤلفوها، وبيان حقوق وقيود نشر.

## سجل مركزي
هذا الملحق وتقرير الحقوق والفهرس هم سجل مدينة الأرقام المرجعي؛
يُنسخ إلى السجل المركزي كما هو ببصماته دون إعادة مراجعة، وأي
تحديث لاحق يضاف نسخة مؤرخة لا يعدل هذه.
