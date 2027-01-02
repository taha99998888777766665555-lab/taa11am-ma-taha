// Letter audio routing (audio lane). Pure: no DOM, no store, node-testable.
// path 'sound' = the letter SOUND with fatha (existing recordings, l._sound0). path 'name' = the letter NAME (data/letter_name_audio.json {id:url}).
// Rules: one function decides; no fallback between paths; a missing name recording is SILENT (null), never the sound file; old recordings are retired
// by adding them to the single list assets/data/pending_audio.json with reason "archived_replaced" (files stay on disk, student playback blocked, teacher preview still works).
const base = u => String(u || '').split('?')[0].split('#')[0];
export const normPath = p => (p === 'name' ? 'name' : 'sound');
export function resolveLetterAudio(letter, path, names) {
  if (!letter) return null;
  if (normPath(path) === 'name') { const u = names && names[String(letter.id)]; return typeof u === 'string' && u ? u : null; }
  const s = letter._sound0 !== undefined ? letter._sound0 : letter.sound;
  return typeof s === 'string' && s ? s : null;
}
// true when url is a letter SOUND file (old recording) that must not be heard on the name path (accidental fallback guard)
export function isLetterSoundUrl(url, letters) {
  const b = base(url); if (!b) return false;
  return (letters || []).some(l => { const s = l._sound0 !== undefined ? l._sound0 : l.sound; return s && base(s) === b; });
}
export function studentMayPlay(url, path, letters, names) {
  if (normPath(path) !== 'name') return true;
  if (!isLetterSoundUrl(url, letters)) return true;
  // a name recording that happens to equal a sound file would be a data error: only allowed if registered as a name
  return Object.values(names || {}).some(n => base(n) === base(url));
}
// archive entries for pending_audio.json from a list of old paths that now have an approved replacement
export const archiveEntries = (paths, word = '') => (paths || []).map(p => ({ path: p, word, reason: 'archived_replaced' }));
// ---- prompt sequences (phrase, then the chosen letter audio). Fail closed: no recording present = nothing plays (never the old phrase, never the letter alone).
export function promptUrls(id, letterUrl, present, withLetter) {
  if (!id || !present || present[id] !== true) return [];
  const u = ['assets/audio/ui/' + id + '.mp3'];
  if (withLetter && typeof letterUrl === 'string' && letterUrl) u.push(letterUrl);
  return u;
}
// One sequence at a time; cancel() (leave activity, stop button, any other voice) stops the rest. play(url) resolves when that clip ends or is stopped.
export function makeSequencer(play) {
  let tok = 0;
  return { cancel() { tok++; }, async run(urls) { const t = ++tok; for (const u of urls || []) { if (t !== tok) return false; await play(u); } return t === tok; } };
}
