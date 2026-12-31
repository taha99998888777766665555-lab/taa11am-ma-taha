/* =========================================================
   screens.js — سجل الشاشات الموحّد (محمّل بيانات فقط)
   منصة «تعلم مع أ/ طه محمد» · فرع dev/ui-design-system
   ---------------------------------------------------------
   لا يلمس هذا الملف DOM ولا showScreen ولا السجل، ولا يُحمَّل في index.html
   حتى الآن: تسجيله في index.html خطوة مستقلة موثّقة (سطر واحد، أدناه).
   الاستخدام:
       <script src="ui-system/screens.js" defer></script>
       TAScreens.load().then(r => console.log(r.meta));
   ========================================================= */
(function (global) {
    "use strict";

    var url = (document.currentScript && document.currentScript.src) || "";
    var jsonUrl = url ? url.replace(/screens\.js(\?.*)?$/, "screens.json") : "ui-system/screens.json";
    var cache = null;

    function load() {
        if (cache) return Promise.resolve(cache);
        return fetch(jsonUrl, { cache: "no-cache" })
            .then(function (r) { if (!r.ok) throw new Error("screens.json: " + r.status); return r.json(); })
            .then(function (data) { cache = data; return data; });
    }

    function get(id) { return load().then(function (d) { return d.screens.filter(function (s) { return s.id === id; })[0] || null; }); }
    function byLevel(level) { return load().then(function (d) { return d.screens.filter(function (s) { return s.level === level; }); }); }
    function diff() { return load().then(function (d) { return d.diff; }); }

    global.TAScreens = { load: load, get: get, byLevel: byLevel, diff: diff };
})(window);
