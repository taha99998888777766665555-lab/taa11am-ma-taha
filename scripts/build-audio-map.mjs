#!/usr/bin/env node
/**
 * محرك الأصوات المشترك — مولّد خريطة «معرّف ← ملف» وتقرير التغطية.
 *
 * المصدر الوحيد للحقيقة هو بنك بيت الكلمات: wbk2-data.js (الحرفان)، wbk3-data.js (الكلمات)،
 * wbk4-data.js (الجمل وكلماتها الجديدة)، وbeit-al-kalimat/audio/audio-manifest.json (الحروف).
 * يقرأ السكربت نصوص البنك كما هي بالتشكيل، ويشتق لكل عنصر معرّفًا ثابتًا، ويكتب:
 *   beit-al-kalimat/audio/audio-map.shared.json   خريطة المعرّف ← الملف مع بصمة كل ملف
 *   beit-al-kalimat/audio/coverage-report.md      تقرير التغطية: كل عنصر بلا تسجيل
 *   beit-al-kalimat/audio/coverage-report.csv     التقرير نفسه جدوليًا
 *
 * قواعد ثابتة: لا مطابقة نصية وقت التشغيل (المفاتيح معرّفات فقط)، لا إزالة تشكيل (المفاتيح تُشتق
 * من النص المشكَّل كما هو)، لا توليد صوت ولا استدعاء شبكة، لا تعديل لأي أصل صوتي.
 * التشغيل مرتين يعطي الملفات نفسها بايتًا ببايت: لا وقت ولا ترتيب عشوائي في الناتج.
 *
 * الاستعمال:  node scripts/build-audio-map.mjs [--check 20]
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BK = join(ROOT, 'beit-al-kalimat');
const OUT_MAP = join(BK, 'audio', 'audio-map.shared.json');
const OUT_MD = join(BK, 'audio', 'coverage-report.md');
const OUT_CSV = join(BK, 'audio', 'coverage-report.csv');
const LETTER_MANIFEST = join(BK, 'audio', 'audio-manifest.json');

const STEPS = [
    { key: 'letters', label: 'الحروف' },
    { key: 'pairs', label: 'الحرفان' },
    { key: 'words', label: 'الكلمات' },
    { key: 'sentences', label: 'الجمل' },
];

const sha1_8 = (text) => createHash('sha1').update(text, 'utf8').digest('hex').slice(0, 8);
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

/** يحمّل ملفات البنك في سياق معزول ويعيد الكائنات المعلنة على self/window. */
function loadBank() {
    const ctx = {};
    ctx.self = ctx;
    ctx.window = ctx;
    createContext(ctx);
    for (const file of ['wbk2-data.js', 'wbk3-data.js', 'wbk4-data.js']) {
        runInContext(readFileSync(join(ROOT, file), 'utf8'), ctx, { filename: file });
    }
    const { WBK2_DATA, WBK3_DATA, WBK4_DATA } = ctx;
    if (!WBK2_DATA || !WBK3_DATA || !WBK4_DATA) throw new Error('بنك بيت الكلمات لم يُحمّل كاملًا');
    return { WBK2_DATA, WBK3_DATA, WBK4_DATA };
}

/** يقرأ ملف التسجيل ويتحقق من وجوده ويعيد بصمته وحجمه. */
function inspect(file, base = ROOT) {
    if (!file) return { exists: false, sha256: null, bytes: 0 };
    const abs = join(base, file);
    if (!existsSync(abs)) return { exists: false, sha256: null, bytes: 0 };
    const buf = readFileSync(abs);
    return { exists: true, sha256: sha256(buf), bytes: statSync(abs).size };
}

function entry(step, id, text, file, approved, source, base = ROOT) {
    const info = inspect(file, base);
    let status;
    if (!file) status = 'missing';
    else if (!info.exists) status = 'file-not-found';
    else if (!approved) status = 'unverified';
    else status = 'approved';
    return { id, step, text, file: file || null, sha256: info.sha256, bytes: info.bytes, status, source };
}

/** الحروف: بنك بيت الكلمات يسجّل المعرّف نفسه، فيُتحقق من أن المعرّف مشتق من النص لا مكتوب يدويًا. */
function letterEntries() {
    const manifest = JSON.parse(readFileSync(LETTER_MANIFEST, 'utf8'));
    const rows = [];
    const problems = [];
    for (const item of manifest.items) {
        const derived = 'L-' + sha1_8(item.text);
        if (derived !== item.bank_id) problems.push({ bank_id: item.bank_id, derived, text: item.text });
        // مسارات بنك الحروف نسبية إلى beit-al-kalimat، وتُوحَّد في الخريطة إلى مسار من جذر المستودع.
        const e = entry('letters', item.bank_id, item.text, 'beit-al-kalimat/' + item.file, item.status === 'approved', `audio-manifest.json:${item.track}`);
        if (e.sha256 && item.sha256 && e.sha256 !== item.sha256) {
            e.status = 'hash-mismatch';
        }
        rows.push(e);
    }
    return { rows, problems, manifest };
}

function pairEntries({ WBK2_DATA }) {
    return WBK2_DATA.SYLLABLES.map((s) =>
        entry('pairs', 'P-' + sha1_8(s.key), s.key, s.audio, s.approved === true, `wbk2:${s.id}`));
}

function wordEntries({ WBK3_DATA, WBK4_DATA }) {
    const rows = WBK3_DATA.WORDS.map((w) =>
        entry('words', 'W-' + sha1_8(w.key), w.key, w.audio, w.approved === true, `wbk3:${w.id}`));
    const audioByText = new Map();
    for (const a of WBK4_DATA.allAudio()) if (a.kind === 'word') audioByText.set(a.text, a.file);
    for (const [text, slug] of WBK4_DATA.NEW_WORDS) {
        rows.push(entry('words', 'W-' + sha1_8(text), text, audioByText.get(text) || null, WBK4_DATA.AUDIO_CHECKED === true, `wbk4:${slug}`));
    }
    return rows;
}

function sentenceEntries({ WBK4_DATA }) {
    return WBK4_DATA.SENTENCES.map((s) =>
        entry('sentences', 'S-' + sha1_8(s.key), s.key, s.audio, s.approved === true && WBK4_DATA.AUDIO_CHECKED !== false, `wbk4:${s.id}`));
}

function build() {
    const bank = loadBank();
    const letters = letterEntries();
    const rows = [...letters.rows, ...pairEntries(bank), ...wordEntries(bank), ...sentenceEntries(bank)];

    // معرّف مكرر بنصين مختلفين يعني تصادمًا في الاشتقاق: يوقف التوليد بدل كتابة خريطة خاطئة.
    const seen = new Map();
    for (const r of rows) {
        if (seen.has(r.id) && seen.get(r.id) !== r.text) {
            throw new Error(`تصادم معرّفات: ${r.id} للنصين «${seen.get(r.id)}» و«${r.text}»`);
        }
        seen.set(r.id, r.text);
    }
    rows.sort((a, b) => (a.step === b.step ? (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : STEPS.findIndex((s) => s.key === a.step) - STEPS.findIndex((s) => s.key === b.step)));

    const map = {
        format: 'bayt-audio-map/1',
        source: 'wbk2-data.js, wbk3-data.js, wbk4-data.js, beit-al-kalimat/audio/audio-manifest.json',
        note: 'معرّف ← ملف. المفاتيح مشتقة من نص البنك المشكَّل كما هو: L-/P-/W-/S- + أول 8 من sha1. لا مطابقة نصية وقت التشغيل ولا إزالة تشكيل.',
        steps: STEPS,
        entries: rows.map(({ id, step, text, file, sha256: h, bytes, status, source }) => ({ id, step, text, file, sha256: h, bytes, status, source })),
    };
    return { map, rows, letters };
}

function coverage(rows) {
    const byStep = new Map(STEPS.map((s) => [s.key, { total: 0, approved: 0, unverified: 0, missing: 0, other: 0, items: [] }]));
    for (const r of rows) {
        const g = byStep.get(r.step);
        g.total += 1;
        if (r.status === 'approved') g.approved += 1;
        else if (r.status === 'unverified') { g.unverified += 1; g.items.push(r); }
        else if (r.status === 'missing' || r.status === 'file-not-found') { g.missing += 1; g.items.push(r); }
        else { g.other += 1; g.items.push(r); }
    }
    return byStep;
}

function writeReport(rows, byStep) {
    const total = rows.length;
    const approved = rows.filter((r) => r.status === 'approved').length;
    const gaps = rows.filter((r) => r.status !== 'approved');

    const md = [];
    md.push('# تقرير تغطية الأصوات — بنك بيت الكلمات');
    md.push('');
    md.push('> مولَّد آليًا بـ`scripts/build-audio-map.mjs`. لا يُحرَّر يدويًا. المفتاح معرّف مشتق من نص البنك المشكَّل، والقيمة ملف التسجيل وبصمته.');
    md.push('');
    md.push('## الحصيلة');
    md.push('');
    md.push('| الخطوة | العناصر | مسجَّل ومعتمد | بلا تسجيل | بانتظار اعتماد | أخرى |');
    md.push('|---|---|---|---|---|---|');
    for (const s of STEPS) {
        const g = byStep.get(s.key);
        md.push(`| ${s.label} | ${g.total} | ${g.approved} | ${g.missing} | ${g.unverified} | ${g.other} |`);
    }
    md.push(`| **المجموع** | **${total}** | **${approved}** | **${rows.filter((r) => r.status === 'missing' || r.status === 'file-not-found').length}** | **${rows.filter((r) => r.status === 'unverified').length}** | **${rows.filter((r) => !['approved', 'missing', 'file-not-found', 'unverified'].includes(r.status)).length}** |`);
    md.push('');
    md.push('## كل عنصر بلا تسجيل معتمد');
    md.push('');
    if (!gaps.length) {
        md.push('لا يوجد: كل عنصر في البنك له تسجيل معتمد.');
    } else {
        md.push('| المعرّف | الخطوة | النص | الحالة | الملف |');
        md.push('|---|---|---|---|---|');
        for (const r of gaps) md.push(`| \`${r.id}\` | ${STEPS.find((s) => s.key === r.step).label} | ${r.text} | ${r.status} | ${r.file || '—'} |`);
    }
    md.push('');
    md.push('## كيف يُقرأ هذا التقرير');
    md.push('');
    md.push('- «بلا تسجيل» يعني أن البنك لا يشير إلى ملف، أو أن الملف المذكور غير موجود في المستودع.');
    md.push('- «بانتظار اعتماد» يعني أن الملف موجود ومسجَّل، لكن البنك لم يعتمده بعد؛ لا يُشغَّل للطالب قبل الاعتماد.');
    md.push('- الخريطة تحمل بصمة كل ملف، فأي استبدال تسجيل يظهر كتغيّر في البصمة لا كتغيير صامت.');
    writeFileSync(OUT_MD, md.join('\n') + '\n', 'utf8');

    const csv = ['id,step,text,status,file,sha256'];
    for (const r of rows) {
        const text = '"' + r.text.replace(/"/g, '""') + '"';
        csv.push([r.id, r.step, text, r.status, r.file || '', r.sha256 || ''].join(','));
    }
    writeFileSync(OUT_CSV, csv.join('\n') + '\n', 'utf8');
    return { total, approved, gaps: gaps.length };
}

/** عيّنة يدوية: يتحقق أن الملف موجود وأن بصمته في الخريطة تطابق الملف على القرص. */
function checkSample(map, size) {
    const step = Math.max(1, Math.floor(map.entries.length / size));
    const picked = [];
    for (let i = 0; i < map.entries.length && picked.length < size; i += step) picked.push(map.entries[i]);
    let ok = 0;
    for (const e of picked) {
        const info = inspect(e.file);
        const good = info.exists && info.sha256 === e.sha256;
        if (good) ok += 1;
        else console.log(`  ✗ ${e.id} ${e.text} → ${e.status} ${e.file || '(لا ملف)'}`);
    }
    console.log(`عيّنة ${picked.length} عنصرًا: ${ok} سليمة، ${picked.length - ok} تحتاج مراجعة.`);
    return ok === picked.length;
}

const args = process.argv.slice(2);
const checkIdx = args.indexOf('--check');
const sampleSize = checkIdx >= 0 ? Number(args[checkIdx + 1] || 20) : 0;

const { map, rows } = build();
const byStep = coverage(rows);
writeFileSync(OUT_MAP, JSON.stringify(map, null, 2) + '\n', 'utf8');
const summary = writeReport(rows, byStep);

console.log(`الخريطة: ${summary.total} معرّفًا، ${summary.approved} معتمدًا، ${summary.gaps} بلا تسجيل معتمد.`);
for (const s of STEPS) {
    const g = byStep.get(s.key);
    console.log(`  ${s.label}: ${g.total} عنصرًا — معتمد ${g.approved}، بلا تسجيل ${g.missing}، بانتظار اعتماد ${g.unverified}، أخرى ${g.other}`);
}
console.log(`كُتب: ${OUT_MAP.replace(ROOT + '/', '')}, ${OUT_MD.replace(ROOT + '/', '')}, ${OUT_CSV.replace(ROOT + '/', '')}`);
if (sampleSize) process.exit(checkSample(map, sampleSize) ? 0 : 1);
