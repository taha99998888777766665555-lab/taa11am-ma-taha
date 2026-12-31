# ملحق أخير إغلاق حقوق مدينة الأرقام — ٣١ ديسمبر ٢٠٢٦
مرتبط بحزمة madina-2026-12-29-full.zip بصمة 15d8564977f017f6e98c2892af531578156fb70c6470fbccc5fbdfa9d7623cfa
وبسجل madina-rights-closure-2026-12-31. لا تعديل/إعادة إنشاء أصل، لا نشر.
DO-NOT-PUBLISH باقٍ حتى إغلاق ٨ و١٠–١٣ وإفادة مالك واعتماد نشر.

## ١ التفاح — حسم التعارض
سجل الحقوق القديم صنف المصدر مجهولًا، وسجل artpass ذكر CC0. الحسم بالأدلة
لا بتشابه أسماء: سكربت evidence/prep_textures.py بصمته
90d8c98cfa2072aa7aed7afd30175340c2bf395f39360ca3aba7ece9ef8f190f
يفتح حرفيًا (سطرا ٧٨ و١٠٧) polyhaven_food_apple_01_2k/textures/food_apple_01_diff_2k.jpg
لإعادة تلوين الأخضر، وتنزيلات المصدر موثقة في
evidence/downloads-hashes-excerpt.txt من downloads/SHA256SUMS.txt.
المصدر: Poly Haven Food Apple 01 https://polyhaven.com/a/food_apple_01
الترخيص CC0 1.0 https://creativecommons.org/publicdomain/zero/1.0/
وصفحة https://polyhaven.com/license . مرشح ambientCG 3DApple002
https://ambientcg.com/view?id=3DApple002 نُزّل ورُفض بصريًا ولم يدخل مشتقًا.
مشتقا الحزمة: أحمر 1070c9724e919b80cc15441f6debb8edbcd5cbb768a2e37fe2010fd8023f5b67
أخضر 3e2cd8ad397713cd2a50b131d9f17dc8e4d92d36a1e9468fe99d76e746ff000f
تصنيف «مجهول» في السجل القديم يُستبدل بهذا الحسم في السجل المركزي.

## ٢ البرتقال — سكربت مرفق وسجل إنشاء داخلي
evidence/prep_textures.py نفسه مرفق ببصمته أعلاه. قسم برتقال إجرائي
أسطر ١١٠–١٤٤: بذرة random.Random(7)، ارتفاع 1024² و٢٦٬٠٠٠ مسام،
لون/خشونة/Normal حسابيًا، بلا أي صورة مدخلة في القسم. خامات داخلية
إجرائية خالصة، لا مصدر خارجي. مشتق orange-LOD1.glb بصمته
5a4d00fc298f8a4676626c574c7b1fda76cacade4207afdfabb0c022c226e3b1

## ٣ الرف Meshopt وخامتا الخشب
evidence/shelf-C-lod1-webp-meshopt-481480.glb موجود فعلًا: ٤٨١٬٤٨٠ بايت،
بصمته 36e812eff00888d679fde96771618f3d96fad3e7822b72b04c083e5e86ca6580
مصدره madina-3d-lab-artpass/perf/assets/C-lod1-webp-meshopt.glb، وهو نسخة
v5 meshopt نفسها بايتًا، للمقارنة مع نسخة تشغيل الحزمة c0535fd3… (٦١٥٬٩٢٠).
الأصل البنائي shelf-artpass-C-game-full.glb ‏695bb06d… من build_direction.py.
خامتا خشب CC0: ambientCG Planks021 https://ambientcg.com/view?id=Planks021
وPoly Haven kitchen_wood https://polyhaven.com/a/kitchen_wood
ترخيص CC0 1.0 الرابط أعلاه، وتنزيلاتهما في مقتطف البصمات المرفق.
يبقى بند ٨ مفتوحًا جزئيًا: ربط الخامات الـ١١ المضمنة فرديًا وسلسلة تحويل
نسخة التشغيل غير موثقة بسكربت؛ إرفاق Meshopt للمقارنة لا يغلقه وحده.

## ٤ لوحة الأصول الداخلية الخمسة بند ١٣
board/internal-assets-board.png مركبة من رندرات موجودة فقط
(render-front/three-quarter/side/back) بلا توليد أو تعديل أصل.
المسار: madina-market-corner-v36/noor-v36/assets/
١ noor-v36.glb ‏٦٬٥٩٨٬٧٠٨ بايت 2f03c271fa2967f34f39ad36e5f19876c103a1476dc87cd1692d3c59d75c36b6
  نمذجة Blender إجرائية v9–v36 من مراجع HERO-001، طول ١٣٠سم، Rig وحركات.
٢ noor-v36-lod1.glb ‏٤٬٧٠٢٬٦٢٨ ebe64d106eba16ef626b64b50c6373a7b08b574044e8dd6a9c54100432782467 تخفيض LOD.
٣ noor-v36-lod2.glb ‏٤٬٣٥٨٬٨٧٦ a675fc7f634f28f2a8e465d40e5552419f073ad63735d32759578000ba834e79 LOD أبعد.
٤ noor-cape-accessory.glb ‏١٥٤٬٦٩٢ 1ce49255f50459e5cd039e900e926fab5e287c3f473ffaa66c1da9fa31dd3fe2 عباءة ذهبية ملحق مستقل.
٥ noor-v36-parts.blend ‏٤٬٩٢١٬٥٢٥ ba8b80440f54e235082be3c3db84a32d308084fcd01b0186123712448528c1c2 مصدر أجزاء قابل تعديل.
تنبيه: السجل الأصلي لم يسمِّ الخمسة فرديًا، والخامس غير محسوم بين
parts.blend والمصدر الكامل noor-v36.blend؛ إفادة المالك تحسم المقصود
والملكية والمؤلفين وبيان الحقوق وقيود النشر. بنود ١٠–١٣ تبقى مفتوحة
حتى إفادته، ولا ادعاء إغلاقها بهذه اللوحة.

## عناصر غير موجودة/غير محسومة بصدق
لا سلسلة تحويل موثقة لنسخة تشغيل الرف، ولا ربط فردي لخاماته الـ١١،
ولا تسمية سجلية قاطعة للخمسة. لم يُخمّن شيء ولم يُعد إنشاء أصل.
