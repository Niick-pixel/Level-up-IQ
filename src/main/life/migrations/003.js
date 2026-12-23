// 2.2: focus sessions, and the steps of a goal by month and week.
module.exports = `
CREATE TABLE focus_sessions (
  id TEXT PRIMARY KEY, date TEXT NOT NULL, title TEXT NOT NULL, kind TEXT, ref_id TEXT, ref_date TEXT,
  planned_min INTEGER NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER NOT NULL, ms INTEGER NOT NULL, finished INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE INDEX focus_sessions_date ON focus_sessions(date);
-- No foreign key on purpose: removing a goal can be undone, and its steps are still here then.
CREATE TABLE goal_steps (
  id TEXT PRIMARY KEY, goal_id TEXT NOT NULL, parent_id TEXT, period TEXT NOT NULL, title TEXT NOT NULL,
  done_at INTEGER, plan_id TEXT, plan_date TEXT, position REAL NOT NULL
) STRICT;
CREATE INDEX goal_steps_goal ON goal_steps(goal_id);
`;
