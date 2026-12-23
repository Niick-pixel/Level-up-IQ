// Backups of everything you'd miss: the Gym files, life.db, the dose journal and saved keys.
//
//   <data folder>/backups/2026-12-22T08-01-00_auto/…
//   auto            one a day, the last 14 kept
//   manual, before  made by you, or before an import, restore or upgrade; the last 10 kept
//   first           what 1.3 left behind, before 2.0 touched anything; kept for good
//
// A restore or import never swaps files under a running app. It is staged in "restore-pending"
// and applied at the next start, before anything is opened, after a safety backup.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const KEEP = { auto: 14, manual: 10, before: 10, first: Infinity };
const NEVER_REWOUND = new Set(['doses.jsonl']); // dose history only grows
const KEYS = 'secrets.bin';
const DB = 'life.db';
const PENDING = 'restore-pending';

const localStamp = (d) => {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
};
const isData = (name) => /^[\w-]+\.(json|jsonl)$/.test(name) || name === KEYS;

/** Opens a copy read-only and lets SQLite check it. */
function dbIsGood(file) {
  let db;
  try {
    db = new DatabaseSync(file, { readOnly: true });
    return db.prepare('PRAGMA quick_check').get().quick_check === 'ok';
  } catch {
    return false;
  } finally {
    try { db?.close(); } catch { /* never opened */ }
  }
}

function fileIsGood(file) {
  const name = path.basename(file);
  if (name === DB) return dbIsGood(file);
  try {
    const text = fs.readFileSync(file, 'utf8');
    if (name.endsWith('.jsonl')) return text.split('\n').every((l) => { if (l.trim()) JSON.parse(l); return true; });
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

class Backups {
  constructor(dir, { now = () => new Date() } = {}) {
    this.dir = dir;
    this.root = path.join(dir, 'backups');
    this.now = now;
  }

  /** Newest first. */
  list() {
    let names;
    try { names = fs.readdirSync(this.root); } catch { return []; }
    return names.map((id) => {
      const m = /^(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)_(auto|manual|before|first)(?:-\d+)?$/.exec(id);
      return m && { id, date: m[1], time: `${m[2]}:${m[3]}`, kind: m[5] };
    }).filter(Boolean).sort((a, b) => (a.id < b.id ? 1 : -1));
  }

  /**
   * Copies every healthy file. A damaged one is left out, so a bad file can never push the last
   * good copy out of the way. Returns the backup's id, or null if there was nothing to save.
   */
  create(kind = 'manual') {
    const files = this.#dataFiles();
    if (!files.length) return null;
    let id = `${localStamp(this.now())}_${kind}`;
    for (let i = 2; fs.existsSync(path.join(this.root, id)); i++) id = `${localStamp(this.now())}_${kind}-${i}`;
    const tmp = path.join(this.root, `.partial-${id}`);
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.mkdirSync(tmp, { recursive: true });
    const skipped = [];
    for (const name of files) {
      const from = path.join(this.dir, name); const to = path.join(tmp, name);
      try {
        if (name === DB) copyDb(from, to); else fs.copyFileSync(from, to);
        if (!fileIsGood(to)) throw new Error('damaged');
      } catch {
        fs.rmSync(to, { force: true });
        skipped.push(name);
      }
    }
    if (!fs.readdirSync(tmp).length) { fs.rmSync(tmp, { recursive: true, force: true }); return null; }
    if (skipped.length) fs.writeFileSync(path.join(tmp, 'SKIPPED.txt'), `Damaged when this backup was made: ${skipped.join(', ')}\n`);
    fs.renameSync(tmp, path.join(this.root, id));
    this.#prune();
    return id;
  }

  /** One automatic backup per calendar day. */
  daily() {
    const today = localStamp(this.now()).slice(0, 10);
    if (this.list().some((b) => b.kind === 'auto' && b.date === today)) return null;
    return this.create('auto');
  }

  /** Newest good copy of one file, for json-file.js and life/db.js. */
  find(name, isGood = () => true) {
    for (const b of this.list()) {
      const file = path.join(this.root, b.id, name);
      try {
        const text = fs.readFileSync(file, 'utf8');
        if (isGood(text)) return { text, date: b.date, file };
      } catch { /* not in this one */ }
    }
    return null;
  }

  findDb() {
    for (const b of this.list()) {
      const file = path.join(this.root, b.id, DB);
      if (fs.existsSync(file) && dbIsGood(file)) return { file, date: b.date };
    }
    return null;
  }

  // --- restore

  /** Stages a backup for the next start. */
  stageBackup(id) {
    if (!this.list().some((b) => b.id === id)) throw new Error('That backup no longer exists.');
    this.stage((to) => {
      const from = path.join(this.root, id);
      for (const name of fs.readdirSync(from)) if (isData(name) || name === DB) fs.copyFileSync(path.join(from, name), path.join(to, name));
    });
  }

  /** fill(dir) writes the files that should replace the current ones. */
  stage(fill) {
    const to = path.join(this.dir, PENDING);
    const tmp = `${to}.partial`;
    fs.rmSync(tmp, { recursive: true, force: true });
    fs.mkdirSync(tmp, { recursive: true });
    fill(tmp);
    const bad = fs.readdirSync(tmp).filter((n) => !fileIsGood(path.join(tmp, n)));
    if (bad.length || !fs.readdirSync(tmp).length) {
      fs.rmSync(tmp, { recursive: true, force: true });
      throw new Error(bad.length ? `This copy is damaged (${bad.join(', ')}). Nothing was changed.` : 'There is nothing in this copy to restore.');
    }
    fs.rmSync(to, { recursive: true, force: true });
    fs.renameSync(tmp, to);
  }

  /** Call first thing at start-up. True when a restore was applied. Safe to repeat after a crash. */
  applyPending() {
    const from = path.join(this.dir, PENDING);
    if (!fs.existsSync(from)) return false;
    const marker = path.join(this.dir, `${PENDING}.started`);
    if (!fs.existsSync(marker)) {
      this.create('before');
      fs.writeFileSync(marker, 'A restore is in progress.\n');
      // Files that didn't exist back then go too (they are in the safety backup). Keys and doses stay.
      const incoming = new Set(fs.readdirSync(from));
      for (const name of this.#dataFiles()) {
        if (!incoming.has(name) && name !== KEYS && !NEVER_REWOUND.has(name) && name !== DB) fs.rmSync(path.join(this.dir, name), { force: true });
      }
    }
    for (const name of fs.readdirSync(from)) {
      if (NEVER_REWOUND.has(name) && fs.existsSync(path.join(this.dir, name))) { mergeLines(path.join(this.dir, name), path.join(from, name)); continue; }
      if (name === DB) for (const x of ['-wal', '-shm']) fs.rmSync(path.join(this.dir, DB + x), { force: true });
      fs.copyFileSync(path.join(from, name), path.join(this.dir, name));
    }
    fs.rmSync(from, { recursive: true, force: true });
    fs.rmSync(marker, { force: true });
    return true;
  }

  #dataFiles() {
    let names;
    try { names = fs.readdirSync(this.dir, { withFileTypes: true }); } catch { return []; }
    return names.filter((d) => d.isFile() && (isData(d.name) || d.name === DB)).map((d) => d.name);
  }

  #prune() {
    const seen = {};
    for (const b of this.list()) {
      seen[b.kind] = (seen[b.kind] || 0) + 1;
      if (seen[b.kind] > KEEP[b.kind]) fs.rmSync(path.join(this.root, b.id), { recursive: true, force: true });
    }
  }
}

/** A consistent single-file copy, even while the database is in use. */
function copyDb(from, to) {
  const db = new DatabaseSync(from);
  try {
    db.exec('PRAGMA busy_timeout = 3000');
    db.prepare('VACUUM INTO ?').run(to);
  } finally {
    db.close();
  }
}

/** Adds the lines `extra` has and `file` doesn't. */
function mergeLines(file, extra) {
  const lines = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim());
  const have = new Set(lines);
  const more = fs.readFileSync(extra, 'utf8').split('\n').filter((l) => l.trim() && !have.has(l));
  if (more.length) fs.writeFileSync(file, [...lines, ...more].map((l) => `${l}\n`).join(''));
}

module.exports = { Backups, isData, dbIsGood, DB, KEYS };
