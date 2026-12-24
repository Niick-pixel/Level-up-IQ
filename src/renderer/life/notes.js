// Notes: a list, and one note written in Markdown. It saves by itself.
import { h, fill, toast, extLink } from '../ui/dom.js';
import { iconButton, segmented, sheet } from '../ui/kit.js';
import { icon } from '../ui/icons.js';
import { act, undoToast, reason } from './forms.js';
import { blocks, inline, toggleLine, continueList } from '../../shared/markdown.js';
import { keyOf } from '../../shared/recurrence.js';
import { notesTabs } from './notes-tabs.js';

const life = window.api.life;
const ago = (t) => { const d = new Date(t); const today = keyOf(new Date()) === keyOf(d); return today ? d.toLocaleTimeString('en', { hour: '2-digit', minute: '2-digit', hour12: false }) : d.toLocaleDateString('en', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }); };

/** Markdown → elements. onCheck(line) makes the checkboxes work. */
export function rendered(source, { onCheck, onTag } = {}) {
  const one = (x) => {
    if (typeof x === 'string') return x;
    if (x.t === 'link') return extLink(x.href, x.text);
    if (x.t === 'code') return h('code', {}, x.text);
    if (x.t === 'tag') return h('button', { class: 'tag', type: 'button', onclick: () => onTag?.(x.text) }, `#${x.text}`);
    return h(x.t, {}, x.kids.map(one));
  };
  const spans = (t) => inline(t).map(one);
  const withBreaks = (ls) => ls.flatMap((l, i) => (i ? [h('br'), ...spans(l)] : spans(l)));
  return blocks(source).map((b) => {
    switch (b.t) {
      case 'h': return h(`h${b.level + 1}`, {}, spans(b.text));
      case 'code': return h('pre', {}, h('code', {}, b.text));
      case 'quote': return h('blockquote', {}, withBreaks(b.lines));
      case 'hr': return h('hr');
      case 'item': return h('div', { class: `md-item ${b.check ? 'done' : ''}`, role: 'listitem', style: { marginLeft: `${b.depth * 24}px` } }, b.check === null ? h('span', { class: 'mark', 'aria-hidden': 'true' }, b.n === null ? '•' : `${b.n}.`) : h('input', { type: 'checkbox', class: 'check', checked: b.check, 'aria-label': b.text, onchange: () => onCheck?.(b.line) }), h('div', {}, spans(b.text)));
      default: return h('p', {}, withBreaks(b.lines));
    }
  });
}

export async function renderNotes(view, params) {
  let q = ''; let tag = ''; let cur = null; let gone = false; let timer = null; let turn = 0; let mode = 'write';
  const list = h('div', { class: 'note-list', role: 'group', 'aria-label': 'Notes' }); const tags = h('div', { class: 'chips note-tags' }); const pane = h('section', { class: 'lg-card note-pane' });
  const find = h('input', { type: 'text', placeholder: 'Search notes', 'aria-label': 'Search notes', autocomplete: 'off', oninput: () => { q = find.value; drawList(); }, onkeydown: (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); list.querySelector('button')?.focus(); } } });
  const state = h('span', { class: 'small muted', role: 'status' });

  async function drawList() {
    const mine = ++turn; const d = await life.notes({ q, tag }); if (gone || mine !== turn) return;
    if (tag && !d.tags.some((t) => t.tag === tag)) { tag = ''; drawList(); return; }
    const on = list.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    fill(tags, d.tags.slice(0, 14).map((t) => h('button', { class: 'chip', type: 'button', 'aria-pressed': String(t.tag === tag), onclick: () => { tag = tag === t.tag ? '' : t.tag; drawList(); } }, `#${t.tag}`)));
    fill(list, d.notes.length ? d.notes.map((n) => h('button', { type: 'button', 'data-id': n.id, 'aria-current': cur?.id === n.id ? 'true' : null, onclick: () => openNote(n.id) }, h('b', {}, n.pinned ? icon('pin') : null, n.title || n.preview || 'Untitled'), h('span', { class: 'small muted' }, h('span', { class: 'label' }, ago(n.updatedAt)), n.title && n.preview ? ` ${n.preview}` : ''))) : h('p', { class: 'muted', style: { padding: '8px 12px' } }, q || tag ? 'No note matches.' : 'No notes yet.'));
    if (on) list.querySelector(`[data-id="${on}"]`)?.focus();
  }
  list.addEventListener('keydown', (e) => { const b = e.target.closest('button'); const to = e.key === 'ArrowDown' ? b?.nextElementSibling : e.key === 'ArrowUp' ? b?.previousElementSibling || find : null; if (to) { e.preventDefault(); to.focus(); } });

  // --- saving
  const dirty = () => cur && (cur.title !== cur.saved.title || cur.body !== cur.saved.body);
  async function flush() {
    clearTimeout(timer); timer = null; const n = cur; if (!dirty()) return true;
    const now = { title: n.title, body: n.body };
    try { await life.saveNote(n.id, now); n.saved = now; if (cur === n && !dirty()) state.textContent = 'Saved'; if (!gone) drawList(); return true; } catch (err) { state.textContent = `Not saved: ${reason(err)}`; return false; }
  }
  const typed = () => { state.textContent = ''; clearTimeout(timer); timer = setTimeout(flush, 500); };
  /** Leaves the open note: saves it, or removes it if nothing was ever written in it. */
  async function leave() { const n = cur; if (!n) return true; if (!await flush()) return false; if (!n.body.trim() && !n.links.length && (n.daily || !n.title.trim())) await life.removeNote(n.id); return true; }

  async function openNote(id, { write = false } = {}) {
    if (cur?.id === id) return; if (!await leave() || gone) return;
    const n = await life.note(id); if (gone) return;
    if (!n) { cur = null; empty(); drawList(); return; }
    cur = { ...n, saved: { title: n.title, body: n.body } }; mode = write || !n.body ? 'write' : 'read'; state.textContent = ''; history.replaceState(null, '', `#/life/notes?id=${id}`); paint(); drawList();
  }
  const make = act(async () => { if (!await leave()) return; const id = await life.addNote({ body: tag ? `\n\n#${tag}` : '' }); cur = null; q = find.value = ''; await openNote(id, { write: true }); pane.querySelector('.note-title')?.focus(); });
  const daily = act(async () => { if (!await leave()) return; const d = new Date(); const id = await life.dailyNote(keyOf(d), d.toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })); cur = null; await openNote(id, { write: true }); const t = pane.querySelector('textarea'); t?.focus(); t?.setSelectionRange(t.value.length, t.value.length); });
  const remove = act(async () => { await flush(); const n = cur; cur = null; const old = await life.removeNote(n.id); empty(); drawList(); undoToast('Note deleted.', async () => { await life.restoreNote(old); drawList(); openNote(old.id); }); });
  const linkTo = act(async () => {
    const box = h('input', { type: 'text', placeholder: 'Find a plan, goal or project', 'aria-label': 'Find a plan, goal or project', autofocus: true, autocomplete: 'off' }); const menu = h('div', { class: 'menu', style: { maxHeight: '44vh', overflow: 'auto' } });
    const pick = await sheet((close) => { const run = async () => { const xs = await life.linkable(box.value); fill(menu, xs.length ? xs.map((x) => h('button', { type: 'button', onclick: () => close(x) }, h('span', { class: 'grow' }, x.title), h('span', { class: 'label' }, x.when))) : h('p', { class: 'muted' }, 'Nothing found.')); }; box.addEventListener('input', run); run(); return [h('h2', {}, 'Link this note to…'), box, menu, h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'))]; }, { label: 'Link this note' });
    if (pick) { await life.linkNote(cur.id, pick.kind, pick.id); cur.links = (await life.note(cur.id)).links; paint(); }
  });

  function empty() { history.replaceState(null, '', '#/life/notes'); fill(pane, h('div', { class: 'note-empty' }, h('p', {}, 'Pick a note, or write a new one.'), h('p', { class: 'muted small' }, 'Markdown works: # heading, - list, - [ ] checklist, **bold**. Write #word anywhere to tag a note.'))); }

  function paint() {
    const n = cur;
    const title = h('input', { type: 'text', class: 'plain note-title', value: n.title, placeholder: 'Title', 'aria-label': 'Title', maxlength: 200, oninput: () => { n.title = title.value; typed(); }, onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); if (mode === 'read') setMode('write'); pane.querySelector('textarea').focus(); } } });
    const body = h('div', { class: 'note-body' });
    const text = h('textarea', { 'aria-label': 'Note', placeholder: 'Write…', maxlength: 500000, spellcheck: 'true', oninput: () => { n.body = text.value; typed(); } }, n.body);
    const put = (from, to, s) => { text.focus(); text.setSelectionRange(from, to); document.execCommand(s ? 'insertText' : 'delete', false, s); }; // this way Ctrl+Z in the box keeps working
    const around = (m) => { const { selectionStart: a, selectionEnd: b } = text; put(a, b, `${m}${text.value.slice(a, b)}${m}`); text.setSelectionRange(a + m.length, b + m.length); };
    text.addEventListener('keydown', (e) => {
      if (e.isComposing) return; const k = e.key.toLowerCase();
      if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && text.selectionStart === text.selectionEnd) { const at = text.selectionStart; const r = continueList(text.value, at); if (r) { e.preventDefault(); if (r.at > at) put(at, at, r.text.slice(at, r.at)); else put(r.at, at, ''); } } else if (e.ctrlKey && !e.shiftKey && !e.altKey && (k === 'b' || k === 'i')) { e.preventDefault(); around(k === 'b' ? '**' : '*'); }
    });
    const read = () => h('div', { class: 'md' }, n.body.trim() ? rendered(n.body, { onCheck: (line) => { n.body = toggleLine(n.body, line); const top = body.scrollTop; text.value = n.body; fill(body, read()); body.scrollTop = top; typed(); }, onTag: (t) => { tag = t; drawList(); } }) : h('p', { class: 'muted' }, 'Nothing written yet.'));
    const setMode = (m) => { mode = m; seg.set?.(m); fill(body, m === 'write' ? text : read()); body.classList.toggle('writing', m === 'write'); if (m === 'write') text.focus({ preventScroll: true }); };
    const seg = segmented({ label: 'View', options: [['write', 'Write'], ['read', 'Read']], value: mode, onChange: setMode });
    n.toggle = () => setMode(mode === 'write' ? 'read' : 'write');
    fill(pane, h('header', { class: 'note-head' }, title, state, seg, iconButton('pin', n.pinned ? 'Unpin' : 'Pin to the top', act(async (e) => { n.pinned = !n.pinned; e?.currentTarget?.setAttribute('aria-pressed', String(n.pinned)); await life.pinNote(n.id, n.pinned); paint(); drawList(); }), { 'aria-pressed': String(n.pinned) }), iconButton('link', 'Link to a plan, goal or project', linkTo), iconButton('copy', 'Save as a Markdown file', act(async () => { const f = await life.saveFile(n.title || 'Note', 'md', `${n.title ? `# ${n.title}\n\n` : ''}${n.body}`); if (f) toast(`Saved as ${f}.`); })), iconButton('trash', 'Delete this note', remove)),
      n.links.length ? h('div', { class: 'chips' }, n.links.map((l) => h('span', { class: 'chip' }, h('a', { href: l.href }, l.title), h('button', { type: 'button', class: 'x', 'aria-label': `Remove the link to ${l.title}`, onclick: act(async () => { await life.unlinkNote(n.id, l.kind, l.id); n.links = n.links.filter((x) => x !== l); paint(); }) }, icon('close'))))) : null, body);
    setMode(mode); if (mode === 'write' && !n.body) title.focus();
  }

  const keys = (e) => { if (!e.ctrlKey || e.altKey || e.shiftKey || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(); if (k === 'n') { e.preventDefault(); make(); } else if (k === 'e' && cur) { e.preventDefault(); cur.toggle(); } else if (k === 's') { e.preventDefault(); flush(); } };
  document.addEventListener('keydown', keys); const hide = () => { flush(); }; addEventListener('blur', hide); addEventListener('pagehide', hide);
  view.append(h('div', { class: 'life notes fills' }, h('aside', { class: 'lg-card' }, notesTabs('notes'), h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', title: 'Ctrl+N', onclick: make }, icon('plus'), ' New note'), h('button', { class: 'btn', type: 'button', onclick: daily }, 'Today’s note')), find, tags, list), pane));
  empty(); const want = params?.get('id'); if (want) await openNote(want); await drawList();
  return () => { gone = true; document.removeEventListener('keydown', keys); removeEventListener('blur', hide); removeEventListener('pagehide', hide); leave(); };
}
