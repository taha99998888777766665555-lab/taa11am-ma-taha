/* =========================================================================
   certificates.js — سجل إصدار شهادات الإنجاز (نموذج تطويري، بيانات اصطناعية)
   مبني على موديل العامل ٦ (2026-12-30): ١٦ حقلًا موجودًا في التطبيق، وست
   فجوات موثقة، ومقترح ١٢ حقلًا. هذا السجل يغلق الفجوات الست:

     ١) معرّف ثابت لكل شهادة (cert_id) + سجل إصدار append-only.
     ٢) تاريخ الإصدار محفوظ لحظة الاستحقاق، لا يُعاد حسابه عند العرض.
     ٣) condition_snapshot يثبت ما شهدت به الشهادة (الشرط والقيمة والعدد).
     ٤) حقل ربط بسجل الأحداث (linked_events) — جاهز لـdev/eventlog-idb.
     ٥) مسح التخزين لا «يعيد الشهادة مقفلة»: الشهادة في السجل لا في الحالة الحية.
     ٦) print_count + رمز مطابقة مشتق يميّز النسخ المطبوعة.

   قواعد ثابتة:
   - لا توقيع تشفيري ولا ختم رسمي. كل شهادة signed:false ونصّ إفصاح، ورمز
     المطابقة رقم اشتقاقي داخلي (ليس توقيعًا ولا يثبت شيئًا خارج هذا السجل).
   - لا حذف: الإلغاء يغيّر الحالة ويحفظ السبب.
   - شهادات الإنجاز التعليمية لا علاقة لها بشهادات الحقوق والترخيص (فهرس ٤٦).

   افتراضيات معلَّمة «بانتظار قرار المالك»:
     D1 المنح عند العدد المحفوظ (حروف ≥٢٨، أرقام ≥٤٠) كما اليوم، وربط الإتقان لاحقًا.
     D2 الحروف والأرقام فقط في هذه الجولة.
     D3 إصدار آلي، مع خيار إصدار يدوي للمعلم.
     D4 الاسم الافتراضي «بطل متميز» يعمل مع تنبيه إن لم يُحفظ اسم.
   ========================================================================= */
(function (root, factory) {
    if (typeof module === "object" && module.exports) { module.exports = factory(); }
    else { root.CertLog = factory(); }
})(typeof self !== "undefined" ? self : this, function () {
    "use strict";

    var SCHEMA = "taa_cert_log_v2";
    var SCHEMA_V1 = "taa_cert_log_v1";
    var TEMPLATE_VERSION = "cert-v1";
    var DISCLOSURE = "شهادة إنجاز تعليمية داخلية، غير موقّعة تشفيريًا، وليست مستندًا رسميًا موثّقًا، ولا علاقة لها بشهادات الحقوق والترخيص.";
    var DEFAULT_CHILD_NAME = "بطل متميز";
    var PENDING_DECISIONS = [
        "D1: المنح عند العدد المحفوظ (حروف ≥٢٨، أرقام ≥٤٠) — ربط الإتقان لاحقًا",
        "D2: الحروف والأرقام فقط هذه الجولة",
        "D3: إصدار آلي مع خيار يدوي للمعلم",
        "D4: الاسم الافتراضي «بطل متميز» يعمل مع تنبيه"
    ];

    var TYPES = {
        letters: {
            id: "letters", title: "شهادة الحروف", subtitle: "إتمام تعلّم الحروف العربية",
            body: "لإتمامه تعلّم جميع الحروف العربية بنجاح", skill_id: "letters",
            required: 28, condition: "learnedLetters.length >= 28",
            source: "taha_letters_learned", prefix: "CERT-LTR"
        },
        numbers: {
            id: "numbers", title: "شهادة الأرقام", subtitle: "إتمام تعلّم الأرقام",
            body: "لإتمامه تعلّم الأرقام بنجاح", skill_id: "numbers",
            required: 40, condition: "learnedNumbers.length >= 40",
            source: "taha_numbers_learned", prefix: "CERT-NUM"
        }
    };

    function nowIso() { return new Date().toISOString(); }

    function fnv1a(str) {
        var h = 0x811c9dc5 >>> 0;
        for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
        return ("00000000" + h.toString(16)).slice(-8);
    }

    /* رمز مطابقة مشتق من محتوى الإصدار: يتغيّر إن تغيّر أي حقل جوهري.
       ليس توقيعًا ولا يُثبت شيئًا خارج هذا السجل. */
    function verificationCode(cert) {
        return "VC-" + fnv1a([cert.cert_id, cert.student_id, cert.issued_at, cert.cert_type].join("|")).toUpperCase();
    }

    function createLog(adapters) {
        var read = adapters.read;
        var write = adapters.write;
        var now = adapters.now || nowIso;

        function emptyState() { return { schema: SCHEMA, seq: 0, certificates: [] }; }

        function load() {
            var s = read();
            if (!s) { return emptyState(); }
            if (s.schema === SCHEMA_V1) { return migrateV1(s); }
            if (s.schema !== SCHEMA || !Array.isArray(s.certificates)) { return emptyState(); }
            return s;
        }
        function save(s) { write(s); }

        /* توافق خلفي: سجل v1 (النسخة الأولى من هذا الفرع) يُحوَّل بلا فقد. */
        function migrateV1(old) {
            var s = emptyState();
            (old.certificates || []).forEach(function (c, i) {
                s.certificates.push({
                    cert_id: c.id || ("CERT-LEGACY-" + (i + 1)),
                    student_id: c.studentId || null,
                    cert_type: "letters",
                    skill_id: "letters",
                    title: "شهادة " + (c.skill || ""),
                    subtitle: null,
                    body: c.achievement || null,
                    child_name: null,
                    issued_at: c.issuedAt || null,
                    issued_by: c.issuedBy || "teacher",
                    condition_snapshot: c.basis || null,
                    template_version: "v1-imported",
                    locale: "ar",
                    print_count: (c.reprints && c.reprints.length) || 0,
                    issuance_log: (c.reprints || []).map(function (r) { return { at: r.at, action: "printed", by: r.by || "teacher" }; }),
                    linked_events: [],
                    revoked: c.status === "revoked" ? { at: c.revokedAt, reason: c.revokeReason } : null,
                    signed: false,
                    disclosure: DISCLOSURE
                });
            });
            s.seq = old.seq || s.certificates.length;
            s.certificates.forEach(function (c) { c.verification_code = verificationCode(c); });
            return s;
        }

        function find(state, id) {
            return state.certificates.filter(function (c) { return c.cert_id === id; })[0] || null;
        }

        /* إصدار: يقبل نوعًا معروفًا أو حقولًا حرة. يثبت الشرط والقيمة لحظة الإصدار. */
        function issue(input) {
            var type = TYPES[input && input.cert_type] || null;
            if (!type) { throw new Error("نوع شهادة غير معروف: " + (input && input.cert_type)); }
            var observed = Number(input.observed_count);
            if (!isFinite(observed)) { throw new Error("عدد المرصود مطلوب (observed_count)"); }
            if (observed < type.required) {
                var e = new Error("الشهادة غير مستحقة: " + observed + " من " + type.required);
                e.code = "NOT_ELIGIBLE";
                throw e;
            }
            var issuedAt = input.issued_at || now();
            if (isNaN(Date.parse(issuedAt))) { throw new Error("تاريخ إصدار غير صحيح"); }
            /* اسم الطالب أو بلا اسم (تكليف المالك §7، ٣١ ديسمبر): الوضع صريح ومحفوظ،
               ولا يُستنتج من غياب الاسم. anonymous = تُصدر الشهادة بلا اسم إطلاقًا. */
            var nameMode = input.name_mode === "anonymous" ? "anonymous" : "named";

            var s = load();
            var dupe = s.certificates.filter(function (c) {
                return c.student_id === input.student_id && c.cert_type === type.id && c.issued_at === issuedAt;
            })[0];
            if (dupe) { return { created: false, certificate: dupe }; }

            var cert = {
                cert_id: type.prefix + "-" + (s.seq + 1),
                student_id: input.student_id || null,
                child_name: nameMode === "anonymous" ? null : (input.child_name || DEFAULT_CHILD_NAME),
                child_name_is_default: nameMode === "named" && !input.child_name,
                name_mode: nameMode,
                approved_by: input.approved_by || null,
                approved_at: input.approved_at || null,
                cert_type: type.id,
                skill_id: type.skill_id,
                title: type.title,
                subtitle: type.subtitle,
                body: type.body,
                issued_at: issuedAt,
                issued_by: input.issued_by === "teacher" ? "teacher" : "auto",
                condition_snapshot: {
                    condition: type.condition,
                    required: type.required,
                    observed: observed,
                    source: type.source,
                    captured_at: now(),
                    /* لقطة الإتقان الحقيقية (إن وُجدت): الجلسات ونسبها والمعيار، مثبتة لحظة الإصدار */
                    mastery: input.mastery_snapshot || null
                },
                template_version: TEMPLATE_VERSION,
                locale: "ar",
                print_count: 0,
                issuance_log: [{ at: now(), action: "issued", by: input.issued_by === "teacher" ? "teacher" : "auto" }],
                linked_events: Array.isArray(input.linked_events) ? input.linked_events.slice() : [],
                revoked: null,
                signed: false,
                disclosure: DISCLOSURE,
                pending_owner_decisions: PENDING_DECISIONS.slice()
            };
            cert.verification_code = verificationCode(cert);
            s.certificates.push(cert);
            s.seq = s.seq + 1;
            save(s);
            return { created: true, certificate: cert };
        }

        function list(studentId) {
            var s = load();
            var rows = s.certificates.slice();
            if (studentId) { rows = rows.filter(function (c) { return c.student_id === studentId; }); }
            return rows.sort(function (a, b) { return (a.issued_at < b.issued_at ? -1 : a.issued_at > b.issued_at ? 1 : 0); });
        }

        function get(id) { return find(load(), id); }

        /* الطباعة: تُسجَّل وتزيد العدّاد. العرض وحده لا يزيد شيئًا. */
        function recordPrint(id, by) {
            var s = load();
            var cert = find(s, id);
            if (!cert) { throw new Error("شهادة غير موجودة: " + id); }
            cert.print_count = (cert.print_count || 0) + 1;
            cert.issuance_log.push({ at: now(), action: "printed", by: by || "teacher" });
            save(s);
            return { certificate: cert, printCount: cert.print_count };
        }

        /* إعادة الطباعة = طباعة أخرى على نفس الشهادة: لا إنجاز جديد ولا شهادة جديدة. */
        function reprint(id, by) { return recordPrint(id, by); }

        function revoke(id, reason) {
            var s = load();
            var cert = find(s, id);
            if (!cert) { throw new Error("شهادة غير موجودة: " + id); }
            cert.revoked = { at: now(), reason: reason || null };
            cert.issuance_log.push({ at: cert.revoked.at, action: "revoked", by: "teacher" });
            save(s);
            return cert;
        }

        function exportBackup() {
            var s = load();
            return { schema: SCHEMA, version: 2, exportedAt: now(), count: s.certificates.length, state: s, disclosure: DISCLOSURE };
        }

        function importBackup(backup) {
            if (!backup) { throw new Error("ملف فارغ"); }
            var incoming;
            if (backup.schema === SCHEMA_V1 && backup.state) { incoming = migrateV1(backup.state); }
            else if (backup.schema === SCHEMA && backup.state && Array.isArray(backup.state.certificates)) { incoming = backup.state; }
            else { throw new Error("ملف ليس نسخة سجل شهادات"); }

            var s = load();
            var have = {};
            s.certificates.forEach(function (c) { have[c.cert_id] = true; });
            var added = 0;
            incoming.certificates.forEach(function (c) {
                if (!have[c.cert_id]) { s.certificates.push(c); have[c.cert_id] = true; added++; }
            });
            s.seq = Math.max(s.seq, incoming.seq || 0, s.certificates.length);
            save(s);
            return { imported: added, total: s.certificates.length };
        }

        function integrity() {
            var s = load();
            var ids = {}, dupes = 0, incomplete = 0, signedCount = 0;
            s.certificates.forEach(function (c) {
                if (!c.cert_id) { incomplete++; return; }
                if (ids[c.cert_id]) { dupes++; } else { ids[c.cert_id] = true; }
                if (!c.issued_at || !c.cert_type || !c.condition_snapshot) { incomplete++; }
                if (c.signed === true) { signedCount++; }
                if (!c.verification_code) { c.verification_code = verificationCode(c); }
            });
            return { total: s.certificates.length, duplicateIds: dupes, incomplete: incomplete, signedCertificates: signedCount, disclosure: DISCLOSURE };
        }

        function types() { return Object.keys(TYPES).map(function (k) { return TYPES[k]; }); }

        return {
            issue: issue, list: list, get: get, recordPrint: recordPrint, reprint: reprint,
            revoke: revoke, exportBackup: exportBackup, importBackup: importBackup,
            integrity: integrity, types: types,
            constants: { SCHEMA: SCHEMA, DISCLOSURE: DISCLOSURE, TEMPLATE_VERSION: TEMPLATE_VERSION, DEFAULT_CHILD_NAME: DEFAULT_CHILD_NAME, PENDING_DECISIONS: PENDING_DECISIONS, TYPES: TYPES }
        };
    }

    function localStorageAdapters(key) {
        var k = key || "taa_cert_log_demo";
        return {
            read: function () { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } },
            write: function (state) { try { localStorage.setItem(k, JSON.stringify(state)); } catch (e) {} },
            key: k
        };
    }

    return {
        createLog: createLog, localStorageAdapters: localStorageAdapters, verificationCode: verificationCode,
        constants: { SCHEMA: SCHEMA, SCHEMA_V1: SCHEMA_V1, DISCLOSURE: DISCLOSURE, TEMPLATE_VERSION: TEMPLATE_VERSION, DEFAULT_CHILD_NAME: DEFAULT_CHILD_NAME, PENDING_DECISIONS: PENDING_DECISIONS, TYPES: TYPES }
    };
});
