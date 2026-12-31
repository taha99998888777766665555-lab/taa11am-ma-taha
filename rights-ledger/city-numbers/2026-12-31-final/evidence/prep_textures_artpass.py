# -*- coding: utf-8 -*-
"""خامات مرحلة الإخراج الفني التالية (artpass).
المصادر CC0 فقط: Poly Haven kitchen_wood / food_apple_01 / bananas (منسوخة في downloads/)
+ برتقال داخلي إجرائي. لا أصول جديدة.
إصلاح التموج: توهين التردد العالي في عرق الخشب (detail attenuation) + خامة 1024 حتى
لنسخة الألعاب + Normal مخفف، بدل خطوط عرق بسماكة ١-٢ بكسل عند UV_SCALE عالٍ.
"""
import colorsys, math, os, random
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

LAB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DL = os.path.join(LAB, "downloads")
TEX0 = os.path.join(LAB, "textures")  # خامات direction المنسوخة (مدخلات)
OUT = TEX0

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

def attenuate_detail(img, keep=0.22, radius=2.0):
    """يبقي التموجات العريضة ويوهن خطوط العرق الرفيعة (مصدر التموج/Moiré)."""
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    blur = np.asarray(img.convert("RGB").filter(ImageFilter.GaussianBlur(radius))).astype(np.float32)
    out = blur + (a - blur) * keep
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

def gradient_map(img, dark, mid, light):
    lum = np.asarray(img.convert("L")).astype(np.float32) / 255.0
    out = np.zeros((*lum.shape, 3), np.float32)
    for i in range(3):
        out[..., i] = np.where(lum < 0.5,
                               dark[i] + (mid[i] - dark[i]) * lum * 2,
                               mid[i] + (light[i] - mid[i]) * (lum - 0.5) * 2)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))

def save(im, name, q=92):
    im.save(os.path.join(OUT, name), quality=q)
    print(name, im.size, "meanRGB", [round(v) for v in im.convert("RGB").resize((1, 1)).getpixel((0, 0))])

# ---------------- الخشب: C عسلي غني هادئ، مضاد للتموج ----------------
kitchen = Image.open(os.path.join(DL, "polyhaven_kitchen_wood_2k", "kitchen_wood_diff_2k.jpg")) \
    .convert("RGB").resize((1024, 1024), Image.LANCZOS)
# B: عسلي هادئ واقعي | C: عسلي ذهبي أغنى قليلًا (أقرب 02-A)
for tag, dark, mid, light, sat in (
        ("B", (92, 48, 18), (164, 98, 44), (208, 148, 84), 1.06),
        ("C", (98, 48, 14), (182, 108, 38), (222, 162, 82), 1.14)):
    w = gradient_map(kitchen, dark, mid, light)
    w = attenuate_detail(w, keep=0.16, radius=2.2)          # قلب إصلاح التموج
    w = ImageEnhance.Color(w).enhance(sat)
    w = w.rotate(-90, expand=True)                          # عرق على U كما السابق
    save(w, f"wood_artpass_{tag}.jpg")
    save(w, f"wood_artpass_{tag}_game.jpg", 88)             # 1024 حتى للألعاب (لا 512)
# Normal مخفف: مزج نحو المسطح + تمويه، حتى لا يعيد التردد العالي عبر الإضاءة
nrm = Image.open(os.path.join(DL, "polyhaven_kitchen_wood_2k", "kitchen_wood_nor_gl_2k.jpg")) \
    .convert("RGB").resize((1024, 1024), Image.LANCZOS).rotate(-90, expand=True)
flat = Image.new("RGB", nrm.size, (128, 128, 255))
nrm_soft = Image.blend(nrm.filter(ImageFilter.GaussianBlur(1.6)), flat, 0.55)
save(nrm_soft, "wood_artpass_normal_soft.jpg", 90)
rough = Image.open(os.path.join(DL, "polyhaven_kitchen_wood_2k", "kitchen_wood_rough_2k.jpg")) \
    .convert("L").resize((1024, 1024), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2.0))
rough = rough.point(lambda v: 92 + (150 - 92) * v // 255)
save(rough.convert("RGB"), "wood_artpass_rough_soft.jpg", 90)

# ---------------- تفاح أحمر/أخضر ----------------
apple = Image.open(os.path.join(DL, "polyhaven_food_apple_01_2k", "textures",
                                "food_apple_01_diff_2k.jpg")).convert("RGB") \
    .resize((1024, 1024), Image.LANCZOS)
for tag, sat, con, br in (("B", 1.32, 1.06, 0.90), ("C", 1.52, 1.08, 0.92)):
    a = grade(apple, 1.04, 0.94, 0.90, gamma=1.03, sat=sat, contrast=con, bright=br)
    save(a, f"apple_red_artpass_{tag}.jpg")
    save(a.resize((512, 512), Image.LANCZOS), f"apple_red_artpass_{tag}_game.jpg", 88)
green = Image.open(os.path.join(TEX0, "apple_green_natural_1k.jpg")).convert("RGB")
for tag, sat, br, warm in (("B", 1.22, 0.80, (0.92, 1.0, 0.88)), ("C", 1.40, 0.83, (0.96, 1.0, 0.80))):
    g = grade(green, *warm, sat=sat, contrast=0.97, bright=br)
    save(g, f"apple_green_artpass_{tag}.jpg")
    save(g.resize((512, 512), Image.LANCZOS), f"apple_green_artpass_{tag}_game.jpg", 88)

# ---------------- موز أصفر مشبع ----------------
banana = Image.open(os.path.join(DL, "polyhaven_bananas_1k", "textures",
                                 "bananas_diff_1k.jpg")).convert("RGB")
for tag, sat, br, dh in (("B", 1.05, 0.99, 32), ("C", 1.12, 1.0, 30)):  # dh=هدف صبغة HSV (أصفر ذهبي)
    # إزاحة صبغة الخوخي->أصفر في HSV (منطقة UV الفعلية خوخية رغم متوسط الخامة الأصفر)
    hsv = banana.convert("HSV"); px = hsv.load()
    for y in range(hsv.size[1]):
        for x in range(hsv.size[0]):
            h, sv, v = px[x, y]
            if sv > 22 and 8 <= h <= 46 and v > 70:
                px[x, y] = (max(0, min(255, int(dh + (h - 20) * 0.35))),
                            min(245, int(sv * 1.7 + 44)), min(252, int(v * (0.90 if tag == "B" else 0.86))))
    b = grade(hsv.convert("RGB"), 1.03, 0.98, 0.45, gamma=0.98, sat=sat, contrast=1.04, bright=br)
    save(b, f"banana_artpass_{tag}.jpg")
    save(b.resize((512, 512), Image.LANCZOS), f"banana_artpass_{tag}_game.jpg", 88)

# ---------------- برتقال داخلي: مسام أكبر وأوضح، لون أغنى ----------------
def orange(tag, deep, midc, lightc, seed):
    S = 1024; rnd = random.Random(seed)
    height = Image.new("L", (S, S), 168); hp = height.load()
    for y in range(S):
        for x in range(S):
            hp[x, y] = int(168 + 20 * math.sin(x * 0.016 + 3 * math.sin(y * 0.013))
                           + 15 * math.sin(y * 0.021 + 2 * math.sin(x * 0.010)) + rnd.randint(-6, 6))
    for _ in range(15000):  # مسام أكبر (r=2..3) وأقل كثافة: تُقرأ من قرب ولا تومض من بعد
        x, y = rnd.randrange(S), rnd.randrange(S); r = rnd.choice((2, 2, 3))
        d = rnd.randint(55, 95)
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy <= r * r:
                    hp[(x + dx) % S, (y + dy) % S] = max(45, hp[(x + dx) % S, (y + dy) % S] - d)
    height = height.filter(ImageFilter.GaussianBlur(0.9)); hp = height.load()
    h = np.asarray(height).astype(np.float32) / 255.0
    col = np.zeros((S, S, 3), np.float32); rgh = np.zeros((S, S), np.float32)
    for i in range(3):
        col[..., i] = np.where(h < 0.55, deep[i] + (midc[i] - deep[i]) * h / 0.55,
                               midc[i] + (lightc[i] - midc[i]) * (h - 0.55) / 0.45)
    rgh = 196 - 58 * h
    save(Image.fromarray(np.clip(col, 0, 255).astype(np.uint8)), f"orange_artpass_{tag}.jpg")
    save(Image.fromarray(np.clip(rgh, 0, 255).astype(np.uint8)).convert("RGB"),
         f"orange_artpass_{tag}_rough.jpg", 90)
    normal = Image.new("RGB", (S, S)); np_ = normal.load(); strength = 2.0
    for y in range(S):
        for x in range(S):
            dx = (hp[(x + 1) % S, y] - hp[(x - 1) % S, y]) / 255.0 * strength
            dy = (hp[x, (y + 1) % S] - hp[x, (y - 1) % S]) / 255.0 * strength
            inv = 1.0 / math.sqrt(dx * dx + dy * dy + 1)
            np_[x, y] = (int((-dx * inv * 0.5 + 0.5) * 255), int((-dy * inv * 0.5 + 0.5) * 255),
                         int((inv * 0.5 + 0.5) * 255))
    normal.save(os.path.join(OUT, f"orange_artpass_{tag}_normal.png"))
    print(f"orange_artpass_{tag}_normal.png", normal.size)

orange("B", (88, 32, 1), (152, 68, 3), (182, 98, 12), 17)
orange("C", (92, 30, 1), (162, 70, 2), (192, 102, 10), 23)
print("DONE artpass textures")
