/* اختبار مخزن سجل المحاولات — بيانات اصطناعية فقط، تخزين وهمي في الذاكرة.
   التشغيل: node tests/eventlog-idb/test.cjs
   لا يلمس localStorage ولا IndexedDB حقيقيين. */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const mod = require(path.join(__dirname, "..", "..", "eventlog-idb.js"));
const { createStore, constants } = mod;
const TahaExport = mod;

function makeMemoryAdapters(initial) {
    const legacyArr = (initial || []).slice();
    const metaMap = new Map();
    const rows = new Map();
    let seqCounter = 0;
    const ad = {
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
                if (records.length) seqCounter = Math.max(seqCounter, Math.max.apply(null, records.map(r => r.seq || 0)) + 1);
                return Promise.resolve();
            },
            getAll: () => Promise.resolve(Array.from(rows.values())),
            count: () => Promise.resolve(rows.size),
            deleteOldest: (n) => {
                const sorted = Array.from(rows.values()).sort((a, b) => (a.seq || 0) - (b.seq || 0));
                sorted.slice(0, n).forEach(r => rows.delete(r.id));
                return Promise.resolve(Math.min(n, sorted.length));
            },
            clear: () => { rows.clear(); return Promise.resolve(); }
        }
    };
    ad.state = { legacyArr, metaMap, rows };
    return ad;
}

function synth(n, studentId, offset) {
    const out = [];
    const base = Date.UTC(2026, 0, 1) + (offset || 0);
    for (let i = 0; i < n; i++) {
        out.push({
            ts: new Date(base + i * 60000).toISOString(),
            studentId: studentId || "stu_synthetic_a",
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
    return Promise.resolve().then(fn).then(() => results.push({ name, ok: true }))
        .catch(err => results.push({ name, ok: false, err: err.message }));
}

async function main() {
    /* ---------- التحويل ---------- */
    for (const n of [0, 1, 499, 500, 501, 2000]) {
        await record("convert n=" + n + " keeps every event", async () => {
            const ad = makeMemoryAdapters(synth(n));
            const store = createStore(ad);
            const res = await store.migrateOnce();
            assert.strictEqual(res.converted, n);
            assert.strictEqual(await ad.idb.count(), n);
            const bySeq = (await ad.idb.getAll()).sort((a, b) => a.seq - b.seq);
            for (let i = 0; i < n; i++) assert.deepStrictEqual(bySeq[i].payload, ad.state.legacyArr[i], "payload mismatch at " + i);
        });
    }

    await record("migration is idempotent (run twice)", async () => {
        const ad = makeMemoryAdapters(synth(500));
        const store = createStore(ad);
        await store.migrateOnce();
        const second = await store.migrateOnce();
        assert.strictEqual(second.skipped, true);
        assert.strictEqual(await ad.idb.count(), 500);
    });

    await record("marker written with maxIndex", async () => {
        const ad = makeMemoryAdapters(synth(10));
        await createStore(ad).migrateOnce();
        const marker = JSON.parse(ad.meta.get(constants.MARK_KEY));
        assert.strictEqual(marker.done, true);
        assert.strictEqual(marker.maxIndex, 9);
    });

    await record("legacy tail after migration imported once", async () => {
        const ad = makeMemoryAdapters(synth(500));
        const store = createStore(ad);
        await store.migrateOnce();
        ad.state.legacyArr.push(...synth(3, "stu_synthetic_a", 999 * 60000));
        const r1 = await store.syncLegacyTail();
        assert.strictEqual(r1.imported, 3);
        const r2 = await store.syncLegacyTail();
        assert.strictEqual(r2.imported, 0);
        assert.strictEqual(await ad.idb.count(), 503);
    });

    await record("failed conversion leaves no marker", async () => {
        const ad = makeMemoryAdapters(synth(20));
        ad.idb.putMany = () => Promise.resolve();
        let threw = false;
        try { await createStore(ad).migrateOnce(); } catch (e) { threw = true; }
        assert.strictEqual(threw, true);
        assert.strictEqual(ad.meta.get(constants.MARK_KEY), null);
    });

    await record("migration does not rewrite the legacy key", async () => {
        const src = synth(500);
        const ad = makeMemoryAdapters(src);
        let writes = 0;
        const realWrite = ad.legacy.write;
        ad.legacy.write = (l) => { writes++; realWrite(l); };
        await createStore(ad).migrateOnce();
        assert.strictEqual(writes, 0);
        assert.deepStrictEqual(ad.state.legacyArr, src);
    });

    /* ---------- نافذة القراءة المتزامنة ---------- */
    await record("hydrate fills sync mirror with last 500", async () => {
        const ad = makeMemoryAdapters(synth(800));
        const store = createStore(ad);
        await store.migrateOnce();
        const n = await store.hydrate();
        assert.strictEqual(n, 500);
        assert.strictEqual(store.sync().length, 500);
        assert.strictEqual(store.sync()[499].ts, ad.state.legacyArr[799].ts);
    });

    /* ---------- الحفظ والاستعادة ---------- */
    await record("backup export then import into a fresh store restores everything", async () => {
        const src = synth(1200);
        const adA = makeMemoryAdapters(src);
        const storeA = createStore(adA);
        await storeA.migrateOnce();
        const backup = await storeA.exportBackup();
        assert.strictEqual(backup.schema, constants.BACKUP_SCHEMA);
        assert.strictEqual(backup.count, 1200);
        assert.strictEqual(backup.records.length, 1200);

        const adB = makeMemoryAdapters([]);
        const storeB = createStore(adB);
        const r1 = await storeB.importBackup(backup);
        assert.strictEqual(r1.imported, 1200);
        assert.strictEqual(await adB.idb.count(), 1200);
        const r2 = await storeB.importBackup(backup);
        assert.strictEqual(r2.imported, 0);
        assert.strictEqual(r2.alreadyPresent, 1200);
        assert.strictEqual(await adB.idb.count(), 1200, "restore twice must not duplicate");
        const rows = (await adB.idb.getAll()).sort((a, b) => a.seq - b.seq);
        assert.deepStrictEqual(rows[0].payload, backup.records[0].payload);
        assert.deepStrictEqual(rows[1199].payload, backup.records[1199].payload);
    });

    await record("backup file text is produced without touching the store", async () => {
        const ad = makeMemoryAdapters(synth(40));
        const store = createStore(ad);
        await store.migrateOnce();
        const file = await TahaExport.exportToFile(store, "unit");
        const parsed = JSON.parse(file.text);
        assert.ok(file.name.startsWith("unit-"));
        assert.strictEqual(parsed.count, 40);
        assert.strictEqual(await ad.idb.count(), 40, "export must not change the store");
    });

    await record("import rejects a foreign file", async () => {
        const store = createStore(makeMemoryAdapters([]));
        let threw = false;
        try { await store.importBackup({ hello: "world" }); } catch (e) { threw = true; }
        assert.strictEqual(threw, true);
    });

    /* ---------- عدم الاقتطاع التلقائي ---------- */
    await record("no automatic truncation: 12000 events all retained", async () => {
        const ad = makeMemoryAdapters(synth(12000));
        const store = createStore(ad);
        await store.migrateOnce();
        assert.strictEqual(await ad.idb.count(), 12000);
        for (let i = 0; i < 300; i++) store.append({ type: "answer", studentId: "stu_synthetic_a", correct: true });
        await new Promise(r => setTimeout(r, 10));
        assert.strictEqual(await ad.idb.count(), 12300, "append must never drop old events");
    });

    /* ---------- آلاف المحاولات + الأداء ---------- */
    await record("thousands of attempts: 5000 appended, timed", async () => {
        const ad = makeMemoryAdapters([]);
        const store = createStore(ad);
        const t0 = Date.now();
        for (let i = 0; i < 5000; i++) store.append({ type: "answer", studentId: "stu_synthetic_a", correct: i % 2 === 0, i });
        const appendMs = Date.now() - t0;
        await new Promise(r => setTimeout(r, 50));
        const stored = await ad.idb.count();
        assert.strictEqual(stored, 5000);
        assert.strictEqual(ad.state.legacyArr.length, 500, "legacy mirror stays at its 500 cap");
        console.log("  [perf] 5000 appends (memory adapter): " + appendMs + " ms, avg " + (appendMs / 5000).toFixed(3) + " ms/event");
    });

    /* ---------- استقلال بيانات الطلاب ---------- */
    await record("student data stays separate", async () => {
        const ad = makeMemoryAdapters(synth(300, "stu_a").concat(synth(200, "stu_b", 10 * 86400000)));
        const store = createStore(ad);
        await store.migrateOnce();
        const a = await store.eventsFor("stu_a");
        const b = await store.eventsFor("stu_b");
        const missing = await store.eventsFor("stu_nobody");
        assert.strictEqual(a.length, 300);
        assert.strictEqual(b.length, 200);
        assert.strictEqual(missing.length, 0);
        assert.ok(a.every(e => e.studentId === "stu_a"));
        assert.ok(b.every(e => e.studentId === "stu_b"));
    });

    /* ---------- سلامة البيانات عند إعادة الفتح ---------- */
    await record("reopening the store keeps data intact", async () => {
        const ad = makeMemoryAdapters(synth(700));
        const first = createStore(ad);
        await first.migrateOnce();
        await first.hydrate();
        const before = (await ad.idb.getAll()).sort((x, y) => x.seq - y.seq).map(r => r.payload);

        const second = createStore(ad);           /* نفس التخزين، مخزن جديد = إعادة فتح */
        const n = await second.hydrate();
        const after = (await ad.idb.getAll()).sort((x, y) => x.seq - y.seq).map(r => r.payload);
        assert.strictEqual(n, 500);
        assert.deepStrictEqual(after, before, "content must survive a reopen");
        const check = await second.integrityCheck();
        assert.strictEqual(check.duplicateIds, 0);
        assert.strictEqual(check.badRecords, 0);
        assert.strictEqual(check.total, 700);
    });

    /* ---------- العمل دون إنترنت / IndexedDB محجوب ---------- */
    await record("with IndexedDB unavailable the app still saves to the legacy key", async () => {
        const ad = makeMemoryAdapters(synth(5));
        ad.idb.putMany = () => Promise.reject(new Error("blocked"));
        ad.idb.getAll = () => Promise.reject(new Error("blocked"));
        ad.idb.count = () => Promise.reject(new Error("blocked"));
        const store = createStore(ad);
        const n = await store.hydrate();
        assert.strictEqual(n, 5, "mirror falls back to the legacy array");
        store.append({ type: "answer", studentId: "stu_x", correct: true });
        assert.strictEqual(ad.state.legacyArr.length, 6);
        assert.strictEqual(store.sync().length, 6);
        assert.strictEqual(store.stats().mode, "legacy");
    });

    /* ---------- التوصيل ---------- */
    await record("index.html loads eventlog-idb.js before script.js", async () => {
        const html = fs.readFileSync(path.join(__dirname, "..", "..", "index.html"), "utf8");
        const iStore = html.indexOf('src="eventlog-idb.js"');
        const iApp = html.indexOf('src="script.js"');
        assert.ok(iStore > -1, "eventlog-idb.js tag missing");
        assert.ok(iApp > iStore, "must load before script.js");
    });

    await record("StudentData delegates to the store behind a guard", async () => {
        const src = fs.readFileSync(path.join(__dirname, "..", "..", "script.js"), "utf8");
        assert.ok(src.indexOf("return eventStore.sync();") > -1, "loadEventLog delegation missing");
        assert.ok(src.indexOf("eventStore.append(") > -1, "logEvent delegation missing");
        assert.ok(src.indexOf('typeof TahaEventStore === "undefined"') > -1, "boot guard missing");
        assert.ok(src.indexOf("const EVENT_LOG_MAX_ENTRIES = 500;") > -1, "legacy cap must stay");
        assert.ok(src.indexOf("localStorage.setItem(EVENT_LOG_KEY") > -1, "legacy write path must stay");
    });

    const failed = results.filter(r => !r.ok);
    console.log("cases=" + results.length + " passed=" + (results.length - failed.length) + " failed=" + failed.length);
    results.forEach(r => console.log((r.ok ? "PASS" : "FAIL") + "  " + r.name + (r.ok ? "" : "  -> " + r.err)));
    if (failed.length) process.exitCode = 1;
}

main();
