// bag_rewards.mjs — المقتنيات والمكافآت داخل حقيبة مسك.
//
// منطق نقي (ES، بلا DOM، بلا ساعة داخلية): يُمرَّر الوقت من الخارج، والتخزين واجهة
// { get(key), set(key, value) } فيُختبر بمخزن وهمي بلا متصفح.
//
// ثلاث عملات مفصولة، وقواعدها ليست تفضيلًا تصميميًا بل قيود يفرضها هذا الملف:
//   * الجهد (effort)        يُكتسب بالمحاولة والوقت، وهو العملة الوحيدة للشراء.
//   * الإتقان (mastery)     يُكتسب بأداء صحيح متتابع، ولا يُشترى بأي ثمن.
//   * الاستقلالية (indep)   تُكتسب بأداء بلا مساعدة، ولا تُشترى بأي ثمن.
// وقيود ملزمة (تكليف المالك §7، ٣١ ديسمبر):
//   * لا تُسحب مكافأة بسبب خطأ: أي محاولة خاطئة لا تُنقص شيئًا أبدًا (applyAttempt لا يطرح).
//   * لا يُربط التواصل أو الاحتياجات الأساسية بأي مكافأة: addRule يرفض هذه الأهداف.
//
// المقتنيات كلها أصول قائمة في المستودع (assets/items_real، نسخ غير معدّلة من بنك صور
// التطبيق)، ولكل عنصر صف حقوق. لا رسم جديد هنا.

export const REWARD_TYPES = ['effort', 'mastery', 'independence'];
export const SLOTS = ['hat', 'badge', 'frame', 'bag']; // أماكن الظهور على الشخصية وفي الحقيبة
export const SCHEMA = 'mesk_rewards_v1';

// أهداف ممنوع ربط أي مكافأة بها (تكليف المالك: التواصل والاحتياجات الأساسية ليست مكافأة)
export const FORBIDDEN_REWARD_TARGETS = ['communication', 'basic_need', 'food', 'toilet', 'attention'];

// معيار الإتقان المعتمد في تصميم الحقيبة: أداء صحيح ≥ ٨٠٪ في ثلاث جلسات متتالية.
export const MASTERY_CRITERION = { minSessions: 3, minAccuracy: 0.8, consecutive: true };

const clamp0 = (n) => (Number.isFinite(n) && n > 0 ? Math.round(n) : 0);

export function emptyState(student) {
  return {
    schema: SCHEMA,
    version: 1,
    student: { id: student?.id || 'stu_demo_001', name: student?.name || 'طالب تجريبي (بيانات خيالية)' },
    coins: { effort: 0, mastery: 0, independence: 0 },
    owned: [],
    equipped: {},                 // slot -> itemId
    bag: [],                      // itemIds inside the bag, in slot order
    log: [],                      // append-only: never rewritten, never trimmed by an error
    attempts: [],                 // { correct, helped, sessionId, t } — the only source of mastery/independence
    rules: [],                    // reward rules that passed assertRuleAllowed
    issued: [],                   // certificate ids earned through mastery (see certificates module)
  };
}

export function createRewards({ catalog, store, now = () => Date.now(), state } = {}) {
  if (!Array.isArray(catalog) || !catalog.length) throw new Error('bag_rewards: catalog required');
  const byId = new Map(catalog.map((i) => [i.id, i]));
  let S = state ? normalize(state) : emptyState();
  let seq = 0;

  function normalize(raw) {
    const s = emptyState();
    const src = raw || {};
    s.student = { id: String(src.student?.id || s.student.id), name: String(src.student?.name || s.student.name) };
    REWARD_TYPES.forEach((t) => { s.coins[t] = clamp0(src.coins?.[t]); });
    s.owned = Array.isArray(src.owned) ? src.owned.filter((id) => byId.has(id)) : [];
    s.equipped = {};
    if (src.equipped && typeof src.equipped === 'object') {
      for (const [slot, id] of Object.entries(src.equipped)) if (SLOTS.includes(slot) && byId.has(id)) s.equipped[slot] = id;
    }
    s.bag = Array.isArray(src.bag) ? src.bag.filter((id) => byId.has(id) && s.owned.includes(id)) : [];
    s.log = Array.isArray(src.log) ? src.log.slice() : [];
    s.attempts = Array.isArray(src.attempts) ? src.attempts.slice() : [];
    s.rules = Array.isArray(src.rules) ? src.rules.slice() : [];
    s.issued = Array.isArray(src.issued) ? src.issued.slice() : [];
    return s;
  }

  const stamp = () => new Date(now()).toISOString();
  const log = (entry) => { S.log.push({ t: stamp(), ...entry }); };

  // ---------- القواعد الملزمة ----------
  function assertRuleAllowed(rule) {
    const target = String(rule?.target || '').toLowerCase();
    if (FORBIDDEN_REWARD_TARGETS.includes(target)) {
      throw new Error('bag_rewards: forbidden reward target "' + target + '" (communication and basic needs are never rewards)');
    }
    if (!REWARD_TYPES.includes(rule?.type)) throw new Error('bag_rewards: unknown reward type ' + rule?.type);
    if (rule.type !== 'effort' && rule.buyable) throw new Error('bag_rewards: mastery/independence are never purchasable');
    return true;
  }

  function addRule(rule) {
    assertRuleAllowed(rule);
    const r = { id: rule.id || 'rule-' + (++seq), type: rule.type, target: rule.target || 'learning', amount: clamp0(rule.amount) || 1, note: rule.note || '' };
    S.rules.push(r);
    log({ kind: 'rule-added', rule: r });
    return r;
  }

  // ---------- الكسب ----------
  // المحاولة هي المصدر الوحيد. الخطأ لا يطرح شيئًا: الدالة لا تحتوي أي خصم إطلاقًا.
  // الجهد يُكتسب بالمحاولة نفسها (المحاولة والوقت، لا الإجابة الصحيحة فقط) — كما في تصميم الحقيبة.
  // correct هنا = الإجابة الأولى المستقلة (firstResponse) كما يصل من عقد taallam.attempt/1.
  function applyAttempt({ correct, helped = false, sessionId = 's1', itemId = null, skillId = null, generalization = false, rtMs = null, attemptId = null } = {}) {
    const before = { ...S.coins };
    S.attempts.push({ correct: !!correct, helped: !!helped, sessionId, itemId, skillId, generalization: !!generalization, rtMs, attemptId, t: stamp() });
    S.coins.effort += 1;
    log({ kind: 'earn', type: 'effort', amount: 1, reason: correct ? 'attempt-correct' : 'attempt-wrong', sessionId });
    const mastery = evaluateMastery();
    if (mastery.eligible && !S.issued.includes(mastery.key)) {
      S.coins.mastery += 1;
      S.issued.push(mastery.key);
      log({ kind: 'earn', type: 'mastery', amount: 1, reason: 'mastery-criterion', ref: mastery.key });
    }
    const indep = evaluateIndependence();
    if (indep.eligible && !S.issued.includes(indep.key)) {
      S.coins.independence += 1;
      S.issued.push(indep.key);
      log({ kind: 'earn', type: 'independence', amount: 1, reason: 'no-help-criterion', ref: indep.key });
    }
    if (REWARD_TYPES.some((t) => S.coins[t] < before[t])) throw new Error('bag_rewards: a reward was withdrawn'); // حرس: لا سحب أبدًا
    return { coins: { ...S.coins }, mastery, independence: indep };
  }

  // ثلاث جلسات متتالية، كل واحدة ≥ ٨٠٪ صحيحة. الجلسة = مجموعة محاولات بالمعرّف نفسه.
  // جلسات التقييم الأساسية: محاولات التعميم (context.generalization) لا تُحسب فيها
  function sessions() {
    const out = new Map();
    for (const a of S.attempts) {
      if (a.generalization) continue;
      const s = out.get(a.sessionId) || { id: a.sessionId, total: 0, correct: 0, helped: 0, last: a.t };
      s.total += 1; if (a.correct) s.correct += 1; if (a.helped) s.helped += 1; s.last = a.t;
      out.set(a.sessionId, s);
    }
    return [...out.values()];
  }

  function generalizationAttempts() { return S.attempts.filter((a) => a.generalization).length; }

  function evaluateMastery() {
    const ss = sessions();
    const need = MASTERY_CRITERION.minSessions;
    if (ss.length < need) return { eligible: false, reason: 'sessions', have: ss.length, need };
    const tail = ss.slice(-need);
    const ok = tail.every((s) => s.total >= 3 && s.correct / s.total >= MASTERY_CRITERION.minAccuracy);
    const key = 'mastery:' + tail.map((s) => s.id).join('+');
    return { eligible: ok, reason: ok ? 'met' : 'accuracy', tail: tail.map((s) => ({ id: s.id, acc: +(s.correct / s.total).toFixed(2) })), key };
  }

  function evaluateIndependence() {
    const ss = sessions();
    const need = MASTERY_CRITERION.minSessions;
    if (ss.length < need) return { eligible: false, reason: 'sessions', have: ss.length, need };
    const tail = ss.slice(-need);
    const ok = tail.every((s) => s.helped === 0 && s.correct / s.total >= MASTERY_CRITERION.minAccuracy);
    const key = 'indep:' + tail.map((s) => s.id).join('+');
    return { eligible: ok, reason: ok ? 'met' : 'helped-or-accuracy', key };
  }

  // ---------- الشراء ----------
  function price(item) {
    const p = item?.price || {};
    return { effort: clamp0(p.effort), mastery: clamp0(p.mastery), independence: clamp0(p.independence) };
  }

  function canBuy(itemId) {
    const it = byId.get(itemId);
    if (!it) return { ok: false, reason: 'unknown-item' };
    const p = price(it);
    if (p.mastery || p.independence || it.buyable === false) return { ok: false, reason: 'not-purchasable', why: 'mastery and independence are earned, never bought' };
    if (S.owned.includes(itemId)) return { ok: false, reason: 'owned' };
    if (S.coins.effort < p.effort) return { ok: false, reason: 'insufficient-effort', need: p.effort, have: S.coins.effort };
    return { ok: true, cost: p.effort };
  }

  function buy(itemId) {
    const c = canBuy(itemId);
    if (!c.ok) return c;
    S.coins.effort -= c.cost;
    S.owned.push(itemId);
    log({ kind: 'buy', item: itemId, cost: c.cost, currency: 'effort' });
    return { ok: true, coins: { ...S.coins }, owned: S.owned.slice() };
  }

  // منح عنصر بالإتقان أو الاستقلالية: لا يُشترى، يُمنح عند تحقق المعيار فقط
  function grant(itemId, { type = 'mastery', ref = '' } = {}) {
    const it = byId.get(itemId);
    if (!it) return { ok: false, reason: 'unknown-item' };
    if (type === 'effort') return { ok: false, reason: 'use-buy' };
    if (it.reward !== type) return { ok: false, reason: 'type-mismatch', need: it.reward };
    const e = type === 'mastery' ? evaluateMastery() : evaluateIndependence();
    if (!e.eligible) return { ok: false, reason: 'not-earned', detail: e };
    if (S.owned.includes(itemId)) return { ok: false, reason: 'owned' };
    S.owned.push(itemId);
    log({ kind: 'grant', item: itemId, type, ref: ref || e.key });
    return { ok: true, owned: S.owned.slice() };
  }

  // ---------- الحمل والظهور ----------
  function equip(itemId, slot) {
    const it = byId.get(itemId);
    if (!it) return { ok: false, reason: 'unknown-item' };
    if (!S.owned.includes(itemId)) return { ok: false, reason: 'not-owned' };
    if (!SLOTS.includes(slot)) return { ok: false, reason: 'unknown-slot' };
    if (!(it.slots || []).includes(slot)) return { ok: false, reason: 'slot-not-allowed', allowed: it.slots || [] };
    S.equipped[slot] = itemId;
    log({ kind: 'equip', item: itemId, slot });
    return { ok: true, equipped: { ...S.equipped } };
  }

  function unequip(slot) {
    if (!S.equipped[slot]) return { ok: false, reason: 'empty-slot' };
    const id = S.equipped[slot];
    delete S.equipped[slot];
    log({ kind: 'unequip', item: id, slot });
    return { ok: true, equipped: { ...S.equipped } };
  }

  // الحقيبة: سعتها من الهندسة المقيسة (bag_rig.slots()). الزائد لا يُحذف، يبقى في الجرد.
  function putInBag(itemId, capacity = 2) {
    if (!S.owned.includes(itemId)) return { ok: false, reason: 'not-owned' };
    if (S.bag.includes(itemId)) return { ok: false, reason: 'already-in-bag' };
    if (S.bag.length >= capacity) return { ok: false, reason: 'bag-full', capacity, kept: 'inventory' };
    S.bag.push(itemId);
    log({ kind: 'bag-in', item: itemId, slot: S.bag.length - 1 });
    return { ok: true, bag: S.bag.slice() };
  }

  function takeFromBag(itemId) {
    const i = S.bag.indexOf(itemId);
    if (i < 0) return { ok: false, reason: 'not-in-bag' };
    S.bag.splice(i, 1);
    log({ kind: 'bag-out', item: itemId });
    return { ok: true, bag: S.bag.slice() };
  }

  // ---------- الحفظ والاسترجاع ----------
  function snapshot() { return JSON.parse(JSON.stringify(S)); }

  function save() {
    if (!store) return { ok: false, reason: 'no-store' };
    try { store.set('mesk.rewards.v1', JSON.stringify(S)); return { ok: true, bytes: JSON.stringify(S).length }; }
    catch (e) { return { ok: false, reason: 'write-failed', error: String(e) }; }
  }

  function restore() {
    if (!store) return { ok: false, reason: 'no-store' };
    const raw = store.get('mesk.rewards.v1');
    if (raw == null) return { ok: false, reason: 'empty' };
    const prev = snapshot();
    try {
      const parsed = JSON.parse(raw);
      if (parsed.schema !== SCHEMA) throw new Error('wrong-schema');
      const next = normalize(parsed);
      if (next.bag.length > 2) throw new Error('bag-over-capacity');
      if (next.equipped) for (const [slot, id] of Object.entries(next.equipped)) if (!next.owned.includes(id)) throw new Error('equipped-not-owned:' + slot);
      S = next;
      return { ok: true, state: snapshot() };
    } catch (e) {
      S = prev;                                  // تراجع كامل: لا حالة نصف مستعادة
      return { ok: false, reason: 'invalid-save', error: String(e && e.message || e) };
    }
  }

  return {
    catalog, byId, REWARD_TYPES, SLOTS, MASTERY_CRITERION,
    state: () => snapshot(),
    coins: () => ({ ...S.coins }),
    owned: () => S.owned.slice(),
    bag: () => S.bag.slice(),
    equipped: () => ({ ...S.equipped }),
    log: () => S.log.slice(),
    sessions, generalizationAttempts, evaluateMastery, evaluateIndependence,
    assertRuleAllowed, addRule, rules: () => S.rules.slice(),
    applyAttempt, canBuy, buy, grant, equip, unequip, putInBag, takeFromBag,
    save, restore, snapshot, normalize,
  };
}

// كتالوج المقتنيات من الأصول القائمة فقط. لا عنصر بلا صف حقوق.
// price.effort هو الثمن الوحيد الممكن؛ mastery/independence عناصر تُمنح بالمعيار.
export const ITEMS_REAL_CATALOG = [
  { id: 'book', asset: 'assets/items_real/1f4d5.webp', name: 'كتاب', reward: 'mastery', slots: ['bag', 'badge'], price: { effort: 0 }, buyable: false, rights: 'unverified: app picture bank copy (items_real/RIGHTS.md)' },
  { id: 'pencil', asset: 'assets/items_real/270f.webp', name: 'قلم', reward: 'effort', slots: ['bag', 'hat'], price: { effort: 15 }, rights: 'unverified: app picture bank copy (items_real/RIGHTS.md)' },
  { id: 'ball', asset: 'assets/items_real/26bd.webp', name: 'كرة', reward: 'effort', slots: ['bag'], price: { effort: 20 }, rights: 'unverified: app picture bank copy (items_real/RIGHTS.md)' },
  { id: 'box', asset: 'assets/items_real/1f4e6.webp', name: 'صندوق', reward: 'independence', slots: ['bag', 'frame'], price: { effort: 0 }, buyable: false, rights: 'unverified: app picture bank copy (items_real/RIGHTS.md)' },
];
