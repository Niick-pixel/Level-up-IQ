// life.db to and from plain JSON, for exports. Rows are checked by the database itself on the way in.
const { DatabaseSync } = require('node:sqlite');
const { migrate, versionOf, MIGRATIONS } = require('./db');

const tablesOf = (db) => db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'notes_fts%' ORDER BY rowid").all().map((t) => t.name);

function exportLife(db) {
  const tables = {};
  for (const t of tablesOf(db)) tables[t] = db.prepare(`SELECT * FROM "${t}"`).all().map((r) => ({ ...r }));
  return { schema: versionOf(db), tables };
}

/** Writes a new database at `file` from an export. Throws, naming the table, if anything doesn't fit. */
function importLife(data, file) {
  if (!Number.isInteger(data?.schema) || data.schema < 1 || !data.tables || typeof data.tables !== 'object') throw new Error('The Life part of this file isn’t valid.');
  if (data.schema > MIGRATIONS.length) throw new Error('This file comes from a newer version of Mind Gym. Update the app first.');
  const db = new DatabaseSync(file);
  try {
    migrate(db, MIGRATIONS.slice(0, data.schema));
    const known = tablesOf(db);
    db.exec('PRAGMA foreign_keys = OFF; BEGIN');
    for (const [t, rows] of Object.entries(data.tables)) {
      if (!known.includes(t) || !Array.isArray(rows)) throw new Error(`This file has a part that Mind Gym doesn’t know: ${String(t).slice(0, 40)}.`);
      const cols = db.prepare(`PRAGMA table_info("${t}")`).all().map((c) => c.name);
      const add = db.prepare(`INSERT INTO "${t}" (${cols.map((c) => `"${c}"`).join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`);
      for (const [i, row] of rows.entries()) {
        try {
          add.run(...cols.map((c) => row[c] ?? null));
        } catch (err) {
          throw new Error(`Row ${i + 1} of ${t} can’t be read: ${err.message}`);
        }
      }
    }
    const broken = db.prepare('PRAGMA foreign_key_check').all();
    if (broken.length) throw new Error(`Some rows of ${broken[0].table} point to things that aren’t in this file.`);
    db.exec('COMMIT');
    migrate(db);
  } finally {
    db.close();
  }
}

module.exports = { exportLife, importLife };
