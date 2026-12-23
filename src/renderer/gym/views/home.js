// Gym's Home: streak, time, accuracy, what's due, and the skills that want attention.
import { h, fmtMinutes, plural, pct } from '../../ui/dom.js';
import { ring, segmented, pill, nothing, goTo } from '../../ui/kit.js';
import { icon } from '../../ui/icons.js';
import { makeBoard, pageHead, kpi } from '../../ui/board.js';
import { areaChart, spark, barsChart } from '../../ui/charts.js';
import { scoreCard } from '../../ui/score.js';
import { SKILLS, SKILL_LABELS } from '../../../shared/game-contract.js';
import { gymScore } from '../../../shared/score.js';
import { GAMES } from '../games/registry.js';
import { state, continueAt } from '../../state.js';

const date = (key, o = { day: 'numeric', month: 'short' }) => new Date(`${key}T12:00`).toLocaleDateString('en', { weekday: 'short', ...o });
const minutes = (d) => Math.round(d.ms / 60000);
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const TRAIN = () => goTo('Train', '#/gym/train/mix?go=1');
const noWeek = (d) => !d.days.slice(-7).some((x) => x.ms); const noDays = (d) => !d.days.slice(-98).some((x) => x.games || x.reviews); const noRounds = (d) => !SKILLS.some((k) => d.sum.ratings[k].n);
const trained = (d) => d.days.filter((x) => x.games || x.reviews).length; const START = 3; // days before a line means something
const since = (d) => { const from = d.days.findIndex((x) => x.ms); return from < 0 ? 0 : d.days.length - from; };
const nameOf = (id) => GAMES.find((g) => g.meta.id === id)?.meta.name || 'Keyword session';

export async function load() {
  const [sum, home, streak, srs, extra, reminders] = await Promise.all([window.api.statsSummary(), window.api.gymHome(), window.api.streak(), window.api.srsStats(), window.api.statsExtra(), window.api.reminderStatus().catch(() => null)]);
  const s = state.settings; const month = home.days.slice(-28);
  const score = gymScore({ days: month, goalMinutes: s.dailyGoalMinutes, rest: s.restDaysPerWeek, skills: SKILLS, ratings: sum.ratings, rounds: home.rounds, retention: srs.retention30d ?? null, reviews: month.reduce((a, d) => a + (d.reviews || 0), 0) });
  return { sum, days: home.days, rounds: home.rounds, streak, srs, extra, reminders, score, goal: s.dailyGoalMinutes, showStreaks: s.showStreaks, session: s.sessionMinutes };
}

export const CARDS = {
  time: { name: 'Time today', w: 5, h: 4, quiet: true, draw(d) { const m = d.sum.today.ms / 60000; return kpi('Trained today', [String(Math.floor(m)), h('small', {}, ` of ${d.goal} min`)], m >= d.goal ? 'Goal reached' : d.sum.today.games ? plural(d.sum.today.games, 'round') : 'Nothing yet today', ring(m / d.goal, 'Today’s goal')); } },
  streak: { name: 'Streak', w: 5, h: 4, quiet: true, draw: (d) => kpi('Streak', d.showStreaks ? [String(d.streak.current), h('small', {}, d.streak.current === 1 ? ' day' : ' days')] : 'Off', !d.showStreaks ? 'You turned streaks off' : d.streak.current ? `best ${d.streak.best}${d.streak.trainedToday ? '' : ', train today to keep it'}` : 'Train today to start one', h('div', { class: 'dots wide', role: 'img', 'aria-label': 'The last 14 days' }, d.days.slice(-14).map((x, i) => h('i', { class: [x.games || x.reviews ? 'on' : '', i === 13 ? 'today' : ''].filter(Boolean).join(' ') || null })))) },
  accuracy: { name: 'Accuracy', w: 5, h: 4, quiet: true, draw(d) { const r = d.rounds; if (!r.length) return [h('h2', {}, 'Accuracy, four weeks'), nothing('It shows here after your first round.', goTo('Pick a game', '#/gym/games'))]; const steps = r.length >= 8 ? Array.from({ length: 8 }, (_, i) => { const a = r.slice(Math.floor((i * r.length) / 8), Math.floor(((i + 1) * r.length) / 8)); return mean(a.map((x) => x.accuracy)); }) : [];
    return kpi('Accuracy, four weeks', [`${Math.round(mean(r.map((x) => x.accuracy)) * 100)}`, h('small', {}, ' %')], `over ${plural(r.length, 'round')}`, spark(steps, 'Accuracy over the last four weeks')); } },
  reviews: { name: 'Reviews', w: 5, h: 4, quiet: true, draw(d) { const due = d.srs.dueNow + d.srs.newAvailable; return h('div', { class: 'kpi' }, h('h2', {}, 'Reviews due'), h('div', { class: 'kpi-in' }, h('div', {}, h('div', { class: 'figure' }, String(due)), h('div', { class: 'small muted' }, d.srs.retention30d == null ? plural(d.srs.total, 'card') : `${pct(d.srs.retention30d)} remembered`)), due ? h('a', { class: 'btn small', href: '#/gym/review' }, 'Review') : null)); } },

  start: { name: 'Train', w: 7, h: 9, quiet: true, draw(d) { const done = d.sum.today.ms >= d.goal * 60000; const c = continueAt.get(); const due = d.reminders?.due;
    return h('div', { class: 'gym-start' }, h('h2', {}, done ? 'Goal reached. One more?' : 'Ready when you are'), h('p', { class: 'muted' }, 'A warm-up, a puzzle, memory and today’s keyword, leaning towards your weaker skills.'), h('a', { class: 'btn primary big-btn', href: '#/gym/train/mix?go=1' }, done ? `Another ${d.session} minutes` : `Start today’s ${d.session} minutes`, icon('arrow')),
      h('div', { class: 'row' }, due ? h('a', { class: 'btn small', href: '#/gym/train/checkin' }, `The ${due.time} check-in`) : null, c ? h('a', { class: 'btn small', href: `#${c.path}` }, `Continue: ${c.label}`) : null, h('a', { class: 'btn small', href: '#/gym/train' }, 'All ways to train'))); } },
  trend: { name: 'Minutes', w: 13, h: 9, short: (d) => trained(d) < START, actions: (d) => { if (since(d) <= 30 || trained(d) < START) return null; const seg = segmented({ label: 'Time', options: [['30', '30 days'], ['90', '90 days'], ['365', 'A year']], value: String(d.range), onChange: (v) => d.setRange(Number(v)) }); return seg; }, draw(d) {
    if (trained(d) < START) return nothing(`Your minutes add up here after ${START} days of training. ${plural(START - trained(d), 'day')} to go.`, TRAIN());
    const from = d.days.findIndex((x) => x.ms); const all = from < 0 ? [] : d.days.slice(Math.max(from, d.days.length - d.range)); let sum = 0; const data = all.map((x) => ({ label: date(x.date), value: (sum += minutes(x)) })); const active = all.filter((x) => x.games || x.reviews).length;
    return h('div', { class: 'trend-card' }, h('div', { class: 'trend-sum' }, h('span', { class: 'figure' }, fmtMinutes(sum * 60000)), h('span', { class: 'label' }, `added up over ${plural(active, 'active day')}`)), h('div', { class: 'trend-box' }, areaChart(data, { format: (v) => `${v}`, ariaLabel: 'Minutes trained, added up. Arrow keys read a day.' }))); } },
  score: { name: 'Forty score', w: 5, h: 9, short: (d) => d.score.score === null, draw: (d) => scoreCard(d.score) },
  weak: { name: 'Skills to work on', w: 5, h: 9, short: noRounds, draw(d) { if (noRounds(d)) return nothing('Your first rounds show where to start.'); const rows = SKILLS.map((k) => ({ k, r: d.sum.ratings[k].r, n: d.sum.ratings[k].n })).sort((a, b) => a.r - b.r || a.n - b.n);
    return h('div', { class: 'weak' }, rows.slice(0, 4).map((x) => h('a', { href: `#/gym/train/skill/${x.k}`, title: 'Three rounds of it' }, h('span', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, SKILL_LABELS[x.k]), h('span', { class: 'figure' }, String(Math.round(x.r)))), h('span', { class: 'meter' }, h('div', { style: { width: `${Math.min(100, Math.max(3, ((x.r - 800) / 1200) * 100))}%` } })), h('span', { class: 'small muted' }, x.n ? `${plural(x.n, 'round')}. Train it` : 'Not played yet. Try it')))); } },
  week: { name: 'Last seven days', w: 5, h: 9, short: noWeek, draw: (d) => noWeek(d) ? nothing('Nothing trained this week yet.', TRAIN()) : barsChart(d.days.slice(-7).map((x) => ({ label: date(x.date), short: date(x.date, {}), value: minutes(x), detail: `${date(x.date)}: ${plural(x.games, 'round')}` })), { format: (v) => `${v}`, ariaLabel: 'Minutes per day, last seven days' }) },
  days: { name: 'Last 20 weeks', w: 5, h: 9, short: noDays, draw(d) { if (noDays(d)) return nothing('Each day you train gets a square here.'); const lead = (new Date(`${d.days.at(-1).date}T12:00`).getDay() + 6) % 7; const xs = d.days.slice(-(13 * 7 + lead + 1)); const lv = (m) => (!m ? 0 : m < d.goal / 2 ? 1 : m < d.goal ? 2 : m < d.goal * 2 ? 3 : 4); const active = xs.filter((x) => x.games || x.reviews).length;
    return [h('div', { class: 'heat heat-14', role: 'img', 'aria-label': `${active} active days in the last 14 weeks` }, xs.map((x) => h('i', { class: `l${x.ms || !x.reviews ? lv(minutes(x)) : 1}`, title: `${date(x.date)}: ${fmtMinutes(x.ms)}` }))), h('p', { class: 'small muted', style: { margin: '12px 0 0' } }, `${plural(active, 'active day')}. Full colour is twice your goal.`)]; } },
  top: { name: 'Most played', w: 5, h: 9, draw(d) { const t = Object.entries(d.extra.gameCounts).filter(([id]) => id !== 'keyword-session').sort((a, b) => b[1] - a[1]).slice(0, 7); return t.length ? h('div', { class: 'weak' }, t.map(([id, n]) => h('a', { href: `#/gym/play/${id}` }, h('span', { class: 'row', style: { justifyContent: 'space-between' } }, h('b', {}, nameOf(id)), h('span', { class: 'figure' }, String(n))), h('span', { class: 'meter' }, h('div', { style: { width: `${(n / t[0][1]) * 100}%` } }))))) : h('p', { class: 'muted' }, 'Nothing yet.'); } },
};
CARDS.days.name = 'Last 14 weeks';
const FIRST = [['time', 5, 4], ['streak', 5, 4], ['accuracy', 5, 4], ['reviews', 5, 4], ['trend', 10, 8], ['start', 10, 8], ['score', 5, 8], ['weak', 5, 8], ['week', 5, 8], ['days', 5, 8]].map(([id, w, x]) => ({ id, w, h: x }));

export async function renderHome(view) {
  let range = 90; try { range = Number(localStorage.getItem('gym.days')) || 90; } catch { /* fine */ }
  const cards = Object.fromEntries(Object.entries(CARDS).map(([id, c]) => [id, { ...c, part: (d) => [d.range, d.stamp] }]));
  const board = makeBoard({ id: 'gym-home', cards, first: FIRST });
  const d = await load(); Object.assign(d, { range, stamp: 0, setRange(n) { d.range = n; try { localStorage.setItem('gym.days', n); } catch { /* fine */ } board.update(d); } });
  view.append(h('div', { class: 'page wide home' }, pageHead('Gym', d.sum.totals.games ? `${plural(d.sum.totals.games, 'round')} and ${fmtMinutes(d.sum.totals.ms)} of thinking so far.` : 'Your brain’s gym. Every number here starts with your first round.', pill('Games', () => { location.hash = '#/gym/games'; }), pill('Stats', () => { location.hash = '#/gym/stats'; }), board.button), board.el));
  board.update(d);
  return () => board.stop();
}
