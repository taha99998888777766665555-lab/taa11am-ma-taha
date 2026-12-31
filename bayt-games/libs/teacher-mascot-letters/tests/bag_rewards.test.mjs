// اختبار منطق المقتنيات والمكافآت — node --test ليس مطلوبًا: ملف واحد يطبع النتيجة.
// التشغيل: node bayt-games/libs/teacher-mascot-letters/tests/bag_rewards.test.mjs
import { createRewards, ITEMS_REAL_CATALOG, MASTERY_CRITERION, FORBIDDEN_REWARD_TARGETS } from '../engine/bag_rewards.mjs';

let pass = 0, fail = 0;
const ok = (id, cond, detail = '') => { if (cond) { pass++; console.log('  ok   ' + id); } else { fail++; console.log('  FAIL ' + id + (detail ? ' — ' + detail : '')); } };
const mkStore = () => { const m = new Map(); return { get: (k) => (m.has(k) ? m.get(k) : null), set: (k, v) => m.set(k, v), raw: m }; };
const mk = (opts = {}) => createRewards({ catalog: ITEMS_REAL_CATALOG, now: () => 1735689600000 + (opts.t || 0), ...opts });

console.log('1) كتالوج الأصول');
{
  const R = mk();
  ok('كل عنصر له أصل وحقوق ونوع مكافأة', ITEMS_REAL_CATALOG.every((i) => i.asset && i.rights && ['effort', 'mastery', 'independence'].includes(i.reward)));
  ok('لا عنصر إتقان أو استقلالية قابل للشراء', ITEMS_REAL_CATALOG.filter((i) => i.reward !== 'effort').every((i) => i.buyable === false));
  ok('كل العناصر من مجلد أصول قائم', ITEMS_REAL_CATALOG.every((i) => i.asset.startsWith('assets/items_real/')));
}

console.log('2) الخطأ لا يسحب مكافأة');
{
  const R = mk();
  R.applyAttempt({ correct: true, sessionId: 's1' });
  const before = R.coins();
  let rnd = 7;
  const next = () => (rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 200; i++) R.applyAttempt({ correct: next() > 0.6, sessionId: 's' + (i % 4) });
  const after = R.coins();
  ok('الجهد لم ينقص بعد ٢٠٠ محاولة', after.effort >= before.effort, JSON.stringify({ before, after }));
  ok('الإتقان لم ينقص', after.mastery >= before.mastery);
  ok('الاستقلالية لم تنقص', after.independence >= before.independence);
  ok('كل محاولة مسجلة (الجهد بالمحاولة لا بالإجابة)', R.log().filter((l) => l.type === 'effort').length === R.state().attempts.length);
  ok('المحاولة الخاطئة لا تنقص شيئًا', after.effort === before.effort + 200);
}

console.log('3) الإتقان يحتاج ثلاث جلسات متتالية ≥ ٨٠٪');
{
  const R = mk();
  const session = (id, correctCount, total = 5, helped = false) => {
    for (let i = 0; i < total; i++) R.applyAttempt({ correct: i < correctCount, helped, sessionId: id });
  };
  session('s1', 4); session('s2', 4);
  ok('جلسان لا يكفيان', R.evaluateMastery().eligible === false);
  session('s3', 3); // 60%
  ok('جلسة ٦٠٪ تُسقط الاستحقاق', R.evaluateMastery().eligible === false, JSON.stringify(R.evaluateMastery()));
  session('s4', 5); session('s5', 5);
  ok('جلستان بعد السقطة لا تكفيان (التتابع شرط)', R.evaluateMastery().eligible === false);
  session('s6', 5);
  const m = R.evaluateMastery();
  ok('ثلاث جلسات متتالية ≥٨٠٪ تحقق الإتقان', m.eligible === true, JSON.stringify(m));
  ok('العتبة المعلنة ٨٠٪ وثلاث جلسات', MASTERY_CRITERION.minAccuracy === 0.8 && MASTERY_CRITERION.minSessions === 3);
}

console.log('4) الاستقلالية تحتاج بلا مساعدة');
{
  const R = mk();
  for (const s of ['a', 'b', 'c']) for (let i = 0; i < 5; i++) R.applyAttempt({ correct: true, helped: false, sessionId: s });
  ok('إتقان بلا مساعدة يحقق الاستقلالية', R.evaluateIndependence().eligible === true);
  const R2 = mk();
  for (const s of ['a', 'b', 'c']) for (let i = 0; i < 5; i++) R2.applyAttempt({ correct: true, helped: i === 0, sessionId: s });
  ok('مساعدة واحدة في كل جلسة تُسقط الاستقلالية', R2.evaluateIndependence().eligible === false);
}

console.log('5) الشراء بالجهد فقط');
{
  const R = mk();
  ok('لا شراء للإتقان', R.canBuy('book').reason === 'not-purchasable');
  ok('لا شراء للاستقلالية', R.canBuy('box').reason === 'not-purchasable');
  ok('جهد غير كافٍ', R.canBuy('ball').reason === 'insufficient-effort');
  for (let i = 0; i < 25; i++) R.applyAttempt({ correct: true, sessionId: 's1' });
  const b = R.buy('ball');
  ok('شراء الكرة بالجهد', b.ok === true && b.coins.effort === 5, JSON.stringify(b));
  ok('لا شراء مرتين', R.canBuy('ball').reason === 'owned');
}

console.log('6) المنح بالمعيار لا بالشراء');
{
  const R = mk();
  ok('منح الكتاب قبل الاستحقاق مرفوض', R.grant('book', { type: 'mastery' }).reason === 'not-earned');
  for (const s of ['a', 'b', 'c']) for (let i = 0; i < 5; i++) R.applyAttempt({ correct: true, sessionId: s });
  ok('منح الكتاب بعد الاستحقاق', R.grant('book', { type: 'mastery' }).ok === true);
  ok('منح بالجهد مرفوض (للشراء)', R.grant('pencil', { type: 'effort' }).reason === 'use-buy');
  ok('نوع خاطئ مرفوض', R.grant('box', { type: 'mastery' }).reason === 'type-mismatch');
}

console.log('7) لا ربط للتواصل أو الاحتياجات بالمكافآت');
{
  const R = mk();
  let threw = false;
  try { R.addRule({ type: 'effort', target: 'communication', amount: 1 }); } catch (e) { threw = /forbidden/.test(String(e)); }
  ok('قاعدة على التواصل مرفوضة', threw);
  let threw2 = false;
  try { R.addRule({ type: 'effort', target: 'basic_need', amount: 1 }); } catch (e) { threw2 = true; }
  ok('قاعدة على الاحتياج الأساسي مرفوضة', threw2);
  let threw3 = false;
  try { R.addRule({ type: 'mastery', target: 'learning', buyable: true }); } catch (e) { threw3 = true; }
  ok('قاعدة تجعل الإتقان قابلًا للشراء مرفوضة', threw3);
  ok('القاعدة المشروعة تُقبل', R.addRule({ type: 'effort', target: 'learning', amount: 2 }).type === 'effort');
  ok('قائمة الممنوعات معلنة', FORBIDDEN_REWARD_TARGETS.includes('communication') && FORBIDDEN_REWARD_TARGETS.includes('basic_need'));
}

console.log('8) الظهور والحقيبة');
{
  const R = mk();
  for (let i = 0; i < 40; i++) R.applyAttempt({ correct: true, sessionId: 's1' });
  R.buy('pencil'); R.buy('ball');
  ok('القلم يظهر على الرأس', R.equip('pencil', 'hat').ok === true);
  ok('مكان غير مسموح مرفوض', R.equip('pencil', 'frame').reason === 'slot-not-allowed');
  ok('غير مملوك مرفوض', R.equip('book', 'bag').reason === 'not-owned');
  ok('الأول في الحقيبة', R.putInBag('pencil', 2).ok === true);
  ok('الثاني في الحقيبة', R.putInBag('ball', 2).ok === true);
  R.applyAttempt({ correct: true, sessionId: 's9' });
  const third = R.putInBag('ball', 2);
  ok('السعة خانتان والباقي يبقى في الجرد', third.reason === 'already-in-bag' || third.reason === 'bag-full');
  ok('لا شيء حُذف من الجرد', R.owned().length >= 2);
  ok('الإخراج من الحقيبة', R.takeFromBag('ball').ok === true && R.bag().length === 1);
}

console.log('9) الحفظ والاسترجاع');
{
  const store = mkStore();
  const R = mk({ store });
  for (const s of ['a', 'b', 'c']) for (let i = 0; i < 5; i++) R.applyAttempt({ correct: true, sessionId: s });
  R.buy('pencil'); R.equip('pencil', 'hat'); R.putInBag('pencil', 2);
  const before = R.snapshot();
  ok('الحفظ نجح', R.save().ok === true);
  const R2 = mk({ store });
  const r = R2.restore();
  ok('الاسترجاع نجح', r.ok === true, JSON.stringify(r));
  ok('الأرصدة مطابقة', JSON.stringify(R2.coins()) === JSON.stringify(before.coins));
  ok('الجرد مطابق', JSON.stringify(R2.owned()) === JSON.stringify(before.owned));
  ok('الحقيبة مطابقة', JSON.stringify(R2.bag()) === JSON.stringify(before.bag));
  ok('الظهور مطابق', JSON.stringify(R2.equipped()) === JSON.stringify(before.equipped));
  ok('السجل لم يُفقد', R2.log().length === before.log.length);

  store.set('mesk.rewards.v1', '{"schema":"wrong"}');
  const bad = R2.restore();
  ok('حفظ فاسد مرفوض', bad.ok === false && bad.reason === 'invalid-save');
  ok('تراجع كامل بعد الرفض', JSON.stringify(R2.coins()) === JSON.stringify(before.coins));

  const three = { ...before, owned: ['pencil', 'ball', 'book'], bag: ['pencil', 'ball', 'book'] };
  store.set('mesk.rewards.v1', JSON.stringify(three));
  const over = R2.restore();
  ok('حقيبة فوق السعة في الحفظ مرفوضة', over.ok === false && over.reason === 'invalid-save', JSON.stringify(over));
  ok('الحالة بقيت سليمة بعد الرفض', JSON.stringify(R2.bag()) === JSON.stringify(before.bag));
  ok('حفظ فارغ يُبلَّغ بوضوح', (() => { const s2 = mkStore(); return mk({ store: s2 }).restore().reason === 'empty'; })());
}

console.log('10) السجل ملحق فقط');
{
  const R = mk();
  R.applyAttempt({ correct: true, sessionId: 's1' });
  const first = JSON.stringify(R.log()[0]);
  for (let i = 0; i < 10; i++) R.applyAttempt({ correct: i % 2 === 0, sessionId: 's1' });
  ok('السجل ينمو ولا يُعاد كتابته', R.log().length >= 11 && JSON.stringify(R.log()[0]) === first);
}

console.log('\nالنتيجة: ' + pass + ' ناجح · ' + fail + ' فاشل');
process.exit(fail ? 1 : 0);
