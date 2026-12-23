// Phone backup: a push on your phone when this PC can't ring. Optional and off until you set it up.
import { h, fill, toast, plural } from '../ui/dom.js';
import { sheet } from '../ui/kit.js';
import { clock, dayAnd, reason } from './med-strip.js';

const api = window.api.meds;
const PLAIN = 'A PC app cannot ring when the PC is off or you’re not home.';

/** The line in "Will it ring?". */
export function phoneRow(row, p, redraw) {
  const title = 'If the PC is off, or you aren’t home';
  const open = (label) => h('button', { class: 'btn small', type: 'button', onclick: async () => { await setUp(p); await redraw(); } }, label);
  if (!p.on) return row(p.leftovers ? false : null, title, p.leftovers ? 'Phone backup is off, but some messages couldn’t be cancelled yet and may still arrive. Mind Gym keeps trying.' : `${PLAIN} After a restart it also stays silent until you sign in. Your phone can be a backup.`, open('Set up phone backup'));
  const detail = p.blocked || (p.error ? `${p.error} Mind Gym keeps trying. ${p.waiting ? `${plural(p.waiting, 'message')} already waiting on the server.` : 'Your phone won’t ring yet.'}`
    : `Your phone gets a message 5, 10, 15 and 20 minutes after a dose you haven’t answered. ${p.waiting ? `${plural(p.waiting, 'message')} scheduled for the next 48 hours.` : 'Nothing to schedule right now.'}${p.okAt ? ` Last checked ${dayAnd(p.okAt)}.` : ''}${p.testedAt ? '' : ' You haven’t confirmed that your phone rings.'}`);
  return row(p.blocked || p.error ? false : p.testedAt ? true : null, title, detail, open('Phone backup'));
}

async function setUp(first) {
  await sheet((close) => {
    const box = h('div', { class: 'phone-setup' });
    const act = (fn) => async (e) => { const b = e.currentTarget; b.disabled = true; try { await fn(); } catch (err) { toast(reason(err), 7000); } finally { b.disabled = false; } };
    const link = (url, text) => h('a', { href: '#', onclick: (e) => { e.preventDefault(); window.api.openExternal(url); } }, text);

    function intro() {
      const server = h('input', { type: 'text', value: first.server, spellcheck: 'false', autocomplete: 'off', 'aria-label': 'ntfy server' });
      fill(box, h('h2', {}, 'Your phone as a backup'),
        h('p', {}, h('strong', {}, PLAIN), ' With this on, a free service called ntfy sends your phone a message if you haven’t answered a dose.'),
        h('ul', {},
          h('li', {}, 'The messages are scheduled for the next 48 hours, so they arrive even if the PC is switched off. If it stays off longer, they stop.'),
          h('li', {}, 'They only say “Time for your 08:00. Ignore if already taken.” Never the name of a medicine. The server does see the times.'),
          h('li', {}, 'Answer on the PC and the rest are cancelled. If the PC is offline or off, they still arrive. You can’t answer from the phone.'),
          h('li', {}, 'It’s a backup, not a replacement: it needs the phone’s internet, its battery, and a service Mind Gym doesn’t run.')),
        h('details', {}, h('summary', {}, 'Use your own ntfy server'), h('label', { class: 'f' }, h('span', {}, 'Server'), server)),
        h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: () => close() }, 'Not now'),
          h('button', { class: 'btn primary', type: 'button', autofocus: true, onclick: act(async () => { await api.phoneSetUp(server.value); await pair(); }) }, 'Set it up')));
    }

    async function pair() {
      const l = await api.phoneLink(); const s = (await api.health()).phone;
      const heard = h('div', { class: 'row' });
      const tooMany = s.aDay > 240 && s.server === 'https://ntfy.sh';
      fill(box, h('h2', {}, s.on ? 'Phone backup is on' : 'Connect your phone'),
        h('div', { class: 'phone-pair' },
          h('div', { class: 'qr', role: 'img', 'aria-label': 'Code to scan with an Android phone' }, qr(l.qr)),
          h('ol', {},
            h('li', {}, 'Install ', h('strong', {}, 'ntfy'), ' on the phone: ', link('https://play.google.com/store/apps/details?id=io.heckel.ntfy', 'Android'), ' or ', link('https://apps.apple.com/us/app/ntfy/id1625396347', 'iPhone'), '.'),
            h('li', {}, h('strong', {}, 'Android: '), 'scan the code. Then, in ntfy, turn on “Instant delivery” for this topic, and let its top priority override Do Not Disturb. Without instant delivery a message can come many minutes late.'),
            h('li', {}, h('strong', {}, 'iPhone: '), 'add a subscription in ntfy with the name below', l.server === 'https://ntfy.sh' ? '.' : `, and ${l.server} as the server.`, ' ntfy doesn’t promise it gets through silent mode or a Focus, and some people report missed messages. Test it with the phone locked.'),
            h('li', {}, 'Send a test.'))),
        h('div', { class: 'topic' }, h('code', {}, l.topic), h('span', { class: 'small muted' }, 'This name works like a password. Anyone who has it can read the times and send you messages.')),
        tooMany ? h('p', { class: 'g-msg bad' }, `That would be about ${s.aDay} messages a day. ntfy.sh allows 250, so some may not arrive.`) : null,
        h('div', { class: 'row' }, h('button', { class: `btn${s.on ? '' : ' primary'}`, type: 'button', onclick: act(async () => {
          await api.phoneTest();
          fill(heard, 'Did your phone ring?', h('button', { class: 'btn small primary', type: 'button', onclick: act(async () => { await api.phoneHeard(true); await api.phoneOn(true); await pair(); toast('Phone backup is on.'); }) }, 'Yes, it rang'),
            h('button', { class: 'btn small', type: 'button', onclick: act(async () => { await api.phoneHeard(false); fill(heard, h('span', { class: 'small' }, 'Check that the name matches exactly, that the phone is online, and that ntfy may show notifications. Then send another.')); }) }, 'No'));
        }) }, 'Send a test'), heard),
        s.testedAt ? h('p', { class: 'small muted' }, `It rang when you tested it at ${clock(s.testedAt)} on ${new Date(s.testedAt).toLocaleDateString('en', { day: 'numeric', month: 'long' })}.`) : null,
        h('div', { class: 'actions' },
          s.on ? h('button', { class: 'btn ghost', type: 'button', onclick: act(async () => { const r = await api.phoneOn(false); toast(r.leftovers ? 'Off. Some messages couldn’t be cancelled yet; Mind Gym keeps trying.' : 'Phone backup is off, and nothing is waiting.', 6000); close(); }) }, 'Turn it off') : null,
          s.ready && s.on ? h('button', { class: 'btn ghost', type: 'button', onclick: act(async () => { await api.phoneNew(); await pair(); toast('New name made. Subscribe to it on your phone; the old one gets nothing.', 7000); }) }, 'Make a new name') : null,
          h('button', { class: 'btn', type: 'button', onclick: () => close() }, s.on ? 'Done' : 'Close')));
    }
    if (first.on) pair().catch((err) => toast(reason(err))); else intro();
    return box;
  }, { cls: 'wide', label: 'Phone backup' });
}

function qr({ size, d }) {
  const NS = 'http://www.w3.org/2000/svg'; const svg = document.createElementNS(NS, 'svg'); const path = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', `-3 -3 ${size + 6} ${size + 6}`); path.setAttribute('d', d); path.setAttribute('fill', '#000'); svg.append(path);
  return svg;
}
