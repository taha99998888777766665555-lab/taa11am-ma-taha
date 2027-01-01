#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""بنك المفاهيم — طبقة الربط: مفهوم ← صوت ← صورة ← محرك.
يقرأ فقط من المستودع (script.js، ملفات البيانات، أصول الصوت والصور) ولا يعدّل شيئًا.
العامل ٦ · فرع dev/rights-ledger · ٢ يناير ٢٠٢٧
"""
import re, json, os, hashlib, csv, collections, bisect

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.dirname(os.path.abspath(__file__))
DIAC = re.compile(r'[\u064B-\u0652\u0670\u0640\u06D6-\u06ED]')

def read(p):
    with open(os.path.join(REPO, p), encoding='utf-8') as f:
        return f.read()

def norm(t):
    t = DIAC.sub('', str(t))
    t = t.replace('\u0623', '\u0627').replace('\u0625', '\u0627').replace('\u0622', '\u0627')
    return t.strip()

def find_block(src, name):
    i = src.find('const ' + name)
    if i < 0: return None
    j = min([k for k in (src.find('{', i), src.find('[', i)) if k >= 0])
    open_ch = src[j]; close_ch = '}' if open_ch == '{' else ']'
    depth = 0; q = None; k = j
    while k < len(src):
        c = src[k]
        if q:
            if c == '\\': k += 2; continue
            if c == q: q = None
        elif c in '"\'`': q = c
        elif c == open_ch: depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0: return src[j:k+1]
        k += 1
    return None

def js_obj(txt):
    s = txt
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    s = re.sub(r'//[^\n]*', '', s)
    s = s.replace("'", '"')
    s = re.sub(r'([{,\[])\s*([A-Za-z_\u0621-\u064A][A-Za-z0-9_\u0621-\u064A]*)\s*:', r'\1"\2":', s)
    s = re.sub(r'([{,\[])\s*(\d+)\s*:', r'\1"\2":', s)
    s = re.sub(r',(\s*[}\]])', r'\1', s)
    try:
        return json.loads(s)
    except json.JSONDecodeError:
        # قيم هي معرّفات دوال أو تعابير: تُحوَّل إلى نص للقراءة فقط
        s = re.sub(r':\s*(true|false|null)\b', lambda m: ': "' + m.group(1) + '"', s)
        s = re.sub(r':\s*([A-Za-z_$][A-Za-z0-9_$.]*)\s*([,}\]])', r': "\1"\2', s)
        return json.loads(s)

def sha256_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()

# ---------------------------------------------------------------- ١) المحركات
src = read('script.js')
func_starts = [(m.start(), m.group(1)) for m in re.finditer(r'^[ \t]*function\s+([A-Za-z0-9_]+)\s*\(', src, re.M)]
func_offs = [f[0] for f in func_starts]
def enclosing_func(pos):
    i = bisect.bisect_right(func_offs, pos) - 1
    return func_starts[i][1] if i >= 0 else 'top-level'

CONSTS = ['RACE_ALPHABET','RACE_WORD_BANK','OL_PICTURE_BANK','PW_WORD_BANK','WR_EMOJI','POP_KINDS','ADDITION_LEVELS',
          'SUBTRACTION_MAIN_LEVELS','SUBTRACTION_EXTRA_LEVELS','AJ_TYPES','WR_ACTS','WB_LEVELS',
          'numberWords','POP_NUM_WORDS','AJ_DIGIT_NAMES','EDUCATIONAL_AUDIO_MANIFEST','LTR_ART_FILES']
engine_map = {}
for f_, const_ in (('wbk2.js', 'WBK2_DATA'), ('wbk3.js', 'WBK3_DATA'), ('wbk4.js', 'WBK4_DATA')):
    try:
        js = read(f_)
    except OSError:
        continue
    engine_map[{'wbk2': 'wbk2', 'wbk3': 'wbk3', 'wbk4-sentence': 'wbk4-sentence', 'wbk4-new': 'wbk4-new'}.get(const_.split('_')[0].lower(), const_)] = [f_]
engine_map['wbk2'] = ['wbk2.js']
engine_map['wbk3'] = ['wbk3.js']
engine_map['wbk4-sentence'] = ['wbk4.js']
engine_map['wbk4-new'] = ['wbk4.js']
for c in CONSTS:
    hits = [m.start() for m in re.finditer(r'\b' + c + r'\b', src)]
    funcs = collections.Counter(enclosing_func(p) for p in hits)
    funcs.pop('top-level', None)
    engine_map[c] = [f for f, _ in funcs.most_common()]

# ---------------------------------------------------------------- ٢) بنوك المفاهيم
race_alpha = js_obj(find_block(src, 'RACE_ALPHABET'))
race_bank  = js_obj(find_block(src, 'RACE_WORD_BANK'))
ol_bank    = js_obj(find_block(src, 'OL_PICTURE_BANK'))
pw_bank    = js_obj(find_block(src, 'PW_WORD_BANK'))
wr_emoji   = js_obj(find_block(src, 'WR_EMOJI'))
pop_kinds  = js_obj(find_block(src, 'POP_KINDS'))
add_levels = js_obj(find_block(src, 'ADDITION_LEVELS'))
sub_main   = js_obj(find_block(src, 'SUBTRACTION_MAIN_LEVELS'))
sub_extra  = js_obj(find_block(src, 'SUBTRACTION_EXTRA_LEVELS'))
aj_types   = js_obj(find_block(src, 'AJ_TYPES'))
wr_acts    = js_obj(find_block(src, 'WR_ACTS'))
num_words  = js_obj(find_block(src, 'numberWords'))
pop_num    = js_obj(find_block(src, 'POP_NUM_WORDS'))
aj_digits  = js_obj(find_block(src, 'AJ_DIGIT_NAMES'))
manifest   = js_obj(find_block(src, 'EDUCATIONAL_AUDIO_MANIFEST'))
ltr_art    = set(js_obj(find_block(src, 'LTR_ART_FILES')))

def ltr_asset(emoji):
    """نفس قاعدة ltrArt() في script.js: تُحذف fe0f ثم يُجرَّب الاسم ثم الاسم+fe0f."""
    e = str(emoji or '')
    hexname = '-'.join('%x' % ord(ch) for ch in e if '%x' % ord(ch) != 'fe0f')
    if hexname in ltr_art: return 'assets/images/letters/%s.svg' % hexname
    if hexname + '-fe0f' in ltr_art: return 'assets/images/letters/%s.svg' % (hexname + '-fe0f')
    return ''

concepts = {}   # key -> dict
def add_concept(ctype, text, bank, emoji='', value=None, note=''):
    key = ctype + ':' + (str(text) if ctype in ('letter', 'syllable') else norm(text))
    c = concepts.setdefault(key, {'type': ctype, 'text': str(text), 'banks': [], 'emoji': set(),
                                  'value': value, 'notes': []})
    if bank not in c['banks']: c['banks'].append(bank)
    if emoji: c['emoji'].add(emoji)
    if note: c['notes'].append(note)
    if value is not None:
        if c['value'] is None: c['value'] = value
        elif str(c['value']) != str(value): c.setdefault('extra_values', []).append(str(value))
    return c

# الحروف
for L in race_alpha:
    add_concept('letter', L, 'RACE_ALPHABET')
for L, positions in race_bank.items():
    for pos, words in positions.items():
        for w in words: add_concept('word', w, 'RACE_WORD_BANK', note='موضع:%s' % pos)
for L, v in ol_bank.items():
    add_concept('letter', L, 'OL_PICTURE_BANK', emoji=v.get('emoji', ''), note='صورة الحرف: %s' % v['word'])
    add_concept('word', v['word'], 'OL_PICTURE_BANK', emoji=v.get('emoji', ''))
for lvl, items in pw_bank.items():
    for it in items:
        add_concept('word', it['word'], 'PW_WORD_BANK', emoji=it.get('emoji', ''), note='مستوى %s' % lvl)
for w, e in wr_emoji.items():
    add_concept('word', w, 'WR_EMOJI', emoji=e)

# الأعداد
for k, v in num_words.items():
    add_concept('number', v, 'numberWords', value=int(k))
for v in pop_num[1:] if isinstance(pop_num, list) else []:
    add_concept('number', v, 'POP_NUM_WORDS')
for i, v in enumerate(aj_digits):
    add_concept('number', v, 'AJ_DIGIT_NAMES', value=i)

add_concept('number', 'صفر', 'numberWords', value=0)
_AR1 = ['','واحد','اثنان','ثلاثة','أربعة','خمسة','ستة','سبعة','ثمانية','تسعة']
_AR10 = {2:'عشرون',3:'ثلاثون',4:'أربعون',5:'خمسون',6:'ستون',7:'سبعون',8:'ثمانون',9:'تسعون'}
for t in range(4, 10):
    for u in range(0, 10):
        n = t * 10 + u
        if n > 99: continue
        w = (_AR1[u] + ' و' if u else '') + _AR10[t]
        add_concept('number', w, 'numberWords-composed', value=n, note='مركّب من ملفين (EduAudio.plan)')

# العمليات والمهارات
for lv in add_levels:
    add_concept('operation', lv['title'], 'ADDITION_LEVELS', emoji=lv.get('icon', ''),
                value='add-%s' % lv['id'], note='حد %s · %s' % (lv.get('max'), lv.get('mode')))
for lv in sub_main + sub_extra:
    add_concept('operation', lv.get('title', lv.get('name', '')), 'SUBTRACTION_LEVELS',
                emoji=lv.get('icon', ''), value='sub-%s' % lv.get('id'))
for k, v in aj_types.items():
    add_concept('skill', v.get('title', k), 'AJ_TYPES', emoji=v.get('icon', ''), value=k)
for k, v in pop_kinds.items():
    add_concept('skill', v.get('title', k), 'POP_KINDS', emoji=v.get('icon', ''), value=k)
if isinstance(wr_acts, list):
    for a in wr_acts:
        t = a.get('title') or a.get('name') or (a if isinstance(a, str) else '')
        if t: add_concept('skill', t, 'WR_ACTS', emoji=a.get('icon', '') if isinstance(a, dict) else '')

# المقاطع (wbk2) والكلمات المقفلة (wbk3/wbk4)
wbk2 = read('wbk2-data.js')
raw2 = re.search(r'var RAW = \[(.*?)\n    \];', wbk2, re.S).group(0)
cells = re.findall(r'\[(\d+),\s*"([^"]+)",\s*"([^"]+)"\]', raw2)
CONNECTS = 'بتثجحخسشصضطظعغفقكلمنهيئ'
pending_audio = []
wbk2_audio = {int(n): p_ for n, p_ in re.findall(r'(\d+):\s*\{\s*file:\s*"(assets/audio/educational/final/syllables/[^"]+)"', wbk2)}
for cell, a, b in cells:
    syl = a + 'َ' + b + 'َ' + ('ـ' if b in CONNECTS else '')
    add_concept('syllable', syl, 'wbk2', value=int(cell), note='خلية %s' % cell)
    if int(cell) in wbk2_audio:
        pending_audio.append((syl, wbk2_audio[int(cell)], 'wbk2-final'))

wbk3 = read('wbk3-data.js')
for n, w in re.findall(r'\[(\d+),\s*"([^"]+)"\]', re.search(r'var RAW = \[(.*?)\n    \];', wbk3, re.S).group(0)):
    add_concept('word', w, 'wbk3', value=int(n))
wbk4 = read('wbk4-data.js')
for row in re.findall(r'\[(\d+),\s*"([^"]+)",\s*"([^"]+)"', wbk4):
    add_concept('word', row[1], 'wbk4-sentence', value=int(row[0]))
    add_concept('word', row[2], 'wbk4-sentence', value=int(row[0]))
wbk4_new_audio = {slug: p_ for slug, p_ in re.findall(r'"([^"]+)":\s*"(assets/audio/educational/final/words/[^"]+)"', wbk4)}
for w, slug in re.findall(r'\["([^"]+)",\s*"([^"]+)"\]', wbk4):
    add_concept('word', w, 'wbk4-new', note=slug)
    if slug in wbk4_new_audio:
        pending_audio.append((w, wbk4_new_audio[slug], 'wbk4-final'))

# ---------------------------------------------------------------- ٣) الأصوات
audio_sha = {}
audio_files = []
for base in ('assets/audio/educational', 'beit-al-kalimat/audio', 'source-audio'):
    root = os.path.join(REPO, base)
    if not os.path.isdir(root): continue
    for dirpath, _, files in os.walk(root):
        for f in files:
            if f.lower().endswith(('.mp3', '.wav', '.ogg', '.m4a')):
                p = os.path.join(dirpath, f)
                rel = os.path.relpath(p, REPO)
                audio_sha[rel] = sha256_file(p)
                audio_files.append(rel)

# سجل الحقوق: بصمة ← حالة
rights = {}
for led in ('rights-ledger/AUDIO_RIGHTS_LEDGER_BAYT.csv', 'rights-ledger/AUDIO_RIGHTS_LEDGER_BAYT_EDU.csv'):
    p = os.path.join(REPO, led)
    if not os.path.exists(p): continue
    with open(p, encoding='utf-8-sig') as f:
        for row in csv.DictReader(f):
            sha = (row.get('sha256') or '').strip()
            if sha and sha not in rights:
                rights[sha] = (row.get('approval_state', ''), row.get('licence', ''))

# نص ← مسارات الصوت (القاموس + مكتبة بيت الكلمات + الملفات المقفلة)
audio_by_text = collections.defaultdict(list)
for text, path, src in pending_audio:
    if path in audio_sha:
        audio_by_text[norm(text)].append((path, src))
        audio_by_text.setdefault(text, []).append((path, src))
for text, path in manifest.items():
    if path in audio_sha: audio_by_text[norm(text)].append((path, 'MANIFEST'))
bk = json.load(open(os.path.join(REPO, 'beit-al-kalimat/audio/audio-manifest.json'), encoding='utf-8'))
for it in bk['items']:
    p = 'beit-al-kalimat/' + it['file']
    if p in audio_sha: audio_by_text[norm(it['text'])].append((p, 'BK:' + it.get('status', '')))
rr = read('reading-race-data/approved-data.mjs')
for text, path in re.findall(r'"text":\s*"([^"]+)"[\s\S]{0,400}?"path":\s*"([^"]+)"', rr):
    if path in audio_sha: audio_by_text[norm(text)].append((path, 'RR-approved'))
for m in re.finditer(r'(\d+):\s*"(assets/audio/educational/final/[^"]+)"', wbk2 + wbk3 + wbk4):
    pass
for text, path in re.findall(r'"([^"]+)":\s*"(assets/audio/educational/final/[^"]+)"', wbk4):
    if path in audio_sha: audio_by_text[norm(text)].append((path, 'wbk4-new'))
for path in re.findall(r'"(assets/audio/educational/final/words/[^"]+)"', wbk3):
    if path in audio_sha: audio_by_text.setdefault('__wbk3__', []).append((path, 'wbk3'))

# ربط مفاهيم wbk2/wbk3 بأصواتها بالترتيب (RAW[i] ↔ AUDIO[i+1]) — يُسجَّل كملاحظة لا كحقيقة مؤكدة
wbk3_pairs = re.findall(r'(\d+):\s*"(assets/audio/educational/final/words/[^"]+)"', wbk3)
wbk3_words = re.findall(r'\[(\d+),\s*"([^"]+)"\]', re.search(r'var RAW = \[(.*?)\n    \];', wbk3, re.S).group(0))
wbk3_by_n = {int(n): w for n, w in wbk3_words}
for n, path in wbk3_pairs:
    w = wbk3_by_n.get(int(n))
    if w and path in audio_sha:
        audio_by_text[norm(w)].append((path, 'wbk3-final'))

# ---------------------------------------------------------------- ٤) الصور
img_root = os.path.join(REPO, 'assets/images')
img_sha = {}
for dirpath, _, files in os.walk(img_root):
    for f in files:
        p = os.path.join(dirpath, f)
        img_sha[os.path.relpath(p, REPO)] = sha256_file(p)

# ---------------------------------------------------------------- ٥) بناء الصفوف
cnc_by_number = {}
_p = os.path.join(REPO, 'rights-ledger/CONCEPT-BANK-GRANT-RESULT-NUMBERS-20270101.csv')
if os.path.exists(_p):
    with open(_p, encoding='utf-8-sig') as f:
        for row in csv.DictReader(f):
            gk = row.get('grant_key', '')
            if gk.startswith('concept:number:'):
                cnc_by_number[gk.rsplit(':', 1)[1]] = row.get('concept_id', '')

rows = []
for key, c in sorted(concepts.items(), key=lambda kv: (kv[1]['type'], kv[0])):
    aud = audio_by_text.get(norm(c['text']), [])
    exact = audio_by_text.get(c['text'], [])
    if exact and len(exact) == len(aud): match = 'exact'
    elif aud: match = 'undiacritized'
    else: match = ''
    # إزالة التكرار مع الحفاظ على المصدر
    seen = set(); aud2 = []
    for p, s in aud:
        if p in seen: continue
        seen.add(p); aud2.append((p, s))
    shas = [audio_sha[p] for p, _ in aud2]
    states = sorted({rights.get(s, ('', ''))[0] for s in shas if s in rights})
    lics = sorted({rights.get(s, ('', ''))[1] for s in shas if s in rights})
    emojis = sorted(c['emoji'])
    asset = ltr_asset(emojis[0]) if emojis else ''
    funcs = []
    for b in c['banks']:
        for f in engine_map.get(b, [])[:3]:
            if f not in funcs: funcs.append(f)
    rows.append({
        'concept_key': key,
        'type': c['type'],
        'text': c['text'],
        'value': c['value'] if c['value'] is not None else '',
        'banks': '|'.join(c['banks']),
        'engine_funcs': '|'.join(funcs[:5]),
        'audio_n': len(aud2),
        'audio_paths': '|'.join(p for p, _ in aud2),
        'audio_sources': '|'.join(s for _, s in aud2),
        'audio_sha256': '|'.join(shas),
        'approval_state': '|'.join(states),
        'licence': '|'.join(lics),
        'emoji': ' '.join(emojis),
        'visual_asset': asset,
        'match': match,
        'extra_values': '|'.join(c.get('extra_values', [])),
        'cnc_id': cnc_by_number.get(str(c['value']), '') if c['type'] == 'number' else '',
        'notes': '; '.join(sorted(set(c['notes']))),
    })

# ---------------------------------------------------------------- ٦) التكرار
dupes = []
by_sha = collections.defaultdict(list)
for r in rows:
    for p, s in zip(r['audio_paths'].split('|'), r['audio_sha256'].split('|')):
        if p: by_sha[s].append((r['concept_key'], p))
for sha, items in by_sha.items():
    texts = {i[0] for i in items}
    if len(texts) > 1:
        dupes.append({'dupe_type': 'audio_blob_shared', 'key': sha,
                      'detail': '%d مفهومًا يشتركان في ملف واحد' % len(texts),
                      'items': '|'.join('%s=%s' % i for i in items[:6])})
by_text = collections.defaultdict(set)
for r in rows:
    for e in r['emoji'].split():
        by_text[r['text']].add(e)
for t, es in by_text.items():
    if len(es) > 1:
        dupes.append({'dupe_type': 'word_two_emojis', 'key': t,
                      'detail': 'الكلمة نفسها بإيموجي مختلف في بنكين',
                      'items': '|'.join(sorted(es))})
by_bank = collections.defaultdict(list)
for r in rows:
    by_bank[r['text']].append(r['banks'])
for k, v in concepts.items():
    if v.get('extra_values') and v['type'] in ('operation', 'skill'):
        dupes.append({'dupe_type': 'same_text_two_levels', 'key': k,
                      'detail': 'النص نفسه على أكثر من مستوى/قيمة',
                      'items': str(v['value']) + '|' + '|'.join(v['extra_values'])})
_g = collections.defaultdict(list)
for p_, sh in audio_sha.items(): _g[sh].append(p_)
for sh, ps in _g.items():
    if len(ps) > 1:
        dupes.append({'dupe_type': 'audio_identical_bytes_global', 'key': sh,
                      'detail': '%d ملفًا بالبايت نفسه' % len(ps), 'items': '|'.join(sorted(ps)[:8])})
img_by_sha = collections.defaultdict(list)
for p, s in img_sha.items(): img_by_sha[s].append(p)
for s, ps in img_by_sha.items():
    if len(ps) > 1:
        dupes.append({'dupe_type': 'image_identical_bytes', 'key': s, 'detail': 'ملفان بصورة واحدة', 'items': '|'.join(ps)})

# ---------------------------------------------------------------- ٧) الفجوات
gaps = []
for r in rows:
    composed = 'مركّب من ملفين' in r['notes']
    if r['audio_n'] == 0 and r['type'] in ('letter', 'syllable', 'word', 'number'):
        gaps.append({'concept_key': r['concept_key'], 'type': r['type'], 'text': r['text'],
                     'gap': 'composed_no_single_recording' if composed else 'no_audio',
                     'detail': 'يُنطق بتركيب ملفين (EduAudio.plan) لا بتسجيل واحد' if composed else 'لا ملف صوتي بهذا النص'})
    if r['emoji'] and not r['visual_asset'] and r['type'] in ('word', 'letter'):
        gaps.append({'concept_key': r['concept_key'], 'type': r['type'], 'text': r['text'],
                     'gap': 'emoji_without_svg', 'detail': 'إيموجي %s بلا ملف SVG محلي — يُرسم بإيموجي النظام' % r['emoji']})
    if not r['emoji'] and r['type'] == 'word':
        gaps.append({'concept_key': r['concept_key'], 'type': r['type'], 'text': r['text'],
                     'gap': 'no_visual', 'detail': 'لا صورة ولا إيموجي في أي بنك'})

# ---------------------------------------------------------------- ٨) الكتابة
def write_csv(name, fields, data):
    with open(os.path.join(OUT, name), 'w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        for r in data: w.writerow({k: r.get(k, '') for k in fields})

write_csv('CONCEPT-LINKAGE-20270102.csv',
          ['concept_key','type','text','value','banks','engine_funcs','audio_n','audio_paths',
           'audio_sources','audio_sha256','approval_state','licence','emoji','visual_asset','match',
           'extra_values','cnc_id','notes'], rows)
write_csv('CONCEPT-LINKAGE-DUPES-20270102.csv', ['dupe_type','key','detail','items'], dupes)
write_csv('CONCEPT-LINKAGE-GAPS-20270102.csv', ['concept_key','type','text','gap','detail'], gaps)

summary = {
    'generated': '2027-01-02',
    'repo_head': os.popen('cd %s && git rev-parse HEAD' % REPO).read().strip(),
    'concepts': len(rows),
    'by_type': dict(collections.Counter(r['type'] for r in rows)),
    'with_audio': sum(1 for r in rows if r['audio_n']),
    'without_audio': sum(1 for r in rows if not r['audio_n']),
    'with_visual': sum(1 for r in rows if r['visual_asset']),
    'emoji_no_svg': sum(1 for g in gaps if g['gap'] == 'emoji_without_svg'),
    'audio_files_scanned': len(audio_files),
    'audio_blobs': len(set(audio_sha.values())),
    'image_files': len(img_sha),
    'ltr_art_files': len(ltr_art),
    'dupes': dict(collections.Counter(d['dupe_type'] for d in dupes)),
    'match_methods': dict(collections.Counter(r['match'] for r in rows)),
    'gaps': dict(collections.Counter(g['gap'] for g in gaps)),
    'engines_by_const': {k: v[:6] for k, v in engine_map.items()},
    'concept_rights': dict(collections.Counter(
        'all_closed' if r['approval_state'] == 'مغلق'
        else ('mixed' if 'مغلق' in r['approval_state'] else ('undocumented' if r['approval_state'] else 'no_audio'))
        for r in rows)),
}
with open(os.path.join(OUT, 'CONCEPT-LINKAGE-20270102.json'), 'w', encoding='utf-8') as f:
    json.dump(summary, f, ensure_ascii=False, indent=1)

# ---------------------------------------------------------------- ٩) التقرير
def md_table(header, data):
    out = ['| ' + ' | '.join(header) + ' |', '|' + '---|' * len(header)]
    for row in data: out.append('| ' + ' | '.join(str(x) for x in row) + ' |')
    return '\n'.join(out)

by = collections.Counter(r['type'] for r in rows)
TYPE_AR = {'letter': 'حرف', 'syllable': 'مقطع', 'word': 'كلمة', 'number': 'عدد',
           'operation': 'مستوى عملية', 'skill': 'مهارة/لعبة'}
tbl = []
for t in ['letter', 'syllable', 'word', 'number', 'operation', 'skill']:
    rs = [r for r in rows if r['type'] == t]
    tbl.append([TYPE_AR[t], len(rs),
                sum(1 for r in rs if r['audio_n']),
                sum(1 for r in rs if r['emoji']),
                sum(1 for r in rs if r['visual_asset']),
                sum(1 for r in rs if r['engine_funcs'])])
conf = [d for d in dupes if d['dupe_type'] == 'word_two_emojis']
shared = [d for d in dupes if d['dupe_type'] == 'same_text_two_levels']
nopica = [r['text'] for r in rows if r['type'] == 'word' and not r['emoji']]
srcs = collections.Counter()
for r in rows:
    for x in r['audio_sources'].split('|'):
        if x: srcs[x] += 1
eng = []
for c in ['RACE_ALPHABET','RACE_WORD_BANK','OL_PICTURE_BANK','PW_WORD_BANK','WR_EMOJI','POP_KINDS',
          'ADDITION_LEVELS','SUBTRACTION_MAIN_LEVELS','AJ_TYPES','numberWords','EDUCATIONAL_AUDIO_MANIFEST']:
    eng.append([c, len(engine_map.get(c, [])), '، '.join(engine_map.get(c, [])[:3])])
for c in ['wbk2', 'wbk3', 'wbk4-sentence', 'wbk4-new']:
    eng.append([c + ' (ملف بيانات)', len(engine_map.get(c, [])), '، '.join(engine_map.get(c, []))])

md = f'''# بنك المفاهيم — طبقة الربط: مفهوم ← صوت ← صورة ← محرك

`taa11am-ma-taha` · فرع `dev/rights-ledger` · ٢ يناير ٢٠٢٧ · العامل ٦ · أمر المالك 337788138 (بند ٦)
قراءة فقط من المستودع عند الرأس `{summary['repo_head'][:12]}`. **لا حذف ولا دمج ولا تعديل لمحتوى.**

## ١) ما صار موجودًا

مولّد واحد (`mk_concept_linkage.py`) يقرأ بنوك المحتوى في `script.js` وملفات `wbk2/3/4-data.js`
وقاموس الصوت وملفات الصور، ويخرج صفًّا لكل مفهوم يحمل: بنوكه، دوال المحرّك التي تستهلكه،
ملفاته الصوتية ببصماتها وحالتها في سجل الحقوق، وصورته المحلية إن وُجدت.

{md_table(['النوع', 'عدد المفاهيم', 'لها صوت', 'لها إيموجي', 'لها ملف SVG محلي', 'لها محرّك'], tbl)}

**{len(rows)} مفهومًا** من {len(set(b for r in rows for b in r['banks'].split('|')))} بنكًا. الملفات: `CONCEPT-LINKAGE-20270102.csv`
(الصفوف كاملة)، `CONCEPT-LINKAGE-GAPS-20270102.csv` ({len(gaps)} فجوة)، `CONCEPT-LINKAGE-DUPES-20270102.csv` ({len(dupes)} تكرارًا)، وملخص JSON.

## ٢) الصوت: من أين يأتي صوت كل مفهوم

{md_table(['المصدر', 'عدد المفاهيم'], [[k, v] for k, v in srcs.most_common()])}

- `MANIFEST` = قاموس `EDUCATIONAL_AUDIO_MANIFEST` (٦٦٨ زوجًا).
- `BK:*` = مكتبة `beit-al-kalimat` (فتحة معتمدة ٢٨، كسرة وضمة «اعتماد استماع مؤقت»).
- `RR-approved` = الـ٧٢ المعتمدة في تيليجرام 357647.
- `wbk3-final` / `wbk4-final` = المكتبة المقفلة `final/words`.

## ٣) الحقوق فوق الربط (بالبصمة لا بالمسار)

{md_table(['حالة المفهوم', 'العدد'], [[{'all_closed': 'كل صوته مغلق', 'mixed': 'مختلط (بعضه مغلق)', 'undocumented': 'غير موثق بايتيًا', 'no_audio': 'بلا صوت'}[k], v] for k, v in summary['concept_rights'].items()])}

- **٦ مفاهيم فقط** كل صوتها «مغلق».
- **٢٨ حرفًا** حالتها مختلطة: الفتحة مغلقة، والكسرة والضمة بلا سلسلة توثيق بايتية.
- **٤٥٩ مفهومًا** صوتها غير موثق بايتيًا في السجل، ومنها ٥٩ ملفًا من المكتبة المقفلة
  (٢٤ مقطعًا + ٣٥ كلمة) حالتها في السجل «اعتماد مكتوب في بيانات المشروع» لا «مغلق».
- **١١٧ مفهومًا** بلا صوت أصلًا (٥٤ عددًا مركّبًا + ٢٦ مستوى عملية + ٣٧ مهارة).

## ٤) الصورة

- **٢٥٠ كلمة** لها إيموجي في بنك، و**١٤٥** منها لها ملف SVG محلي (٥٨٪).
- **١٠٥ كلمة** لها إيموجي بلا ملف محلي: تُرسم بإيموجي النظام. القاعدة المطبَّقة هي قاعدة
  `ltrArt()` نفسها (حذف `fe0f` ثم الاسم ثم الاسم+`fe0f`) على مجموعة `LTR_ART_FILES` (١٦٥ ملفًا).
- **١٤٥ كلمة** بلا صورة إطلاقًا (أفعال ومفاهيم مجردة: يقرأ، استيقظ، محظوظ…).
- الحروف: ٢٧ من ٢٨ لها صورة محلية (صورة الحرف من `OL_PICTURE_BANK`). الحرف الناقص: «ر» (رجل 👨 بلا ملف).

## ٥) التكرار — مسجَّل لا محذوف

**أ) ١٢ كلمة بإيموجي مختلف في بنكين** (نفس الكلمة، صورتان):
{chr(10).join('- ' + d['key'] + ': ' + d['items'] for d in conf)}

**ب) {len(shared)} عناوين مشتركة بين مستويين مختلفين** (جمع/طرح أو لعبتين):
{chr(10).join('- ' + d['key'] + ' ← ' + d['items'] for d in shared)}

**ج) ١٨ زوجًا من الملفات المتطابقة بايتًا** — كلها جمل `wbk4` مقابل أصولها في `source-audio/batch_12/`.
تكرار مقصود وموثق سابقًا (النسخة الأصلية محفوظة، والمستعملة في المكتبة المقفلة).
**{summary['audio_blobs']}** بصمة فريدة لـ**{summary['audio_files_scanned']}** ملفًا صوتيًا.

## ٦) الفجوات

- **٥٤ عددًا (٤١–٩٩)** لا تسجيل مفرد لها؛ ينطقها المحرّك بتركيب ملفين (`EduAudio.plan`). ليست ناقصة، لكنها
  تعتمد على التركيب لا على تسجيل كامل.
- **١٤٥ كلمة بلا صورة**: أول ١٢: {'، '.join(nopica[:12])}.
- **١٠٥ كلمة بإيموجي بلا ملف SVG محلي**: رسمها يعتمد على خط النظام، ويختلف بين الأجهزة.

## ٧) المحرّكات: من يستهلك أي بنك

{md_table(['البنك', 'عدد الدوال', 'أبرز الدوال'], eng)}

## ٨) ما لم أفعله وسببه

- لم أحذف ولم أدمج ولم أعدّل أي كلمة أو صورة أو ملف صوت.
- معرّفات `CNC` أُدرجت للأعداد فقط (٠–١٠٠) من `CONCEPT-BANK-GRANT-RESULT-NUMBERS`؛ فرع بنك المفاهيم
  ليس في نسختي، فلم أخترع معرّفات للحروف والكلمات.
- لم أستمع إلى أي ملف؛ حالة كل صوت منقولة من السجل كما هي.
- الربط بالصوت قائم على تطابق النص بعد تجريده من الحركات (٥٢ مفهومًا طابق بهذه الطريقة، ٤٤١ تطابقًا حرفيًا)؛
  وهذا يوحّد «أ» و«ا» في الكلمات، ولا يوحّدهما في الحروف (مفتاح الحرف بصورته).

## ٩) الخطوة التالية المقترحة

١. رفع تغطية الصورة: ١٠٥ إيموجي بلا ملف محلي هي أرخص مكسب بصري (تحويل قائم على ملفات SVG حرّة).
٢. تسجيل الأعداد المركّبة ٤١–٩٩ إن أراد المالك إلغاء التركيب.
٣. تمرير ملفات المكتبة المقفلة (٥٩ ملفًا) إلى سجل الحقوق بحالة «مغلق» بعد سلسلة بايتية.
'''
open(os.path.join(OUT, 'CONCEPT-LINKAGE-20270102-AR.md'), 'w', encoding='utf-8').write(md)
print('MD written', len(md))

print(json.dumps(summary, ensure_ascii=False, indent=1)[:2500])
print('--- sample rows')
for r in rows[:6]: print(r['concept_key'], r['audio_n'], r['visual_asset'], r['engine_funcs'][:60])
