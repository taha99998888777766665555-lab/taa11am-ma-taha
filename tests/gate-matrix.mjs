/* gate-matrix.mjs — بوابة الـ١٢ خلية: تثبيت سلوك mastery-v1 كما قِيس في تقرير قبل/بعد.
   التشغيل: node tests/gate-matrix.mjs
   يخرج بالرمز 1 عند أي انحراف، ويطبع صفًّا لكل خلية: المتوقع مقابل المقيس.
   ما تثبته البوابة: أن المحرك يعطي الحكم المتوقع لكل نمط سلوكي اصطناعي.
   ما لا تثبته: أن المعيار نفسه صحيح تربويًا (قرار مالك)، ولا أي شيء عن طالب حقيقي. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
import { cohort, boundary, CRITERIA } from './cohort.mjs';

const require = createRequire(import.meta.url);
const HERE = path.dirname(fileURLToPath(import.meta.url));
/* مسار المحرك قابل للتوجيه لنسخة أخرى عبر MASTERY_ENGINE، ليُثبت tests/gate-selfcheck.mjs
   أن البوابة تفشل فعلًا حين يتغيّر المحرك. الافتراضي هو محرك المشروع نفسه. */
const ENGINE = process.env.MASTERY_ENGINE
    ? path.resolve(process.env.MASTERY_ENGINE)
    : path.join(HERE, '..', 'beit-al-kalimat', 'mastery-v1.js');
const M = require(ENGINE);
const matrix = JSON.parse(fs.readFileSync(path.join(HERE, 'gate-matrix.json'), 'utf8'));

const rows = cohort(CRITERIA);
const byKey = new Map(rows.map(r => [r.pattern + '|' + r.skill, r]));

/* الخلية تُقاس أيضًا بحكم assistedQualifies، ويأتي من cohort.mjs (المولّد الوحيد).
   كان هنا مولّد ثانٍ مدمج ببذرة 7 خاصة به، فكان يقيس مجموعة ليست مجموعة التقرير. */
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
        const aq = row ? row.assisted : null;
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
/* ---------- حالات الحدّ: ما لا تثبته الـ١٢ خلية الخشنة ---------- */
const boundarySpec = JSON.parse(fs.readFileSync(path.join(HERE, 'gate-boundary.json'), 'utf8'));
console.log('\n— حالات الحدّ —');
for (const c of boundarySpec.cases) {
    const got = boundary(c);
    const problems = [];
    if (got.verdict !== c.expect.verdict) problems.push(`verdict ${got.verdict} ≠ ${c.expect.verdict}`);
    if (typeof c.expect.assisted === 'boolean' && got.assisted !== c.expect.assisted) problems.push(`assisted ${got.assisted} ≠ ${c.expect.assisted}`);
    if (typeof c.expect.old_mastery === 'boolean' && got.old_mastery !== c.expect.old_mastery) problems.push(`old_mastery ${got.old_mastery} ≠ ${c.expect.old_mastery}`);
    const good = problems.length === 0;
    good ? pass++ : fail++;
    console.log(pad(c.id, 18), pad(c.expect.verdict, 12), pad(got.verdict, 12), pad('pct ' + got.pctPerSession.join('/'), 18), good ? '✓' : '✗ ' + problems.join('; '));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
