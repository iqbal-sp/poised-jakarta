-- Poised admin — first schema (Cloudflare D1 / SQLite).
-- Dates are 'YYYY-MM-DD' and times 'HH:MM', both Jakarta wall-clock (WIB). Timestamps are UTC ISO strings.

PRAGMA foreign_keys = ON;

-- Teachers (Kelas & Pengajar › Pengajar). bio is a JSON array of paragraphs.
CREATE TABLE teachers (
  id          TEXT PRIMARY KEY,                       -- slug, e.g. 'windy'
  name        TEXT NOT NULL,
  call_name   TEXT,                                   -- short name used on the site ('Nat' for Natalia)
  bio         TEXT NOT NULL DEFAULT '[]',
  photo_key   TEXT,                                   -- R2 key or site asset path
  visible     INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  sort        INTEGER NOT NULL DEFAULT 0,
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Classes (Kelas & Pengajar › Kelas). description and notes are JSON arrays of paragraphs.
CREATE TABLE classes (
  id                TEXT PRIMARY KEY,                 -- slug, e.g. 'mindful-vinyasa'
  name              TEXT NOT NULL,
  category          TEXT NOT NULL CHECK (category IN ('Barre', 'Pilates', 'Yoga', 'Movements')),
  description       TEXT NOT NULL DEFAULT '[]',
  notes             TEXT NOT NULL DEFAULT '[]',
  photo_key         TEXT,
  default_capacity  INTEGER NOT NULL DEFAULT 11 CHECK (default_capacity > 0),
  express_day       TEXT,                             -- 'Monday' … when the class also runs as an Express class
  visible           INTEGER NOT NULL DEFAULT 1 CHECK (visible IN (0, 1)),
  sort              INTEGER NOT NULL DEFAULT 0,
  updated_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE class_teachers (
  class_id    TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
  teacher_id  TEXT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  PRIMARY KEY (class_id, teacher_id)
);

-- Jadwal mingguan tetap: one row per weekly repeating session. weekday 1 = Monday … 7 = Sunday.
-- title is the name shown on the schedule ('Express Barre the Upper Edit'); class_id links it to the class guide
-- when there is one (Qigong has none yet).
CREATE TABLE templates (
  id          INTEGER PRIMARY KEY,
  weekday     INTEGER NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_time  TEXT NOT NULL,
  end_time    TEXT NOT NULL,
  title       TEXT NOT NULL,
  category    TEXT NOT NULL CHECK (category IN ('Barre', 'Pilates', 'Yoga', 'Movements', 'Express')),
  class_id    TEXT REFERENCES classes(id) ON DELETE SET NULL,
  teacher_id  TEXT REFERENCES teachers(id) ON DELETE SET NULL,
  capacity    INTEGER NOT NULL DEFAULT 11 CHECK (capacity > 0),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- Sessions: one dated class. Made from a template (template_id) or added by hand.
-- overridden = 1 once the admin changed this date only (Ubah sesi ini), so template saves leave it alone.
CREATE TABLE sessions (
  id           INTEGER PRIMARY KEY,
  date         TEXT NOT NULL,
  start_time   TEXT NOT NULL,
  end_time     TEXT NOT NULL,
  title        TEXT NOT NULL,
  category     TEXT NOT NULL CHECK (category IN ('Barre', 'Pilates', 'Yoga', 'Movements', 'Express')),
  class_id     TEXT REFERENCES classes(id) ON DELETE SET NULL,
  teacher_id   TEXT REFERENCES teachers(id) ON DELETE SET NULL,
  capacity     INTEGER NOT NULL CHECK (capacity > 0),
  status       TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
  template_id  INTEGER REFERENCES templates(id) ON DELETE SET NULL,
  overridden   INTEGER NOT NULL DEFAULT 0 CHECK (overridden IN (0, 1)),
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (date, start_time, title)
);
CREATE INDEX sessions_by_date ON sessions (date, start_time);
CREATE INDEX sessions_by_template ON sessions (template_id, date);

-- Bookings: everyone the admin writes down for a session. All statuses are changed by hand.
--   ditahan  = chatted, not paid yet (takes a spot)
--   lunas    = paid, checked by the admin (takes a spot)
--   waitlist = session full, waiting (order = created_at)
--   batal    = not coming (hidden everywhere)
-- show_name: the site may show the first name + initial ("Sarah K.") on the waitlist. Phone numbers never leave admin.
CREATE TABLE bookings (
  id          INTEGER PRIMARY KEY,
  session_id  INTEGER NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL CHECK (status IN ('ditahan', 'lunas', 'waitlist', 'batal')),
  show_name   INTEGER NOT NULL DEFAULT 1 CHECK (show_name IN (0, 1)),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX bookings_by_session ON bookings (session_id, status, created_at);

-- Pengaturan: small key → JSON value store (WhatsApp, Instagram, address, admin emails, announcement …).
CREATE TABLE settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
