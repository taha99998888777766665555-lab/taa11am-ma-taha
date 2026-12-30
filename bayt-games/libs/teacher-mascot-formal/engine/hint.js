/*!
 * TeacherMascotHint: hint behaviour for the official teacher.
 * After `threshold` (default 2) CONSECUTIVE wrong answers the teacher walks to the correct answer and points at it.
 * A correct answer resets the count. After a hint the count restarts (the hint is not repeated on the very next wrong answer).
 * Usage: var hint = TeacherMascotHint.create({ mascot: m, getCorrect: function(){ return correctEl }, onHint: fn });
 *        on every answer: hint.report(isCorrect)  // returns a Promise when a hint is triggered, else null
 * It never reveals the answer unless the threshold is reached, and it does nothing while `hint.enabled` is false (teacher panel switch).
 */
(function (root, factory) { if (typeof module === 'object' && module.exports) module.exports = factory(); else root.TeacherMascotHint = factory(); })(typeof self !== 'undefined' ? self : this, function () {
  // Optional visual helpers, attached to the answer element itself (never over its content): outline glow and a small arrow above it.
  function decorate(el, st) {
    var made = [];
    try {
      if (st.glow) { el.style.boxShadow = '0 0 0 4px rgba(255,214,64,.95), 0 0 24px 8px rgba(255,214,64,.7)'; made.push(function () { el.style.boxShadow = ''; }); }
      if (st.arrow && el.ownerDocument) {
        var d = el.ownerDocument, r = el.getBoundingClientRect(), a = d.createElement('div');
        a.textContent = '\u25BC'; a.setAttribute('aria-hidden', 'true');
        a.style.cssText = 'position:fixed;z-index:9999;pointer-events:none;font-size:28px;color:#ffd640;text-shadow:0 2px 4px #000;transform:translateX(-50%);left:' + (r.left + r.width / 2) + 'px;top:' + (r.top - 34) + 'px';
        d.body.appendChild(a); made.push(function () { a.remove(); });
      }
    } catch (e) {}
    return function () { made.forEach(function (f) { f(); }); };
  }
  // Narrow stages (phones): the full-size teacher can stand in front of the answer tiles. Shrink the teacher smoothly until its head is
  // below the answer tile (never below 55% of its size), and restore the size after the hint.
  function topOfFigure(m) {
    m.draw(); var cv = m.canvas, w = cv.width, hh = cv.height, d = m.ctx.getImageData(0, 0, w, hh).data;
    for (var y = 0; y < hh; y += 2) for (var x = 0; x < w; x += 3) if (d[(y * w + x) * 4 + 3] > 40) return y / m.dpr;
    return hh / m.dpr;
  }
  function tween(m, to, ms) {
    var from = m.height, t0 = Date.now();
    return new Promise(function (res) {
      (function step() { var k = Math.min(1, (Date.now() - t0) / (ms / (m.speed || 1))); m.setScale(from + (to - from) * k); if (k < 1) setTimeout(step, 16); else res(); })();
    });
  }
  function fitBelow(m, el) {
    if (m.cssW >= 520) return Promise.resolve(m.height);
    var orig = m.height, rc = el.getBoundingClientRect(), cr = m.container.getBoundingClientRect(), tileBottom = rc.bottom - cr.top;
    var h = orig, top = topOfFigure(m);
    for (var i = 0; i < 12 && top < tileBottom + 10 && h > orig * 0.55; i++) { h = Math.max(orig * 0.55, h * 0.92); m.setScale(h); top = topOfFigure(m); }
    m.setScale(orig); // measured; now animate to the fitted size
    return h < orig ? tween(m, h, 300).then(function () { return orig; }) : Promise.resolve(orig);
  }
  function create(o) {
    var st = { wrong: 0, hints: 0, enabled: true, assessment: false, arrow: !!o.arrow, glow: !!o.glow, busy: false, hintedPending: false, threshold: o.threshold || 2, log: [] };
    var api = {
      state: st,
      get enabled() { return st.enabled; }, set enabled(v) { st.enabled = !!v; },
      reset: function () { st.wrong = 0; st.hintedPending = false; },
      // Teacher settings: assessment mode turns hints off completely; arrow and glow are optional helpers (default off).
      get assessment() { return st.assessment; }, set assessment(v) { st.assessment = !!v; },
      get arrow() { return st.arrow; }, set arrow(v) { st.arrow = !!v; },
      get glow() { return st.glow; }, set glow(v) { st.glow = !!v; },
      // Call when the child answers: true if this answer came after a hint, so the app records it as "answered with help" (separate from unaided answers).
      consumeHinted: function () { var h = st.hintedPending; st.hintedPending = false; return h; },
      report: function (isCorrect) {
        if (st.busy) return null;
        if (isCorrect) { st.wrong = 0; return null; }
        st.wrong++;
        if (!st.enabled || st.assessment || st.wrong < st.threshold) return null;
        var el = o.getCorrect && o.getCorrect(); if (!el) return null;
        st.wrong = 0; st.hints++; st.busy = true; st.hintedPending = true; st.log.push({ at: Date.now(), el: el });
        var deco = decorate(el, st);
        var m = o.mascot, home = m.pos.x;
        if (o.onHint) o.onHint(el); // the hint only points; it never selects the answer for the child
        m.setExpression('encourage');
        var origH = m.height;
        return fitBelow(m, el).then(function () { return m.pointAt(el, { approach: true, avoidCover: true }); }).then(function () {
          return new Promise(function (r) { setTimeout(r, (o.holdMs || 1800) / m.speed); });
        }).then(function () { deco(); m.setExpression(null); return o.returnHome === false ? null : m.moveTo(home); })
          .then(function (r) { return m.height !== origH ? tween(m, origH, 300).then(function () { return r; }) : r; })
          .then(function () { st.busy = false; return { hinted: el }; }, function (e) { st.busy = false; throw e; });
      }
    };
    return api;
  }
  return { create: create };
});
