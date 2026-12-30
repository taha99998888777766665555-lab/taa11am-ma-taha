# CHANGELOG — سجل التغيير (من ٢٠٢٦-١٢-٣٠)

السجل التاريخي للتطبيق قبل هذا التاريخ موزّع على `AUDIO_CHANGELOG.md` (الصوت) وسجلات المشروع السابقة. هذا الملف يبدأ الآن ويسجّل تغييرات المستودع، لا كل تغيير داخلي في التطبيق.

الصيغة: تاريخ — فرع — ما تغيّر — لماذا — الدليل.

---

## 2026-12-30 — `dev/docs-system`

**أُضيف:**
- `README.md` في الجذر: دليل المستودع ونقطة البداية لعامل جديد.
- `docs/system/` بأربعة عشر مستندًا: AGENTS-WORKFLOW، PROJECT-MAP، ARCHITECTURE، WORKER-REGISTRY، TASK-BOARD، DECISION-LOG، HANDOFF، ENGINE-REGISTRY، ASSET-REGISTRY، RIGHTS-LEDGER، TEST-REGISTRY، CHANGELOG، KNOWN-ISSUES، RECOVERY-GUIDE (مع README = خمسة عشر ملفًا).

**لماذا:** طلب المالك: أن يبدأ العامل الجديد من المستودع وحده دون قراءة شهور محادثات؛ وتثبيت ترقيم العمال (١٢ عاملًا، ١–٧ أُعيد توزيعها مرتين) وعدم ثباته صراحةً.

**ما لم يتغيّر:** لا سطر في `script.js` ولا في `service-worker.js` ولا `_headers` ولا `_redirects`؛ ولا حذف أصل؛ ولا تعديل على `PROJECT_RULES.md` أو `CLAUDE.md` أو `AUDIO_CHANGELOG.md` أو `THIRD-PARTY-NOTICES.txt`.

**الدليل:** هذا الـcommit؛ `git diff --stat main...dev/docs-system` يُظهر ملفات جديدة فقط.

## 2026-12-30 — `dev/eventlog-idb`

**أُضيف:** ترحيل سجل المحاولات `taha_event_log` إلى IndexedDB بنمط سجل المكافآت، مع جدول تحويل وبذر مرة واحدة، ومرآة متزامنة للقارئات، ومجموعة اختبار اصطناعية.

**لماذا:** السقف ٥٠٠ حدث في `localStorage` يُسقط الأقدم، والفشل يُبتلع بصمت.

**الدليل:** `cb6e0a0`؛ `node tests/eventlog-idb/test.cjs` ⇒ `cases=17 passed=17 failed=0` (بيانات اصطناعية، تخزين وهمي). `script.js` +٤٥/−١ سطرًا فقط، و`index.html` سطر واحد. فحص `browser.html` على IndexedDB حقيقي **لم يُشغَّل بعد**.

**الحالة:** فرع فقط. **لا تفعيل ولا دمج قبل موافقة المالك على بنية التخزين.** المفتاح القديم يبقى كما هو.
