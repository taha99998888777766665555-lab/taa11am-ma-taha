// Takeoff (passengers) round selection: pure functions, no DOM, so node tests can run them.
// Rule (owner directive 2026-12-04): a word is a correct passenger when it CONTAINS the target letter at ANY position.
// The decision is made only by the shared module src/core/letter_position.js (contains). Distractors must NOT contain it.
import { contains } from '../core/letter_position.js';
const OPTS = { hamza: 'merge' };
export const hasLetter = (l, w) => contains(w, l.glyph, OPTS);
// correct passengers: words with a picture that contain the target letter; animals first (as before)
export function goodPool(l) { const a = l.words.filter(w => w.emojiImg && hasLetter(l, w.word)); const an = a.filter(w => w.animal); return an.length >= 1 ? an.concat(a.filter(w => !w.animal)) : a; }
// distractors: pictured words from OTHER letters that do not contain the target letter anywhere (animals only, like before), deduplicated by word
export function badPool(l, letters, animalsOnly = true) { const seen = new Set(); const out = []; for (const x of letters) { if (x.id === l.id) continue; for (const w of x.words) { if (!w.emojiImg || (animalsOnly && !w.animal) || hasLetter(l, w.word) || seen.has(w.word)) continue; seen.add(w.word); out.push(w); } } return out; }
export function pickRound(l, letters, NG, shuffle) { const good = shuffle(goodPool(l)).slice(0, NG); let bad = shuffle(badPool(l, letters, true)).slice(0, Math.max(3, NG)); if (bad.length < Math.max(3, NG)) bad = shuffle(badPool(l, letters, false)).slice(0, Math.max(3, NG)); return { good, bad }; }
// on-screen prompt = the APPROVED instruction (owner 2026-12-04 17:11) and shows the GLYPH (shown form, e.g. هـ), never the written letter name (owner rule). The spoken line takes the letter from the audio layer.
export const PROMPT = (l, shown) => `ضَعْ فِي الطَّائِرَةِ كُلَّ كَلِمَةٍ فِيهَا حَرْفُ ${shown || l.glyph}`;
