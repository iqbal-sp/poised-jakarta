-- Member: everyone who was ever written down, found by WhatsApp number (wa). The people themselves come from the
-- bookings; this table only keeps what belongs to the person: Asal (may be empty), whether they had a free trial,
-- and a note. Rebuilt from 0011 so source can be empty.
CREATE TABLE members_new (
  wa          TEXT PRIMARY KEY,
  source      TEXT CHECK (source IN ('CP', 'INV', 'Internal')),
  trial_at    TEXT,                    -- YYYY-MM-DD the free trial was given; NULL = not yet
  trial_by    TEXT,
  note        TEXT NOT NULL DEFAULT '',
  updated_at  TEXT NOT NULL,
  updated_by  TEXT
);
INSERT INTO members_new (wa, source, updated_at, updated_by) SELECT wa, source, updated_at, updated_by FROM members;
DROP TABLE members;
ALTER TABLE members_new RENAME TO members;
