-- Our own admin login (instead of Cloudflare Access): a 6-digit code sent by email, then a session cookie.
-- Only hashes are stored: never the code or the session token itself.

CREATE TABLE login_codes (
  id          INTEGER PRIMARY KEY,
  email       TEXT NOT NULL,
  code_hash   TEXT NOT NULL,
  expires_at  TEXT NOT NULL,                          -- UTC ISO
  attempts    INTEGER NOT NULL DEFAULT 0,             -- wrong guesses on this code
  used        INTEGER NOT NULL DEFAULT 0 CHECK (used IN (0, 1)),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX login_codes_by_email ON login_codes (email, created_at);

CREATE TABLE admin_sessions (
  token_hash  TEXT PRIMARY KEY,
  email       TEXT NOT NULL,
  expires_at  TEXT NOT NULL,                          -- UTC ISO
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX admin_sessions_by_email ON admin_sessions (email);
