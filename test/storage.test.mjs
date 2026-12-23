// 2.0 storage: nothing you saved is lost to a damaged file, a crash, a migration, a restore or a move.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import json from '../src/main/core/json-file.js';
import backupModule from '../src/main/core/backup.js';
import transfer from '../src/main/core/transfer.js';
import lifeDb from '../src/main/life/db.js';
import lifeTransfer from '../src/main/life/transfer.js';
import secretsModule from '../src/main/core/secrets.js';

const { Backups } = backupModule;
const { LifeDb, versionOf, MIGRATIONS } = lifeDb;
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'mg-store-'));
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const write = (text, ...p) => { fs.mkdirSync(path.dirname(path.join(...p)), { recursive: true }); fs.writeFileSync(path.join(...p), text); };
const kept = (dir, name) => fs.readdirSync(dir).filter((f) => f.startsWith(`${name}.corrupt-`));
const quiet = (fn) => { const e = console.error; console.error = () => {}; try { return fn(); } finally { console.error = e; } };
function setup(dir = tmp(), day = 1) {
  let now = new Date(2026, 5, day, 9);
  const backups = new Backups(dir, { now: () => now });
  const told = [];
  json.configureRecovery({ findBackup: (n, ok) => backups.find(n, ok), onIssue: (i) => told.push(i) });
  return { dir, backups, told, setDay: (d) => { now = new Date(2026, 5, d, 9); } };
}
const dose = (id, extra = {}) => ({ id, dose_key: `s1|2026-06-0${id.length}|08:00`, medicine_id: 'm1', schedule_id: 's1', type: 'taken', at: 1000 + id.length, taken_at: 1000, ...extra });

test('json: a damaged file is kept, the last good copy comes back, and you are told', () => quiet(() => {
  const { dir, backups, told } = setup();
  write('{"theme":"forest"}', dir, 'settings.json');
  backups.create('auto');
  for (const damage of ['{"theme":"for', '\0'.repeat(200), '']) {
    write(damage, dir, 'settings.json');
    json.configureRecovery({ findBackup: (n, ok) => backups.find(n, ok), onIssue: (i) => told.push(i) });
    assert.deepEqual(json.readJson(path.join(dir, 'settings.json'), {}), { theme: 'forest' });
    assert.equal(read(dir, 'settings.json'), '{"theme":"forest"}');
  }
  assert.equal(kept(dir, 'settings.json').length, 3);
  assert.equal(told.length, 3);
  assert.equal(told[0].restoredFrom, '2026-06-01');
}));

test('json: damaged with no backup starts empty but keeps the file; missing is just a first run', () => quiet(() => {
  const { dir, told } = setup();
  assert.deepEqual(json.readJson(path.join(dir, 'cards.json'), []), []);
  assert.equal(told.length, 0);
  write('[{"id":1},', dir, 'cards.json');
  assert.deepEqual(json.readJson(path.join(dir, 'cards.json'), []), []);
  json.writeJson(path.join(dir, 'cards.json'), [{ id: 2 }]);
  assert.equal(read(dir, kept(dir, 'cards.json')[0]), '[{"id":1},');
  assert.equal(told[0].restoredFrom, null);
}));

test('json: a file that can’t be opened is never written over', () => quiet(() => {
  const { dir, told } = setup();
  const f = path.join(dir, 'stats.json');
  fs.mkdirSync(f); // reading a folder fails with something other than "not found"
  assert.deepEqual(json.readJson(f, { x: 1 }), { x: 1 });
  json.writeJson(f, { x: 2 });
  assert.ok(fs.statSync(f).isDirectory());
  assert.equal(told[0].kind, 'unreadable');
}));

test('log: a line torn by a crash costs only that line, and the next one is safe', () => {
  const { dir, told } = setup();
  const f = path.join(dir, 'history.jsonl');
  write('{"n":1}\n{"n":2}\n{"n":', dir, 'history.jsonl');
  json.appendJsonl(f, { n: 4 });
  assert.deepEqual(json.readJsonl(f), [{ n: 1 }, { n: 2 }, { n: 4 }]);
  assert.ok(told.length <= 1);
  assert.equal(json.readJsonl(f).length, 3); // cleaned: reading again finds nothing wrong
});

test('log: damaged lines come back from the backup, newer ones stay, and a cleared log stays cleared', () => quiet(() => {
  const { dir, backups, told } = setup();
  const f = path.join(dir, 'history.jsonl');
  write('{"n":1}\n{"n":2}\n{"n":2}\n{"n":3}\n', dir, 'history.jsonl');
  backups.create('auto');
  write('{"n":1}\n\0\0\0\0\n{"n":2}\n@@\n{"n":4}\n', dir, 'history.jsonl');
  assert.deepEqual(json.readJsonl(f).map((x) => x.n), [1, 2, 2, 3, 4]);
  assert.equal(told[0].lost, 2);
  write('{"n":9}\n@@\n{"n":10}\n', dir, 'history.jsonl'); // stats were reset since the backup
  assert.deepEqual(json.readJsonl(f).map((x) => x.n), [9, 10]);
}));

test('backups: one a day, 14 kept, others untouched, and damaged files never replace good copies', () => {
  const { dir, backups, setDay } = setup();
  write('{"ok":1}', dir, 'settings.json');
  write('{"a":1}\n', dir, 'history.jsonl');
  assert.ok(backups.create('first'));
  for (let d = 1; d <= 20; d++) { setDay(d); assert.ok(backups.daily()); assert.equal(backups.daily(), null); }
  const kinds = backups.list().reduce((n, b) => ({ ...n, [b.kind]: (n[b.kind] || 0) + 1 }), {});
  assert.deepEqual(kinds, { auto: 14, first: 1 });
  assert.equal(backups.list()[0].date, '2026-06-20');
  setDay(21);
  write('{"ok":', dir, 'settings.json');
  const id = backups.daily();
  assert.ok(!fs.existsSync(path.join(dir, 'backups', id, 'settings.json')) && fs.existsSync(path.join(dir, 'backups', id, 'history.jsonl')));
  assert.equal(backups.find('settings.json').date, '2026-06-20');
});

test('life.db: opens, checks rules, and keeps what you save', () => {
  const { dir } = setup();
  const life = new LifeDb(dir);
  assert.equal(versionOf(life.db), MIGRATIONS.length);
  life.setSetting('name', { first: 'Ana' });
  assert.throws(() => life.db.exec("INSERT INTO metrics VALUES ('2026-06-01', 'steps', 1, 1)"), /CHECK/);
  assert.throws(() => life.db.exec("INSERT INTO plan_done VALUES ('nope', '2026-06-01', 1)"), /FOREIGN KEY/);
  assert.throws(() => life.tx(() => { life.setSetting('half', 1); throw new Error('stop'); }), /stop/);
  life.close();
  const again = new LifeDb(dir);
  assert.deepEqual(again.getSetting('name'), { first: 'Ana' });
  assert.equal(again.getSetting('half'), null);
  again.close();
});

test('notes: search ignores accents and follows edits', () => {
  const life = new LifeDb(tmp());
  const find = (q) => life.db.prepare('SELECT note_id FROM notes_fts WHERE notes_fts MATCH ?').all(q).map((r) => r.note_id);
  life.db.exec("INSERT INTO notes (id, title, body, created_at, updated_at) VALUES ('n1', 'Mañana', 'llamar al médico', 1, 1)");
  assert.deepEqual([find('manana'), find('medico')], [['n1'], ['n1']]);
  life.db.exec("UPDATE notes SET body = 'comprar flores' WHERE id = 'n1'");
  assert.deepEqual([find('medico'), find('flores')], [[], ['n1']]);
  life.db.exec("DELETE FROM notes WHERE id = 'n1'");
  assert.deepEqual(find('flores'), []);
  life.close();
});

test('doses: history can’t be changed or removed', () => {
  const life = new LifeDb(tmp());
  life.addDoseEvent(dose('a'));
  assert.throws(() => life.db.exec("UPDATE dose_events SET type = 'skipped'"), /only grow/);
  assert.throws(() => life.db.exec('DELETE FROM dose_events'), /only grow/);
  assert.throws(() => life.addDoseEvent(dose('b', { type: 'missed' })), /CHECK/);
  assert.equal(life.doseEvents().length, 1);
  life.close();
});

test('life.db damaged: kept, restored from the backup, and today’s doses are still there', () => quiet(() => {
  const { dir, backups, told } = setup();
  let life = new LifeDb(dir);
  life.setSetting('word', 'calm');
  life.addDoseEvent(dose('a'));
  backups.create('auto');
  life.addDoseEvent(dose('bb'));
  life.close();
  fs.writeFileSync(path.join(dir, 'life.db'), Buffer.alloc(9000, 7));
  life = new LifeDb(dir, { findDb: () => backups.findDb(), report: (i) => told.push(i) });
  assert.equal(life.getSetting('word'), 'calm');
  assert.deepEqual(life.doseEvents().map((e) => e.id), ['a', 'bb']);
  assert.equal(life.recovered.toDb, 1);
  assert.equal(told[0].restoredFrom, '2026-06-01');
  assert.equal(kept(dir, 'life.db').length, 1);
  life.close();
  // and with no backup at all, the doses still survive
  fs.writeFileSync(path.join(dir, 'life.db'), 'not a database, just some text that is long enough');
  life = new LifeDb(dir, { report: () => {} });
  assert.equal(life.doseEvents().length, 2);
  life.close();
}));

test('doses: a lost journal is rebuilt from the database', () => {
  const { dir } = setup();
  let life = new LifeDb(dir);
  life.addDoseEvent(dose('a')); life.addDoseEvent(dose('bb'));
  life.close();
  fs.rmSync(path.join(dir, 'doses.jsonl'));
  life = new LifeDb(dir);
  assert.equal(life.recovered.toJournal, 2);
  assert.equal(read(dir, 'doses.jsonl').trim().split('\n').length, 2);
  life.close();
});

test('migrations: a backup comes first, a failing one changes nothing, a newer file is refused', () => {
  const { dir } = setup();
  new LifeDb(dir).close();
  let backedUp = 0;
  const backupFirst = () => { backedUp++; };
  assert.throws(() => new LifeDb(dir, { backupFirst, migrations: [...MIGRATIONS, 'CREATE TABLE half (x) STRICT; SELECT nonsense;'] }));
  assert.equal(backedUp, 1);
  let life = new LifeDb(dir);
  assert.equal(versionOf(life.db), MIGRATIONS.length);
  assert.equal(life.db.prepare("SELECT count(*) n FROM sqlite_schema WHERE name = 'half'").get().n, 0);
  life.close();
  new LifeDb(dir, { backupFirst, migrations: [...MIGRATIONS, 'CREATE TABLE more (x INTEGER) STRICT;'] }).close();
  assert.throws(() => new LifeDb(dir), /newer version/);
});

test('restore: goes back in time, keeps newer doses and saved keys, and can itself be undone', () => {
  const { dir, backups, setDay } = setup();
  write('{"theme":"night"}', dir, 'settings.json');
  write('{"nasa":"x"}', dir, 'secrets.bin');
  let life = new LifeDb(dir);
  life.setSetting('word', 'before');
  life.addDoseEvent(dose('a'));
  const id = backups.create('manual');
  setDay(2);
  life.setSetting('word', 'after');
  life.addDoseEvent(dose('bb'));
  life.close();
  write('{"theme":"sand"}', dir, 'settings.json');
  write('[]', dir, 'watch.json');
  fs.rmSync(path.join(dir, 'backups', id, 'secrets.bin'));

  backups.stageBackup(id);
  assert.equal(read(dir, 'settings.json'), '{"theme":"sand"}', 'nothing changes until the restart');
  assert.equal(backups.applyPending(), true);
  assert.equal(backups.applyPending(), false);
  assert.equal(read(dir, 'settings.json'), '{"theme":"night"}');
  assert.ok(!fs.existsSync(path.join(dir, 'watch.json')) && fs.existsSync(path.join(dir, 'secrets.bin')));
  life = new LifeDb(dir);
  assert.equal(life.getSetting('word'), 'before');
  assert.equal(life.doseEvents().length, 2);
  life.close();

  const undo = backups.list().find((b) => b.kind === 'before');
  backups.stageBackup(undo.id);
  backups.applyPending();
  assert.equal(read(dir, 'settings.json'), '{"theme":"sand"}');
  assert.ok(fs.existsSync(path.join(dir, 'watch.json')));
  assert.throws(() => backups.stageBackup('../../etc'), /no longer exists/);
});

test('restore: a crash halfway finishes at the next start', () => {
  const { dir, backups } = setup();
  write('{"v":1}', dir, 'settings.json'); write('[1]', dir, 'cards.json');
  const id = backups.create('manual');
  write('{"v":2}', dir, 'settings.json'); write('[2]', dir, 'cards.json');
  backups.stageBackup(id);
  const copy = fs.copyFileSync; let n = 0;
  fs.copyFileSync = (a, b) => { if (a.includes('restore-pending') && ++n === 2) throw new Error('power cut'); return copy(a, b); };
  try { assert.throws(() => backups.applyPending(), /power cut/); } finally { fs.copyFileSync = copy; }
  assert.equal(backups.applyPending(), true);
  assert.deepEqual([read(dir, 'settings.json'), read(dir, 'cards.json')], ['{"v":1}', '[1]']);
  assert.equal(backups.list().filter((b) => b.kind === 'before').length, 1, 'the safety copy is of the original state');
});

test('export and import: the same data on another PC, without keys', () => {
  const a = setup();
  write('{"theme":"dusk"}', a.dir, 'settings.json');
  write('{"n":1}\n{"n":2}\n', a.dir, 'history.jsonl');
  write('{"nasa":"secret"}', a.dir, 'secrets.bin');
  let life = new LifeDb(a.dir);
  life.db.exec("INSERT INTO habits (id, name, rule_json, position, created_at) VALUES ('h1', 'Stretch', '{}', 1, 1); INSERT INTO habit_log VALUES ('h1', '2026-06-01', 5)");
  life.db.exec("INSERT INTO notes (id, title, body, created_at, updated_at) VALUES ('n1', 'Café', 'x', 1, 1)");
  life.db.exec("INSERT INTO maps VALUES ('m', 2026, 'Year', 1); BEGIN; INSERT INTO map_nodes VALUES ('kid', 'm', 'top', 'b', 1, 0, NULL, NULL); INSERT INTO map_nodes VALUES ('top', 'm', NULL, 'a', 1, 0, NULL, NULL); COMMIT");
  life.addDoseEvent(dose('a'));
  const text = JSON.stringify(transfer.buildExport(a.dir, { exportLife: () => lifeTransfer.exportLife(life.db), version: '2.0.0' }));
  const everything = lifeTransfer.exportLife(life.db);
  life.close();
  assert.ok(!text.includes('secret'));

  const b = setup();
  write('{"theme":"sand"}', b.dir, 'settings.json');
  const { data, summary } = transfer.readExport(text);
  assert.deepEqual([summary.rounds, summary.habits, summary.doses, summary.notes], [2, 1, 1, 1]);
  transfer.stageImport(b.backups, data, lifeTransfer);
  b.backups.applyPending();
  life = new LifeDb(b.dir);
  assert.deepEqual(lifeTransfer.exportLife(life.db), everything);
  assert.equal(life.db.prepare("SELECT count(*) n FROM notes_fts WHERE notes_fts MATCH 'cafe'").get().n, 1);
  assert.deepEqual(JSON.parse(read(b.dir, 'settings.json')), { theme: 'dusk' });
  assert.equal(read(b.dir, 'history.jsonl'), '{"n":1}\n{"n":2}\n');
  life.close();
});

test('import: wrong, newer, odd or broken files are refused and change nothing', () => {
  const { dir, backups } = setup();
  write('{"mine":1}', dir, 'settings.json');
  const ok = { format: transfer.FORMAT, formatVersion: 1, gym: {}, life: null };
  assert.throws(() => transfer.readExport('hello'), /JSON/);
  assert.throws(() => transfer.readExport('{"a":1}'), /isn’t a Mind Gym export/);
  assert.throws(() => transfer.readExport(JSON.stringify({ ...ok, formatVersion: 2 })), /newer/);
  for (const name of ['../evil.json', 'a/b.json', 'secrets.bin', 'run.exe', 'doses.jsonl']) assert.throws(() => transfer.readExport(JSON.stringify({ ...ok, gym: { [name]: {} } })), /doesn’t accept/, name);
  const life = (tables, schema = 1) => ({ gym: {}, life: { schema, tables } });
  assert.throws(() => transfer.stageImport(backups, life({}, 99), lifeTransfer), /newer/);
  assert.throws(() => transfer.stageImport(backups, life({ 'x"; DROP': [] }), lifeTransfer), /doesn’t know/);
  assert.throws(() => transfer.stageImport(backups, life({ metrics: [{ date: 'd', kind: 'steps', value: 1, updated_at: 1 }] }), lifeTransfer), /Row 1 of metrics/);
  assert.throws(() => transfer.stageImport(backups, life({ plan_done: [{ plan_id: 'gone', date: 'd', done_at: 1 }] }), lifeTransfer), /plan_done/);
  assert.equal(backups.applyPending(), false);
  assert.equal(read(dir, 'settings.json'), '{"mine":1}');
});

test('keys: one that can’t be opened right now is kept, not thrown away', () => {
  const dir = tmp();
  let broken = false;
  const safe = { isEncryptionAvailable: () => true, encryptString: (s) => Buffer.from(`!${s}`), decryptString: (b) => { if (broken) throw new Error('other account'); return b.toString().slice(1); } };
  new secretsModule.Secrets(dir, safe).set('nasa', 'A'.repeat(40));
  broken = true;
  const s = new secretsModule.Secrets(dir, safe);
  assert.equal(s.get('nasa'), null);
  s.set('youtube', 'B'.repeat(40));
  broken = false;
  assert.equal(new secretsModule.Secrets(dir, safe).get('nasa'), 'A'.repeat(40));
});
