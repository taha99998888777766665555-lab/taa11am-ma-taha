# سجل نسب مسك — `MSK-01-LINEAGE.csv` (٢١٩ ملفًا)

`taa11am-ma-taha` · `dev/rights-ledger` · ٣١ ديسمبر ٢٠٢٦ · العامل ٦ · بقرار الرئيس ٢٣:٣٠

## لماذا هذا الملف

`mesk-sheets/INDEX.json` غير موجود في أي فرع من المستودع ولا في الأرشيف ولا في مرفقاته (بحث العامل ٤ على ٧٥ رأسًا)، والفهرس `Bayt_Attestations_Index_2h.csv` يشير إليه ببصمة `16a19338…` — أي أن السجل يشير إلى ملف غير موجود. فالحقل الأم في هذا السجل **يبقى فارغًا** ولا يُخترع، والتوثيق يمضي بالبديل المعتمد: **اسم الملف وبصمته ووصف اللوحة**.

## ما فيه — ٢١٩ ملفًا، كلها بصمات مقيسة

| المجلد | الملفات | ملاحظة النسب |
|---|---|---|
| `mesk_trial` | ١١١ | ٩٣ منها لها مستطيل قص موثق في `manifest.json` (`source_crop` و`trim`)، و١٨ بلا إدخال |
| `mesk_trial_recut` | ٧٠ | مشتق داخل العائلة |
| `mesk_trial_shirt_carry` | ١٦ | مسجل سابقًا `AST-TCH-TR-036` |
| `mesk_trial_wardrobe_generated` | ١٠ | مولّد بأداة المنصة |
| `mesk_trial_backgrounds_nocurtain` | ٧ | مولّد بأداة المنصة |
| `mesk_trial_ladder` | ٤ | مجمّع من أجزاء |
| `mesk_trial_recut_clean` | ١ | `PROVENANCE.json` كامل |

**الأعمدة:** `file_id` · `path` · `folder` · `class` · `sha256` · `bytes` · `width`/`height` من ترويسة PNG · `source_crop` · `trim` · `parent_sheet_description` · `parent_sha256` (فارغ بقرار) · `lineage_status` · `approval_ref` · `approved_publication=false` · `note`.

## كيف يُكمل

أداة المطابقة عند العامل ٤ تملأ `parent_sha256` و`parent_sheet_description` حين يصل `INDEX.json`، صفًّا صفًّا بمفتاح `file_id`، بلا إعادة توليد. ومستطيلات القص الـ٩٣ تُستخدم للتحقق: كل قص يجب أن يقع داخل حدود لوحته المعلنة.

## ما لا يقوله هذا الملف

لا يقول إن الملفات معتمدة للنشر — `approved_publication=false` في كل صف. ولا يدّعي معرفة اللوحة الأم: يصف الصنف فقط. ولا يغطي غير مسك؛ العنب و`checkout-lab` وDF-26..29 خارج هذا السجل بحكمها المستقل.
