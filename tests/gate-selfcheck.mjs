/* gate-selfcheck.mjs — «بوابة البوابة»: تُثبت أن البوابتين **تفشلان فعلًا** حين يتغيّر
   المحرك، لا أنهما تطبعان ✓ فقط.
   الطريقة: تُنسخ شجرة الاختبارات والمحرك إلى مجلد مؤقت، تُطبَّق طفرة نصية واحدة على
   نسخة المحرك، ثم تُشغَّل البوابة على النسخة. لا يُعدَّل محرك المشروع.
   نوعا الطفرات:
   - منطق المحرك  ⇒ يجب أن تُفشل مصفوفة الـ١٢ خلية (exit 1).
   - افتراضيات المعيار ⇒ يجب أن تُفشل حزمة الوحدة (كتلة ١٣)، وقد تمرّ المصفوفة
     لأنها تمرّر CRITERIA صريحة — وهذا مُعلن لا مفاجأة.
   ما لا تثبته: أن الطفرات المختارة تغطي كل إفساد ممكن، ولا أن ٨٠/٣/٥ معيار صحيح. */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');

function copyTree(dst) {
    fs.mkdirSync(path.join(dst, 'tests'), { recursive: true });
    fs.mkdirSync(path.join(dst, 'beit-al-kalimat'), { recursive: true });
    for (const f of ['cohort.mjs', 'gate-matrix.mjs', 'gate-matrix.json', 'gate-boundary.json', 'mastery-v1-report.mjs', 'mastery-v1.test.mjs']) {
        fs.copyFileSync(path.join(HERE, f), path.join(dst, 'tests', f));
    }
    const engine = path.join(dst, 'beit-al-kalimat', 'mastery-v1.js');
    fs.copyFileSync(path.join(ROOT, 'beit-al-kalimat', 'mastery-v1.js'), engine);
    return engine;
}

function run(dir, script) {
    try {
        execFileSync(process.execPath, [path.join(dir, 'tests', script)], { cwd: dir, stdio: 'pipe' });
        return 0;
    } catch (e) {
        return e.status == null ? 99 : e.status;
    }
}

const LOGIC = [
    ['if (!sessions[i].meets) break;', 'if (false) break;', 'تتابع الجلسات (streak)'],
    ['meets: scored.length >= c.minAttempts && pct >= c.pct', 'meets: pct >= c.pct - 10', 'شرط تحقق الجلسة (تساهل ١٠ نقاط)'],
    ['var verdict = streak >= c.sessions', 'var verdict = streak >= c.sessions - 1', 'شرط عدد الجلسات'],
    ['var oldMastery = oldInd >= 2;', 'var oldMastery = oldInd >= 1;', 'القاعدة القديمة'],
    ['var assistedQualifies = altStreak >= alt.sessions;', 'var assistedQualifies = altStreak >= alt.sessions - 1;', 'حكم البلوغ بمساعدة'],
];

const DEFAULTS = [
    ['sessions: 3,', 'sessions: 1,', 'افتراضي عدد الجلسات'],
    ['pct: 80,', 'pct: 50,', 'افتراضي عتبة النسبة'],
    ['minAttempts: 5,', 'minAttempts: 1,', 'افتراضي أقل محاولات'],
    ['independent: true,', 'independent: false,', 'افتراضي شرط الاستقلال'],
];

let pass = 0, fail = 0;
const ok = (label, cond, detail) => {
    cond ? pass++ : fail++;
    console.log(`  ${cond ? '✓' : '✗'} ${label}${cond ? '' : ' — ' + JSON.stringify(detail)}`);
};

/* ٠) الأساس: النسخة الأصلية تمرّ */
{
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgate-'));
    copyTree(dir);
    ok('الأساس: المصفوفة تمرّ على المحرك الأصلي (٠)', run(dir, 'gate-matrix.mjs') === 0);
    ok('الأساس: حزمة الوحدة تمرّ على المحرك الأصلي (٠)', run(dir, 'mastery-v1.test.mjs') === 0);
    fs.rmSync(dir, { recursive: true, force: true });
}

/* ١) طفرات المنطق ⇒ المصفوفة تفشل */
for (const [from, to, label] of LOGIC) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgate-logic-'));
    const engine = copyTree(dir);
    const src = fs.readFileSync(engine, 'utf8');
    if (!src.includes(from)) { ok(`طفرة «${label}» موجودة في المحرك`, false, from); fs.rmSync(dir, { recursive: true, force: true }); continue; }
    fs.writeFileSync(engine, src.replace(from, to), 'utf8');
    const code = run(dir, 'gate-matrix.mjs');
    ok(`طفرة منطق «${label}» تُفشل المصفوفة (١)`, code === 1, code);
    fs.rmSync(dir, { recursive: true, force: true });
}

/* ٢) طفرات الافتراضيات ⇒ حزمة الوحدة تفشل (كتلة ١٣) */
for (const [from, to, label] of DEFAULTS) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mgate-def-'));
    const engine = copyTree(dir);
    const src = fs.readFileSync(engine, 'utf8');
    if (!src.includes(from)) { ok(`طفرة «${label}» موجودة في المحرك`, false, from); fs.rmSync(dir, { recursive: true, force: true }); continue; }
    fs.writeFileSync(engine, src.replace(from, to), 'utf8');
    const code = run(dir, 'mastery-v1.test.mjs');
    ok(`طفرة افتراضي «${label}» تُفشل حزمة الوحدة (١)`, code === 1, code);
    fs.rmSync(dir, { recursive: true, force: true });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
