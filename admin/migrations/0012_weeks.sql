-- Jadwal per minggu: a week is prepared as a draft (published = 0: only the dashboard sees it), then "Rilis ke
-- website" (published = 1). A week without a row is shown, as every week was before this migration.
-- start = the Monday of the week (YYYY-MM-DD).
CREATE TABLE weeks (
  start         TEXT PRIMARY KEY,
  published     INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
  published_at  TEXT,
  published_by  TEXT,
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
-- the weeks already on the schedule stay on the website
INSERT OR IGNORE INTO weeks (start, published, published_at)
  SELECT DISTINCT date(date, 'weekday 0', '-6 days'), 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now') FROM sessions;
