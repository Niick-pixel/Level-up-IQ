// Nothing scrolls: a page shows everything at once, or turns into pages you flip.
//   pager   the dots at the bottom of the window. One page of the app uses it at a time.
//   book()  a normal page: one column if it fits, else two columns, else pages of columns.
import { h, fill } from './dom.js';
import { iconButton } from './kit.js';
import { motion } from './motion.js';

const bar = h('nav', { class: 'pager', 'aria-label': 'Pages of this screen', hidden: true });
let owner = null;

export const pager = {
  el: bar,
  /** set(me, { count, at, go }): shows the dots for whoever asks. A count of 1 hides them. */
  set(me, { count, at, go }) {
    if (count < 2) { if (owner?.me === me) this.clear(me); return; }
    const same = owner?.me === me && owner.count === count;
    owner = { me, count, at, go };
    if (!same) {
      fill(bar, iconButton('left', 'Previous page', () => this.turn(-1), { class: 'icon-btn mini' }),
        h('div', { class: 'dots-row' }, Array.from({ length: count }, (_, i) => h('button', { type: 'button', 'aria-label': `Page ${i + 1} of ${count}`, onclick: () => owner?.go(i) }, h('i', {})))),
        iconButton('right', 'Next page', () => this.turn(1), { class: 'icon-btn mini' }), h('span', { class: 'label', role: 'status' }));
    }
    [...bar.querySelectorAll('.dots-row button')].forEach((b, i) => (i === at ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    const ends = bar.querySelectorAll('.icon-btn'); ends[0].disabled = at === 0; ends[1].disabled = at === count - 1;
    bar.lastChild.textContent = `${at + 1} of ${count}`;
    bar.hidden = false;
  },
  turn(by) { if (!owner) return false; const to = owner.at + by; if (to < 0 || to >= owner.count) return false; owner.go(to); return true; },
  clear(me = null) { if (me && owner?.me !== me) return; owner = null; bar.hidden = true; },
};

/** Page Up and Page Down, and the wheel, turn a page. Boxes that scroll by themselves keep the wheel. */
export function startPager() {
  document.body.append(bar);
  addEventListener('keydown', (e) => {
    const by = { PageDown: 1, PageUp: -1 }[e.key];
    if (!by || e.ctrlKey || e.target.closest('textarea, dialog, .wk-scroll') || document.querySelector('dialog[open]')) return;
    if (pager.turn(by)) e.preventDefault();
  });
  let rested = 0; let sum = 0;
  document.getElementById('view').addEventListener('wheel', (e) => {
    if (!owner || e.ctrlKey || e.shiftKey) return;
    for (let x = e.target; x && x.id !== 'view'; x = x.parentElement) if (x.scrollHeight > x.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(x).overflowY)) return;
    const now = performance.now(); if (now - rested < 420) return;
    sum = Math.sign(e.deltaY) === Math.sign(sum) ? sum + e.deltaY : e.deltaY;
    if (Math.abs(sum) > 50) { sum = 0; rested = now; pager.turn(Math.sign(e.deltaY)); }
  }, { passive: true });
}

/** Lets a page flow into columns and pages when it's taller than the window. Returns a stop function. */
export function book(root) {
  let at = 0; let count = 1; let busy = 0; const me = {};
  root.classList.add('booked');
  const step = () => { const s = getComputedStyle(root); return root.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) + (parseFloat(s.columnGap) || 0); }; // from one page's edge to the next
  const end = () => root.scrollWidth - root.clientWidth; const left = (i) => Math.min(i * step(), end());
  const head = () => root.querySelector(':scope > :is(.page-head, .top, .set-head, .book-head)');
  function place(i, move = false) {
    at = Math.max(0, Math.min(count - 1, i)); root.scrollLeft = left(at);
    const top = head(); if (top) top.style.translate = at ? `${root.scrollLeft}px 0` : '';
    pager.set(me, { count, at, go: (n) => place(n, true) });
    if (move) motion.settle([...root.children].filter((x) => x !== top && x.getClientRects()[0]?.left > 0 && x.getClientRects()[0].left < innerWidth));
  }
  function measure() {
    busy = 0; if (!root.isConnected) return;
    root.classList.remove('columns'); root.style.columnCount = ''; // or the last count hides that it's tall
    const tall = root.scrollHeight > root.clientHeight + 2;
    for (const c of root.querySelectorAll('.lg-card')) c.classList.toggle('long', tall && c.offsetHeight > root.clientHeight * 0.6); // these may continue in the next column
    root.classList.toggle('columns', tall); count = 1;
    for (const n of tall ? [1, 2, 3] : []) { // two wide columns if that's enough, else three; one in a narrow window
      if (n > 1 ? n * 440 > root.clientWidth : root.clientWidth >= 880) { if (n > 1) break; continue; }
      root.style.columnCount = n; count = Math.max(1, Math.ceil((root.scrollWidth + step() - root.clientWidth) / step() - 0.05)); // a half-full last page is a page too
      if (count === 1) break;
    }
    root.classList.toggle('even', tall && count === 1);
    for (const c of root.querySelectorAll('.lg-card')) c.classList.toggle('split', tall && c.getClientRects().length > 1);
    place(at);
  }
  const later = () => { busy ||= requestAnimationFrame(measure); };
  const sizes = new ResizeObserver(later); sizes.observe(root);
  const watch = () => { sizes.disconnect(); sizes.observe(root); for (const c of root.children) sizes.observe(c); };
  const changes = new MutationObserver(() => { watch(); later(); });
  changes.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden'] });
  // Tab into the next page: the browser scrolls to it, and we follow to that page's edge.
  const follow = () => { if (Math.abs(root.scrollLeft - left(at)) > 2) place(root.scrollLeft > end() - 2 ? count - 1 : Math.round(root.scrollLeft / step())); };
  root.addEventListener('scroll', follow, { passive: true });
  root.toPage = (el) => { measure(); const r = el.getClientRects()[0]; if (r) place(Math.floor((r.left - root.getBoundingClientRect().left + root.scrollLeft + 2) / step())); };
  watch(); measure();
  return () => { cancelAnimationFrame(busy); sizes.disconnect(); changes.disconnect(); root.removeEventListener('scroll', follow); pager.clear(me); };
}

/** A long list as pages of cards: as many as fit in the box, all the same size. */
export function shelf({ minW = 210, height = 150, gap = 14, label }) {
  const el = h('div', { class: 'shelf', role: 'group', 'aria-label': label }); const me = {}; let items = []; let at = 0; let draw = (x) => x;
  function paint(move = false) {
    if (!el.isConnected || !el.clientWidth) return;
    const cols = Math.max(1, Math.floor((el.clientWidth + gap) / (minW + gap))); const rows = Math.max(1, Math.floor((el.clientHeight + gap) / (height + gap))); const per = cols * rows; const count = Math.max(1, Math.ceil(items.length / per));
    at = Math.min(at, count - 1);
    el.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`; el.style.gridAutoRows = `${items.length > per / 2 ? Math.min(height * 1.35, (el.clientHeight + gap) / rows - gap) : height}px`; el.style.gap = `${gap}px`;
    fill(el, items.slice(at * per, (at + 1) * per).map(draw));
    pager.set(me, { count, at, go: (n) => { at = n; paint(true); } });
    if (move) motion.settle([...el.children]);
  }
  const ro = new ResizeObserver(() => paint()); ro.observe(el);
  return { el, show(list, fn, { keep = false } = {}) { items = list; draw = fn; if (!keep) at = 0; paint(); }, stop() { ro.disconnect(); pager.clear(me); } };
}

/** A game or a training round: made a little smaller when it's taller than the window, never below 60 %. */
export function stage(root) {
  let busy = 0; let last = 1; root.classList.add('staged');
  function measure() {
    busy = 0; if (!root.isConnected) return;
    const room = root.parentElement.clientHeight - parseFloat(getComputedStyle(root.parentElement).paddingTop) - parseFloat(getComputedStyle(root.parentElement).paddingBottom) - [...root.parentElement.children].reduce((a, x) => a + (x === root ? 0 : x.offsetHeight), 0);
    let z = 1; root.style.zoom = 1; root.style.overflowY = 'visible'; root.style.height = 'auto';
    for (let i = 0; i < 4 && z > 0.6; i++) { const tall = root.scrollHeight * z; if (tall <= room + 1) break; z = Math.max(0.6, z * Math.max(0.8, (room - 1) / tall)); root.style.zoom = z; }
    last = z; root.style.height = `${room / z}px`; root.style.overflowY = root.scrollHeight * z > room + 2 ? 'auto' : 'visible';
  }
  const later = () => { busy ||= requestAnimationFrame(measure); };
  const sizes = new ResizeObserver(later); sizes.observe(root.parentElement);
  let was = 0; // only when the content itself got taller or shorter
  const changes = new MutationObserver(() => { const n = Math.round([...root.children].reduce((a, x) => Math.max(a, x.offsetTop + x.offsetHeight), 0)); if (Math.abs(n - was) > 3) { was = n; later(); } });
  changes.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'class', 'style'] });
  root.addEventListener('load', later, true); // pictures
  measure();
  return () => { cancelAnimationFrame(busy); sizes.disconnect(); changes.disconnect(); };
}

/** What a page needs to fit. Pages of cards, and pages that fill the window themselves, need nothing. */
export function fit(view, path) {
  const root = [...view.children].reverse().find((x) => x.matches('.page, .life'));
  if (!root || root.matches('.fills') || root.querySelector('.board')) { root?.classList.add('fills'); return () => {}; }
  return /^\/gym\/(play\/|chess\/|review$|train\/(mix|checkin|marathon|playlist\/|skill\/))/.test(path) ? stage(root) : book(root);
}
