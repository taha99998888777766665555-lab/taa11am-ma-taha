import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const M = require('../beit-al-kalimat/mastery-v1.js');

let pass = 0, fail = 0;
function ok(name, cond, extra) {
    if (cond) { pass++; console.log('  ✓', name); }
    else { fail++; console.log('  ✗', name, extra === undefined ? '' : JSON.stringify(extra)); }
}
function store(criteria) { const s = M.makeStore(); if (criteria) s.criteria = criteria; return s; }

console.log('mastery-v1 — unit tests');

/* 1. أربعة أبعاد منفصلة في كل محاولة */
{
    const s = store();
    const a = M.log(s, { id: 'S1-0', skill: '1', session: 'g1', ok: true, assist: ['verbal', 'gesture'], indep: 2 });
    ok('محاولة تحمل أبعادها الأربعة', a.ok === true && a.nr === false && a.assist.length === 2 && a.indep === 2, a);
    ok('أكثر من نوع مساعدة في المحاولة الواحدة يُقبل', a.assist.join(',') === 'verbal,gesture');
    ok('أنواع غير معروفة تُهمل', M.log(s, { id: 'x', assist: ['nonsense'] }).assist.join(',') === 'ind');
}

/* 2. صحة الإجابة مستقلة عن المساعدة */
{
    const s = store();
    M.log(s, { id: 'a', session: 'g1', ok: true, assist: ['partial'], indep: 1 });
    const r = M.evaluate(s, {}, { minAttempts: 1, sessions: 1, pct: 100 });
    ok('إجابة صحيحة بمساعدة لا تُعد إتقانًا مستقلًا', r.verdict === 'none', r.verdict);
    ok('لكنها تبلغ العتبة بمساعدة', r.assistedQualifies === true);
    ok('التسمية تميّز الحالة', r.label === 'يبلغ العتبة بمساعدة فقط', r.label);
}

/* 3. عدم الاستجابة لا يُحسب صحيحًا ولا خاطئًا */
{
    const s = store();
    M.log(s, { id: 'a', session: 'g1', ok: false, nr: true });
    M.log(s, { id: 'a', session: 'g1', ok: true, assist: ['ind'], indep: 0 });
    const r = M.evaluate(s, {}, { minAttempts: 1, sessions: 1, pct: 100 });
    ok('عدم الاستجابة مستبعد من النسبة', r.sessions[0].scored === 1 && r.sessions[0].pct === 100, r.sessions[0]);
    ok('والمحاولة المستقلة تُحقق الجلسة', r.verdict === 'independent');
}

/* 4. المعيار المرن: ٨٠٪ على ٣ جلسات متتالية */
{
    const s = store();
    const push = (session, okCount, total) => {
        for (let i = 0; i < total; i++) M.log(s, { id: 'a', session, ok: i < okCount, assist: ['ind'], indep: 0 });
    };
    push('g1', 4, 5); push('g2', 4, 5); push('g3', 4, 5);
    const r = M.evaluate(s, {});
    ok('٣ جلسات ٨٠٪ ⇒ إتقان مستقل', r.verdict === 'independent' && r.streak === 3, r.streak);
    push('g4', 3, 5); /* ٦٠٪ تكسر التتابع */
    const r2 = M.evaluate(s, {});
    ok('جلسة دون العتبة تكسر التتابع', r2.streak === 0 && r2.verdict === 'none', r2.streak);
}

/* 5. العتبة والجلسات والمحاولات قابلة للتعديل */
{
    const s = store({ pct: 60, sessions: 2, minAttempts: 3 });
    for (let i = 0; i < 5; i++) M.log(s, { id: 'a', session: 'g1', ok: i < 3, assist: ['ind'], indep: 0 });
    for (let i = 0; i < 5; i++) M.log(s, { id: 'a', session: 'g2', ok: i < 3, assist: ['ind'], indep: 0 });
    const r = M.evaluate(s, {});
    ok('معيار معدّل ٦٠٪/جلستان يُحقق الإتقان', r.verdict === 'independent', r);
}

/* 6. المساعدات المقبولة داخل المعيار */
{
    const s = store({ acceptedHelp: ['ind', 'verbal'], independent: false, sessions: 2, pct: 80, minAttempts: 5 });
    for (let i = 0; i < 5; i++) M.log(s, { id: 'a', session: 'g1', ok: true, assist: [i === 0 ? 'verbal' : 'ind'], indep: i === 0 ? 1 : 0 });
    for (let i = 0; i < 5; i++) M.log(s, { id: 'a', session: 'g2', ok: true, assist: ['ind'], indep: 0 });
    const r = M.evaluate(s, {});
    ok('مساعدة لفظية مقبولة تُحتسب داخل المعيار المعدّل', r.verdict === 'assisted', r.verdict);
}

/* 7. الفصل بين مهارتين */
{
    const s = store();
    for (let i = 0; i < 5; i++) M.log(s, { id: 'a', skill: '1', session: 'g1', ok: true, assist: ['ind'], indep: 0 });
    for (let i = 0; i < 5; i++) M.log(s, { id: 'b', skill: '2', session: 'g1', ok: false, assist: ['full'], indep: 4 });
    const r1 = M.evaluate(s, { skill: '1' }, { sessions: 1, minAttempts: 5, pct: 80 });
    const r2 = M.evaluate(s, { skill: '2' }, { sessions: 1, minAttempts: 5, pct: 80 });
    ok('المهارة ١ متقنة والمهارة ٢ لا', r1.verdict === 'independent' && r2.verdict === 'none');
}

/* 8. قبل/بعد: القاعدة القديمة مقابل المرن */
{
    const s = store();
    /* طالب نجح مرتين مستقلًا ثم انهارت نسبته في الجلسات الأخيرة */
    M.log(s, { id: 'a', session: 'g1', ok: true, assist: ['ind'], indep: 0 });
    M.log(s, { id: 'a', session: 'g1', ok: true, assist: ['ind'], indep: 0 });
    for (let i = 0; i < 5; i++) M.log(s, { id: 'a', session: 'g2', ok: false, assist: ['full'], indep: 4 });
    const c = M.compare(s, {}, { sessions: 3, minAttempts: 1, pct: 80 });
    ok('القاعدة القديمة تمنح الإتقان', c.old.mastery === true, c.old);
    ok('المرن لا يمنحه', c.next.verdict === 'none', c.next);
    ok('ويُعلن التغيّر', c.changed === true);
}


/* 9. الاحتفاظ والتعميم من أحداث السجل (قراءة فقط) */
{
    const DAY = 86400000;
    const t0 = 1000000;
    const mk = (ts, ok, act, extra) => Object.assign({ ts, skill: '1', act, ok, assist: ['ind'], indep: 0, session: 'g' + Math.floor((ts - t0) / DAY) }, extra || {});
    const crit = { pct: 80, sessions: 2, minAttempts: 2 };

    ok('بلا أحداث ⇒ لا حكم', JSON.stringify(M.retentionGeneralization([], { criteria: crit })) === '{}');

    /* بلوغ ثم جلسة بعد ٢٠ يومًا تحقق المعيار */
    let evs = [
        mk(t0, true, 'read'), mk(t0 + 1000, true, 'read'),
        mk(t0 + DAY, true, 'read'), mk(t0 + DAY + 1000, true, 'read'),
        mk(t0 + 20 * DAY, true, 'read'), mk(t0 + 20 * DAY + 1000, true, 'read'),
    ];
    let r = M.retentionGeneralization(evs, { criteria: crit, retentionDays: 14 });
    ok('احتفاظ محقق بعد المدة', r['1'].retention === true, r['1']);

    /* جلسة لاحقة بعد المدة لكنها لا تحقق المعيار */
    evs = [
        mk(t0, true, 'read'), mk(t0 + 1000, true, 'read'),
        mk(t0 + DAY, true, 'read'), mk(t0 + DAY + 1000, true, 'read'),
        mk(t0 + 20 * DAY, false, 'read'), mk(t0 + 20 * DAY + 1000, false, 'read'),
    ];
    r = M.retentionGeneralization(evs, { criteria: crit, retentionDays: 14 });
    ok('احتفاظ غير محقق', r['1'].retention === false, r['1']);

    /* لا جلسة بعد المدة ⇒ لا حكم */
    evs = [
        mk(t0, true, 'read'), mk(t0 + 1000, true, 'read'),
        mk(t0 + DAY, true, 'read'), mk(t0 + DAY + 1000, true, 'read'),
        mk(t0 + 2 * DAY, true, 'read'), mk(t0 + 2 * DAY + 1000, true, 'read'),
    ];
    r = M.retentionGeneralization(evs, { criteria: crit, retentionDays: 14 });
    ok('لا بيانات كافية للاحتفاظ ⇒ null', r['1'].retention === null, r['1']);

    /* التعميم: نجاح مستقل في نشاط جديد بعد البلوغ */
    evs = [
        mk(t0, true, 'read'), mk(t0 + 1000, true, 'read'),
        mk(t0 + DAY, true, 'read'), mk(t0 + DAY + 1000, true, 'read'),
        mk(t0 + 2 * DAY, true, 'choose'),
    ];
    r = M.retentionGeneralization(evs, { criteria: crit });
    ok('تعميم محقق في نشاط آخر', r['1'].generalization === true, r['1']);

    /* نفس النشاط فقط ⇒ لا تعميم */
    evs = [
        mk(t0, true, 'read'), mk(t0 + 1000, true, 'read'),
        mk(t0 + DAY, true, 'read'), mk(t0 + DAY + 1000, true, 'read'),
        mk(t0 + 2 * DAY, true, 'read'),
    ];
    r = M.retentionGeneralization(evs, { criteria: crit });
    ok('بلا نشاط مختلف ⇒ تعميم غير محقق', r['1'].generalization === false, r['1']);

    /* التعميم بمساعدة لا يُحتسب */
    evs = [
        mk(t0, true, 'read'), mk(t0 + 1000, true, 'read'),
        mk(t0 + DAY, true, 'read'), mk(t0 + DAY + 1000, true, 'read'),
        mk(t0 + 2 * DAY, true, 'build', { assist: ['partial'], indep: 2 }),
    ];
    r = M.retentionGeneralization(evs, { criteria: crit });
    ok('نجاح بمساعدة في نشاط جديد لا يُعد تعميمًا', r['1'].generalization === false, r['1']);
}


/* 10. مدخلات فارغة ومعيار مشوّه: لا انفجار ولا حكم مخترع */
{
    const s = store();
    const r = M.evaluate(s, {});
    ok('سجل فارغ ⇒ لا حكم ولا جلسات', r.verdict === 'none' && r.sessions.length === 0 && r.streak === 0, r);
    ok('التسمية صريحة لا صفر مخترع', r.label === 'لم يبلغ العتبة', r.label);

    const c = M.criteriaFor({ attempts: [], criteria: { pct: 150, sessions: 0, minAttempts: 0 } }, {});
    ok('pct تُقصّ إلى ١٠٠', c.pct === 100, c.pct);
    ok('sessions لا تقل عن ١', c.sessions === 1, c.sessions);
    ok('minAttempts لا يقل عن ١', c.minAttempts === 1, c.minAttempts);
    ok('acceptedHelp الافتراضي مستقل فقط', c.acceptedHelp.join(',') === 'ind', c.acceptedHelp);

    ok('الاحتفاظ بلا أحداث ⇒ كائن فارغ لا حكم', JSON.stringify(M.retentionGeneralization([], {})) === '{}');

    const bad = M.log(s, { id: 'x', assist: ['nonsense', 'ind', 'ind'], indep: 99 });
    ok('indep يُقيَّد ٠..٤', bad.indep === 4, bad.indep);
    ok('المساعدات المكررة تُطوى والمجهولة تُهمل', bad.assist.join(',') === 'ind', bad.assist);
}

/* 11. عتبة المحاولات: جلسة صغيرة لا تُحقق المعيار ولا تُعامَل كبلوغ */
{
    const s = store();
    for (let i = 0; i < 2; i++) M.log(s, { id: 'a', session: 'g1', ok: true, assist: ['ind'], indep: 0 });
    const r = M.evaluate(s, {}, { sessions: 1, minAttempts: 5, pct: 80 });
    ok('جلستان صحيحتان من أصل اثنتين لا تبلغان مع minAttempts=5',
        r.sessions[0].pct === 100 && r.sessions[0].meets === false && r.verdict === 'none', r.sessions[0]);
    ok('ولا تُعلن بلوغًا بمساعدة', r.assistedQualifies === false);

    /* جلسة كاملة مؤهلة ثم جلسة صغيرة: السلوك الحالي أن الصغيرة تكسر التتابع */
    const s2 = store();
    for (let i = 0; i < 5; i++) M.log(s2, { id: 'a', session: 'g1', ok: true, assist: ['ind'], indep: 0 });
    M.log(s2, { id: 'a', session: 'g2', ok: true, assist: ['ind'], indep: 0 });
    const r2 = M.evaluate(s2, {}, { sessions: 2, minAttempts: 5, pct: 80 });
    ok('الجلسة المؤهلة الأولى تُسجَّل مؤهلة', r2.sessions[0].meets === true, r2.sessions[0]);
    ok('والجلسة الصغيرة لا تُحقق', r2.sessions[1].meets === false, r2.sessions[1]);
    /* سؤال مفتوح للمالك، مثبَّت هنا بالسلوك الحالي لا كحكم تربوي:
       هل تكسر الجلسة الصغيرة التتابع، أم تُتجاهل وتُترك للجلسة المؤهلة السابقة؟ */
    ok('السلوك الحالي: الجلسة الصغيرة تكسر التتابع (سؤال مفتوح للمالك)',
        r2.streak === 0 && r2.verdict === 'none', { streak: r2.streak, verdict: r2.verdict });
}

/* 12. عدم الاستجابة: مستبعدة من النسبة، غير مانحة، ولا تكفي وحدها */
{
    const s = store();
    for (let i = 0; i < 5; i++) M.log(s, { id: 'a', session: 'g1', ok: false, nr: true });
    const r = M.evaluate(s, {}, { sessions: 1, minAttempts: 1, pct: 80 });
    ok('جلسة كلها عدم استجابة ⇒ صفر محاولة محسوبة', r.sessions[0].scored === 0, r.sessions[0]);
    ok('ولا تبلغ المعيار', r.sessions[0].meets === false && r.verdict === 'none');

    const s2 = store();
    for (let i = 0; i < 5; i++) M.log(s2, { id: 'a', session: 'g1', ok: false, nr: true });
    const c2 = M.compare(s2, {}, { sessions: 1, minAttempts: 1, pct: 80 });
    ok('القاعدة القديمة لا تمنح الإتقان بعدم الاستجابة', c2.old.mastery === false && c2.old.independentSuccesses === 0, c2.old);

    /* أربع صحيحة مستقلة + واحدة عدم استجابة، وminAttempts=5 */
    const s3 = store();
    for (let i = 0; i < 4; i++) M.log(s3, { id: 'a', session: 'g1', ok: true, assist: ['ind'], indep: 0 });
    M.log(s3, { id: 'a', session: 'g1', ok: false, nr: true });
    const r3 = M.evaluate(s3, {}, { sessions: 1, minAttempts: 5, pct: 80 });
    ok('عدم الاستجابة لا تُحتسب في المقام', r3.sessions[0].scored === 4 && r3.sessions[0].pct === 100, r3.sessions[0]);
    ok('ولا تُحتسب في minAttempts ⇒ الجلسة لا تُحقق (سلوك حالي معلن)',
        r3.sessions[0].meets === false && r3.verdict === 'none', r3.sessions[0]);
}

/* ===================== ١٣ — الافتراضيات مثبّتة =====================
   الثغرة التي كشفتها طفرة: المصفوفة كانت تمرّر CRITERIA صريحة، فتغيير
   DEFAULT_CRITERIA (pct 80→50، sessions 3→1) لم يُفشل أي اختبار. الاختبارات
   هنا تقيس الافتراضي نفسه: قيمةً صريحةً وسلوكًا.
   ملاحظة حدّ: هذا يثبت أن الافتراضي هو ٨٠/٣/٥ لا أن ٨٠/٣/٥ معيار صحيح تربويًا. */
{
    const d = M.evaluate(store(), {}).criteria;
    ok('الافتراضي pct = 80', d.pct === 80, d.pct);
    ok('الافتراضي sessions = 3', d.sessions === 3, d.sessions);
    ok('الافتراضي minAttempts = 5', d.minAttempts === 5, d.minAttempts);
    ok('الافتراضي independent = true', d.independent === true, d.independent);
    ok('الافتراضي acceptedHelp = [ind] فقط', JSON.stringify(d.acceptedHelp) === '["ind"]', d.acceptedHelp);

    const full = (nSessions, perSession, correctPer) => {
        const s = store();
        for (let g = 1; g <= nSessions; g++) {
            for (let i = 0; i < correctPer; i++) M.log(s, { id: 'a', session: 'g' + g, ok: true, assist: ['ind'], indep: 0 });
            for (let i = correctPer; i < perSession; i++) M.log(s, { id: 'a', session: 'g' + g, ok: false, assist: ['ind'], indep: 0 });
        }
        return s;
    };
    ok('ثلاث جلسات كاملة بالافتراضي ⇒ إتقان مستقل',
        M.evaluate(full(3, 5, 5), {}).verdict === 'independent');
    ok('جلستان فقط لا تبلغان الافتراضي (يفشل لو صار sessions=1)',
        M.evaluate(full(2, 5, 5), {}).verdict === 'none');
    ok('ثلاث جلسات ٦٠٪ لا تبلغ الافتراضي (يفشل لو صار pct=50)',
        M.evaluate(full(3, 5, 3), {}).verdict === 'none');
    ok('أربع محاولات في الجلسة لا تبلغ الافتراضي (يفشل لو صار minAttempts=1)',
        M.evaluate(full(3, 4, 4), {}).verdict === 'none');
    ok('جلسات بمساعدة لا تُعلن إتقانًا مستقلًا بالافتراضي',
        M.evaluate((() => { const s = store(); for (let g = 1; g <= 3; g++) for (let i = 0; i < 5; i++) M.log(s, { id: 'a', session: 'g' + g, ok: true, assist: ['verbal'], indep: 0 }); return s; })(), {}).verdict === 'none');
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
