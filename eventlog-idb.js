/* =========================================================================
   eventlog-idb.js — مخزن سجل المحاولات على IndexedDB
   نمط سجل المكافآت (taha_ltr3_rewards): مفتاح جديد، بذر مرة واحدة من
   البيانات القديمة، استحقاق/إدراج لا يتكرر بمعرّف ثابت، والمفتاح القديم
   taha_event_log لا يُعدّل ولا يُحذف ولا يُصفَّر.

   الغرض: السقف ٥٠٠ في localStorage يُسقط الأقدم. هنا يُحفظ حتى ٥٠٠٠ حدث،
   ويبقى ما تقرأه الواجهة الحالية كما هو (آخر ٥٠٠) بلا تغيير سلوك.

   هذا الملف لا يفعل شيئًا وحده: يُنشأ المخزن عبر TahaEventStore.createStore
   بأدوات تخزين قابلة للحقن، حتى يُختبر في Node بأدوات وهمية.
   ========================================================================= */
(function (root, factory) {
    if (typeof module === "object" && module.exports) { module.exports = factory(); }
    else { root.TahaEventStore = factory(); }
})(typeof self !== "undefined" ? self : this, function () {

    "use strict";

    var LEGACY_KEY = "taha_event_log";
    var MARK_KEY = "taha_eventlog_migrated_v1";
    var STORE_MAX = 5000;     /* سقف الاحتفاظ في IndexedDB */
    var READ_WINDOW = 500;    /* ما تقرأه الواجهة الحالية (بلا تغيير سلوك) */
    var ORIGIN_LEGACY = "localstorage-v1";
    var ORIGIN_LIVE = "live";

    /* ---------- أدوات مساعدة ---------- */

    function fnv1a(str) {
        var h = 0x811c9dc5 >>> 0;
        for (var i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 0x01000193) >>> 0;
        }
        return ("00000000" + h.toString(16)).slice(-8);
    }

    /* معرّف ثابت للحدث القديم: الموضع + بصمة المحتوى.
       الموضع يضمن الترتيب، والبصمة تكشف تغيّر المحتوى في نفس الموضع. */
    function legacyId(entry, index) {
        var payload = "";
        try { payload = JSON.stringify(entry); } catch (e) { payload = String(entry); }
        return "ls1-" + index + "-" + fnv1a(String(entry && entry.ts) + "|" + payload);
    }

    function toRecord(entry, index, origin) {
        return {
            id: origin === ORIGIN_LEGACY ? legacyId(entry, index) : origin + "-" + index + "-" + fnv1a(String(entry && entry.ts) + "|" + safeStringify(entry)),
            seq: index,
            ts: (entry && entry.ts) || null,
            origin: origin,
            payload: entry
        };
    }

    function safeStringify(v) {
        try { return JSON.stringify(v); } catch (e) { return String(v); }
    }

    function sortRecords(records) {
        return records.slice().sort(function (a, b) {
            var ta = a.ts || "", tb = b.ts || "";
            if (ta < tb) return -1;
            if (ta > tb) return 1;
            return (a.seq || 0) - (b.seq || 0);
        });
    }

    /* ---------- المخزن ---------- */

    function createStore(adapters) {
        var legacy = adapters.legacy;   /* { read():array, write(array):void } */
        var meta = adapters.meta;       /* { get(k), set(k,v) } */
        var idb = adapters.idb;         /* { putMany(recs), getAll(), count(), deleteOldest(n) } */
        var now = adapters.now || function () { return new Date().toISOString(); };
        var markKey = adapters.markKey || MARK_KEY;

        var mirror = [];        /* ما تقرأه loadEventLog() */
        var hydrated = false;
        var mode = "legacy";    /* legacy | idb */

        function readMarker() {
            try { return JSON.parse(meta.get(markKey) || "null"); } catch (e) { return null; }
        }

        /* تحويل مرة واحدة: يقرأ المصفوفة القديمة ويكتب كل حدث في IndexedDB
           بمعرّف ثابت. الإدراج بـput ⇒ تشغيله مرتين لا يضاعف شيئًا. */
        function migrateOnce() {
            var marker = readMarker();
            if (marker && marker.done) { return Promise.resolve({ ok: true, skipped: true, marker: marker }); }
            var list = legacy.read() || [];
            var records = list.map(function (e, i) { return toRecord(e, i, ORIGIN_LEGACY); });
            return idb.putMany(records).then(function () {
                return idb.count();
            }).then(function (total) {
                if (total < records.length) {
                    throw new Error("conversion incomplete: stored " + total + " of " + records.length);
                }
                var newMarker = { done: true, at: now(), count: records.length, maxIndex: records.length - 1, storeMax: STORE_MAX };
                meta.set(markKey, JSON.stringify(newMarker));
                return { ok: true, skipped: false, converted: records.length, marker: newMarker };
            });
        }

        /* استيراد ذيل جديد أُضيف إلى المفتاح القديم بعد الترحيل
           (مثلاً نسخة قديمة من التطبيق كتبت أحداثًا بعد التحديث). */
        function syncLegacyTail() {
            var marker = readMarker();
            if (!marker || !marker.done) { return migrateOnce(); }
            var list = legacy.read() || [];
            var from = (typeof marker.maxIndex === "number" ? marker.maxIndex : -1) + 1;
            if (list.length <= from) { return Promise.resolve({ ok: true, imported: 0 }); }
            var records = [];
            for (var i = from; i < list.length; i++) { records.push(toRecord(list[i], i, ORIGIN_LEGACY)); }
            return idb.putMany(records).then(function () {
                var m = readMarker();
                m.maxIndex = list.length - 1;
                m.count = list.length;
                m.at = now();
                meta.set(markKey, JSON.stringify(m));
                return { ok: true, imported: records.length };
            });
        }

        /* ملء المرآة المتزامنة من IndexedDB (عند الإقلاع). حتى تنتهي،
           المرآة = المفتاح القديم، فتعمل لوحة المعلم فورًا كما اليوم. */
        function hydrate() {
            mirror = (legacy.read() || []).slice(-READ_WINDOW);
            return idb.getAll().then(function (records) {
                var sorted = sortRecords(records || []);
                if (sorted.length) {
                    mirror = sorted.slice(-READ_WINDOW).map(function (r) { return r.payload; });
                    mode = "idb";
                }
                hydrated = true;
                return mirror.length;
            }).catch(function () {
                hydrated = true;
                mode = "legacy";
                return mirror.length;
            });
        }

        /* إضافة حدث: المرآة والمفتاح القديم فورًا (متزامن، لا يكسر شيئًا)،
           ثم IndexedDB في الخلفية. فشل IndexedDB لا يُفقد الحدث لأنه في
           المفتاح القديم. */
        function append(entry) {
            var full = Object.assign({}, entry);
            if (!full.ts) { full.ts = now(); }
            mirror.push(full);
            if (mirror.length > READ_WINDOW) { mirror.splice(0, mirror.length - READ_WINDOW); }
            var legacyList = legacy.read() || [];
            legacyList.push(full);
            if (legacyList.length > READ_WINDOW) { legacyList.splice(0, legacyList.length - READ_WINDOW); }
            legacy.write(legacyList);
            var seq = legacyList.length - 1;
            idb.putMany([toRecord(full, seq, ORIGIN_LIVE)]).then(function () {
                return idb.count();
            }).then(function (total) {
                if (total > STORE_MAX) { return idb.deleteOldest(total - STORE_MAX); }
            }).catch(function () { /* يبقى الحدث في المفتاح القديم */ });
            return full;
        }

        function sync() { return mirror.slice(); }

        function stats() {
            return { hydrated: hydrated, mode: mode, mirror: mirror.length, readWindow: READ_WINDOW, storeMax: STORE_MAX, marker: readMarker(), markKey: markKey };
        }

        return {
            migrateOnce: migrateOnce,
            syncLegacyTail: syncLegacyTail,
            hydrate: hydrate,
            append: append,
            sync: sync,
            stats: stats,
            constants: { LEGACY_KEY: LEGACY_KEY, MARK_KEY: MARK_KEY, STORE_MAX: STORE_MAX, READ_WINDOW: READ_WINDOW }
        };
    }

    /* ---------- الأدوات الحقيقية (المتصفح) ---------- */

    function realAdapters(options) {
        options = options || {};
        var DB_NAME = options.dbName || "taha_eventlog";
        var STORE = "events";
        var legacyKey = options.legacyKey || LEGACY_KEY;
        var markKey = options.markKey || MARK_KEY;
        var dbPromise = null;

        function openDB() {
            if (dbPromise) { return dbPromise; }
            dbPromise = new Promise(function (resolve, reject) {
                if (typeof indexedDB === "undefined") { reject(new Error("no indexedDB")); return; }
                var req = indexedDB.open(DB_NAME, 1);
                req.onupgradeneeded = function () {
                    var db = req.result;
                    if (!db.objectStoreNames.contains(STORE)) {
                        var os = db.createObjectStore(STORE, { keyPath: "id" });
                        os.createIndex("by_ts", "ts", { unique: false });
                        os.createIndex("by_seq", "seq", { unique: false });
                    }
                };
                req.onsuccess = function () { resolve(req.result); };
                req.onerror = function () { reject(req.error || new Error("open failed")); };
            });
            return dbPromise;
        }

        function tx(mode) {
            return openDB().then(function (db) {
                return db.transaction(STORE, mode).objectStore(STORE);
            });
        }

        var idb = {
            putMany: function (records) {
                if (!records.length) { return Promise.resolve(); }
                return tx("readwrite").then(function (os) {
                    return new Promise(function (resolve, reject) {
                        records.forEach(function (r) { os.put(r); });
                        os.transaction.oncomplete = function () { resolve(); };
                        os.transaction.onerror = function () { reject(os.transaction.error); };
                    });
                });
            },
            getAll: function () {
                return tx("readonly").then(function (os) {
                    return new Promise(function (resolve, reject) {
                        var req = os.getAll();
                        req.onsuccess = function () { resolve(req.result || []); };
                        req.onerror = function () { reject(req.error); };
                    });
                });
            },
            count: function () {
                return tx("readonly").then(function (os) {
                    return new Promise(function (resolve, reject) {
                        var req = os.count();
                        req.onsuccess = function () { resolve(req.result || 0); };
                        req.onerror = function () { reject(req.error); };
                    });
                });
            },
            deleteOldest: function (n) {
                if (n <= 0) { return Promise.resolve(0); }
                return tx("readwrite").then(function (os) {
                    return new Promise(function (resolve, reject) {
                        var deleted = 0;
                        var req = os.index("by_seq").openCursor();
                        req.onsuccess = function () {
                            var cur = req.result;
                            if (!cur || deleted >= n) { resolve(deleted); return; }
                            cur.delete();
                            deleted++;
                            cur.continue();
                        };
                        req.onerror = function () { reject(req.error); };
                    });
                });
            }
        };

        var legacy = {
            read: function () {
                try { var v = JSON.parse(localStorage.getItem(legacyKey) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
            },
            write: function (list) {
                try { localStorage.setItem(legacyKey, JSON.stringify(list)); } catch (e) { /* ممتلئ */ }
            }
        };

        var meta = {
            get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
            set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ممتلئ */ } }
        };

        return { legacy: legacy, meta: meta, idb: idb, markKey: markKey, legacyKey: legacyKey };
    }

    return { createStore: createStore, realAdapters: realAdapters, constants: { LEGACY_KEY: LEGACY_KEY, MARK_KEY: MARK_KEY, STORE_MAX: STORE_MAX, READ_WINDOW: READ_WINDOW } };
});
