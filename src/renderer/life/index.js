// The Life space: its pages, its navigation and its search.
import { renderHome } from './home.js';
import { renderToday } from './today.js';
import { renderPlan } from './plan.js';
import { renderProjects, renderProject } from './projects.js';
import { renderHabit } from './habit.js';
import { renderReview } from './review.js';
import { renderNewYear } from './new-year.js';
import { renderFocus } from './focus.js';
import { renderGoal } from './goal.js';
import { renderMeds } from './meds.js';
import { renderMorning } from './morning.js';
import { renderYear } from './year.js';
import { renderMaps } from './maps.js';
import { renderNotes } from './notes.js';
import { renderMe } from './me.js';

const PAGES = [
  { id: 'home', label: 'Home', render: renderHome },
  { id: 'today', label: 'Today', render: renderToday },
  { id: 'plan', label: 'Plan', render: renderPlan },
  { id: 'focus', label: 'Focus', render: renderFocus },
  { id: 'projects', label: 'Projects', render: renderProjects },
  { id: 'year', label: 'Year', render: renderYear },
  { id: 'notes', label: 'Notes', render: (view, params) => (params?.get('view') === 'map' ? renderMaps(view, params) : renderNotes(view, params)) },
  { id: 'meds', label: 'Meds', render: renderMeds },
  { id: 'me', label: 'Me', render: renderMe },
];
export function life() {
  const pages = PAGES;
  return {
    nav: pages.map((p) => ({ id: p.id, label: p.label, href: `#/life/${p.id}` })),
    routes: [...pages.map((p) => [new RegExp(`^/life/${p.id}$`), p.id, p.render]), [/^\/life\/morning$/, 'home', renderMorning], [/^\/life\/review$/, 'home', renderReview], [/^\/life\/new-year$/, 'year', renderNewYear], [/^\/life\/habit\/([\w-]+)$/, 'today', renderHabit], [/^\/life\/projects\/([\w-]+)\/map$/, 'projects', renderMaps], [/^\/life\/projects\/([\w-]+)$/, 'projects', renderProject], [/^\/life\/year\/goal\/([\w-]+)$/, 'year', renderGoal]],
    search: async (q) => [
      ...pages.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())).map((p) => ({ label: p.label, kind: 'Page', href: `#/life/${p.id}` })),
      ...[['Focus map', '#/life/notes?view=map'], ['Weekly review', '#/life/review'], ['Morning check-in', '#/life/morning'], ['Set up the new year', '#/life/new-year']].filter(([t]) => t.toLowerCase().includes(q.toLowerCase())).map(([label, href]) => ({ label, kind: 'Page', href })),
      ...await window.api.life.find(q).catch(() => []), // without life.db the pages can still be found
    ],
  };
}
