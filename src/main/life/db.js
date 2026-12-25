// life.db: everything in the Life space. SQLite ships inside Electron's Node, so there is no
// native module to break on an update.
//
// Doses are written twice: in the append-only table and in doses.jsonl. Whichever survives a
// disaster fills in the other at the next start, so restoring yesterday's database can't
// make the app forget a dose you took this morning.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { readJsonl, appendJsonl, keepCorrupt } = require('../core/json-file');

const MIGRATIONS = [require('./migrations/001'), require('./migrations/002'), require('./migrations/003'), require('./migrations/004'), require('./migrations/005')];
const EVENT_COLUMNS = ['id', 'dose_key', 'medicine_id', 'schedule_id', 'due_at', 'due_local', 'type', 'at', 'taken_at', 'reason', 'source'];

const versionOf = (db) => db.prepare('PRAGMA user_version').get().user_version;

function migrate(db, migrations = MIGRATIONS) {
  for (let v = versionOf(db); v < migrations.length; v++) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.exec(migrations[v]);
      if (db.prepare('PRAGMA foreign_key_check').all().length) throw new Error(`Migration ${v + 1} would break links between tables`);
      db.exec(`PRAGMA user_version = ${v + 1}`);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}

function connect(file) {
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;');
    const check = db.prepare('PRAGMA quick_check').get().quick_check;
    if (check !== 'ok') throw Object.assign(new Error(check), { damaged: true });
    return db;
  } catch (err) {
    db.close();
    throw err;
  }
}

/** SQLite's own codes for "malformed" (11) and "not a database" (26). Anything else isn't damage. */
const isDamage = (err) => Boolean(err.damaged) || [11, 26].includes((err.errcode ?? 0) & 0xff);

class LifeDb {
  /**
   * @param {string} dir  the data folder
   * @param {{ findDb?: () => ({file,date}|null), backupFirst?: () => void, report?: (issue) => void, migrations?: string[] }} deps
   */
  constructor(dir, { findDb = () => null, backupFirst = () => {}, report = () => {}, migrations = MIGRATIONS } = {}) {
    this.file = path.join(dir, 'life.db');
    this.journal = path.join(dir, 'doses.jsonl');
    this.db = this.#open(findDb, report);
    const v = versionOf(this.db);
    if (v > migrations.length) {
      this.close();
      throw new Error('life.db was written by a newer version of Forty. Update the app to open it; nothing was changed.');
    }
    if (v > 0 && v < migrations.length) backupFirst();
    migrate(this.db, migrations);
    this.recovered = this.#syncDoses();
  }

  #open(findDb, report) {
    try {
      return connect(this.file);
    } catch (err) {
      if (!isDamage(err)) throw err; // locked or no permission: the data may be fine, so leave it alone
      const keptAs = keepCorrupt(this.file);
      for (const x of ['-wal', '-shm']) {
        if (fs.existsSync(this.file + x)) fs.renameSync(this.file + x, path.join(path.dirname(this.file), keptAs + x));
      }
      fs.rmSync(this.file);
      const b = findDb();
      if (b) fs.copyFileSync(b.file, this.file);
      report({ kind: 'corrupt', file: 'life.db', keptAs, restoredFrom: b?.date || null });
      return connect(this.file);
    }
  }

  close() {
    try { this.db.close(); } catch { /* already closed */ }
  }

  tx(fn) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const out = fn();
      this.db.exec('COMMIT');
      return out;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  // --- doses

  #insertEvent(ev) {
    this.insertEvent ??= this.db.prepare(`INSERT INTO dose_events (${EVENT_COLUMNS.join(', ')}) VALUES (${EVENT_COLUMNS.map(() => '?').join(', ')}) ON CONFLICT(id) DO NOTHING`);
    return this.insertEvent.run(...EVENT_COLUMNS.map((c) => ev[c] ?? null)).changes;
  }

  /** On disk, in both places, when this returns. Throws if the database refused it. */
  addDoseEvent(ev) {
    const full = { source: 'pc', at: Date.now(), ...ev, id: ev.id || crypto.randomUUID() };
    this.#insertEvent(full);
    appendJsonl(this.journal, Object.fromEntries(EVENT_COLUMNS.map((c) => [c, full[c] ?? null])), { sync: true });
    return full;
  }

  /** In the order things happened, also after a merge. */
  doseEvents({ since = 0 } = {}) {
    return this.db.prepare('SELECT * FROM dose_events WHERE at >= ? ORDER BY at, seq').all(since).map((r) => ({ ...r }));
  }

  #syncDoses() {
    const lines = readJsonl(this.journal).filter((e) => e?.id && e.dose_key);
    const known = new Set(lines.map((e) => e.id));
    let toDb = 0;
    this.tx(() => {
      for (const e of lines) {
        // one odd line must not keep the database from opening
        try { toDb += Number(this.#insertEvent({ source: 'pc', ...e })); } catch (err) { console.error('doses.jsonl: skipped a line:', err.message); }
      }
    });
    let toJournal = 0;
    for (const e of this.doseEvents()) if (!known.has(e.id)) { const { seq, ...rest } = e; appendJsonl(this.journal, rest); toJournal++; }
    return { toDb, toJournal };
  }

  // --- settings

  getSetting(key, fallback = null) {
    const row = this.db.prepare('SELECT value_json FROM settings WHERE key = ?').get(key);
    return row ? JSON.parse(row.value_json) : fallback;
  }

  setSetting(key, value) {
    this.db.prepare('INSERT INTO settings (key, value_json) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json').run(key, JSON.stringify(value));
  }
}

module.exports = { LifeDb, migrate, versionOf, MIGRATIONS };
