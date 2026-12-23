import { cover, W, H } from '../../shared/covers.js';

const NS = 'http://www.w3.org/2000/svg';
export function gameCover(meta) {
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${W} ${H}`, class: 'cover', 'aria-hidden': 'true', preserveAspectRatio: 'xMidYMid slice' })) svg.setAttribute(k, v);
  for (const [tag, attrs, accent] of cover(meta)) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    if (accent) el.setAttribute('class', 'on');
    svg.append(el);
  }
  return svg;
}
