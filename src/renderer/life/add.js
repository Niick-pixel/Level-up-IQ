// "New", from anywhere in Life: write anything, a line for each thing, and it goes where it belongs.
import { h, toast } from '../ui/dom.js';
import { sheet } from '../ui/kit.js';
import { act, sortSheet, savedText } from './forms.js';

/** Saves what's clear and asks about the rest. Returns true when something was saved. */
export async function addText(text) {
  const items = await window.api.life.dump(text);
  if (!items.length) return false;
  if (items.length > 1 || items.some((x) => x.unsure.length || !['plan', 'list'].includes(x.kind))) return Boolean(await sortSheet(items));
  toast(savedText((await window.api.life.save(items)).n), 4000);
  return true;
}

let open = false;
export async function openAdd() {
  if (open) return;
  open = true;
  const text = await sheet((close) => {
    const box = h('textarea', { autofocus: true, 'aria-label': 'What’s on your mind?', placeholder: 'lunch with Sam friday 1pm\nstretch every day\nbuy milk', maxlength: 20000, style: { minHeight: '120px' }, onkeydown: (e) => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); close(box.value); } } });
    return [h('h2', {}, 'What’s on your mind?'), h('p', { class: 'muted' }, 'A plan, a habit, something to remember. One line for each.'), box,
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel'), h('button', { class: 'btn primary', type: 'button', title: 'Ctrl+Enter', onclick: () => close(box.value) }, 'Add'))];
  }, { label: 'Add something' });
  open = false;
  if (text?.trim()) await act(addText)(text);
}
