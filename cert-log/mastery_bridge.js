/* =========================================================================
   mastery_bridge.js — ربط سجل الشهادات بالإتقان الحقيقي واعتماد المعلم.
   تكليف المالك §7 (٣١ ديسمبر): «استعد تصميمات الشهادات السابقة واربطها بالإتقان
   الحقيقي واعتماد المعلم، ودعم إصدارها باسم الطالب أو دون اسم».

   ما يفعله هذا الملف، ولا يغيّر certificates.js في جوهره:
     ١) الاستحقاق من الإتقان لا من عدد محفوظ: ثلاث جلسات متتالية، كل واحدة ≥ ٨٠٪
        صحيحة، ولا يقلّ عدد محاولاتها عن ٣. (نفس معيار حقيبة مسك.)
     ٢) لا إصدار بلا اعتماد معلم: الطلب الآلي يبقى معلّقًا حتى approve()، ويُسجَّل
        المعتمد ووقته في الشهادة (approved_by / approved_at).
     ٣) الإصدار باسم الطالب أو بلا اسم: الوضع صريح (name_mode) ومحفوظ في الشهادة،
        ولا يُستنتج من غياب الاسم.
     ٤) لقطة الإتقان تُثبَّت في condition_snapshot.mastery لحظة الإصدار، فلا تتغيّر
        إن تغيّرت الجلسات لاحقًا.

   لا توقيع تشفيري ولا ختم: الإفصاح يبقى كما هو في certificates.js.
   ========================================================================= */
(function (root, factory) {
    if (typeof module === "object" && module.exports) { module.exports = factory(); }
    else { root.CertMasteryBridge = factory(); }
})(typeof self !== "undefined" ? self : this, function () {
    "use strict";

    var CRITERION = { minSessions: 3, minAttemptsPerSession: 3, minAccuracy: 0.8 };

    /* المحاولات الخام ← جلسات ← استحقاق. لا يُنقص الخطأ شيئًا هنا أيضًا. */
    function evaluateMastery(records, criterion) {
        var c = criterion || CRITERION;
        var bySession = new Map();
        (records || []).forEach(function (r, i) {
            var id = r.sessionId != null ? r.sessionId : r.session_id != null ? r.session_id : "s" + Math.floor(i / 5);
            var s = bySession.get(id) || { id: id, total: 0, correct: 0, helped: 0 };
            s.total += 1;
            if (r.correct) { s.correct += 1; }
            if (r.helped) { s.helped += 1; }
            bySession.set(id, s);
        });
        var sessions = Array.from(bySession.values()).map(function (s) {
            return { id: s.id, total: s.total, correct: s.correct, helped: s.helped, accuracy: s.total ? +(s.correct / s.total).toFixed(3) : 0 };
        });
        return evaluateSessions(sessions, c);
    }

    function evaluateSessions(sessions, criterion) {
        var c = criterion || CRITERION;
        if (sessions.length < c.minSessions) {
            return { eligible: false, reason: "sessions", have: sessions.length, need: c.minSessions, sessions: sessions, criterion: c };
        }
        var tail = sessions.slice(-c.minSessions);
        var bad = tail.filter(function (s) { return s.total < c.minAttemptsPerSession || s.accuracy < c.minAccuracy; });
        return {
            eligible: bad.length === 0,
            reason: bad.length === 0 ? "met" : "accuracy-or-attempts",
            sessions: sessions,
            used: tail,
            criterion: c
        };
    }

    function createGate(opts) {
        var log = opts.log;                       // سجل الشهادات من certificates.js
        var reqAdapters = opts.requests;          // { read(), write(state) } لمخزن الطلبات
        var now = opts.now || function () { return new Date().toISOString(); };
        var criterion = opts.criterion || CRITERION;
        var seq = 0;

        function loadReqs() { var s = reqAdapters.read(); return s && Array.isArray(s.requests) ? s : { schema: "taa_cert_requests_v1", requests: [] }; }
        function saveReqs(s) { reqAdapters.write(s); }

        function pending() { return loadReqs().requests.filter(function (r) { return r.status === "pending"; }); }
        function allRequests() { return loadReqs().requests.slice(); }

        /* طلب إصدار. الطلب الآلي لا يصدر: يُنشئ طلبًا معلّقًا للمعلم. */
        function request(input) {
            var type = (log.constants.TYPES || {})[input.cert_type];
            if (!type) { return { ok: false, reason: "unknown-cert-type", cert_type: input.cert_type }; }
            var mastery = evaluateMastery(input.records, criterion);
            if (!mastery.eligible) { return { ok: false, reason: "not-mastered", mastery: mastery }; }
            var nameMode = input.name_mode === "anonymous" ? "anonymous" : "named";
            if (nameMode === "named" && !String(input.student && input.student.name || "").trim()) {
                return { ok: false, reason: "name-required", detail: "name_mode=named requires a student name; use anonymous to issue without a name" };
            }
            var s = loadReqs();
            var dupe = s.requests.filter(function (r) {
                return r.status !== "rejected" && r.student_id === (input.student && input.student.id) && r.cert_type === type.id && r.name_mode === nameMode;
            })[0];
            if (dupe && dupe.status === "issued") { return { ok: false, reason: "already-issued", request_id: dupe.id }; }

            var req = {
                id: "REQ-" + (++seq) + "-" + Date.now().toString(36),
                at: now(),
                student_id: (input.student && input.student.id) || null,
                student_name: (input.student && input.student.name) || null,
                cert_type: type.id,
                name_mode: nameMode,
                requested_by: input.requested_by === "teacher" ? "teacher" : "auto",
                status: "pending",
                mastery: mastery,
                sessions: mastery.sessions,
                issued_cert_id: null,
                approved_by: null,
                approved_at: null,
            };
            s.requests.push(req);

            /* طلب المعلم نفسه = اعتماد فوري، لأنه هو المعتمد */
            if (req.requested_by === "teacher") {
                saveReqs(s);
                return approve(req.id, { teacher: input.approver || input.student && input.student.teacher || "teacher", at: now() });
            }
            saveReqs(s);
            return { ok: false, reason: "awaiting-teacher-approval", request_id: req.id, mastery: mastery };
        }

        function approve(requestId, by) {
            var s = loadReqs();
            var req = s.requests.filter(function (r) { return r.id === requestId; })[0];
            if (!req) { return { ok: false, reason: "unknown-request" }; }
            if (req.status === "issued") { return { ok: false, reason: "already-issued", cert_id: req.issued_cert_id }; }
            var teacher = (by && (by.teacher || by.approver)) || null;
            if (!teacher) { return { ok: false, reason: "approver-required" }; }
            /* إعادة التحقق لحظة الاعتماد على لقطة الجلسات نفسها: لا يُعتمد طلب لم يعد متحققًا */
            var mastery = evaluateSessions(req.sessions || [], criterion);
            if (!mastery.eligible) { req.status = "stale"; saveReqs(s); return { ok: false, reason: "not-mastered-at-approval", mastery: mastery }; }

            var issued;
            try {
                issued = log.issue({
                    cert_type: req.cert_type,
                    student_id: req.student_id,
                    child_name: req.name_mode === "anonymous" ? null : req.student_name,
                    name_mode: req.name_mode,
                    observed_count: (log.constants.TYPES[req.cert_type] || {}).required,
                    issued_by: "teacher",
                    approved_by: teacher,
                    approved_at: by.at || now(),
                    mastery_snapshot: {
                        criterion: criterion,
                        used: mastery.used,
                        captured_at: now(),
                    },
                    linked_events: req.linked_events || [],
                });
            } catch (e) {
                req.status = "failed";
                req.error = String(e && e.message || e);
                saveReqs(s);
                return { ok: false, reason: "issue-failed", error: req.error };
            }
            req.status = "issued";
            req.issued_cert_id = issued.certificate.cert_id;
            req.approved_by = teacher;
            req.approved_at = by.at || now();
            saveReqs(s);
            return { ok: true, created: issued.created, certificate: issued.certificate, request_id: req.id };
        }

        function reject(requestId, by, reason) {
            var s = loadReqs();
            var req = s.requests.filter(function (r) { return r.id === requestId; })[0];
            if (!req) { return { ok: false, reason: "unknown-request" }; }
            req.status = "rejected";
            req.approved_by = (by && (by.teacher || by.approver)) || null;
            req.rejected_reason = reason || "";
            saveReqs(s);
            return { ok: true, request_id: req.id };
        }

        /* نص العرض: يحترم وضع الاسم ولا يخترع اسمًا */
        function render(cert) {
            if (!cert) { return null; }
            var anonymous = cert.name_mode === "anonymous";
            return {
                title: cert.title,
                subtitle: cert.subtitle,
                nameLine: anonymous ? null : (cert.child_name || log.constants.DEFAULT_CHILD_NAME),
                nameIsDefault: !anonymous && !!cert.child_name_is_default,
                body: cert.body,
                issuedAt: cert.issued_at,
                issuedBy: cert.issued_by,
                approvedBy: cert.approved_by || null,
                anonymous: anonymous,
                disclosure: cert.disclosure,
                note: anonymous ? "صدرت بلا اسم بناءً على اختيار صريح." : null,
            };
        }

        return {
            CRITERION: criterion,
            evaluateMastery: function (records) { return evaluateMastery(records, criterion); },
            request: request, approve: approve, reject: reject,
            pending: pending, allRequests: allRequests, render: render,
        };
    }

    function memAdapters() {
        var box = { state: null };
        return { box: box, read: function () { return box.state; }, write: function (s) { box.state = JSON.parse(JSON.stringify(s)); } };
    }

    return { createGate: createGate, evaluateMastery: evaluateMastery, evaluateSessions: evaluateSessions, memAdapters: memAdapters, CRITERION: CRITERION };
});
