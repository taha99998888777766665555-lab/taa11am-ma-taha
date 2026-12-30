// ONE central rule and ONE list for audio that students must never hear (synthetic or unapproved voices).
// The list is the JSON file assets/data/pending_audio.json (path, word, reason per recording). There is no second list in code.
// Used by the hub (core.audio.voice), the lion station page, station.js and the wheel. Blocks AUDIO ONLY, never words or pictures. Files stay on disk.
// FAIL CLOSED: until the list has loaded successfully, nothing is allowed for students. If it fails to load, student playback stays blocked.
// Teacher preview passes teacher=true; that is only reachable from the teacher panel (never from a URL parameter).
export const BLOCKED_LIST_URL = 'assets/data/pending_audio.json';
const state = { ok: false, list: [], error: '' };
const base = u => String(u || '').split('?')[0].split('#')[0].split('/').pop().replace(/\.[a-z0-9]+$/i, '');
export const blockedState = () => ({ ok: state.ok, n: state.list.length, error: state.error });
export function setBlockedList(list) { if (Array.isArray(list)) { state.list = list; state.ok = true; state.error = ''; } else { state.list = []; state.ok = false; state.error = 'bad list'; } return state.ok; }
export async function loadBlockedList(url = BLOCKED_LIST_URL) { try { const r = await fetch(url, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return setBlockedList(await r.json()); } catch (e) { state.list = []; state.ok = false; state.error = String(e.message || e); return false; } }
export function isBlockedAudio(url) {
  if (!state.ok) return true; // fail closed
  const b = base(url);
  if (!b) return false;
  return state.list.some(p => p && base(p.path) === b);
}
// G4 is a playback hold, including preview; older rows keep the existing preview rule.
export function isG4PlaybackHeld(url) {
  const b = base(url);
  return !!b && state.list.some(p => p && base(p.path) === b && String(p.reason || '').startsWith('g4_letter_sound_hold '));
}
export function studentCanHear(url, teacher) { return teacher ? !isG4PlaybackHeld(url) : !isBlockedAudio(url); }
