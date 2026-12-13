-- Menu Konten: website text and photos the admins changed. The site's own HTML holds the defaults, so a row exists
-- only for a value that differs from it (src/site-content.js lists every key and where it goes on the site).
CREATE TABLE content (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,            -- JSON: a string, or a list for repeating items (FAQ)
  updated_at  TEXT NOT NULL,
  updated_by  TEXT NOT NULL
);

-- Photos uploaded from the dashboard (already resized in the browser). Served at /api/media/<id>.<ext>.
CREATE TABLE media (
  id          TEXT PRIMARY KEY,         -- 32 hex characters
  type        TEXT NOT NULL,            -- image/webp · image/jpeg · image/png
  data        TEXT NOT NULL,            -- base64
  size        INTEGER NOT NULL,         -- bytes
  created_at  TEXT NOT NULL,
  created_by  TEXT NOT NULL
);
