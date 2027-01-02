// Hub plumbing (owner directive 2026-12-04): 3 sections, the sound|name path flag, display names of the 12 games, the wheel as the 12th activity, the Mesk entry.
// DISPLAY ONLY: internal ids (journey, friend, shoot, passengers, sand, colour, ninja, missing, shapes, formsmem, assemble, wheel) never change.
import { el, store } from '../core/core.js';
import { TITLES, gameTitle, SILENT, applyPathPure } from './path_pure.js';
export { TITLES, gameTitle };
export const SECTIONS = { sound: 'الأصوات', name: 'الحروف' };
// ---- path flag: 'sound' (the letter SOUND with fatha, existing recordings) or 'name' (the letter NAME). One store key, one switch point.
export const getPath = () => (store.s.path === 'name' ? 'name' : 'sound');
let NAMES = {}; // { "<letter id>": "assets/audio/...mp3" } from data/letter_name_audio.json once the owner has generated and approved the 28 names
export async function loadNameMap() { try { const r = await fetch('data/letter_name_audio.json'); NAMES = r.ok ? await r.json() : {}; } catch (e) { NAMES = {}; } window.__nameMap = NAMES; /* audio guard (core.js) recognises registered name files through this */ }
export const nameUrl = (l) => NAMES[String(l.id)] || null;
export function applyPath(DATA, path) { return applyPathPure(DATA, path, NAMES, window); }
export function setPath(DATA, p) { const v = p === 'name' ? 'name' : 'sound'; store.set('path', v); return applyPath(DATA, v); }
// ---- wheel as the 12th activity: the existing wheel page in an iframe, opened on the chosen letter, same path. No copy of the wheel code.
export const wheel = {
  id: 'wheel', title: TITLES.wheel,
  icon: '<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="26" fill="#fff7e0" stroke="#e8a21c" stroke-width="5"/><g stroke="#4fb3ff" stroke-width="4"><path d="M32 8v48M8 32h48M15 15l34 34M49 15L15 49"/></g><circle cx="32" cy="32" r="8" fill="#ff7a45"/></svg>',
  mount(box, ctx) {
    const f = el('iframe', 'wheelframe'); f.src = 'wheel/index.html?embed=1&letter=' + encodeURIComponent(ctx.letter.glyph === 'ا' ? 'أ' : ctx.letter.glyph) + '&path=' + getPath(); f.allow = 'autoplay'; f.title = TITLES.wheel; box.classList.add('gbox-wheel') /* small screens: the header is 92 px tall there, the wheel frame must start under it (CSS .gbox-wheel) */; box.appendChild(f);
    return { destroy() { try { f.src = 'about:blank'; } catch (e) { } f.remove(); } };
  },
};
// ---- Mesk world entry. data/mesk_entry.json {"url": "..."} is written only when a student-ready Mesk build exists; until then the tile opens a labelled placeholder (no harness page, no debug tools in front of students).
export const MESK_ICON = '<svg viewBox="0 0 64 64"><rect x="8" y="22" width="48" height="34" rx="4" fill="#d9a066"/><path d="M4 26L32 6l28 20z" fill="#c0392b"/><rect x="26" y="36" width="12" height="20" fill="#7a4a21"/></svg>'; // TEMP code-drawn icon
export async function meskUrl() { try { const r = await fetch('data/mesk_entry.json'); if (!r.ok) return null; const j = await r.json(); return j && typeof j.url === 'string' && j.url ? j.url : null; } catch (e) { return null; } }
