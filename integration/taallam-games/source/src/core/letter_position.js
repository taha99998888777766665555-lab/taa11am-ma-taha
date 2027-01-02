// ONE shared letter-position rule (owner directive 2026-12-04): Takeoff, Colors, Wheel discrimination and any other game ask this module, never their own check.
// API: contains(word, letter, opts) -> bool; positions(word, letter, opts) -> [{index, char, form}] ; form = initial|medial|final|isolated (joining form inside its word).
// opts: hamza: 'merge' (default: the alef family ا أ إ آ ٱ is one target) | 'strict' (the target char must match exactly: أ finds only أ, ا only ا, آ only آ).
//       taMarbuta: false (default) | true: ة counts for ت.   maqsura: false (default) | true: ى counts for ي.   hamzaCarriers: false (default) | true: ؤ counts for و, ئ for ي.
// Diacritics (064B-065F, 0670), tatweel (0640) and ZWJ/ZWNJ are ignored for matching and joining. Letters are never invented or stripped otherwise. No grammar, no word list.
const MARKS = /[\u064B-\u065F\u0670\u0640\u200C\u200D]/;
const ALEF = new Set(['ا', 'أ', 'إ', 'آ', 'ٱ']);
const NO_JOIN_NEXT = new Set(['ا', 'أ', 'إ', 'آ', 'ٱ', 'د', 'ذ', 'ر', 'ز', 'و', 'ؤ', 'ة', 'ى', 'ء']); // never connect to the following letter
const isLetter = (c) => /[\u0621-\u064A\u0671]/.test(c);
export const isAlef = (c) => ALEF.has(c);
export function normTarget(letter) { const t = [...String(letter || '')].find((c) => isLetter(c)); return t || ''; }
function match(ch, target, o) {
  if (ALEF.has(target)) { if (!ALEF.has(ch)) return false; return o.hamza === 'strict' ? (ch === target || (target === 'ا' && ch === 'ٱ')) : true; }
  if (ch === target) return true;
  if (o.taMarbuta && target === 'ت' && ch === 'ة') return true;
  if (o.maqsura && target === 'ي' && ch === 'ى') return true;
  if (o.hamzaCarriers && ((target === 'و' && ch === 'ؤ') || (target === 'ي' && ch === 'ئ'))) return true;
  return false;
}
export function positions(word, letter, opts) {
  const o = Object.assign({ hamza: 'merge', taMarbuta: false, maqsura: false, hamzaCarriers: false }, opts || {});
  const target = normTarget(letter); if (!target) return [];
  const chars = [...String(word || '')].map((c, i) => ({ c, i })).filter((x) => !MARKS.test(x.c)); // marks dropped, original string index kept
  const out = [];
  for (let k = 0; k < chars.length; k++) {
    const ch = chars[k].c; if (!isLetter(ch) || !match(ch, target, o)) continue;
    const prev = k > 0 && isLetter(chars[k - 1].c) && !NO_JOIN_NEXT.has(chars[k - 1].c);
    const next = k < chars.length - 1 && isLetter(chars[k + 1].c) && !NO_JOIN_NEXT.has(ch);
    out.push({ index: chars[k].i, char: ch, form: prev && next ? 'medial' : prev ? 'final' : next ? 'initial' : 'isolated' });
  }
  return out;
}
// The shape of the target letter AS WRITTEN in this word (first match): أرنب -> 'أ', غسالة -> 'ا', آية -> 'آ'. null when absent. Use it to highlight the right glyph; never to decide a match.
export const shapeIn = (word, letter, opts) => { const p = positions(word, letter, opts)[0]; return p ? p.char : null; };
export const contains = (word, letter, opts) => positions(word, letter, opts).length > 0;
export const count = (word, letter, opts) => positions(word, letter, opts).length;
export default { shapeIn, contains, positions, count, isAlef, normTarget };
