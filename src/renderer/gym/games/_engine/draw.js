// Small SVG drawings for games: svg([w, h], [[tag, attributes, text?], …], 'what it shows').
const NS = 'http://www.w3.org/2000/svg';
export function node(tag, attrs = {}, text = null) { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null) e.setAttribute(k, v); if (text != null) e.textContent = text; return e; }
export function svg([w, h], shapes, label, attrs = {}) { const e = node('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h, class: 'g-svg', role: 'img', 'aria-label': label, ...attrs }); for (const s of shapes) if (s) e.append(s instanceof Node ? s : node(...s)); return e; }
