/* ارتكاز القدم لإطارات شخصية قافز المنصات.
   بيانات مقيسة من البكسلات في الإطارات الأصلية: foot_x = مركز القدم في الصف الأخير المعتم،
   بالسكيل الطبيعي للإطار (بكسل الصورة الأصلية). w و h للتحقق فقط.
   الملف مستقل وقابل للتراجع: حذفه مع إعادة سطر الرسم في chunk-6TITTJKT.js يعيد السلوك السابق،
   أو اتركه واضبط globalThis.__CHAR_ANCHORS_OFF__ = true لإيقافه وقت التشغيل دون أي تعديل آخر.
   لم يُعدَّل أي إطار ولا أي أصل. */

export const CHARACTER_ANCHORS = {
  idle:      { w: 166, h: 336, foot_x: 37.0 },
  run0:      { w: 149, h: 275, foot_x: 98.5 },
  run1:      { w: 152, h: 275, foot_x: 96.5 },
  run2:      { w: 141, h: 275, foot_x: 38.0 },
  run3:      { w: 155, h: 275, foot_x: 94.0 },
  run4:      { w: 157, h: 275, foot_x: 113.0 },
  run5:      { w: 138, h: 275, foot_x: 78.5 },
  run6:      { w: 156, h: 275, foot_x: 58.0 },
  run7:      { w: 157, h: 275, foot_x: 100.5 },
  jump:      { w: 202, h: 315, foot_x: 152.0 },
  fall:      { w: 272, h: 280, foot_x: 180.5 },
  celebrate: { w: 226, h: 338, foot_x: 52.0 },
};

let warned = false;

/* يعيد موضع القدم الأفقي بالإطار الطبيعي. أي إطار غير مسجّل أو بمقاس مختلف
   يعود إلى الارتكاز المركزي السابق بدل أن يقفز إلى موضع غير متحقق. */
export function anchorX(key, naturalWidth, naturalHeight) {
  const centre = naturalWidth / 2;
  if (globalThis.__CHAR_ANCHORS_OFF__ === true) return centre;
  const a = CHARACTER_ANCHORS[key];
  if (!a || !Number.isFinite(a.foot_x)) return centre;
  if ((a.w && Math.abs(a.w - naturalWidth) > 1) || (a.h && naturalHeight && Math.abs(a.h - naturalHeight) > 1)) {
    if (!warned) {
      warned = true;
      if (typeof console !== 'undefined') console.warn('character-anchors: frame size changed for "' + key + '" — falling back to the centre anchor');
    }
    return centre;
  }
  return a.foot_x;
}

export default anchorX;
