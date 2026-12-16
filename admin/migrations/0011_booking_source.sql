-- Asal: where a name on the schedule comes from — CP, INV or Internal (required for names added from now on; older
-- ones are empty until an admin picks). It belongs to the person: members remembers the last one per WhatsApp
-- number (wa, digits from 62…), so the next time that number is written down the dashboard fills it in.
ALTER TABLE bookings ADD COLUMN source TEXT CHECK (source IN ('CP', 'INV', 'Internal'));
CREATE TABLE members (
  wa          TEXT PRIMARY KEY,
  source      TEXT NOT NULL CHECK (source IN ('CP', 'INV', 'Internal')),
  updated_at  TEXT NOT NULL,
  updated_by  TEXT
);
