// How much glass this PC gets: "full" (refraction), "balanced" (blur) or "off" (solid).
// "auto" starts from what Windows and the graphics card report. If frames run slow it tries "balanced", and
// keeps it only if that helps. It never turns the glass off by itself: until 2.5 it did, and then the bars and
// cards were plain white.
import { state } from '../../state.js';

const mq = (q) => window.matchMedia(q);
const lessGlass = mq('(prefers-reduced-transparency: reduce)');
const moreContrast = mq('(prefers-contrast: more)');
const forced = mq('(forced-colors: active)');
export const calm = mq('(prefers-reduced-motion: reduce)');

let info = {};
let learned = null; // the level auto settled on after watching real frames

/** Why the current level was chosen, in words (Settings shows it). */
export function resolve() {
  if (forced.matches) return { level: 'off', why: 'Windows high contrast is on.' };
  if (lessGlass.matches) return { level: 'off', why: 'Windows has “Transparency effects” off, and Forty follows it. In Windows: Settings, Personalization, Colors.' };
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
}

export function startQuality(appInfo) {
  info = appInfo || {};
  for (const m of [lessGlass, moreContrast, forced]) m.addEventListener('change', applyQuality);
  applyQuality();
  // Electron only knows the graphics card for certain a moment after the start, so it's asked again
  setTimeout(async () => { info = await window.api.info().catch(() => info); applyQuality(); watchFrames(); }, 2500);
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
  if ((state.settings?.glass || 'auto') !== 'auto' || document.hidden || level() !== 'full') return;
  const slow = Math.min(await measureFrames(), await measureFrames()); // twice, so one hiccup doesn't count
  if (slow < 24 || document.hidden) return; // about 40 frames a second
  learned = 'balanced'; applyQuality();
  await new Promise((r) => setTimeout(r, 800));
  if (await measureFrames() > slow * 0.85) { learned = null; applyQuality(); } // a slow screen or a busy PC, not the glass
}
