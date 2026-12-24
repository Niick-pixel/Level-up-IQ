// Made-up data for the checks: projects, dates, a real calendar, lines from other years, a habit with
// a history, a stuck plan and an overfull day. before(dir) writes files; page(goalId) runs in the window.
const fs = require('fs'); const path = require('path');
const key = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const ago = (years, months) => { const d = new Date(); const t = new Date(d.getFullYear() - years, d.getMonth() - months, 1); const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(Math.min(d.getDate(), last)).padStart(2, '0')}`; };
exports.before = (dir) => { const e = (n, title, time, durationMin, x) => ({ id: `${title}${n}`, title, date: key(n), time, durationMin, allDay: !time, where: '', busy: true, ...x });
  fs.writeFileSync(path.join(dir, 'calendar.json'), JSON.stringify({ calendars: [{ id: 'demo', name: 'Work', on: true, at: Date.now(), error: null, events: [e(0, 'Design review', '15:00', 60, { where: 'Room 4' }), e(0, 'Office closed', null, 1440, { busy: false }), e(1, 'One to one with Alex', '10:30', 30), e(2, 'Quarterly plan', '09:00', 180), e(-1, 'Retro', '16:00', 45), e(5, 'Conference', null, 1440), e(6, 'Conference', null, 1440)] }] })); };
exports.page = `(async () => { const l = api.life; const k = ${JSON.stringify(Object.fromEntries(Array.from({ length: 60 }, (_, i) => [i - 50, key(i - 50)])))};
  const goal = (await l.year(new Date().getFullYear())).goals[0]?.id;
  const a = await l.addProject({ title: 'Paint the kitchen', why: 'Brighter mornings', due: k[9], goalId: goal }); const ts = []; for (const t of ['Choose a colour', 'Buy paint and tape', 'Move the furniture out', 'First coat', 'Second coat', 'Put everything back']) ts.push(await l.addTask(a, t));
  await l.editTask(ts[0], { done: true }); await l.scheduleTask(ts[1], k[1]); await l.addNote({ title: 'Colours we liked', body: 'Warm white, sage', link: { kind: 'project', id: a } });
  const b = await l.addProject({ title: 'Learn to bake bread', why: 'Something to do with my hands' }); await l.addTask(b, 'Feed the starter'); await l.addProject({ title: 'Family photo book', due: k[-2] });
  await l.addDate({ title: 'Robin', kind: 'birthday', date: '1990' + k[4].slice(4), yearly: true, remindDays: 7 }); await l.addDate({ title: 'Passport', kind: 'renewal', date: k[8] }); await l.addDate({ title: 'Train to the sea', kind: 'trip', date: k[2], remindDays: null });
  await l.line('${ago(1, 0)}', 'First snow. We walked home the long way.'); await l.line('${ago(0, 1)}', 'Finished the shelf at last.'); await l.line('${ago(2, 0)}', 'Moved in. Boxes everywhere, pizza on the floor.');
  const h = await l.addHabit({ name: 'Practise guitar', rule: { freq: 'daily' }, small: 'One song' }); for (let i = 1; i < 45; i++) if (i % 7 !== 3 && i !== 12 && i !== 13) await l.habit(h, k[-i], true, i % 9 === 0 ? 'small' : undefined);
  const mon = k[-((new Date().getDay() + 6) % 7)]; await l.weekThree(mon, 1, { text: 'Send the offer' }); await l.weekThree(mon, 1, { done: true }); await l.weekThree(mon, 2, { text: 'Two evenings without a screen' });
  let s = await l.addPlan({ title: 'Sort the tax papers', date: k[-3], durationMin: 120 }); for (const d of [-2, -1, 0]) await l.postpone(s, k[d - 1], k[d]); await l.addPlan({ title: 'Prepare the workshop', date: k[0], durationMin: 480 });
  return { project: a, habit: h }; })()`;
