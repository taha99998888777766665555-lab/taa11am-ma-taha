/* =========================================================================
   📘 الدرس الثاني «أقرأ حرفين مفتوحين» — البيانات فقط (لا منطق ولا واجهة)
   المصدر الوحيد: «الدليل المبسط لتعلم القراءة بالحركات القصيرة» — صفحة ٥ من الملف
   (الدرس المطبوع ٤): ٢٥ خلية في خمسة أسطر، ٢٤ مقطعًا فريدًا («وَقَـ» مكرر في الخليتين ١٥ و١٩).
   -------------------------------------------------------------------------
   - الخلايا بترتيب الكتاب حرفيًا (من اليمين إلى اليسار، صفًّا صفًّا).
   - لا مقاطع من خارج الصفحة، ولا مدود، ولا ضمة أو كسرة، ولا كلمات.
   - الصوت: سجل «اعتماد» صريح لكل مقطع. الملف غير المعتمد لا يُشغَّل أبدًا ولو وُجد.
     تُرفَع الموافقة بتحويل approved إلى true بعد استماع صاحب المشروع واعتماده فقط.
   - يُحمَّل هذا الملف في الصفحة، ويستورده service-worker.js لمعرفة الأصوات المعتمدة
     وتخزينها مسبقًا (مصدر واحد للحقيقة).
   ========================================================================= */
(function (root) {
    "use strict";

    var FATHA = "َ";
    var TATWEEL = "ـ";
    var DIR = "assets/audio/educational/syllables/";

    /* الحروف التي تتصل بما بعدها (لعرض الكشيدة كما في الكتاب بعد الحرف الثاني) */
    var CONNECTS = "بتثجحخسشصضطظعغفقكلمنهيئ";

    /* المقاطع الفريدة بترتيب أول ظهور في الكتاب: [رقم الخلية الأولى، الحرف الأول، الحرف الثاني] */
    var RAW = [
        [1, "ق", "ر"], [2, "ك", "ت"], [3, "ج", "ل"], [4, "ز", "ر"], [5, "أ", "ك"],
        [6, "ر", "ف"], [7, "ط", "ل"], [8, "ح", "ر"], [9, "ر", "س"], [10, "د", "خ"],
        [11, "غ", "ر"], [12, "ف", "ت"], [13, "أ", "خ"], [14, "ه", "ر"], [15, "و", "ق"],
        [16, "ن", "ظ"], [17, "م", "ك"], [18, "ح", "م"], [20, "ش", "ر"],
        [21, "ن", "ش"], [22, "ن", "ب"], [23, "خ", "ب"], [24, "ج", "م"], [25, "و", "ج"]
    ];

    /* الصوت: التسجيلات السبعة المعتمدة (ملفات l2_* القديمة كما هي، لا تُعدَّل)
       والتسجيلات الجديدة بأسماء wbk2_*.mp3 (غير معتمدة حتى يعتمدها صاحب المشروع).
       الستة المرفوضة (قَرَ، هَرَ، وَقَـ، حَمَـ، خَبَـ، وَجَـ) لا تُستخدم من ملفات l2_* إطلاقًا. */
    var FINAL = "assets/audio/educational/final/syllables/";
    /* المكتبة النهائية: ٢٤ مقطعًا بصوت المعلم المستنسخ، معتمدة سمعيًا ومقفلة بالبصمات (wbk2-syl24-lock.json). الملف الكامل لكل مقطع. */
    var AUDIO = {
        1: { file: "assets/audio/educational/final/syllables/s01.1544cee5.mp3", approved: true }   /* قَرَ */,
        2: { file: "assets/audio/educational/final/syllables/s02.7a2d3201.mp3", approved: true }   /* كَتَ */,
        3: { file: "assets/audio/educational/final/syllables/s03.c66cb612.mp3", approved: true }   /* جَلَ */,
        4: { file: "assets/audio/educational/final/syllables/s04.96fa7b08.mp3", approved: true }   /* زَرَ */,
        5: { file: "assets/audio/educational/final/syllables/s05.107f6c3b.mp3", approved: true }   /* أَكَ */,
        6: { file: "assets/audio/educational/final/syllables/s06.57059dbc.mp3", approved: true }   /* رَفَ */,
        7: { file: "assets/audio/educational/final/syllables/s07.2e7c1786.mp3", approved: true }   /* طَلَ */,
        8: { file: "assets/audio/educational/final/syllables/s08.fef0cec7.mp3", approved: true }   /* حَرَ */,
        9: { file: "assets/audio/educational/final/syllables/s09.647078c0.mp3", approved: true }   /* رَسَ */,
        10: { file: "assets/audio/educational/final/syllables/s10.e0a376d6.mp3", approved: true }   /* دَخَ */,
        11: { file: "assets/audio/educational/final/syllables/s11.3b1e323b.mp3", approved: true }   /* غَرَ */,
        12: { file: "assets/audio/educational/final/syllables/s12.9b267c07.mp3", approved: true }   /* فَتَ */,
        13: { file: "assets/audio/educational/final/syllables/s13.25c3203b.mp3", approved: true }   /* أَخَ */,
        14: { file: "assets/audio/educational/final/syllables/s14.5737feec.mp3", approved: true }   /* هَرَ */,
        15: { file: "assets/audio/educational/final/syllables/s15.d7a00052.mp3", approved: true }   /* وَقَ */,
        16: { file: "assets/audio/educational/final/syllables/s16.be437e26.mp3", approved: true }   /* نَظَ */,
        17: { file: "assets/audio/educational/final/syllables/s17.17ff4bfc.mp3", approved: true }   /* مَكَ */,
        18: { file: "assets/audio/educational/final/syllables/s18.7af7987c.mp3", approved: true }   /* حَمَ */,
        20: { file: "assets/audio/educational/final/syllables/s20.0399a263.mp3", approved: true }   /* شَرَ */,
        21: { file: "assets/audio/educational/final/syllables/s21.a3dbfa28.mp3", approved: true }   /* نَشَ */,
        22: { file: "assets/audio/educational/final/syllables/s22.b0ff6525.mp3", approved: true }   /* نَبَ */,
        23: { file: "assets/audio/educational/final/syllables/s23.2d074b75.mp3", approved: true }   /* خَبَ */,
        24: { file: "assets/audio/educational/final/syllables/s24.6e0d7861.mp3", approved: true }   /* جَمَ */,
        25: { file: "assets/audio/educational/final/syllables/s25.e1d692c6.mp3", approved: true }   /* وَجَ */
    };

    function pad(n) { return (n < 10 ? "0" : "") + n; }

    var SYLLABLES = RAW.map(function (r) {
        var a = r[1], b = r[2];
        var au = AUDIO[r[0]] || { file: "", approved: false };
        return {
            id: "s" + pad(r[0]),
            cell: r[0],
            a: { base: a, ch: a + FATHA },
            b: { base: b, ch: b + FATHA },
            /* العرض كما في الكتاب: الحرفان بالفتحة، وكشيدة بعد الثاني إن كان يتصل بما بعده */
            shown: a + FATHA + b + FATHA + (CONNECTS.indexOf(b) >= 0 ? TATWEEL : ""),
            /* المفتاح: نص المقطع بلا كشيدة (لا يدخل في النطق ولا في مطابقة الإجابات) */
            key: a + FATHA + b + FATHA,
            audio: au.file,
            approved: !!au.approved
        };
    });

    /* الخلايا الخمس والعشرون بترتيب الكتاب: معرّف المقطع في كل خلية (وَقَـ في ١٥ و١٩) */
    var CELLS = [];
    (function () {
        var byCell = {};
        SYLLABLES.forEach(function (s) { byCell[s.cell] = s.id; });
        for (var c = 1; c <= 25; c++) CELLS.push(byCell[c] || byCell[15]);
    })();

    /* مجموعات التدرّج = أسطر الكتاب (المقاطع الفريدة بحسب أول ظهور) */
    var GROUPS = [[], [], [], [], []];
    SYLLABLES.forEach(function (s) { GROUPS[Math.floor((s.cell - 1) / 5)].push(s.id); });

    /* عائلات التشابه البصري للحروف المتصلة (مقاسة في الدرس الأول للشكل المتصل) */
    var FAMILIES = ["بتثني", "جحخ", "دذ", "رز", "سش", "صض", "طظ", "عغ", "فق"];

    /* المراحل: مسار بصري من سبع عقد (ست مراحل + مراجعة). كلها مفتوحة بلا أقفال */
    var STAGES = [
        { id: "discover", n: 1, title: "أكتشف المقطع", how: "أرى الحرفين، ثم أسمع المقطع كاملًا", audio: false },
        { id: "hear", n: 2, title: "أسمع وأختار", how: "أسمع المقطع ثم أختار شكله الصحيح", audio: true },
        { id: "build", n: 3, title: "أبني المقطع", how: "أرتّب الحرفين بالترتيب لأكوّن المقطع", audio: false },
        { id: "decode", n: 4, title: "أميّز وأقرأ", how: "أقرأ الحرفين وأختار المقطع المتصل", audio: false },
        { id: "read", n: 5, title: "تحدي القراءة", how: "أقرأ المقطع بصوتي ثم أتأكد", audio: false },
        { id: "test", n: 6, title: "تقييم الإتقان", how: "٨ أسئلة قصيرة بلا مساعدة", audio: true },
        { id: "review", n: 7, title: "مراجعة", how: "أعيد المقاطع التي أحتاج أن أتقنها", audio: false }
    ];

    /* إعدادات الجلسات والاختبار */
    var CONFIG = {
        sessionLength: 6,
        promoteStreak: 3,
        minApprovedForAudioStages: 3,
        groupAdvanceRatio: 0.8,
        /* نجمة إتقان المقطع: نجاح مستقل (من أول مرة بلا مساعدة) في نشاطين مختلفين، أو قراءة مؤكدة من المعلم */
        star: { independentActivities: 2 },
        test: { total: 8, mix: { hear: 2, build: 2, decode: 2, read: 2 }, passAuto: 5, autoTotal: 6, maxStars: 1 }
    };

    root.WBK2_DATA = {
        FATHA: FATHA,
        TATWEEL: TATWEEL,
        SYLLABLES: SYLLABLES,
        CELLS: CELLS,
        GROUPS: GROUPS,
        FAMILIES: FAMILIES,
        STAGES: STAGES,
        CONFIG: CONFIG,
        /* ملفات الصوت المعتمدة فقط — يستعملها service-worker.js للتخزين المسبق */
        approvedAudioFiles: function () {
            return SYLLABLES.filter(function (s) { return s.approved && s.audio; }).map(function (s) { return s.audio; });
        }
    };
})(typeof self !== "undefined" ? self : window);
