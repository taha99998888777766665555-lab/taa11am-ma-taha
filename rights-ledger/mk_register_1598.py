# -*- coding: utf-8 -*-
"""السجل الموحّد لصوت بيت الحروف — ١٥٩٨ صفًا (مسارًا) ب١٥ حقلًا.
الاتحاد: 769 صفًا من شجرة bayt-games + 773 من الشجرة التعليمية + 56 صفًا فريدًا من شجرة
beit-al-kalimat/audio (الـ٨٤ ناقص ٢٨ مكرّرة بالبصمة في السجلين السابقين).
تصنيف الـ٨٤ بحالة خريطة الصوت audio-map.shared.json @a52bfb6b: approved ← (ب)، unverified ← (ج).
لكل صف من الـ٨٤ يظهر سند الخريطة في عمود source داخل هذا السجل، بما فيها الـ٢٨ المكرّرة.
"""
import csv, json, os, collections

BASE = '/workspace/bayt-rights'
PRE = 'integration/taallam-games/runtime/app/'
payload = {e['path'] for e in json.load(open(BASE + '/payload_tree.json'))['tree'] if e['type'] == 'blob'}

bayt = list(csv.DictReader(open(BASE + '/AUDIO_RIGHTS_LEDGER_BAYT.csv', encoding='utf-8-sig')))
edu = list(csv.DictReader(open(BASE + '/AUDIO_RIGHTS_LEDGER_BAYT_EDU.csv', encoding='utf-8-sig')))
bk = list(csv.DictReader(open(BASE + '/Bayt_BeitAlKalimat_84.csv', encoding='utf-8-sig')))
FIELDS = list(bayt[0].keys())
by_sha = {r['sha256']: r for r in bayt}
by_sha.update({r['sha256']: r for r in edu})

def map_clause(r):
    return ('خريطة الصوت audio-map.shared.json @a52bfb6b: معرّف %s نص «%s» خطوة %s — %s'
            % (r['audio_id'], r['text'], r['step'], r['map_status']))

new_rows, dup_refs = [], []
for r in bk:
    if r['in_ledger'].startswith('AUD-'):   # مكرّر بالبصمة: يُثرى صفه القائم في هذا السجل
        dup_refs.append(r)
        continue
    row = dict.fromkeys(FIELDS, '')
    row.update({
        'id': 'AUD-BK-%04d' % (len(new_rows) + 1),
        'path': r['path'], 'section': r['step'] or r['path'].split('/')[2],
        'library_class': r['library_class'],
        'source': map_clause(r),
        'date': '', 'tool': 'تسجيل المالك', 'licence': 'صوت المالك',
        'sha256': r['sha256'], 'bytes': r['bytes'], 'duration_s': r['duration_s'],
        'sample_rate': r['sample_rate'], 'channels': r['channels'],
        'approval_state': ('approved في خريطة الصوت — اعتماد مكتوب في ملف المشروع، لا استماع منّي'
                           if r['map_status'] == 'approved' else
                           'unverified في خريطة الصوت — بلا اعتماد مكتوب'),
        'in_payload': 'نعم' if PRE + r['path'] in payload else 'لا'})
    new_rows.append(row)

full = bayt + edu + new_rows
enriched = 0
for r in dup_refs:
    t = by_sha.get(r['sha256'])
    if not t:
        continue
    t['source'] = t['source'] + ' | ' + map_clause(r)
    enriched += 1

out = BASE + '/AUDIO_RIGHTS_LEDGER_BAYT_1598.csv'
with open(out, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=FIELDS, lineterminator='\n'); w.writeheader(); w.writerows(full)

print('rows', len(full), 'new BK', len(new_rows), 'dup enriched', enriched)
print('classes', collections.Counter(r['library_class'] for r in full))
print('distinct sha256', len({r['sha256'] for r in full}), 'distinct paths', len({r['path'] for r in full}))
print('in_payload', collections.Counter(r['in_payload'] for r in full))
print('BK in payload', collections.Counter(r['in_payload'] for r in new_rows))
