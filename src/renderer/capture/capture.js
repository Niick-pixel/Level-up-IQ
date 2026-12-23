// Quick capture: type, see what it was understood as, Enter saves. Unsure? The first Enter shows why.
import { h, fill } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { captureRow, savedText, reason } from '../life/forms.js';

const input = h('input', { type: 'text', placeholder: 'call mom sat 10am · gimnasio lunes y viernes 7am', 'aria-label': 'What’s on your mind?', maxlength: 500, autocomplete: 'off', spellcheck: 'false' });
const dictation = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Speak instead of typing', title: 'Speak instead of typing', onclick: () => { input.focus(); note.textContent = 'Press Win + H and speak. Windows types it here.'; fit(); } }, icon('mic'));
const box = h('div', { class: 'understood', hidden: true });
const note = h('p', { class: 'small muted', role: 'status' });
const save = h('button', { class: 'btn primary small', type: 'submit' }, 'Save');
const form = h('form', {}, h('div', { class: 'line' }, icon('plus'), input, dictation, h('kbd', {}, 'Esc')), box, h('div', { class: 'foot' }, note, save));
document.getElementById('bar').append(form);

let row = null; let turn = 0; let seen = false; let read = Promise.resolve();
const fit = () => requestAnimationFrame(() => window.capture.size(document.getElementById('bar').offsetHeight + 28));
new ResizeObserver(fit).observe(document.getElementById('bar'));

async function understand() {
  const mine = ++turn; const text = input.value.trim();
  if (!text) { row = null; box.hidden = true; save.hidden = true; note.textContent = 'English, Spanish, or both.'; return; }
  try {
    const r = await window.capture.parse(text);
    if (mine !== turn) return;
    row = captureRow(r); seen = false;
    fill(box, row); box.hidden = false; save.hidden = false;
    note.textContent = r.unsure?.length ? 'Not sure about this one. Check it, then save.' : 'Enter saves it.';
  } catch (err) { note.textContent = reason(err); }
}
input.addEventListener('input', () => { read = understand(); });
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  await read;
  if (!row) return;
  const unsure = row.classList.contains('unsure');
  if (unsure && !seen && document.activeElement === input) { seen = true; note.textContent = 'Press Enter again if this is right.'; return; } // never guess silently
  try {
    const { n } = await window.capture.save([row.item()]);
    input.value = ''; await understand(); note.textContent = savedText(n);
    setTimeout(() => window.capture.close(), 900);
  } catch (err) { note.textContent = reason(err); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') window.capture.close(); });
window.capture.onShow(({ theme }) => { document.documentElement.dataset.theme = theme; input.focus(); input.select(); read = understand(); });
understand();
