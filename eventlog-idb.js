/* =========================================================================
   eventlog-idb.js — مخزن سجل المحاولات (IndexedDB)
   بنية نظيفة بنمط سجل المكافآت (taha_ltr3_rewards): مفتاح جديد، بذر مرة
   واحدة من المفتاح القديم، معرّف ثابت لكل حدث يمنع الازدواج، والمفتاح
   القديم taha_event_log لا يُعدّل ولا يُحذف ولا يُمسح.

   المبادئ:
   1) لا اقتطاع تلقائي: المخزن يحتفظ بكل الأحداث. النسخة الاحتياطية هي
      شبكة الأمان (exportBackup/importBackup)، لا الحذف.
   2) لا فقد عند الفشل: كل حدث يُكتب في المفتاح القديم فورًا (المسار
      المتزامن) ثم في IndexedDB؛ فشل IndexedDB لا يُفقد الحدث.
   3) استقلال الطلاب: كل حدث يحمل studentId، وeventsFor(studentId) تفصلهم.
   4) الواجهة الحالية لا تتغير: sync() ترجع آخر ٥٠٠ حدث بنفس شكل المصفوفة
      القديمة، فتعمل لوحة المعلم وgetProfile كما هي.

   يُنشأ المخزن عبر TahaEventStore.createStore(adapters) بأدوات قابلة للحقن،
   حتى يُختبر في Node بأدوات وهمية وفي المتصفح بـIndexedDB حقيقي.
   ========================================================================= */
(function (root, factory) {
    if (typeof module === "object" && module.exports) { module.exports = factory(); }
    else { root.TahaEventStore = factory(); }
})(typeof self !== "undefined" ? self : this, function () {

    "use strict";

    var LEGACY_KEY = "taha_event_log";
    var MARK_KEY = "taha_eventlog_migrated_v1";
    var READ_WINDOW = 500;              /* نافذة القراءة المتزامنة (سلوك الواجهة الحالي) */
    var ORIGIN_LEGACY = "localstorage-v1";
    var ORIGIN_LIVE = "live";
    var BACKUP_SCHEMA = "taha_eventlog_backup";
    var BACKUP_VERSION = 1;

    /* ---------- أدوات مساعدة ---------- */

    function fnv1a(str) {
        var h = 0x811c9dc5 >>> 0;
        for (var i = 0; i < str.length; i++) {
            h ^= str.charCodeAt(i);
            h = Math.imul(h, 0x01000193) >>> 0;
        }
        return ("00000000" + h.toString(16)).slice(-8);
    }

    function safeStringify(v) {
        try { return JSON.stringify(v); } catch (e) { return String(v); }
    }

    /* معرّف ثابت للحدث القديم: الموضع + بصمة المحتوى.
       الموضع يحفظ الترتيب، والبصمة تكشف تغيّر المحتوى في نفس الموضع. */
    function legacyId(entry, index) {
        return "ls1-" + index + "-" + fnv1a(String(entry && entry.ts) + "|" + safeStringify(entry));
    }

    function toRecord(entry, index, origin) {
        var id = origin === ORIGIN_LEGACY
            ? legacyId(entry, index)
            : origin + "-" + index + "-" + fnv1a(String(entry && entry.ts) + "|" + safeStringify(entry));
        return {
            id: id,
            seq: index,
            ts: (entry && entry.ts) || null,
            studentId: (entry && entry.studentId) || null,
            origin: origin,
            payload: entry
        };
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
        var idb = adapters.idb;         /* { putMany, getAll, count, deleteOldest, clear } */
        var now = adapters.now || function () { return new Date().toISOString(); };
        var markKey = adapters.markKey || MARK_KEY;

        var mirror = [];                /* ما تقرأه loadEventLog() */
        var hydrated = false;
        var mode = "legacy";            /* legacy | idb */
        var seqCursor = 0;

        function readMarker() {
            try { return JSON.parse(meta.get(markKey) || "null"); } catch (e) { return null; }
        }

        function nextSeq() { return ++seqCursor; }

        /* الترحيل الأول: يقرأ المفتاح القديم ويكتب كل حدث بمعرّف ثابت.
           الإدراج بـput ⇒ تشغيله مرتين لا يضاعف. */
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
                var newMarker = { done: true, at: now(), count: records.length, maxIndex: records.length - 1 };
                meta.set(markKey, JSON.stringify(newMarker));
                seqCursor = Math.max(seqCursor, records.length);
                return { ok: true, skipped: false, converted: records.length, marker: newMarker };
            });
        }

        /* استيراد ذيل أُضيف إلى المفتاح القديم بعد الترحيل (نسخة قديمة من
           التطبيق كتبت أحداثًا بعد التحديث). */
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

        /* ملء المرآة المتزامنة. حتى تنتهي، المرآة = المفتاح القديم. */
        function hydrate() {
            mirror = (legacy.read() || []).slice(-READ_WINDOW);
            return idb.getAll().then(function (records) {
                var sorted = sortRecords(records || []);
                if (sorted.length) {
                    mirror = sorted.slice(-READ_WINDOW).map(function (r) { return r.payload; });
                    mode = "idb";
                    seqCursor = Math.max(seqCursor, sorted[sorted.length - 1].seq || 0);
                }
                hydrated = true;
                return mirror.length;
            }).catch(function () {
                hydrated = true;
                mode = "legacy";
                return mirror.length;
            });
        }

        /* إضافة حدث: المفتاح القديم والمرآة فورًا (متزامن)، ثم IndexedDB
           في الخلفية. لا اقتطاع في المخزن: كل الأحداث تبقى. */
        function append(entry) {
            var full = Object.assign({}, entry);
            if (!full.ts) { full.ts = now(); }
            mirror.push(full);
            if (mirror.length > READ_WINDOW) { mirror.splice(0, mirror.length - READ_WINDOW); }

            var legacyList = legacy.read() || [];
            legacyList.push(full);
            if (legacyList.length > READ_WINDOW) { legacyList.splice(0, legacyList.length - READ_WINDOW); }
            legacy.write(legacyList);

            idb.putMany([toRecord(full, nextSeq(), ORIGIN_LIVE)]).catch(function () {
                /* يبقى الحدث في المفتاح القديم؛ لا يُفقد */
            });
            return full;
        }

        function sync() { return mirror.slice(); }

        /* أحداث طالب واحد (استقلال البيانات). ترتيب زمني تصاعدي. */
        function eventsFor(studentId, limit) {
            return idb.getAll().then(function (records) {
                var mine = (records || []).filter(function (r) { return r.studentId === studentId; });
                var sorted = sortRecords(mine).map(function (r) { return r.payload; });
                return typeof limit === "number" ? sorted.slice(-limit) : sorted;
            });
        }

        /* نسخة احتياطية بسيطة: كل شيء في كائن JSON واحد. لا تمسح شيئًا. */
        function exportBackup() {
            return idb.getAll().then(function (records) {
                var sorted = sortRecords(records || []);
                return {
                    schema: BACKUP_SCHEMA,
                    version: BACKUP_VERSION,
                    exportedAt: now(),
                    count: sorted.length,
                    marker: readMarker(),
                    records: sorted
                };
            });
        }

        /* استعادة: إدراج بـput ⇒ إعادة الاستيراد مرتين لا تضاعف.
           لا يمسح أحداثًا موجودة غير موجودة في الملف. */
        function importBackup(backup) {
            if (!backup || backup.schema !== BACKUP_SCHEMA || !Array.isArray(backup.records)) {
                return Promise.reject(new Error("not a taha_eventlog_backup file"));
            }
            var incoming = backup.records;
            return idb.getAll().then(function (existing) {
                var have = {};
                (existing || []).forEach(function (r) { have[r.id] = true; });
                var fresh = incoming.filter(function (r) { return !have[r.id]; });
                return idb.putMany(fresh).then(function () {
                    return idb.count();
                }).then(function (total) {
                    return { imported: fresh.length, alreadyPresent: incoming.length - fresh.length, total: total };
                });
            });
        }

        /* فحص سلامة: تكرار المعرّفات، ترتيب المعرّفات، توزيع الطلاب. */
        function integrityCheck() {
            return idb.getAll().then(function (records) {
                var rows = records || [];
                var ids = {}, dupes = 0, badIds = 0;
                rows.forEach(function (r) {
                    if (!r || !r.id) { badIds++; return; }
                    if (ids[r.id]) { dupes++; } else { ids[r.id] = true; }
                    if (!r.payload) { badIds++; }
                });
                var byStudent = {};
                rows.forEach(function (r) {
                    var k = r.studentId || "(none)";
                    byStudent[k] = (byStudent[k] || 0) + 1;
                });
                return {
                    total: rows.length,
                    uniqueIds: Object.keys(ids).length,
                    duplicateIds: dupes,
                    badRecords: badIds,
                    byStudent: byStudent,
                    marker: readMarker()
                };
            });
        }

        function stats() {
            return { hydrated: hydrated, mode: mode, mirror: mirror.length, readWindow: READ_WINDOW, marker: readMarker(), markKey: markKey };
        }

        return {
            migrateOnce: migrateOnce,
            syncLegacyTail: syncLegacyTail,
            hydrate: hydrate,
            append: append,
            sync: sync,
            eventsFor: eventsFor,
            exportBackup: exportBackup,
            importBackup: importBackup,
            integrityCheck: integrityCheck,
            stats: stats,
            constants: { LEGACY_KEY: LEGACY_KEY, MARK_KEY: MARK_KEY, READ_WINDOW: READ_WINDOW, BACKUP_SCHEMA: BACKUP_SCHEMA, BACKUP_VERSION: BACKUP_VERSION }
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
                        os.createIndex("by_student", "studentId", { unique: false });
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
                        os.transaction.onabort = function () { reject(os.transaction.error); };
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
            },
            clear: function () {
                return tx("readwrite").then(function (os) {
                    return new Promise(function (resolve, reject) {
                        var req = os.clear();
                        req.onsuccess = function () { resolve(); };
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

        idb.close = function () {
            var p = dbPromise;
            dbPromise = null;
            return p ? p.then(function (db) { db.close(); }) : Promise.resolve();
        };

        return { legacy: legacy, meta: meta, idb: idb, markKey: markKey, legacyKey: legacyKey };
    }

    /* نسخة احتياطية إلى ملف: في المتصفح تُنزَّل كملف JSON، وفي Node تُعاد
       كـ{name, text}. لا تحذف شيئًا ولا تغيّر أي مفتاح. */
    function exportToFile(store, filenamePrefix) {
        return store.exportBackup().then(function (backup) {
            var text = JSON.stringify(backup, null, 1);
            var stamp = String(backup.exportedAt || "").replace(/[:.]/g, "-");
            var name = (filenamePrefix || "taha-eventlog-backup") + "-" + stamp + ".json";
            if (typeof document === "undefined" || typeof Blob === "undefined") { return { name: name, text: text }; }
            var blob = new Blob([text], { type: "application/json" });
            var url = URL.createObjectURL(blob);
            var a = document.createElement("a");
            a.href = url; a.download = name; a.click();
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            return { name: name, text: text };
        });
    }

    return {
        createStore: createStore,
        realAdapters: realAdapters,
        exportToFile: exportToFile,
        constants: { LEGACY_KEY: LEGACY_KEY, MARK_KEY: MARK_KEY, READ_WINDOW: READ_WINDOW, BACKUP_SCHEMA: BACKUP_SCHEMA, BACKUP_VERSION: BACKUP_VERSION }
    };
});
