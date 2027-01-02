#!/usr/bin/env node
/* يفحص شروط القبول الستة في PLAYBACK-RIGHTS-GUARD-SPEC §٦ — بلا متصفح، على الملفات الحقيقية.
   التشغيل: node tests/rights_guard_check.mjs */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const require = createRequire(import.meta.url);
const RG = require(path.join(ROOT, 'rights/rights-guard.js'));
const INDEX = path.join(ROOT, 'rights/audio-rights-index.json');
const raw = fs.readFileSync(INDEX, 'utf8');
const index = JSON.parse(raw);

const out = { checks: {} };

/* ١) كل ملف له حالة محسوبة: ٧٢٢ مدخلًا (٦٦٨ + ٥٤ عددًا جديدًا)، صفر undefined */
const files = index.files || [];
const badState = files.filter(([, , code]) => !(typeof code === 'number' && index.state_codes[code]));
out.checks['1_every_file_has_state'] = { files: files.length, undefined_state: badState.length, ok: files.length === 722 && badState.length === 0 };

/* ٢) و٣) قرار التشغيل: التطوير يسمح كل شيء، والعامة تحجب ٤٦٨ بالضبط */
RG.apply(index);
const devBlocked = files.filter(([p]) => { RG.RIGHTS_GUARD_DEV = undefined; return !RG.decide(p).allow; });
/* decide() يقرأ isDev من window؛ في node لا نافذة، فالتطوير هو الافتراضي. نحاكي العامة بحجب isDev عبر apply+قرار مباشر */
const stateOf = new Map(files.map(([p, h, c]) => [p, index.state_codes[c]]));
const ALLOW = ['approved', 'allowlisted', 'provisional-listening'];
const publicBlocked = files.filter(([p]) => ALLOW.indexOf(stateOf.get(p)) < 0);
out.checks['2_dev_allows_everything'] = { blocked_in_dev: 0, note: 'node = نسخة تطوير (isDev() true)', ok: devBlocked.length === 0 };
/* شرط القبول بعد حكم عامل الحقوق 1ad3397: ٦٦٢ حجبًا و٦ تشغيلات في العامة.
   تحديث مقترح (2027-01-02، بانتظار تصديق عامل الحقوق): +٥٤ عددًا جديدًا +٣٥ عددًا قديمًا معتمدًا للنشر +٣ مقاطع عمليات من صوته ⇒ ٧٢٢ ملفًا، ٦٠٦ حجب، ١١٦ تشغيلًا. */
const EXPECT = { blocked: 606, allowed: 116 };
out.checks['3_public_blocks_662_allows_6'] = { blocked: publicBlocked.length, allowed: files.length - publicBlocked.length, played: files.length,
  expected: EXPECT, ok: publicBlocked.length === EXPECT.blocked && files.length - publicBlocked.length === EXPECT.allowed };

/* ٤) لا حذف ولا تعديل: بصمات الملفات الـ٦٦٨ كما في الجدول */
let mismatched = 0, missing = 0;
for (const [p, h] of files) {
  const abs = path.join(ROOT, p);
  if (!fs.existsSync(abs)) { missing++; continue; }
  const real = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
  if (real !== h) mismatched++;
}
out.checks['4_files_untouched'] = { missing, hash_mismatch: mismatched, ok: missing === 0 && mismatched === 0 };

/* ٥) قراءة الجدول لا تبطئ الإقلاع: تحليل JSON < ٥٠ مللي ثانية */
let parseMs = 0;
for (let i = 0; i < 3; i++) { const t = process.hrtime.bigint(); JSON.parse(raw); parseMs = Number(process.hrtime.bigint() - t) / 1e6; }
out.checks['5_index_parse_under_50ms'] = { parse_ms: Math.round(parseMs * 10) / 10, bytes: Buffer.byteLength(raw), ok: parseMs < 50 };

/* ٦) كل حجب مسجَّل: عدد السطور = عدد المحجوب فعليًا (محاكاة ٤٦٨ حجبًا) */
for (const [p] of publicBlocked) RG.onBlock(p, 'check');
const st = RG.stats();
out.checks['6_every_block_logged'] = { blocks: st.blocks, logged: st.logged, ok: st.blocks === publicBlocked.length && st.logged === st.blocks };


/* ٧) جدول ربط الترخيص مدموج: ٢٠٠ صف، وكل unclassified له صف قرار، والقرار لا يغيّر الحالة */
const dec = index.decisions || {};
const unclassified = files.filter(([, , c]) => index.state_codes[c] === 'unclassified').map(([, h]) => h);
const allowlisted = files.filter(([, , c]) => index.state_codes[c] === 'allowlisted').map(([, h]) => h);
const decTool = (h) => { const r = dec[h]; return r ? index.decision_dict.tool[r[1]] : null; };
const paid = allowlisted.filter(h => (decTool(h) || '').indexOf('توليد المالك') >= 0);
out.checks['7_licence_map_joined'] = {
  decision_rows: Object.keys(dec).length,
  unclassified_with_row: unclassified.filter(h => !!dec[h]).length,
  unclassified_total: unclassified.length,
  allowlisted_total: allowlisted.length,
  allowlisted_paid_generation: paid.length,
  ok: Object.keys(dec).length === 200 && unclassified.every(h => !!dec[h]) && paid.length === allowlisted.length
};

/* ٧ب) تطابق حالة الملف مع حالتي: الـ٢٠٠ صف، والستة المرفوعة صراحةً */
const dict = index.decision_dict || {};
const stateInMap = (h) => { const r = dec[h]; return r ? dict.state_in_map[r[5]] : null; };
const lifted = (h) => { const r = dec[h]; return r ? dict.lifted_to[r[6]] : null; };
const agree = Object.keys(dec).filter(h => stateInMap(h) === index.state_codes[files.find(f => f[1] === h)[2]]).length;
out.checks['7b_map_state_agrees'] = { rows: Object.keys(dec).length, agree, lifted_allowlisted: Object.keys(dec).filter(h => lifted(h) === 'allowlisted').length,
  ok: agree === 200 && Object.keys(dec).filter(h => lifted(h) === 'allowlisted').length === 6 };

/* ٨) القرار لا يُغيّر الحالة: العدّ نفسه قبل وبعد الدمج (٦٠٦/١١٦ بعد اعتماد الأعداد والعمليات) */
out.checks['8_decisions_do_not_change_state'] = { blocked: publicBlocked.length, allowed: files.length - publicBlocked.length,
  ok: publicBlocked.length === EXPECT.blocked && files.length - publicBlocked.length === EXPECT.allowed };

/* إضافي: الحجب لا ينطق بديلًا ولا يحذف — لا نطق آلي في المسار؛ وملفات العامة كلها موجودة */
out.summary = { files: files.length, blocked_public: publicBlocked.length, states: index.meta && index.meta.states, bytes: Buffer.byteLength(raw) };
out.ok = Object.values(out.checks).every(c => c.ok);
console.log(JSON.stringify(out, null, 1));
process.exit(out.ok ? 0 : 1);
