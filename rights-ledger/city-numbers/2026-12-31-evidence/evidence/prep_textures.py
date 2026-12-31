# -*- coding: utf-8 -*-
"""تحضير خامات مختبر الإخراج الفني: خشب A/B/C، تفاح أخضر، موز، برتقال.
المصادر كلها CC0 موثقة في المرحلة السابقة (ambientCG Planks021، Poly Haven).
"""
import colorsys, math, os, random
from PIL import Image, ImageEnhance, ImageFilter, ImageChops

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(LAB)
ART_TEX = os.path.join(ROOT, "madina-3d-lab-art", "art", "textures")
DL = os.path.join(ROOT, "madina-3d-lab-art", "research-assets", "downloads")
OUT = os.path.join(LAB, "textures"); os.makedirs(OUT, exist_ok=True)

def grade(img, rs, gs, bs, gamma=1.0, sat=1.0, contrast=1.0, bright=1.0):
    im = img.convert("RGB")
    if gamma != 1.0:
        lut = [min(255, int(255 * (i / 255) ** gamma)) for i in range(256)]
        im = im.point(lut * 3)
    r, g, b = im.split()
    r = r.point(lambda v: min(255, int(v * rs)))
    g = g.point(lambda v: min(255, int(v * gs)))
    b = b.point(lambda v: min(255, int(v * bs)))
    im = Image.merge("RGB", (r, g, b))
    if sat != 1.0: im = ImageEnhance.Color(im).enhance(sat)
    if contrast != 1.0: im = ImageEnhance.Contrast(im).enhance(contrast)
    if bright != 1.0: im = ImageEnhance.Brightness(im).enhance(bright)
    return im

# ---------- الخشب: من شريط اللوح الواحد المقصوص سابقًا (Planks021 CC0) ----------
wood = Image.open(os.path.join(ART_TEX, "wood_plank021_single_color.jpg")).convert("RGB")
ao = Image.open(os.path.join(ART_TEX, "wood_plank021_single_ao.jpg")).convert("L")
rough = Image.open(os.path.join(ART_TEX, "wood_plank021_single_rough.jpg")).convert("L")
print("wood base", wood.size, "meanRGB", [round(v) for v in wood.resize((1, 1)).getpixel((0, 0))])

def gradient_map(img, dark, mid, light):
    """إعادة تلوين بإضاءة الخامة فقط: يحفظ العرق ويستبدل الصبغة الرمادية بعسلية."""
    lum = img.convert("L")
    px = lum.load(); out = Image.new("RGB", img.size); op = out.load()
    for y in range(img.size[1]):
        for x in range(img.size[0]):
            t = px[x, y] / 255.0
            if t < 0.5:
                k = t * 2; c = tuple(int(dark[i] + (mid[i] - dark[i]) * k) for i in range(3))
            else:
                k = (t - 0.5) * 2; c = tuple(int(mid[i] + (light[i] - mid[i]) * k) for i in range(3))
            op[x, y] = c
    return out

kitchen = Image.open(os.path.join(DL, "polyhaven_kitchen_wood_2k", "kitchen_wood_diff_2k.jpg")) \
    .convert("RGB").resize((1024, 1024), Image.LANCZOS)
# A عسلي طبيعي: Planks021 (صنوبر) بتدرج معتدل يكسر الخوخي دون تشبيع مصطنع
A = grade(wood, 0.99, 0.98, 0.95, gamma=1.04, sat=1.0, contrast=1.03)
# B بلوط دافئ: عرق مستقيم kitchen_wood CC0 مُعاد تلوينه بلوطيًا أغمق
B = gradient_map(kitchen, (92, 54, 26), (158, 100, 52), (206, 150, 94))
# C عسلي غني هادئ: نفس العرق المستقيم بعسلية أغنى + تهدئة + AO مضروب خفيف
C0 = gradient_map(kitchen, (110, 56, 20), (190, 110, 42), (230, 166, 90))
C = Image.blend(C0, C0.filter(ImageFilter.GaussianBlur(1.6)), 0.30)
ao_soft = ao.resize((1024, 1024)).point(lambda v: int(255 - (255 - v) * 0.30))
C = ImageChops.multiply(C, Image.merge("RGB", (ao_soft,) * 3))
B = B.rotate(-90, expand=True); C = C.rotate(-90, expand=True)
for name, im in (("wood_A_honey", A), ("wood_B_oak", B), ("wood_C_rich", C)):
    im.save(os.path.join(OUT, name + ".jpg"), quality=92)
    print(name, im.size, "meanRGB", [round(v) for v in im.resize((1, 1)).getpixel((0, 0))])
# خرائط Normal/خشونة kitchen_wood بحجم 1K لمعالجتي B/C
Image.open(os.path.join(DL, "polyhaven_kitchen_wood_2k", "kitchen_wood_nor_gl_2k.jpg")) \
    .convert("RGB").resize((1024, 1024), Image.LANCZOS).rotate(-90, expand=True).save(os.path.join(OUT, "wood_kitchen_normal_1k.jpg"), quality=90)
Image.open(os.path.join(DL, "polyhaven_kitchen_wood_2k", "kitchen_wood_rough_2k.jpg")) \
    .convert("L").resize((1024, 1024), Image.LANCZOS).save(os.path.join(OUT, "wood_kitchen_rough_1k.jpg"), quality=90)
# خشونة: A متوسطة، B أخشن، C ساتان أنعم
for name, lo, hi in (("wood_A_rough", 105, 175), ("wood_B_rough", 130, 205), ("wood_C_rough", 80, 140)):
    rough.point(lambda v, lo=lo, hi=hi: lo + (hi - lo) * v // 255).save(os.path.join(OUT, name + ".jpg"), quality=90)
# نسخ ألعاب ٥١٢
for f in ("wood_A_honey", "wood_B_oak", "wood_C_rich"):
    Image.open(os.path.join(OUT, f + ".jpg")).resize((512, 512), Image.LANCZOS).save(
        os.path.join(OUT, f + "_game.jpg"), quality=88)

# ---------- تفاح أخضر طبيعي: إعادة تلوين HSV من خامة Poly Haven الحمراء CC0 ----------
apple = Image.open(os.path.join(DL, "polyhaven_food_apple_01_2k", "textures",
                                "food_apple_01_diff_2k.jpg")).convert("RGB").resize((1024, 1024), Image.LANCZOS)
px = apple.load(); W, H = apple.size
for y in range(H):
    for x in range(W):
        r, g, b = [v / 255 for v in px[x, y]]
        h, s, v = colorsys.rgb_to_hsv(r, g, b)
        if s > 0.18 and (h < 0.09 or h > 0.92):        # أحمر القشرة -> أخضر غراني
            nh = 0.255 - 0.045 * (v - 0.45)            # أفتح = أميل للأصفر
            ns = min(0.78, s * 0.82)
            nv = min(1.0, v * 1.06 + 0.03)
            nr, ng, nb = colorsys.hsv_to_rgb(nh, ns, nv)
            px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255))
        elif s > 0.15 and h < 0.16:                    # برتقالي/أصفر الخد -> أصفر مخضر
            nr, ng, nb = colorsys.hsv_to_rgb(0.19, s * 0.7, min(1, v * 1.05))
            px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255))
apple = ImageEnhance.Color(apple).enhance(1.04)
apple.save(os.path.join(OUT, "apple_green_natural_1k.jpg"), quality=92)
apple.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, "apple_green_game.jpg"), quality=88)
print("green apple mean", [round(v) for v in apple.resize((1, 1)).getpixel((0, 0))])

# ---------- موز: تشبيع أصفر دافئ من خامة Poly Haven CC0 ----------
banana = Image.open(os.path.join(DL, "polyhaven_bananas_1k", "textures",
                                 "bananas_diff_1k.jpg")).convert("RGB")
banana = grade(banana, 1.06, 0.97, 0.62, gamma=1.05, sat=1.45, contrast=1.06)
banana.save(os.path.join(OUT, "banana_warm_1k.jpg"), quality=92)
banana.resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, "banana_game.jpg"), quality=88)

# تفاح أحمر ألعاب ٥١٢ من الأصل
Image.open(os.path.join(DL, "polyhaven_food_apple_01_2k", "textures", "food_apple_01_diff_2k.jpg")) \
    .convert("RGB").resize((512, 512), Image.LANCZOS).save(os.path.join(OUT, "apple_red_game.jpg"), quality=88)

# ---------- برتقال إجرائي: قشرة بمسام (لون + خشونة + Normal من ارتفاع) ----------
S = 1024; rnd = random.Random(7)
height = Image.new("L", (S, S), 150); hp = height.load()
# تموّج واسع + مسام نقطية
for y in range(S):
    for x in range(S):
        hp[x, y] = int(150 + 26 * math.sin(x * 0.021 + 3 * math.sin(y * 0.017))
                       + 20 * math.sin(y * 0.027 + 2 * math.sin(x * 0.013)) + rnd.randint(-9, 9))
for _ in range(26000):  # مسام غائرة
    x, y = rnd.randrange(S), rnd.randrange(S); r = rnd.choice((1, 1, 2))
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            hp[(x + dx) % S, (y + dy) % S] = max(40, hp[(x + dx) % S, (y + dy) % S] - rnd.randint(45, 85))
height = height.filter(ImageFilter.GaussianBlur(0.7)); hp = height.load()
color = Image.new("RGB", (S, S)); cp = color.load()
rough_o = Image.new("L", (S, S)); rp = rough_o.load()
for y in range(S):
    for x in range(S):
        t = hp[x, y] / 255.0
        # برتقالي طبيعي عميق: الغائر أغمق وأحمرّ، المرتفع أفتح مصفرّ
        cp[x, y] = (int(142 + 38 * t), int(40 + 52 * t), int(2 + 10 * t))
        rp[x, y] = int(182 - 42 * t)
color.save(os.path.join(OUT, "orange_peel_color.jpg"), quality=92)
rough_o.save(os.path.join(OUT, "orange_peel_rough.jpg"), quality=90)
normal = Image.new("RGB", (S, S)); np_ = normal.load(); strength = 2.4
for y in range(S):
    for x in range(S):
        dx = (hp[(x + 1) % S, y] - hp[(x - 1) % S, y]) / 255.0 * strength
        dy = (hp[x, (y + 1) % S] - hp[x, (y - 1) % S]) / 255.0 * strength
        inv = 1.0 / math.sqrt(dx * dx + dy * dy + 1)
        np_[x, y] = (int((-dx * inv * 0.5 + 0.5) * 255), int((-dy * inv * 0.5 + 0.5) * 255),
                     int((inv * 0.5 + 0.5) * 255))
normal.save(os.path.join(OUT, "orange_peel_normal.png"))
print("orange mean", [round(v) for v in color.resize((1, 1)).getpixel((0, 0))])
print("DONE textures ->", OUT)
