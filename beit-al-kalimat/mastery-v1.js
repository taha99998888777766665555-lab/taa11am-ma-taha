/* =========================================================================
   mastery-v1.js — تصنيفات المساعدة ومعيار الإتقان المرن (dev/mastery-v1)
   قراءة فقط للبيانات التي تسجّلها الصفحة؛ لا تولّد صوتًا ولا تمسّ أي أصل.
   مبادئ:
   - أربعة أبعاد منفصلة لكل محاولة: صحة الإجابة، نوع المساعدة (أكثر من نوع
     في المحاولة الواحدة)، مستوى الاستقلالية ٠-٤، وعدم الاستجابة.
   - لا ترتيب جامد لأنواع المساعدة: الترتيب هنا للعرض فقط، والمعلم يخصص
     المقبول منها في المعيار.
   - معيار الإتقان افتراضي: ٨٠٪ على ٣ جلسات متتالية بأداء مستقل، وكل جزء
     منه قابل للتعديل لكل طالب/مهارة.
   - التمييز بين إتقان مستقل (بلا مساعدة) وتحقق بمساعدة (بلغ العتبة لكن
     بمساعدة مقبولة) — لا يُخلطان في تقرير واحد.
   ========================================================================= */
(function (root) {
    'use strict';

    var ASSIST = ['ind', 'verbal', 'gesture', 'point', 'partial', 'full'];
    var LABELS = {
        ind: 'مستقل', verbal: 'لفظية', gesture: 'إيمائية',
        point: 'إشارية', partial: 'جزئية', full: 'كلية'
    };

    var DEFAULT_CRITERIA = {
        pct: 80,              /* نسبة الأداء المطلوبة في الجلسة */
        sessions: 3,          /* عدد الجلسات المتتالية */
        independent: true,    /* هل يُشترط أداء مستقل */
        minAttempts: 5,       /* أقل عدد محاولات محسوبة في الجلسة */
        acceptedHelp: ['ind'],/* أنواع المساعدة المقبولة داخل المعيار */
        retention: false,     /* اشتراط الاحتفاظ بعد فترة */
        generalization: false /* اشتراط التعميم على سياق آخر */
    };

    function normAssist(list) {
        var out = [];
        (list && list.length ? list : ['ind']).forEach(function (t) {
            if (ASSIST.indexOf(t) >= 0 && out.indexOf(t) < 0) out.push(t);
        });
        return out.length ? out : ['ind'];
    }

    function isIndependent(a) {
        return a.assist.length === 1 && a.assist[0] === 'ind' && (a.indep | 0) === 0 && !a.nr;
    }

    function makeStore() {
        return { attempts: [], criteria: {} };
    }

    /* تسجيل محاولة: كل حدث يحمل أبعاده الأربعة صريحة */
    function log(store, rec) {
        var a = {
            id: String(rec.id || ''),
            skill: rec.skill == null ? null : String(rec.skill),
            session: rec.session == null ? null : String(rec.session),
            t: rec.t || 0,
            ok: rec.ok === true,
            nr: rec.nr === true,
            assist: normAssist(rec.assist),
            indep: Math.max(0, Math.min(4, rec.indep | 0))
        };
        store.attempts.push(a);
        return a;
    }

    function criteriaFor(store, opts) {
        var base = {}, k;
        for (k in DEFAULT_CRITERIA) if (DEFAULT_CRITERIA.hasOwnProperty(k)) base[k] = DEFAULT_CRITERIA[k];
        for (k in (store.criteria || {})) if (store.criteria.hasOwnProperty(k)) base[k] = store.criteria[k];
        for (k in (opts || {})) if (opts.hasOwnProperty(k)) base[k] = opts[k];
        base.pct = Math.max(0, Math.min(100, Number(base.pct) || 0));
        base.sessions = Math.max(1, parseInt(base.sessions, 10) || 1);
        base.minAttempts = Math.max(1, parseInt(base.minAttempts, 10) || 1);
        base.acceptedHelp = normAssist(base.acceptedHelp);
        base.independent = base.independent !== false;
        return base;
    }

    function filterAttempts(store, filter) {
        filter = filter || {};
        return store.attempts.filter(function (a) {
            if (filter.skill != null && a.skill !== String(filter.skill)) return false;
            if (filter.id != null && a.id !== String(filter.id)) return false;
            return true;
        });
    }

    /* يجمع المحاولات بالجلسة بترتيب الظهور */
    function bySession(attempts) {
        var order = [], map = {};
        attempts.forEach(function (a) {
            var key = a.session == null ? '∅' : a.session;
            if (!map[key]) { map[key] = []; order.push(key); }
            map[key].push(a);
        });
        return order.map(function (k) { return { session: k, attempts: map[k] }; });
    }

    function sessionScore(attempts, c) {
        var scored = attempts.filter(function (a) { return !a.nr; });
        var correct = scored.filter(function (a) {
            if (!a.ok) return false;
            var independent = isIndependent(a);
            if (c.independent) return independent;
            var helpOk = a.assist.every(function (t) { return c.acceptedHelp.indexOf(t) >= 0; });
            return independent || helpOk;
        });
        var pct = scored.length ? Math.round(correct.length / scored.length * 100) : 0;
        return {
            scored: scored.length,
            correct: correct.length,
            pct: pct,
            meets: scored.length >= c.minAttempts && pct >= c.pct
        };
    }

    function evaluate(store, filter, opts) {
        var c = criteriaFor(store, opts);
        var attempts = filterAttempts(store, filter);
        var sessions = bySession(attempts).map(function (s) {
            var sc = sessionScore(s.attempts, c);
            return { session: s.session, attempts: s.attempts.length, scored: sc.scored, correct: sc.correct, pct: sc.pct, meets: sc.meets };
        });
        /* الجلسات المتتالية المؤهلة من الأحدث إلى الأقدم */
        var streak = 0;
        for (var i = sessions.length - 1; i >= 0; i--) {
            if (!sessions[i].meets) break;
            streak++;
        }
        var verdict = streak >= c.sessions ? (c.independent ? 'independent' : 'assisted') : 'none';

        /* تحقق بمساعدة: هل يبلغ العتبة لو قُبلت المساعدات المقبولة؟ */
        /* التشخيص: هل يبلغ العتبة لو قُبلت كل أنواع المساعدة؟ */
        var alt = criteriaFor(store, Object.assign({}, opts || {}, { independent: false, acceptedHelp: ASSIST.slice() }));
        var altStreak = 0;
        var altSessions = bySession(attempts).map(function (s) { return sessionScore(s.attempts, alt); });
        for (var j = altSessions.length - 1; j >= 0; j--) {
            if (!altSessions[j].meets) break;
            altStreak++;
        }
        var assistedQualifies = altStreak >= alt.sessions;

        return {
            criteria: c,
            sessions: sessions,
            streak: streak,
            verdict: verdict,
            assistedQualifies: assistedQualifies,
            label: verdict === 'independent' ? 'إتقان مستقل'
                : (verdict === 'assisted' ? 'تحقق بمساعدة'
                    : (assistedQualifies ? 'يبلغ العتبة بمساعدة فقط' : 'لم يبلغ العتبة')),
            retentionMet: c.retention ? false : null,
            generalizationMet: c.generalization ? false : null
        };
    }

    /* تقرير قبل/بعد على مجموعة اصطناعية: القاعدة القديمة (نجاحان مستقلان) مقابل المرن */
    function compare(store, filter, opts) {
        var attempts = filterAttempts(store, filter);
        var oldInd = attempts.filter(function (a) { return a.ok && isIndependent(a); }).length;
        var oldMastery = oldInd >= 2;
        var now = evaluate(store, filter, opts);
        return {
            old: { independentSuccesses: oldInd, mastery: oldMastery },
            next: { verdict: now.verdict, label: now.label, streak: now.streak, pctPerSession: now.sessions.map(function (s) { return s.pct; }) },
            changed: oldMastery !== (now.verdict === 'independent')
        };
    }

    /* ---------- الاحتفاظ والتعميم (dev/mastery-v1 §17) ----------
       يعمل على أحداث سجل المحاولات (eventlog-idb) قراءةً فقط.
       كل حدث: { ts, skill, act, ok, assist[], indep, nr }.
       - الاحتفاظ: هل بلغ المعيار في جلسة، ثم بلغه مرة أخرى بعد مدة ≥ retentionDays؟
       - التعميم: هل ظهر نفس الأداء المستقل في نشاط آخر (act مختلف) بعد بلوغ المعيار؟
       يعيد null لكل حقل لا تتوفر له بيانات كافية، ولا يخمّن. */
    function retentionGeneralization(events, opts) {
        opts = opts || {};
        var c = criteriaFor(opts.store || { attempts: [], criteria: opts.criteria || {} }, opts.criteria || {});
        var days = Math.max(0, Number(opts.retentionDays == null ? 14 : opts.retentionDays));
        var list = (events || []).filter(function (e) { return e && e.skill != null; }).slice();
        list.sort(function (a, b) { return (a.ts || 0) - (b.ts || 0); });

        var bySkill = {};
        list.forEach(function (e) {
            var k = String(e.skill);
            (bySkill[k] = bySkill[k] || []).push(e);
        });

        var out = {};
        Object.keys(bySkill).forEach(function (skill) {
            var evs = bySkill[skill];
            var store = { attempts: [], criteria: opts.criteria || {} };
            evs.forEach(function (e) {
                log(store, {
                    id: e.id || 'e', skill: skill, session: e.session != null ? e.session : (e.ts || 0),
                    t: e.ts || 0, ok: !!e.ok, nr: !!e.nr,
                    assist: e.assist, indep: e.indep
                });
            });
            var res = evaluate(store, {}, opts.criteria || {});
            if (!res.sessions.length) { out[skill] = { retention: null, generalization: null }; return; }

            /* الجلسة التي بلغ فيها المعيار (أول جلسة تُكمل التتابع) */
            var meetIdx = -1, run = 0;
            for (var i = 0; i < res.sessions.length; i++) {
                if (res.sessions[i].meets) { run++; if (run >= res.criteria.sessions) { meetIdx = i; break; } }
                else run = 0;
            }
            if (meetIdx < 0) { out[skill] = { retention: null, generalization: null }; return; }
            var meetSession = res.sessions[meetIdx].session;
            var meetAt = null;
            evs.forEach(function (e) { if (String(e.session != null ? e.session : (e.ts || 0)) === String(meetSession)) meetAt = Math.max(meetAt || 0, e.ts || 0); });
            if (!meetAt) { out[skill] = { retention: null, generalization: null }; return; }

            /* الاحتفاظ: جلسة لاحقة بعد المدة، بالمعيار نفسه */
            var laterSessions = res.sessions.slice(meetIdx + 1).filter(function (s) {
                var firstTs = null;
                evs.forEach(function (e) { if (String(e.session != null ? e.session : (e.ts || 0)) === String(s.session)) { if (firstTs === null || (e.ts || 0) < firstTs) firstTs = e.ts || 0; } });
                s._firstTs = firstTs;
                return firstTs != null && (firstTs - meetAt) >= days * 86400000;
            });
            var retention = laterSessions.length ? !!laterSessions.some(function (s) { return s.meets; }) : null;

            /* التعميم: نفس الأداء المستقل في نشاط مختلف بعد البلوغ */
            var actsAtMeet = {};
            evs.forEach(function (e) { if ((e.ts || 0) <= meetAt && e.act != null) actsAtMeet[String(e.act)] = 1; });
            var laterActs = {};
            evs.forEach(function (e) {
                if ((e.ts || 0) > meetAt && e.act != null && !actsAtMeet[String(e.act)] && e.ok && !e.nr
                    && (e.assist || ['ind']).length === 1 && (e.assist || ['ind'])[0] === 'ind' && (e.indep | 0) === 0) {
                    laterActs[String(e.act)] = 1;
                }
            });
            var generalization = Object.keys(laterActs).length ? true : (laterActs === null ? null : false);

            out[skill] = { retention: retention, generalization: generalization };
        });
        return out;
    }

    var api = {
        ASSIST: ASSIST, LABELS: LABELS, DEFAULT_CRITERIA: DEFAULT_CRITERIA,
        makeStore: makeStore, log: log, evaluate: evaluate, compare: compare,
        retentionGeneralization: retentionGeneralization,
        criteriaFor: criteriaFor, isIndependent: isIndependent, normAssist: normAssist
    };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (root) root.MasteryV1 = api;
})(typeof window !== 'undefined' ? window : null);
