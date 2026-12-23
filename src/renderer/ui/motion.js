// All motion outside the glass kit goes through here (anime.js, MIT, is the only library).
import { animate, stagger, spring } from '/vendor/anime/anime.esm.min.js';
import { createMotion } from '../../shared/motion-core.js';
import { calm } from './glass/quality.js';

const core = createMotion({ animate, calm: () => calm.matches, hidden: () => document.hidden });
document.addEventListener('visibilitychange', () => { if (document.hidden) core.stopAll(); });
calm.addEventListener('change', () => { if (calm.matches) core.stopAll(); });

export const motion = {
  ...core,
  /** Tiles arrive: a short rise that settles, one after another. */
  settle: (els) => core.run([...els], { translateY: [14, 0], scale: [0.985, 1], delay: stagger(Math.min(35, 260 / Math.max(1, els.length || 1))), ease: spring({ bounce: 0.25, duration: 320 }) }),
};
