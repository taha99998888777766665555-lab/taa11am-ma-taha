/* تقرير قبل/بعد على بيانات اصطناعية: القاعدة القديمة (نجاحان مستقلان) مقابل معيار mastery-v1.
   المولّد انتقل إلى tests/cohort.mjs ليكون مصدرًا واحدًا مع مصفوفة البوابات (gate-matrix.mjs). */
import { cohort, CRITERIA } from './cohort.mjs';

const rows = cohort(CRITERIA);
const w = (s, n) => String(s).padEnd(n);
console.log('النمط'.padEnd(18), 'المهارة'.padEnd(11), 'القديم'.padEnd(8), 'mastery-v1'.padEnd(14), 'تتابع', ' النسب');
for (const r of rows) {
    console.log(w(r.pattern, 18), w(r.skill, 11), w(r.old ? 'إتقان' : 'لا', 8), w(r.label, 14), r.streak, ' ', r.pct);
}
const oldCount = rows.filter(r => r.old).length;
const newCount = rows.filter(r => r.now === 'independent').length;
console.log(`\nالإتقان بالقديم: ${oldCount}/${rows.length} — بالإصدار الجديد: ${newCount}/${rows.length}`);
console.log('الفروق:', rows.filter(r => r.old !== (r.now === 'independent')).map(r => `${r.pattern}/${r.skill}: ${r.old ? 'إتقان' : 'لا'} → ${r.label}`).join(' | ') || 'لا فروق');
