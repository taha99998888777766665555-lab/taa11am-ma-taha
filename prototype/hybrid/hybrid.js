/* =========================================================
   hybrid.js — منطق النموذج الهجين
   - يربط أقسامًا موجودة فعلًا في التطبيق عبر showScreen داخل إطار
     من نفس الأصل. لا زر وهمي واحد.
   - ثلاثة اتجاهات عرض (عالم / بطاقات / هجين) على نفس المحتوى.
   - واجهة معلم/ولي أمر تقرأ عدّادات الطالب الحقيقية من تخزين الجهاز.
   - وضع هادئ، ولوحة خيارات (ألوان/حواف/تركيز/هدف لمس) تُعاين قبل التثبيت.
   ========================================================= */
(function () {
  "use strict";

  /* ---------- المحتوى: أقسام حقيقية فقط ---------- */
  var ZONES = [
    { id: "arabic", label: "اللغة العربية", ic: "ic-words", tint: "#e3f2fd", cards: [
      { screen: "baytGamesSection", t: "بيت الحروف", s: "ألعاب الحروف والاستكشاف", ic: "ic-letters" },
      { screen: "words", t: "الكلمات", s: "الدروس ٢ و٣ و٤", ic: "ic-words" },
      { screen: "writing", t: "الكتابة", s: "تتبّع الحروف", ic: "ic-writing" }
    ]},
    { id: "math", label: "الرياضيات", ic: "ic-numbers", tint: "#fff8e1", cards: [
      { screen: "numbers", t: "الأرقام", s: "العدّ والمقارنة", ic: "ic-numbers" },
      { screen: "addition", t: "الجمع", s: "أبطال الجمع", ic: "ic-plus" },
      { screen: "subtraction", t: "الطرح", s: "قصص الطرح", ic: "ic-minus" }
    ]},
    { id: "deen", label: "التربية الإسلامية", ic: "ic-mosque", tint: "#e8f5e9", cards: [
      { screen: "quran", t: "القرآن الكريم", s: "السور والاستماع", ic: "ic-quran" },
      { screen: "hadith", t: "الحديث الشريف", s: "أحاديث مختارة", ic: "ic-mosque" },
      { screen: "duas", t: "الأدعية", s: "أدعية اليوم", ic: "ic-duas" }
    ]},
    { id: "play", label: "الأنشطة", ic: "ic-games", tint: "#f3e5f5", cards: [
      { screen: "games", t: "الألعاب التعليمية", s: "كل الألعاب", ic: "ic-games" },
      { screen: "rewards", t: "مكافآتي", s: "النجوم والشهادات", ic: "ic-trophy" },
      { screen: "dailyQuest", t: "مهمة اليوم", s: "ثلاث مهام", ic: "ic-calendar" }
    ]},
    { id: "me", label: "أنا", ic: "ic-user", tint: "#eceff1", cards: [
      { screen: "profile", t: "ملفي الشخصي", s: "الاسم والصورة", ic: "ic-user" },
      { screen: "teacher", t: "المعلم وولي الأمر", s: "المتابعة والتقارير", ic: "ic-teacher" },
      { screen: "settings", t: "الإعدادات", s: "الصوت والمساعدات", ic: "ic-gear" }
    ]}
  ];

  var $ = function (id) { return document.getElementById(id); };
  function icon(name, cls) {
    return '<svg class="hx-ic ' + (cls || "") + '" aria-hidden="true" focusable="false"><use href="#' + name + '"/></svg>';
  }
  var body = document.body;

  /* ---------- تخزين محلي للنموذج فقط (لا يمس مفاتيح التطبيق) ---------- */
  var PREF_KEY = "ta_hybrid_prefs_v1";
  var prefs = { pal: "current", rad: "18", foc: "ring", tap: "48", dir: "hybrid", calm: false, mode: "child" };
  try {
    var saved = JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
    Object.keys(saved).forEach(function (k) { if (k in prefs) prefs[k] = saved[k]; });
  } catch (e) { /* لا شيء */ }
  function save() { try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {} }

  /* ---------- قراءة بيانات الطالب الحقيقية ---------- */
  function num(key) {
    var v = localStorage.getItem(key);
    return v === null || v === "" ? null : Number(v);
  }
  function student() {
    return {
      name: localStorage.getItem("taha_child_name") || "",
      avatar: localStorage.getItem("taha_child_avatar") || "",
      stars: num("taha_app_stars"),
      level: num("taha_app_level")
    };
  }
  function ar(n) {
    if (n === null || isNaN(n)) return "—";
    return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[+d]; });
  }

  /* ---------- بناء واجهة الطفل ---------- */
  function buildWorld() {
    var rail = $("hxWorld");
    rail.innerHTML = "";
    ZONES.forEach(function (z) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "hx-zone-chip";
      b.dataset.zone = z.id;
      b.innerHTML = icon(z.ic, "hx-zone-ic") + "<span>" + z.label + "</span>";
      b.addEventListener("click", function () {
        var g = document.getElementById("zone-" + z.id);
        if (g) g.scrollIntoView({ behavior: body.classList.contains("calm") ? "auto" : "smooth", block: "start" });
        document.querySelectorAll(".hx-zone-chip").forEach(function (c) { c.classList.toggle("is-on", c === b); });
      });
      rail.appendChild(b);
    });
  }

  function cardEl(card, zone) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "hx-card";
    b.dataset.screen = card.screen;
    b.dataset.zone = zone.id;
    b.setAttribute("aria-label", card.t + " — " + card.s);
    b.innerHTML =
      icon(card.ic, "hx-card-ic") +
      '<span class="hx-card-t">' + card.t + "</span>" +
      '<span class="hx-card-s">' + card.s + "</span>";
    b.addEventListener("click", function () { openScreen(card.screen, card.t); });
    return b;
  }

  function buildCards() {
    var host = $("hxZones");
    host.innerHTML = "";
    ZONES.forEach(function (z) {
      var g = document.createElement("section");
      g.className = "hx-group";
      g.id = "zone-" + z.id;
      g.innerHTML = '<div class="hx-group-head"><h2>' + icon(z.ic, "hx-h-ic") + " " + z.label +
        '</h2><span>' + ar(z.cards.length) + " أقسام</span></div>";
      var wrap = document.createElement("div");
      wrap.className = "hx-cards";
      z.cards.forEach(function (c) { wrap.appendChild(cardEl(c, z)); });
      g.appendChild(wrap);
      host.appendChild(g);
    });
  }

  /* ---------- اتجاه «عالم»: محطات كبيرة ---------- */
  function buildWorldStations() {
    var host = $("hxZones");
    host.innerHTML = "";
    var map = document.createElement("div");
    map.className = "hx-map";
    ZONES.forEach(function (z, i) {
      var st = document.createElement("button");
      st.type = "button";
      st.className = "hx-station";
      st.dataset.zone = z.id;
      st.style.setProperty("--tint", z.tint);
      st.setAttribute("aria-label", z.label + " — " + z.cards.length + " أقسام");
      st.innerHTML = icon(z.ic, "hx-station-ic") + '<span class="hx-station-t">' + z.label + "</span>";
      st.addEventListener("click", function () { openZoneSheet(z); });
      map.appendChild(st);
      if (i < ZONES.length - 1) {
        var link = document.createElement("span");
        link.className = "hx-path";
        link.setAttribute("aria-hidden", "true");
        map.appendChild(link);
      }
    });
    host.appendChild(map);
    var hint = document.createElement("p");
    hint.className = "hx-map-hint";
    hint.textContent = "اختر منطقة لتظهر أقسامها. المحطات الخمس كلها أمامك.";
    host.appendChild(hint);
  }

  function openZoneSheet(z) {
    var sheet = document.createElement("div");
    sheet.className = "hx-sheet";
    sheet.setAttribute("role", "dialog");
    sheet.setAttribute("aria-modal", "true");
    sheet.setAttribute("aria-label", z.label);
    sheet.innerHTML = '<div class="hx-sheet-card"><h2>' + icon(z.ic, "hx-h-ic") + " " + z.label + "</h2>";
    var wrap = document.createElement("div");
    wrap.className = "hx-cards";
    z.cards.forEach(function (c) { wrap.appendChild(cardEl(c, z)); });
    sheet.querySelector(".hx-sheet-card").appendChild(wrap);
    var close = document.createElement("button");
    close.type = "button";
    close.className = "hx-btn hx-btn--solid";
    close.textContent = "إغلاق";
    close.addEventListener("click", function () { sheet.remove(); });
    sheet.querySelector(".hx-sheet-card").appendChild(close);
    sheet.addEventListener("click", function (e) { if (e.target === sheet) sheet.remove(); });
    document.body.appendChild(sheet);
    close.focus();
  }

  /* ---------- المسرح: شاشة التطبيق الحقيقية ---------- */
  var frame = $("hxFrame");
  var frameReady = false;
  var pending = null;
  var currentTarget = null;
  frame.addEventListener("load", function () {
    frameReady = true;
    var target = pending || currentTarget;
    pending = null;
    if (target && !$("hxStage").hidden) { applyScreen(target); }
  });

  function applyScreen(screenId) {
    try {
      var w = frame.contentWindow;
      if (typeof w.showScreen === "function") { w.showScreen(screenId); return true; }
    } catch (e) { /* إطار لم يجهز */ }
    return false;
  }

  function openScreen(screenId, title) {
    currentTarget = screenId;
    $("hxStageTitle").textContent = title || screenId;
    $("hxStage").hidden = false;
    $("hxStage").setAttribute("aria-hidden", "false");
    document.body.classList.add("hx-staged");
    /* الإطار قد يكون في منتصف تنقّل (عامل الخدمة يعيد التحميل مرة): نعيد المحاولة
       عند اكتمال التحميل بدل أن نكتفي بمحاولة واحدة */
    if (!applyScreen(screenId)) { pending = screenId; }
    $("hxBack").focus();
    if (body.classList.contains("calm") && frame.contentDocument) {
      try { frame.contentDocument.body.classList.add("calm-mode"); } catch (e) {}
    }
  }

  $("hxBack").addEventListener("click", function () {
    $("hxStage").hidden = true;
    $("hxStage").setAttribute("aria-hidden", "true");
    document.body.classList.remove("hx-staged");
    currentTarget = null;
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("hxStage").hidden) { $("hxBack").click(); }
  });

  /* ---------- واجهة المعلم ---------- */
  function buildStats() {
    var s = student();
    var rows = [
      ["النجوم", s.stars], ["المستوى", s.level],
      ["الحروف", num("taha_correct_letters")], ["الكلمات", num("taha_correct_words")],
      ["الأرقام", num("taha_correct_numbers")], ["الجمع", num("taha_correct_addition")],
      ["الطرح", num("taha_correct_subtraction")], ["أخطاء", num("taha_wrong_total")]
    ];
    var host = $("hxStats");
    host.innerHTML = "";
    rows.forEach(function (r) {
      var d = document.createElement("div");
      d.className = "hx-stat";
      var empty = r[1] === null || isNaN(r[1]);
      d.innerHTML = '<b' + (empty ? ' class="is-empty"' : "") + ">" + ar(r[1]) + "</b><span>" + r[0] + "</span>";
      host.appendChild(d);
    });
  }

  document.querySelectorAll(".hx-card--action").forEach(function (b) {
    b.addEventListener("click", function () { openScreen(b.dataset.screen, b.querySelector(".hx-card-t").textContent); });
  });

  /* ---------- المبدّل بين الواجهتين ---------- */
  function setMode(mode) {
    prefs.mode = mode; save();
    $("viewChild").hidden = mode !== "child";
    $("viewTeacher").hidden = mode !== "teacher";
    $("tabChild").classList.toggle("is-on", mode === "child");
    $("tabTeacher").classList.toggle("is-on", mode === "teacher");
    $("tabChild").setAttribute("aria-selected", String(mode === "child"));
    $("tabTeacher").setAttribute("aria-selected", String(mode === "teacher"));
    if (mode === "teacher") buildStats();
  }
  $("tabChild").addEventListener("click", function () { setMode("child"); });
  $("tabTeacher").addEventListener("click", function () { setMode("teacher"); });

  /* ---------- الاتجاه: عالم / بطاقات / هجين ---------- */
  function setDir(dir) {
    prefs.dir = dir; save();
    body.dataset.dir = dir;
    var rail = document.querySelector(".hx-world");
    if (rail) rail.hidden = dir !== "hybrid";
    if (dir === "world") buildWorldStations();
    else { buildCards(); if (dir === "hybrid") buildWorld(); }
    document.querySelectorAll('input[name="dir"]').forEach(function (i) { i.checked = i.value === dir; });
  }
  document.querySelectorAll('input[name="dir"]').forEach(function (i) {
    i.addEventListener("change", function () { setDir(i.value); });
  });

  /* ---------- الوضع الهادئ ---------- */
  function setCalm(on) {
    prefs.calm = on; save();
    body.classList.toggle("calm", on);
    $("hxCalm").setAttribute("aria-pressed", String(on));
    try {
      if (frame.contentDocument) frame.contentDocument.body.classList.toggle("calm-mode", on);
    } catch (e) {}
  }
  $("hxCalm").addEventListener("click", function () { setCalm(!prefs.calm); });

  /* ---------- لوحة الخيارات ---------- */
  function applyPrefs() {
    body.dataset.pal = prefs.pal;
    body.dataset.foc = prefs.foc;
    document.documentElement.style.setProperty("--hx-radius", prefs.rad + "px");
    document.documentElement.style.setProperty("--hx-tap", prefs.tap + "px");
    document.querySelectorAll('input[name="pal"]').forEach(function (i) { i.checked = i.value === prefs.pal; });
    document.querySelectorAll('input[name="rad"]').forEach(function (i) { i.checked = i.value === prefs.rad; });
    document.querySelectorAll('input[name="foc"]').forEach(function (i) { i.checked = i.value === prefs.foc; });
    document.querySelectorAll('input[name="tap"]').forEach(function (i) { i.checked = i.value === prefs.tap; });
    var names = { current: "الحالية", calm: "أهدأ", contrast: "تباين أعلى" };
    $("hxChoice").textContent = "اختيارك: ألوان " + names[prefs.pal] + " · حواف " + prefs.rad +
      "px · تركيز " + (prefs.foc === "ring" ? "حلقة خارجية ٤px" : "إطار داخلي ٣px") +
      " · هدف لمس " + prefs.tap + "px · اتجاه " + ({ world: "عالم", cards: "بطاقات", hybrid: "هجين" }[prefs.dir]);
  }
  ["pal", "rad", "foc", "tap"].forEach(function (name) {
    document.querySelectorAll('input[name="' + name + '"]').forEach(function (i) {
      i.addEventListener("change", function () { prefs[name] = i.value; save(); applyPrefs(); });
    });
  });

  var drawer = $("hxDrawer");
  $("hxOptions").addEventListener("click", function () {
    var open = drawer.hidden;
    drawer.hidden = !open;
    $("hxOptions").setAttribute("aria-expanded", String(open));
    if (open) $("hxDrawerClose").focus();
  });
  $("hxDrawerClose").addEventListener("click", function () {
    drawer.hidden = true;
    $("hxOptions").setAttribute("aria-expanded", "false");
    $("hxOptions").focus();
  });

  /* ---------- التهيئة ---------- */
  var st = student();
  if (st.name) { $("hxName").textContent = "مرحبًا " + st.name + "!"; }
  $("hxAvatar").textContent = st.avatar || (st.name ? st.name.trim().charAt(0) : "أ");
  $("hxStars").textContent = ar(st.stars);
  $("hxLevel").textContent = ar(st.level);

  /* روابط عميقة للعرض والمقارنة: ?dir=world&pal=calm&tap=56&calm=1 */
  try {
    var q = new URLSearchParams(location.search);
    ["dir", "pal", "rad", "foc", "tap", "mode"].forEach(function (k) {
      var v = q.get(k);
      if (v) { prefs[k] = v; }
    });
    if (q.get("calm") === "1") { prefs.calm = true; }
  } catch (e) { /* لا شيء */ }

  applyPrefs();
  setMode(prefs.mode || "child");
  setDir(prefs.dir || "hybrid");
  setCalm(!!prefs.calm);
  buildStats();

  /* للاختبار الآلي والتقارير */
  window.HYBRID = {
    zones: ZONES,
    openScreen: openScreen,
    setDir: setDir,
    setCalm: setCalm,
    setMode: setMode,
    prefs: function () { return prefs; },
    frameReady: function () { return frameReady; }
  };
})();
