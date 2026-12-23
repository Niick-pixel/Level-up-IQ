// Phone backup against a small server that keeps ntfy's rules: delays from 10 s to 3 days, DELETE by
// sequence id, and 429 when it's too much.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import phoneModule from '../src/main/core/alarms/phone.js';

const { PhoneBackup, cleanServer, newTopic } = phoneModule;
const MIN = 60000; const T0 = new Date(2026, 5, 10, 7).getTime();

async function setup(t, { times = ['08:00', '20:00'] } = {}) {
  const clock = { t: T0 }; const box = { state: {}, topic: null, answers: new Map(), quiet: new Map(), waiting: new Map(), log: [], limit: Infinity, down: false };
  const server = http.createServer((req, res) => {
    let body = ''; req.on('data', (d) => { body += d; }).on('end', () => {
      if (box.down) { req.socket.destroy(); return; }
      if (box.limit-- <= 0) { res.writeHead(429, { 'Retry-After': '5' }).end(); return; }
      const [, topic, id] = req.url.split('/'); box.log.push({ method: req.method, topic, id, body, title: req.headers.title, priority: req.headers.priority });
      if (req.method === 'DELETE') { box.waiting.delete(id); res.end('{}'); return; }
      const at = req.headers.at ? Number(req.headers.at) * 1000 : null;
      if (at !== null && (at - clock.t < 10000 || at - clock.t > 3 * 86400000)) { res.writeHead(400).end(); return; }
      if (at) box.waiting.set(id, { at, body }); res.end('{}');
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r)); t.after(() => server.close());
  const doses = (from, to) => { const out = []; for (let d = 0; d < 6; d++) for (const x of times) { const at = new Date(2026, 5, 9 + d, +x.slice(0, 2), +x.slice(3)).getTime(); const key = `s|${d}|${x}`; if (at >= from && at <= to) out.push({ key, at, local: `2026-06-${String(9 + d).padStart(2, '0')} ${x}`, answered: box.answers.has(key), quietUntil: box.quiet.get(key) }); } return out; };
  const make = () => new PhoneBackup({ fetch, now: () => clock.t, load: () => box.state, save: (x) => { box.state = JSON.parse(JSON.stringify(x)); }, topic: { get: () => box.topic, set: (v) => { box.topic = v; } }, doses, timers: false });
  const p = make(); p.setUp({ server: `http://127.0.0.1:${server.address().port}` });
  return { p, make, clock, box, doses };
}
const minutes = (box, from = T0) => [...box.waiting.values()].map((x) => (x.at - from) / MIN).sort((a, b) => a - b);

test('nothing is sent until it’s turned on', async (t) => { const { p, box } = await setup(t); await p.sync(); assert.equal(box.log.length, 0); assert.match(box.topic, /^mg-[a-z2-9]{26}$/); });

test('48 hours of doses are scheduled, four pushes each, and nothing private is in them', async (t) => {
  const { p, box } = await setup(t); await p.turn(true);
  assert.equal(box.waiting.size, 16); assert.deepEqual(minutes(box).slice(0, 5), [65, 70, 75, 80, 785]);
  for (const m of box.log) { assert.match(m.body, /^Time for your \d\d:\d\d\. Ignore if already taken\.$/); assert.equal(m.priority, '5'); assert.equal(m.title, 'Reminder'); assert.match(m.id, /^[0-9a-f]{24}$/); }
  await p.sync(); assert.equal(box.log.length, 16, 'nothing is sent twice');
});

test('answering cancels the rest, a day later the next ones are added', async (t) => {
  const { p, clock, box } = await setup(t); await p.turn(true); clock.t = T0 + 66 * MIN; // the first push already went out
  box.answers.set('s|1|08:00', 1); await p.sync();
  assert.ok(minutes(box).every((m) => m > 90)); assert.equal(box.log.filter((x) => x.method === 'DELETE').length, 4, 'also the one already shown, to clear it');
  clock.t = T0 + 24 * 60 * MIN; box.answers.set('s|1|20:00', 1); await p.sync(); assert.equal([...box.waiting.values()].filter((x) => x.at > clock.t).length, 16);
});

test('an unanswered dose keeps its pushes, and snoozing here moves them', async (t) => {
  const { p, clock, box } = await setup(t); await p.turn(true); clock.t = T0 + 71 * MIN; await p.sync(); assert.equal(box.log.filter((x) => x.method === 'DELETE').length, 0);
  box.quiet.set('s|1|08:00', clock.t + 15 * MIN); await p.sync(); assert.deepEqual(minutes(box).slice(0, 4), [91, 96, 101, 106]);
});

test('no connection: it says so, keeps its list, and catches up', async (t) => {
  const { p, box, make } = await setup(t); await p.turn(true); box.down = true; box.answers.set('s|1|08:00', 1); await p.sync();
  assert.match(p.status().error, /reached/); assert.equal(box.waiting.size, 16);
  box.down = false; const again = make(); await again.sync(); assert.equal(box.waiting.size, 12, 'also after a restart'); assert.equal(again.status().error, null);
});

test('a server that says "slow down" gets the soonest doses first, and the rest later', async (t) => {
  const { p, box } = await setup(t); box.limit = 5; await p.turn(true); assert.deepEqual(minutes(box), [65, 70, 75, 80, 785]); assert.match(p.status().error, /slow down/);
  box.limit = Infinity; await p.sync(); assert.equal(box.waiting.size, 16);
});

test('turning it off cancels everything; a new topic leaves nothing on the old one', async (t) => {
  const { p, box } = await setup(t); await p.turn(true); const old = box.topic; await p.renew(); assert.notEqual(box.topic, old); assert.equal(box.waiting.size, 16);
  await p.turn(false); assert.equal(box.waiting.size, 0); assert.equal(p.status().leftovers, false);
  box.down = true; await p.turn(true); box.down = false; await p.sync(); box.down = true; await p.turn(false); assert.equal(p.status().leftovers, true); assert.throws(() => p.setUp({ server: 'https://other.example' }), /off first/); await assert.rejects(p.renew(), /cancelled yet/);
  box.down = false; await p.sync(); assert.equal(box.waiting.size, 0);
});

test('only safe server addresses', () => {
  assert.equal(cleanServer(''), 'https://ntfy.sh'); assert.equal(cleanServer('https://push.example.org/ntfy/'), 'https://push.example.org/ntfy'); assert.equal(cleanServer('http://192.168.1.4:8080'), 'http://192.168.1.4:8080');
  for (const bad of ['http://ntfy.sh', 'ftp://x', 'nope', 'https://a:b@ntfy.sh', 'https://ntfy.sh/?x=1', 'http://10.evil.com']) assert.throws(() => cleanServer(bad));
  assert.notEqual(newTopic(), newTopic());
});

test('the phone follows the medicine page: answers, snoozes and "pause all", but not "quiet for 2 minutes"', async () => {
  const { dosesBetween } = (await import('../src/main/core/alarms/schedule.js')).default; const { readEvents } = (await import('../src/main/core/alarms/engine.js')).default;
  const at = new Date(2026, 5, 10, 8).getTime(); const s = { id: 's', medicine_id: 'm', kind: 'daily', rule: { times: ['08:00'] }, valid_from: '2026-06-01', valid_to: null, from_at: at - 9 * 86400000, to_at: null };
  const run = (events, extra = {}) => phoneModule.phoneDoses({ schedules: [s], events, dosesBetween, readEvents, now: at + 10 * MIN, ...extra }, at - MIN, at + MIN)[0];
  const free = run([]); assert.equal(free.answered, false); assert.equal(free.quietUntil, 0); assert.equal(free.local, '2026-06-10 08:00');
  const ev = (type, reason, id = type) => ({ id, dose_key: free.key, medicine_id: 'm', schedule_id: 's', due_at: at, due_local: free.local, type, at: at + 6 * MIN, reason });
  assert.equal(run([ev('muted', 'quiet:2')]).quietUntil, 0); assert.equal(run([ev('snoozed', 'snooze:10')]).quietUntil, at + 16 * MIN); assert.equal(run([ev('taken')]).answered, true); assert.equal(run([ev('skipped', 'x')]).answered, true);
  assert.equal(run([ev('taken', null, 'a'), ev('undone', 'a')]).answered, false, 'undo brings the phone back too');
  assert.equal(run([], { pause: { from: at, until: at + 60 * MIN } }).quietUntil, at + 60 * MIN);
});

test('the private topic is stored encrypted, and the keys page can neither see nor change it', async () => {
  const { Secrets } = (await import('../src/main/core/secrets.js')).default;
  const s = new Secrets(null, { isEncryptionAvailable: () => true, encryptString: (x) => Buffer.from(x).reverse(), decryptString: (b) => Buffer.from(b).reverse().toString() });
  s.set('phone', newTopic()); assert.ok(s.get('phone')); assert.ok(!('phone' in s.status().keys)); assert.ok(!JSON.stringify(s.mem).includes(s.get('phone')));
});
