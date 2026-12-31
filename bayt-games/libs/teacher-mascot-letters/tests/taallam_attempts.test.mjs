// اختبار مُدخل محاولات العقد الموحد taallam.attempt/1 وربطه بحقيبة مسك.
// التشغيل: node bayt-games/libs/teacher-mascot-letters/tests/taallam_attempts.test.mjs
import { createRewards, ITEMS_REAL_CATALOG } from '../engine/bag_rewards.mjs';
import { validateAttempt, mapToRecord, createAttemptSink, SCHEMA } from '../engine/taallam_attempts.mjs';

let pass = 0, fail = 0;
const ok = (id, cond, detail = '') => { if (cond) { pass++; console.log('  ok   ' + id); } else { fail++; console.log('  FAIL ' + id + (detail ? ' — ' + detail : '')); } };
const mk = () => createRewards({ catalog: ITEMS_REAL_CATALOG, now: () => 1767200000000 });

// حمولة مطابقة للعقد حرفًا (المثال الوارد في العقد نفسه)
const base = (over = {}) => ({
  schema: SCHEMA,
  studentCode: 'ط-٠١',
  sessionId: 'engine-s1',
  skillId: 'sk-letter-id',
  itemId: 'L-42',
  target: 'ب',
  phase: 'training',
  firstResponse: { correct: false, choice: 'ت', position: 1, rtMs: 2400, noResponse: false, at: 1767200000000 },
  prompts: [{ level: 2, afterFirstResponse: true, at: 1767200001200, note: 'إيماءة' }],
  postPromptResponses: [{ choice: 'ب', correct: true, level: 2, at: 1767200002400 }],
  context: { game: 'balloon', generalization: false, locale: 'ar' },
  startedAt: 1767199997000,
  closedAt: 1767200004000,
  ...over,
});

console.log('١) المدقق يطابق قواعد العقد');
ok('الحمولة المثال تُقبل', validateAttempt(base()).ok === true, JSON.stringify(validateAttempt(base()).errors));
ok('schema مغاير مرفوض', validateAttempt(base({ schema: 'taallam.attempt/2' })).errors.includes('schema-not-' + SCHEMA));
ok('حقل مطلوب ناقص مرفوض', validateAttempt(base({ sessionId: '' })).errors.includes('missing-sessionId'));
ok('phase غير معروف مرفوض', validateAttempt(base({ phase: 'free' })).errors.includes('phase-invalid'));
ok('بلا firstResponse مرفوضة', validateAttempt(base({ firstResponse: null })).errors.includes('firstResponse-missing'));
ok('firstResponse.correct غير منطقي مرفوض', validateAttempt(base({ firstResponse: { correct: 'yes' } })).errors.includes('firstResponse.correct-not-boolean'));
ok('مستوى مساعدة ٠ مرفوض (المستوى ٠ ليس مساعدة)', validateAttempt(base({ prompts: [{ level: 0, afterFirstResponse: true }] })).errors.includes('prompt-level-out-of-range-0'));
ok('مستوى ٦ مرفوض', validateAttempt(base({ prompts: [{ level: 6, afterFirstResponse: true }] })).errors.includes('prompt-level-out-of-range-0'));
ok('مساعدة بلا afterFirstResponse صريح مرفوضة', validateAttempt(base({ prompts: [{ level: 2 }] })).errors.includes('prompt-not-after-first-response-0'));
ok('نزول المستوى مرفوض', validateAttempt(base({ prompts: [{ level: 3, afterFirstResponse: true }, { level: 1, afterFirstResponse: true }] })).errors.includes('prompt-level-descends-1'));
ok('إجابات بعد مساعدة بلا مساعدات مرفوضة', validateAttempt(base({ prompts: [], postPromptResponses: [{ correct: true }] })).errors.includes('postPromptResponses-without-prompts'));
ok('حكم إتقان مرسل من المحرك مرفوض', validateAttempt(base({ mastery: 'passed' })).errors.includes('engine-must-not-send-mastery'));

console.log('٢) التحويل إلى سجل الحقيبة');
{
  const r = mapToRecord(base());
  ok('correct من الإجابة الأولى لا من إجابة ما بعد المساعدة', r.correct === false);
  ok('helped لأن هناك مساعدة', r.helped === true);
  ok('sessionId و skillId محفوظان', r.sessionId === 'engine-s1' && r.skillId === 'sk-letter-id');
  ok('مفتاح التكرار مشتق من هوية المحاولة', r.attemptId.includes('engine-s1') && r.attemptId.includes('L-42'));
  const g = mapToRecord(base({ context: { game: 'balloon', generalization: true } }));
  ok('محاولة التعميم معلّمة', g.generalization === true);
}

console.log('٣) الربط بالمكافآت');
{
  const R = mk(), sink = createAttemptSink({ rewards: R });
  const a = sink.apply(base({ sessionId: 'x1', closedAt: 1 }));
  ok('المحاولة الخاطئة تُقبل وتُسجّل', a.ok === true);
  ok('الجهد زاد بالمحاولة رغم الخطأ', R.coins().effort === 1);
  ok('لا إتقان من محاولة واحدة', R.coins().mastery === 0);

  const dup = sink.apply(base({ sessionId: 'x1', closedAt: 1 }));
  ok('إعادة الإرسال لا تُحتسب مرتين', dup.ok === false && dup.errors.includes('duplicate-attempt') && R.coins().effort === 1);

  const bad = sink.apply(base({ schema: 'taallam.attempt/9', sessionId: 'x2', closedAt: 2 }));
  ok('المحاولة المخالفة لا تصل إلى المكافآت', bad.ok === false && R.coins().effort === 1);
  ok('السجل يحتفظ بالمرفوضات', sink.stats().rejected >= 2);
}

console.log('٤) الإتقان يُحسب من الإجابات الأولى المستقلة');
{
  const R = mk(), sink = createAttemptSink({ rewards: R });
  let n = 0;
  const attempt = (sessionId, correct, { helped = false, generalization = false } = {}) => sink.apply(base({
    sessionId, itemId: 'I' + (++n), startedAt: 1000 + n, closedAt: 2000 + n,
    firstResponse: { correct, rtMs: 1500 },
    prompts: helped ? [{ level: 1, afterFirstResponse: true }] : [],
    postPromptResponses: helped ? [{ correct: true, level: 1 }] : [],
    context: { game: 'balloon', generalization },
  }));

  // ثلاث جلسات: ٤/٥ صحيحة مستقلة
  for (const s of ['a', 'b', 'c']) { for (let i = 0; i < 5; i++) attempt(s, i < 4); }
  ok('ثلاث جلسات ≥٨٠٪ تحقق الإتقان', R.evaluateMastery().eligible === true, JSON.stringify(R.evaluateMastery()));
  ok('المساعدة لم تُحتسب كإجابة مستقلة', R.evaluateIndependence().eligible === true);

  const R2 = mk(), sink2 = createAttemptSink({ rewards: R2 });
  let m = 0;
  const attempt2 = (sessionId, correct, opts = {}) => sink2.apply(base({
    sessionId, itemId: 'J' + (++m), startedAt: 5000 + m, closedAt: 6000 + m,
    firstResponse: { correct, rtMs: 900 },
    prompts: opts.helped ? [{ level: 2, afterFirstResponse: true }] : [],
    postPromptResponses: opts.helped ? [{ correct: true, level: 2 }] : [],
    context: { game: 'balloon', generalization: !!opts.generalization },
  }));
  for (const s of ['a', 'b', 'c']) { for (let i = 0; i < 5; i++) attempt2(s, true, { helped: i === 0 }); }
  ok('جلسة فيها مساعدة تُسقط الاستقلالية', R2.evaluateIndependence().eligible === false);
  ok('لكن الإتقان يبقى متحققًا لأن الإجابات الأولى صحيحة', R2.evaluateMastery().eligible === true);

  const R3 = mk(), sink3 = createAttemptSink({ rewards: R3 });
  let k = 0;
  for (const s of ['g1', 'g2', 'g3']) { for (let i = 0; i < 5; i++) sink3.apply(base({ sessionId: s, itemId: 'G' + (++k), startedAt: 9000 + k, closedAt: 9500 + k, firstResponse: { correct: true }, prompts: [], postPromptResponses: [], context: { game: 'balloon', generalization: true } })); }
  ok('محاولات التعميم لا تُحقق الإتقان الأساسي', R3.evaluateMastery().eligible === false);
  ok('ومع ذلك تُسجّل وتُحصى', R3.generalizationAttempts() === 15);
}

console.log('٥) الجسر: window.Taallam.record و postMessage');
{
  const R = mk(), sink = createAttemptSink({ rewards: R });
  const listeners = {};
  const win = { addEventListener: (t, f) => { listeners[t] = f; }, Taallam: { record: () => ({ ok: true, trial: 1 }) } };
  const at = sink.attach(win, { allowShim: false });
  ok('لم يُستبدل منطق التطبيق: record الأصلي ما زال يُرجع نتيجته', win.Taallam.record(base()) && win.Taallam.record(base()).trial === 1);
  ok('لكن المحاولة وصلت إلى الحقيبة', R.state().attempts.length >= 1 && at.wrapped === true);
  ok('المستمع لرسائل iframe مسجَّل', at.listening === true && typeof listeners.message === 'function');
  listeners.message({ data: { type: 'taallam.attempt', payload: base({ sessionId: 'frame-1', itemId: 'F1', startedAt: 7, closedAt: 8 }) } });
  ok('رسالة iframe بالعقد تُقبل', R.state().attempts.some((a) => a.sessionId === 'frame-1'));

  const win2 = { addEventListener: () => {} };
  const shim = createAttemptSink({ rewards: mk() }).attach(win2, { allowShim: true });
  ok('بلا Taallam: شيم صريح للنموذج المستقل', shim.shimmed === true && win2.Taallam.__shim === true);
  const noShim = createAttemptSink({ rewards: mk() }).attach({ addEventListener: () => {} }, { allowShim: false });
  ok('بلا Taallam وبلا إذن شيم: يرفض بوضوح', noShim.ok === false && noShim.reason === 'no-Taallam-record');
}

console.log('\nالنتيجة: ' + pass + ' ناجح · ' + fail + ' فاشل');
process.exit(fail ? 1 : 0);
