// {letterDef}: the letter name as a definite GENITIVE noun, for slots like «حَرْفَ {letterDef}» / «بِحَرْفِ {letterDef}».
// Sun letters (first letter of the NAME is ت ث د ذ ر ز س ش ص ض ط ظ ل ن) assimilate the lam: no sukun on lam, shadda on the first letter (التَّاءِ).
// Moon letters keep «الْ» (الْبَاءِ). The last letter takes kasra. {letter} (the bare vocalised name) stays unchanged and is NOT replaced.
// Never apply it automatically in a nominative or accusative slot: those need a different case ending and are a separate decision.
const SUN = 'تثدذرزسشصضطظلن';
export function letterDef(l) {
  const n = l.nameV, f = String(l.name || '')[0];
  if (!n || !f) return '';
  const d = SUN.includes(f) ? 'ال' + n[0] + '\u0651' + n.slice(1) : 'ال\u0652' + n;
  return d + '\u0650';
}
// fills only {letterDef} (new variable). {letter} must still be filled by the caller as before.
export const fillLetterDef = (text, l) => String(text).split('{letterDef}').join(letterDef(l));
