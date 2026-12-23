// Every game, with ways to narrow them down.
import { h, fill, toast } from '../../ui/dom.js';
import { icon } from '../../ui/icons.js';
import { GAMES, byId } from '../games/registry.js';
import { gameCover } from '../cover.js';
import { state } from '../../state.js';
import { SKILLS, SKILL_LABELS } from '../../../shared/game-contract.js';
import { LENGTHS, MOODS, matches, minutesOf, recentGames } from '../../../shared/browse.js';
import { parseSeedCode } from '../../../shared/rng.js';

const chosen = { q: '', skill: '', length: '', mood: '', fav: false }; // kept while the app is open

export function gameCard({ meta }, { favs, onFav, compact = false }) {
  const on = favs.has(meta.id);
  return h('div', { class: `card game-card${compact ? ' compact' : ''}` },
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
    favs = new Set(state.settings.favourites); draw(); document.querySelector(`.fav[aria-label^="${CSS.escape(byId(id).meta.name)}:"]`)?.focus({ preventScroll: true });
  };
  const opts = { get favs() { return favs; }, onFav };
  const top = h('div', {}); const count = h('span', { class: 'muted', role: 'status' }); const grid = h('div', {});
  const pick = (key, label, list) => {
    const box = h('select', { 'aria-label': label, onchange: (e) => { chosen[key] = e.target.value; draw(); } }, h('option', { value: '' }, label), list.map(([v, t]) => h('option', { value: v, selected: chosen[key] === v }, t)));
    return box;
  };
  const selects = [pick('skill', 'Any skill', SKILLS.map((s) => [s, SKILL_LABELS[s]])), pick('length', 'Any length', LENGTHS), pick('mood', 'Any mood', MOODS)];
  const filter = h('input', { type: 'search', value: chosen.q, placeholder: 'Find a game', 'aria-label': 'Find a game', oninput: () => { chosen.q = filter.value; draw(); } });
  const favBtn = h('button', { class: 'btn', type: 'button', onclick: () => { chosen.fav = !chosen.fav; draw(); } }, icon('heart'), 'Favourites');
  const clearBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => { Object.assign(chosen, { q: '', skill: '', length: '', mood: '', fav: false }); filter.value = ''; selects.forEach((s) => { s.value = ''; }); draw(); filter.focus(); } }, 'Clear');

  function draw() {
    const any = chosen.q.trim() || chosen.skill || chosen.length || chosen.mood || chosen.fav;
    favBtn.setAttribute('aria-pressed', String(chosen.fav)); clearBtn.hidden = !any;
    const found = GAMES.filter((g) => matches(g.meta, { ...chosen, favourites: chosen.fav ? favs : null }));
    count.textContent = any ? `${found.length} of ${GAMES.length} games` : `${GAMES.length} games`;
    const mine = GAMES.filter((g) => favs.has(g.meta.id));
    const row = (title, list) => (list.length ? h('section', { class: 'game-section' }, h('h2', {}, title), h('div', { class: 'game-row' }, list.map((g) => gameCard(g, { ...opts, favs, compact: true })))) : null);
    fill(top, any ? null : [row('Recently played', recent), row('Favourites', mine)]);
    if (any) {
      fill(grid, found.length ? h('div', { class: 'game-grid' }, found.map((g) => gameCard(g, { ...opts, favs })))
        : h('div', { class: 'card hero' }, h('p', {}, chosen.fav && !favs.size ? 'No favourites yet. The heart on a game adds it here.' : 'No game fits all of that. Take one filter away.')));
      return;
    }
    const tatham = (g) => g.meta.id.startsWith('tatham-');
    fill(grid, [...SKILLS.map((s) => [SKILL_LABELS[s], GAMES.filter((g) => !tatham(g) && g.meta.skills[0] === s)]), ['Simon Tatham’s puzzles', GAMES.filter(tatham), 'Classic logic puzzles by Simon Tatham and contributors (MIT licence).']]
      .filter(([, list]) => list.length).map(([title, list, note]) => h('section', { class: 'game-section' }, h('h2', {}, title), note ? h('p', { class: 'muted small' }, note) : null, h('div', { class: 'game-grid' }, list.map((g) => gameCard(g, { ...opts, favs }))))));
  }

  const seed = h('input', { type: 'text', placeholder: 'e.g. stroop:4:k9x2mf', 'aria-label': 'Seed code' });
  const openSeed = () => {
    const s = parseSeedCode(seed.value);
    if (!s || !byId(s.gameId)) { toast('That isn’t a valid seed code.'); return; }
    location.hash = `#/gym/play/${s.gameId}?d=${s.difficulty}&seed=${encodeURIComponent(s.seed)}`;
  };
  seed.addEventListener('keydown', (e) => { if (e.key === 'Enter') openSeed(); });
  el.append(h('div', { class: 'page wide' },
    h('div', { class: 'page-head' }, h('h1', {}, 'Games'), count),
    h('div', { class: 'game-filter' }, filter, selects, favBtn, clearBtn),
    top, grid,
    h('details', { class: 'seed-box' }, h('summary', {}, 'Play a seed code'), h('p', { class: 'muted small' }, 'Every round has a code. With the same code you get exactly the same puzzle, so you can repeat one or share it.'), h('div', { class: 'row' }, seed, h('button', { class: 'btn', type: 'button', onclick: openSeed }, 'Play')))));
  draw();
}
