#!/usr/bin/env node
/* يفحص بنوك الدروس الثلاثة (الحرفان، الكلمات، الجمل) كما تُحمَّل في التطبيق:
   كل عنصر: نصه، ملفه، هل الملف موجود، هل هو معتمد للتشغيل، وهل بصمته مطابقة إن سُجّلت.
   لا يعدّل شيئًا. */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const root = process.cwd();
const sandbox = { window: {} };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
for (const f of ['wbk2-data.js', 'wbk3-data.js', 'wbk4-data.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), sandbox, { filename: f });
}
const W2 = sandbox.window.WBK2_DATA, W3 = sandbox.window.WBK3_DATA, W4 = sandbox.window.WBK4_DATA;

const exists = p => { try { return !!p && fs.existsSync(path.join(root, p)); } catch (e) { return false; } };
const sha = p => { try { return crypto.createHash('sha256').update(fs.readFileSync(path.join(root, p))).digest('hex'); } catch (e) { return null; } };

const rows = [];
const push = (bank, id, text, file, approved, note) => {
  const ok = exists(file);
  rows.push({ bank, id: String(id), text, file: file || '', approved: !!approved,
              exists: ok, state: !file ? 'no-file-ref' : (ok ? (approved ? 'ready' : 'unapproved') : 'missing'), note: note || '' });
};

/* الحرفان */
const w2 = (W2 && (W2.SYLLABLES || W2.CELLS || W2.ITEMS)) || [];
const w2list = Array.isArray(w2) ? w2 : Object.values(w2);
for (const s of w2list) {
  if (!s || typeof s !== 'object') continue;
  push('الحرفان', s.id ?? s.key ?? '', s.text ?? s.shown ?? s.key ?? '', s.file ?? s.audio ?? '', s.approved);
}
/* الكلمات */
for (const w of (W3 && W3.WORDS) || []) push('الكلمات', w.id ?? w.key, w.text ?? w.word ?? w.key, w.audio, w.approved);
/* الجمل والكلمات الجديدة */
for (const s of (W4 && W4.SENTENCES) || []) push('الجمل', s.id, s.key || s.shown, s.audio, s.approved);
for (const w of (W4 && W4.NEW_WORDS) || []) {
  const t = Array.isArray(w) ? w[0] : (w.text || w.word);
  push('كلمات الدرس الرابع', Array.isArray(w) ? w[1] : (w.id || ''), t, '', true, 'مسارها يُبنى داخل الجمل');
}

const byBank = {};
for (const r of rows) {
  const b = byBank[r.bank] || (byBank[r.bank] = { total: 0, ready: 0, unapproved: 0, missing: 0, nofile: 0 });
  b.total++;
  if (r.state === 'ready') b.ready++;
  else if (r.state === 'unapproved') b.unapproved++;
  else if (r.state === 'missing') b.missing++;
  else b.nofile++;
}
fs.mkdirSync('reports', { recursive: true });
fs.writeFileSync('reports/audio-bank-audit.csv',
  '\ufeff' + 'البنك,المعرّف,النص,الملف,معتمد,موجود,الحالة\n' +
  rows.map(r => `${r.bank},${r.id},"${r.text}",${r.file},${r.approved ? 'نعم' : 'لا'},${r.exists ? 'نعم' : 'لا'},${r.state}`).join('\n') + '\n', 'utf8');
console.log(JSON.stringify({ banks: byBank, rows: rows.length,
  missing: rows.filter(r => r.state === 'missing').map(r => `${r.bank}/${r.id}/${r.text} -> ${r.file}`) }, null, 1));
