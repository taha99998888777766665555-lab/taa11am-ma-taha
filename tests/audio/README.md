# فحص الأصوات وقت التشغيل

ثلاثة أدوات، لا تعدّل أي ملف في التطبيق:

| الأداة | ماذا تفعل |
|---|---|
| `probe-map.mjs` | يفتح `beit-al-kalimat/index.html` في Chrome حقيقي ويقرأ من داخله: الخطوات، العناصر، وأي عنصر بلا مفتاح صوت. يكتب `results/probe-map.json`. |
| `click-harness.html` + `run-click-test.mjs` | ينقر زر «استمع» الحقيقي الذي ينشئه التطبيق لكل عنصر، ويسجّل الملف الذي طلبه المشغّل فعليًا (عبر اعتراض `fetch`/`createObjectURL`/`Audio`)، ثم يعيد عيّنة بتشغيل فعلي (`playing` + المدة). `mode=off` بلا راية، `mode=on` مع `?audioAlts=1`. |
| `../../scripts/audio-gap-report.mjs` | يقارن المسارات المذكورة في الشيفرة والبيانات بما هو موجود على القرص: مذكور وغير موجود، وموجود وغير مذكور. |

## التشغيل

```
node tests/audio/probe-map.mjs
node tests/audio/run-click-test.mjs off
node tests/audio/run-click-test.mjs on
node scripts/audio-gap-report.mjs
```

كلها تحتاج `google-chrome` و`python3` محليًا، وتعمل على `127.0.0.1` فقط، وتقتل الخادم والمتصفح عند الانتهاء.

## حدود

- النقر برمجي على الزر الذي ينشئه التطبيق (`mkListen`)، لا تنقّل يدوي في الواجهة.
- التشغيل في Chrome بلا جهاز صوت (`--mute-audio`)، فالدليل هو حدث `playing` ومدة الملف، لا سماع بشري.
- الفحص على نسخة التطبيق في هذا الفرع فقط.
