// What the app itself has to say, on top of the page in both spaces.
import { h, toast } from './dom.js';

/** One note at most, the same in Life and Gym: an update that's ready, what's new, or that the app keeps running. */
export function note(s, update, info) {
  if (update?.status === 'ready') return h('div', { class: 'update-banner', role: 'status' }, h('span', {}, `Forty ${update.version} is ready. It installs when you quit, or now.`),
    h('button', { class: 'btn small primary', type: 'button', onclick: () => window.api.installUpdate().catch((err) => toast(String(err.message).replace(/^.*Error: /, ''), 6000)) }, 'Restart to update'));
  if (s.lastSeenVersion !== info.version) return h('a', { class: 'update-banner', href: '#/whats-new' }, h('span', {}, s.lastSeenVersion ? `Updated to Forty ${info.version}.` : `Welcome to Forty ${info.version}.`), h('span', { class: 'btn small' }, 'See what’s new'));
  if (s.persistNotice) {
    const el = h('div', { class: 'update-banner', role: 'status' }, h('span', {}, 'Forty starts with Windows and stays on the taskbar when you close it, so it can remind you.'),
      h('span', { class: 'row' }, h('a', { class: 'btn small', href: '#/settings/window', onclick: () => window.api.setSettings({ persistNotice: false }) }, 'Change'),
        h('button', { class: 'btn small', type: 'button', onclick: async () => { await window.api.setSettings({ persistNotice: false }); el.remove(); } }, 'Got it')));
    return el;
  }
  return null;
}
