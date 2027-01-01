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
  'معلق': 'provisional-listening',            /* OPEN: السجل يقول «معلق»؛ المواصفة تعدّ pending محجوبًا. هذا الخيار هو ما يجعل المحجوب ٤٦٨ بالضبط. */
  'مغلق': 'allowlisted',                      /* OPEN: «مغلق» في السجل = صف مُغلق لا تسجيل مرفوض. */
  'مفتوح — لا سلسلة توثيق بايتية لهذا المسار': 'undocumented',
};
const ALLOWED_IN_PUBLIC = new Set(['approved', 'allowlisted', 'provisional-listening']);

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

/* الملفات التي يشغّلها التطبيق: مسارات الصوت في script.js (قاموس EduAudio ونشاطاته) */
const script = fs.readFileSync(path.join(ROOT, 'script.js'), 'utf8');
const paths = [...new Set([...script.matchAll(/["']((?:assets|sound|knight-counting|source-audio)\/[^"']*?\.(?:mp3|wav|ogg))["']/g)].map(m => m[1]))].sort();

const files = [], byHash = {}, counts = {};
const CODES = ['undocumented', 'unclassified', 'pending-listening', 'unapproved', 'provisional-listening', 'approved', 'allowlisted'];
let missing = 0, unknownState = 0;
for (const p of paths) {
  const abs = path.join(ROOT, p);
  if (!fs.existsSync(abs)) { missing++; continue; }
  const h = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
  const row = byHashLedger.get(h);
  const state = row ? (STATE_OF[row.state] || 'unclassified') : 'undocumented';
  if (row && !STATE_OF[row.state]) unknownState++;
  files.push([p, h, CODES.indexOf(state)]);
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
    rule: 'الحالة مربوطة بالبصمة؛ مسار بلا صف = undocumented = محجوب في النسخة العامة',
  },
  state_codes: CODES,
  files,   /* [المسار، البصمة، رمز الحالة] — يُبنى منها في التشغيل: مسار→حالة، وبصمة→حالة */
};
fs.mkdirSync(path.join(ROOT, 'rights'), { recursive: true });
fs.writeFileSync(path.join(ROOT, OUT), JSON.stringify(index));
const bytes = fs.statSync(path.join(ROOT, OUT)).size;
console.log(JSON.stringify({ files: files.length, missing, blocked_paths: blockedPaths, blocked_hashes: blockedInPublic, states: counts, unknown_state_rows: unknownState, bytes }, null, 1));
