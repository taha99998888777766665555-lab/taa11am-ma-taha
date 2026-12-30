# -*- coding: utf-8 -*-
"""Linkage table for the 35 final/words recordings: file -> word -> tashkeel -> lesson -> data reference.
Inputs: /workspace/work/words_src.json (parsed from wbk3-data.js / wbk4-data.js in tree a7e8450),
        /workspace/work/edu_probe.tsv (sha256/ffprobe measurements)."""
import json, re, csv
src = json.load(open('/workspace/work/words_src.json'))
probe = {l.split('\t')[0]: l.rstrip('\n').split('\t') for l in open('/workspace/work/edu_probe.tsv')}
FATHA = '\u064e'

def voc(w):
    out = []
    for ch in w:
        out.append(ch)
        if '\u0621' <= ch <= '\u064a':
            out.append(FATHA)
    return ''.join(out)

raw3 = dict(src['raw3']); aud3 = dict(src['aud3'])
nw = {k: v for v, k in src['nw']}; na4 = dict(src['na4'])
rows = []
for n in range(1, 26):
    rows.append(dict(path=aud3[str(n)], word=voc(raw3[str(n)]), word_bare=raw3[str(n)],
        basis='مشتق بقاعدة الدرس الثالث «كل حرف بفتحة» (wbk3-data.js: FATHA)', lesson='٣', order=n,
        data_ref='wbk3-data.js AUDIO[%d]' % n,
        marker='تعليق المصدر في wbk3-data.js: «معتمدة من صاحب المشروع بعد الاستماع (٢٥ من ٢٥)» و«مقفلة (words-master-lock.json)» — ملف القفل غير موجود في الشجرة'))
for key in nw:
    p = na4[key]; order = int(re.search(r'w(\d+)\.', p).group(1))
    rows.append(dict(path=p, word=nw[key], word_bare=re.sub('[\u064b-\u0652\u0640]', '', nw[key]),
        basis='نصّ مشكَّل صريح في wbk4-data.js: NEW_WORDS', lesson='٤', order=order,
        data_ref='wbk4-data.js NEW_AUDIO["%s"]' % key,
        marker='لا علامة اعتماد لكل ملف؛ wbk4-data.js يعلن AUDIO_CHECKED=false'))
rows.sort(key=lambda r: r['order'])
assert len(rows) == 35 and len({r['path'] for r in rows}) == 35
out = '/workspace/bayt-rights/Bayt_FinalWords_35_Linkage_2z.csv'
F = ['order', 'path', 'sha256', 'bytes', 'duration_s', 'sample_rate', 'word', 'word_bare', 'vocalized_basis', 'lesson', 'data_ref', 'prior_marker', 'library_class', 'approval_basis']
with open(out, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=F, lineterminator='\n'); w.writeheader()
    for r in rows:
        pr = probe[r['path']]
        w.writerow({'order': r['order'], 'path': r['path'], 'sha256': pr[1], 'bytes': pr[2], 'duration_s': '%.2f' % float(pr[3]),
            'sample_rate': pr[4], 'word': r['word'], 'word_bare': r['word_bare'], 'vocalized_basis': r['basis'], 'lesson': r['lesson'],
            'data_ref': r['data_ref'], 'prior_marker': r['marker'], 'library_class': 'ب — شخصية معتمدة',
            'approval_basis': 'قرار المالك: الإلحاق بالمكتبة (ب) — §2ز، تكليف ليلة ٣٠-٣١ ديسمبر'})
print('wrote', out, len(rows))
