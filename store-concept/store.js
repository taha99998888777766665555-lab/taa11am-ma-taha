/* =========================================================================
   store.js — دراسة المتجر الجديد (نموذج تطويري، بيانات اصطناعية)
   يبني على المتجر القائم في التطبيق عند a7e8450:
     STORE_ITEMS = ١١ عنصرًا (٣ خلفيات، ٤ شخصيات، ٤ ملصقات)، العملة نجوم
     (taha_app_stars)، الشراء عبر BaytLedger.buy(id,cost) وسجل ملكية
     (taha_store_owned) وتعيين (taha_store_equipped).

   ما يُحفظ: كل عناصر المتجر الحالي بمعرّفاتها وأسعارها ومنطق الشراء
   (ملكية + تعيين + منع الشراء المكرر + رفض الرصيد الناقص).
   ما يُضاف: تصنيفات قابلة للاستخدام الفعلي (ملابس، إكسسوارات، حقائب،
   تزيين غرفة الشخصية) وثلاث محافظ منفصلة.
   القاعدة: الجهد يُشترى به. الإتقان والاستقلالية لا يُشترى أيٌّ منهما —
   تظهران كشارات فقط، والشراء بهما مرفوض في المنطق لا في الواجهة فقط.
   ========================================================================= */
(function (root, factory) {
    if (typeof module === "object" && module.exports) { module.exports = factory(); }
    else { root.StoreConcept = factory(); }
})(typeof self !== "undefined" ? self : this, function () {
    "use strict";

    var SCHEMA = "taa_store_concept_v1";
    var RULE = "يُشترى بالجهد فقط. الإتقان والاستقلالية شارات تُكتسب ولا تُشترى.";
    var SLOTS = { clothes: "clothes", accessory: "accessory", bag: "bag", room: "room" };

    /* العناصر الحالية كما هي في التطبيق (لا تُحذف ولا تُعاد تسميتها). */
    var LEGACY = [
        { id: "bg_ocean", type: "background", name: "المحيط", cost: 20, category: "room", art: { kind: "wall", color: "#1e5f8a" }, legacy: true },
        { id: "bg_space", type: "background", name: "الفضاء", cost: 30, category: "room", art: { kind: "wall", color: "#1b2140" }, legacy: true },
        { id: "bg_forest", type: "background", name: "الغابة", cost: 30, category: "room", art: { kind: "wall", color: "#1f4632" }, legacy: true },
        { id: "char_cat", type: "character", name: "قطة", cost: 15, category: "accessories", art: { kind: "mascot", color: "#d9a05b" }, legacy: true },
        { id: "char_bear", type: "character", name: "دب", cost: 15, category: "accessories", art: { kind: "mascot", color: "#8a6242" }, legacy: true },
        { id: "char_bunny", type: "character", name: "أرنب", cost: 15, category: "accessories", art: { kind: "mascot", color: "#cfd6de" }, legacy: true },
        { id: "char_unicorn", type: "character", name: "يونيكورن", cost: 40, category: "accessories", art: { kind: "mascot", color: "#b39ddb" }, legacy: true },
        { id: "sticker_star", type: "sticker", name: "ملصق نجمة", cost: 10, category: "accessories", art: { kind: "sticker", color: "#f0c04a" }, legacy: true },
        { id: "sticker_heart", type: "sticker", name: "ملصق قلب", cost: 10, category: "accessories", art: { kind: "sticker", color: "#e0654f" }, legacy: true },
        { id: "sticker_rainbow", type: "sticker", name: "ملصق قوس قزح", cost: 15, category: "accessories", art: { kind: "sticker", color: "#7d8cf5" }, legacy: true },
        { id: "sticker_trophy", type: "sticker", name: "ملصق كأس", cost: 15, category: "accessories", art: { kind: "sticker", color: "#e0a24f" }, legacy: true }
    ];

    var NEW_ITEMS = [
        { id: "wear_explorer_shirt", name: "قميص المستكشف", cost: 40, category: "clothes", art: { kind: "torso", color: "#3f7f6a" }, desc: "قميص عملي بأربعة جيوب" },
        { id: "wear_scholar_coat", name: "معطف العالم", cost: 60, category: "clothes", art: { kind: "torso", color: "#5b4a8a" }, desc: "معطف طويل بياقة" },
        { id: "wear_space_suit", name: "بدلة الفضاء", cost: 80, category: "clothes", art: { kind: "torso", color: "#c9d4e2" }, desc: "بدلة كاملة بخوذة" },
        { id: "acc_cap", name: "قبعة المستكشف", cost: 25, category: "accessories", art: { kind: "hat", color: "#c98b3a" } },
        { id: "acc_glasses", name: "نظارة القارئ", cost: 20, category: "accessories", art: { kind: "glasses", color: "#2f4a66" } },
        { id: "acc_scarf", name: "وشاح الحروف", cost: 30, category: "accessories", art: { kind: "scarf", color: "#c05a6a" } },
        { id: "bag_letters", name: "حقيبة الحروف", cost: 35, category: "bags", art: { kind: "bag", color: "#7a5c3a" }, desc: "جيب جانبي للبطاقات" },
        { id: "bag_mesk", name: "حقيبة مسك", cost: 50, category: "bags", art: { kind: "bag", color: "#2f6b5f" }, desc: "نفس شكل حقيبة الطالب" },
        { id: "room_rug", name: "سجادة الحلقة", cost: 30, category: "room", art: { kind: "floor", color: "#7b3f4a" } },
        { id: "room_shelf", name: "مكتبة صغيرة", cost: 70, category: "room", art: { kind: "prop", color: "#8a6a3f" } },
        { id: "room_stars", name: "نجوم السقف", cost: 45, category: "room", art: { kind: "prop", color: "#f0c04a" } },
        { id: "room_board", name: "لوحة الإنجازات", cost: 25, category: "room", art: { kind: "prop", color: "#3f6a99" } }
    ];

    /* شارات لا تُشترى: عملتها إتقان أو استقلالية. */
    var BADGES = [
        { id: "badge_mastery_letters", name: "شارة إتقان الحروف", currency: "mastery", category: "badges", purchasable: false, desc: "تُمنح بإتمام الحروف بمعيار الإتقان" },
        { id: "badge_mastery_numbers", name: "شارة إتقان الأرقام", currency: "mastery", category: "badges", purchasable: false, desc: "تُمنح بإتمام الأرقام بمعيار الإتقان" },
        { id: "badge_independence", name: "شارة الاستقلالية", currency: "independence", category: "badges", purchasable: false, desc: "تُمنح بثلاث جلسات بلا مساعدة" }
    ];

    var CATEGORIES = [
        { id: "clothes", title: "ملابس" },
        { id: "accessories", title: "إكسسوارات" },
        { id: "bags", title: "حقائب" },
        { id: "room", title: "تزيين الغرفة" },
        { id: "badges", title: "شارات (لا تُشترى)" }
    ];

    function catalog() {
        return LEGACY.concat(NEW_ITEMS).map(function (i) { return Object.assign({ currency: "effort", purchasable: true }, i); })
            .concat(BADGES.slice());
    }

    function emptyState() {
        return { schema: SCHEMA, student: { id: "stu_demo_001", name: "طالب تجريبي" },
            wallets: { effort: 120, mastery: 14, independence: 9 },
            owned: [], equipped: {}, purchases: [], rule: RULE };
    }

    function createStore(adapters) {
        var read = adapters.read, write = adapters.write, now = adapters.now || function () { return new Date().toISOString(); };
        var CAT = catalog();
        var byId = {};
        CAT.forEach(function (i) { byId[i.id] = i; });

        function load() {
            var s = read();
            if (!s || s.schema !== SCHEMA || !Array.isArray(s.owned)) { return emptyState(); }
            return s;
        }
        function save(s) { write(s); }

        function item(id) {
            var found = byId[id];
            if (!found) { throw new Error("عنصر غير موجود: " + id); }
            return found;
        }

        /* الشراء: بالجهد فقط. الشارات مرفوضة في المنطق. */
        function buy(id) {
            var it = item(id);
            if (it.purchasable === false) {
                var e = new Error("لا يُشترى: " + it.name + " شارة تُكتسب بالأداء لا بالشراء");
                e.code = "NOT_PURCHASABLE";
                throw e;
            }
            var s = load();
            if (s.owned.indexOf(id) !== -1) { return { bought: false, reason: "already-owned", state: s }; }
            if (s.wallets.effort < it.cost) {
                var e2 = new Error("رصيد الجهد غير كافٍ: يحتاج " + it.cost + " والمتاح " + s.wallets.effort);
                e2.code = "INSUFFICIENT";
                throw e2;
            }
            s.wallets.effort -= it.cost;
            s.owned.push(id);
            s.purchases.push({ id: id, cost: it.cost, currency: "effort", at: now() });
            save(s);
            return { bought: true, state: s, wallet: s.wallets.effort };
        }

        function equip(id) {
            var it = item(id);
            var s = load();
            if (s.owned.indexOf(id) === -1) {
                var e = new Error("لا يمكن تعيين عنصر غير مملوك: " + it.name);
                e.code = "NOT_OWNED";
                throw e;
            }
            var slot = it.category === "badges" ? "badge" : it.category;
            s.equipped[slot] = id;
            save(s);
            return { equipped: s.equipped, state: s };
        }

        function unequip(slot) {
            var s = load();
            delete s.equipped[slot];
            save(s);
            return s;
        }

        function wallet() { return load().wallets; }

        function exportState() { var s = load(); return { schema: SCHEMA, exportedAt: now(), state: s }; }

        function importState(payload) {
            if (!payload || payload.schema !== SCHEMA || !payload.state || !Array.isArray(payload.state.owned)) {
                throw new Error("ملف ليس نسخة متجر");
            }
            var s = load();
            var added = 0;
            payload.state.owned.forEach(function (id) { if (s.owned.indexOf(id) === -1) { s.owned.push(id); added++; } });
            /* المحافظ: تُؤخذ القيمة الأكبر فقط، فلا تُفقد ولا تُضاعف */
            ["effort", "mastery", "independence"].forEach(function (k) {
                var incoming = payload.state.wallets && Number(payload.state.wallets[k]);
                if (isFinite(incoming) && incoming > s.wallets[k]) { s.wallets[k] = incoming; }
            });
            save(s);
            return { added: added, owned: s.owned.length, wallets: s.wallets };
        }

        function integrity() {
            var s = load();
            var unknown = s.owned.filter(function (id) { return !byId[id]; });
            var negative = Object.keys(s.wallets).filter(function (k) { return s.wallets[k] < 0; });
            var badgeOwned = s.owned.filter(function (id) { return byId[id] && byId[id].purchasable === false; });
            return { owned: s.owned.length, unknownItems: unknown, negativeWallets: negative, purchasedBadges: badgeOwned, purchases: s.purchases.length };
        }

        return {
            catalog: function () { return CAT.slice(); },
            categories: function () { return CATEGORIES.slice(); },
            buy: buy, equip: equip, unequip: unequip, wallet: wallet,
            state: load, exportState: exportState, importState: importState, integrity: integrity,
            constants: { SCHEMA: SCHEMA, RULE: RULE, SLOTS: SLOTS }
        };
    }

    return { createStore: createStore, catalog: catalog, categories: CATEGORIES, legacyIds: LEGACY.map(function (i) { return i.id; }), constants: { SCHEMA: SCHEMA, RULE: RULE } };
});
