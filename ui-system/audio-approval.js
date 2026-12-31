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
    var registry = null;      /* {items:{id:{...}}} أو null */
    var loaded = false;
    var failed = false;

    function normalize(id) { return String(id == null ? "" : id).trim(); }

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
        var id = normalize(item.id);
        if (registry && registry.items && id && Object.prototype.hasOwnProperty.call(registry.items, id)) {
            /* السجل حاكم حين يوجد بند للعنصر: سحب الاعتماد يمنع الزر حتى لو بقي الوسم */
            var rec = registry.items[id];
            return !!(rec && rec.revoked !== true);
        }
        /* الوسم داخل البيانات — السلوك القائم قبل هذا الملف */
        return item.approved === true && !!item.audio;
    }

    /* لماذا لا يوجد زر؟ نص للمعلم/السجل لا للطفل */
    function reason(item) {
        if (!item) return "لا عنصر";
        if (!has(item)) return "لا تسجيل معتمد لهذا العنصر";
        return "";
    }

    function source() {
        if (registry && registry.source) return "سجل الاعتماد: " + registry.source;
        return "وسوم البيانات (approved + audio) — السجل غير مربوط بعد";
    }

    global.TA_AUDIO_APPROVAL = {
        load: load,
        has: has,
        reason: reason,
        setRegistry: setRegistry,
        source: source,
        status: function () { return { loaded: loaded, failed: failed, entries: registry && registry.items ? Object.keys(registry.items).length : 0 }; }
    };
})(window);
