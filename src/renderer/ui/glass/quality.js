// How much glass this PC gets: "full" (refraction), "balanced" (blur) or "off" (solid).
// "auto" starts from what Windows and the graphics card report, then steps down if frames run slow.
import { state } from '../../state.js';

const LEVELS = ['off', 'balanced', 'full'];
const mq = (q) => window.matchMedia(q);
const lessGlass = mq('(prefers-reduced-transparency: reduce)');
const moreContrast = mq('(prefers-contrast: more)');
const forced = mq('(forced-colors: active)');
export const calm = mq('(prefers-reduced-motion: reduce)');

let info = {};
let learned = null; // the level auto settled on after watching real frames
const listeners = new Set();
export const onQuality = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

/** Why the current level was chosen, in words (Settings shows it). */
export function resolve() {
  if (forced.matches) return { level: 'off', why: 'Windows high contrast is on.' };
  if (lessGlass.matches) return { level: 'off', why: 'Windows transparency effects are off.' };
  if (moreContrast.matches) return { level: 'off', why: 'Windows asks for more contrast.' };
  const want = state.settings?.glass || 'auto';
  if (want !== 'auto') return { level: want, why: 'You chose this.' };
  if (info.softwareRendering) return { level: 'off', why: 'This PC has no graphics acceleration.' };
  if (learned) return { level: learned, why: 'Stepped down because frames were running slow.' };
  return { level: 'full', why: 'Your graphics card can handle it.' };
}

export const level = () => document.documentElement.dataset.glass || 'off';

export function applyQuality() {
  const { level: next } = resolve();
  if (document.documentElement.dataset.glass === next) return;
  document.documentElement.dataset.glass = next;
  listeners.forEach((fn) => fn(next));
}

export function startQuality(appInfo) {
  info = appInfo || {};
  for (const m of [lessGlass, moreContrast, forced]) m.addEventListener('change', applyQuality);
  applyQuality();
  setTimeout(() => watchFrames(), 2500);
}

/** Median time between frames, in ms, over `ms` milliseconds. */
export function measureFrames(ms = 1200) {
  return new Promise((done) => {
    const gaps = [];
    const t0 = performance.now();
    let last = t0;
    requestAnimationFrame(function tick(t) {
      gaps.push(t - last);
      last = t;
      if (t - t0 < ms) requestAnimationFrame(tick);
      else done(gaps.sort((a, b) => a - b)[Math.floor(gaps.length / 2)]);
    });
  });
}

async function watchFrames() {
  if ((state.settings?.glass || 'auto') !== 'auto' || document.hidden || level() === 'off') return;
  if (await measureFrames() < 24 || await measureFrames() < 24) return; // about 40 fps, twice, so one hiccup doesn't count
  learned = LEVELS[LEVELS.indexOf(level()) - 1];
  applyQuality();
  setTimeout(() => watchFrames(), 2500);
}
