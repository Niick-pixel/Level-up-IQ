// The Life space: its pages, its navigation and its search.
import { renderHome } from './home.js';
import { renderToday } from './today.js';
import { renderCalendar } from './calendar.js';
import { renderFocus } from './focus.js';
import { renderGoal } from './goal.js';
import { renderMeds } from './meds.js';
import { renderMorning } from './morning.js';
import { renderWeek } from './week.js';
import { renderYear } from './year.js';
import { renderMaps } from './maps.js';
import { renderNotes } from './notes.js';
import { renderMe } from './me.js';

const PAGES = [
  { id: 'home', label: 'Home', render: renderHome },
  { id: 'today', label: 'Today', render: renderToday },
  { id: 'week', label: 'Week', render: renderWeek },
  { id: 'calendar', label: 'Calendar', render: renderCalendar },
  { id: 'focus', label: 'Focus', render: renderFocus },
  { id: 'year', label: 'Year', render: renderYear },
  { id: 'maps', label: 'Maps', render: renderMaps },
  { id: 'notes', label: 'Notes', render: renderNotes },
  { id: 'meds', label: 'Meds', render: renderMeds },
  { id: 'me', label: 'Me', render: renderMe },
];
export function life() {
  const pages = PAGES;
  return {
    nav: pages.map((p) => ({ id: p.id, label: p.label, href: `#/life/${p.id}` })),
    routes: [...pages.map((p) => [new RegExp(`^/life/${p.id}$`), p.id, p.render]), [/^\/life\/morning$/, 'home', renderMorning], [/^\/life\/year\/goal\/([\w-]+)$/, 'year', renderGoal]],
    search: async (q) => [
      ...pages.filter((p) => p.label.toLowerCase().includes(q.toLowerCase())).map((p) => ({ label: p.label, kind: 'Page', href: `#/life/${p.id}` })),
      ...await window.api.life.find(q).catch(() => []), // without life.db the pages can still be found
    ],
  };
}
