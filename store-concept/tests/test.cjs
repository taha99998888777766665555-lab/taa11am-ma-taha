/* اختبار منطق المتجر — بيانات اصطناعية، تخزين في الذاكرة.
   التشغيل: node store-concept/tests/test.cjs */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const mod = require(path.join(__dirname, "..", "store.js"));

function mem() {
    const box = { s: null };
    return { box, adapters: { read: () => box.s, write: (v) => { box.s = JSON.parse(JSON.stringify(v)); } } };
}
const results = [];
function record(name, fn) { try { fn(); results.push({ name, ok: true }); } catch (e) { results.push({ name, ok: false, err: e.message }); } }

/* 1) عناصر المتجر الحالي محفوظة بمعرّفاتها وأسعارها */
record("all 11 current store items are preserved with original ids and costs", () => {
    const expected = {
        bg_ocean: 20, bg_space: 30, bg_forest: 30, char_cat: 15, char_bear: 15, char_bunny: 15,
        char_unicorn: 40, sticker_star: 10, sticker_heart: 10, sticker_rainbow: 15, sticker_trophy: 15
    };
    const cat = mod.catalog();
    Object.keys(expected).forEach((id) => {
        const it = cat.filter(x => x.id === id)[0];
        assert.ok(it, "missing legacy item " + id);
        assert.strictEqual(it.cost, expected[id], "cost changed for " + id);
        assert.strictEqual(it.legacy, true);
    });
});

/* 2) التصنيفات المطلوبة */
record("catalog covers clothes, accessories, bags, room and badges", () => {
    const ids = mod.categories.map(c => c.id);
    ["clothes", "accessories", "bags", "room", "badges"].forEach(c => assert.ok(ids.includes(c), "missing category " + c));
});

/* 3) الشراء بالجهد */
record("buying with effort deducts effort and adds ownership", () => {
    const st = mod.createStore(mem().adapters);
    const before = st.wallet().effort;
    const r = st.buy("acc_cap");
    assert.strictEqual(r.bought, true);
    assert.strictEqual(r.wallet, before - 25);
    assert.ok(st.state().owned.includes("acc_cap"));
});

/* 4) الشارات لا تُشترى — في المنطق لا في الواجهة فقط */
record("mastery and independence badges cannot be bought", () => {
    const m = mem(); const st = mod.createStore(m.adapters);
    const w0 = st.wallet();
    assert.throws(() => st.buy("badge_mastery_letters"), e => e.code === "NOT_PURCHASABLE");
    assert.throws(() => st.buy("badge_independence"), e => e.code === "NOT_PURCHASABLE");
    assert.deepStrictEqual(st.wallet(), w0, "wallets must not change");
    assert.strictEqual(st.state().owned.length, 0);
});

/* 5) الرصيد الناقص */
record("insufficient effort is refused with no change", () => {
    const st = mod.createStore(mem().adapters);
    st.buy("room_shelf");                                       /* ٧٠ ⇒ يبقى ٥٠ */
    assert.strictEqual(st.wallet().effort, 50);
    assert.throws(() => st.buy("wear_scholar_coat"), e => e.code === "INSUFFICIENT");  /* ٦٠ > ٥٠ */
    assert.strictEqual(st.wallet().effort, 50, "wallet unchanged after a refused purchase");
    assert.ok(!st.state().owned.includes("wear_scholar_coat"));
});

/* 6) لا خصم مزدوج */
record("buying twice charges once", () => {
    const st = mod.createStore(mem().adapters);
    st.buy("acc_glasses");
    const after = st.wallet().effort;
    const r = st.buy("acc_glasses");
    assert.strictEqual(r.bought, false);
    assert.strictEqual(st.wallet().effort, after);
    assert.strictEqual(st.state().purchases.filter(p => p.id === "acc_glasses").length, 1);
});

/* 7) التعيين يتطلب الملكية */
record("equipping an unowned item is refused", () => {
    const st = mod.createStore(mem().adapters);
    assert.throws(() => st.equip("bag_mesk"), e => e.code === "NOT_OWNED");
});

/* 8) التعيين يستبدل داخل الخانة */
record("equipping replaces the previous item in the same slot", () => {
    const st = mod.createStore(mem().adapters);
    st.buy("acc_cap"); st.equip("acc_cap");
    st.buy("acc_glasses"); st.equip("acc_glasses");
    assert.strictEqual(st.state().equipped.accessories, "acc_glasses");
    assert.strictEqual(Object.keys(st.state().equipped).length, 1);
});

/* 9) المحافظ لا تتأثر إلا بالجهد */
record("purchases never touch mastery or independence", () => {
    const st = mod.createStore(mem().adapters);
    st.buy("acc_cap"); st.buy("acc_glasses"); st.buy("bag_letters");
    const w = st.wallet();
    assert.strictEqual(w.mastery, 14);
    assert.strictEqual(w.independence, 9);
});

/* 10) نسخة احتياطية: لا فقد ولا مضاعفة */
record("export and import are idempotent and never sum wallets", () => {
    const a = mem(); const stA = mod.createStore(a.adapters);
    stA.buy("acc_cap");
    const snap = stA.exportState();
    const b = mem(); const stB = mod.createStore(b.adapters);
    const first = stB.importState(snap);
    const second = stB.importState(snap);
    assert.strictEqual(first.added, 1);
    assert.strictEqual(second.added, 0);
    assert.strictEqual(stB.wallet().effort, 120, "wallet takes the max, never the sum");
    assert.strictEqual(stB.state().owned.length, 1);
});

/* 11) سلامة الحالة */
record("integrity reports no unknown items, no negative wallet, no purchased badge", () => {
    const st = mod.createStore(mem().adapters);
    st.buy("acc_cap");
    const chk = st.integrity();
    assert.strictEqual(chk.unknownItems.length, 0);
    assert.strictEqual(chk.negativeWallets.length, 0);
    assert.strictEqual(chk.purchasedBadges.length, 0);
    assert.strictEqual(chk.owned, 1);
});

/* 12) الواجهة تعلن القاعدة وتفصل الشارات وتبقى دراسة لا تعديلًا */
record("UI states the rule, gives badges no buy action, and stays a study", () => {
    const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
    assert.ok(html.includes("يُشترى بالجهد فقط"), "rule text missing");
    assert.ok(html.includes("لا تُشترى"), "badge section label missing");
    assert.ok(html.includes("المتجر الحالي مخفي"), "hidden current store note missing");
    assert.ok(!/buy\s*\(\s*['"]badge_/.test(html), "UI must not offer buying a badge");
    assert.ok(html.includes("mesk-bag") && html.includes("cert-log"), "study must link the bag and certificate log");
});

const failed = results.filter(r => !r.ok);
console.log("cases=" + results.length + " passed=" + (results.length - failed.length) + " failed=" + failed.length);
results.forEach(r => console.log((r.ok ? "PASS" : "FAIL") + "  " + r.name + (r.ok ? "" : "  -> " + r.err)));
if (failed.length) process.exitCode = 1;
