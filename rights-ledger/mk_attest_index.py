# -*- coding: utf-8 -*-
"""Index of saved approval/attestation artifacts for Bayt al-Huruf, with measured hashes.
Scope: what exists on this box at 2026-12-30 23:2x. No artifact is copied or altered."""
import os, csv, json, hashlib, glob

BASE = '/workspace/bayt-rights'
REPO = '/workspace/t2'

def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()

def rows_of(p):
    try:
        with open(p, encoding='utf-8-sig', errors='replace') as f:
            return max(0, sum(1 for _ in f) - 1)
    except Exception:
        return None

items = []

def add(kind, path, covers=None, note='', signature='غير منطبق', status='محفوظ', ref=''):
    if path.startswith('repo:'):
        ap = os.path.join(REPO, path[5:])
    else:
        ap = path if path.startswith('/') else os.path.join(BASE, path)
    if not os.path.exists(ap):
        items.append(dict(kind=kind, artifact_path=path, sha256='MISSING', bytes='', covers_count='',
                          covers_note=note, signature_present=signature, status='غير موجود', source_ref=ref))
        return
    items.append(dict(kind=kind, artifact_path=path.replace('/workspace/bayt-rights/', '').replace('/workspace/t2/', 'repo:'),
                      sha256=sha(ap), bytes=os.path.getsize(ap), covers_count=covers,
                      covers_note=note, signature_present=signature, status=status, source_ref=ref))

# 1) سجلات الأدلة المرقّمة A13..A31 + الإسقاط
for a in range(13, 32):
    p = 'RIGHTS-POSITIVE-EVIDENCE-v4-plus-A%d.csv' % a
    if os.path.exists(os.path.join(BASE, p)):
        n = rows_of(os.path.join(BASE, p))
        add('سجل أدلة مرقّم', p, n, 'ملحق أدلة A%d — صفوف أدلة مصدر/توليد' % a, 'لا ينطبق (سجل)', 'محفوظ', 'رسائل المالك 2026-12')
add('إسقاط نشر', 'PUBLICATION_RIGHTS_PROJECTION.csv', rows_of(os.path.join(BASE, 'PUBLICATION_RIGHTS_PROJECTION.csv')),
    'إسقاط حقوق النشر لكل أصل في الحمولة', 'لا ينطبق', 'محفوظ', '')

# 2) C2PA: لوحات، مسح، أدلة مشتقة
add('لوحة C2PA', 'C2PA_TEN_SHEETS.json', 10, '١٠ لوحات مصدر: claim_generator و actions، وsigner = null في كلها', 'لا يوجد موقّع (signer: null)', 'محفوظ',
    'c2pa_read.py')
add('لوحة C2PA (نسخة الحزمة)', 'doors-bundle/C2PA_TEN_SHEETS.json', 10, 'نسخة مطابقة داخل حزمة الأبواب', 'لا يوجد موقّع', 'محفوظ', '')
add('مسح C2PA', 'c2pa2/FILES.json', None, 'ملفات مصدر استُخرجت من الحمولة لقراءة JUMBF', 'لا يوجد موقّع', 'محفوظ', 'c2pa_full.py')
add('مسح C2PA', 'c2pa/FILES.json', None, 'ملفات مصدر (دفعة مسك)', 'لا يوجد موقّع', 'محفوظ', 'c2pa_scan.py')
add('فهرس لوحات مسك', 'mesk-sheets/INDEX.json', None, 'فهرس لوحات مسك المصدرية', 'لا يوجد موقّع', 'محفوظ', '')
add('تحقق C2PA (CSV)', 'Bayt_Batch01_10_C2PA_Verification_283457210.csv', rows_of(os.path.join(BASE, 'Bayt_Batch01_10_C2PA_Verification_283457210.csv')),
    'نتيجة تحقق JUMBF لعشر لوحات دفعة ٠١', 'لا يوجد موقّع', 'محفوظ', '283457210')
add('تحقق C2PA (CSV)', 'Bayt_MESK_Parent_Sheets_10_C2PA_283457210.csv', rows_of(os.path.join(BASE, 'Bayt_MESK_Parent_Sheets_10_C2PA_283457210.csv')),
    'نتيجة تحقق لوحات مسك الأم', 'لا يوجد موقّع', 'محفوظ', '283457210')
add('أداة تحقق', 'tsa_verify.py', None, 'سكربت التحقق من طابع زمني (TSA) — لا ملف طابع زمني محفوظ على هذا الصندوق', 'لا يوجد', 'كود فقط', '')

# 3) أدلة الترخيص
add('فهرس تراخيص', 'licence-evidence/index.json', None, 'بصمات ملفات حزمة المصادر والتراخيص', 'لا ينطبق', 'محفوظ', '278142698')
add('تراخيص المصادر', 'licence-evidence/LICENSES.md', None, 'نص الترخيص المرفق بالمصادر', 'لا ينطبق', 'محفوظ', '')
add('بصمات حزمة الترخيص', 'lic-bundle/SHA256SUMS.txt', None, 'بصمات SHA256 لمحتويات lic-bundle', 'لا ينطبق', 'محفوظ', '278142698')
add('سجل بحث الترخيص', 'lic-bundle/Bayt_Rights_Amendment_6_Licence_Search_278142698.csv', rows_of(os.path.join(BASE, 'lic-bundle/Bayt_Rights_Amendment_6_Licence_Search_278142698.csv')),
    'بحث الترخيص لكل مصدر في الملحق ٦', 'لا ينطبق', 'محفوظ', '278142698')
add('إشعارات الطرف الثالث', 'repo:THIRD-PARTY-NOTICES.txt', None, 'إشعارات الحمولة المنشورة (Twemoji CC BY 4.0، خطوط OFL، مكتبات)', 'لا ينطبق', 'محفوظ في المستودع',
    'f3965865291df2df86bc5b3c8ca1a8e03597806c5e5092565cab927d9750d06c')
for f in sorted(os.listdir(os.path.join(BASE, 'applicenses'))) if os.path.isdir(os.path.join(BASE, 'applicenses')) else []:
    add('نص ترخيص تطبيق', 'applicenses/' + f, None, 'نص ترخيص مرفق بالتطبيق', 'لا ينطبق', 'محفوظ', '')

# 4) شهادات المالك وتسجيل الصوت
add('سجل قرارات المالك', 'case-state.txt', None, 'سجل تراكمي لرسائل المالك وأرقامها وأزمنتها', 'لا ينطبق', 'محفوظ', '')
add('حزمة صوت المالك', 'owner-audio-20261227/00_READ_FIRST_AR.md', None, 'اقرأني حزمة الأدلة الصوتية 2026-12-27', 'لا ينطبق', 'محفوظ', '')
add('سجل حقوق الصوت', 'owner-audio-20261227/02_claude_audio/BAYT_AUDIO_RIGHTS.csv',
    rows_of(os.path.join(BASE, 'owner-audio-20261227/02_claude_audio/BAYT_AUDIO_RIGHTS.csv')),
    '٥٢٣ صف توليد (batch/id/text/app_path/final_status/generation_evidence/raw_sha256/processed_sha256)', 'لا ينطبق', 'محفوظ', 'EV-PROD-20261201')

# 5) حزم أدلة إضافية
for idx, note in [('night-evidence/INDEX.json', 'فهرس أدلة ليلية (ملفات + بصمات + ref)'),
                  ('island-evidence/index.json', 'فهرس أدلة الجزيرة'),
                  ('instr-evidence/path-history.json', 'تاريخ مسارات مستخرَج من commits'),
                  ('instr-evidence/source-history.json', 'تاريخ مصدر مستخرَج من commits')]:
    add('فهرس أدلة', idx, None, note, 'لا ينطبق', 'محفوظ', '')

for idx, note in [('night-bundle/INDEX.json', 'فهرس حزمة الأدلة الليلية'),
                  ('gem-bundle/INDEX.json', 'فهرس حزمة الجواهر'),
                  ('a10-bundle/INDEX.json', 'فهرس حزمة A10'),
                  ('lic-bundle/sources/SOURCE_HASHES.json', 'بصمات ملفات المصادر الملتقطة')]:
    if os.path.exists(os.path.join(BASE, idx)):
        add('فهرس أدلة', idx, None, note, 'لا ينطبق', 'محفوظ', '')

out = os.path.join(BASE, 'Bayt_Attestations_Index_2h.csv')
F = ['kind', 'artifact_path', 'sha256', 'bytes', 'covers_count', 'covers_note', 'signature_present', 'status', 'source_ref']
with open(out, 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=F, lineterminator='\n'); w.writeheader(); w.writerows(items)
print('rows', len(items), 'missing', sum(1 for i in items if i['status'] == 'غير موجود'))
for i in items:
    if i['status'] == 'غير موجود': print('  MISSING', i['artifact_path'])
print(out)
