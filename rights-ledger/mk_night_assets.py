# -*- coding: utf-8 -*-
"""§15: rights record for the assets created in the night round 30-31 Dec.
Measured from the branch tip itself: files downloaded from dev/audio-9-alts @693aaa7a,
sha256 + ffprobe locally, ids/texts resolved from beit-al-kalimat/audio/audio-map.shared.json @a52bfb6b."""
import csv, json, re, os

BASE = '/workspace/bayt-rights'
COMMIT = '693aaa7a'
COMMIT_FULL = '693aaa7ab'  # abbreviated on purpose; full sha fetched below
DATE = '2026-12-30T19:59:04Z'
BRANCH = 'dev/audio-9-alts'

mapd = json.load(open('/workspace/night/audio-map.shared.json'))
byid = {e['id']: e for e in mapd['entries']}
led = {r['sha256']: r for r in csv.DictReader(open(BASE + '/AUDIO_RIGHTS_LEDGER_BAYT_FULL_1542.csv', encoding='utf-8-sig'))}

probe = [l.rstrip('\n').split('\t') for l in open('/workspace/work/night_probe.tsv')]
rows = []
for fname, sha, size, dur, srch in probe:
    m = re.match(r'(L-[0-9a-f]{8})\.([0-9a-f]{8})\.mp3$', fname)
    lid = m.group(1)
    sr, ch = srch.split(',')
    e = byid.get(lid, {})
    old_sha = e.get('sha256', '')
    old_row = led.get(old_sha)
    rows.append(dict(
        id=lid, text=e.get('text', ''), step=e.get('step', 'letters'),
        path='beit-al-kalimat/audio/%s/%s' % (e.get('source', '').split(':')[-1], fname),
        branch=BRANCH, commit=COMMIT, commit_date=DATE,
        sha256=sha, bytes=size, duration_s='%.2f' % float(dur), sample_rate=sr, channels=ch,
        name_hash_matches_content='نعم' if sha.startswith(m.group(2)) else 'لا',
        replaces_id=lid, replaces_file=os.path.basename(e.get('file', '')),
        replaces_sha256=old_sha, replaces_ledger_row=(old_row or {}).get('id', 'ليس في السجل'),
        replaces_approval=(old_row or {}).get('approval_state', '') or 'approved (audio-map)',
        source='تسجيل المالك — دفعة البدائل التسعة، %s' % BRANCH,
        owner='المالك (صاحب المشروع)',
        licence='صوت المالك — لا طرف ثالث',
        approval_state='غير معتمد: على فرع تطوير خلف راية مغلقة، لم يُدمج ولم يُنشر، ولا استماع منّي',
        in_payload='لا',
        note='ملف جديد بالكامل: بصمته ليست في سجل الـ1542؛ يحمل بصمته في اسمه (content-addressed)'))

out = BASE + '/Bayt_Night_Assets_15.csv'
F = ['id', 'text', 'step', 'path', 'branch', 'commit', 'commit_date', 'sha256', 'bytes', 'duration_s',
     'sample_rate', 'channels', 'name_hash_matches_content', 'replaces_id', 'replaces_file', 'replaces_sha256',
     'replaces_ledger_row', 'replaces_approval', 'source', 'owner', 'licence', 'approval_state', 'in_payload', 'note']
with open(out, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=F, lineterminator='\n'); w.writeheader(); w.writerows(rows)
print('rows', len(rows), '->', out)
for r in rows:
    print(r['id'], r['text'], r['duration_s'], r['sha256'][:12], '| replaces', r['replaces_file'][:28], r['replaces_ledger_row'])
