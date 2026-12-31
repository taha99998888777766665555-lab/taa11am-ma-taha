// taallam_attempts.mjs — مُدخل محاولات المحركات حسب العقد الموحد `taallam.attempt/1`.
//
// العقد هو المرجع الملزم (RECORDING-CONTRACT-AR، عامل العقد التربوي). هذا الملف لا
// يخترع حقولًا ولا يخفّف تحققًا: يرفض ما يرفضه المدقق، ويحوّل المحاولة إلى سجل واحد
// لحقيبة مسك، ثم يمرّرها إلى bag_rewards.applyAttempt.
//
// معنى الحقول عند التحويل (وهو معنى العقد لا اجتهادًا):
//   firstResponse.correct  → الإجابة الأولى المستقلة: هي وحدها تُحسب في الإتقان.
//   prompts (١..٥)         → مساعدة وقعت بعد الإجابة الأولى: تُسقط الاستقلالية.
//   postPromptResponses    → إجابات بعد المساعدة: لا تُحسب كإجابة مستقلة أبدًا.
//   context.generalization → محاولة تعميم: تُسجّل ولا تدخل دقة التقييم الأساسي.
//   الجهد                  → يُكتسب بالمحاولة نفسها، صحيحة كانت أو خاطئة.
//
// لا يُرسل المحرك حكم إتقان، وهذا الملف يرفض أي محاولة تحمل حكمًا كهذا.

export const SCHEMA = 'taallam.attempt/1';
export const PROMPT_LEVELS = [1, 2, 3, 4, 5];
const REQUIRED = ['studentCode', 'sessionId', 'skillId', 'itemId'];
const FORBIDDEN_KEYS = ['mastery', 'masteryJudgement', 'mastery_judgement', 'passed', 'judgement'];

export function validateAttempt(p) {
  const errors = [];
  if (!p || typeof p !== 'object') return { ok: false, errors: ['payload-not-object'] };
  if (p.schema !== SCHEMA) errors.push('schema-not-' + SCHEMA);
  REQUIRED.forEach((k) => { if (p[k] == null || String(p[k]).trim() === '') errors.push('missing-' + k); });
  if (p.phase !== 'training' && p.phase !== 'assessment') errors.push('phase-invalid');

  const fr = p.firstResponse;
  if (!fr || typeof fr !== 'object') errors.push('firstResponse-missing');
  else {
    if (typeof fr.correct !== 'boolean') errors.push('firstResponse.correct-not-boolean');
    if (fr.position != null && !Number.isInteger(fr.position)) errors.push('firstResponse.position-not-integer');
  }

  const prompts = p.prompts == null ? [] : p.prompts;
  if (!Array.isArray(prompts)) errors.push('prompts-not-array');
  else {
    let last = null;
    prompts.forEach((pr, i) => {
      if (!pr || typeof pr !== 'object') { errors.push('prompt-not-object-' + i); return; }
      if (!Number.isInteger(pr.level) || !PROMPT_LEVELS.includes(pr.level)) errors.push('prompt-level-out-of-range-' + i);
      if (pr.afterFirstResponse !== true) errors.push('prompt-not-after-first-response-' + i);
      if (last != null && pr.level < last) errors.push('prompt-level-descends-' + i);
      last = pr.level;
    });
  }

  if (p.postPromptResponses != null) {
    if (!Array.isArray(p.postPromptResponses)) errors.push('postPromptResponses-not-array');
    else if (p.postPromptResponses.length && !prompts.length) errors.push('postPromptResponses-without-prompts');
  }

  FORBIDDEN_KEYS.forEach((k) => { if (k in p) errors.push('engine-must-not-send-' + k); });
  if (p.context && typeof p.context === 'object' && p.context.generalization != null && typeof p.context.generalization !== 'boolean') {
    errors.push('context.generalization-not-boolean');
  }
  return { ok: errors.length === 0, errors };
}

/* المحاولة ← سجل الحقيبة. مفتاح التكرار مشتق من هوية المحاولة لا من الترتيب. */
export function mapToRecord(p) {
  const attemptId = [p.studentCode, p.sessionId, p.skillId, p.itemId, p.startedAt, p.closedAt].join('|');
  return {
    attemptId,
    correct: p.firstResponse.correct,                       // الإجابة الأولى وحدها
    helped: Array.isArray(p.prompts) && p.prompts.length > 0, // مساعدة بعد الإجابة الأولى
    sessionId: p.sessionId,
    itemId: p.itemId,
    skillId: p.skillId,
    generalization: !!(p.context && p.context.generalization),
    rtMs: p.firstResponse.rtMs != null ? p.firstResponse.rtMs : null,
  };
}

export function createAttemptSink({ rewards, onEvent } = {}) {
  if (!rewards) throw new Error('taallam_attempts: rewards required');
  const seen = new Set();
  const rejected = [];
  const accepted = [];
  const emit = (e) => { if (onEvent) onEvent(e); };

  function apply(payload) {
    const v = validateAttempt(payload);
    if (!v.ok) {
      rejected.push({ at: Date.now(), errors: v.errors, payload });
      emit({ kind: 'rejected', errors: v.errors });
      return { ok: false, errors: v.errors };
    }
    const rec = mapToRecord(payload);
    if (seen.has(rec.attemptId)) {
      rejected.push({ at: Date.now(), errors: ['duplicate-attempt'], payload });
      emit({ kind: 'duplicate', attemptId: rec.attemptId });
      return { ok: false, errors: ['duplicate-attempt'], attemptId: rec.attemptId };
    }
    seen.add(rec.attemptId);
    const out = rewards.applyAttempt(rec);
    accepted.push(rec);
    emit({ kind: 'accepted', record: rec, coins: out.coins });
    return { ok: true, record: rec, coins: out.coins, mastery: out.mastery, independence: out.independence };
  }

  /* وصل الجسر: يستخدم window.Taallam.record إن وُجد (لا يستبدل منطق التطبيق)،
     وإلا يضع شيمًا صريحًا للنموذج المستقل، ويستمع لرسائل iframe بالعقد نفسه. */
  function attach(win, { allowShim = false } = {}) {
    const w = win || (typeof window !== 'undefined' ? window : null);
    if (!w) return { ok: false, reason: 'no-window' };
    const out = { ok: true, shimmed: false, listening: false };
    if (w.Taallam && typeof w.Taallam.record === 'function') {
      const original = w.Taallam.record.bind(w.Taallam);
      w.Taallam.record = (payload) => { apply(payload); return original(payload); };
      out.wrapped = true;
    } else if (allowShim) {
      w.Taallam = Object.assign(w.Taallam || {}, { record: (payload) => apply(payload), __shim: true });
      out.shimmed = true;
    } else {
      out.ok = false;
      out.reason = 'no-Taallam-record';
    }
    if (w.addEventListener) {
      w.addEventListener('message', (ev) => {
        const d = ev && ev.data;
        if (d && d.type === 'taallam.attempt') apply(d.payload);
      });
      out.listening = true;
    }
    return out;
  }

  return {
    apply, attach,
    stats: () => ({ accepted: accepted.length, rejected: rejected.length, duplicates: rejected.filter((r) => r.errors[0] === 'duplicate-attempt').length }),
    accepted: () => accepted.slice(),
    rejected: () => rejected.slice(),
  };
}

export default createAttemptSink;
