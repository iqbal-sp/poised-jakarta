-- Riwayat aktivitas: every change an admin makes (and sign-ins), who did it (the signed-in email) and when.
-- Written by the Worker only; nobody can edit it from the dashboard. Cleared with "Bersihkan data lama".
CREATE TABLE activity (
  id          INTEGER PRIMARY KEY,
  at          TEXT NOT NULL,                   -- UTC ISO
  actor       TEXT NOT NULL,                   -- admin email
  action      TEXT NOT NULL,                   -- e.g. booking.add, booking.status, proof.upload, session.cancel, content.save
  summary     TEXT NOT NULL,                   -- one line in Indonesian, as shown in the dashboard
  session_id  INTEGER,                         -- when it is about one session (kept as a number: the session may be deleted later)
  booking_id  INTEGER
);
CREATE INDEX activity_by_at ON activity (at);
CREATE INDEX activity_by_session ON activity (session_id, at);
CREATE INDEX activity_by_actor ON activity (actor, at);
