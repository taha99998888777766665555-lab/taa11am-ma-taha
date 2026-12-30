#!/usr/bin/env node
/* يُولِّد audio-alts.js من audio-alts.json. المصدر الوحيد هو JSON؛ لا تُعدَّل audio-alts.js يدويًا. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const doc = JSON.parse(fs.readFileSync(path.join(dir, 'audio-alts.json'), 'utf8'));
const map = {};
for (const it of doc.items) map[it.key] = it.file;

const header = '/* خريطة البدائل التجريبية: «خطوة-فهرس» ← ملف بديل. مولَّدة من audio-alts.json (لا تُعدَّل يدويًا).\n' +
  '   لا تُفعَّل افتراضيًا: التطبيق يستعملها فقط عند BK_AUDIO_ALTS_ENABLED أو ?audioAlts=1.\n' +
  '   لا تستبدل أي تسجيل معتمد ولا تغيّر audio-map.js أو audio-manifest.json. */\n';
const body = 'window.BK_AUDIO_ALTS=' + JSON.stringify({
  version: doc.version, status: doc.status, flag: doc.flag, items: doc.items
}) + ';\nwindow.BK_AUDIO_ALTS_MAP=' + JSON.stringify(map) + ';\n';

fs.writeFileSync(path.join(dir, 'audio-alts.js'), header + body, 'utf8');
console.log('wrote audio-alts.js items=' + doc.items.length);
