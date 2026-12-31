/* =========================================================
   audio-approval.js — مصدر اعتماد التسجيلات (د-١٢)
   ---------------------------------------------------------
   الغرض: زر «استمع» لا يظهر إلا لعنصر له تسجيل معتمد فعلًا.
   المصدر قابل للربط: سجل العامل ٦ (سجل الحقوق / عقد التسجيل) يُملأ في
   ui-system/audio-approval.json بهذا الشكل:

   {
     "schema": "ta-audio-approval/1",
     "source": "rights-ledger/... أو recording-contract/...",
     "items": {
       "s01": { "file": "assets/audio/...mp3", "sha256": "…",
                "approvedBy": "…", "approvedAt": "2026-12-31", "scope": "…" }
     }
   }

   وحتى يوجد السجل، يعمل المصدر على وسوم البيانات نفسها: العنصر يُعدّ
   معتمدًا إذا كان فيه `approved === true` وله `audio`. أي أن السلوك
   اليوم لا يتغيّر، لكن الشرط صار في مكان واحد قابلًا للاستبدال.
   ========================================================= */
(function (global) {
    "use strict";

    var REGISTRY_URL = "ui-system/audio-approval.json";
    var registry = null;      /* {items:{"lesson:id":{...}}} أو null */
    var lesson = "";          /* بادئة الدرس الحالي: wbk2 / wbk3 / wbk4 */
    var loaded = false;
    var failed = false;

    function normalize(id) { return String(id == null ? "" : id).trim(); }

    /* بادئة الدرس: تُضبط مرة عند فتح الدرس، فيصير المفتاح "wbk4:s03" */
    function setLesson(name) { lesson = String(name || "").trim(); return lesson; }

    function keyOf(item) {
        var id = normalize(item && item.id);
        if (!id) return "";
        return lesson ? lesson + ":" + id : id;
    }

    function entryFor(item) {
        if (!registry || !registry.items) return null;
        var k = keyOf(item);
        if (k && Object.prototype.hasOwnProperty.call(registry.items, k)) return registry.items[k];
        var plain = normalize(item && item.id);
        if (plain && Object.prototype.hasOwnProperty.call(registry.items, plain)) return registry.items[plain];
        return null;
    }

    function setRegistry(data) {
        registry = (data && data.items) ? data : null;
        loaded = true;
        return registry;
    }

    /* تحميل السجل مرة واحدة. غيابه ليس خطأ: يعود المصدر إلى وسوم البيانات. */
    function load() {
        if (loaded) return Promise.resolve(registry);
        loaded = true;
        if (typeof fetch !== "function") { failed = true; return Promise.resolve(null); }
        return fetch(REGISTRY_URL, { cache: "no-cache" })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (data) { registry = (data && data.items) ? data : null; return registry; })
            .catch(function () { failed = true; registry = null; return null; });
    }

    /* هل لهذا العنصر تسجيل معتمد؟ */
    function has(item) {
        if (!item) return false;
        var rec = entryFor(item);
        if (rec) {
            /* السجل حاكم حين يوجد بند للعنصر:
               withheld = معروف للسجل ومرفوض · revoked = سُحب اعتماده — لا زر في الحالتين */
            if (rec.status === "withheld" || rec.revoked === true) return false;
            if (rec.status === "approved" || rec.file || rec.sha256) return true;
            return false;
        }
        /* لا بند في السجل: الوسم داخل البيانات — السلوك القائم قبل هذا الملف */
        return item.approved === true && !!item.audio;
    }

    /* لماذا لا يوجد زر؟ نص للمعلم/السجل لا للطفل */
    function reason(item) {
        if (!item) return "لا عنصر";
        var rec = entryFor(item);
        if (rec && rec.status === "withheld") return "التسجيل مرفوض/موقوف في سجل الحقوق — لا زر";
        if (rec && rec.revoked === true) return "سُحب اعتماد التسجيل — لا زر";
        if (!has(item)) return "لا تسجيل معتمد لهذا العنصر";
        return "";
    }

    function source() {
        if (registry && registry.source) return "سجل الاعتماد: " + registry.source + (lesson ? " · الدرس " + lesson : "");
        return "وسوم البيانات (approved + audio) — السجل غير مربوط بعد";
    }

    global.TA_AUDIO_APPROVAL = {
        load: load,
        has: has,
        setLesson: setLesson,
        keyOf: keyOf,
        reason: reason,
        setRegistry: setRegistry,
        source: source,
        status: function () { return { loaded: loaded, failed: failed, entries: registry && registry.items ? Object.keys(registry.items).length : 0 }; }
    };
})(window);
