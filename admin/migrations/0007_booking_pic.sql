-- PIC: which admin wrote a name down, and who changed it last — taken from the signed-in email, never typed.
-- Names added before this migration have none ("—" in the dashboard).
ALTER TABLE bookings ADD COLUMN created_by TEXT;
ALTER TABLE bookings ADD COLUMN updated_by TEXT;
