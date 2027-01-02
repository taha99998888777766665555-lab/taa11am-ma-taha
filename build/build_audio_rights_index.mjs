#!/usr/bin/env node
/* يبني audio-rights-index.json من سجل الحقوق + بصمات الملفات التي يشغّلها التطبيق فعلًا.
   التشغيل: node build/build_audio_rights_index.mjs
   المبدأ: الحالة تُربط بالبصمة (sha256) لا بالمسار. الملف نفسه يُبصم مرة عند البناء؛
   وعند التشغيل تُقرأ الخريطة مسار→بصمة (سريعة) ثم بصمة→حالة (المرجع القانوني). */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const LEDGER = 'rights-ledger/AUDIO_RIGHTS_LEDGER_BAYT_EDU.csv';
const OUT = 'rights/audio-rights-index.json';

/* جدول الحالات: نص سجل الحقوق ← حالة المواصفة (PLAYBACK-RIGHTS-GUARD-SPEC §3).
   مفتوح (OPEN) حيث لم يسمِّ السجل الحالة باسمها؛ التغيير هنا سطر واحد ويُعاد البناء. */
const STATE_OF = {
  'اعتماد مكتوب في بيانات المشروع + قرار المالك — لا استماع منّي ولا «معتمد نهائيًا» وفق §4': 'approved',
  'قرار المالك فقط (لا علامة اعتماد لكل ملف؛ AUDIO_CHECKED=false) — لا استماع منّي': 'allowlisted',
  'معتمد في بيانات المشروع (approved:true) — لا يرقى إلى «معتمد نهائيًا» وفق §4 من PROJECT_RULES': 'provisional-listening',
  'معلق': 'unclassified',                   /* حكم عامل الحقوق 1ad3397: «معلق» حالة توثيق لا ترخيص، والترخيص بُعد مستقل ⇒ محجوب في العامة. */
  'مغلق': 'allowlisted',
  'اعتماد المالك — مقطع من تسجيله الأصلي 2027-01-02 (قصّ موثّق، مرجع 341367780)': 'approved',
  'اعتماد المالك — مقطع مقصوص من تسجيله IVC 2027-01-01 20:33 (قصّ موثّق، مرجع 341300588)': 'approved',
  'اعتماد المالك للنشر — قرار 341240399 (أعداد قديمة بصوت NAMAA، مطلوب استبدالها بصوته لاحقًا)': 'approved',
  'اعتماد المالك بعد الاستماع — قرار 340806116 (حزمة numbers_set_72_v3)': 'approved',                      /* حكم عامل الحقوق 1ad3397: «مغلق» = allowlisted (تأكيد). */
  'مفتوح — لا سلسلة توثيق بايتية لهذا المسار': 'undocumented',
};
const ALLOWED_IN_PUBLIC = new Set(['approved', 'allowlisted', 'provisional-listening']);

/* السجل وملف الربط يعيشان في فرع الحقوق dev/rights-ledger. على فرع النشر قد يغيبان:
   الجدول المبني (rights/audio-rights-index.json) هو ما يعمل في التطبيق، وهذا السكربت لإعادة بنائه عند تحديث السجل. */
if (!fs.existsSync(path.join(ROOT, LEDGER))) {
  console.log(JSON.stringify({ skipped: true, reason: 'السجل غير موجود على هذا الفرع (' + LEDGER + ')؛ الجدول المبني هو المستعمل. أعد البناء على فرع الحقوق.' }));
  process.exit(0);
}
const csv = fs.readFileSync(path.join(ROOT, LEDGER), 'utf8').replace(/^\uFEFF/, '');

/* قارئ CSV صحيح (RFC4180): حقول السجل فيها فواصل ونصوص عربية طويلة، والفصل بالسطر يفسدها */
function parseCsv(text) {
  const rows = []; let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows;
}
const rows = parseCsv(csv);
const head = rows[0];
const I = { id: head.indexOf('id'), path: head.indexOf('path'), source: head.indexOf('source'), sha: head.indexOf('sha256'), state: head.indexOf('approval_state') };
const byHashLedger = new Map();
for (const r of rows.slice(1)) {
  const sha = (r[I.sha] || '').trim().toLowerCase();
  if (!sha) continue;
  byHashLedger.set(sha, { id: (r[I.id] || '').trim(), state: (r[I.state] || '').trim() });
}

/* جدول ربط الترخيص (عامل الحقوق، cfe1e68 على السجل 228): أعمدة قرار لكل بصمة.
   لا يُغيّر قرار التشغيل؛ يُضاف إليه حتى يتغيّر صف واحد فيُعاد البناء. */
const LICENCE = 'rights-ledger/LICENCE-PATH-MAP-20270101.csv';
const licenceRows = fs.existsSync(path.join(ROOT, LICENCE)) ? parseCsv(fs.readFileSync(path.join(ROOT, LICENCE), 'utf8').replace(/^\uFEFF/, '')) : [];
const lHead = licenceRows[0] || [];
const LI = { sha: lHead.indexOf('sha256'), id: lHead.indexOf('ledger_id'), tool: lHead.indexOf('tool'), cls: lHead.indexOf('source_class'), lp: lHead.indexOf('licence_path'), na: lHead.indexOf('next_action'), st: lHead.indexOf('current_state'), lf: lHead.indexOf('lifted_to') };
const DICT = { tool: [], source_class: [], licence_path: [], next_action: [], state_in_map: [], lifted_to: [] };
const dictAdd = (k, v) => { const i = DICT[k].indexOf(v); if (i >= 0) return i; DICT[k].push(v); return DICT[k].length - 1; };
const licByHash = new Map();
for (const r of licenceRows.slice(1)) {
  const sha = (r[LI.sha] || '').trim().toLowerCase();
  if (!sha) continue;
  /* النصوص المكررة تُخزَّن مرة واحدة في القاموس؛ كل صف يشير إليها برقم */
  licByHash.set(sha, [r[LI.id] || '', dictAdd('tool', r[LI.tool] || ''), dictAdd('source_class', r[LI.cls] || ''),
    dictAdd('licence_path', r[LI.lp] || ''), dictAdd('next_action', r[LI.na] || ''), dictAdd('state_in_map', r[LI.st] || ''),
    dictAdd('lifted_to', r[LI.lf] || '')]);
}

/* الملفات التي يشغّلها التطبيق: مسارات الصوت في script.js (قاموس EduAudio ونشاطاته) */
const script = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
const paths = [...new Set([...script.matchAll(/["']((?:assets|sound|knight-counting|source-audio)\/[^"']*?\.(?:mp3|wav|ogg))["']/g)].map(m => m[1]))].sort();

const files = [], byHash = {}, counts = {}, decisions = {}, decisionHashes = new Set();
const CODES = ['undocumented', 'unclassified', 'pending-listening', 'unapproved', 'provisional-listening', 'approved', 'allowlisted'];
let missing = 0, unknownState = 0;
for (const p of paths) {
  const abs = path.join(ROOT, p);
  if (!fs.existsSync(abs)) { missing++; continue; }
  const h = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
  const row = byHashLedger.get(h);
  const state = row ? (STATE_OF[row.state] || 'unclassified') : 'undocumented';
  if (row && !STATE_OF[row.state]) unknownState++;
  const lic = licByHash.get(h) || null;
  if (lic) { decisionHashes.add(h); decisions[h] = lic; }
  files.push([p, h, CODES.indexOf(state), lic ? 1 : 0]);
  if (!byHash[h]) byHash[h] = state;
  counts[state] = (counts[state] || 0) + 1;
}

const blockedInPublic = Object.values(byHash).filter(st => !ALLOWED_IN_PUBLIC.has(st)).length;
const blockedPaths = files.filter(([, h]) => !ALLOWED_IN_PUBLIC.has(byHash[h])).length;
const index = {
  meta: {
    built: new Date().toISOString(),
    ledger: LEDGER,
    ledger_rows: byHashLedger.size,
    played_files: files.length,
    blocked_in_public: blockedPaths,
    states: counts,
    licence_map_rows: licByHash.size,
    files_with_decision_row: decisionHashes.size,
    licence_map_note: 'أعمدة القرار من LICENCE-PATH-MAP-20270101.csv؛ لا تغيّر قرار التشغيل، تغيّر صفًا واحدًا فيُعاد البناء',
    rule: 'الحالة مربوطة بالبصمة؛ مسار بلا صف = undocumented = محجوب في النسخة العامة',
  },
  state_codes: CODES,
  decision_columns: ['ledger_id', 'tool', 'source_class', 'licence_path', 'next_action', 'state_in_map', 'lifted_to'],
  decision_dict: DICT,   /* النصوص مرة واحدة؛ الأرقام في decisions تشير إليها */
  decisions,             /* بصمة → [ledger_id, tool, source_class, licence_path, next_action, state_in_map] */
  files,   /* [المسار، البصمة، رمز الحالة] — يُبنى منها في التشغيل: مسار→حالة، وبصمة→حالة */
};
fs.mkdirSync(path.join(ROOT, 'rights'), { recursive: true });
fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify(index));
const bytes = fs.statSync(path.join(ROOT, OUT)).size;
console.log(JSON.stringify({ files: files.length, missing, blocked_paths: blockedPaths, decision_rows: decisionHashes.size, blocked_hashes: blockedInPublic, states: counts, unknown_state_rows: unknownState, bytes }, null, 1));
