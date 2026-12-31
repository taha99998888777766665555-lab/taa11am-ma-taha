/* اختبار سجل إصدار الشهادات v2 — بيانات اصطناعية، تخزين في الذاكرة.
   التشغيل: node cert-log/tests/test.cjs */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const mod = require(path.join(__dirname, "..", "certificates.js"));
const { createLog, constants, verificationCode } = mod;

function memStore() {
    const box = { state: null };
    return { box, adapters: { read: () => box.state, write: (s) => { box.state = JSON.parse(JSON.stringify(s)); } } };
}
const L = { cert_type: "letters", student_id: "stu_demo_001", observed_count: 28, issued_at: "2026-12-15T10:00:00.000Z" };
const N = { cert_type: "numbers", student_id: "stu_demo_001", observed_count: 40, issued_at: "2026-12-20T09:00:00.000Z" };

const results = [];
function record(name, fn) { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, err: e.message }); } }

/* 1) الحقول الاثنا عشر والفجوات الست */
record("issue fills the 12-field model and closes the six gaps", () => {
    const log = createLog(memStore().adapters);
    const c = log.issue(L).certificate;
    assert.match(c.cert_id, /^CERT-LTR-\d+$/);
    assert.match(c.verification_code, /^VC-[0-9A-F]{8}$/);
    assert.strictEqual(c.issued_at, L.issued_at);
    assert.strictEqual(c.template_version, constants.TEMPLATE_VERSION);
    assert.strictEqual(c.locale, "ar");
    assert.strictEqual(c.print_count, 0);
    assert.ok(Array.isArray(c.issuance_log) && c.issuance_log[0].action === "issued");
    assert.deepStrictEqual(c.condition_snapshot.required, 28);
    assert.strictEqual(c.condition_snapshot.observed, 28);
    assert.strictEqual(c.signed, false);
    assert.ok(c.disclosure.includes("غير موقّعة"));
    assert.strictEqual(c.pending_owner_decisions.length, 4);
});

/* 2) الاستحقاق: الحروف ٢٨ والأرقام ٤٠ */
record("eligibility thresholds are enforced", () => {
    const log = createLog(memStore().adapters);
    assert.throws(() => log.issue({ ...L, observed_count: 27 }), e => e.code === "NOT_ELIGIBLE");
    assert.throws(() => log.issue({ ...N, observed_count: 39 }), e => e.code === "NOT_ELIGIBLE");
    assert.strictEqual(log.issue({ ...N, observed_count: 40 }).created, true);
});

/* 3) نوع غير معروف يُرفض */
record("unknown certificate type is rejected", () => {
    const log = createLog(memStore().adapters);
    assert.throws(() => log.issue({ ...L, cert_type: "words" }), /نوع شهادة غير معروف/);
});

/* 4) الشرط يُثبَّت لحظة الإصدار ولا يُعاد حسابه */
record("condition snapshot is frozen at issue time", () => {
    const m = memStore();
    const log = createLog(m.adapters);
    const c = log.issue(L).certificate;
    const snapshotBefore = JSON.stringify(c.condition_snapshot);
    const again = log.get(c.cert_id);
    assert.strictEqual(JSON.stringify(again.condition_snapshot), snapshotBefore);
    assert.strictEqual(again.condition_snapshot.observed, 28);
});

/* 5) التاريخ محفوظ لا لحظة الفتح */
record("issue date survives a reopen with a different clock", () => {
    const m = memStore();
    createLog(m.adapters).issue(L);
    const reopened = createLog({ read: m.adapters.read, write: m.adapters.write, now: () => "2031-01-01T00:00:00.000Z" });
    assert.strictEqual(reopened.list()[0].issued_at, L.issued_at);
});

/* 6) الطباعة تزيد العدّاد، والعرض لا */
record("printing counts, viewing does not", () => {
    const log = createLog(memStore().adapters);
    const id = log.issue(L).certificate.cert_id;
    log.get(id);
    assert.strictEqual(log.get(id).print_count, 0);
    assert.strictEqual(log.recordPrint(id, "teacher").printCount, 1);
    assert.strictEqual(log.recordPrint(id, "teacher").printCount, 2);
    assert.strictEqual(log.get(id).issuance_log.filter(e => e.action === "printed").length, 2);
});

/* 7) إعادة الطباعة لا تُنشئ إنجازًا ولا شهادة */
record("reprint creates no new certificate or achievement", () => {
    const log = createLog(memStore().adapters);
    const id = log.issue(L).certificate.cert_id;
    const before = log.list().length;
    log.reprint(id, "teacher");
    log.reprint(id, "teacher");
    assert.strictEqual(log.list().length, before);
    assert.strictEqual(log.get(id).issued_at, L.issued_at);
    assert.strictEqual(log.get(id).cert_id, id);
});

/* 8) لا ازدواج */
record("same student, type and date issues once", () => {
    const log = createLog(memStore().adapters);
    assert.strictEqual(log.issue(L).created, true);
    assert.strictEqual(log.issue(L).created, false);
    assert.strictEqual(log.list().length, 1);
});

/* 9) الإلغاء يحفظ السجل ويضيف سطرًا */
record("revoke keeps the record and logs the action", () => {
    const log = createLog(memStore().adapters);
    const id = log.issue(L).certificate.cert_id;
    const c = log.revoke(id, "خطأ في الرصد");
    assert.strictEqual(c.revoked.reason, "خطأ في الرصد");
    assert.strictEqual(c.issuance_log[c.issuance_log.length - 1].action, "revoked");
    assert.strictEqual(log.list().length, 1);
});

/* 10) النسخ الاحتياطي والاستعادة */
record("backup and restore are idempotent", () => {
    const a = memStore();
    const logA = createLog(a.adapters);
    logA.issue(L); logA.issue(N);
    const backup = logA.exportBackup();
    assert.strictEqual(backup.count, 2);
    const b = memStore();
    const logB = createLog(b.adapters);
    assert.strictEqual(logB.importBackup(backup).imported, 2);
    assert.strictEqual(logB.importBackup(backup).imported, 0);
    assert.strictEqual(logB.list().length, 2);
});

/* 11) توافق v1 */
record("a v1 backup file is imported without loss", () => {
    const v1 = {
        schema: constants.SCHEMA_V1, state: { schema: constants.SCHEMA_V1, seq: 1, certificates: [
            { id: "cert-1-abcd1234", studentId: "stu_old", skill: "الحروف", achievement: "إتمام ١٨ حرفًا", issuedAt: "2026-12-01T08:00:00.000Z", status: "issued", reprints: [{ at: "2026-12-02T08:00:00.000Z", by: "teacher" }] }
        ] }
    };
    const log = createLog(memStore().adapters);
    assert.strictEqual(log.importBackup(v1).imported, 1);
    const c = log.list()[0];
    assert.strictEqual(c.cert_id, "cert-1-abcd1234");
    assert.strictEqual(c.issued_at, "2026-12-01T08:00:00.000Z");
    assert.strictEqual(c.print_count, 1);
    assert.strictEqual(c.issuance_log[0].action, "printed");
});

/* 12) رمز المطابقة: حتمي، ويتغيّر مع المحتوى */
record("verification code is deterministic and content-bound", () => {
    const log = createLog(memStore().adapters);
    const a = log.issue(L).certificate;
    assert.strictEqual(verificationCode(a), a.verification_code);
    const tampered = { ...a, issued_at: "2026-12-16T10:00:00.000Z" };
    assert.notStrictEqual(verificationCode(tampered), a.verification_code);
});

/* 13) الاسم الافتراضي والتنبيه */
record("missing child name falls back to the default and is flagged", () => {
    const log = createLog(memStore().adapters);
    const c = log.issue(L).certificate;
    assert.strictEqual(c.child_name, constants.DEFAULT_CHILD_NAME);
    assert.strictEqual(c.child_name_is_default, true);
    const named = log.issue({ ...N, child_name: "طالب تجريبي" }).certificate;
    assert.strictEqual(named.child_name_is_default, false);
});

/* 14) سلامة السجل */
record("integrity reports no duplicates and nothing signed", () => {
    const log = createLog(memStore().adapters);
    log.issue(L); log.issue(N);
    const chk = log.integrity();
    assert.strictEqual(chk.total, 2);
    assert.strictEqual(chk.duplicateIds, 0);
    assert.strictEqual(chk.incomplete, 0);
    assert.strictEqual(chk.signedCertificates, 0);
});

/* 15) الواجهة: إفصاح، لا توقيع، وتمييز عن شهادات الحقوق */
record("UI states the disclosure, claims no signature, separates rights certificates", () => {
    const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    assert.ok(html.includes("غير موقّع"), "disclosure missing");
    const occurrences = [...html.matchAll(/موقّعة/g)].map(m => html.slice(Math.max(0, m.index - 6), m.index + 6));
    occurrences.forEach(ctx => assert.ok(/غير موقّعة/.test(ctx), "unexpected signature claim: " + ctx));
    assert.ok(!/ختم رسمي|شهادة معتمدة|signed\s*:\s*true/.test(html), "must not claim an official seal");
    assert.ok(html.includes("شهادات الحقوق"), "the page must separate rights attestations from achievement certificates");
    assert.ok(html.includes("بانتظار قرار المالك"), "pending owner decisions must be visible");
});

/* 16) الربط بالحقيبة */
record("mesk-bag certificates tab reads the certificate log", () => {
    const bag = fs.readFileSync(path.join(__dirname, "..", "..", "mesk-bag", "index.html"), "utf8");
    assert.ok(bag.includes("taa_cert_log_demo"));
    assert.ok(bag.includes("cert-log"));
});

const failed = results.filter(r => !r.ok);
console.log("cases=" + results.length + " passed=" + (results.length - failed.length) + " failed=" + failed.length);
results.forEach(r => console.log((r.ok ? "PASS" : "FAIL") + "  " + r.name + (r.ok ? "" : "  -> " + r.err)));
if (failed.length) process.exitCode = 1;
