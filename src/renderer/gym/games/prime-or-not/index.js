import { meta, makeTrials, expect, limitMs } from './logic.js';
import { trialsGame } from '../_engine/trials.js';
import { h } from '../../../ui/dom.js';

export { meta };
export const game = trialsGame({ meta, makeTrials, expect, limitMs, targetRt: 1800, keys: [{ key: 'ArrowLeft', alt: ['f'], label: '← Prime' }, { key: 'ArrowRight', alt: ['j'], label: 'Not prime →' }], render: (stage, t) => stage.append(h('div', { class: 'g-big' }, String(t.n))) });
export const start = game.start;
