#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بنك المفاهيم — دفعة ٣: محتوى بيت الكلمات الداخلي (منهج كامل) وأسئلة العجلة.
قراءة فقط من beit-al-kalimat/index.html وbayt-games/data. لا حذف ولا تعديل."""
import json, re, os, csv, hashlib, collections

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

def exists(p): return os.path.exists(os.path.join(REPO, p))

src = open(os.path.join(REPO, 'beit-al-kalimat/index.html'), encoding='utf-8', errors='replace').read()

def obj_at(start):
    j = src.find('{', start); depth = 0; q = None; k = j
    while k < len(src):
        c = src[k]
        if q:
            if c == '\\': k += 2; continue
            if c == q: q = None
        elif c in '"\'': q = c
        elif c == '{': depth += 1
        elif c == '}':
            depth -= 1
            if depth == 0: return src[j:k+1]
        k += 1
    return '{}'

def arr_at(start):
    j = src.find('[', start); depth = 0; q = None; k = j
    while k < len(src):
        c = src[k]
        if q:
            if c == '\\': k += 2; continue
            if c == q: q = None
        elif c in '"\'': q = c
        elif c == '[': depth += 1
        elif c == ']':
            depth -= 1
            if depth == 0: return src[j:k+1]
        k += 1
    return '[]'

M = json.loads(obj_at(src.find('WORDS_BANK_MEMO =')))
Q = json.loads(obj_at(src.find('WORDS_BANK_MEMO2 =')))
IMG = json.loads(arr_at(src.find('IMG_META=[')))
QUESTIONS = json.load(open(os.path.join(REPO, 'bayt-games/data/wheel/questions.json'), encoding='utf-8'))['questions']
WHEEL = json.load(open(os.path.join(REPO, 'bayt-games/data/wheel_audio_map.json'), encoding='utf-8'))

# الحقوق
rights = {}
for led in ('AUDIO_RIGHTS_LEDGER_BAYT.csv', 'AUDIO_RIGHTS_LEDGER_BAYT_EDU.csv'):
    p = os.path.join(REPO, 'rights-ledger', led)
    if os.path.exists(p):
        for r in csv.DictReader(open(p, encoding='utf-8-sig')):
            s = (r.get('sha256') or '').strip()
            if s and s not in rights: rights[s] = (r.get('approval_state', ''), r.get('licence', ''))

# قاموس التطبيق
s2 = open(os.path.join(REPO, 'script.js'), encoding='utf-8').read()
i = s2.find('const EDUCATIONAL_AUDIO_MANIFEST'); j = s2.find('\n};', i)
manifest = dict(re.findall(r'"((?:[^"\\]|\\.)*)"\s*:\s*"([^"]+)"', s2[i:j]))
audio_by_text = collections.defaultdict(list)
audio_exact = collections.defaultdict(list)
for t, p in manifest.items():
    if exists(p):
        audio_by_text[norm(t)].append(p)
        audio_exact[t].append(p)
for name, paths in WHEEL.items():
    for p in paths:
        full = 'bayt-games/' + p
        if exists(full):
            audio_by_text[norm(name)].append(full)
            audio_exact[name].append(full)

# بنك الدفعة ١
b1 = set()
b1p = os.path.join(OUT, 'CONCEPT-LINKAGE-20270102.csv')
if os.path.exists(b1p):
    for r in csv.DictReader(open(b1p, encoding='utf-8-sig')):
        if r['type'] == 'word': b1.add(norm(r['text']))

# صور بيت الكلمات: نص ← ملف
img_by_text = {}
for it in IMG:
    for t in it.get('texts', []):
        img_by_text.setdefault(norm(t), it)

rows = []
def add_row(**kw):
    rows.append(kw)

# ١) منهج بيت الكلمات: مسارات ومهارات
def walk(track, skill, node, bank):
    if isinstance(node, list):
        for x in node:
            add_row(concept_key='beit:%s:%s:%s' % (bank, track, norm(x)[:24]), type='curriculum_item',
                    track=track, skill=skill, text=str(x), bank=bank, source='beit-al-kalimat WORDS_BANK')
    elif isinstance(node, dict):
        for k, v in node.items():
            walk(track, skill + '/' + k, v, bank)

def walk_bank(bank, data, label):
    for track, skills in data.items():
        if isinstance(skills, dict):
            for skill, node in skills.items(): walk(track, skill, node, label)
        else:
            walk(track, 'root', skills, label)
walk_bank(M, M, 'MEMO1')
walk_bank(Q, Q, 'MEMO2')

# ربط كل عنصر منهجي بصوته وصورته
BK = json.load(open(os.path.join(REPO, 'beit-al-kalimat/audio/audio-manifest.json'), encoding='utf-8'))
for it in BK['items']:
    p_ = 'beit-al-kalimat/' + it['file']
    if exists(p_):
        audio_exact[it['text']].append(p_)
        audio_by_text[norm(it['text'])].append(p_)

for r in rows:
    if len(norm(r['text'])) == 1:
        aud = audio_exact.get(r['text'], [])
    else:
        aud = audio_by_text.get(norm(r['text']), [])
    r['audio_n'] = len(aud)
    r['audio_paths'] = '|'.join(aud[:4])
    r['image'] = img_by_text.get(norm(r['text']), {}).get('file', '')
    r['overlap_b1'] = 'yes' if norm(r['text']) in b1 else ''

# ٢) صور بيت الكلمات (١١٤)
for it in IMG:
    add_row(concept_key='beit_img:' + it.get('id', ''), type='beit_image', track='', skill=it.get('cat', ''),
            text=(it.get('texts') or [''])[0], bank='IMG_META', source='beit-al-kalimat IMG_META',
            audio_n=len(audio_by_text.get(norm((it.get('texts') or [''])[0]), [])),
            audio_paths='|'.join(audio_by_text.get(norm((it.get('texts') or [''])[0]), [])[:4]),
            image=it.get('file', ''), overlap_b1='yes' if norm((it.get('texts') or [''])[0]) in b1 else '',
            extra='%s/%s/%s' % (it.get('kind', ''), it.get('sem', ''), it.get('grp', '')))

# ٣) أسئلة العجلة (٦٣) بصوتها
for q in QUESTIONS:
    at = q.get('audio_text', '')
    paths = ['bayt-games/' + p for p in WHEEL.get(at, []) if exists('bayt-games/' + p)]
    shas = [sha(p) for p in paths]
    st = [rights.get(x, ('', '')) for x in shas]
    add_row(concept_key='wheel_q:' + q['id'], type='question_prompt', track='', skill=q['type'],
            text=at, bank='wheel questions', source='bayt-games/data/wheel/questions.json',
            audio_n=len(paths), audio_paths='|'.join(paths), image='', overlap_b1='',
            extra='%s|answers=%d|unclear=%d' % (q['type'], len(q.get('answerIds', [])), len(q.get('unclearIds', []))),
            approval_state='|'.join(sorted({x[0] for x in st if x[0]})),
            licence='|'.join(sorted({x[1] for x in st if x[1]})))

fields = ['concept_key','type','track','skill','text','bank','source','audio_n','audio_paths',
          'image','overlap_b1','approval_state','licence','extra']
with open(os.path.join(OUT, 'CONCEPT-LINKAGE-BEIT-20270102.csv'), 'w', encoding='utf-8-sig', newline='') as f:
    w = csv.DictWriter(f, fieldnames=fields); w.writeheader()
    for r in rows: w.writerow({k: r.get(k, '') for k in fields})

cur = [r for r in rows if r['type'] == 'curriculum_item']
summary = {
    'rows': len(rows),
    'by_type': dict(collections.Counter(r['type'] for r in rows)),
    'curriculum_items': len(cur),
    'curriculum_by_track': dict(collections.Counter(r['track'] for r in cur)),
    'curriculum_by_skill': dict(collections.Counter(r['skill'] for r in cur).most_common(12)),
    'curriculum_with_audio': sum(1 for r in cur if r['audio_n']),
    'curriculum_with_image': sum(1 for r in cur if r['image']),
    'curriculum_overlap_b1': sum(1 for r in cur if r['overlap_b1']),
    'unique_curriculum_texts': len({norm(r['text']) for r in cur}),
    'img_meta': len(IMG),
    'img_meta_with_audio': sum(1 for r in rows if r['type'] == 'beit_image' and r['audio_n']),
    'questions': len(QUESTIONS),
    'questions_with_audio': sum(1 for r in rows if r['type'] == 'question_prompt' and r['audio_n']),
}
json.dump(summary, open(os.path.join(OUT, 'CONCEPT-LINKAGE-BEIT-20270102.json'), 'w', encoding='utf-8'),
          ensure_ascii=False, indent=1)
print(json.dumps(summary, ensure_ascii=False, indent=1))
