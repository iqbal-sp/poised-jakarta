// Admin login: our own page (the D0 design), a 6-digit code sent by email, then a session cookie.
//
//   POST /api/auth/request  { email }        → if the email is an admin, a code is emailed (always the same answer)
//   POST /api/auth/verify   { email, code }  → sets the session cookie
//   POST /api/auth/logout                    → ends the session
//   GET  /api/auth/session                   → { email } (null when not signed in)
//
// Limits: a code lives 10 minutes and allows 5 guesses; at most 3 codes per email per 15 minutes. Sessions last 7 days.
// Only SHA-256 hashes (peppered with AUTH_SECRET) of codes and tokens are stored.
// Local development: DEV_LOGIN_CODE=return in admin/.dev.vars skips the email and returns the code in the response.
import { entry } from './activity.js';
import { HttpError, json, readJson, str } from './http.js';

const COOKIE = 'poised_admin';
const CODE_TTL_MIN = 10, CODE_TRIES = 5, CODES_PER_WINDOW = 3, WINDOW_MIN = 15, SESSION_DAYS = 7;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FROM = { email: 'login@poisedjakarta.com', name: 'Poised Jakarta' };

const iso = (ms = Date.now()) => new Date(ms).toISOString();
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function sha256(env, value) {
  if (!env.AUTH_SECRET) throw new HttpError(503, 'Login admin belum disiapkan.');
  const data = new TextEncoder().encode(`${env.AUTH_SECRET}:${value}`);
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', data)));
}

function sameString(a, b) {           // constant-time for equal lengths
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function randomCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, '0');
}

// Who may sign in: the studio's admins (settings.admin_emails, locked) plus the developer accounts in the Worker secret
// DEVELOPER_EMAILS (comma-separated; kept out of the repo and the database).
export const developerEmails = env => String(env.DEVELOPER_EMAILS || '').split(',').map(e => e.trim().toLowerCase()).filter(Boolean);

async function adminEmails(env) {
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'admin_emails'`).first();
  let list = [];
  try {
    const parsed = row ? JSON.parse(row.value) : [];
    list = Array.isArray(parsed) ? parsed.map(e => String(e).trim().toLowerCase()).filter(Boolean) : [];
  } catch { /* none */ }
  return [...new Set([...list, ...developerEmails(env)])];
}

const normEmail = v => str(v, 'Email', { min: 3, max: 120, pattern: EMAIL }).toLowerCase();

// ---- sending the code
async function sendCode(env, to, code) {
  const text = `Kode masuk dashboard Poised: ${code}\n\nBerlaku 10 menit. Kalau kamu tidak mencoba masuk, abaikan email ini.`;
  const html = `<!doctype html><html><body style="margin:0;background:#FEF6EB;font-family:Helvetica,Arial,sans-serif;color:#1A1A1A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="420" cellpadding="0" cellspacing="0" style="background:#FFFFFF;border-radius:12px;padding:32px">
<tr><td style="font-size:13px;letter-spacing:2px;color:#8F8E8E">POISED JAKARTA</td></tr>
<tr><td style="padding-top:20px;font-size:20px;font-weight:600">Kode masuk dashboard</td></tr>
<tr><td style="padding-top:16px;font-size:36px;font-weight:600;letter-spacing:8px;color:#770E17">${code}</td></tr>
<tr><td style="padding-top:16px;font-size:14px;line-height:1.5;color:#6B6B6B">Berlaku 10 menit. Kalau kamu tidak mencoba masuk, abaikan email ini.</td></tr>
</table></td></tr></table></body></html>`;
  await env.EMAIL.send({ to, from: FROM, subject: `Kode masuk dashboard: ${code}`, text, html });
}

// ---- routes
export async function requestCode(request, env) {
  const { email: raw } = await readJson(request);
  const email = normEmail(raw);
  const allowed = await adminEmails(env);
  const answer = { ok: true, message: 'Kalau email ini terdaftar sebagai admin, kode sudah dikirim.' };
  if (!allowed.includes(email)) return answer;

  const recent = await env.DB.prepare('SELECT count(*) AS n FROM login_codes WHERE email = ?1 AND created_at > ?2')
    .bind(email, iso(Date.now() - WINDOW_MIN * 60_000)).first();
  if (recent.n >= CODES_PER_WINDOW) throw new HttpError(429, 'Terlalu sering minta kode. Coba lagi beberapa menit lagi.');

  const code = randomCode();
  await env.DB.batch([
    env.DB.prepare('UPDATE login_codes SET used = 1 WHERE email = ? AND used = 0').bind(email),
    env.DB.prepare('INSERT INTO login_codes (email, code_hash, expires_at) VALUES (?, ?, ?)')
      .bind(email, await sha256(env, `${email}:${code}`), iso(Date.now() + CODE_TTL_MIN * 60_000)),
  ]);
  if (env.DEV_LOGIN_CODE === 'return') return { ...answer, dev_code: code };
  try {
    await sendCode(env, email, code);
  } catch (err) {
    console.error('sending login code failed', err?.code || err);
    throw new HttpError(502, 'Kode gagal dikirim. Coba lagi sebentar lagi.');
  }
  return answer;
}

export async function verifyCode(request, env) {
  const body = await readJson(request);
  const email = normEmail(body.email);
  const code = String(body.code ?? '').replace(/\D/g, '');
  const wrong = new HttpError(400, 'Kode salah atau sudah kedaluwarsa.');
  if (code.length !== 6) throw wrong;

  const row = await env.DB.prepare(
    'SELECT id, code_hash, attempts FROM login_codes WHERE email = ?1 AND used = 0 AND expires_at > ?2 ORDER BY id DESC LIMIT 1'
  ).bind(email, iso()).first();
  if (!row) throw wrong;
  if (!sameString(row.code_hash, await sha256(env, `${email}:${code}`))) {
    await env.DB.prepare('UPDATE login_codes SET attempts = attempts + 1, used = (attempts + 1 >= ?2) WHERE id = ?1')
      .bind(row.id, CODE_TRIES).run();
    throw wrong;
  }
  if (!(await adminEmails(env)).includes(email)) throw wrong;

  const token = b64url(crypto.getRandomValues(new Uint8Array(32)));
  await env.DB.batch([
    env.DB.prepare('UPDATE login_codes SET used = 1 WHERE id = ?').bind(row.id),
    env.DB.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').bind(iso()),
    env.DB.prepare('INSERT INTO admin_sessions (token_hash, email, expires_at) VALUES (?, ?, ?)')
      .bind(await sha256(env, `session:${token}`), email, iso(Date.now() + SESSION_DAYS * 86_400_000)),
    entry(env.DB, email, 'auth.login', 'masuk ke dashboard'),
  ]);
  return json({ ok: true, email }, { headers: { 'set-cookie': cookie(token, SESSION_DAYS * 86_400) } });
}

export async function logout(request, env) {
  const token = readCookie(request);
  if (token) {
    const hash = await sha256(env, `session:${token}`);
    const row = await env.DB.prepare('SELECT email FROM admin_sessions WHERE token_hash = ?').bind(hash).first();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(hash),
      ...(row ? [entry(env.DB, row.email, 'auth.logout', 'keluar dari dashboard')] : []),
    ]);
  }
  return json({ ok: true }, { headers: { 'set-cookie': cookie('', 0) } });
}

// ---- who is calling?
function cookie(value, maxAge) {
  return `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}

function readCookie(request) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=') || null;
  }
  return null;
}

// Returns the admin's email, or null when there is no valid session.
export async function currentAdmin(request, env) {
  const token = readCookie(request);
  if (!token || !env.AUTH_SECRET) return null;
  const row = await env.DB.prepare('SELECT email FROM admin_sessions WHERE token_hash = ?1 AND expires_at > ?2')
    .bind(await sha256(env, `session:${token}`), iso()).first();
  if (!row) return null;
  return (await adminEmails(env)).includes(row.email) ? row.email : null;   // removed from Pengaturan → out at once
}

export async function requireAdmin(request, env) {
  const email = await currentAdmin(request, env);
  if (!email) throw new HttpError(401, 'Silakan masuk dulu.');
  return email;
}

// Writes must come from our own pages: JSON body (forces a CORS preflight that we never answer) and, when the browser
// sends an Origin, it must be this site.
export function requireSameOrigin(request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) throw new HttpError(403, 'Permintaan dari situs lain ditolak.');
}
