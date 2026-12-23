// life.db, version 1. Never edit a migration that has shipped: add the next number instead.
module.exports = `
-- ---- medicine
CREATE TABLE medicines (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, strength TEXT, form TEXT, colour TEXT, shape TEXT, notes TEXT,
  stock REAL, stock_at INTEGER, refill_at REAL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'paused', 'ended')),
  created_at INTEGER NOT NULL
) STRICT;
-- A schedule is never edited in place: a change closes one row and opens another, so old doses keep their meaning.
CREATE TABLE med_schedules (
  id TEXT PRIMARY KEY, medicine_id TEXT NOT NULL REFERENCES medicines(id),
  kind TEXT NOT NULL CHECK (kind IN ('daily', 'weekdays', 'every_n_days', 'every_n_hours', 'cycle', 'as_needed')),
  rule_json TEXT NOT NULL CHECK (json_valid(rule_json)),
  amount TEXT NOT NULL, instructions TEXT, valid_from TEXT NOT NULL, valid_to TEXT, min_gap_min INTEGER,
  from_at INTEGER NOT NULL, to_at INTEGER -- the exact moments it was switched on and off
) STRICT;
CREATE INDEX med_schedules_medicine ON med_schedules(medicine_id);
-- What happened, in order. Nothing here is ever changed or removed; "undone" is an event too.
-- No foreign keys on purpose: history outlives the medicine it belongs to.
CREATE TABLE dose_events (
  seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, dose_key TEXT NOT NULL,
  medicine_id TEXT NOT NULL, schedule_id TEXT, due_at INTEGER, due_local TEXT,
  type TEXT NOT NULL CHECK (type IN ('rang', 'snoozed', 'muted', 'taken', 'skipped', 'unconfirmed', 'undone')),
  at INTEGER NOT NULL, taken_at INTEGER, reason TEXT, source TEXT NOT NULL DEFAULT 'pc'
) STRICT;
CREATE INDEX dose_events_key ON dose_events(dose_key);
CREATE INDEX dose_events_medicine ON dose_events(medicine_id, at);
CREATE TRIGGER dose_events_no_update BEFORE UPDATE ON dose_events BEGIN SELECT RAISE(ABORT, 'dose history can only grow'); END;
CREATE TRIGGER dose_events_no_delete BEFORE DELETE ON dose_events BEGIN SELECT RAISE(ABORT, 'dose history can only grow'); END;

-- ---- plans and lists
CREATE TABLE plans (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, start_date TEXT NOT NULL, start_time TEXT, duration_min INTEGER,
  rule_json TEXT CHECK (rule_json IS NULL OR json_valid(rule_json)), until TEXT,
  annoy TEXT NOT NULL DEFAULT 'quiet', goal_id TEXT, notes TEXT, created_at INTEGER NOT NULL, deleted_at INTEGER
) STRICT;
CREATE INDEX plans_start ON plans(start_date);
CREATE TABLE plan_changes (
  plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE, date TEXT NOT NULL,
  new_date TEXT, new_time TEXT, new_duration INTEGER, cancelled INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (plan_id, date)
) STRICT;
CREATE TABLE plan_done (
  plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE, date TEXT NOT NULL, done_at INTEGER NOT NULL,
  PRIMARY KEY (plan_id, date)
) STRICT;
CREATE TABLE list_items (
  id TEXT PRIMARY KEY, text TEXT NOT NULL, position REAL NOT NULL, postponed INTEGER NOT NULL DEFAULT 0,
  done_at INTEGER, sent_to TEXT, created_at INTEGER NOT NULL
) STRICT;
CREATE TABLE top_three (
  date TEXT NOT NULL, slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 3), text TEXT NOT NULL,
  ref_kind TEXT, ref_id TEXT, done_at INTEGER, PRIMARY KEY (date, slot)
) STRICT;

-- ---- the day
CREATE TABLE metrics (
  date TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('water', 'sleep_min', 'move_min', 'mood', 'energy')),
  value REAL NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (date, kind)
) STRICT;
CREATE TABLE daily_line (date TEXT PRIMARY KEY, text TEXT NOT NULL) STRICT;
CREATE TABLE habits (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, rule_json TEXT NOT NULL CHECK (json_valid(rule_json)),
  annoy TEXT NOT NULL DEFAULT 'quiet', gym_minutes INTEGER, position REAL NOT NULL, created_at INTEGER NOT NULL, archived_at INTEGER
) STRICT;
CREATE TABLE habit_log (
  habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE, date TEXT NOT NULL, done_at INTEGER NOT NULL,
  PRIMARY KEY (habit_id, date)
) STRICT;
CREATE TABLE books (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, author TEXT, pages INTEGER, current_page INTEGER NOT NULL DEFAULT 0, finished_at INTEGER
) STRICT;
CREATE TABLE reading_log (
  book_id TEXT NOT NULL REFERENCES books(id) ON DELETE CASCADE, date TEXT NOT NULL, pages INTEGER NOT NULL,
  PRIMARY KEY (book_id, date)
) STRICT;
CREATE TABLE counters (id TEXT PRIMARY KEY, name TEXT NOT NULL, started_at INTEGER NOT NULL) STRICT;
CREATE TABLE counter_slips (
  counter_id TEXT NOT NULL REFERENCES counters(id) ON DELETE CASCADE, at INTEGER NOT NULL, note TEXT,
  PRIMARY KEY (counter_id, at)
) STRICT;

-- ---- the year, maps, notes
CREATE TABLE years (year INTEGER PRIMARY KEY, word TEXT, main_goal_id TEXT) STRICT;
CREATE TABLE goals (
  id TEXT PRIMARY KEY, year INTEGER NOT NULL, title TEXT NOT NULL, next_action TEXT, done_at INTEGER, position REAL NOT NULL
) STRICT;
CREATE TABLE wheel (
  month TEXT NOT NULL, area TEXT NOT NULL CHECK (area IN ('body', 'mind', 'work', 'money', 'love', 'family', 'fun', 'growth')),
  score REAL NOT NULL CHECK (score BETWEEN 0 AND 10), PRIMARY KEY (month, area)
) STRICT;
CREATE TABLE maps (id TEXT PRIMARY KEY, year INTEGER, title TEXT NOT NULL, created_at INTEGER NOT NULL) STRICT;
CREATE TABLE map_nodes (
  id TEXT PRIMARY KEY, map_id TEXT NOT NULL REFERENCES maps(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES map_nodes(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  text TEXT NOT NULL, position REAL NOT NULL, folded INTEGER NOT NULL DEFAULT 0, link_kind TEXT, link_id TEXT
) STRICT;
CREATE INDEX map_nodes_map ON map_nodes(map_id);
CREATE TABLE notes (
  id TEXT PRIMARY KEY, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', pinned INTEGER NOT NULL DEFAULT 0,
  daily_date TEXT UNIQUE, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
) STRICT;
CREATE TABLE note_tags (note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE, tag TEXT NOT NULL, PRIMARY KEY (note_id, tag)) STRICT;
CREATE TABLE note_links (
  note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE, kind TEXT NOT NULL, ref_id TEXT NOT NULL, PRIMARY KEY (note_id, kind, ref_id)
) STRICT;
-- "manana" finds "mañana". Keyed by note id, because row numbers can change when a backup is made.
CREATE VIRTUAL TABLE notes_fts USING fts5(note_id UNINDEXED, title, body, tokenize = "unicode61 remove_diacritics 2");
CREATE TRIGGER notes_fts_add AFTER INSERT ON notes BEGIN INSERT INTO notes_fts(note_id, title, body) VALUES (new.id, new.title, new.body); END;
CREATE TRIGGER notes_fts_remove AFTER DELETE ON notes BEGIN DELETE FROM notes_fts WHERE note_id = old.id; END;
CREATE TRIGGER notes_fts_change AFTER UPDATE OF title, body ON notes BEGIN UPDATE notes_fts SET title = new.title, body = new.body WHERE note_id = new.id; END;

-- ---- app
CREATE TABLE settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL CHECK (json_valid(value_json))) STRICT;
CREATE TABLE app_log (at INTEGER NOT NULL, kind TEXT NOT NULL, detail TEXT) STRICT;
`;
