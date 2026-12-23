// Where the ideas of a map go. Pure: sizes in, positions out.
export function treeOf(nodes) {
  const kids = new Map(nodes.map((n) => [n.id, []])); const by = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) if (n.parent) kids.get(n.parent)?.push(n.id);
  return { by, kids, root: nodes.find((n) => !n.parent)?.id };
}
export function countUnder(tree, id) { return tree.kids.get(id).reduce((a, k) => a + 1 + countUnder(tree, k), 0); }

/** Bubbles around the middle, in one ring or more. Returns Map id → { x, y, w, h } (centres). */
export function bubbleLayout(tree, size) {
  const out = new Map(); const mid = size(tree.root); out.set(tree.root, { x: 0, y: 0, ...mid });
  const ids = tree.kids.get(tree.root); const biggest = Math.max(0, ...ids.map((id) => size(id).w));
  let from = 0; let radius = mid.w / 2 + biggest / 2 + 60;
  while (from < ids.length) {
    const fits = Math.max(1, Math.floor(Math.PI / Math.asin(Math.min(1, (biggest + 26) / 2 / radius)))); const ring = ids.slice(from, from + fits);
    ring.forEach((id, i) => { const a = (i / ring.length) * 2 * Math.PI - Math.PI / 2 + (from ? Math.PI / ring.length : 0); out.set(id, { x: Math.cos(a) * radius, y: Math.sin(a) * radius, ...size(id) }); });
    from += fits; radius += biggest + 40;
  }
  return out;
}

/** A mind map: branches right and left of the root, each side stacked without overlaps. */
export function mindLayout(tree, root, size, { gapX = 46, gapY = 12 } = {}) {
  const out = new Map(); const shown = (id) => (tree.by.get(id).folded && id !== root ? [] : tree.kids.get(id));
  const tall = new Map();
  const measure = (id) => { const k = shown(id); const under = k.reduce((a, c) => a + measure(c), 0) + Math.max(0, k.length - 1) * gapY; const t = Math.max(size(id).h, under); tall.set(id, t); return t; };
  const total = (ids) => ids.reduce((a, c) => a + tall.get(c), 0) + Math.max(0, ids.length - 1) * gapY;
  measure(root); const me = size(root); out.set(root, { x: 0, y: 0, side: 0, ...me });
  const kids = shown(root); const all = total(kids); let right = 0; let sum = 0;
  while (right < kids.length && (kids.length < 4 || sum + tall.get(kids[right]) / 2 <= all / 2)) { sum += tall.get(kids[right]) + gapY; right++; }
  const place = (ids, side, edge, midY) => {
    let y = midY - total(ids) / 2;
    for (const id of ids) {
      const s = size(id); const t = tall.get(id); const x = edge + side * (gapX + s.w / 2);
      out.set(id, { x, y: y + t / 2, side, ...s });
      place(shown(id), side, x + (side * s.w) / 2, y + t / 2);
      y += t + gapY;
    }
  };
  place(kids.slice(0, right), 1, me.w / 2, 0); place(kids.slice(right).reverse(), -1, -me.w / 2, 0);
  return out;
}

export function bounds(places) {
  const xs = [...places.values()]; const f = (g, h) => g(...xs.map(h));
  return { x0: f(Math.min, (p) => p.x - p.w / 2), y0: f(Math.min, (p) => p.y - p.h / 2), x1: f(Math.max, (p) => p.x + p.w / 2), y1: f(Math.max, (p) => p.y + p.h / 2) };
}

/** The whole map as Markdown: bubbles are headings, what's under them a list. */
export function mapMarkdown(tree, root = tree.root) {
  const line = (s) => s.replace(/\s*\n\s*/g, ' ').trim() || '…';
  const list = (id, depth) => tree.kids.get(id).flatMap((k) => [`${'  '.repeat(depth)}- ${line(tree.by.get(k).text)}`, ...list(k, depth + 1)]);
  const out = [`# ${line(tree.by.get(root).text)}`, ''];
  if (root === tree.root) for (const b of tree.kids.get(root)) { out.push(`## ${line(tree.by.get(b).text)}`, ''); const l = list(b, 0); if (l.length) out.push(...l, ''); } else out.push(...list(root, 0), '');
  return out.join('\n');
}
