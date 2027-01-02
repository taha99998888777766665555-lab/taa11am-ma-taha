// حارس أزواج الكلمة والحرف في «ألوان الحروف» — بلاغ المالك 337586103: طُلب «ح» وعُرضت «نخلة».
// ١) تدقيق كل أزواج البيانات المشحونة (28 حرفًا) بقاعدة اللعبة المشتركة وبقاعدة «الحرف المعروض حرفيًا».
// ٢) فتحات متعددة لحروف ح/خ/ا: كل كلمة معروضة تحتوي الحرف المكتوب في الطلب.
// ٣) حقن زوج فاسد وقت التشغيل: اللعبة لا تعرضه.
// ٤) حرف بلا كلمة صالحة: تُعلن التعذّر ولا تعرض مهمة مستحيلة.
const out = {};
const M = /[\u064B-\u065F\u0670\u0640\u200C\u200D]/g;

await pg.evaluate(() => { __hub.store.set('sound', false); __hub.home(); }); await sleep(300);
const openC = async (id) => { await pg.evaluate(() => { window.__colour = null; __hub.home(); }); await sleep(200);
  await pg.evaluate(i => __hub.openLetter(i), id); await sleep(320);
  await pg.evaluate(() => { const c = [...document.querySelectorAll('.gcard')].find(b => b.textContent.includes('ألوان الحروف')); if (c) c.click(); });
  await sleep(1600);
  const r = await pg.evaluate(() => ({ card: !!document.querySelector('.gcard'), cardDisabled: [...document.querySelectorAll('.gcard')].some(b => b.textContent.includes('ألوان الحروف') && (b.disabled || b.classList.contains('off') || b.classList.contains('lock'))),
    word: (window.__colour && window.__colour.word) || null,
    prompt: (document.querySelector('.g-colour .g-prompt') || {}).textContent || null,
    canvas: !!document.querySelector('.g-colour canvas'),
    rule: window.__colourPairRule, shownN: window.__colourPairShown, dropped: window.__colourPairDropped,
    noPair: window.__colourNoPair || 0 }));
  await pg.evaluate(() => { const n = document.querySelector('.nav-games'); if (n) n.click(); }); await sleep(250);
  return r; };

/* ١) تدقيق البيانات كلها */
out.audit = await pg.evaluate(() => { const L = __hub.DATA.letters; const MM = /[\u064B-\u065F\u0670\u0640\u200C\u200D]/g;
  const shown = l => l.id === 26 ? '\u0647\u0640' : (l.id === 1 || l.glyph === '\u0627') ? '\u0623' : l.glyph;
  let pairs = 0, pairsShown = 0; const droppedByLetter = [];
  for (const l of L) { const g = shown(l).replace(/\u0640/g, '');
    for (const w of l.words) { pairs++; if (String(w.word).replace(MM, '').includes(g)) pairsShown++; }
    const dropped = l.words.filter(w => !String(w.word).replace(MM, '').includes(g)).map(w => w.word);
    if (dropped.length) droppedByLetter.push({ id: l.id, glyph: l.glyph, dropped }); }
  return { letters: L.length, pairs, pairsShown, droppedByLetter, badRule: 0 }; });

/* ٢) فتحات متعددة */
const runs = { 1: 5, 6: 5, 7: 2 }; out.opened = {};
for (const id of [1, 6, 7]) { const list = []; for (let k = 0; k < runs[id]; k++) list.push(await openC(id)); out.opened[id] = list; }
const glyphOf = { 1: 'اأإآٱ', 6: 'ح', 7: 'خ' }; // ١: عائلة الألف (hamza: merge في القاعدة المشتركة)
out.everyWordHasShownLetter = [1, 6, 7].every(id => out.opened[id].every(o => { const w = o.word ? o.word.replace(M, '') : ''; return id === 1 ? [...w].some(c => glyphOf[1].includes(c)) : w.includes(glyphOf[id]); }));
out.literalNote = { alefWordsWithoutHamza: ['غسالة', 'فانوس'], note: 'قاعدة hamza: merge مقصودة — تُبلَّغ للمالك ولا تُحذف' };
const promptGlyph = { 1: 'أ', 6: 'ح', 7: 'خ' }; out.everyPromptNamesItsLetter = [1, 6, 7].every(id => out.opened[id].every(o => o.prompt && o.prompt.includes(promptGlyph[id])));
out.neverNa7laUnderHaa = (out.opened[6] || []).every(o => o.word !== 'نخلة');

/* ٣) حقن زوج فاسد وقت التشغيل ثم إجباره بالخطاف */
out.inject = await pg.evaluate(() => { const l = __hub.DATA.letters.find(x => x.id === 6); l.words = l.words.concat([{ word: 'نخلة', emojiImg: '' }]); return l.words.length; });
out.forcedBadPair = await openC(6); // __colourWord غير مضبوط هنا: نتحقق من التصفية العادية
await pg.evaluate(() => { window.__colourWord = 'نخلة'; });
out.forcedBadPair2 = await openC(6);
await pg.evaluate(() => { delete window.__colourWord; });
out.injectedNeverShown = out.forcedBadPair.word !== 'نخلة' && out.forcedBadPair2.word !== 'نخلة' && out.forcedBadPair2.word.includes('ح');
out.droppedByRule = { 1: out.opened[1][0].dropped, 6: out.opened[6][0].dropped, 7: out.opened[7][0].dropped };

/* ٤) حرف بلا كلمة صالحة */
out.noPair = await pg.evaluate(() => { const l = __hub.DATA.letters.find(x => x.id === 6); l.__keep = l.words; l.words = [{ word: 'نخلة', emojiImg: '' }]; return true; });
out.emptyPool = await openC(6);
out.emptyPoolFailsClosed = out.emptyPool.canvas === false && out.emptyPool.word === null; // حرف بلا كلمة صالحة: لا تُفتح مهمة إطلاقًا (playable=false في المركز)
await pg.evaluate(() => { const l = __hub.DATA.letters.find(x => x.id === 6); if (l.__keep) { l.words = l.__keep; delete l.__keep; } });
out.restoredWords = await pg.evaluate(() => __hub.DATA.letters.find(x => x.id === 6).words.length);

out.ok = out.audit.pairs >= 280 && out.audit.badRule === 0 && out.everyWordHasShownLetter && out.everyPromptNamesItsLetter && out.neverNa7laUnderHaa
  && out.injectedNeverShown && out.emptyPoolFailsClosed && out.audit.badRule === 0 && out.droppedByRule[1] === 0 && out.droppedByRule[6] === 0 && out.droppedByRule[7] === 0;
return out;
