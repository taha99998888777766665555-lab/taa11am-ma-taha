// Option cards for the missing-letter game (pure, node-testable). Two cards must never LOOK the same: for letters that do not join to the next letter
// the ZWJ-prefixed forms (medial/final) print exactly like the plain letter, so for those letters any form whose text with U+200D and U+0640 removed equals the correct (or an already chosen) card is dropped.
// Letters that DO join to the next letter keep exact-text comparison: their initial/medial forms look different from the isolated one even though stripping ZWJ would make the text equal.
export const visualKey = t => String(t || '').replace(/[\u200D\u0640]/g, '');
// F = forms(letter), k = correct form name, order = form names in the order to try, max = total number of form cards (correct included), joinsNext = letter joins to the next letter
export function formOptions(F, k, order, max, joinsNext) {
  const same = joinsNext ? (a, b) => a === b : (a, b) => visualKey(a) === visualKey(b);
  const opts = [{ t: F[k], ok: true, form: k }];
  for (const kk of order) if (opts.length < max && !opts.some(o => same(o.t, F[kk]))) opts.push({ t: F[kk], ok: false, form: kk });
  return opts;
}
// Full tray: form cards + other-letter cards (glyph strings in `others`, already shuffled). Always >= 3 cards and at least one other letter; no two cards look alike.
export function trayOptions(F, k, order, max, joinsNext, others) {
  const opts = formOptions(F, k, order, max, joinsNext);
  for (const t of others) { if (opts.length >= 3 && opts.some(o => o.form === 'other')) break; if (!opts.some(o => visualKey(o.t) === visualKey(t))) opts.push({ t, ok: false, form: 'other' }); }
  return opts;
}

