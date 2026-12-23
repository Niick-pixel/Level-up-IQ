// Every game, with ways to narrow them down.
import { h, fill, toast } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { sheet } from '../../ui/kit.js';
import { shelf } from '../../ui/pages.js';
import { GAMES, byId } from '../games/registry.js';
import { gameCover } from '../cover.js';
import { state } from '../../state.js';
import { SKILLS, SKILL_LABELS } from '../../../shared/game-contract.js';
import { LENGTHS, MOODS, matches, minutesOf, recentGames } from '../../../shared/browse.js';
import { parseSeedCode } from '../../../shared/rng.js';

const chosen = { q: '', length: '', mood: '', tab: '' }; // kept while the app is open

export function gameCard({ meta }, { favs, onFav, compact = false }) {
  const on = favs.has(meta.id);
  return h('div', { class: `lg-card game-card${compact ? ' compact' : ''}` },
    h('a', { href: `#/gym/play/${meta.id}`, title: meta.blurb },
      gameCover(meta),
      h('span', { class: 'kw-term' }, meta.name),
      compact ? null : h('span', { class: 'muted small blurb' }, meta.blurb),
      h('span', { class: 'label' }, `${SKILL_LABELS[meta.skills[0]]} · ${minutesOf(meta)}${meta.offline === false ? ' · needs internet at first' : ''}`)),
    h('button', { class: 'icon-btn fav', type: 'button', 'aria-pressed': String(on), 'aria-label': `${meta.name}: favourite`, title: on ? 'Remove from favourites' : 'Add to favourites', onclick: () => onFav(meta.id) }, icon('heart')));
}

export async function renderGames(el) {
  const recent = recentGames((await window.api.mixContext()).recent).map(byId).filter(Boolean);
  let favs = new Set(state.settings.favourites || []);
  const onFav = async (id) => {
    const next = new Set(favs); if (!next.delete(id)) next.add(id);
    try { state.settings = await window.api.setSettings({ favourites: [...next] }); } catch (err) { toast(`Couldn’t save that: ${err.message}`); return; }
    favs = new Set(state.settings.favourites); draw(true); document.querySelector(`.fav[aria-label^="${CSS.escape(byId(id).meta.name)}:"]`)?.focus({ preventScroll: true });
  };
  const opts = { get favs() { return favs; }, onFav };
  const count = h('span', { class: 'muted', role: 'status' }); const box = shelf({ minW: 216, height: 158, label: 'Games' }); const none = h('div', { class: 'lg-card hero', hidden: true });
  const pick = (key, label, list) => h('select', { 'aria-label': label, onchange: (e) => { chosen[key] = e.target.value; draw(); } }, h('option', { value: '' }, label), list.map(([v, t]) => h('option', { value: v, selected: chosen[key] === v }, t)));
  const selects = [pick('length', 'Any length', LENGTHS), pick('mood', 'Any mood', MOODS)];
  const filter = h('input', { type: 'search', value: chosen.q, placeholder: 'Find a game', 'aria-label': 'Find a game', oninput: () => { chosen.q = filter.value; draw(); } });
  const clearBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => { Object.assign(chosen, { q: '', length: '', mood: '', tab: '' }); filter.value = ''; selects.forEach((s) => { s.value = ''; }); draw(); filter.focus(); } }, 'Clear');

  const tatham = (g) => g.meta.id.startsWith('tatham-');
  const TABS = { '': { name: 'All', has: () => true }, recent: { name: 'Recent', has: (g) => recent.includes(g) }, fav: { name: 'Favourites', has: (g) => favs.has(g.meta.id) }, ...Object.fromEntries(SKILLS.map((s) => [s, { name: SKILL_LABELS[s], has: (g) => !tatham(g) && g.meta.skills[0] === s }])), tatham: { name: 'Simon Tatham', has: tatham } };
  const tabs = new Map(Object.entries(TABS).map(([id, t]) => [id, h('button', { class: 'chip', type: 'button', onclick: () => { chosen.tab = id; draw(); } }, t.name, h('span', { class: 'n' }))]));

  function draw(keep = false) {
    const fits = GAMES.filter((g) => matches(g.meta, { q: chosen.q, length: chosen.length, mood: chosen.mood })); const tab = TABS[chosen.tab] || TABS[''];
    for (const [id, b] of tabs) { const n = fits.filter(TABS[id].has).length; b.lastChild.textContent = ` ${n}`; b.setAttribute('aria-pressed', String(id === chosen.tab)); }
    const found = chosen.tab === 'recent' ? recent.filter((g) => fits.includes(g)) : fits.filter(tab.has);
    clearBtn.hidden = !(chosen.q.trim() || chosen.length || chosen.mood || chosen.tab);
    count.textContent = `${found.length} of ${GAMES.length} games`;
    none.hidden = found.length > 0; fill(none, h('p', {}, chosen.tab === 'fav' && !favs.size ? 'No favourites yet. The heart on a game adds it here.' : chosen.tab === 'recent' && !recent.length ? 'Games you play turn up here.' : 'No game fits all of that. Take one filter away.'));
    box.show(found, (g) => gameCard(g, { ...opts, favs, compact: true }), { keep });
  }

  const seed = h('input', { type: 'text', placeholder: 'e.g. stroop:4:k9x2mf', 'aria-label': 'Seed code' });
  const openSeed = () => {
    const s = parseSeedCode(seed.value);
    if (!s || !byId(s.gameId)) { toast('That isn’t a valid seed code.'); return false; }
    location.hash = `#/gym/play/${s.gameId}?d=${s.difficulty}&seed=${encodeURIComponent(s.seed)}`; return true;
  };
  const code = () => sheet((close) => [h('h2', {}, 'Play a seed code'), h('p', { class: 'muted' }, 'Every round has a code. With the same code you get exactly the same puzzle, so you can repeat one or share it.'), h('form', { class: 'row', onsubmit: (e) => { e.preventDefault(); if (openSeed()) close(); } }, seed, h('button', { class: 'btn primary', type: 'submit' }, 'Play'))], { label: 'Play a seed code' });
  el.append(h('div', { class: 'page fills games-page' },
    h('div', { class: 'page-head' }, h('h1', {}, 'Games'), count, h('div', { class: 'game-filter' }, filter, selects, clearBtn, h('button', { class: 'btn', type: 'button', onclick: code }, 'Seed code'))),
    h('div', { class: 'game-tabs', role: 'group', 'aria-label': 'Kinds of games' }, [...tabs.values()]), none, box.el));
  draw();
  return () => box.stop();
}
