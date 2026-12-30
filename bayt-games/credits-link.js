/* حقوق المصادر والتراخيص: رابط في تذييل شاشة مركز الألعاب، ورابط في شاشة بيانات المعلم.
   ملف مستقل: لا يمسّ hub.js ولا hub.css ولا مقاس المسرح. يظهر في شاشة المركز وحدها. */
(function () {
  var HREF = '../credits.html';
  var FOOT = 'credits-foot';
  var style = 'display:inline-flex;align-items:center;height:44px;padding:0 20px;border-radius:22px;'
    + 'border:2px solid #e8a21c;background:#fff7e0;color:#3a1d08;font:600 18px "Readex Pro",system-ui,sans-serif;'
    + 'text-decoration:none;box-shadow:0 3px 0 #b9760b';
  var teachStyle = 'display:inline-block;margin:10px 0;padding:10px 16px;border-radius:12px;border:3px solid #e8a21c;'
    + 'background:#fff7e0;color:#3a1d08;font:600 18px "Readex Pro",system-ui,sans-serif;text-decoration:none;align-self:flex-end';
  function home() {
    var view = document.getElementById('view');
    var sections = view && view.querySelector('.sections');
    var foot = view && view.querySelector('.' + FOOT);
    if (!sections) { if (foot) foot.remove(); return; }
    if (foot) return;
    var wrap = document.createElement('div');
    wrap.className = FOOT;
    wrap.setAttribute('style', 'position:absolute;left:0;right:0;bottom:64px;text-align:center;z-index:6');
    var a = document.createElement('a');
    a.href = HREF;
    a.textContent = 'حقوق المصادر والتراخيص';
    a.setAttribute('style', style);
    wrap.appendChild(a);
    view.appendChild(wrap);
  }
  function teacher() {
    var sec = document.getElementById('sData');
    var host = sec && (sec.closest('.mbox') || sec);
    if (!host || host.querySelector('.credits-teacher-link')) return;
    var a = document.createElement('a');
    a.href = HREF;
    a.className = 'credits-teacher-link';
    a.textContent = 'حقوق المصادر والتراخيص';
    a.setAttribute('style', teachStyle);
    host.insertBefore(a, host.firstChild);
  }
  function tick() { home(); teacher(); }
  try { new MutationObserver(tick).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  setInterval(tick, 700);
  tick();
})();
