// Per-letter character art. One table (assets/data/letter_art.json, built from the station art) answers "which picture stands for letter N".
// Never returns a fallback duck: a letter without art comes back with status 'missing' and null paths, so the game can show nothing/placeholder and the gap is visible.
// Usage: const art = createLetterArt(jsonData); art.artFor(5) -> { id, glyph, status:'present'|'approved'|'missing', character:'camel', kind:'animal'|'object', word, stand, happy, card }
// Load in the browser: createLetterArt(await (await fetch('assets/data/letter_art.json')).json())
export function createLetterArt(data) {
  const rows = new Map(((data && data.letters) || []).map(r => [Number(r.id), r]));
  const MISSING = id => ({ id: Number(id), glyph: null, status: 'missing', character: null, kind: null, word: null, stand: null, happy: null, card: null });
  return {
    artFor(id) { const r = rows.get(Number(id)); return r ? { ...r } : MISSING(id); },
    has(id) { const r = rows.get(Number(id)); return !!r && r.status !== 'missing' && !!r.stand; },
    missing() { return [...rows.values()].filter(r => r.status === 'missing' || !r.stand).map(r => r.id); },
    ids() { return [...rows.keys()]; },
  };
}
