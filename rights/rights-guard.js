/* حجب التشغيل الحقوقي — تنفيذ PLAYBACK-RIGHTS-GUARD-SPEC-20270101 (§٢–§٤).
   المبدأ: الحالة مربوطة ببصمة الملف (sha256) لا بمساره. الجدول يُبنى بـbuild/build_audio_rights_index.mjs.
   عند الحجب: لا صوت (ولا نطق آلي بديل) · سطر واحد في rights-block-log · شريط رقيق في نسخة التطوير فقط.
   الفشل مغلق: إن لم يُحمَّل الجدول فكل صوت محجوب في النسخة العامة، ومسموح في التطوير. */
(function () {
  'use strict';
  const DEV_HOSTS = ['localhost', '127.0.0.1', '[::1]', '0.0.0.0'];
  const hasWindow = typeof window !== 'undefined';
  const isDev = () => {
    if (hasWindow && window.RIGHTS_GUARD_DEV === true) return true;
    if (hasWindow && window.RIGHTS_GUARD_DEV === false) return false;
    if (!hasWindow) return true;
    try { return DEV_HOSTS.indexOf(location.hostname) >= 0 || location.protocol === 'file:'; } catch (e) { return false; }
  };
  const ALLOWED_IN_PUBLIC = ['approved', 'allowlisted', 'provisional-listening'];
  const LOG_KEY = 'rights-block-log';
  const LOG_MAX = 500;

  const st = { ready: false, err: '', ms: 0, parseMs: null, byPath: new Map(), byHash: new Map(), codes: [], blocks: 0, allowed: 0, logged: 0, log: [] };

  /* المسار يُطبَّع قبل المطابقة: بلا أصل ولا استعلام، ومن أول مقطع معروف */
  const ROOTS = ['assets/', 'bayt-games/', 'sound/', 'knight-counting/', 'source-audio/'];
  function norm(p) {
    let s = String(p || '').split('?')[0].split('#')[0];
    s = s.replace(/^https?:\/\/[^/]+\//, '');
    s = s.replace(/^\.?\//, '');
    for (const r of ROOTS) { const i = s.indexOf(r); if (i > 0) { s = s.slice(i); break; } }
    return s;
  }

  function apply(index) {
    if (!index || !Array.isArray(index.files)) throw new Error('bad index');
    st.codes = index.state_codes || [];
    st.byPath = new Map(); st.byHash = new Map();
    for (const row of index.files) {
      const [p, h, code] = row;
      const state = st.codes[code] || 'unclassified';
      st.byPath.set(p, { h, state });
      if (!st.byHash.has(h)) st.byHash.set(h, state);
    }
    st.ready = true; st.err = '';
    return st.byPath.size;
  }

  async function load(url) {
    const src = url || 'rights/audio-rights-index.json';
    const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    try {
      const r = await fetch(src, { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const text = await r.text();
      const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      apply(JSON.parse(text));
      st.ms = Math.round(((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t0);
      st.parseMs = Math.round(((typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()) - t1);
    } catch (e) { st.ready = false; st.err = String(e.message || e); st.ms = -1; }
    return st.ready;
  }

  /* قرار التشغيل لمسار واحد: {state, hash, allow} */
  function decide(p) {
    const key = norm(p);
    const hit = st.byPath.get(key);
    if (!st.ready) return { state: 'unloaded', hash: null, allow: isDev() };
    if (!hit) return { state: 'undocumented', hash: null, allow: isDev() };   /* مسار خارج الجدول = غير موثّق */
    const state = st.byHash.get(hit.h) || 'unclassified';
    return { state, hash: hit.h, allow: isDev() || ALLOWED_IN_PUBLIC.indexOf(state) >= 0 };
  }
  const blocked = p => !decide(p).allow;

  function pushLog(line) {
    st.log.push(line); st.logged++;
    if (!hasWindow) return;
    try {
      const prev = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
      prev.push(line);
      localStorage.setItem(LOG_KEY, JSON.stringify(prev.slice(-LOG_MAX)));
    } catch (e) { /* التخزين ممتلئ أو محجوب: العدّاد في الذاكرة يبقى */ }
  }

  /* يُستدعى عند كل حجب: سطر سجل واحد + شريط في التطوير فقط */
  function onBlock(p, where) {
    const d = decide(p);
    st.blocks++;
    const line = { h: d.hash, path: norm(p), state: d.state, where: where || '', t: Date.now() };
    pushLog(line);
    if (isDev()) bar(d);
    return line;
  }
  function onPlay(p) { st.allowed++; }

  function bar(d) {
    if (!hasWindow || !document || !document.body) return;
    let b = document.getElementById('rights-block-bar');
    if (!b) {
      b = document.createElement('div'); b.id = 'rights-block-bar';
      b.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99999;height:18px;line-height:18px;font:12px/18px system-ui;background:#7a1f1f;color:#fff;opacity:.92;padding:0 8px;direction:rtl;pointer-events:none';
      document.body.appendChild(b);
    }
    const h = d.hash ? d.hash.slice(0, 12) : 'بلا بصمة';
    b.textContent = 'صوت محجوب — ' + (d.state === 'undocumented' ? 'غير موثَّق' : d.state) + ' · ' + h + ' · ' + d.path;
    clearTimeout(bar._t); bar._t = setTimeout(() => { if (b && b.parentNode) b.remove(); }, 4000);
  }

  const api = { load, apply, decide, blocked, onBlock, onPlay, norm, isDev,
    stats: () => ({ ready: st.ready, err: st.err, ms: st.ms, parseMs: st.parseMs, files: st.byPath.size, hashes: st.byHash.size, blocks: st.blocks, allowed: st.allowed, logged: st.logged }),
    log: () => st.log.slice() };

  if (hasWindow) { window.RightsGuard = api; if (window.RIGHTS_GUARD_AUTOLOAD !== false) load(); }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
