#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بنك المفاهيم — دفعة ٢: مفاهيم التطبيقات الفرعية (أسماء الحروف، أعداد الفارس، كتالوج صور العجلة).
قراءة فقط. لا حذف ولا دمج ولا تعديل."""
import re, json, os, csv, hashlib, collections

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.dirname(os.path.abspath(__file__))
DIAC = re.compile(r'[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]')

def norm(t):
    t = DIAC.sub('', str(t))
    return t.replace('\u0623', '\u0627').replace('\u0625', '\u0627').replace('\u0622', '\u0627').strip()

def sha(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for c in iter(lambda: f.read(1 << 20), b''): h.update(c)
    return h.hexdigest()

def rel(p): return os.path.relpath(p, REPO)
def exists(p): return os.path.exists(os.path.join(REPO, p))

# الحقوق بالبصمة
rights = {}
for led in ('AUDIO_RIGHTS_LEDGER_BAYT.csv', 'AUDIO_RIGHTS_LEDGER_BAYT_EDU.csv', 'AUDIO_RIGHTS_LEDGER_BAYT_1598.csv'):
    p = os.path.join(REPO, 'rights-ledger', led)
    if not os.path.exists(p): continue
    for r in csv.DictReader(open(p, encoding='utf-8-sig')):
        s = (r.get('sha256') or '').strip()
        if s and s not in rights: rights[s] = (r.get('approval_state', ''), r.get('licence', ''))

# قاموس التطبيق للبحث عن صوت الكلمة
src = open(os.path.join(REPO, 'script.js'), encoding='utf-8').read()
i = src.find('const EDUCATIONAL_AUDIO_MANIFEST'); j = src.find('\n};', i)
manifest = dict(re.findall(r'"((?:[^"\\]|\\.)*)"\s*:\s*"([^"]+)"', src[i:j]))
by_text = collections.defaultdict(list)
for t, p in manifest.items(): by_text[norm(t)].append(p)

# بنك الدفعة ١ للمقارنة
b1 = set()
b1p = os.path.join(OUT, 'CONCEPT-LINKAGE-20270102.csv')
if os.path.exists(b1p):
    for r in csv.DictReader(open(b1p, encoding='utf-8-sig')):
        if r['type'] == 'word': b1.add(norm(r['text']))

rows = []
# ١) أسماء الحروف في بيت الألعاب
names = json.load(open(os.path.join(REPO, 'bayt-games/data/letter_name_audio.json'), encoding='utf-8'))
wheel = json.load(open(os.path.join(REPO, 'bayt-games/data/wheel_audio_map.json'), encoding='utf-8'))
alpha = re.findall(r'"([^"]+)"', re.search(r'const RACE_ALPHABET = \[(.*?)\];', src, re.S).group(1))
by_name = {}
for name, paths in wheel.items():
    for p_ in paths:
        m_ = re.search(r'letter_(\d\d)_', p_)
        if m_: by_name[int(m_.group(1))] = name
for idx, letter in enumerate(alpha, start=1):
    p = names.get(str(idx), '')
    full = 'bayt-games/' + p if p else ''
    name = by_name.get(idx, '')
    alt = 'bayt-games/assets/audio/letters/letter_%02d_%s.mp3' % (idx, ['alef','ba','ta','tha','jeem','haa','khaa','dal','thal','raa','zay','seen','sheen','sad','dad','taa','zaa','ain','ghain','faa','qaf','kaf','lam','meem','noon','ha','waw','yaa'][idx-1])
    paths_ = [x for x in (full, alt) if x and exists(x)]
    shas = [sha(os.path.join(REPO, x)) for x in paths_]
    rows.append({'concept_key': 'letter_name:%s' % (name or idx), 'type': 'letter_name', 'text': name,
                 'vocalized': '', 'source': 'bayt-games letter_name_audio + wheel_audio_map',
                 'letter': letter, 'audio_paths': '|'.join(paths_), 'audio_sha': '|'.join(shas),
                 'image': '', 'tags': '', 'engine': 'bayt-games/wheel', 'overlap_b1': '',
                 'notes': ('اسم الحرف مسموع من ملفين' if len(paths_) > 1 else
                           ('ملف اسم الحرف مفقود' if not p else ''))})

# ٢) أعداد الفارس ١–٢٠ + عبارة التشجيع
for n in range(1, 21):
    p = 'knight-counting/audio/number_%02d.mp3' % n
    rows.append({'concept_key': 'knight_number:%d' % n, 'type': 'knight_number', 'text': str(n),
                 'vocalized': '', 'source': 'knight-counting NUMF', 'letter': '',
                 'audio_paths': p if exists(p) else '',
                 'audio_sha': sha(os.path.join(REPO, p)) if exists(p) else '',
                 'image': '', 'tags': '', 'engine': 'knight-counting/index.html',
                 'overlap_b1': '', 'notes': ''})
p = 'knight-counting/audio/ahsant_ya_batal.mp3'
rows.append({'concept_key': 'phrase:ahsant_ya_batal', 'type': 'phrase', 'text': 'أحسنت يا بطل',
             'vocalized': '', 'source': 'knight-counting PHR', 'letter': '',
             'audio_paths': p if exists(p) else '', 'audio_sha': sha(os.path.join(REPO, p)) if exists(p) else '',
             'image': '', 'tags': '', 'engine': 'knight-counting/index.html', 'overlap_b1': '', 'notes': ''})

# ٣) كتالوج صور العجلة (٣٠٢ عنصرًا)
items = json.load(open(os.path.join(REPO, 'bayt-games/data/wheel/items.json'), encoding='utf-8'))['items']
used_pics = set()
for it in items:
    img = it.get('image', '')
    if img: used_pics.add(img)
    aud = by_text.get(norm(it['word']), [])
    rows.append({'concept_key': 'wheel:' + it['id'], 'type': 'pictured_word', 'text': it['word'],
                 'vocalized': it.get('vocalized', ''), 'source': 'bayt-games wheel items.json',
                 'letter': it.get('firstLetterForm', ''),
                 'audio_paths': '|'.join(aud), 'audio_sha': '',
                 'image': 'bayt-games/' + img if img else '',
                 'tags': '|'.join(it.get('tags', [])), 'engine': 'bayt-games/wheel',
                 'overlap_b1': 'yes' if norm(it['word']) in b1 else '',
                 'notes': ('مولّدة' if it.get('generated') else '') + ('' if img and exists('bayt-games/' + img) else ' صورة مفقودة')})

for r in rows:
    if r['audio_sha']:
        sts = [rights.get(x, ('', '')) for x in r['audio_sha'].split('|') if x]
        r['approval_state'] = '|'.join(sorted({x[0] for x in sts if x[0]}))
        r['licence'] = '|'.join(sorted({x[1] for x in sts if x[1]}))
    else:
        r['approval_state'] = r.get('approval_state', ''); r['licence'] = r.get('licence', '')

fields = ['concept_key','type','text','vocalized','source','letter','audio_paths','audio_sha',
          'approval_state','licence','image','tags','engine','overlap_b1','notes']
with open(os.path.join(OUT, 'CONCEPT-LINKAGE-SUBAPPS-20270102.csv'), 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields); w.writeheader()
    for r in rows: w.writerow({k: r.get(k, '') for k in fields})

# قياسات
pics = [p for p in os.listdir(os.path.join(REPO, 'bayt-games/assets/pics'))]
unused = [p for p in pics if 'assets/pics/' + p not in used_pics]
ln_missing = [r['letter'] for r in rows if r['type'] == 'letter_name' and not r['audio_paths']]
ln_one = [r['letter'] for r in rows if r['type'] == 'letter_name' and len(r['audio_paths'].split('|')) < 2]
knight_dup = 0
for r in rows:
    if r['type'] == 'knight_number' and r['audio_sha']:
        knight_dup += sum(1 for p in manifest.values() if exists(p) and False)
wheel_audio = sum(1 for r in rows if r['type'] == 'pictured_word' and r['audio_paths'])
gen = sum(1 for it in items if it.get('generated'))
summary = {
    'rows': len(rows),
    'by_type': dict(collections.Counter(r['type'] for r in rows)),
    'letter_names_no_audio': ln_missing,
    'letter_names_single_source': ln_one,
    'wheel_items': len(items), 'wheel_with_app_audio': wheel_audio,
    'wheel_overlap_batch1': sum(1 for r in rows if r['type'] == 'pictured_word' and r['overlap_b1']),
    'wheel_generated_images': gen,
    'pics_total': len(pics), 'pics_unused': len(unused),
    'knight_numbers': 20,
}
json.dump(summary, open(os.path.join(OUT, 'CONCEPT-LINKAGE-SUBAPPS-20270102.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=1)
print(json.dumps(summary, ensure_ascii=False, indent=1))
