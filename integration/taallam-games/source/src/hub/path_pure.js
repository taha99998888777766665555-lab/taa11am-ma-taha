// Pure (no DOM, no store) parts of the hub plumbing, so node can test them. DISPLAY ONLY names: internal ids never change.
export const TITLES = { journey: 'مغامرة الأصدقاء', friend: 'عالم الاستكشاف', shoot: 'صياد الحروف', passengers: 'رحلة الإقلاع', sand: 'رمال الصحراء', colour: 'ألوان الحروف', ninja: 'نينجا الحروف', missing: 'الحرف المفقود', shapes: 'بناء الحروف', formsmem: 'أسرار الحروف', assemble: 'بازل الحروف', wheel: 'عجلة الحروف' };
export const gameTitle = (G) => TITLES[G.id] || G.title;
export const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA='; // 0-sample wav: the Letters path plays NOTHING until the approved name recording exists (never the old sound)
// Games and the hub read l.sound directly (shapes, ninja, assemble, hub top card, journey): the single switch point swaps that field per path. The original stays in l._sound0.
export function applyPathPure(DATA, path, names, win) {
  const p = path === 'name' ? 'name' : 'sound';
  for (const l of DATA.letters) { if (l._sound0 === undefined) l._sound0 = l.sound; const nm = names && names[String(l.id)]; l.sound = p === 'name' ? (nm || SILENT) : l._sound0; l._soundPath = p; if (p === 'name' && !nm && win) (win.__missingNameAudio = win.__missingNameAudio || new Set()).add(l.id); }
  return p;
}
