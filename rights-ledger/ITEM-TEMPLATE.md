# نموذج البند الموحد — السجل المركزي للحقوق

بند واحد = صف واحد. يعمل للأصناف الخمسة (أصول، أصوات، تصميمات، محركات، مكتبات خارجية) بلا تغيير في البنية.

## الحقول

| # | الحقل | ما يُكتب فيه | إلزامي |
|---|---|---|---|
| ١ | `id` | معرّف فريد داخل صنفه: `AUD-…`، `AST-…`، `DES-…`، `ENG-…`، `LIB-…` | نعم |
| ٢ | `category` | أحد الخمسة حرفيًا | نعم |
| ٣ | `project` | المشروع: `bayt-alhuruf`، `taa11am-ma-taha`، `bayt-games`، غيرها | نعم |
| ٤ | `path_or_ref` | المسار في المستودع، أو مرجع خارجي (رابط/اسم حزمة) | نعم |
| ٥ | `branch` | الفرع الذي قيس منه، أو `—` للمرجع الخارجي | نعم |
| ٦ | `commit` | الالتزام المقيس (١٢ خانة على الأقل) | نعم |
| ٧ | `kind` | نوع الملف: صورة/إطار/تسجيل/سكربت/وثيقة/حزمة | نعم |
| ٨ | `rights_class` | صنف الحقوق: مولّد داخليًا بسكربت · عمل داخلي · شخصية معتمدة · قديمة مولدة مجمدة · طرف ثالث مرخّص · مجهول معزول | نعم |
| ٩ | `source` | من أين جاء: السكربت المولّد، التسجيل الأصلي، المستودع، المورّد | نعم |
| ١٠ | `owner` | مالك الحق: المالك/المشروع/المورّد. `غير محدد` إن لم يُعرف | نعم |
| ١١ | `rights_basis` | سند الحق: عقد، ترخيص، إنتاج داخلي، قرار مالك برقم رسالة | نعم |
| ١٢ | `licence` | الترخيص كما هو مكتوب في مصدره، لا كما نتمناه | نعم |
| ١٣ | `usage_limits` | ما يُسمح باستخدامه فيه (تعليمي، عرض، حزمة، واجهة) | نعم |
| ١٤ | `modification_limits` | هل يجوز التعديل؟ وما حدّه؟ (لا تعديل، تعديل بإخطار، تعديل حر) | نعم |
| ١٥ | `publication_limits` | أين يُنشر: حمولة، فرع تطوير، عرض خاص، لا نشر | نعم |
| ١٦ | `sha256` | بصمة المحتوى. تُقاس من البايتات | نعم |
| ١٧ | `bytes` | الحجم بالبايت | نعم |
| ١٨ | `measurement_source` | كيف قيست البصمة: قراءة مباشرة، blob عبر API، من بيان الحزمة | نعم |
| ١٩ | `approval_state` | معتمد / غير معتمد / معزول / مغلق، مع سبب قصير | نعم |
| ٢٠ | `in_payload` | نعم/لا: هل هو في الحمولة المنشورة الآن | نعم |
| ٢١ | `dup_of` | معرّف بند آخر بنفس البصمة، أو فراغ | لا |
| ٢٢ | `note` | أي فرق أو قيد أو سبب لا يسعه حقل آخر | لا |

## رأس CSV جاهز للنسخ

```
id,category,project,path_or_ref,branch,commit,kind,rights_class,source,owner,rights_basis,licence,usage_limits,modification_limits,publication_limits,sha256,bytes,measurement_source,approval_state,in_payload,dup_of,note
```

## مثال مملوء (بند حقيقي من السجل)

```
LH-01,أصول,bayt-alhuruf,docs/design/learning-house-restore/rooms/main_night_v7/,dev/learning-house-restore,b1b4fc3e680c,غرفة بطبقات,مولّد داخليًا بسكربت,scripts/main_night.py (بصمته في LH_GENERATOR_SCRIPTS.csv),مالك المشروع,إنتاج داخلي بسكربت pycairo + Pillow,عمل داخلي للمشروع — لا طرف ثالث,دراسة تصميم قابلة للتحرير داخل فرع تطوير,لا تعديل على الأصول القائمة؛ التعديل يكون على نسخة,لا نشر قبل مراجعة بشرية للناتج,69bb1eb4795cfcb0a22c0b16dfb9129cdae8d0663b6fb6d5daf699a431251b35,254903,sha256 على محتوى blob من GitHub API + بصمة مجموعة,غير معتمد — يحتاج مراجعة بشرية,لا,,الطبقات داخل حزمة originals لا في المستودع
```

## قاعدتان عند الملء

- **«غير محدد» ليست فراغًا:** هي سؤال مؤجَّل. تُجمع أسئلة المالك في دفعة واحدة، ولا يُسأل عن بند بصمته متحققة وسنده واضح.
- **البصمة تحكم لا الاسم:** اسم الملف قد يكذب (نسخة، بديل، نسخة معدّلة)؛ البصمة لا.

## خريطة الحقول الجديدة على الملفات القائمة

| الملف | الحقول الناقصة ليطابق النموذج |
|---|---|
| `AUDIO_RIGHTS_LEDGER_BAYT_1598.csv` | `category`, `owner`, `rights_basis`, `modification_limits`, `publication_limits` |
| `Bayt_UI_Night_Branches.csv` | `category`, `owner`, `rights_basis`, `modification_limits`, `publication_limits` |
| `Bayt_Night_Assets_20261230_9.csv` | `category`, `rights_basis`, `modification_limits`, `publication_limits` |
| `LH_GENERATED_CLASS_17.csv` | `category`, `owner`, `rights_basis`, `usage_limits`, `modification_limits`, `publication_limits` |
| `LH_GENERATOR_SCRIPTS.csv` | `category`, `owner`, `rights_basis`, `usage_limits`, `modification_limits`, `publication_limits` |

هذه الفجوات مسجّلة لا مرقّعة: الصفوف القائمة تبقى كما قيست، والبنود الجديدة تُكتب بالنموذج الكامل.
