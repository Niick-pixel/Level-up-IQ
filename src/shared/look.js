// How the app looks and what is where: checked here, so an odd settings file can't break the screen.
import { HEX } from './colour.js';

export const BACKDROPS = [['rings', 'Rings'], ['aurora', 'Aurora'], ['still', 'Still'], ['plain', 'Plain']];
export const TYPES = [['forty', 'Forty'], ['system', 'System'], ['serif', 'Serif'], ['rounded', 'Rounded'], ['mono', 'Mono']];
export const LOOK = { accentLife: '', accentGym: '', backdrop: 'rings', clarity: 85, radius: 100, space: 100, size: 100, type: 'forty' };
const RANGE = { clarity: [0, 100], radius: [20, 160], space: [60, 160], size: [85, 125] };
export const NAV = { life: ['home', 'today', 'week', 'calendar', 'focus', 'year', 'maps', 'notes', 'meds', 'me'], gym: ['home', 'train', 'games', 'chess', 'learn', 'review', 'stats'] };
export const ALWAYS = ['home', 'today', 'meds', 'train']; // can be moved, not hidden
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

export function cleanLook(v, base = LOOK) {
  const x = obj(v); const out = { ...LOOK, ...base };
  for (const k of ['accentLife', 'accentGym']) if (x[k] === '' || HEX.test(x[k])) out[k] = x[k].toLowerCase();
  if (BACKDROPS.some(([id]) => id === x.backdrop)) out.backdrop = x.backdrop;
  if (TYPES.some(([id]) => id === x.type)) out.type = x.type;
  for (const [k, [lo, hi]] of Object.entries(RANGE)) if (Number.isFinite(x[k])) out[k] = Math.min(hi, Math.max(lo, Math.round(x[k])));
  return out;
}

/** { life: [{ id, off }], gym: [...] } with every page exactly once; new pages turn up at their own place. */
export function cleanNav(v) {
  const out = {};
  for (const [space, ids] of Object.entries(NAV)) {
    const seen = new Set();
    const list = (Array.isArray(obj(v)[space]) ? v[space] : []).filter((n) => ids.includes(n?.id) && !seen.has(n.id) && seen.add(n.id)).map((n) => ({ id: n.id, off: Boolean(n.off) && !ALWAYS.includes(n.id) }));
    ids.forEach((id, i) => { if (!seen.has(id)) list.splice(i, 0, { id, off: false }); });
    out[space] = list;
  }
  return out;
}

export const COLS = 20;
/** A list of cards: [{ id, w, h }]. w in twentieths of the page, h in rows; h 0 fits the content. */
export function cleanBoard(v) {
  if (!Array.isArray(v)) return null;
  const seen = new Set();
  return v.filter((c) => typeof c?.id === 'string' && /^[a-z0-9-]{1,30}$/.test(c.id) && !seen.has(c.id) && seen.add(c.id)).slice(0, 40)
    .map((c) => ({ id: c.id, w: Math.min(COLS, Math.max(4, Math.round(Number(c.w)) || 5)), h: Math.min(40, Math.max(0, Math.round(Number(c.h)) || 0)) }));
}
export const BOARDS = ['life-home', 'life-today', 'life-calendar', 'life-year', 'gym-home', 'gym-stats'];
export function cleanBoards(v) {
  const out = {};
  for (const id of BOARDS) { const b = cleanBoard(obj(v)[id]); if (b) out[id] = b; }
  return out;
}

/** Saved setups: a name plus everything above. */
export function cleanSetups(v, themes) {
  return (Array.isArray(v) ? v : []).filter((s) => s && typeof s.name === 'string' && s.name.trim()).slice(0, 12).map((s) => ({
    name: s.name.trim().slice(0, 40), theme: themes.includes(s.theme) ? s.theme : 'night', look: cleanLook(s.look), nav: cleanNav(s.nav), boards: cleanBoards(s.boards),
  }));
}

/** Moves or resizes one card and returns a new list. */
export const moveCard = (list, id, to) => { const c = list.find((x) => x.id === id); if (!c) return list; const rest = list.filter((x) => x.id !== id); rest.splice(Math.max(0, Math.min(rest.length, to)), 0, c); return rest; };
export const sizeCard = (list, id, patch) => cleanBoard(list.map((c) => (c.id === id ? { ...c, ...patch } : c)));
