// Notes, maps, search and patterns.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import lifeDb from '../src/main/life/db.js';
import spaceModule from '../src/main/life/space.js';
import medsModule from '../src/main/life/meds.js';
import { treeOf, mindLayout, bubbleLayout, mapMarkdown, countUnder } from '../src/shared/map-layout.js';
import { blocks, inline, toggleLine, continueList } from '../src/shared/markdown.js';
import { patterns, rankCorrelation, MIN_DAYS } from '../src/shared/patterns.js';

function space(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mg-notes-')); const life = new lifeDb.LifeDb(dir); t.after(() => life.close());
  const clock = { t: new Date(2026, 5, 10, 9).getTime() }; const now = () => clock.t; const meds = new medsModule.Meds({ getLife: () => life, dir, now });
  return Object.assign(new spaceModule.LifeSpace({ life, meds, now }), { clock });
}

test('notes: tags, full-text search, pin, daily note, delete and undo', (t) => {
  const s = space(t); const n = s.notes;
  const a = n.create({ title: 'Mañana', body: 'Comprar flores #casa\n# not a tag\n`#code`' }); s.clock.t += 1000;
  const b = n.create({ title: 'Trip', body: 'Pack the tent. #Travel #casa' });
  assert.deepEqual(n.get(a).tags, ['casa']); assert.deepEqual(n.tags().map((x) => [x.tag, x.n]), [['casa', 2], ['travel', 1]]);
  assert.deepEqual(n.list({ q: 'manana flo' }).map((x) => x.id), [a], 'accents don’t matter, words can be unfinished');
  assert.deepEqual(n.list({ q: '"tent* OR (' }).map((x) => x.id), [], 'symbols can’t break the search'); assert.deepEqual(n.list({ q: '***' }), []);
  assert.deepEqual(n.list().map((x) => x.id), [b, a]); n.pin(a, true); assert.deepEqual(n.list().map((x) => x.id), [a, b]);
  n.save(b, { body: 'Pack the stove' }); assert.equal(n.list({ q: 'tent' }).length, 0); assert.equal(n.list({ q: 'stove' }).length, 1); assert.deepEqual(n.get(b).tags, []);
  const d = n.daily('2026-06-10', 'Wed'); assert.equal(n.daily('2026-06-10', 'x'), d);
  const g = s.day.saveGoal(2026, { title: 'Piano' }); n.link(d, 'goal', g); assert.equal(n.get(d).links[0].title, 'Piano'); assert.equal(n.about('goal', g)[0].id, d);
  assert.throws(() => n.link(d, 'medicine', 'x'), /a plan, a goal or a project/);
  const gone = n.remove(d); assert.equal(n.get(d), null); n.restore(gone); assert.equal(n.get(d).daily, '2026-06-10'); assert.equal(n.get(d).links.length, 1);
  assert.throws(() => n.save(a, { body: 'x'.repeat(500001) }), /too long/); assert.match(n.get(a).body, /flores/);
});

test('maps: made once, saved whole, damaged trees refused', (t) => {
  const s = space(t); const m = s.maps.forYear(2026); const root = m.nodes[0].id;
  assert.equal(m.nodes.length, 1); assert.equal(s.maps.forYear(2026).id, m.id);
  const it = s.day.addToList('Call'); const N = [{ id: root, text: '2026' }, { id: 'b', parent: 'a', text: 'deep', folded: true }, { id: 'a', parent: root, text: 'Work' }, { id: 'c', parent: root, text: 'Call', linkKind: 'list', linkId: it }];
  s.maps.save(m.id, N);
  assert.deepEqual(s.maps.forYear(2026).nodes.map((n) => [n.id, n.parent, n.folded, n.linkKind]), [[root, null, false, null], ['b', 'a', true, null], ['a', root, false, null], ['c', root, false, 'list']]);
  s.day.removeItem(it); assert.equal(s.maps.forYear(2026).nodes[3].linkKind, null, 'the mark goes when the thing is gone');
  for (const bad of [[], [{ id: 'x', parent: 'y' }, { id: 'y', parent: 'x' }, { id: 'r' }], [{ id: 'r' }, { id: 'r2' }], [{ id: 'r' }, { id: 'k', parent: 'nope' }], [{ id: 'r' }, { id: 'r', parent: 'r' }]]) assert.throws(() => s.maps.save(m.id, bad));
  assert.equal(s.maps.forYear(2026).nodes.length, 4);
});

test('map layout: nothing overlaps, folding hides, Markdown keeps the shape', () => {
  const nodes = [{ id: 'r', text: '2026' }]; const size = (id) => ({ w: 60 + (id.length * 37) % 90, h: 30 + (id.length * 13) % 40 });
  for (let i = 0; i < 14; i++) { nodes.push({ id: `b${i}`, parent: 'r', text: `Bubble ${i}` }); for (let j = 0; j < i % 5; j++) { nodes.push({ id: `b${i}-${j}`, parent: `b${i}`, text: 'x' }); if (j === 1) nodes.push({ id: `b${i}-${j}-deeper`, parent: `b${i}-${j}`, text: 'y' }); } }
  const tree = treeOf(nodes); assert.equal(countUnder(tree, 'r'), nodes.length - 1);
  const free = (places) => { const p = [...places.values()]; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(p[i].x - p[j].x) >= (p[i].w + p[j].w) / 2 - 0.01 || Math.abs(p[i].y - p[j].y) >= (p[i].h + p[j].h) / 2 - 0.01, 'overlap'); };
  const mind = mindLayout(tree, 'r', size); assert.equal(mind.size, nodes.length); free(mind); assert.ok([...mind.values()].some((p) => p.side === -1));
  const circle = () => ({ w: 130, h: 130 }); const around = bubbleLayout(tree, circle); assert.equal(around.size, 15); { const p = [...around.values()]; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y) >= 130, 'bubbles touch'); }
  tree.by.get('b4').folded = true; assert.ok(!mindLayout(tree, 'r', size).has('b4-1'));
  assert.equal(mapMarkdown(treeOf([{ id: 'r', text: '2026' }, { id: 'a', parent: 'r', text: 'Work' }, { id: 'b', parent: 'a', text: 'One\ntwo' }, { id: 'c', parent: 'b', text: 'Deep' }])), '# 2026\n\n## Work\n\n- One two\n  - Deep\n');
});

test('Markdown is read into data, and links only go to https', () => {
  const b = blocks('# Hi\ntext **bold** and\nmore\n\n- [ ] milk\n- [x] eggs\n  1. deep\n> q1\n> q2\n```\n# code\n```\n---');
  assert.deepEqual(b.map((x) => x.t), ['h', 'p', 'item', 'item', 'item', 'quote', 'code', 'hr']); assert.deepEqual([b[2].check, b[3].check, b[4].check, b[4].depth, b[4].n], [false, true, null, 1, 1]);
  assert.deepEqual(inline('a **b** `c` #Tag [x](javascript:alert(1)) [y](https://a.b/c) snake_case_name').filter((x) => typeof x === 'object').map((x) => x.t), ['strong', 'code', 'tag', 'link']);
  assert.equal(toggleLine('a\n- [ ] milk', 1), 'a\n- [x] milk');
  assert.deepEqual(continueList('- [x] milk', 10), { text: '- [x] milk\n- [ ] ', at: 17 }); assert.equal(continueList('2. a', 4).text, '2. a\n3. '); assert.deepEqual(continueList('- a\n- ', 6), { text: '- a\n', at: 4 }); assert.equal(continueList('plain', 5), null);
});

test('patterns need 21 days and a clear link, and noise stays quiet', () => {
  const day = (i) => `d${i}`; const make = (n, f) => Object.fromEntries([...Array(n)].map((_, i) => [day(i), f(i)]));
  const linked = (i) => ({ sleep_min: 360 + (i * 37) % 150, mood: (i * 37) % 150 > 70 ? 4 : 2 });
  assert.equal(patterns(make(MIN_DAYS - 1, linked)).found.length, 0); assert.equal(patterns(make(MIN_DAYS - 1, linked)).waiting[0].n, 20);
  const p = patterns(make(30, linked)).found; assert.deepEqual(p.map((x) => [x.x, x.y]), [['sleep_min', 'mood']]); assert.ok(p[0].high > p[0].low);
  assert.equal(patterns(make(60, () => ({ sleep_min: 420, mood: 3 }))).found.length, 0);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; let wrong = 0;
  for (let k = 0; k < 300; k++) wrong += patterns(make(40, () => ({ sleep_min: rnd() * 200, mood: 1 + Math.floor(rnd() * 5) }))).found.length;
  assert.ok(wrong < 9, `random numbers gave ${wrong} of 300`);
  assert.equal(Math.round(rankCorrelation([1, 2, 3], [9, 5, 1])), -1);
});

test('trends leave medicine out, and search finds everything in Life', (t) => {
  const s = space(t); s.meds.save({ active: true, name: 'Samplex', schedule: { kind: 'daily', times: ['08:00'], amount: '1', valid_from: '2026-06-10' } });
  s.day.setMetric('2026-06-09', 'mood', 4); const h = s.day.addHabit({ name: 'Café walk' }); s.day.setHabit(h, '2026-06-10', true);
  const tr = s.trends(30); assert.deepEqual(tr.days, { '2026-06-09': { mood: 4 }, '2026-06-10': { habits: 1 } }); assert.ok(!/samplex/i.test(JSON.stringify(tr)));
  s.addPlan({ title: 'Cafe with Ana', date: '2026-01-05', rule: { freq: 'weekly', every: 1, days: [1] } }); s.day.addToList('Buy café'); s.notes.create({ body: 'the cafe on the corner' }); s.day.saveGoal(2026, { title: 'Open a CAFÉ' });
  const m = s.maps.forYear(2026); s.maps.save(m.id, [...m.nodes, { id: 'n1', parent: m.nodes[0].id, text: 'cafe idea' }]);
  assert.deepEqual(s.find('cafe').map((x) => x.kind), ['Plan, 2026-06-15', 'The List', 'Habit', 'Goal, 2026', 'Note', 'Map, 2026']);
  assert.equal(s.find('sampl')[0].kind, 'Medicine'); assert.deepEqual(s.find('  '), []);
});
