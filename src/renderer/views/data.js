// Backups, restore, export and import, and the message you get when a file was damaged.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet } from '../ui/kit.js';

const reason = (err) => String(err?.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
const niceDate = (d) => new Date(`${d}T12:00`).toLocaleDateString('en', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const KIND = { auto: 'Automatic', manual: 'Made by you', before: 'Before a change', first: 'Before 2.0' };

const ask = (title, text, yes, cls = 'primary') => sheet((close) => [
  h('h2', {}, title), [].concat(text).map((t) => h('p', { class: 'muted' }, t)),
  h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close(false) }, 'Cancel'), h('button', { class: `btn ${cls}`, type: 'button', onclick: () => close(true) }, yes)),
], { label: title });

/** One sentence per problem: what happened, what was done, what is lost. */
export function describeIssue(i) {
  const from = i.restoredFrom ? `The copy from ${niceDate(i.restoredFrom)} was used instead.` : 'There was no backup of it, so it starts empty.';
  const kept = i.keptAs ? ` The damaged file is kept as ${i.keptAs}.` : '';
  switch (i.kind) {
    case 'corrupt': return i.lost ? `${i.file} had ${plural(i.lost, 'damaged line')}. ${i.restoredFrom ? `Missing entries were put back from the backup of ${niceDate(i.restoredFrom)}.` : 'Everything else in it was kept.'}${kept}` : `${i.file} was damaged. ${from}${kept}`;
    case 'unreadable': return `${i.file} couldn’t be opened (${i.detail}); another program may be using it. It was left alone, and changes to it aren’t saved until you restart Mind Gym.`;
    case 'write-failed': return `${i.file} couldn’t be saved (${i.detail}). Check that the disk isn’t full.`;
    case 'life-closed': return `The Life database couldn’t be opened: ${i.detail}`;
    case 'backup-failed': return `The ${i.file} didn’t work: ${i.detail}`;
    default: return `${i.file}: ${i.detail || i.kind}`;
  }
}

const told = new Set();
export async function tellIssues(issues) {
  const fresh = issues.filter((i) => !told.has(`${i.kind} ${i.file}`));
  if (!fresh.length) return;
  fresh.forEach((i) => told.add(`${i.kind} ${i.file}`));
  await sheet((close) => [
    h('h2', {}, 'Something was wrong with your saved data'),
    fresh.map((i) => h('p', {}, describeIssue(i))),
    h('div', { class: 'actions' },
      h('button', { class: 'btn', type: 'button', onclick: () => window.api.openDataFolder() }, 'Open the data folder'),
      h('button', { class: 'btn primary', type: 'button', onclick: () => close() }, 'OK')),
  ], { label: 'Storage problem' });
}

export async function dataSection(field) {
  const box = h('div', { class: 'card' });
  const button = (label, fn, cls = '') => h('button', {
    class: `btn small ${cls}`, type: 'button',
    onclick: async (e) => {
      const b = e.currentTarget;
      b.disabled = true;
      try { await fn(); } catch (err) { toast(reason(err), 7000); } finally { b.disabled = false; }
    },
  }, label);

  async function chooseBackup(backups) {
    const id = await sheet((close) => [
      h('h2', {}, 'Restore a backup'),
      h('p', { class: 'muted' }, 'Mind Gym saves a copy of today first, then restarts. Doses you already logged are never removed.'),
      h('div', { class: 'menu', style: { maxHeight: '46vh', overflow: 'auto' } }, backups.map((b) => h('button', { type: 'button', onclick: () => close(b.id) }, h('span', { style: { flex: 1 } }, `${niceDate(b.date)}, ${b.time}`), h('span', { class: 'label' }, KIND[b.kind])))),
      h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Cancel')),
    ], { label: 'Restore a backup' });
    if (!id) return;
    const b = backups.find((x) => x.id === id);
    if (await ask('Go back to this backup?', `Everything returns to how it was on ${niceDate(b.date)} at ${b.time}. Mind Gym restarts.`, 'Restore and restart')) await window.api.restoreBackup(id);
  }

  async function importFile() {
    const s = await window.api.pickImport();
    if (!s) return;
    const parts = [[s.rounds, 'round'], [s.cards, 'review card'], [s.medicines, 'medicine'], [s.doses, 'dose event'], [s.plans, 'plan'], [s.habits, 'habit'], [s.notes, 'note']].filter(([n]) => n).map(([n, w]) => plural(n, w));
    if (await ask('Replace your data with this file?', [`${s.file}${s.exportedAt ? `, exported ${niceDate(s.exportedAt.slice(0, 10))}` : ''}: ${parts.join(', ') || 'no entries'}.`, 'A copy of what you have now is saved first. Mind Gym restarts.'], 'Import and restart')) await window.api.importPicked();
  }

  async function draw() {
    const d = await window.api.dataStatus();
    const last = d.backups[0];
    fill(box,
      d.lifeOpen ? null : h('p', { class: 'g-msg bad' }, `The Life database isn’t open: ${d.lifeError}`),
      field('Backups', last ? `Made every day, 14 kept. Last: ${niceDate(last.date)}, ${last.time}.` : 'Made every day, 14 kept. None yet.',
        h('div', { class: 'row' }, button('Back up now', async () => { await window.api.backupNow(); toast('Backed up.'); await draw(); }), d.backups.length ? button('Restore…', () => chooseBackup(d.backups)) : null)),
      field('Move to another PC', 'One file with everything from Life and Gym. It isn’t encrypted and includes your medicines and mood, so keep it somewhere private. Saved API keys are left out.',
        h('div', { class: 'row' }, button('Export…', async () => { const f = await window.api.exportAll(); if (f) toast(`Saved as ${f}.`); }), button('Import…', importFile))),
      field('Data folder', d.folder, button('Open', () => window.api.openDataFolder())));
  }
  await draw();
  return box;
}
