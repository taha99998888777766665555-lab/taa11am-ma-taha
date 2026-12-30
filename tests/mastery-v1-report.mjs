/* تقرير قبل/بعد على بيانات اصطناعية: القاعدة القديمة (نجاحان مستقلان) مقابل معيار mastery-v1 */
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const M = require('../beit-al-kalimat/mastery-v1.js');

/* مولّد اصطناعي حتمي (بلا عشوائية): أربعة أنماط سلوك */
function cohort() {
    const rows = [];
    const patterns = {
        'مستقر مستقل': { ok: 0.9, help: 0.0, nr: 0.0 },
        'يتحسن تدريجيًا': { ok: 0.5, help: 0.2, nr: 0.05 },
        'متعثر': { ok: 0.3, help: 0.6, nr: 0.1 },
        'يبلغ بمساعدة': { ok: 0.85, help: 0.7, nr: 0.0 },
    };
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (const [name, p] of Object.entries(patterns)) {
        for (const skill of ['letters', 'words', 'sentences']) {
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
            const cmp = M.compare(store, {}, { pct: 80, sessions: 3, minAttempts: 5, independent: true });
            rows.push({ pattern: name, skill, old: cmp.old.mastery, now: cmp.next.verdict, label: cmp.next.label, streak: cmp.next.streak, pct: cmp.next.pctPerSession.join('/') });
        }
    }
    return rows;
}

const rows = cohort();
const w = (s, n) => String(s).padEnd(n);
console.log('النمط'.padEnd(18), 'المهارة'.padEnd(11), 'القديم'.padEnd(8), 'mastery-v1'.padEnd(14), 'تتابع', ' النسب');
for (const r of rows) {
    console.log(w(r.pattern, 18), w(r.skill, 11), w(r.old ? 'إتقان' : 'لا', 8), w(r.label, 14), r.streak, ' ', r.pct);
}
const oldCount = rows.filter(r => r.old).length;
const newCount = rows.filter(r => r.now === 'independent').length;
console.log(`\nالإتقان بالقديم: ${oldCount}/${rows.length} — بالإصدار الجديد: ${newCount}/${rows.length}`);
console.log('الفروق:', rows.filter(r => r.old !== (r.now === 'independent')).map(r => `${r.pattern}/${r.skill}: ${r.old ? 'إتقان' : 'لا'} → ${r.label}`).join(' | ') || 'لا فروق');
