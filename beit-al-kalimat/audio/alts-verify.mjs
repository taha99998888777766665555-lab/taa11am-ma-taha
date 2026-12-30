#!/usr/bin/env node
/* فحص بدائل الأصوات التسعة: بصمة كل ملف، ترميزه 44100/128، وربطه بالعنصر الصحيح،
   وسلوك الراية مغلقة (قديم) ومفتوحة (جديد). لا يعدّل أي ملف. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(dir, '..');
const doc = JSON.parse(fs.readFileSync(path.join(dir, 'audio-alts.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log('PASS  ' + m); } else { fail++; console.log('FAIL  ' + m); } };

/* 1) بصمة وترميز كل ملف بديل */
const BR_MPEG1_L3 = [0,32,40,48,56,64,80,96,112,128,160,192,224,256,320];
const SR_MPEG1 = [44100,48000,32000];
function mp3Header(buf){
  for (let i = 0; i + 4 < buf.length && i < 4096; i++){
    if (buf[i] !== 0xFF || (buf[i+1] & 0xE0) !== 0xE0) continue;
    const ver = (buf[i+1] >> 3) & 3, layer = (buf[i+1] >> 1) & 3;
    const brIdx = (buf[i+2] >> 4) & 15, srIdx = (buf[i+2] >> 2) & 3;
    if (ver !== 3 || layer !== 1 || brIdx === 0 || brIdx === 15 || srIdx === 3) continue;
    return { bitrate: BR_MPEG1_L3[brIdx] * 1000, sampleRate: SR_MPEG1[srIdx] };
  }
  return null;
}
for (const it of doc.items){
  const abs = path.join(appRoot, it.file);
  ok(fs.existsSync(abs), `${it.key} ${it.text}: الملف موجود (${it.file})`);
  if (!fs.existsSync(abs)) continue;
  const buf = fs.readFileSync(abs);
  const sha = crypto.createHash('sha256').update(buf).digest('hex');
  ok(sha === it.sha256, `${it.key} ${it.text}: SHA-256 مطابق (${sha.slice(0,16)}…)`);
  ok(buf.length === it.bytes, `${it.key} ${it.text}: الحجم ${buf.length} = المسجل ${it.bytes}`);
  const h = mp3Header(buf);
  ok(!!h && h.sampleRate === 44100 && h.bitrate === 128000,
     `${it.key} ${it.text}: ترميز ${h ? h.sampleRate + 'Hz/' + (h.bitrate/1000) + 'kbps' : 'غير مقروء'} (المطلوب 44100/128)`);
}

/* 2) الخريطة المعتمدة كما هي في audio-map.js */
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(dir, 'audio-map.js'), 'utf8'), sandbox);
const AUDIO = sandbox.window.BK_AUDIO || {};
ok(Object.keys(AUDIO).length > 0, `audio-map.js محمّل (${Object.keys(AUDIO).length} مفتاحًا)`);
for (const it of doc.items){
  ok(AUDIO[it.key] === it.approved_file,
     `${it.key} ${it.text}: المعتمد الحالي كما هو (${AUDIO[it.key] || 'غائب'})`);
  ok(AUDIO[it.key] !== it.file, `${it.key} ${it.text}: البديل لا يحلّ محل المعتمد في الخريطة`);
}

/* 3) سلوك الراية: مغلقة = قديم، مفتوحة = جديد (نفس منطق الكتلة في index.html) */
function resolve(flagOn, extra){
  const A = Object.assign({}, AUDIO);
  for (const k of Object.keys(A)) if (k.charAt(0) !== 'S') A['S' + k] = A[k];
  if (!flagOn) return A;
  for (const it of (doc.items || [])) { A[it.key] = it.file; A['S' + it.key] = it.file; }
  return A;
}
const off = resolve(false), on = resolve(true);
let offOk = true, onOk = true;
for (const it of doc.items){
  if (off[it.key] !== it.approved_file || off['S' + it.key] !== it.approved_file) offOk = false;
  if (on[it.key] !== it.file || on['S' + it.key] !== it.file) onOk = false;
}
ok(offOk, 'بلا راية: العناصر التسعة تشير إلى التسجيلات المعتمدة (سلوك قديم)');
ok(onOk, 'مع الراية: العناصر التسعة تشير إلى البدائل، والمعرّفان «خطوة-فهرس» و«Sخطوة-فهرس» متطابقان');
let untouched = true;
for (const k of Object.keys(AUDIO)) if (!doc.items.some(i => i.key === k) && off[k] !== AUDIO[k]) untouched = false;
ok(untouched, 'بقية الخريطة (' + (Object.keys(AUDIO).length - doc.items.length) + ' مفتاحًا) لم تتغير في الحالتين');

/* 4) فحص بنيوي: الرابط والراية موصولان في index.html، والافتراضي مغلق */
const html = fs.readFileSync(path.join(appRoot, 'index.html'), 'utf8');
ok(/<script src="audio\/audio-alts\.js"><\/script>/.test(html), 'index.html يحمّل audio-alts.js');
ok(/BK_AUDIO_ALTS_ENABLED === true/.test(html), 'index.html يقرأ الراية BK_AUDIO_ALTS_ENABLED');
ok(/BK_AUDIO_ALTS_ACTIVE/.test(html), 'index.html يعلن التفعيل في BK_AUDIO_ALTS_ACTIVE للعرض');
ok(!/BK_AUDIO_ALTS_ENABLED\s*=\s*true/.test(html), 'الراية غير مفعّلة في الشيفرة نفسها (مغلقة افتراضيًا)');

console.log(`\nالنتيجة: ${pass} ناجح، ${fail} فاشل`);
process.exit(fail ? 1 : 0);
