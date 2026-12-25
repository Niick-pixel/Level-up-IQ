// 2.11: days off. No habit is due on them: its run waits, and the day leaves the percentages.
module.exports = `
CREATE TABLE days_off (date TEXT PRIMARY KEY, why TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL) STRICT;
`;
