-- Kelas & Pengajar edits reach the site (see src/catalog.js). The site's own JS (details.js) keeps hand-written labels
-- for a teacher's classes ("Reformer Pilates (private sessions)"); once an admin changes which classes a teacher has
-- (or renames/hides one of them), the site builds that teacher's labels from the class names instead.
ALTER TABLE teachers ADD COLUMN classes_edited INTEGER NOT NULL DEFAULT 0 CHECK (classes_edited IN (0, 1));
