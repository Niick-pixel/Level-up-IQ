// The focus map: the year (or a project) in the middle, ideas around it, and a mind map inside each idea.
// The page works on its own copy of the tree and saves it after every change; undo goes back a copy.
import { h, fill, toast, plural } from '../ui/dom.js';
import { iconButton, sheet } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act, habitForm } from './forms.js';
import { motion } from '../ui/motion.js';
import { notesTabs } from './notes-tabs.js';
import { treeOf, countUnder, bubbleLayout, mindLayout, bounds, mapMarkdown } from '../../shared/map-layout.js';

const life = window.api.life;
const NS = 'http://www.w3.org/2000/svg';
const LINKED = { list: ['list', 'On The List'], habit: ['repeat', 'A habit'], goal: ['year', 'A goal'], task: ['projects', 'A task'] };
const history = new Map(); // map id → { past, future }: undo still works after a look at another page
const uid = () => crypto.randomUUID();

// --- text is broken into lines here, so the screen and the picture always match
const pen = document.createElement('canvas').getContext('2d');
const font = (px, weight = 500) => `${weight} ${px}px Inter, sans-serif`;
function wrap(text, width, f) {
  pen.font = f; const out = [];
  for (const para of (text || '…').split('\n')) {
    let line = '';
    for (let word of para.split(/\s+/)) {
      if (pen.measureText(line ? `${line} ${word}` : word).width <= width) { line = line ? `${line} ${word}` : word; continue; }
      if (line) out.push(line);
      while (pen.measureText(word).width > width && word.length > 1) { let n = word.length; while (n > 1 && pen.measureText(word.slice(0, n)).width > width) n--; out.push(word.slice(0, n)); word = word.slice(n); }
      line = word;
    }
    out.push(line);
  }
  return out;
}

export async function renderMaps(view, params) {
  const year = Number(params?.get('y')) || new Date().getFullYear(); const map = await life.map(params?.id ? { project: params.id } : year); const project = map.project;
  let nodes = map.nodes; let tree = treeOf(nodes); const top = tree.root;
  let open = null; let at = top; let editing = null; let places = new Map(); let looks = new Map(); let gone = false;
  if (!history.has(map.id)) history.set(map.id, { past: [], future: [] });
  const log = history.get(map.id); const cam = { x: 0, y: 0, k: 1 };
  const lines = document.createElementNS(NS, 'svg'); lines.setAttribute('class', 'map-lines');
  const world = h('div', { class: 'map-world' }); const stage = h('div', { class: 'map-stage', tabindex: 0, role: 'application', 'aria-label': project ? `Map of ${project.title}` : 'Focus map', 'aria-describedby': 'map-help' }, world);
  const say = h('p', { class: 'sr', role: 'status', 'aria-live': 'polite' }); const bar = h('div', { class: 'row map-bar' }); const tools = h('div', { class: 'row map-tools' }); const head = h('div', { class: 'row grow' }); const jump = h('div', { class: 'row map-jump', role: 'group', 'aria-label': 'Other ideas' });
  const els = new Map();

  // --- the tree
  const node = (id) => tree.by.get(id); const kids = (id) => tree.kids.get(id); const rebuild = () => { tree = treeOf(nodes); };
  const copy = () => nodes.map((n) => ({ ...n })); const same = () => JSON.stringify(nodes);
  let saving = Promise.resolve(); let failed = false;
  const save = () => { const now = copy(); saving = saving.then(() => life.saveMap(map.id, now)).then(() => { failed = false; }, (err) => { if (!failed) toast(`The map couldn’t be saved: ${err.message.replace(/^.*?Error: /, '')}`, 7000); failed = true; }); return saving; };
  function change(fn) {
    const before = { nodes: copy(), at, open }; const was = same(); fn(); rebuild();
    if (same() === was) { draw(); return; }
    log.past.push(before); if (log.past.length > 100) log.past.shift(); log.future.length = 0; save(); draw();
  }
  function step(from, to, word) {
    const s = from.pop(); if (!s) { toast(`Nothing to ${word}.`); return; }
    to.push({ nodes: copy(), at, open });
    const links = new Map(nodes.map((n) => [n.id, n])); // what an idea became isn't undone by the map
    nodes = s.nodes.map((n) => ({ ...n, ...(links.has(n.id) && { linkKind: links.get(n.id).linkKind, linkId: links.get(n.id).linkId, linkDone: links.get(n.id).linkDone }) }));
    rebuild(); open = tree.by.has(s.open) ? s.open : null; at = tree.by.has(s.at) ? s.at : open || top; editing = null; save(); draw({ fit: open !== s.open }); focus(); say.textContent = word === 'undo' ? 'Undone.' : 'Redone.';
  }
  const root = () => open || top;

  function addTo(parent, after = null) {
    if (nodes.length >= 2000) { toast('This map is full: 2000 ideas.'); return; }
    if (!open && parent !== top) { open = parent; fitNext = true; } // a level deeper than the bubbles is inside one
    const n = { id: uid(), parent, text: '', folded: false }; const before = { nodes: copy(), at, open };
    node(parent).folded = false;
    const i = after ? nodes.indexOf(node(after)) + 1 : nodes.length; nodes.splice(i, 0, n); rebuild(); at = n.id;
    edit(n.id, { fresh: before });
  }
  const sibling = () => (at === root() ? addTo(at) : addTo(node(at).parent, at));
  function remove() {
    if (at === top) { toast(project ? 'The project stays in the middle.' : 'The year stays in the middle.'); return; }
    const id = at; const n = countUnder(tree, id); const parent = node(id).parent; const row = kids(parent); const i = row.indexOf(id);
    if (id === open) open = null;
    change(() => { const drop = new Set(); const walk = (x) => { drop.add(x); kids(x).forEach(walk); }; walk(id); nodes = nodes.filter((x) => !drop.has(x.id)); at = row[i + 1] || row[i - 1] || parent; });
    focus(); if (n) toast(`Removed with ${plural(n, 'idea')} under it. Ctrl+Z brings it back.`, 5000);
  }
  function shift(by) { const row = kids(node(at).parent || ''); const i = row?.indexOf(at); const other = row?.[i + by]; if (!other || at === root()) return; change(() => { const a = nodes.indexOf(node(at)); const b = nodes.indexOf(node(other)); [nodes[a], nodes[b]] = [nodes[b], nodes[a]]; }); }
  const enter = (id) => { open = id === top ? null : id; at = id; draw({ fit: true }); focus(); };
  const leave = () => { at = open || top; open = null; draw({ fit: true }); focus(); };

  // --- editing the text of one idea
  function edit(id, { fresh = null } = {}) {
    if (id === top) { toast(project ? 'The middle is the project. You rename it on its page.' : 'The middle is the year. Add ideas around it.'); return; }
    editing = id; draw(); keep(id);
    const el = els.get(id); const box = h('textarea', { class: 'map-edit', 'aria-label': 'Idea', maxlength: 500, rows: 1, spellcheck: 'true' }, node(id).text); let done = false;
    const grow = () => { box.style.height = 'auto'; box.style.height = `${box.scrollHeight}px`; };
    const finish = (keepIt = true) => {
      if (done) return; done = true; editing = null; const text = keepIt ? box.value.trim() : node(id).text;
      if (fresh) {
        if (text) { node(id).text = text; log.past.push(fresh); log.future.length = 0; save(); } else { nodes = fresh.nodes; at = fresh.at; open = fresh.open; rebuild(); }
        draw();
      } else if (text && text !== node(id).text) change(() => { node(id).text = text; }); else draw();
    };
    box.addEventListener('input', grow); box.addEventListener('blur', () => finish());
    box.addEventListener('keydown', (e) => {
      e.stopPropagation(); if (e.isComposing) return;
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); finish(); focus(); } else if (e.key === 'Escape') { e.preventDefault(); finish(false); focus(); } else if (e.key === 'Tab') { e.preventDefault(); const had = box.value.trim(); finish(); focus(); if (had && !e.shiftKey) addTo(id); }
    });
    el.classList.add('editing'); el.append(box); box.focus(); box.select(); grow();
  }

  // --- what an idea can become
  const TODO = [...(project ? [['Make it a task', 'projects', async (n) => ['task', await life.addTask(project.id, n.text.replace(/\s+/g, ' '))]]] : []), ['Send to today', 'today', async (n) => { const id = await life.addItem(n.text.replace(/\s+/g, ' '), { sendTo: (await life.today()).date }); return ['list', id]; }], ['Put on The List', 'list', async (n) => ['list', await life.addItem(n.text.replace(/\s+/g, ' '))]],
    ['Make it a habit', 'repeat', async (n) => { const before = new Set((await life.today()).habits.map((x) => x.id)); const d = await life.today(); if (!await habitForm({ name: n.text.replace(/\s+/g, ' ').slice(0, 120) }, d.date)) return null; const made = (await life.today()).habits.find((x) => !before.has(x.id)); return made && ['habit', made.id]; }],
    ...(project ? [] : [['Make it a goal of the year', 'year', async (n) => ['goal', await life.saveGoal(year, { title: n.text.replace(/\s+/g, ' ').slice(0, 200) })]]])];
  const become = act(async (n) => {
    const pick = await sheet((close) => [h('h2', {}, n.text), n.linkKind ? h('p', { class: 'muted' }, `Now: ${LINKED[n.linkKind][1].toLowerCase()}. Choosing again adds another one.`) : null, h('div', { class: 'menu' }, TODO.map(([t, i], k) => h('button', { type: 'button', autofocus: k === 0, onclick: () => close(TODO[k]) }, icon(i), t))), h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'))], { label: 'Turn this idea into something' });
    if (!pick) { focus(); return; }
    const made = await pick[2](n);
    if (made) { const x = node(n.id); if (x) { [x.linkKind, x.linkId] = made; x.linkDone = false; await save(); draw(); } toast(`Done: ${LINKED[made[0]][1].toLowerCase()}.`); }
    focus();
  });

  // --- drawing
  let grown = undefined; let fitNext = true; let auto = true; // until you pan or zoom, everything stays in view
  function look(id) {
    const n = node(id); const isRoot = id === root(); const bubble = !open;
    if (id === top && project) { const f = font(22, 700); const ls = wrap(n.text, 160, f); pen.font = f; const d = Math.min(260, Math.max(150, Math.hypot(Math.max(...ls.map((l) => pen.measureText(l).width)), ls.length * 28) + 40)); return { lines: ls, font: f, lh: 28, w: d, h: d, round: true }; }
    if (id === top) { const f = '700 64px "Bebas Neue Pro", "Bebas Neue", Oswald, sans-serif'; return { lines: [n.text], font: f, w: 170, h: 170, round: true }; }
    const px = bubble ? 16 : isRoot ? 20 : 15; const f = font(px, bubble || isRoot ? 650 : 500); const ls = wrap(n.text, bubble ? 112 : 230, f); pen.font = f; const wide = Math.max(...ls.map((l) => pen.measureText(l).width)); const lh = Math.round(px * 1.32);
    if (bubble) { const more = countUnder(tree, id); const d = Math.min(220, Math.max(112, Math.hypot(wide, ls.length * lh + 20) + 30 + Math.min(36, more * 3))); return { lines: ls, font: f, lh, w: d, h: d, round: true, more }; }
    return { lines: ls, font: f, lh, w: Math.ceil(wide) + (isRoot ? 40 : 26) + (n.linkKind ? 22 : 0), h: ls.length * lh + (isRoot ? 24 : 14), isRoot, folded: n.folded ? countUnder(tree, id) : 0 };
  }
  const curve = (a, b) => { if (!open) return `M${a.x} ${a.y}L${b.x} ${b.y}`; const x0 = a.x + (b.side * a.w) / 2; const x1 = b.x - (b.side * b.w) / 2; const m = (x0 + x1) / 2; return `M${x0} ${a.y}C${m} ${a.y} ${m} ${b.y} ${x1} ${b.y}`; };
  function draw({ fit = false } = {}) {
    if (gone) return;
    if (!tree.by.has(at)) at = root();
    const ids = open ? null : [top, ...kids(top)]; looks = new Map(); const size = (id) => { let l = looks.get(id); if (!l) looks.set(id, l = look(id)); return l; };
    places = open ? mindLayout(tree, open, size) : bubbleLayout(tree, size); if (ids) ids.forEach(size);
    for (const [id, el] of els) if (!places.has(id)) { el.remove(); els.delete(id); }
    const fresh = [];
    for (const [id, p] of places) {
      const l = looks.get(id); const n = node(id); let el = els.get(id); const isNew = !el;
      if (isNew) { fresh.push(id); el = h('div', { 'data-id': id }); els.set(id, el); world.append(el); }
      el.className = `map-node ${id === top ? 'mid' : l.round ? 'bubble' : l.isRoot ? 'trunk' : ''} ${id === at ? 'at' : ''} ${n.linkDone ? 'done' : ''} ${editing === id ? 'editing' : ''}`; el.id = `idea-${id}`;
      Object.assign(el.style, { width: `${p.w}px`, height: `${p.h}px`, translate: `${p.x - p.w / 2}px ${p.y - p.h / 2}px` });
      fill(el, h('span', { class: 'map-text', style: id === top && !project ? {} : { font: l.font, lineHeight: `${l.lh}px` } }, l.lines.join('\n')), l.round && id !== top ? h('span', { class: 'label' }, l.more ? plural(l.more, 'idea') : 'Open to start') : null, n.linkKind ? h('span', { class: 'map-mark', title: LINKED[n.linkKind][1] }, icon(LINKED[n.linkKind][0])) : null, l.folded ? h('span', { class: `map-fold ${p.side < 0 ? 'left' : ''}` }, String(l.folded)) : null,
        id === top || editing === id || n.folded ? null : h('button', { class: `map-add ${p.side < 0 ? 'left' : ''}`, type: 'button', tabindex: -1, 'aria-label': `Add an idea under “${n.text}”`, title: 'One deeper (Tab)', onclick: () => { at = id; addTo(id); } }, icon('plus')));
    }
    fill(lines, [...places].filter(([id]) => id !== root()).map(([id, p]) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', curve(places.get(node(id).parent), p)); return e; }));
    if (grown === undefined || (fresh.length > 1 && grown !== open)) grow(fresh); grown = open;
    stage.setAttribute('aria-activedescendant', `idea-${at}`); const k = kids(at).length; const text = `${node(at).text || 'New idea'}${k ? `, ${plural(k, 'idea')} under it` : ''}${node(at).folded ? ', folded' : ''}`; if (say.textContent !== text) say.textContent = text;
    chrome(); if (fit || fitNext || (auto && outside())) { fitNext = false; doFit(); }
  }
  /** Opening a map: the ideas grow out of the middle. */
  function grow(ids) {
    const c = places.get(root()); motion.run([lines], { opacity: [0, 1], duration: 420 });
    ids.forEach((id, i) => { const p = places.get(id); motion.run([els.get(id)], { translateX: [(c.x - p.x) * 0.8, 0], translateY: [(c.y - p.y) * 0.8, 0], scale: [0.4, 1], opacity: [0, 1], duration: 380, delay: Math.min(140, i * 14), ease: 'outCubic' }); });
  }
  function chrome() {
    const n = node(at); const years = [...new Set([...map.years, new Date().getFullYear()])].sort();
    fill(head, open ? [h('button', { class: 'btn small', type: 'button', onclick: leave }, icon('left'), ' All ideas'), h('h1', { class: 'map-title' }, node(open).text)] : [project ? h('a', { class: 'btn small', href: `#/life/projects/${project.id}` }, icon('left'), ' Project') : notesTabs('map'), h('h1', { class: 'map-title' }, project ? project.title : 'Focus map'), !project && years.length > 1 ? h('select', { 'aria-label': 'Year', onchange: (e) => { location.hash = `#/life/notes?view=map&y=${e.target.value}`; } }, years.map((y) => h('option', { value: y, selected: y === year }, String(y)))) : null]);
    const ideas = open ? kids(top) : []; fill(jump, ideas.length > 1 ? ideas.map((id) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(id === open), onclick: () => enter(id) }, node(id).text || '…')) : null);
    fill(bar, iconButton('undo', 'Undo (Ctrl+Z)', () => step(log.past, log.future, 'undo'), { disabled: !log.past.length || null }), iconButton('image', 'Save as a picture', act(savePng)), iconButton('copy', 'Save as Markdown', act(async () => { const f = await life.saveFile(node(root()).text.slice(0, 60), 'md', mapMarkdown(tree, root())); if (f) toast(`Saved as ${f}.`); })), iconButton('minus', 'Zoom out', () => zoom(1 / 1.25)), iconButton('plus', 'Zoom in', () => zoom(1.25)), h('button', { class: 'btn small', type: 'button', onclick: () => { doFit(); focus(); } }, icon('fit'), ' Fit'));
    const real = at !== top;
    fill(tools, h('button', { class: 'btn small primary', type: 'button', onclick: () => (at === root() ? addTo(at) : sibling()) }, icon('plus'), ' Idea'), real ? h('button', { class: 'btn small', type: 'button', onclick: () => addTo(at) }, 'One deeper') : null, real && !open ? h('button', { class: 'btn small', type: 'button', onclick: () => enter(at) }, 'Open') : null, real ? h('button', { class: 'btn small', type: 'button', onclick: () => edit(at) }, 'Rename') : null, real ? h('button', { class: 'btn small', type: 'button', onclick: () => become(n) }, 'Turn into…') : null, open && at !== open && kids(at).length ? h('button', { class: 'btn small', type: 'button', onclick: () => change(() => { n.folded = !n.folded; }) }, n.folded ? 'Unfold' : 'Fold') : null, real ? iconButton('trash', 'Delete', remove) : null);
  }
  const paintCam = () => { world.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.k})`; };
  function outside() { const b = bounds(places); return b.x0 * cam.k + cam.x < 8 || b.y0 * cam.k + cam.y < 8 || b.x1 * cam.k + cam.x > stage.clientWidth - 8 || b.y1 * cam.k + cam.y > stage.clientHeight - 60; }
  function doFit() { auto = true; const b = bounds(places); const r = stage.getBoundingClientRect(); const pad = 48; cam.k = Math.min(1.25, Math.max(0.1, Math.min((r.width - pad * 2) / (b.x1 - b.x0), (r.height - pad * 2 - 40) / (b.y1 - b.y0)))); cam.x = r.width / 2 - ((b.x0 + b.x1) / 2) * cam.k; cam.y = (r.height - 30) / 2 - ((b.y0 + b.y1) / 2) * cam.k; paintCam(); }
  function zoom(f, x = stage.clientWidth / 2, y = stage.clientHeight / 2) { auto = false; const k = Math.min(3, Math.max(0.1, cam.k * f)); cam.x = x - ((x - cam.x) * k) / cam.k; cam.y = y - ((y - cam.y) * k) / cam.k; cam.k = k; paintCam(); }
  /** Moves the view just enough to show an idea. */
  function keep(id) { const p = places.get(id); if (!p) return; const x = p.x * cam.k + cam.x; const y = p.y * cam.k + cam.y; const w = (p.w / 2) * cam.k + 24; const t = (p.h / 2) * cam.k + 24; cam.x += Math.max(0, w - x) - Math.max(0, x + w - stage.clientWidth); cam.y += Math.max(0, t - y) - Math.max(0, y + t - stage.clientHeight + 56); paintCam(); }
  const focus = () => { if (!gone) stage.focus({ preventScroll: true }); };
  const choose = (id) => { at = id; draw(); keep(id); };

  /** The closest idea in the direction of an arrow. */
  function toward(dx, dy) {
    const from = places.get(at); let best = null; let score = Infinity;
    for (const [id, p] of places) { if (id === at) continue; const x = p.x - from.x; const y = p.y - from.y; const along = x * dx + y * dy; const off = Math.abs(x * dy) + Math.abs(y * dx); if (along <= 2 || off > along * 2.2 + 4) continue; const s = along + off * 2; if (s < score) { score = s; best = id; } }
    return best;
  }

  async function savePng() {
    const b = bounds(places); const pad = 40; const css = getComputedStyle(document.documentElement); const c = (v) => css.getPropertyValue(v).trim(); const w = b.x1 - b.x0 + pad * 2; const ht = b.y1 - b.y0 + pad * 2; const k = Math.min(2, 12000 / Math.max(w, ht));
    const cv = h('canvas', { width: Math.ceil(w * k), height: Math.ceil(ht * k) }); const g = cv.getContext('2d'); g.scale(k, k); g.fillStyle = c('--bg'); g.fillRect(0, 0, w, ht); g.translate(pad - b.x0, pad - b.y0);
    g.strokeStyle = c('--accent'); g.globalAlpha = 0.55; g.lineWidth = 2; for (const [id, p] of places) if (id !== root()) g.stroke(new Path2D(curve(places.get(node(id).parent), p))); g.globalAlpha = 1;
    for (const [id, p] of places) {
      const l = looks.get(id); const strong = id === root(); g.beginPath(); g.roundRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h, l.round ? p.w / 2 : 12); g.fillStyle = strong ? c('--accent') : c('--solid'); g.fill(); g.lineWidth = 1.5; g.strokeStyle = c('--accent'); g.stroke();
      g.fillStyle = strong ? c('--accent-ink') : c('--text'); g.font = id === top ? getComputedStyle(els.get(id).firstChild).font : l.font; g.textBaseline = 'middle'; const lh = l.lh || 64; const left = !l.round && !l.isRoot; g.textAlign = left ? 'left' : 'center'; l.lines.forEach((t, i) => g.fillText(t, left ? p.x - p.w / 2 + 13 : p.x, p.y + (i - (l.lines.length - 1) / 2) * lh));
    }
    const f = await life.saveFile(node(root()).text.slice(0, 60), 'png', cv.toDataURL('image/png')); if (f) toast(`Saved as ${f}.`); focus();
  }

  // --- hands
  let last = { id: null, t: 0 };
  stage.addEventListener('keydown', (e) => {
    if (e.target !== stage) return;
    const go = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key]; const mod = e.ctrlKey || e.metaKey; const key = e.key.toLowerCase();
    const run = (fn) => { e.preventDefault(); fn(); };
    if (mod && key === 'z') run(() => (e.shiftKey ? step(log.future, log.past, 'redo') : step(log.past, log.future, 'undo'))); else if (mod && key === 'y') run(() => step(log.future, log.past, 'redo')); else if (mod && e.key === 'Enter') run(() => { if (at !== top) enter(at); }); else if (mod) return;
    else if (go && e.altKey) run(() => shift(go[0] + go[1])); else if (go) run(() => { const n = toward(...go); if (n) choose(n); }); else if (e.key === 'Enter') run(sibling); else if (e.key === 'Tab' && !e.shiftKey) run(() => addTo(at)); else if (e.key === 'Delete' || e.key === 'Backspace') run(remove); else if (e.key === 'F2') run(() => edit(at)); else if (e.key === ' ' && open && at !== open && kids(at).length) run(() => change(() => { node(at).folded = !node(at).folded; })); else if (e.key === 'Escape' && open) run(leave); else if (e.key === '0') run(() => doFit()); else if (e.key === '+' || e.key === '=') run(() => zoom(1.25)); else if (e.key === '-') run(() => zoom(1 / 1.25));
  });
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.map-edit, .map-add') || e.button !== 0) return;
    const id = e.target.closest('.map-node')?.dataset.id; const x0 = e.clientX; const y0 = e.clientY; const c0 = { ...cam }; let far = false; e.preventDefault(); focus();
    const move = (ev) => { if (!far && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return; far = true; auto = false; stage.classList.add('panning'); cam.x = c0.x + ev.clientX - x0; cam.y = c0.y + ev.clientY - y0; paintCam(); };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); stage.classList.remove('panning'); if (far || !id || !tree.by.has(id)) return; const again = last.id === id && performance.now() - last.t < 420; last = { id: again ? null : id, t: performance.now() }; if (again && id !== top) { if (open) edit(id); else enter(id); } else { at = id; draw(); } }; // counted here: drawing replaces what was clicked, and then no double-click arrives
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  });
  stage.addEventListener('wheel', (e) => { e.preventDefault(); const r = stage.getBoundingClientRect(); zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY)) * 0.0022), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  const sized = new ResizeObserver(() => { if (stage.clientWidth) doFit(); });

  world.append(lines);
  view.append(h('div', { class: 'life maps fills' }, h('div', { class: 'row map-head' }, head, bar), h('section', { class: 'lg-card map-card' }, stage, jump, tools), say, h('p', { class: 'small muted key-help', id: 'map-help' }, 'Enter: one beside it. Tab: one deeper. Arrows: move around. F2: rename. Space: fold. Alt+arrows: reorder. Delete, Ctrl+Z. Drag to pan, scroll to zoom. Shift+Tab leaves the map.')));
  await document.fonts.ready; if (gone) return undefined;
  const wanted = params?.get('node');
  if (wanted && tree.by.has(wanted)) { let b = wanted; while (node(b).parent && node(b).parent !== top) { b = node(b).parent; node(b).folded = false; } at = wanted; open = b === wanted && !kids(b).length ? null : b; }
  draw(); sized.observe(stage);
  return () => { gone = true; sized.disconnect(); };
}
