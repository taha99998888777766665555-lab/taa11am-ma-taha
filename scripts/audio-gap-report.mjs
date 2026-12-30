#!/usr/bin/env node
/* تقرير فجوات الأصوات: ما تشير إليه الشيفرة والبيانات، وما هو موجود فعلًا على القرص.
   لا يعدّل شيئًا، ولا يخمّن: كل صف مبني على نص مذكور في ملف مصدر. */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const SKIP = new Set(['node_modules', '.git', 'tests', 'reports']);
const EXTS = new Set(['.js', '.json', '.html', '.mjs', '.css']);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (EXTS.has(path.extname(e.name))) out.push(p);
  }
  return out;
}

const files = walk(root);
const refs = new Map();          /* مسار الصوت ← ملفات المصدر */
const AUDIO_RE = /(?:\.\/)?((?:beit-al-kalimat\/)?(?:assets|audio)\/[A-Za-z0-9_\-\/.]+\.(?:mp3|wav|ogg|m4a))/g;

for (const f of files) {
  const rel = path.relative(root, f);
  let txt;
  try { txt = fs.readFileSync(f, 'utf8'); } catch (e) { continue; }
  let m;
  while ((m = AUDIO_RE.exec(txt))) {
    let p = m[1];
    if (!refs.has(p)) refs.set(p, new Set());
    refs.get(p).add(rel);
  }
}

/* المسار النسبي يُحلّ من جذر التطبيق الذي يذكره: bayt-games/ أو beit-al-kalimat/ أو جذر المستودع */
const candidatesFor = (p, src) => {
  const out = [];
  if (p.startsWith('bayt-games/') || p.startsWith('beit-al-kalimat/')) out.push(p);
  else {
    if (src && src.startsWith('bayt-games/')) out.push('bayt-games/' + p);
    if (src && src.startsWith('beit-al-kalimat/')) out.push('beit-al-kalimat/' + p);
    if (src) out.push(path.join(path.dirname(src), p));   /* نسبي إلى مجلد الملف المصدر */
    out.push(p);
    if (!p.startsWith('bayt-games/')) out.push('bayt-games/' + p);
    if (!p.startsWith('beit-al-kalimat/')) out.push('beit-al-kalimat/' + p);
  }
  return out;
};
const resolve = (p, src) => candidatesFor(p, src).find(c => fs.existsSync(path.join(root, c))) || null;

/* كل ملفات الصوت على القرص */
const allAudio = [];
(function scan(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) scan(p);
    else if (/\.(mp3|wav|ogg|m4a)$/i.test(e.name)) allAudio.push(path.relative(root, p));
  }
})(root);
const audioSet = new Set(allAudio);
const rows = [];
for (const [p, srcs] of [...refs.entries()].sort()) {
  const list = [...srcs].sort();
  let norm = null;
  for (const src of list) { const r = resolve(p, src); if (r) { norm = r; break; } }
  if (!norm) norm = candidatesFor(p, list[0])[0];
  const exists = !!resolve(p, list[0]) || audioSet.has(norm) || list.some(s => !!resolve(p, s));
  rows.push({ path: norm, exists, sources: list });
}
const referenced = new Set(rows.filter(r => r.exists).map(r => r.path));
const orphans = allAudio.filter(a => !referenced.has(a)).sort();
const missing = rows.filter(r => !r.exists);

const dirCount = list => list.reduce((m, p) => { const d = path.dirname(p); m[d] = (m[d] || 0) + 1; return m; }, {});
const byDir = o => Object.entries(o).sort((a, b) => b[1] - a[1]);

fs.mkdirSync('reports', { recursive: true });
const csv = ['الحالة,المسار,عدد المصادر,المصادر'];
for (const r of rows) csv.push(`${r.exists ? 'موجود' : 'مفقود'},${r.path},${r.sources.length},"${r.sources.join(' ')}"`);
for (const o of orphans) csv.push(`غير مرتبط,${o},0,`);
fs.writeFileSync('reports/audio-gap-report.csv', '\ufeff' + csv.join('\n') + '\n', 'utf8');

const L = [];
L.push('# تقرير فجوات الأصوات — مبنى على الإشارات في الشيفرة والبيانات');
L.push('');
L.push('> مولَّد بـ`scripts/audio-gap-report.mjs`. لا يعدّل شيئًا. كل صف = مسار صوت مذكور حرفيًا في ملف مصدر.');
L.push('');
L.push('## الحصيلة');
L.push('');
L.push('| البند | العدد |');
L.push('|---|---|');
L.push(`| ملفات صوت على القرص | ${allAudio.length} |`);
L.push(`| مسارات مذكورة في المصادر | ${rows.length} |`);
L.push(`| مذكور وموجود | ${rows.filter(r => r.exists).length} |`);
L.push(`| **مذكور وغير موجود** | **${missing.length}** |`);
L.push(`| **موجود وغير مذكور في أي مصدر** | **${orphans.length}** |`);
L.push('');
if (missing.length) {
  L.push('## مذكور وغير موجود (ربط مكسور)');
  L.push('');
  L.push('| المسار | المصادر |');
  L.push('|---|---|');
  for (const r of missing) L.push(`| \`${r.path}\` | ${r.sources.join('<br>')} |`);
  L.push('');
}
L.push('## الموجود وغير المرتبط، بحسب المجلد');
L.push('');
L.push('| المجلد | العدد |');
L.push('|---|---|');
for (const [d, n] of byDir(dirCount(orphans))) L.push(`| \`${d}\` | ${n} |`);
L.push('');
fs.writeFileSync('reports/audio-gap-report.md', L.join('\n'), 'utf8');

console.log(JSON.stringify({ disk: allAudio.length, refs: rows.length, ok: rows.filter(r => r.exists).length,
  missing: missing.length, orphans: orphans.length, missingSample: missing.slice(0, 12).map(r => r.path),
  orphanDirs: byDir(dirCount(orphans)).slice(0, 8) }, null, 1));
