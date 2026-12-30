/* اختبار تحويل taha_event_log إلى IndexedDB — بيانات اصطناعية فقط.
   يُشغَّل: node tests/eventlog-idb/test.cjs
   لا يلمس localStorage ولا IndexedDB حقيقيين: كل التخزين في الذاكرة. */
const assert = require("assert");
const path = require("path");
const { createStore, constants } = require(path.join(__dirname, "..", "..", "eventlog-idb.js"));

function makeMemoryAdapters(initial) {
    const legacyArr = (initial || []).slice();
    const metaMap = new Map();
    const rows = new Map();     /* id -> record */
    let seqCounter = 0;

    return {
        state: { legacyArr, metaMap, rows, get seqCounter() { return seqCounter; } },
        legacy: {
            read: () => legacyArr.slice(),
            write: (list) => { legacyArr.length = 0; list.forEach(x => legacyArr.push(x)); }
        },
        meta: {
            get: (k) => (metaMap.has(k) ? metaMap.get(k) : null),
            set: (k, v) => { metaMap.set(k, v); }
        },
        idb: {
            putMany: (records) => {
                records.forEach(r => rows.set(r.id, r));
                seqCounter = Math.max(seqCounter, records.length ? Math.max.apply(null, records.map(r => r.seq || 0)) + 1 : seqCounter);
                return Promise.resolve();
            },
            getAll: () => Promise.resolve(Array.from(rows.values())),
            count: () => Promise.resolve(rows.size),
            deleteOldest: (n) => {
                const sorted = Array.from(rows.values()).sort((a, b) => (a.seq || 0) - (b.seq || 0));
                sorted.slice(0, n).forEach(r => rows.delete(r.id));
                return Promise.resolve(Math.min(n, sorted.length));
            }
        }
    };
}

function synth(n, prefix) {
    const out = [];
    for (let i = 0; i < n; i++) {
        out.push({
            ts: new Date(Date.UTC(2026, 0, 1, 0, 0, 0) + i * 60000).toISOString(),
            studentId: "stu_synthetic_" + (prefix || "a"),
            type: i % 3 === 0 ? "activity_complete" : "answer",
            subject: "letters",
            activity: "listen#" + (i % 25),
            correct: i % 2 === 0
        });
    }
    return out;
}

const results = [];
function record(name, fn) {
    return Promise.resolve().then(fn).then(() => {
        results.push({ name, ok: true });
    }).catch(err => {
        results.push({ name, ok: false, err: err.message });
    });
}

async function main() {
    /* 1) أحجام متعددة: لا فقد، ولا تغيير في المحتوى أو الترتيب */
    for (const n of [0, 1, 499, 500, 501, 2000]) {
        await record("convert n=" + n + " keeps every event", async () => {
            const ad = makeMemoryAdapters(synth(n));
            const store = createStore(ad);
            const res = await store.migrateOnce();
            assert.strictEqual(res.ok, true);
            assert.strictEqual(res.converted, n);
            assert.strictEqual(await ad.idb.count(), n, "count in store must equal source length");
            const rows = await ad.idb.getAll();
            const bySeq = rows.slice().sort((a, b) => a.seq - b.seq);
            for (let i = 0; i < n; i++) {
                assert.deepStrictEqual(bySeq[i].payload, ad.state.legacyArr[i], "payload mismatch at " + i);
            }
        });
    }

    /* 2) تشغيل التحويل مرتين لا يضاعف */
    await record("migration is idempotent (run twice)", async () => {
        const ad = makeMemoryAdapters(synth(500));
        const store = createStore(ad);
        await store.migrateOnce();
        const second = await store.migrateOnce();
        assert.strictEqual(second.skipped, true);
        assert.strictEqual(await ad.idb.count(), 500);
    });

    /* 3) العلامة تُكتب بعد نجاح التحقق فقط */
    await record("marker written with maxIndex", async () => {
        const ad = makeMemoryAdapters(synth(10));
        const store = createStore(ad);
        await store.migrateOnce();
        const marker = JSON.parse(ad.meta.get(constants.MARK_KEY));
        assert.strictEqual(marker.done, true);
        assert.strictEqual(marker.count, 10);
        assert.strictEqual(marker.maxIndex, 9);
    });

    /* 4) ذيل جديد بعد الترحيل يُستورد مرة واحدة فقط */
    await record("legacy tail after migration imported once", async () => {
        const ad = makeMemoryAdapters(synth(500));
        const store = createStore(ad);
        await store.migrateOnce();
        const extra = synth(3, "b");
        ad.state.legacyArr.push(...extra);
        const r1 = await store.syncLegacyTail();
        assert.strictEqual(r1.imported, 3);
        assert.strictEqual(await ad.idb.count(), 503);
        const r2 = await store.syncLegacyTail();
        assert.strictEqual(r2.imported, 0);
        assert.strictEqual(await ad.idb.count(), 503);
    });

    /* 5) المرآة المتزامنة = آخر ٥٠٠ (سلوك الواجهة الحالية بلا تغيير) */
    await record("hydrate fills sync mirror with last 500", async () => {
        const ad = makeMemoryAdapters(synth(800));
        const store = createStore(ad);
        await store.migrateOnce();
        const n = await store.hydrate();
        assert.strictEqual(n, 500);
        const s = store.sync();
        assert.strictEqual(s.length, 500);
        assert.strictEqual(s[s.length - 1].ts, ad.state.legacyArr[799].ts);
    });

    /* 6) الفشل: إذا لم يكتمل الإدراج لا تُكتب العلامة */
    await record("failed conversion leaves no marker", async () => {
        const ad = makeMemoryAdapters(synth(20));
        ad.idb.putMany = () => Promise.resolve();          /* لا يخزّن شيئًا */
        const store = createStore(ad);
        let threw = false;
        try { await store.migrateOnce(); } catch (e) { threw = true; }
        assert.strictEqual(threw, true);
        assert.strictEqual(ad.meta.get(constants.MARK_KEY), null);
    });

    /* 7) append: الحدث يصل للمفتاح القديم فورًا حتى لو فشل IndexedDB */
    await record("append keeps event in legacy key when IDB fails", async () => {
        const ad = makeMemoryAdapters(synth(5));
        const store = createStore(ad);
        await store.migrateOnce();
        await store.hydrate();
        ad.idb.putMany = () => Promise.reject(new Error("quota"));
        store.append({ type: "answer", correct: true });
        assert.strictEqual(ad.state.legacyArr.length, 6);
        assert.strictEqual(store.sync().length, 6);
    });

    /* 8) الاحتفاظ في IndexedDB يتجاوز سقف ٥٠٠ القديم */
    await record("store retains more than the old 500 cap", async () => {
        const ad = makeMemoryAdapters(synth(1200));
        const store = createStore(ad);
        await store.migrateOnce();
        assert.strictEqual(await ad.idb.count(), 1200);
    });

    /* 9) التقليم يحذف الأقدم فقط عند تجاوز سقف المخزن */
    await record("trim keeps newest STORE_MAX events", async () => {
        const ad = makeMemoryAdapters(synth(constants.STORE_MAX + 100));
        const store = createStore(ad);
        await store.migrateOnce();
        const before = await ad.idb.count();
        assert.strictEqual(before, constants.STORE_MAX + 100);
        await ad.idb.deleteOldest(before - constants.STORE_MAX);
        assert.strictEqual(await ad.idb.count(), constants.STORE_MAX);
        const rows = await ad.idb.getAll();
        const minSeq = Math.min.apply(null, rows.map(r => r.seq));
        assert.strictEqual(minSeq, 100, "oldest 100 must be the ones removed");
    });

    /* 10) لا مساس بالمفتاح القديم: التحويل لا يكتب عليه */
    await record("migration does not rewrite the legacy key", async () => {
        const src = synth(500);
        const ad = makeMemoryAdapters(src);
        let writes = 0;
        const realWrite = ad.legacy.write;
        ad.legacy.write = (l) => { writes++; realWrite(l); };
        const store = createStore(ad);
        await store.migrateOnce();
        assert.strictEqual(writes, 0, "legacy key must not be written during conversion");
        assert.deepStrictEqual(ad.state.legacyArr, src);
    });

    /* 11) التوصيل: الوسم في index.html قبل script.js */
    await record("index.html loads eventlog-idb.js before script.js", async () => {
        const fs = require("fs");
        const html = fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8");
        const iStore = html.indexOf('src="eventlog-idb.js"');
        const iApp = html.indexOf('src="script.js"');
        assert.ok(iStore > -1, "eventlog-idb.js tag missing");
        assert.ok(iApp > iStore, "eventlog-idb.js must load before script.js");
    });

    /* 12) التوصيل: التفويض المحروس داخل StudentData */
    await record("StudentData delegates to the store behind a guard", async () => {
        const fs = require("fs");
        const src = fs.readFileSync(path.join(__dirname, "..", "..", "script.js"), "utf8");
        assert.ok(src.indexOf("return eventStore.sync();") > -1, "loadEventLog delegation missing");
        assert.ok(src.indexOf("eventStore.append(") > -1, "logEvent delegation missing");
        assert.ok(src.indexOf('typeof TahaEventStore === "undefined"') > -1, "boot guard missing");
        assert.ok(src.indexOf('const EVENT_LOG_MAX_ENTRIES = 500;') > -1, "legacy cap must stay");
        assert.ok(src.indexOf('localStorage.setItem(EVENT_LOG_KEY') > -1, "legacy write path must stay");
    });

    const failed = results.filter(r => !r.ok);
    console.log("cases=" + results.length + " passed=" + (results.length - failed.length) + " failed=" + failed.length);
    results.forEach(r => console.log((r.ok ? "PASS" : "FAIL") + "  " + r.name + (r.ok ? "" : "  -> " + r.err)));
    if (failed.length) process.exitCode = 1;
}

main();
