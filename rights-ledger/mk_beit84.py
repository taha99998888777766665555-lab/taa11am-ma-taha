# -*- coding: utf-8 -*-
"""ملحق ٣: شجرة beit-al-kalimat/audio (٨٤ ملفًا = عائلة «الـ٨٤» في المكتبة ب).
القياس من شجرة المستودع a7e8450 + خريطة الصوت audio-map.shared.json @a52bfb6b (معرّف ← نص ← حالة)."""
import os, csv, json, hashlib, subprocess, collections

REPO = '/workspace/t2'
BASE = '/workspace/bayt-rights'
ROOT = os.path.join(REPO, 'beit-al-kalimat/audio')
mapd = json.load(open('/workspace/night/audio-map.shared.json'))
byfile = {os.path.basename(e['file']): e for e in mapd['entries']}
led = {r['sha256']: r for r in csv.DictReader(open(BASE + '/AUDIO_RIGHTS_LEDGER_BAYT_FULL_1542.csv', encoding='utf-8-sig'))}

def probe(p):
    j = json.loads(subprocess.run(['ffprobe', '-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', p],
                                  capture_output=True, text=True).stdout)
    return (j['format'].get('duration'), j['streams'][0].get('sample_rate'), j['streams'][0].get('channels'))

files = []
for d, _, fs in os.walk(ROOT):
    for f in fs:
        if f.endswith('.mp3'):
            files.append(os.path.join(d, f))
files.sort()
rows = []
for p in files:
    b = open(p, 'rb').read()
    h = hashlib.sha256(b).hexdigest()
    dur, sr, ch = probe(p)
    e = byfile.get(os.path.basename(p), {})
    twin = led.get(h)
    rows.append(dict(
        path=os.path.relpath(p, REPO), sha256=h, bytes=len(b), duration_s='%.2f' % float(dur or 0),
        sample_rate=sr, channels=ch, audio_id=e.get('id', ''), text=e.get('text', ''), step=e.get('step', ''),
        map_status=e.get('status', 'ليس في الخريطة'),
        in_ledger=(twin or {}).get('id', 'لا'),
        library_class='ب — شخصية معتمدة' if e.get('status') == 'approved' else 'ج — مجهولة المصدر',
        source=('خريطة الصوت audio-map.shared.json (%s): معرّف %s نص %s' % (e.get('source', ''), e.get('id', ''), e.get('text', ''))
                if e else 'لا صف في خريطة الصوت'),
        approval_state=('approved في خريطة الصوت' if e.get('status') == 'approved'
                        else ('unverified في خريطة الصوت' if e.get('status') == 'unverified' else 'لا حالة'))))
out = BASE + '/Bayt_BeitAlKalimat_84.csv'
F = ['path', 'audio_id', 'text', 'step', 'sha256', 'bytes', 'duration_s', 'sample_rate', 'channels',
     'library_class', 'map_status', 'approval_state', 'in_ledger', 'source']
with open(out, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=F, lineterminator='\n'); w.writeheader(); w.writerows(rows)
print('rows', len(rows), '->', out)
print('classes', collections.Counter(r['library_class'] for r in rows))
print('map_status', collections.Counter(r['map_status'] for r in rows))
print('in ledger', collections.Counter('نعم' if r['in_ledger'] != 'لا' else 'لا' for r in rows))
print('rates', collections.Counter(r['sample_rate'] for r in rows))
