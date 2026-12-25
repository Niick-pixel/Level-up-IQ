// Sleep, mood and energy, mostly taps. The morning check-in and the small dialog on Home share it.
import { h, fill } from '../ui/dom.js';
import { iconButton } from '../ui/kit.js';
import { act } from './forms.js';
import { face, battery } from './today.js';

const life = window.api.life;

/** d = { date, sleep, mood, energy, goals }, kept up to date while you tap. Every tap is saved. */
export function feelRows(d, box = h('div', { class: 'm-feel' }), title = null) {
  const set = (kind, v) => act(async () => { await life.metric(d.date, kind, v); d[kind === 'sleep_min' ? 'sleep' : kind] = v; draw(); })();
  function draw() {
    const at = box.contains(document.activeElement) && document.activeElement.getAttribute('aria-label');
    const base = d.sleep ?? d.goals.sleepMin; const hours = [300, 360, 420, 480, 540];
    const five = (kind, name, words, pic) => h('div', { class: 'five', role: 'group', 'aria-label': name }, h('div', { class: 'label' }, name, d[kind] ? `: ${words[d[kind] - 1].toLowerCase()}` : ''), h('div', {}, words.map((w, i) => h('button', { type: 'button', 'aria-label': `${name}: ${w}`, title: w, 'aria-pressed': String(d[kind] === i + 1), onclick: () => set(kind, d[kind] === i + 1 ? null : i + 1) }, pic(i)))));
    fill(box, title ? h('h2', {}, title) : null,
      h('div', { class: 'm-sleep' }, h('div', { class: 'row side' }, d.sleep === null ? null : h('div', { class: 'figure' }, `${Math.floor(d.sleep / 60)}:${String(d.sleep % 60).padStart(2, '0')}`), h('div', { class: 'grow' }, h('div', { class: 'label' }, d.sleep === null ? 'How long did you sleep?' : 'hours of sleep')), iconButton('minus', '15 minutes less sleep', () => set('sleep_min', Math.max(0, base - 15))), iconButton('plus', '15 minutes more sleep', () => set('sleep_min', Math.min(1440, base + 15)))),
        h('div', { class: 'row chips' }, hours.map((m) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(d.sleep === m), 'aria-label': `${m / 60} h of sleep`, onclick: () => set('sleep_min', m) }, `${m / 60} h`)))),
      five('mood', 'Mood', ['Awful', 'Low', 'Okay', 'Good', 'Great'], face), five('energy', 'Energy', ['Empty', 'Low', 'Okay', 'High', 'Full'], battery));
    if (at) [...box.querySelectorAll('[aria-label]')].find((x) => x.getAttribute('aria-label') === at)?.focus();
  }
  draw();
  return box;
}
