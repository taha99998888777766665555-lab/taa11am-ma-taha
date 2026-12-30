# -*- coding: utf-8 -*-
"""سجل أصول فروع bayt-alhuruf الليلية (محجوبة عني: ٤٠٤ بلا اعتماد).
المصدر الوحيد المتاح: قوائم الملفات التي مرّرها الوسيط عبر وكيل الربط (GitHub REST compare،
مقارنة كل فرع بـmain عند a7618c70، رؤوس الفحص 2026-12-30T20:43Z، كلها added).
لا بصمات ولا أحجام ولا أسماء لقطات: هذه الأعمدة تُترك فارغة بسبب معلوم لا يُخمَّن."""
import csv

NIGHT = 'ليلة ٣٠-٣١ ديسمبر ٢٠٢٦'
GROUPS = [
    dict(group='dev/character-lab', commit='f6ff663be1cdd5e15bd849a2d6411792ff3906f5', ahead=2,
         named=['character-lab/CHARACTER-LAB-AR.md', 'character-lab/frames.json', 'character-lab/index.html',
                'character-lab/lab.css', 'character-lab/lab.js'],
         frames=['character-lab/frames/%s.png' % n for n in
                 ['idle', 'jump', 'fall', 'celebrate'] + ['run%d' % i for i in range(8)]],
         screens=0),
    dict(group='dev/ui-concept-hybrid', commit='14118a547f35cfbde8e03c7a8e9090afda59616f', ahead=22,
         named=['docs/design/ui-concept-hybrid/README.md', 'docs/design/ui-concept-hybrid/index.html',
                'docs/design/ui-concept-hybrid/research/UI-RESEARCH-AR.md'],
         frames=[], screens=18),
    dict(group='dev/onboarding-model', commit='8cc09bcedf9ee0b8f6c941ef1c939e5803d33de7', ahead=2,
         named=['docs/ui-concepts/onboarding-model/README-AR.md', 'docs/ui-concepts/onboarding-model/INTEGRATION-NOTES.md',
                'docs/ui-concepts/onboarding-model/index.html', 'docs/ui-concepts/onboarding-model/test/run.sh',
                'docs/ui-concepts/onboarding-model/test/smoke.js'],
         frames=['docs/ui-concepts/onboarding-model/frames/%s.png' % n for n in ['idle', 'jump', 'celebrate']],
         screens=22),
]

def kind_of(p):
    if '/frames/' in p and p.endswith(('.png', '.webp', '.jpg')):
        return 'إطار شخصية'
    if p.endswith(('.png', '.webp', '.jpg')):
        return 'لقطة شاشة'
    if p.endswith('.md'):
        return 'وثيقة'
    if p.endswith(('.html', '.css', '.js', '.json', '.sh')):
        return 'كود/قالب'
    return 'أخرى'

rows = []
n = 0
for g in GROUPS:
    for p in g['named'] + g['frames']:
        n += 1
        k = kind_of(p)
        is_frame = k == 'إطار شخصية'
        rows.append(dict(
            id='AUD-UI-%03d' % n, path=p, branch=g['group'], commit=g['commit'],
            group_label=g['group'], file_kind=k, class_='أ — قديمة مولدة مجمدة',
            source='%s — %s، إنتاج داخلي على فرع تطوير (ليس توليدًا قديمًا مجمدًا: انظر note)' % (NIGHT, g['group']),
            licence='عمل داخلي للمشروع — لا طرف ثالث',
            sha256='غير مقيس — المستودع محجوب عني (٤٠٤)',
            blob_sha='', bytes='',
            approval_state=('قيد المراجعة — إطار لشخصية قائمة، لا يُعتمد قبل قرار المالك' if is_frame
                            else 'غير معتمد — فرع تطوير لم يُدمج ولم يُنشر'),
            in_payload='لا',
            note=('الصنف (أ) بأمر التكليف الليلي؛ الاسم الأصلي للصنف «قديمة مولدة مجمدة» لا يصف عملًا أُنتج الليلة، '
                  'فالوصف الصحيح: عمل داخلي جديد. يُترك القرار في التسمية للمالك.')))
    if g['screens']:
        n += 1
        rows.append(dict(
            id='AUD-UI-%03d' % n, path='%s/screens/*.png' % ('docs/design/ui-concept-hybrid' if 'hybrid' in g['group'] else 'docs/ui-concepts/onboarding-model'),
            branch=g['group'], commit=g['commit'], group_label=g['group'], file_kind='لقطة شاشة',
            class_='أ — قديمة مولدة مجمدة',
            source='%s — %s، لقطات نماذج (لا أصول إنتاج)' % (NIGHT, g['group']),
            licence='عمل داخلي للمشروع — لا طرف ثالث',
            sha256='غير مقيس — المستودع محجوب عني (٤٠٤)', blob_sha='', bytes='',
            approval_state='غير معتمد — لقطة شاشة لنموذج، وليست أصلًا معتمدًا',
            in_payload='لا',
            note='صف مجمّع يمثّل %d ملفًا؛ أسماؤها غير متاحة لي. لا تُسجَّل معتمدة ولا أصلًا للإنتاج.' % g['screens']))

out = '/workspace/bayt-rights/Bayt_UI_Night_Branches.csv'
F = ['id', 'path', 'branch', 'commit', 'group_label', 'file_kind', 'class_', 'source', 'licence',
     'sha256', 'blob_sha', 'bytes', 'approval_state', 'in_payload', 'note']
with open(out, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=F, lineterminator='\n'); w.writeheader(); w.writerows(rows)
print('rows', len(rows), '->', out)
import collections
print(collections.Counter(r['file_kind'] for r in rows))
print('named paths', sum(1 for r in rows if '*' not in r['path']), 'group rows', sum(1 for r in rows if '*' in r['path']))
print('files represented', sum(1 for r in rows if '*' not in r['path']) + 18 + 22)
