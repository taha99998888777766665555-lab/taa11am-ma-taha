# -*- coding: utf-8 -*-
"""يملأ بصمات ملفات فروع bayt-alhuruf الليلية في الملحق.
المصدر: قراءة وسيطة عبر GitHub API مرّرها الوسيط (blob sha من شجرة كل التزام، وsha256 من محتوى الـblob).
لم أقرأ البايتات بنفسي: المستودع محجوب عني (٤٠٤). كل صف يقول ذلك في عمود measurement_source."""
import csv, re, collections

RAW = '/workspace/work/night_hashes_raw.txt'
BASE = '/workspace/bayt-rights'

groups, cur_g, cur_pre = [], None, None
for line in open(RAW, encoding='utf-8'):
    line = line.rstrip('\n').strip()
    if not line:
        continue
    if line.startswith('@GROUP'):
        _, name, commit = line.split()
        cur_g = dict(branch=name, commit=commit, entries=[])
        cur_pre = None
        groups.append(cur_g)
        continue
    if line.startswith('@SCREENS'):
        cur_pre = line.split()[1]
        continue
    if line.startswith('@FRAMES'):
        cur_pre = line.split()[1]
        continue
    for chunk in line.split(' · '):
        m = re.match(r'^(\S+\.(?:png|md|html|css|js|json|sh))\s*[—-]\s*blob\s+([0-9a-f]{40})\s*[—-]\s*sha256\s+([0-9a-f]{64})\s*[—-]\s*(\d+)(?:\s*بايت)?$', chunk.strip())
        if m:
            full = m.group(1)
            cur_g['entries'].append(dict(name=full.split('/')[-1], blob=m.group(2), sha256=m.group(3), bytes=int(m.group(4)),
                                         path=(cur_pre + full if cur_pre and '/' not in full else full)))
            continue
        m2 = re.match(r'^(\S+\.png)\s+([0-9a-f]{8})\s+(\d+)$', chunk.strip())
        if m2:
            cur_g['entries'].append(dict(name=m2.group(1), blob=m2.group(2), sha256='', bytes=int(m2.group(3)),
                                         path=cur_pre + m2.group(1), short=True))
            continue
        print('UNPARSED:', chunk[:80])

# resolve the 3 abbreviated onboarding frames from character-lab (same content, stated by the source)
ref = {}
for g in groups:
    for e in g['entries']:
        if not e.get('short'):
            ref.setdefault(e['name'], e)
for g in groups:
    for e in g['entries']:
        if e.get('short'):
            r = ref[e['name']]
            assert r['blob'].startswith(e['blob']) and r['bytes'] == e['bytes'], (e, r)
            e['blob'], e['sha256'] = r['blob'], r['sha256']
            e['resolved_from'] = r['path']
            e['short'] = False

rows = []
for g in groups:
    for e in g['entries']:
        rows.append(dict(branch=g['branch'], commit=g['commit'], path=e['path'], name=e['name'],
                         blob_sha=e['blob'], sha256=e['sha256'], bytes=e['bytes'],
                         resolved_from=e.get('resolved_from', '')))
print('rows', len(rows), collections.Counter(r['branch'] for r in rows))
print('total bytes', sum(r['bytes'] for r in rows))
by_blob = collections.defaultdict(list)
for r in rows:
    by_blob[r['blob_sha']].append(r['path'])
dups = {b: p for b, p in by_blob.items() if len(p) > 1}
print('distinct blobs', len(by_blob), 'duplicate groups', len(dups))
for b, p in dups.items():
    print('  dup', b[:8], p)
# format checks
assert all(re.fullmatch(r'[0-9a-f]{40}', r['blob_sha']) for r in rows)
assert all(re.fullmatch(r'[0-9a-f]{64}', r['sha256']) for r in rows)
assert len({r['path'] for r in rows}) == len(rows) == 68, len(rows)
print('all format checks passed')

def kind_of(p):
    if '/frames/' in p and p.endswith('.png'):
        return 'إطار شخصية'
    if p.endswith('.png'):
        return 'لقطة شاشة'
    if p.endswith('.md'):
        return 'وثيقة'
    if p.endswith(('.html', '.css', '.js', '.json', '.sh')):
        return 'كود/قالب'
    return 'أخرى'

F = ['id', 'path', 'branch', 'commit', 'file_kind', 'class_', 'sha256', 'blob_sha', 'bytes',
     'measurement_source', 'dup_of', 'source', 'licence', 'approval_state', 'in_payload', 'note']
out = []
for i, r in enumerate(sorted(rows, key=lambda x: (x['branch'], x['path'])), 1):
    k = kind_of(r['path'])
    others = [p for p in by_blob[r['blob_sha']] if p != r['path']]
    out.append(dict(
        id='UI-%03d' % i, path=r['path'], branch=r['branch'], commit=r['commit'], file_kind=k,
        class_='أ — قديمة مولدة مجمدة',
        sha256=r['sha256'], blob_sha=r['blob_sha'], bytes=r['bytes'],
        measurement_source='قياس وسيط عبر GitHub API (blob sha من شجرة الالتزام، sha256 من محتوى الـblob) — لم أقرأ البايتات مباشرة',
        dup_of=('مطابق المحتوى لـ: ' + '، '.join(others)) if others else '',
        source='ليلة ٣٠-٣١ ديسمبر ٢٠٢٦ — %s، إنتاج داخلي على فرع تطوير%s' % (
            r['branch'], ('؛ البصمة منسوخة من مطابقها ' + r['resolved_from']) if r['resolved_from'] else ''),
        licence='عمل داخلي للمشروع — لا طرف ثالث',
        approval_state=('قيد المراجعة — إطار لشخصية قائمة، لا يُعتمد قبل قرار المالك' if k == 'إطار شخصية'
                        else ('غير معتمد — لقطة شاشة لنموذج، وليست أصلًا معتمدًا' if k == 'لقطة شاشة'
                              else 'غير معتمد — فرع تطوير لم يُدمج ولم يُنشر')),
        in_payload='لا',
        note=('الصنف (أ) بأمر التكليف الليلي؛ الاسم «قديمة مولدة مجمدة» لا يصف عملًا أُنتج الليلة، والوصف الدقيق «عمل داخلي جديد»'
              + ('؛ محتواها مكرّر مع مسار آخر فلا تُعدّ أصلًا مستقلًا' if others else ''))))

o = BASE + '/Bayt_UI_Night_Branches.csv'
with open(o, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=F, lineterminator='\n'); w.writeheader(); w.writerows(out)
print('wrote', o, len(out), 'rows')
print('kinds', collections.Counter(x['file_kind'] for x in out))
