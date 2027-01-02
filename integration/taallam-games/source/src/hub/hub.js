import { protoGame as exploreProtoGame, adventure, adventureSceneOf } from '../games/explore_scene.js';
import { buildStation, hasStation, stationWord, STATIONS as STATION_DEFS } from '../games/station.js';
import { PENDING, picWords, el, $, ar, DATA, loadData, store, audio, forms, applyCalm, disp, loadUiAudio } from '../core/core.js';
import assemble from '../games/assemble.js';import shapes from '../games/shapes.js';import formsmem from '../games/formsmem.js';import missing from '../games/missing.js';import colour from '../games/colour.js';
import sand from '../games/sand.js';import ninja from '../games/ninja.js';import passengers from '../games/passengers.js';import shoot from '../games/shoot.js';import friend from '../games/friend.js';
import { createLetterArt } from '../shared/letter_art.js';
import { TITLES, gameTitle, SECTIONS, getPath, setPath, applyPath, loadNameMap, wheel, MESK_ICON, meskUrl } from './sections.js';
const journey = { id: 'journey', title: TITLES.journey, icon: '١', launch: true };
const GAMES = [friend, journey, shoot, passengers, sand, colour, ninja, missing, shapes, formsmem, assemble, wheel]; // display order (owner 2026-12-04 18:45): الأصدقاء, الاستكشاف, الصياد, الإقلاع, الرمال, الألوان, نينجا, المفقود, البناء, الأسرار, البازل, العجلة. Ids fixed.
const COLORS = ['#ff7a45', '#4fb3ff', '#5ad07a', '#ffcf3a', '#c77dff', '#ff6b9a', '#2ec4b6'];
const ico = c => `<img class="ico" src="assets/ui/${c}.svg" alt="">`;
let stage, view, current = null, letter = null, curRestart = null;
/* instructions on press (owner 57767365/57779582): a speaker button plays the open activity's instruction phrase on demand; nothing plays on open unless the teacher turns on auto-play (settings promptPhrases). Activities without a recorded instruction phrase get no button. */
const PROMPT_OF = { shoot: 'shoot_prompt', formsmem: 'formsmem_prompt', missing: 'missing_prompt', colour: 'colour_prompt', ninja: 'ninja_prompt', shapes: 'shapes_prompt' };
/* unified UI (owner decision 2026-12-07 via Lead): in-activity navigation = games menu, restart, level. Level options mirror the teacher panel keys exactly (same values, same defaults); no new store keys. */
const LEVELS = {
  sand: { key: 'sandLevel', dflt: () => 2, opts: [[1, 'متساهل'], [2, 'متوسط'], [3, 'دقيق']] },
  shapes: { key: 'shapesStart', dflt: () => 1, opts: [[1, ar(1)], [2, ar(2)], [3, ar(3)]] },
  formsmem: { key: 'fmMax', dflt: () => 4, opts: [[2, ar(2)], [3, ar(3)], [4, ar(4)]] },
  shoot: { key: 'shootSpeed', dflt: () => 2, opts: [[1, 'بطيئة'], [2, 'متوسطة'], [3, 'سريعة']] },
  ninja: { key: 'ninjaSpeed', dflt: () => 2, opts: [[1, 'بطيئة'], [2, 'متوسطة'], [3, 'سريعة']] },
  passengers: { key: 'passN', dflt: () => (store.s.difficulty === 2 ? 4 : 3), opts: [[2, ar(2)], [3, ar(3)], [4, ar(4)], [5, ar(5)]] },
}; // assemble (one level of two pieces since puzzle-weak6, asmMax has no effect), missing (rounds) and friend/colour/wheel/journey have no level key in the teacher panel: no level button
const LEVEL_TITLE = { sand: 'دقة الحرف', shapes: 'مستوى البداية', formsmem: 'عدد الكلمات', shoot: 'السرعة', ninja: 'السرعة', passengers: 'عدد الركّاب' };
function levelCur(G) { const L = LEVELS[G.id]; const v = +store.s[L.key] || L.dflt(); return L.opts.find(o => o[0] === v) || L.opts.find(o => o[0] === L.dflt()); }
function gamesMenu(l, cur) {
  const old = view.querySelector('.gmenu'); if (old) { old.remove(); return; }
  const m = el('div', 'gmenu'); const p = el('div', 'gmenu-box'); m.appendChild(p); p.appendChild(el('div', 'gmenu-t', 'اختر لعبة'));
  const g = el('div', 'gmenu-grid'); p.appendChild(g);
  for (const G of GAMES) { const ok = G.playable ? G.playable(l) : true; const c = el('button', 'gcard' + (ok ? '' : ' off') + (G === cur ? ' cur' : ''), `<div class="ic">${ICON[G.id] || G.icon}</div><div>${gameTitle(G)}</div>`); c.dataset.game = G.id; if (ok) c.onclick = () => { m.remove(); G.launch ? openJourney(l) : play(G, l); }; g.appendChild(c); }
  const x = el('button', 'btn big gmenu-x', 'إغلاق'); x.onclick = () => m.remove(); p.appendChild(x); m.onclick = e => { if (e.target === m) m.remove(); };
  view.appendChild(m);
}
function levelMenu(G, restart) {
  const old = view.querySelector('.lvmenu'); if (old) { old.remove(); return; }
  const L = LEVELS[G.id]; const m = el('div', 'gmenu lvmenu'); const p = el('div', 'gmenu-box lv-box'); m.appendChild(p); p.appendChild(el('div', 'gmenu-t', LEVEL_TITLE[G.id] || 'المستوى'));
  const row = el('div', 'lv-row'); p.appendChild(row); const cur = levelCur(G)[0];
  for (const [v, t] of L.opts) { const b = el('button', 'btn lv-opt' + (v === cur ? ' sel' : ''), t); b.dataset.level = v; b.onclick = () => { m.remove(); if (v !== cur) { store.set(L.key, v); restart(); } }; row.appendChild(b); }
  const x = el('button', 'btn gmenu-x', 'إلغاء'); x.onclick = () => m.remove(); p.appendChild(x); m.onclick = e => { if (e.target === m) m.remove(); };
  view.appendChild(m);
}
function addPlayNav(h, G, l, restart) {
  const sp = h.querySelector('.sp'); const mk = (cls, txt, label, fn) => { const b = el('button', 'iconbtn navbtn ' + cls, txt); b.setAttribute('aria-label', label); b.onclick = fn; h.insertBefore(b, sp); return b; };
  mk('nav-games', 'الألعاب', 'قائمة الألعاب', () => gamesMenu(l, G));
  mk('nav-restart', 'إعادة ↻', 'إعادة النشاط', () => restart());
  if (LEVELS[G.id]) mk('nav-level', 'مستوى: ' + levelCur(G)[1], 'اختيار المستوى', () => levelMenu(G, restart));
}
function header(title, onBack, promptId) {
  const h = el('div', 'hdr'); if (onBack) { const b = el('button', 'iconbtn', '→'); b.setAttribute('aria-label', 'رجوع'); b.onclick = onBack; h.appendChild(b); }
  h.appendChild(el('div', 'ttl', title));
  const sp = el('div', 'sp'); h.appendChild(sp);
  if (promptId) { const ib = el('button', 'iconbtn instrbtn', ico('instr')); ib.setAttribute('aria-label', 'اسمع التعليمات'); ib.onclick = () => { if (!store.s.sound) return; const id = typeof promptId === 'function' ? promptId() : promptId; if (!id) return; audio.stop(); if (typeof id === 'object') { if (id.seq) audio.promptSeq(id.seq, id.l, id.withLetter); return; } audio.phrase(id); }; h.appendChild(ib); }
  const snd = el('button', 'iconbtn sndbtn', ico(store.s.sound ? '1f50a' : '1f507')); snd.onclick = () => { store.set('sound', !store.s.sound); snd.innerHTML = ico(store.s.sound ? '1f50a' : '1f507'); if (!store.s.sound) audio.stop(); const wf = document.querySelector('iframe.wheelframe'); if (wf && wf.contentWindow) wf.contentWindow.postMessage({ bayt: 'sound', on: !!store.s.sound }, '*'); }; h.appendChild(snd);
  const fx = el('button', 'iconbtn', ico(store.s.effects ? '2728' : '25ab')); fx.title = 'المؤثرات'; fx.onclick = () => { store.set('effects', !store.s.effects); fx.innerHTML = ico(store.s.effects ? '2728' : '25ab'); }; h.appendChild(fx);
  const fsb = el('button', 'iconbtn', '⛶'); fsb.title = 'ملء الشاشة'; fsb.setAttribute('aria-label', 'ملء الشاشة'); fsb.onclick = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else (d.documentElement.requestFullscreen || (() => {})).call(d.documentElement); }; h.appendChild(fsb);
  const st = el('button', 'iconbtn', ico('2699')); st.onclick = () => { const wf = document.querySelector('iframe.wheelframe'); if (wf && wf.contentWindow) wf.contentWindow.postMessage({ bayt: 'panel' }, '*'); else teacher(); }; /* wheel open: the gear opens the wheel's teacher panel (its own gear is hidden in embed); hub settings stay on the hub home */ h.appendChild(st);
  return h;
}
function clear() { const leaving = !!current || !!document.querySelector('iframe.wheelframe, iframe.lionframe'); /* stop voice only when leaving a game/wheel/journey view, never on tile press (voice(l.sound); letterHome) */ if (current && current.destroy) current.destroy(); if (leaving) audio.stop(); audio.stopTones(); current = null; curRestart = null; view.innerHTML = ''; }
const ICON = {
  journey: '<img src="assets/parts/plane_fuselage_closed.webp" alt="">',
  assemble: '<svg viewBox="0 0 64 64"><path d="M6 14h24c0 6 8 6 8 0h20v36H6z" fill="#ff7a45"/><path d="M34 14h24v36H34z" fill="#4fb3ff" opacity=".9"/></svg>',
  shoot: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#fff" stroke="#e8453c" stroke-width="6"/><circle cx="32" cy="32" r="15" fill="#fff" stroke="#e8453c" stroke-width="6"/><circle cx="32" cy="32" r="5" fill="#e8453c"/></svg>',
  friend: '<img src="assets/parts/duck_happy.webp" alt="">',
  passengers: '<img src="assets/parts/plane_stairs.webp" alt="">',
  sand: '<svg viewBox="0 0 64 64"><rect x="4" y="12" width="56" height="40" rx="10" fill="#e8c88a"/><path d="M12 38c8-14 14 12 22-2s12-8 18-6" fill="none" stroke="#a9722f" stroke-width="6" stroke-linecap="round"/></svg>',
  colour: '<svg viewBox="0 0 64 64"><path d="M32 6c10 14 20 22 20 34a20 20 0 0 1-40 0c0-12 10-20 20-34z" fill="#4fb3ff"/><circle cx="26" cy="38" r="5" fill="#fff" opacity=".6"/></svg>',
  ninja: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22" fill="#ffd23f"/><path d="M8 52L56 12" stroke="#fff" stroke-width="6" stroke-linecap="round"/></svg>',
  missing: '<svg viewBox="0 0 64 64"><rect x="6" y="14" width="22" height="36" rx="6" fill="#5ad07a"/><rect x="36" y="14" width="22" height="36" rx="6" fill="none" stroke="#9a5bd6" stroke-width="5" stroke-dasharray="6 6"/></svg>',
  shapes: '<svg viewBox="0 0 64 64"><polygon points="20,6 26,22 44,22 30,32 36,50 20,40 4,50 10,32 -4,22 14,22" transform="translate(6 4) scale(.8)" fill="#ffcf3a"/><circle cx="46" cy="44" r="12" fill="#4fb3ff"/><rect x="6" y="42" width="18" height="18" fill="#5ad07a"/></svg>',
  formsmem: '<svg viewBox="0 0 64 64"><rect x="4" y="8" width="26" height="22" rx="5" fill="#c77dff"/><rect x="34" y="8" width="26" height="22" rx="5" fill="#ff6b9a"/><rect x="4" y="34" width="26" height="22" rx="5" fill="#2ec4b6"/><rect x="34" y="34" width="26" height="22" rx="5" fill="#ffcf3a"/></svg>',
};
// TOP: the 3 sections. Sounds and Letters open the SAME letter grid and games; only the path flag (sound|name) differs. Mesk world is a separate entry.
function top() {
  clear(); letter = null; view.classList.add('hubhome'); view.appendChild(header('بيت الحروف'));
  const g = el('div', 'sections'); view.appendChild(g);
  const card = (cls, ic, t, sub, fn) => { const b = el('button', 'scard ' + cls, `<div class="sic">${ic}</div><div class="st">${t}</div><small>${sub}</small>`); b.onclick = fn; g.appendChild(b); return b; };
  card('s-sound', '<span class="sg">أَ</span>', SECTIONS.sound, 'اسمع صوت الحرف', () => { setPath(DATA, 'sound'); home(); }).dataset.section = 'sound';
  card('s-name', '<span class="sg">أ ب ت</span>', SECTIONS.name, 'اسمع اسم الحرف', () => { setPath(DATA, 'name'); home(); }).dataset.section = 'name';
  card('s-mesk', MESK_ICON, 'عالم مسك', 'غرفة مسك والحديقة وجزر الأسرار', openMesk).dataset.section = 'mesk';
}
// Generated only for complete routes included in this build. Local paths below are fixed, not supplied by the manifest.
let worldRouteFlags;
function worldRoutes() {
  return worldRouteFlags ||= fetch('data/world_routes.json').then(r => { if (!r.ok) throw new Error('routes ' + r.status); return r.json(); }).catch(() => { worldRouteFlags = null; return {}; }); /* a failed load is not remembered (16 Dec, reproduced: network not ready at the first open of the Mesk section → garden and islands stayed hidden until a full reload, while Mesk itself came back) */
}
function openEmbeddedWorld(title, url, back, geometry) {
  clear(); view.appendChild(header(title, back));
  const f = el('iframe', 'lionframe'); f.title = title; f.src = url;
  if (!geometry) f.allow = 'autoplay';
  if (geometry) {
    const [w, h] = geometry, k = Math.min(1366 / w, (768 - 84) / h);
    Object.assign(f.style, { width: w + 'px', height: h + 'px', top: '84px', left: (1366 - w * k) / 2 + 'px', transform: `scale(${k})`, transformOrigin: 'top left' });
  }
  view.appendChild(f); current = { destroy() { f.remove(); } };
}
async function openMesk() {
  clear(); const h = header('عالم مسك', top); view.appendChild(h);
  const [url, routes] = await Promise.all([meskUrl(), worldRoutes()]);
  if (!h.isConnected) return;
  if (!url && routes.garden !== true && routes.islands !== true) {
    const b = el('div', 'station-wip'); b.innerHTML = `<div class="gl">${MESK_ICON}</div><h2>عالم مسك</h2><p>قريبًا</p>`; view.appendChild(b); return;
  }
  const g = el('div', 'sections'); view.appendChild(g);
  const add = (id, label, path, geometry) => {
    const b = el('button', 'scard s-mesk'); b.dataset.world = id;
    b.appendChild(el('div', 'st', label));
    if (geometry) b.appendChild(el('small', '', 'معاينة تجريبية'));
    b.onclick = () => openEmbeddedWorld(label, path, openMesk, geometry); g.appendChild(b);
  };
  if (url) add('mesk', 'غرفة مسك', url);
  if (routes.garden === true) add('garden', 'الحديقة', 'garden/index.html?child=1', [1280, 720]);
  if (routes.islands === true) add('islands', 'جزر الأسرار', 'islands/index.html?child=1', [1280, 720]);
}
function home() {
  clear(); letter = null; view.classList.add('hubhome'); view.appendChild(header(SECTIONS[getPath()], top));
  const sub = el('div', 'sub hub-sub', 'اختر حرفًا لتبدأ اللعب'); view.appendChild(sub);
  const g = el('div', 'letters'); view.appendChild(g);
  DATA.letters.forEach((l, i) => { const w = stationWord(l, l.words.find(x => x.emojiImg && x.wordPos && x.wordPos.includes('i')) || l.words.find(x => x.emojiImg)); const done = GAMES.filter((gm) => store.count(gm.id, l.id) > 0).length; /* progress is stored game -> letter id (store.done); the old read used progress[glyph], which is never written, so finished letters showed no badge (Instinct 17 Dec) */
    const b = el('button', 'ltile'); b.style.setProperty('--c', COLORS[i % COLORS.length]);
    b.dataset.glyph = l.glyph; b.innerHTML = `<span class="lg">${disp(l)}</span>${w ? `<img class="lp" src="${w.emojiImg}" alt="">` : ''}<span class="ld">${done ? ar(done) + ' من ' + ar(GAMES.length) : ''}</span>`; b.setAttribute('aria-label', l.name); b.onclick = () => { audio.voice(l.sound); letterHome(l); }; g.appendChild(b); });
  const j = el('button', 'journey', `<img src="assets/parts/plane_fuselage_closed.webp" alt=""><span>عالم الحيوانات</span>`); j.onclick = () => openJourney(null); /* owner 14 Dec (section 11.3): the home gallery is named عالم الحيوانات */ view.appendChild(j);
  worldRoutes().then(routes => {
    if (!j.isConnected || routes.exploration !== true) return;
    j.querySelector('span').textContent = 'عالم الحيوانات';
    j.onclick = () => openEmbeddedWorld('عالم الحيوانات', 'animal-world/index.html', home, [1366, 684]);
  });
}
function letterHome(l) {
  clear(); letter = l; view.appendChild(header('الحرف: ' + l.name, home));
  const top = el('div', 'lbig'); top.innerHTML = `<div class="gl">${disp(l)}</div><div class="fm">${['isolated', 'initial', 'medial', 'final'].map(k => `<span>${forms(l)[k]}</span>`).join('')}</div>`; view.appendChild(top);
  top.onclick = () => audio.voice(l.sound);
  const g = el('div', 'games'); view.appendChild(g);
  for (const G of GAMES) { const ok = G.playable ? G.playable(l) : true; const c = el('button', 'gcard' + (ok ? '' : ' off'), `<div class="ic">${ICON[G.id] || G.icon}</div><div>${gameTitle(G)}</div>` + (ok ? '' : '<small>غير متاح لهذا الحرف</small>')); c.dataset.game = G.id; if (ok) c.onclick = () => G.launch ? openJourney(l) : play(G, l); g.appendChild(c); }
}
// the letter's own friend (the character of its discovery station) stands beside the pilot on the celebration screen. Driven by the stations data, so every letter gets the same friend as in its journey; no per-game definitions.
let ART = createLetterArt(null); const celFriend = l => ART.artFor(l.id).card; /* per-letter character card (assets/data/letter_art.json); null when a letter has no approved art: nothing is shown, never the duck */
/* aid: a genuinely new attempt gets a new id. After a page reload the first reopen of the SAME activity (key) in the same tab keeps the id; restart, mode switch, or another activity always get a new one. */
let _resume = (() => { try { const n = performance.getEntriesByType('navigation')[0]; return !!(n && n.type === 'reload') || (window.parent !== window && window.parent.takeTaallamBaytEmbeddedReload?.(window) === true); } catch (x) { return false; } })();
const newAttempt = key => { let id = null; try { const sv = JSON.parse(sessionStorage.getItem('bhl-aid') || 'null'); if (_resume && key && sv && sv.key === key) id = sv.id; } catch (x) { } _resume = false; if (!id) id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); window.__aid = id; try { sessionStorage.setItem('bhl-aid', JSON.stringify({ key: key || '', id })); } catch (x) { } };
function play(G, l) {
  newAttempt('play|' + (G.id || G.title) + '|' + l.id + '|' + store.phase());
  clear(); view.appendChild(header(gameTitle(G), () => letterHome(l), (G.id === 'passengers' ? () => ({ seq: 'passengers_contains_prompt', l, withLetter: true }) : G.id === 'assemble' ? () => ({ seq: 'puzzle_prompt', l }) : null) || PROMPT_OF[G.id] || (G.id === 'sand' ? () => (ctx.promptNow ? ctx.promptNow() : null) : null)));
  const box = el('div', 'gbox'); view.appendChild(box);
  window.__actStart = Date.now();
  const ctx = { letter: l, restart: () => play(G, l), back: () => letterHome(l) };
  addPlayNav(view.querySelector('.hdr'), G, l, ctx.restart);
  current = G.mount(box, ctx); curRestart = ctx.restart;
  // shared celebration: when a game adds its "again" button the round set is finished
  let shown = false; const mo = new MutationObserver(() => { const ag = box.querySelector('.again'); if (!ag || shown) return; shown = true; ag.classList.add('hidden-again');
    const cel = el('div', 'celebrate'); const stars = [...Array(18)].map((_, i) => `<i style="--a:${i * 20}deg;--d:${i % 3}"></i>`).join('');
    cel.innerHTML = `<div class="cel-stars">${stars}</div><div class="cel-row"><img class="cel-pilot" src="assets/parts/pk0.webp" alt="">${celFriend(l) ? `<img class="cel-duck" src="${celFriend(l)}" alt="">` : ''}</div><div class="cel-t">أحسنت يا بطل!</div><div class="cel-b"><button class="btn cel-again">مرة أخرى ↻</button><button class="btn cel-home">العودة</button></div>`;
    cel.querySelector('.cel-again').onclick = () => ctx.restart(); cel.querySelector('.cel-home').onclick = () => ctx.back(); box.appendChild(cel); audio.win(); const pl = cel.querySelector('.cel-pilot'); let fi = 0; const FR = ['pk0', 'pj0', 'pj1', 'pj2', 'pj3', 'pk1', 'pk2', 'pk3']; const iv = setInterval(() => { if (!cel.isConnected) return clearInterval(iv); fi = (fi + 1) % FR.length; pl.src = 'assets/parts/' + FR[fi] + '.webp'; }, 420); });
  mo.observe(box, { childList: true, subtree: true });
}
const STATIONS = { 1: { animal: 'الأسد', env: 'السافانا', ready: true } };
const PLANNED = { 2: 'البطة · البحيرة', 3: 'التمساح · النهر', 4: 'الثعلب · الغابة', 5: 'الجمل · الصحراء', 6: 'الحصان · المزرعة', 7: 'الخروف · المرعى', 8: 'الدب · غابة الجبل', 9: 'الذئب' };
function stationJourney(l) {
  newAttempt('discovery|' + l.id); clear(); view.appendChild(header(TITLES.journey, () => letterHome(l)));
  const W = stationWord(l, picWords(l, true)[0]); const sc = el('div', 'fr-scene stb'); view.appendChild(sc);
  const st = buildStation(sc, l, W.word, { static: true });
  st.onArrive = () => { store.done('journey', l.id); store.explore('journey', l.id, { sub: 'discovery' }); audio.sequence([W.audio, l.sound].filter(Boolean)); /* Instinct BAYT_HUB_STATION_SEQUENCE: one cancellable sequence; leaving the station stops the letter sound too (the old .then chain could play it after leaving) */ };
  current = { destroy() { audio.stop(); audio.stopTones(); st.destroy(); } };
}
function openJourney(l, opts) {
  /* owner 14 Dec (section 11.2): «مغامرة الأصدقاء» inside the letter is developed from the previous animal-group work: the existing scene (explore_scene.js) with the letter's friend among 3-4 animals, the child character walking freely, the others keep moving. The older automatic journey is kept and reachable from that page (nothing removed). Riding waits for the rider frames (pilot_ride, lion_carry): not offered until they exist. */
  if (l && !(opts && opts.station) && adventureSceneOf(l.id)) { play(Object.assign({}, adventure, { title: TITLES.journey }), l); if (hasStation(l.id)) { const hd = view.querySelector('.hdr'); if (hd) { const b = el('button', 'btn journey-old', 'رحلة الحرف'); b.dataset.role = 'journey-station'; b.onclick = () => openJourney(l, { station: true }); hd.appendChild(b); } } return; }
  if (l && hasStation(l.id)) return stationJourney(l);
  if (l && !(STATIONS[l.id] && STATIONS[l.id].ready)) {
    clear(); view.appendChild(header(TITLES.journey, () => letterHome(l)));
    const b = el('div', 'station-wip'); b.innerHTML = `<div class="gl">${disp(l)}</div><h2>محطة الحرف ${l.name}</h2><p>قيد التطوير</p>` + (PLANNED[l.id] ? `<small>مخطّط: ${PLANNED[l.id]}</small>` : '');
    view.appendChild(b); return;
  }
  lion(l ? TITLES.journey : 'عالم الحيوانات');
}
// bridge from the lion journey iframe: only messages that come from that iframe's own window, from this page's origin (file: pages report origin 'null'), with the exact marker and a known type. Arrival is recorded once per attempt as exploration, never as an academic result.
let lionFrame = null;
window.addEventListener('message', e => { try { const wfr = document.querySelector('iframe.wheelframe'); if (wfr && e.source === wfr.contentWindow && e.data && e.data.bayt === 'soundState') { const on = !!e.data.on; store.set('sound', on); document.querySelectorAll('.sndbtn').forEach(b => { b.innerHTML = ico(on ? '1f50a' : '1f507'); }); if (!on) audio.stop(); return; } } catch (x) { } try { if (!lionFrame || !lionFrame.isConnected || e.source !== lionFrame.contentWindow) return; if (!(e.origin === location.origin || (location.protocol === 'file:' && e.origin === 'null'))) return; const d = e.data; if (!d || d.bhl !== 1 || d.journey !== 'lion' || !['arrived', 'completed'].includes(d.type)) return; store.explore('journey', 1, { sub: 'lion-' + d.type }); } catch (x) { } });
function lion(title) { newAttempt('lion'); clear(); const f = el('iframe', 'lionframe'); lionFrame = f; f.src = 'lion/index.html?embed=1'; f.allow = 'autoplay'; view.appendChild(header(title || 'عالم الحيوانات', home)); view.appendChild(f); }
// results and settings are managed separately: save/export (changes nothing), restart the open activity (changes no data), clear student results (confirmed, never touches teacher settings), restore teacher defaults (never touches results)
function download(name, mime, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function exportResults(kind) { const rows = store.allRows(), d = new Date(), stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  if (kind === 'csv') { const cols = ['t', 'game', 'letter', 'kind', 'round', 'rounds', 'result', 'wrongs', 'attempts', 'phase', 'wmode', 'aid', 'sub', 'found', 'did', 'summary', 'unique', 'total', 'taps', 'state', 'qid']; const q = v => v == null ? '' : '"' + String(v).replace(/"/g, '""') + '"'; download('bayt-results-' + stamp + '.csv', 'text/csv;charset=utf-8', '\ufeff' + cols.join(',') + '\n' + rows.map(r => cols.map(c => q(c === 't' ? new Date(r.t).toISOString() : r[c])).join(',')).join('\n')); }
  else download('bayt-results-' + stamp + '.json', 'application/json', JSON.stringify({ exported: d.toISOString(), rows: rows.length, log: rows, progress: store.s.progress, hintLog: store.s.hintLog || null }, null, 1)); return rows.length; }
function dataSection(m) { const sec = el('section', 'tsec wide'); sec.id = 'sData'; sec.innerHTML = '<h3>النتائج والإعدادات</h3>'; const note = el('div', 'stat', ''); const t = store.totals(); note.textContent = 'عدد صفوف النتائج: ' + ar(t.rows) + ' (المحفوظة في الأرشيف: ' + ar(t.archived) + '). لا يُحذف شيء تلقائيًا.'; sec.appendChild(note); const pt = store.decisionTotals(), pl = (n, o) => n + ': مستقل ' + ar(o.ind) + '، بعد تصحيح ' + ar(o.sc) + '، بمساعدة ' + ar(o.ass); const pn = el('div', 'stat', ''); pn.id = 'sPhase'; pn.textContent = [pl('تدريب', pt.train), pl('تقييم', pt.assess), pl('مختلط (تغيّر الوضع أثناء النشاط)', pt.mixed), pl('قديم بلا تصنيف', pt.none)].join(' | '); sec.appendChild(pn); const dn = el('div', 'stat', ''); dn.id = 'sDecisions'; dn.textContent = 'القرارات الأكاديمية فقط (صفوف الملخص المجاورة لصفوف الجولات غير محسوبة مرتين): صفوف ملخص مستبعدة ' + ar(pt.excludedSummary) + ' | أحداث خطأ داخل القرارات ' + ar(pt.errorEvents); sec.appendChild(dn); const as = store.attemptStats(), an = el('div', 'stat', ''); an.id = 'sAttempts'; an.textContent = ['محاولات أنشطة مكتملة: ' + ar(as.completed), 'محاولات غير مكتملة (لا تُحسب نجاحًا): ' + ar(as.incomplete), 'محاولات استكشاف: ' + ar(as.explored), 'صفوف قديمة أو بلا معرّف محاولة: ' + ar(as.noAid)].join(' | '); sec.appendChild(an);
  const row = el('div', 'trow'); const mk = (txt, id, fn) => { const b = el('button', 'btn', txt); b.id = id; b.onclick = fn; row.appendChild(b); return b; };
  mk('حفظ النتائج (ملف CSV)', 'tExportCsv', () => { note.textContent = 'تم تنزيل ' + ar(exportResults('csv')) + ' صفًا'; });
  mk('حفظ نسخة كاملة (JSON)', 'tExportJson', () => { note.textContent = 'تم تنزيل ' + ar(exportResults('json')) + ' صفًا'; });
  mk('إعادة النشاط الحالي (لا تمسح شيئًا)', 'tRestartAct', () => { if (!curRestart) { note.textContent = 'لا يوجد نشاط مفتوح الآن.'; return; } const f = curRestart; m.remove(); f(); }).disabled = !curRestart;
  mk('استعادة إعدادات المعلم الافتراضية (لا تمسح النتائج)', 'tRestoreDef', () => confirmBox(sec, 'ستعود كل إعدادات المعلم إلى الافتراضي. نتائج الطلاب تبقى كما هي.', 'نعم، استعد الإعدادات', () => { store.restoreSettings(); applyCalm(); m.remove(); home(); }));
  mk('مسح نتائج الطلاب (لا يمسّ الإعدادات)', 'tClearResults', () => confirmBox(sec, 'سيُمسح كل سجل النتائج (' + ar(store.totals().rows) + ' صف) والتقدم نهائيًا، ولا يمكن التراجع. إعدادات المعلم تبقى كما هي. يُنصح بحفظ النتائج في ملف أولًا.', 'نعم، امسح نتائج الطلاب', () => { store.clearResults(); m.remove(); home(); }));
  sec.appendChild(row); return sec; }
function confirmBox(sec, text, yesTxt, yes) { const old = sec.querySelector('.tconfirm'); if (old) old.remove(); const c = el('div', 'tconfirm stat'); c.style.cssText = 'border:3px solid #c0392b;border-radius:14px;padding:10px;margin-top:10px'; c.appendChild(el('div', '', text)); const y = el('button', 'btn', yesTxt); y.className = 'btn tconfirm-yes'; y.onclick = yes; const n = el('button', 'btn', 'إلغاء'); n.className = 'btn tconfirm-no'; n.onclick = () => c.remove(); c.append(y, n); sec.appendChild(c); }
function teacher() {
  const m = el('div', 'modal'); const p = el('div', 'mbox'); m.appendChild(p);
  const done = Object.entries(store.s.progress).map(([g, v]) => `${gameTitle(GAMES.find(x => x.id === g) || { id: g, title: g })}: ${ar(Object.values(v).reduce((a, b) => a + b, 0))}`).join('، ') || 'لا يوجد';
  const dt = store.decisionTotals(), sm = k => ['none', 'train', 'assess', 'mixed'].reduce((a, ph) => a + dt[ph][k], 0); const ind = sm('ind'), ass = sm('ass'), sc = sm('sc'), wr = dt.errorEvents; /* decisions only: summary rows next to round rows are not counted again */
  const chk = (id, lab, v) => `<label class="trow"><input type="checkbox" id="${id}" ${v ? 'checked' : ''}> ${lab}</label>`;
  p.innerHTML = `<h2>لوحة المعلم</h2><div class="tgrid">
    <section class="tsec" id="sGen"><h3>عام</h3>${chk('tReduce', 'تقليل الحركة', store.s.reduce)}${chk('tCalm', 'وضع تقليل المشتتات (خلفيات هادئة)', store.s.calm)}${chk('tPromptAuto', 'تشغيل تعليمات النشاط تلقائيًا عند فتحه (افتراضيًا تُسمع بالضغط على زر السماعة)', store.s.promptPhrases)}<label class="trow">مستوى الصعوبة <select id="tDiff"><option value="1">سهل</option><option value="2">متوسط</option></select></label></section>
    <section class="tsec" id="sSand"><h3>الكتابة على الرمل</h3></section>
    <section class="tsec" id="sFriend"><h3>صديق الحرف</h3>${chk('tHide', 'إخفاء الحرف المستهدف', store.s.hideTarget)}</section>
    <section class="tsec" id="sMiss"><h3>الحرف الناقص</h3></section>
    <section class="tsec" id="sShp"><h3>ابنِ الحرف من الأشكال</h3></section>
    <section class="tsec" id="sFm"><h3>ذاكرة أشكال الحرف</h3></section>
    <section class="tsec" id="sShoot"><h3>أطلق الحروف الطائرة</h3></section>
    <section class="tsec" id="sAsm"><h3>تجميع أجزاء الحرف</h3></section>
    <section class="tsec" id="sHint"><h3>التلميحات (الشخصية تشير إلى الإجابة)</h3></section><section class="tsec" id="sColour"><h3>لوّن الحرف داخل الكلمة</h3></section>
    <section class="tsec" id="sNinja"><h3>نينجا الحروف</h3></section>
    <section class="tsec" id="sPass"><h3>ركّاب الطائرة</h3></section>
    <section class="tsec wide" id="sPend"><h3>أصوات بانتظار الاعتماد (للمعلم فقط، لا تُشغَّل للطالب)</h3></section>
    <section class="tsec wide" id="sProg"><h3>التقدم (بيانات تجريبية)</h3><div class="stat">من المحاولة الأولى: ${ar(ind)} | صحّحها بنفسه: ${ar(sc)} | بمساعدة: ${ar(ass)} | محاولات خاطئة: ${ar(wr)}</div><div class="stat">المكتمل: ${done}</div></section></div>`;
  p.querySelector('#tDiff').value = store.s.difficulty;
  const sel = (id, lab, opts, cur) => { const d = el('label', 'trow'); d.innerHTML = `${lab} <select id="${id}">` + opts.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('') + '</select>'; return d; };
  const put = (id, ...els) => p.querySelector('#' + id).append(...els);
  let teacherChoice = 'shirt';
  try { if (localStorage.getItem('wheel.teacher') === 'suit') teacherChoice = 'suit'; } catch (_) { }
  put('sGen', sel('tSharedTeacher', 'شخصية المعلم (العجلة وعالم مسك)', [['shirt', 'معلم القميص'], ['suit', 'معلم البدلة']], teacherChoice));
  p.querySelector('#tSharedTeacher').onchange = e => {
    const choice = e.target.value;
    if (choice !== 'shirt' && choice !== 'suit') return;
    try { localStorage.setItem('wheel.teacher', choice); } catch (_) { e.target.value = teacherChoice; return; }
    teacherChoice = choice;
  };
  put('sSand', sel('tSand', 'سماحية الحبر خارج الحرف', [[1, 'متساهل (٥٠٪)'], [2, 'متوسط (٤٠٪)'], [3, 'دقيق (٢٥٪)']], store.s.sandLevel || 2), sel('tBrush', 'سماكة إصبع الرمل', [[20, 'رفيع'], [30, 'متوسط'], [42, 'سميك']], store.s.sandBrush || 30), sel('tModel', 'مدة عرض النموذج (ثوانٍ)', [[4, '٤'], [6, '٦'], [8, '٨'], [10, '١٠']], store.s.modelSecs || 6));
  put('sShp', sel('tShpS', 'مستوى البداية', [[1, '١ (أشكال كبيرة)'], [2, '٢'], [3, '٣ (أشكال صغيرة)']], store.s.shapesStart || 1));
  put('sFm', sel('tFmMax', 'أقصى عدد كلمات في المستوى', [[2, '٢'], [3, '٣'], [4, '٤']], store.s.fmMax || 4));
  put('sMiss', sel('tRounds', 'عدد الجولات', [[2, '٢'], [3, '٣'], [4, '٤'], [5, '٥'], [6, '٦']], store.s.rounds || 4));
  put('sShoot', sel('tShootN', 'عدد الحروف المطلوب إسقاطها', [[3, '٣'], [5, '٥'], [7, '٧']], store.s.shootNeed || 3), sel('tShootH', 'وضع الاستماع فقط', [[0, 'مغلق'], [1, 'مفعّل']], store.s.shootHear ? 1 : 0), sel('tShootS', 'سرعة الحروف الطائرة', [[1, 'بطيئة'], [2, 'متوسطة'], [3, 'سريعة']], store.s.shootSpeed || 2));
  put('sAsm', sel('tAsmMax', 'أقصى عدد للبطاقات (نصفان صحيحان + مشتتات)', [[4, '٤'], [5, '٥'], [6, '٦']], store.s.asmMax || 4));
  put('sHint', sel('tHintOn', 'التلميحات', [[1, 'مفعّلة'], [0, 'معطّلة (وضع التقييم)']], store.s.hintOff ? 0 : 1), sel('tHintArr', 'السهم', [[1, 'ظاهر'], [0, 'مخفي']], store.s.hintArrow === 0 ? 0 : 1), sel('tHintGlow', 'التوهج', [[1, 'ظاهر'], [0, 'مخفي']], store.s.hintGlow === 0 ? 0 : 1), sel('tHintStreak', 'عدد المحاولات الخاطئة قبل التلميح', [[3, '٣'], [4, '٤'], [5, '٥']], [3, 4, 5].includes(+store.s.hintStreak) ? +store.s.hintStreak : 3), sel('tDragOff', 'سحب العجلة بالإصبع', [[1, 'مفعّل'], [0, 'معطّل']], store.s.dragOff ? 0 : 1));
  put('sColour', sel('tColF', 'إطار الحرف', [[0, 'مخفي (يظهر بعد خطأين)'], [1, 'ظاهر دائمًا']], store.s.colourFrame === 1 ? 1 : 0));
  put('sNinja', sel('tNinjaS', 'سرعة الحروف الصاعدة', [[1, 'بطيئة'], [2, 'متوسطة'], [3, 'سريعة']], store.s.ninjaSpeed || 2), sel('tNinjaN', 'عدد القطعات المطلوبة', [[3, '٣'], [5, '٥'], [7, '٧']], store.s.ninjaNeed || 3));
  put('sPass', sel('tPass', 'عدد الركّاب', [[2, '٢'], [3, '٣'], [4, '٤'], [5, '٥']], store.s.passN || (store.s.difficulty === 2 ? 4 : 3)), sel('tHideW', 'إخفاء كلمات الركّاب (سماع فقط)', [[0, 'مغلق'], [1, 'مفعّل']], store.s.hideWords ? 1 : 0));
  for (const q of PENDING.list) { const r = el('div', 'trow'); const b = el('button', 'btn', '▶ ' + q.word); b.onclick = () => audio.voice(q.path, true); r.append(b, el('span', 'stat', 'بانتظار تسجيل الصوت')); put('sPend', r); }
  if (!PENDING.list.length) put('sPend', el('div', 'stat', 'لا توجد'));
  { const r = el('label', 'trow'); r.innerHTML = '<input type="checkbox" id="tShowPend" ' + (store.s.showPending ? 'checked' : '') + '> إظهار المحطات التي صوتها بانتظار الاعتماد (للمعلم فقط)'; r.querySelector('input').onchange = e => store.set('showPending', e.target.checked); put('sPend', r); }
  { const sec = m.querySelector('#sPend'); if (sec && PENDING.list.length) { const d = document.createElement('details'); d.className = 'pdet'; const sm = document.createElement('summary'); sm.textContent = 'عرض القائمة (' + ar(PENDING.list.length) + ')'; d.append(sm); [...sec.querySelectorAll('.trow')].forEach(x => d.append(x)); sec.append(d); } }
  const cl = el('button', 'btn big', 'إغلاق'); cl.onclick = () => { store.set('reduce', p.querySelector('#tReduce').checked); store.set('calm', p.querySelector('#tCalm').checked); store.set('promptPhrases', p.querySelector('#tPromptAuto').checked); store.set('hideTarget', p.querySelector('#tHide').checked); applyCalm(); store.set('difficulty', +p.querySelector('#tDiff').value); store.set('sandLevel', +p.querySelector('#tSand').value); store.set('rounds', +p.querySelector('#tRounds').value); store.set('modelSecs', +p.querySelector('#tModel').value); store.set('sandBrush', +p.querySelector('#tBrush').value); store.set('passN', +p.querySelector('#tPass').value); store.set('hideWords', +p.querySelector('#tHideW').value === 1); store.set('shootNeed', +p.querySelector('#tShootN').value); store.set('shootHear', +p.querySelector('#tShootH').value === 1); store.set('shootSpeed', +p.querySelector('#tShootS').value); store.set('asmMax', +p.querySelector('#tAsmMax').value); store.set('hintOff', +p.querySelector('#tHintOn').value === 0); store.set('hintArrow', +p.querySelector('#tHintArr').value); store.set('hintGlow', +p.querySelector('#tHintGlow').value); store.set('hintStreak', +p.querySelector('#tHintStreak').value); store.set('dragOff', +p.querySelector('#tDragOff').value === 0); store.set('colourFrame', +p.querySelector('#tColF').value === 1 ? 1 : 0); store.set('ninjaSpeed', +p.querySelector('#tNinjaS').value); store.set('ninjaNeed', +p.querySelector('#tNinjaN').value); store.set('shapesStart', +p.querySelector('#tShpS').value); store.set('fmMax', +p.querySelector('#tFmMax').value); applyCalm(); /* again: hintOff is saved after the first call, the mode change must see it */ m.remove(); }; p.append(dataSection(m), cl);
  stage.appendChild(m);
}
/* بصمة البناء وشاشة تشخيص الجهاز: بلاغ الهاتف يجب أن يكون قابلًا للتحقق (أي بناء؟ أي خط؟ أي عرض لوحة؟ أين ذهبت اللمسة؟) */
function buildTag() { const b = (typeof __BUILD__ === 'undefined') ? 'dev' : __BUILD__; const t = document.createElement('div'); t.id = 'bld';
  t.textContent = 'v' + b; t.style.cssText = 'position:fixed;left:6px;bottom:4px;z-index:99998;font:600 10px/1.2 "Readex Pro",sans-serif;color:#0d2a3f;background:#fff7e0cc;border-radius:6px;padding:2px 5px;pointer-events:none;direction:ltr'; document.body.appendChild(t);
  let on = false; try { on = new URLSearchParams(location.search).has('diag') || localStorage.getItem('bhl_diag') === '1'; } catch (e) { }
  if (!on) return; const p = document.createElement('div'); p.id = 'diagp';
  p.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99999;background:#000c;color:#9f9;font:10px/1.35 monospace;padding:6px 8px;border-radius:8px;direction:ltr;white-space:pre;pointer-events:none;max-width:44vw;opacity:.94';
  document.body.appendChild(p);
  if (window.caches && caches.keys) caches.keys().then(k => { window.__swCaches = k.join(','); }).catch(() => { });
  const tick = () => { const c = document.querySelector('canvas.cl-cv'), q = window.__pt, ink = window.__colour_ink ? window.__colour_ink() : null, k = window.__ptc || {};
    const r = c ? c.getBoundingClientRect() : null;
    p.textContent = ['build ' + b, 'dpr ' + devicePixelRatio + ' vp ' + innerWidth + 'x' + innerHeight, 'stage ' + (stage ? stage.style.transform : '-'),
      'cv ' + (c ? c.clientWidth + '/' + c.offsetWidth + ' cl' + c.clientLeft + ' rect' + Math.round(r.width) + 'x' + Math.round(r.height) : 'none'),
      'font ' + (document.fonts ? [...document.fonts].filter(f => /Readex/.test(f.family)).map(f => f.weight + ':' + f.status).join(',') : '-'),
      'face ' + (window.__colourFace ? (() => { const f = window.__colourFace(); return (f.ok ? 'REAL ' : 'FALLBACK ') + f.w + '/' + f.miss; })() : '-'),
      'occ ' + (window.__colour ? window.__colour.OCC.length + ' parts' + (window.__colour_parts || []).length : '-'),
      'mask ' + (store.s.colourInkMask || 'on') + ' brush ' + (store.s.colourBrush || 26),
      'sw ' + (navigator.serviceWorker && navigator.serviceWorker.controller ? 'CTRL ' + navigator.serviceWorker.controller.scriptURL.replace(location.origin, '') : 'none') + ' caches ' + (window.__swCaches || '-'),
      'ev d' + (k.down || 0) + ' m' + (k.move || 0) + ' u' + (k.up || 0) + ' x' + (k.cancel || 0),
      'last ' + (q ? q.type + ' c(' + Math.round(q.c[0]) + ',' + Math.round(q.c[1]) + ')' + (q.k ? ' k(' + Math.round(q.k[0]) + ',' + Math.round(q.k[1]) + ')' : '') + ' w' + q.w : '-'),
      'ink ' + (ink ? Math.round(ink.x) + ',' + Math.round(ink.y) + ' n' + ink.n : '-')].join('\n'); };
  tick(); setInterval(tick, 400); }
function fit() { const s = Math.min(innerWidth / 1366, innerHeight / 768); stage.style.transform = `scale(${s})`; stage.style.left = (innerWidth - 1366 * s) / 2 + 'px'; stage.style.top = (innerHeight - 768 * s) / 2 + 'px'; }
(async () => { await loadData(); await loadNameMap(); await loadUiAudio(); try { const r = await fetch('assets/data/letter_art.json'); if (r.ok) ART = createLetterArt(await r.json()); } catch (e) { } applyPath(DATA, getPath()); stage = $('#stage'); applyCalm(); view = $('#view'); addEventListener('resize', fit); fit(); try { buildTag(); } catch (e) { } top(); window.__hub = { audio, home, letterHome, play, DATA, store, GAMES, openLetter: id => letterHome(DATA.letters.find(l => l.id === id)), openGame: (gid, id) => play(GAMES.find(g => g.id === gid), DATA.letters.find(l => l.id === id)) }; window.__exploreProto = (n, id) => play(exploreProtoGame(n), DATA.letters.find(l => l.id === (id || 1))); /* PROTOTYPE entry for the Explore scene; the real hub entry is the bag lead's */ window.__hubReady = true; })();
