/* cohort.mjs — مولّد المجموعة الاصطناعية الحتمي (١٢ خلية = ٤ أنماط × ٣ مهارات).
   مصدر واحد يستخدمه تقرير قبل/بعد (mastery-v1-report.mjs) ومصفوفة البوابات
   (gate-matrix.mjs)، حتى لا يختلف الرقم بين تقرير وبوابة.
   لا عشوائية ولا وقت: البذرة ثابتة والنتيجة تُعاد حرفيًا في كل تشغيل.
   بيانات اصطناعية بالكامل: لا طالب حقيقي ولا سجل حقيقي. */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const M = require('../beit-al-kalimat/mastery-v1.js');

export const PATTERNS = {
    'مستقر مستقل': { ok: 0.9, help: 0.0, nr: 0.0 },
    'يتحسن تدريجيًا': { ok: 0.5, help: 0.2, nr: 0.05 },
    'متعثر': { ok: 0.3, help: 0.6, nr: 0.1 },
    'يبلغ بمساعدة': { ok: 0.85, help: 0.7, nr: 0.0 },
};
export const SKILLS = ['letters', 'words', 'sentences'];
export const CRITERIA = { pct: 80, sessions: 3, minAttempts: 5, independent: true };

/* يعيد صفًّا لكل خلية: النمط، المهارة، حكم القاعدة القديمة، وحكم mastery-v1 */
export function cohort(criteria) {
    const crit = criteria || CRITERIA;
    const rows = [];
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (const [name, p] of Object.entries(PATTERNS)) {
        for (const skill of SKILLS) {
            const store = M.makeStore();
            for (let s = 1; s <= 4; s++) {
                for (let i = 0; i < 10; i++) {
                    const nr = rnd() < p.nr;
                    const helped = !nr && rnd() < p.help;
                    const ok = !nr && (rnd() < p.ok + (s - 1) * 0.05);
                    M.log(store, {
                        id: skill + '-item', skill, session: skill + '-g' + s, ok,
                        nr, assist: helped ? ['partial'] : ['ind'], indep: helped ? 2 : 0,
                    });
                }
            }
            const cmp = M.compare(store, {}, crit);
            const ev = M.evaluate(store, {}, crit);
            rows.push({
                pattern: name, skill,
                old: cmp.old.mastery, now: cmp.next.verdict, label: cmp.next.label,
                streak: cmp.next.streak, pct: cmp.next.pctPerSession.join('/'),
                /* حكم البوابة المساعد يُقرأ من المحرك هنا مرة واحدة، لا من نسخة ثانية
                   من المولّد داخل gate-matrix.mjs (كانت نسخة مكرّرة ببذرة خاصة). */
                assisted: ev.assistedQualifies,
            });
        }
    }
    return rows;
}

/* معرّف ثابت لكل خلية: M-<النمط>-<المهارة> */
export const caseId = (pattern, skill) =>
    'M-' + SKILLS.indexOf(skill) + '-' + Object.keys(PATTERNS).indexOf(pattern);

/* ---------- حالات الحدّ (بوابة الحساسية) ----------
   الـ١٢ خلية الخشنة تثبت الأنماط ولا تثبت الحدود: طفرة تُرخي العتبة ١٠ نقاط أو
   تُنقص جلسة مرّت من المصفوفة بلا فشل. هذه الحالات تقف على الحدّ نفسه:
   عند العتبة، وتحته بواحد، وجلستان مقابل ثلاث، وأقل من minAttempts، وعدم الاستجابة. */
export function boundary(c) {
    const store = M.makeStore();
    const assist = c.assist || 'ind';
    for (let s = 1; s <= c.sessions; s++) {
        for (let i = 0; i < c.correct; i++) M.log(store, { id: 'b', skill: 'letters', session: 'g' + s, ok: true, assist: [assist], indep: 0 });
        for (let i = 0; i < (c.wrong || 0); i++) M.log(store, { id: 'b', skill: 'letters', session: 'g' + s, ok: false, assist: [assist], indep: 0 });
        for (let i = 0; i < (c.nr || 0); i++) M.log(store, { id: 'b', skill: 'letters', session: 'g' + s, ok: false, nr: true, assist: [assist], indep: 0 });
    }
    const ev = M.evaluate(store, {}, CRITERIA);
    const cmp = M.compare(store, {}, CRITERIA);
    return {
        verdict: ev.verdict, label: ev.label, streak: ev.streak,
        assisted: ev.assistedQualifies, old_mastery: cmp.old.mastery,
        pctPerSession: ev.sessions.map((x) => x.pct),
        scoredPerSession: ev.sessions.map((x) => x.scored),
    };
}
