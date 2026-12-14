-- Bukti transfer: one photo per booking, uploaded by an admin as a record of payment. Private: served only to signed-in
-- admins (never at a public URL). Removed with its booking, and by "Bersihkan data lama" in Pengaturan.
CREATE TABLE booking_proofs (
  booking_id   INTEGER PRIMARY KEY REFERENCES bookings(id) ON DELETE CASCADE,
  type         TEXT NOT NULL,            -- image/webp · image/jpeg · image/png
  data         TEXT NOT NULL,            -- base64 (resized in the browser first)
  size         INTEGER NOT NULL,         -- bytes
  uploaded_at  TEXT NOT NULL,
  uploaded_by  TEXT NOT NULL
);
