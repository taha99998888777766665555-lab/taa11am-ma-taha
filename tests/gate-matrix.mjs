/* gate-matrix.mjs — بوابة الـ١٢ خلية: تثبيت سلوك mastery-v1 كما قِيس في تقرير قبل/بعد.
   التشغيل: node tests/gate-matrix.mjs
   يخرج بالرمز 1 عند أي انحراف، ويطبع صفًّا لكل خلية: المتوقع مقابل المقيس.
   ما تثبته البوابة: أن المحرك يعطي الحكم المتوقع لكل نمط سلوكي اصطناعي.
   ما لا تثبته: أن المعيار نفسه صحيح تربويًا (قرار مالك)، ولا أي شيء عن طالب حقيقي. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { cohort, CRITERIA } from './cohort.mjs';

const require = createRequire(import.meta.url);
const M = require('../beit-al-kalimat/mastery-v1.js');

const HERE = path.dirname(fileURLToPath(import.meta.url));
const matrix = JSON.parse(fs.readFileSync(path.join(HERE, 'gate-matrix.json'), 'utf8'));

const rows = cohort(CRITERIA);
const byKey = new Map(rows.map(r => [r.pattern + '|' + r.skill, r]));

/* الخلية تُقاس أيضًا بحكم assistedQualifies من المحرك، لا من التقرير */
function assistedQualifies(pattern, skill) {
    let seed = 7;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const P = { 'مستقر مستقل': { ok: 0.9, help: 0.0, nr: 0.0 }, 'يتحسن تدريجيًا': { ok: 0.5, help: 0.2, nr: 0.05 }, 'متعثر': { ok: 0.3, help: 0.6, nr: 0.1 }, 'يبلغ بمساعدة': { ok: 0.85, help: 0.7, nr: 0.0 } };
    for (const [name, p] of Object.entries(P)) {
        for (const s of ['letters', 'words', 'sentences']) {
            const store = M.makeStore();
            for (let k = 1; k <= 4; k++) {
                for (let i = 0; i < 10; i++) {
                    const nr = rnd() < p.nr;
                    const helped = !nr && rnd() < p.help;
                    const ok = !nr && (rnd() < p.ok + (k - 1) * 0.05);
                    M.log(store, { id: s + '-item', skill: s, session: s + '-g' + k, ok, nr, assist: helped ? ['partial'] : ['ind'], indep: helped ? 2 : 0 });
                }
            }
            if (name === pattern && s === skill) return M.evaluate(store, {}, CRITERIA).assistedQualifies;
        }
    }
    return null;
}

let pass = 0, fail = 0;
const pad = (s, n) => String(s).padEnd(n);
console.log('id'.padEnd(7), pad('النمط', 18), pad('المهارة', 10), pad('المتوقع', 24), pad('المقيس', 24), 'الحكم');
for (const c of matrix.cases) {
    const row = byKey.get(c.pattern + '|' + c.skill);
    const e = c.expect;
    const problems = [];
    if (!row) problems.push('الخلية غابت عن المولّد');
    else {
        if (row.now !== e.verdict) problems.push(`verdict ${row.now} ≠ ${e.verdict}`);
        if (row.label !== e.label) problems.push(`label «${row.label}» ≠ «${e.label}»`);
        if (row.old !== e.old_mastery) problems.push(`old ${row.old} ≠ ${e.old_mastery}`);
        if (typeof e.streak_min === 'number' && row.streak < e.streak_min) problems.push(`streak ${row.streak} < ${e.streak_min}`);
    }
    if (typeof e.assisted_qualifies === 'boolean') {
        const aq = assistedQualifies(c.pattern, c.skill);
        if (aq !== e.assisted_qualifies) problems.push(`assistedQualifies ${aq} ≠ ${e.assisted_qualifies}`);
    }
    const good = problems.length === 0;
    good ? pass++ : fail++;
    console.log(pad(c.id, 7), pad(c.pattern, 18), pad(c.skill, 10),
        pad(`${e.verdict} / ${e.label}`, 24), pad(row ? `${row.now} / ${row.label}` : '—', 24),
        good ? '✓' : '✗ ' + problems.join('; '));
}

const oldCount = rows.filter(r => r.old).length;
const newCount = rows.filter(r => r.now === 'independent').length;
const assisted = rows.filter(r => r.label === 'يبلغ العتبة بمساعدة فقط').length;
console.log(`\nالقديم: ${oldCount}/${rows.length} إتقان — mastery-v1: ${newCount}/${rows.length} مستقل + ${assisted}/${rows.length} يبلغ بمساعدة فقط`);
if (matrix.summary) {
    const s = matrix.summary;
    const sums = [
        ['old_mastery_count', s.old_mastery_count, oldCount],
        ['new_independent_count', s.new_independent_count, newCount],
        ['new_assisted_qualifies_count', s.new_assisted_qualifies_count, assisted],
    ];
    for (const [name, want, got] of sums) {
        const okSum = want === got;
        okSum ? pass++ : fail++;
        console.log(`  ${okSum ? '✓' : '✗'} ${name}: ${got}${okSum ? '' : ' ≠ ' + want}`);
    }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
