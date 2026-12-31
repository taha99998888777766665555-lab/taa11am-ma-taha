/* =========================================================
   🌟 تعلم مع أ/ طه محمد 🌟
   service-worker.js — دعم العمل دون إنترنت والتثبيت
========================================================= */

const CACHE_VERSION = "taha-app-v79";
const CACHE_NAME = CACHE_VERSION;

/* لعبة «مغامرة الفارس – تعلّم العد»: كاش مستقل لا يُمسح عند تحديث التطبيق (13 MB لا تُنزَّل من جديد
   مع كل إصدار). ملفاتها لا تدخل APP_SHELL ولا تُحمَّل عند التثبيت؛ تُخزَّن عند فتح اللعبة فقط.
   عند تغيير أي ملف في knight-counting/ يُرفع رقم KNIGHT_CACHE ويُعاد توليد knight-assets.js. */
const KNIGHT_CACHE = "taha-knight-game-v3";
const KNIGHT_PATH = "/knight-counting/";
/* «قافز المنصات»: كاش مستقل (QAFIZ_CACHE) لا يدخل APP_SHELL؛ يُملأ فقط بعد أن يفتح الطالب اللعبة متصلًا.
   عند تغيير أي ملف في qafiz-platformer/ يُرفع رقم QAFIZ_CACHE ويُعاد توليد qafiz-assets.js. */
const QAFIZ_CACHE = "taha-qafiz-game-v1";
const QAFIZ_PATH = "/qafiz-platformer/";
/* «بيت الكلمات»: كاش مستقل (صفحة واحدة ~١٠م.ب) يُملأ عند أول فتح متصلًا؛ يُرفع رقمه عند تغيير الصفحة */
const BK_CACHE = "taha-bk-v6";
const BK_PATH = "/beit-al-kalimat/";
try { importScripts("qafiz-assets.js"); } catch (e) { /* بصمت */ }
try { importScripts("knight-assets.js"); } catch (e) { /* بصمت: غيابها لا يعطّل التطبيق */ }

const APP_SHELL = [
    "./",
    "./index.html",
    "./style.css",
    /* نظام التصميم (فرع dev/ui-design-system): الرموز والخطوط والحالات.
       style.css يستخدم var(--رمز, القيمة الأصلية) — فلو غاب أي ملف منها
       يعود كل شيء إلى قيمته الأصلية بلا كسر. تُخزَّن هنا ليعمل الخط دون إنترنت. */
    "./ui-system/tokens.css",
    "./ui-system/fonts.css",
    "./ui-system/states.css",
    "./script.js",
    "./wbk2-data.js",
    "./wbk2.js",
    "./wbk2.css",
    "./wbk3-data.js",
    "./wbk3.js",
    "./wbk3.css",
    "./wbk4-data.js",
    "./wbk4.js",
    "./wbk4.css",
    "./nav.js",
    "./heroes-app.js",
    "./qafiz-app.js",
    "./bk-app.js",
    "./submarine.js",
    "./submarine.css",
    "./numhub.css",
    "./numact.css",
    "./pwa-install.js",
    "./addition-heroes/index.html",
    "./addition-heroes/heroes.css",
    "./addition-heroes/heroes.js",
    "./ui2.css",
    "./ui2.js",
    "./reading-race/reading-race-host.js",
    "./reading-race/reading-drive.js",
    "./reading-race/reading-painters.js",
    "./reading-race/reading-race.css",
    "./reading-race-data/reading-banks.mjs",
    "./reading-race-data/approved-data.mjs",
    "./assets/images/numhub/boy_point.webp",
    "./assets/images/numhub/sub.webp",
    "./assets/images/numhub/fish_blue.webp",
    "./assets/images/numhub/fish_clown.webp",
    "./assets/images/numhub/starfish.webp",
    "./assets/images/numhub/ground.webp",
    "./assets/images/numhub/tree_a.webp",
    "./assets/images/numhub/tree_b.webp",
    "./assets/images/numhub/cloud.webp",
    "./assets/fonts/readex-pro/readex-pro-arabic-400-normal.woff2",
    "./assets/fonts/readex-pro/readex-pro-arabic-600-normal.woff2",
    "./manifest.json",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/icon-maskable-512.png",
    "./icons/apple-touch-icon.png"
];

/* رسومات قسم الحروف (SVG محلية) — تُخزَّن بأفضل جهد ومنفصلة عن الهيكل:
   فشل أحدها لا يُفشل تثبيت التطبيق */
const LETTER_ART = [
    "./assets/images/letters/1f463.svg",
    "./assets/images/letters/1f9ed.svg",
    "./assets/images/letters/1f501.svg",
    "./assets/images/letters/1f575.svg",
    "./assets/images/letters/1f648.svg",
    "./assets/images/letters/1f3b5.svg",
    "./assets/images/letters/1f9f1.svg",
    "./assets/images/letters/1f33d.svg",
    "./assets/images/letters/1f4fa.svg",
    "./assets/images/letters/1f682.svg",
    "./assets/images/letters/1f99d.svg",
    "./assets/images/letters/1f309.svg",
    "./assets/images/letters/1f30c.svg",
    "./assets/images/letters/1f311.svg",
    "./assets/images/letters/1f313.svg",
    "./assets/images/letters/1f319.svg",
    "./assets/images/letters/1f31f.svg",
    "./assets/images/letters/1f333.svg",
    "./assets/images/letters/1f334.svg",
    "./assets/images/letters/1f335.svg",
    "./assets/images/letters/1f338.svg",
    "./assets/images/letters/1f339.svg",
    "./assets/images/letters/1f347.svg",
    "./assets/images/letters/1f348.svg",
    "./assets/images/letters/1f349.svg",
    "./assets/images/letters/1f34a.svg",
    "./assets/images/letters/1f34b.svg",
    "./assets/images/letters/1f34c.svg",
    "./assets/images/letters/1f34d.svg",
    "./assets/images/letters/1f34e.svg",
    "./assets/images/letters/1f351.svg",
    "./assets/images/letters/1f352.svg",
    "./assets/images/letters/1f353.svg",
    "./assets/images/letters/1f35e.svg",
    "./assets/images/letters/1f36f.svg",
    "./assets/images/letters/1f374.svg",
    "./assets/images/letters/1f37d.svg",
    "./assets/images/letters/1f380.svg",
    "./assets/images/letters/1f381.svg",
    "./assets/images/letters/1f382.svg",
    "./assets/images/letters/1f392.svg",
    "./assets/images/letters/1f3a7.svg",
    "./assets/images/letters/1f3c6.svg",
    "./assets/images/letters/1f3ca.svg",
    "./assets/images/letters/1f3d6.svg",
    "./assets/images/letters/1f3e0.svg",
    "./assets/images/letters/1f3eb.svg",
    "./assets/images/letters/1f3ee.svg",
    "./assets/images/letters/1f3f0.svg",
    "./assets/images/letters/1f404.svg",
    "./assets/images/letters/1f40a.svg",
    "./assets/images/letters/1f40d.svg",
    "./assets/images/letters/1f40e.svg",
    "./assets/images/letters/1f411.svg",
    "./assets/images/letters/1f412.svg",
    "./assets/images/letters/1f413.svg",
    "./assets/images/letters/1f414.svg",
    "./assets/images/letters/1f418.svg",
    "./assets/images/letters/1f419.svg",
    "./assets/images/letters/1f41d.svg",
    "./assets/images/letters/1f41f.svg",
    "./assets/images/letters/1f426-200d-2b1b.svg",
    "./assets/images/letters/1f426.svg",
    "./assets/images/letters/1f42a.svg",
    "./assets/images/letters/1f42c.svg",
    "./assets/images/letters/1f42d.svg",
    "./assets/images/letters/1f42f.svg",
    "./assets/images/letters/1f430.svg",
    "./assets/images/letters/1f433.svg",
    "./assets/images/letters/1f436.svg",
    "./assets/images/letters/1f438.svg",
    "./assets/images/letters/1f43a.svg",
    "./assets/images/letters/1f43b.svg",
    "./assets/images/letters/1f441.svg",
    "./assets/images/letters/1f442.svg",
    "./assets/images/letters/1f445.svg",
    "./assets/images/letters/1f451.svg",
    "./assets/images/letters/1f455.svg",
    "./assets/images/letters/1f457.svg",
    "./assets/images/letters/1f45e.svg",
    "./assets/images/letters/1f466.svg",
    "./assets/images/letters/1f467.svg",
    "./assets/images/letters/1f468-200d-1f373.svg",
    "./assets/images/letters/1f468-200d-2695-fe0f.svg",
    "./assets/images/letters/1f469.svg",
    "./assets/images/letters/1f46e-200d-2642-fe0f.svg",
    "./assets/images/letters/1f476.svg",
    "./assets/images/letters/1f485.svg",
    "./assets/images/letters/1f487.svg",
    "./assets/images/letters/1f4a1.svg",
    "./assets/images/letters/1f4aa.svg",
    "./assets/images/letters/1f4d3.svg",
    "./assets/images/letters/1f4d6.svg",
    "./assets/images/letters/1f4d8.svg",
    "./assets/images/letters/1f4e6.svg",
    "./assets/images/letters/1f4ef.svg",
    "./assets/images/letters/1f4f1.svg",
    "./assets/images/letters/1f50d.svg",
    "./assets/images/letters/1f511.svg",
    "./assets/images/letters/1f514.svg",
    "./assets/images/letters/1f519.svg",
    "./assets/images/letters/1f524.svg",
    "./assets/images/letters/1f53a.svg",
    "./assets/images/letters/1f54c.svg",
    "./assets/images/letters/1f56f.svg",
    "./assets/images/letters/1f5bc.svg",
    "./assets/images/letters/1f5e3.svg",
    "./assets/images/letters/1f5fa.svg",
    "./assets/images/letters/1f60a.svg",
    "./assets/images/letters/1f680.svg",
    "./assets/images/letters/1f697.svg",
    "./assets/images/letters/1f6a2.svg",
    "./assets/images/letters/1f6a9.svg",
    "./assets/images/letters/1f6aa.svg",
    "./assets/images/letters/1f6b2.svg",
    "./assets/images/letters/1f6cb.svg",
    "./assets/images/letters/1f6cf.svg",
    "./assets/images/letters/1f6e5.svg",
    "./assets/images/letters/1f947.svg",
    "./assets/images/letters/1f952.svg",
    "./assets/images/letters/1f955.svg",
    "./assets/images/letters/1f95b.svg",
    "./assets/images/letters/1f969.svg",
    "./assets/images/letters/1f96c.svg",
    "./assets/images/letters/1f981.svg",
    "./assets/images/letters/1f985.svg",
    "./assets/images/letters/1f986.svg",
    "./assets/images/letters/1f98a.svg",
    "./assets/images/letters/1f98b.svg",
    "./assets/images/letters/1f98c.svg",
    "./assets/images/letters/1f98d.svg",
    "./assets/images/letters/1f992.svg",
    "./assets/images/letters/1f99a.svg",
    "./assets/images/letters/1f9a4.svg",
    "./assets/images/letters/1f9b7.svg",
    "./assets/images/letters/1f9c0.svg",
    "./assets/images/letters/1f9c3.svg",
    "./assets/images/letters/1f9c4.svg",
    "./assets/images/letters/1f9ca.svg",
    "./assets/images/letters/1f9cd.svg",
    "./assets/images/letters/1f9e4.svg",
    "./assets/images/letters/1f9e9.svg",
    "./assets/images/letters/1f9f8.svg",
    "./assets/images/letters/1f9fa.svg",
    "./assets/images/letters/1fa80.svg",
    "./assets/images/letters/1fa91.svg",
    "./assets/images/letters/1fa9f.svg",
    "./assets/images/letters/1fab0.svg",
    "./assets/images/letters/1fab6.svg",
    "./assets/images/letters/1fad0.svg",
    "./assets/images/letters/1fad2.svg",
    "./assets/images/letters/23f0.svg",
    "./assets/images/letters/2600.svg",
    "./assets/images/letters/2601.svg",
    "./assets/images/letters/26bd.svg",
    "./assets/images/letters/26f0.svg",
    "./assets/images/letters/26fa.svg",
    "./assets/images/letters/2702.svg",
    "./assets/images/letters/2708.svg",
    "./assets/images/letters/2709.svg",
    "./assets/images/letters/270b.svg",
    "./assets/images/letters/270f.svg",
    "./assets/images/letters/2744.svg",
    "./assets/images/letters/2764.svg",
    "./assets/images/letters/2b50.svg"
];

/* أصوات «الدرس الأول – الحروف بالفتحة» (٢٨ حرفًا + ٣ عبارات تشجيع) — تُحمَّل مسبقًا
   ليعمل الدرس صوتيًا دون إنترنت. بأفضل جهد ومنفصلة عن الهيكل: فشل ملف لا يُفشل التثبيت.
   ملاحظة: طلبات الوسائط (Range) لا تُحدِّث الكاش في الخلفية؛ فاستبدال تسجيل بنفس اسم الملف
   يصل إلى الأجهزة عبر رفع CACHE_VERSION فقط.
   لا بديل صوتيًا عند غياب الملف (لا TTS). */
const LESSON_AUDIO = [
    "./assets/audio/educational/letters/letter_01_alef.mp3",
    "./assets/audio/educational/letters/letter_02_ba.mp3",
    "./assets/audio/educational/letters/letter_03_ta.mp3",
    "./assets/audio/educational/letters/letter_04_tha.mp3",
    "./assets/audio/educational/letters/letter_05_jeem.mp3",
    "./assets/audio/educational/letters/letter_06_haa.mp3",
    "./assets/audio/educational/letters/letter_07_khaa.mp3",
    "./assets/audio/educational/letters/letter_08_dal.mp3",
    "./assets/audio/educational/letters/letter_09_thal.mp3",
    "./assets/audio/educational/letters/letter_10_raa.mp3",
    "./assets/audio/educational/letters/letter_11_zay.mp3",
    "./assets/audio/educational/letters/letter_12_seen.mp3",
    "./assets/audio/educational/letters/letter_13_sheen.mp3",
    "./assets/audio/educational/letters/letter_14_sad.mp3",
    "./assets/audio/educational/letters/letter_15_dad.mp3",
    "./assets/audio/educational/letters/letter_16_taa.mp3",
    "./assets/audio/educational/letters/letter_17_zaa.mp3",
    "./assets/audio/educational/letters/letter_18_ain.mp3",
    "./assets/audio/educational/letters/letter_19_ghain.mp3",
    "./assets/audio/educational/letters/letter_20_faa.mp3",
    "./assets/audio/educational/letters/letter_21_qaf.mp3",
    "./assets/audio/educational/letters/letter_22_kaf.mp3",
    "./assets/audio/educational/letters/letter_23_lam.mp3",
    "./assets/audio/educational/letters/letter_24_meem.mp3",
    "./assets/audio/educational/letters/letter_25_noon.mp3",
    "./assets/audio/educational/letters/letter_26_ha.mp3",
    "./assets/audio/educational/letters/letter_27_waw.mp3",
    "./assets/audio/educational/letters/letter_28_yaa.mp3",
    "./assets/audio/educational/phrases/ahsant_ya_batal.mp3",
    "./assets/audio/educational/phrases/writing_done.mp3",
    "./assets/audio/educational/phrases/correct_short.mp3"
];

/* نصوص التراخيص (صفحة «حقوق ومصادر الأصول») — تُخزَّن بأفضل جهد مع LETTER_ART؛ فشلها لا يُفشل التثبيت */
const CREDIT_FILES = [
    "./licenses/README.txt",
    "./licenses/OFL-1.1-ReadexPro.txt",
    "./licenses/MIT-three.js.txt",
    "./licenses/CC-BY-4.0-attributions.txt",
    "./licenses/CC0-Kenney.txt"
];

/* الدرس الثاني: التسجيلات المعتمدة فقط (من wbk2-data.js — مصدر واحد للحقيقة).
   ملف غير معتمد لا يُخزَّن ولا يُشغَّل. فشل الاستيراد لا يُفشل التثبيت. */
try {
    importScripts("wbk2-data.js");
    if (self.WBK2_DATA && typeof self.WBK2_DATA.approvedAudioFiles === "function") {
        self.WBK2_DATA.approvedAudioFiles().forEach(f => { LESSON_AUDIO.push("./" + f); });
    }
} catch (e) { /* بصمت */ }

/* الدرس الثالث: تسجيلات الكلمات المعتمدة (من wbk3-data.js — مصدر واحد للحقيقة). يُستورد بعد wbk2-data.js
   لأنه يقرأ حالة اعتماد مقاطع الدرس الثاني. فشل الاستيراد لا يُفشل التثبيت. */
try {
    importScripts("wbk3-data.js");
    if (self.WBK3_DATA && typeof self.WBK3_DATA.approvedAudioFiles === "function") {
        self.WBK3_DATA.approvedAudioFiles().forEach(f => { LESSON_AUDIO.push("./" + f); });
    }
} catch (e) { /* بصمت */ }

/* الدرس الرابع: تسجيلات الجمل (١٠) والكلمات الجديدة (١٢) من wbk4-data.js. فشل الاستيراد لا يُفشل التثبيت. */
try {
    importScripts("wbk4-data.js");
    if (self.WBK4_DATA && typeof self.WBK4_DATA.approvedAudioFiles === "function") {
        self.WBK4_DATA.approvedAudioFiles().forEach(f => { LESSON_AUDIO.push("./" + f); });
    }
} catch (e) { /* بصمت */ }

/* =========================================================
   🔊 أصوات الدرس: تحميل مسبق موثوق + علاج ذاتي
   - دفعات صغيرة (٤ طلبات معًا) بدل ٣١ طلبًا دفعة واحدة
   - إعادة محاولة لكل ملف (٣ مرات) مع انتظار متزايد
   - لا يُحفظ إلا رد 200 كامل؛ ويُتحقق من حجمه
   - ensureLessonAudio() تُكمل أي ملف ناقص (عند التفعيل أو برسالة من الصفحة
     أو عند طلب صوت غير مخزَّن) فلا يبقى ملف مفقود حتى الإصدار التالي
========================================================= */

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchAudioIntoCache(cache, url) {
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const response = await fetch(new Request(url, { cache: "reload" }));
            if (response && response.status === 200) {
                const buf = await response.clone().arrayBuffer();
                if (buf.byteLength > 500) {
                    await cache.put(url, response);
                    return true;
                }
            }
        } catch (e) { /* نعيد المحاولة */ }
        await wait(400 * (attempt + 1));
    }
    return false;
}

async function precacheLessonAudio(cache, onlyMissing) {
    const missing = [];
    const queue = LESSON_AUDIO.slice();
    async function worker() {
        while (queue.length) {
            const url = queue.shift();
            if (onlyMissing && (await cache.match(url))) continue;
            const ok = await fetchAudioIntoCache(cache, url);
            if (!ok) missing.push(url);
        }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    return missing;
}

function ensureLessonAudio() {
    return caches
        .open(CACHE_NAME)
        .then(cache => precacheLessonAudio(cache, true))
        .catch(() => LESSON_AUDIO.slice());
}

/* =========================================================
   📦 التثبيت: تخزين ملفات التطبيق الأساسية
========================================================= */

self.addEventListener("install", event => {

    /* cache: "reload" يتجاوز كاش المتصفح (HTTP) فلا تُخزَّن نسخة قديمة من
       script.js أو style.css بجانب index.html جديد عند التحديث */
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then(cache =>
                Promise.all(
                    APP_SHELL.map(url =>
                        fetch(new Request(url, { cache: "reload" })).then(response => {
                            if (!response || !response.ok) {
                                throw new Error("bad response for " + url);
                            }
                            return cache.put(url, response);
                        })
                    )
                ).then(() =>
                    Promise.allSettled(
                        LETTER_ART.concat(CREDIT_FILES).map(url =>
                            fetch(url).then(response =>
                                response && response.ok ? cache.put(url, response) : null
                            )
                        )
                    )
                )
            )
    );

    self.skipWaiting();
});

/* =========================================================
   🧹 التفعيل: حذف النسخ القديمة من الكاش
========================================================= */

self.addEventListener("activate", event => {

    event.waitUntil(
        caches
            .keys()
            .then(keys =>
                Promise.all(
                    keys
                        .filter(key => key !== CACHE_NAME && key !== KNIGHT_CACHE && key !== QAFIZ_CACHE && key !== BK_CACHE)
                        .map(key => caches.delete(key))
                )
            )
    );

    /* v79: السيطرة على الصفحات المفتوحة ثم إعادة تحميلها مرة واحدة، فتظهر النسخة الجديدة في الفتحة نفسها
       (الصفحة القديمة كانت تُخدَم من كاش الإصدار السابق). لا مساس بـ localStorage أو IndexedDB.
       خارج waitUntil عمدًا: طلب التنقل ينتظر انتهاء التفعيل، فلو انتظره التفعيل لتعطّل الاثنان. */
    self.clients.claim()
        .then(() => self.clients.matchAll({ type: "window" }))
        .then(list => Promise.all(list.map(c => c.navigate(c.url).catch(() => null))))
        .catch(() => {});

    /* أصوات الدرس: لا تُؤخر التفعيل (كانت تحجز طلبات الصفحة دقائق). تكملها رسالة ENSURE_LESSON_AUDIO
       التي ترسلها الصفحة عند التحميل، وطلب أي صوت ناقص. */
});

/* =========================================================
   🛡️ لعبة الفارس: خدمة من كاشها أولًا، وتخزين كامل عند الطلب (بأفضل جهد)
   - لا علاقة لها بتثبيت التطبيق: أي فشل هنا لا يمس APP_SHELL ولا بقية الألعاب
   - المفتاح بلا ?query (index.html يُطلب بـ ?level=…&sp=…)
   - كاش أولًا دون إعادة تحقق بالشبكة (الملفات كبيرة وثابتة بنسخة KNIGHT_CACHE)
========================================================= */
function knightKey(url) { return url.split("?")[0].split("#")[0]; }

async function knightResponse(request) {
    let cache = null;
    try { cache = await caches.open(KNIGHT_CACHE); } catch (e) { /* بصمت */ }
    const key = knightKey(request.url);
    if (cache) {
        const hit = await cache.match(key).catch(() => null);
        if (hit) return hit;
    }
    try {
        /* cache: "reload": لا نأخذ نسخة قديمة من كاش المتصفح (HTTP) ونثبّتها في كاش اللعبة؛
           وإلا بقي لاعب فتح اللعبة قبل التحديث بدقائق على النسخة القديمة */
        const response = await fetch(request.method === "GET" ? new Request(request.url, { cache: "reload" }) : request);
        if (cache && response && response.status === 200 && !request.headers.has("range")) {
            cache.put(key, response.clone()).catch(() => {});
        }
        return response;
    } catch (e) {
        if (request.mode === "navigate" || request.destination === "iframe") {
            return new Response(
                '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
                '<body style="font-family:system-ui,sans-serif;direction:rtl;text-align:center;padding:12vh 6vw;background:#bfe3f7;color:#123">' +
                '<h2>تحتاج اللعبة إلى اتصال بالإنترنت أول مرة</h2><p>افتح اللعبة مرة واحدة وأنت متصل، وبعدها تعمل دون إنترنت.</p></body>',
                { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
            );
        }
        return Response.error();
    }
}

async function cacheKnightGame() {
    const list = Array.isArray(self.KNIGHT_ASSETS) ? self.KNIGHT_ASSETS : [];
    const cache = await caches.open(KNIGHT_CACHE);
    const todo = [];
    for (const url of list) {
        if (!(await cache.match(knightKey(new URL(url, self.location).href)))) todo.push(url);
    }
    const missing = [];
    for (let i = 0; i < todo.length; i += 3) {
        await Promise.all(todo.slice(i, i + 3).map(async url => {
            for (let t = 0; t < 3; t++) {
                try {
                    const response = await fetch(new Request(url, { cache: "reload" }));
                    if (response && response.status === 200) {
                        await cache.put(knightKey(new URL(url, self.location).href), response);
                        return;
                    }
                } catch (e) { /* نعيد المحاولة */ }
                await wait(500 * (t + 1));
            }
            missing.push(url);
        }));
    }
    return { total: list.length, missing: missing };
}

/* الصفحة تطلب تخزين اللعبة كاملة (بعد أن فُتحت متصلة). فشل ملف لا يؤثر إلا على إكمال التخزين */
self.addEventListener("message", event => {
    if (!event.data || event.data.type !== "CACHE_KNIGHT_GAME") return;
    const port = event.ports && event.ports[0];
    event.waitUntil(
        cacheKnightGame()
            .then(res => { if (port) port.postMessage(res); })
            .catch(err => { if (port) port.postMessage({ error: String(err && err.message || err) }); })
    );
});

/* =========================================================
   🦘 لعبة قافز المنصات: خدمة من كاشها أولًا، وتخزين كامل عند الطلب (بأفضل جهد)
   - لا علاقة لها بتثبيت التطبيق: أي فشل هنا لا يمس APP_SHELL ولا بقية الألعاب
   - المفتاح بلا ?query (index.html يُطلب بـ ?level=…&sp=…)
   - كاش أولًا دون إعادة تحقق بالشبكة (الملفات كبيرة وثابتة بنسخة QAFIZ_CACHE)
========================================================= */
function qafizKey(url) { return url.split("?")[0].split("#")[0]; }

async function qafizResponse(request) {
    let cache = null;
    try { cache = await caches.open(QAFIZ_CACHE); } catch (e) { /* بصمت */ }
    const key = qafizKey(request.url);
    if (cache) {
        const hit = await cache.match(key).catch(() => null);
        if (hit) return hit;
    }
    try {
        /* cache: "reload": لا نأخذ نسخة قديمة من كاش المتصفح (HTTP) ونثبّتها في كاش اللعبة؛
           وإلا بقي لاعب فتح اللعبة قبل التحديث بدقائق على النسخة القديمة */
        const response = await fetch(request.method === "GET" ? new Request(request.url, { cache: "reload" }) : request);
        if (cache && response && response.status === 200 && !request.headers.has("range")) {
            cache.put(key, response.clone()).catch(() => {});
        }
        return response;
    } catch (e) {
        if (request.mode === "navigate" || request.destination === "iframe") {
            return new Response(
                '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
                '<body style="font-family:system-ui,sans-serif;direction:rtl;text-align:center;padding:12vh 6vw;background:#bfe3f7;color:#123">' +
                '<h2>تحتاج اللعبة إلى اتصال بالإنترنت أول مرة</h2><p>افتح اللعبة مرة واحدة وأنت متصل، وبعدها تعمل دون إنترنت.</p></body>',
                { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
            );
        }
        return Response.error();
    }
}

async function cacheQafizGame() {
    const list = Array.isArray(self.QAFIZ_ASSETS) ? self.QAFIZ_ASSETS : [];
    const cache = await caches.open(QAFIZ_CACHE);
    const todo = [];
    for (const url of list) {
        if (!(await cache.match(qafizKey(new URL(url, self.location).href)))) todo.push(url);
    }
    const missing = [];
    for (let i = 0; i < todo.length; i += 3) {
        await Promise.all(todo.slice(i, i + 3).map(async url => {
            for (let t = 0; t < 3; t++) {
                try {
                    const response = await fetch(new Request(url, { cache: "reload" }));
                    if (response && response.status === 200) {
                        await cache.put(qafizKey(new URL(url, self.location).href), response);
                        return;
                    }
                } catch (e) { /* نعيد المحاولة */ }
                await wait(500 * (t + 1));
            }
            missing.push(url);
        }));
    }
    return { total: list.length, missing: missing };
}

/* الصفحة تطلب تخزين اللعبة كاملة (بعد أن فُتحت متصلة). فشل ملف لا يؤثر إلا على إكمال التخزين */
self.addEventListener("message", event => {
    if (!event.data || event.data.type !== "CACHE_QAFIZ_GAME") return;
    const port = event.ports && event.ports[0];
    event.waitUntil(
        cacheQafizGame()
            .then(res => { if (port) port.postMessage(res); })
            .catch(err => { if (port) port.postMessage({ error: String(err && err.message || err) }); })
    );
});

/* =========================================================
   📖 «بيت الكلمات»: خدمة من كاشها المستقل أولًا (بأفضل جهد؛ فشلها لا يمس APP_SHELL)
========================================================= */
async function bkResponse(request) {
    let cache = null;
    try { cache = await caches.open(BK_CACHE); } catch (e) { /* بصمت */ }
    const key = request.url.split("?")[0].split("#")[0];
    /* خريطة الأصوات: الشبكة أولًا (فيصل أي استبدال لتسجيل فورًا دون مسّ بقية الأصوات)، والكاش عند انقطاع الشبكة */
    if (cache && key.endsWith("/audio/audio-map.js")) {
        try {
            const fresh = await fetch(new Request(request.url, { cache: "reload" }));
            if (fresh && fresh.status === 200) { cache.put(key, fresh.clone()).catch(() => {}); return fresh; }
        } catch (e) { /* بلا شبكة: من الكاش */ }
        const old = await cache.match(key).catch(() => null);
        if (old) return old;
    }
    if (cache) {
        const hit = await cache.match(key).catch(() => null);
        if (hit) return hit;
    }
    try {
        const response = await fetch(request.method === "GET" ? new Request(request.url, { cache: "reload" }) : request);
        if (cache && response && response.status === 200 && !request.headers.has("range")) {
            cache.put(key, response.clone()).catch(() => {});
        }
        return response;
    } catch (e) {
        if (request.mode === "navigate" || request.destination === "iframe") {
            return new Response(
                '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
                '<body style="font-family:system-ui,sans-serif;direction:rtl;text-align:center;padding:12vh 6vw;background:#fff6e5;color:#123">' +
                '<h2>يحتاج «بيت الكلمات» إلى اتصال بالإنترنت أول مرة</h2><p>افتح القسم مرة واحدة وأنت متصل، وبعدها يعمل دون إنترنت.</p></body>',
                { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
            );
        }
        return Response.error();
    }
}

async function navigateResponse(request) {
    const network = fetch(request.url, { cache: "no-cache", credentials: "same-origin" }).then(r => {
        if (r && r.status === 200 && r.type === "basic" && !r.redirected) {
            const clone = r.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, clone)).catch(() => {});
        }
        return r;
    });
    network.catch(() => {});
    const timeout = new Promise(resolve => setTimeout(() => resolve(null), 4000));
    let response = null;
    try { response = await Promise.race([network, timeout]); } catch (e) { response = null; }
    if (response && response.ok) return response;
    const cached = (await caches.match(request).catch(() => null)) || (await caches.match("./index.html").catch(() => null));
    if (cached) return cached;
    try { return await network; } catch (e) { return Response.error(); }
}

/* الصفحة تطلب فحص أصوات الدرس وإكمال الناقص (يعمل فقط عند وجود اتصال) */
self.addEventListener("message", event => {
    if (!event.data || event.data.type !== "ENSURE_LESSON_AUDIO") return;
    const port = event.ports && event.ports[0];
    event.waitUntil(
        ensureLessonAudio().then(missing => {
            if (port) port.postMessage({ missing: missing });
        })
    );
});

/* =========================================================
   🌐 الطلبات: كاش أولًا ثم الشبكة (Cache First)
   مع تحديث الكاش في الخلفية عند توفر الاتصال
========================================================= */

self.addEventListener("fetch", event => {

    const request = event.request;

    if (request.method !== "GET") return;

    /* تجاهل طلبات المصادر الخارجية (مثل أصوات النطق) */
    if (!request.url.startsWith(self.location.origin)) return;

    /* قافز المنصات: مسار مستقل بكاشها */
    if (request.url.indexOf(QAFIZ_PATH) !== -1) {
        event.respondWith(qafizResponse(request));
        return;
    }

    /* بيت الكلمات: مسار مستقل بكاشه */
    if (request.url.indexOf(BK_PATH) !== -1) {
        event.respondWith(bkResponse(request));
        return;
    }

    /* لعبة الفارس: مسار مستقل بكاشها (لا يمس بقية الطلبات) */
    if (request.url.indexOf(KNIGHT_PATH) !== -1) {
        event.respondWith(knightResponse(request));
        return;
    }

    /* v79: التنقل (الصفحة الرئيسية وصفحات بيت الحروف) من الشبكة أولًا بمهلة قصيرة، ثم الكاش دون اتصال */
    if (request.mode === "navigate") {
        event.respondWith(navigateResponse(request));
        return;
    }

    event.respondWith(
        caches.match(request).then(cachedResponse => {

            const networkFetch = fetch(request)
                .then(networkResponse => {

                    if (
                        networkResponse &&
                        networkResponse.status === 200
                    ) {
                        const clone = networkResponse.clone();

                        caches
                            .open(CACHE_NAME)
                            .then(cache =>
                                cache.put(request, clone)
                            )
                            .catch(() => {});
                    }

                    return networkResponse;
                })
                .catch(() => {

                    /* لا يوجد اتصال: أعد صفحة index كحل بديل للتنقل */
                    if (request.mode === "navigate") {
                        return caches.match("./index.html");
                    }

                    return cachedResponse;
                });

            /* صوت تعليمي غير مخزَّن (طلب Range لا يُخزَّن): اجلب الملف كاملًا وخزّنه */
            if (!cachedResponse && /\/assets\/audio\/educational\//.test(request.url)) {
                event.waitUntil(
                    caches
                        .open(CACHE_NAME)
                        .then(cache => fetchAudioIntoCache(cache, request.url))
                        .catch(() => {})
                );
            }

            return cachedResponse || networkFetch;
        })
    );
});
