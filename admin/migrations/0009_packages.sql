-- Paket: class credits bought over WhatsApp (Regular or Express, 3 / 5 / 10 classes …), written down by an admin.
-- What is left and until when is never stored: it is counted from the bookings that use the package (packages.js).
--   used     = names in a session (Ditahan/Lunas) that use it, unless the admin gave the credit back
--              (no-shows and late cancellations still use a credit, as the FAQ says; cancelling in time = Batal)
--   starts   = the date of the first session booked with it (the FAQ: credits start at the first booking)
--   expires  = starts + valid_days − 1, unless an admin set expires_on by hand
-- cleared_used / cleared_first keep that count right after "Bersihkan data lama" removed old sessions.
CREATE TABLE packages (
  id            INTEGER PRIMARY KEY,
  name          TEXT NOT NULL,
  phone         TEXT NOT NULL,             -- as typed
  wa            TEXT NOT NULL,             -- digits from 62…, how the same person is found again
  kind          TEXT NOT NULL CHECK (kind IN ('regular', 'express')),
  label         TEXT NOT NULL,             -- from the price list when bought, e.g. "Regular Class Credits · 5 classes"
  price         TEXT NOT NULL DEFAULT '',
  credits       INTEGER NOT NULL,
  valid_days    INTEGER NOT NULL,
  paid_on       TEXT NOT NULL,             -- YYYY-MM-DD
  expires_on    TEXT,                      -- set by hand; NULL = counted from the first session
  note          TEXT NOT NULL DEFAULT '',
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'void')),
  cleared_used  INTEGER NOT NULL DEFAULT 0,
  cleared_first TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  created_by    TEXT,
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_by    TEXT
);
CREATE INDEX packages_by_wa ON packages (wa);

-- one bukti transfer per package (private, like booking_proofs)
CREATE TABLE package_proofs (
  package_id   INTEGER PRIMARY KEY REFERENCES packages(id) ON DELETE CASCADE,
  type         TEXT NOT NULL,
  data         TEXT NOT NULL,
  size         INTEGER NOT NULL,
  uploaded_at  TEXT NOT NULL,
  uploaded_by  TEXT NOT NULL
);

-- a name in a session can use a package; attended '' = came (or not marked), 'tidak' = did not come
ALTER TABLE bookings ADD COLUMN package_id INTEGER REFERENCES packages(id) ON DELETE SET NULL;
ALTER TABLE bookings ADD COLUMN attended TEXT NOT NULL DEFAULT '' CHECK (attended IN ('', 'tidak'));
ALTER TABLE bookings ADD COLUMN credit_back INTEGER NOT NULL DEFAULT 0 CHECK (credit_back IN (0, 1));
CREATE INDEX bookings_by_package ON bookings (package_id);

-- Riwayat aktivitas per package
ALTER TABLE activity ADD COLUMN package_id INTEGER;
CREATE INDEX activity_by_package ON activity (package_id);
