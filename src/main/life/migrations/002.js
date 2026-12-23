// Phase 4: alarms for plans and habits set to "Never stop", and how often a plan was put off.
// Kept apart from dose_events, so the medicine history only ever holds medicine.
module.exports = `
CREATE TABLE item_alarms (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, dose_key TEXT NOT NULL,
  medicine_id TEXT NOT NULL, schedule_id TEXT, due_at INTEGER, due_local TEXT,
  type TEXT NOT NULL, at INTEGER NOT NULL, taken_at INTEGER, reason TEXT, source TEXT NOT NULL DEFAULT 'pc'
) STRICT;
ALTER TABLE plans ADD COLUMN postponed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE habits ADD COLUMN remind_at TEXT;
`;
