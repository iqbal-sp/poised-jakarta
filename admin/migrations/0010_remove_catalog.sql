-- Kelas & Pengajar: "Hapus" takes a class or teacher off the dashboard and the website, but keeps the row, so past
-- sessions still show who taught what. A removed one goes to the site as hidden (so the site's own list drops it too).
ALTER TABLE classes ADD COLUMN removed_at TEXT;
ALTER TABLE teachers ADD COLUMN removed_at TEXT;
