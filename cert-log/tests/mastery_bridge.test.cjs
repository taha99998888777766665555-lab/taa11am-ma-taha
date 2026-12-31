/* اختبار جسر الإتقان والاعتماد — بيانات خيالية، تخزين في الذاكرة.
   التشغيل: node cert-log/tests/mastery_bridge.test.cjs */
const assert = require("assert");
const path = require("path");
const CertLog = require(path.join(__dirname, "..", "certificates.js"));
const Bridge = require(path.join(__dirname, "..", "mastery_bridge.js"));

const results = [];
function record(name, fn) { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, err: e.message }); } }

function mem() { const box = { state: null }; return { box, adapters: { read: () => box.state, write: (s) => { box.state = JSON.parse(JSON.stringify(s)); } } }; }
function attempts(sessions, { correct = 4, total = 5, helped = 0 } = {}) {
    const out = [];
    sessions.forEach((id) => { for (let i = 0; i < total; i++) out.push({ sessionId: id, correct: i < correct, helped: i < helped }); });
    return out;
}
function gate() {
    const a = mem(), b = mem();
    const log = CertLog.createLog({ read: a.adapters.read, write: a.adapters.write, now: () => "2026-12-31T20:00:00.000Z" });
    const g = Bridge.createGate({ log, requests: b.adapters, now: () => "2026-12-31T20:00:00.000Z" });
    return { log, g, a, b };
}

/* ١) الاستحقاق من الإتقان لا من عدد محفوظ */
record("جلسة واحدة لا تكفي", () => {
    const { g } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: attempts(["s1"]) });
    assert.strictEqual(r.ok, false);
    assert.strictEqual(r.reason, "not-mastered");
    assert.strictEqual(r.mastery.reason, "sessions");
});
record("ثلاث جلسات متتالية ≥ ٨٠٪ تحقق الإتقان", () => {
    const { g } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: attempts(["s1", "s2", "s3"]) });
    assert.strictEqual(r.reason, "awaiting-teacher-approval");
});
record("جلسة ٦٠٪ تُسقط الاستحقاق حتى لو كانت المحاولات كثيرة", () => {
    const { g } = gate();
    const recs = attempts(["s1", "s2"]).concat(attempts(["s3"], { correct: 3 }));
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: recs });
    assert.strictEqual(r.ok, false);
    assert.strictEqual(r.reason, "not-mastered");
});
record("جلسة بمحاولتين لا تُحتسب", () => {
    const { g } = gate();
    const recs = attempts(["s1", "s2"]).concat(attempts(["s3"], { total: 2, correct: 2 }));
    assert.strictEqual(g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: recs }).reason, "not-mastered");
});

/* ٢) اعتماد المعلم إلزامي */
record("الطلب الآلي يبقى معلّقًا ولا يصدر شهادة", () => {
    const { g, log } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: attempts(["s1", "s2", "s3"]) });
    assert.strictEqual(r.ok, false);
    assert.match(r.request_id, /^REQ-/);
    assert.strictEqual(log.list().length, 0);
    assert.strictEqual(g.pending().length, 1);
});
record("الاعتماد يُصدر شهادة مسجَّلة بمعتمد ووقت", () => {
    const { g, log } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: attempts(["s1", "s2", "s3"]) });
    const ap = g.approve(r.request_id, { teacher: "أ. طه", at: "2026-12-31T21:00:00.000Z" });
    assert.strictEqual(ap.ok, true);
    const c = ap.certificate;
    assert.strictEqual(c.issued_by, "teacher");
    assert.strictEqual(c.approved_by, "أ. طه");
    assert.strictEqual(c.approved_at, "2026-12-31T21:00:00.000Z");
    assert.strictEqual(log.list().length, 1);
    assert.strictEqual(g.pending().length, 0);
});
record("لا اعتماد بلا اسم معتمد", () => {
    const { g } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: attempts(["s1", "s2", "s3"]) });
    assert.strictEqual(g.approve(r.request_id, {}).reason, "approver-required");
});
record("طلب المعلم المباشر يصدر فورًا باعتباره هو المعتمد", () => {
    const { g, log } = gate();
    const r = g.request({ cert_type: "numbers", student: { id: "stu_y", name: "طالب خيالي ٢" }, records: attempts(["n1", "n2", "n3"]), requested_by: "teacher", approver: "أ. طه" });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(log.list().length, 1);
    assert.strictEqual(r.certificate.approved_by, "أ. طه");
});
record("لا إصدار مرتين لنفس الطلب", () => {
    const { g } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: attempts(["s1", "s2", "s3"]) });
    g.approve(r.request_id, { teacher: "أ. طه" });
    assert.strictEqual(g.approve(r.request_id, { teacher: "أ. طه" }).reason, "already-issued");
});

/* ٣) الاسم أو بلا اسم */
record("إصدار باسم الطالب", () => {
    const { g } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "سارة الخيالية" }, records: attempts(["s1", "s2", "s3"]), name_mode: "named" });
    const ap = g.approve(r.request_id, { teacher: "أ. طه" });
    assert.strictEqual(ap.certificate.child_name, "سارة الخيالية");
    assert.strictEqual(ap.certificate.name_mode, "named");
    const view = g.render(ap.certificate);
    assert.strictEqual(view.nameLine, "سارة الخيالية");
    assert.strictEqual(view.anonymous, false);
});
record("إصدار بلا اسم: لا يُخترع اسم ولا يُستنتج من غيابه", () => {
    const { g } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "سارة الخيالية" }, records: attempts(["s1", "s2", "s3"]), name_mode: "anonymous" });
    const ap = g.approve(r.request_id, { teacher: "أ. طه" });
    assert.strictEqual(ap.certificate.child_name, null);
    assert.strictEqual(ap.certificate.name_mode, "anonymous");
    const view = g.render(ap.certificate);
    assert.strictEqual(view.nameLine, null);
    assert.strictEqual(view.anonymous, true);
    assert.match(view.note, /بلا اسم/);
});
record("وضع الاسم المطلوب بلا اسم مرفوض برسالة واضحة", () => {
    const { g } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "  " }, records: attempts(["s1", "s2", "s3"]), name_mode: "named" });
    assert.strictEqual(r.reason, "name-required");
});
record("الاسمان مختلفان: الشهادة بلا اسم لا تحمل اسم الطالب في أي حقل عرض", () => {
    const { g } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "سارة الخيالية" }, records: attempts(["s1", "s2", "s3"]), name_mode: "anonymous" });
    const c = g.approve(r.request_id, { teacher: "أ. طه" }).certificate;
    assert.strictEqual(c.child_name, null);
    assert.strictEqual(c.child_name_is_default, false);
});

/* ٤) لقطة الإتقان مثبتة */
record("لقطة الإتقان تُثبت في الشهادة لحظة الإصدار", () => {
    const { g } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: attempts(["s1", "s2", "s3"]) });
    const c = g.approve(r.request_id, { teacher: "أ. طه" }).certificate;
    assert.ok(c.condition_snapshot.mastery);
    assert.strictEqual(c.condition_snapshot.mastery.criterion.minSessions, 3);
    assert.strictEqual(c.condition_snapshot.mastery.used.length, 3);
    assert.ok(c.condition_snapshot.mastery.used.every((s) => s.accuracy >= 0.8));
});

/* ٥) الرفض لا يحذف شيئًا */
record("الرفض يحفظ السبب ولا يصدر شهادة", () => {
    const { g, log } = gate();
    const r = g.request({ cert_type: "letters", student: { id: "stu_x", name: "طالب خيالي" }, records: attempts(["s1", "s2", "s3"]) });
    const rej = g.reject(r.request_id, { teacher: "أ. طه" }, "يحتاج جلسة رابعة");
    assert.strictEqual(rej.ok, true);
    assert.strictEqual(log.list().length, 0);
    assert.strictEqual(g.allRequests()[0].status, "rejected");
    assert.strictEqual(g.allRequests()[0].rejected_reason, "يحتاج جلسة رابعة");
});

const pass = results.filter((r) => r.ok).length;
results.forEach((r) => console.log((r.ok ? "PASS  " : "FAIL  ") + r.name + (r.ok ? "" : "  -> " + r.err)));
console.log("\n" + pass + "/" + results.length + " ناجح");
process.exit(pass === results.length ? 0 : 1);
