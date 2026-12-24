// 2.7: projects, dates that matter, weekly reviews, and a smaller version of a habit for bad days.
module.exports = `
CREATE TABLE projects (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, why TEXT, goal_id TEXT, due TEXT,
  position REAL NOT NULL, created_at INTEGER NOT NULL, done_at INTEGER, deleted_at INTEGER
) STRICT;
CREATE TABLE project_tasks (
  id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE, title TEXT NOT NULL,
  done_at INTEGER, plan_id TEXT, plan_date TEXT, position REAL NOT NULL, created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX project_tasks_project ON project_tasks(project_id);
CREATE TABLE project_maps (project_id TEXT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE, map_id TEXT NOT NULL REFERENCES maps(id) ON DELETE CASCADE) STRICT;
CREATE TABLE important_dates (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, date TEXT NOT NULL,
  yearly INTEGER NOT NULL DEFAULT 0, remind_days INTEGER, created_at INTEGER NOT NULL
) STRICT;
-- week: the Monday it starts on.
CREATE TABLE weekly_reviews (week TEXT PRIMARY KEY, well TEXT NOT NULL DEFAULT '', slipped TEXT NOT NULL DEFAULT '', done_at INTEGER NOT NULL) STRICT;
CREATE TABLE week_three (
  week TEXT NOT NULL, slot INTEGER NOT NULL CHECK (slot BETWEEN 1 AND 3), text TEXT NOT NULL, done_at INTEGER, PRIMARY KEY (week, slot)
) STRICT;
ALTER TABLE habits ADD COLUMN small TEXT;
-- Days in habit_log on which only the smaller version was done.
CREATE TABLE habit_small (
  habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE, date TEXT NOT NULL, PRIMARY KEY (habit_id, date)
) STRICT;
`;
