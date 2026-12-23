import { meta, makeTrials, expect, limitMs } from './logic.js';
import { trialsGame } from '../_engine/trials.js';
import { h } from '../../../ui/dom.js';

export { meta };
const frac = ([a, b]) => h('span', { class: 'frac', 'aria-label': `${a} over ${b}` }, h('b', {}, String(a)), h('b', {}, String(b)));
export const game = trialsGame({ meta, makeTrials, expect, limitMs, targetRt: 3200, keys: [{ key: 'ArrowLeft', alt: ['f'], label: '← Left is larger' }, { key: 'ArrowRight', alt: ['j'], label: 'Right is larger →' }], render: (stage, t) => stage.append(h('div', { class: 'frac-duel' }, frac(t.a), frac(t.b))) });
export const start = game.start;
