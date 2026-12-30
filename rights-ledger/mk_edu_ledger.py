# -*- coding: utf-8 -*-
"""Build the educational/* audio rights ledger rows (773 files) on the
15-field schema of AUDIO_RIGHTS_LEDGER_BAYT.csv.
Measured inputs: /workspace/work/edu_probe.tsv (sha256/bytes/duration/rate/channels via ffprobe)
Tree commit: a7e8450cd8094101d91ce6f9e428e06ef96a5788 (taa11am-ma-taha, 2026-12-30 19:19 +03)
"""
import csv, os, json, collections

BASE = '/workspace/bayt-rights'
led_rows = list(csv.DictReader(open(BASE + '/AUDIO_RIGHTS_LEDGER_BAYT.csv', encoding='utf-8-sig')))
FIELDS = list(led_rows[0].keys())
by_sha = {r['sha256']: r for r in led_rows}

# generation register (old locked set) by basename -> candidate rows
gen = collections.defaultdict(list)
for r in csv.DictReader(open(BASE + '/owner-audio-20261227/02_claude_audio/BAYT_AUDIO_RIGHTS.csv', encoding='utf-8-sig')):
    gen[os.path.basename(r['app_path'])].append(r)

# A31 register by basename -> batch_id
a31 = collections.defaultdict(list)
for r in csv.DictReader(open(BASE + '/RIGHTS-POSITIVE-EVIDENCE-v4-plus-A31.csv', encoding='utf-8-sig')):
    a31[os.path.basename(r['site_path'])].append(r)

# project-data approval markers (written flags, not my listening)
refs = json.load(open('/workspace/work/edu_refs.json'))

probe = [l.rstrip('\n').split('\t') for l in open('/workspace/work/edu_probe.tsv')]
probe.sort(key=lambda r: r[0])
out = []
for i, (path, sha, size, dur, sr, ch, br) in enumerate(probe, 1):
    parts = path.split('/')
    section = parts[3] if parts[3] != 'final' else 'final/' + parts[4]
    row = dict.fromkeys(FIELDS, '')
    row['id'] = 'AUD-EDU-%04d' % i
    row['path'] = path
    row['section'] = section
    row['sha256'] = sha
    row['bytes'] = size
    row['duration_s'] = '%.2f' % float(dur) if dur else ''
    row['sample_rate'] = sr
    row['channels'] = ch
    row['in_payload'] = 'نعم'
    twin = by_sha.get(sha)
    base = os.path.basename(path)
    if twin:
        row['library_class'] = twin['library_class']
        row['source'] = ('مطابق بايت-لبايت لصف %s في سجل بيت الحروف (نفس البصمة، نفس الحجم) — يرث تصنيفه؛ %s'
                         % (twin['id'], twin['source'][:180]))
        row['tool'] = twin['tool']
        row['licence'] = twin['licence']
        row['approval_state'] = twin['approval_state']
    elif section.startswith('final/'):
        flags = refs.get(path.replace('assets/audio/educational/', ''), [])
        approved = any(a for _, a in flags)
        if approved:
            row['library_class'] = 'ب — شخصية معتمدة'
            row['source'] = ('عائلة final/ بتوقيع ٤٤١٠٠ هرتز (توقيع المكتبة ب) + علامة اعتماد مكتوبة في بيانات المشروع: '
                             'approved:true في %s — اعتماد كتابي في الملف، لا استماع مني' % flags[0][0])
            row['tool'] = 'تسجيل المالك'
            row['licence'] = 'صوت المالك'
            row['approval_state'] = 'معتمد في بيانات المشروع (approved:true) — لا يرقى إلى «معتمد نهائيًا» وفق §4 من PROJECT_RULES'
        else:
            row['library_class'] = 'ج — مجهولة المصدر'
            row['source'] = ('توقيع ٤٤١٠٠ هرتز يطابق عائلة المكتبة ب، لكن لا علامة اعتماد في بيانات المشروع (%s)؛ '
                             'wbk4-data.js يعلن AUDIO_CHECKED=false — تصنيف مؤقت بانتظار قرار المالك'
                             % (flags[0][0] if flags else 'لا مرجع'))
            row['tool'] = 'غير معروف'
            row['licence'] = 'غير معروف'
            row['approval_state'] = 'بانتظار تأكيد الاستماع (AUDIO_CHECKED=false) — بلا اعتماد مكتوب'
    else:
        row['library_class'] = 'أ — قديمة مولدة مجمدة'
        cand = gen.get(base)
        a31c = a31.get(base)
        bits = ['عائلة educational/ بتوقيع ٢٤٠٠٠ هرتز — تعريف الصنف (أ) بقرار المالك ٢١:٢٩ (educational/* ودفعة ١٢)']
        if cand:
            c = cand[0]
            bits.append('مرشح مصدر: صف سجل التوليد %s/%s (%s) بالاسم نفسه، والبصمة مختلفة (إعادة ترميز ٢٤k) — صلة نصية لا بايتية'
                        % (c['batch'], c['id'], c['app_path']))
        if a31c:
            bits.append('مرشح A31: batch %s' % a31c[0]['batch_id'])
        if not cand and not a31c:
            bits.append('لا صف مطابق في سجل التوليد ولا في A31')
        row['source'] = '؛ '.join(bits)
        row['tool'] = 'توليد بمزوّد صوت' if cand else 'غير معروف'
        row['licence'] = 'غير محسوم'
        row['approval_state'] = ('مفتوح — لا سلسلة توثيق بايتية لهذا المسار'
                                 if not twin else row['approval_state'])
    out.append(row)

# --- إعادة تصنيف الـ٣٥ كلمة في final/words إلى المكتبة (ب) — قرار المالك (§2ز، ليلة ٣٠-٣١ ديسمبر)
# السند: قرار المالك بالإلحاق + علامات مكتوبة في ملفات المشروع. لا يوجد صف اعتماد سابق لهذه الملفات
# في أي سجل (فُحصت ٤٢٧ ملف سجل بالبصمة والاسم: صفر مطابقة).
link = {r['path']: r for r in csv.DictReader(open(BASE + '/Bayt_FinalWords_35_Linkage_2z.csv', encoding='utf-8-sig'))}
reclass = 0
for row in out:
    lr = link.get(row['path'])
    if not lr:
        continue
    reclass += 1
    row['library_class'] = 'ب — شخصية معتمدة'
    row['source'] = ('قرار المالك: الإلحاق بالمكتبة (ب) (§2ز) — الكلمة «%s» (الدرس %s)، ربطها في %s؛ %s'
                     % (lr['word'], lr['lesson'], lr['data_ref'], lr['prior_marker']))
    row['tool'] = 'تسجيل المالك'
    row['licence'] = 'صوت المالك'
    row['approval_state'] = ('اعتماد مكتوب في بيانات المشروع + قرار المالك — لا استماع منّي ولا «معتمد نهائيًا» وفق §4'
                             if lr['lesson'] == '٣' else
                             'قرار المالك فقط (لا علامة اعتماد لكل ملف؛ AUDIO_CHECKED=false) — لا استماع منّي')
print('reclassified final/words to (ب):', reclass)

with open(BASE + '/AUDIO_RIGHTS_LEDGER_BAYT_EDU.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=FIELDS, lineterminator='\n')
    w.writeheader(); w.writerows(out)

full = led_rows + out
with open(BASE + '/AUDIO_RIGHTS_LEDGER_BAYT_FULL_1542.csv', 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=FIELDS, lineterminator='\n')
    w.writeheader(); w.writerows(full)

print('edu rows', len(out), 'full rows', len(full))
print('classes edu', collections.Counter(r['library_class'] for r in out))
print('classes full', collections.Counter(r['library_class'] for r in full))
print('rates edu', collections.Counter(r['sample_rate'] for r in out))
print('approval edu', collections.Counter(r['approval_state'] for r in out))
print('in_payload edu', collections.Counter(r['in_payload'] for r in out))
print('total bytes edu', sum(int(r['bytes']) for r in out))
