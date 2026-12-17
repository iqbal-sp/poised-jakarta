// Jadwal: weeks, sessions, bookings and the weekly template.
import { HttpError, str, int, bool01, oneOf, isValidDate, TIME } from './http.js';
import { jakartaToday, addDays, weekday, mondayOf, daysBetween } from './dates.js';
import { entry, record } from './activity.js';
import { waKey, cannotUse, sessionPackages, packagesWhere, brief } from './packages.js';

// for the activity log: "— Raks Sharki, 14 Des 18:15"
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const shortDate = d => `${Number(d.slice(8))} ${BLN[Number(d.slice(5, 7)) - 1]}`;
const ctx = s => (s ? ` — ${s.title}, ${shortDate(s.date)} ${s.start_time}` : '');
const STATUS_LABEL = { ditahan: 'Ditahan', lunas: 'Lunas', waitlist: 'Waitlist', batal: 'Batal' };

export const BOOKING_STATUSES = ['ditahan', 'lunas', 'waitlist', 'batal'];
export const SOURCES = ['CP', 'INV', 'Internal'];          // Asal: where a name comes from (required for new names)
export const CATEGORIES = ['Barre', 'Pilates', 'Yoga', 'Movements', 'Express'];
const PHONE = /^[+0-9 ()-]*$/;

// Counts per session: filled = ditahan + lunas, held = ditahan, waitlist.
const SESSION_COLUMNS = `
  s.id, s.date, s.start_time, s.end_time, s.title, s.category, s.class_id, s.capacity, s.status, s.template_id,
  s.overridden, s.teacher_id, t.name AS teacher_name, t.call_name AS teacher_call,
  COALESCE(SUM(b.status IN ('ditahan', 'lunas')), 0) AS filled,
  COALESCE(SUM(b.status = 'ditahan'), 0)            AS held,
  COALESCE(SUM(b.status = 'waitlist'), 0)           AS waitlist,
  COUNT(b.id)                                       AS names,
  COALESCE(SUM(b.status IN ('ditahan', 'lunas') AND b.package_id IS NOT NULL), 0) AS on_package`;
const SESSION_FROM = `
  FROM sessions s
  LEFT JOIN teachers t ON t.id = s.teacher_id
  LEFT JOIN bookings b ON b.session_id = s.id`;

const shapeSession = r => ({
  id: r.id, date: r.date, start: r.start_time, end: r.end_time, title: r.title, category: r.category,
  class_id: r.class_id, capacity: r.capacity, status: r.status, template_id: r.template_id, overridden: !!r.overridden,
  teacher: r.teacher_id ? { id: r.teacher_id, name: r.teacher_call || r.teacher_name } : null,
  filled: r.filled, held: r.held, waitlist: r.waitlist, names: r.names, on_package: r.on_package, full: r.status === 'scheduled' && r.filled >= r.capacity,
});

// While true, the website's schedule-data.js is still the source of sessions (seed/sync-site-schedule.mjs runs on
// every site deploy), so the dashboard warns that released weeks can be overwritten.
async function siteSync(env) {
  const row = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'site_schedule_sync'`).first();
  return row?.value === 'true';
}

// =========================================================== weeks: draft → on the website
// A week is a draft until "Rilis ke website" (table weeks). A week without a row is on the website (as before).
const ON_WEBSITE = `NOT EXISTS (SELECT 1 FROM weeks w WHERE w.start = date(s.date, 'weekday 0', '-6 days') AND w.published = 0)`;
async function weekRow(env, start) {
  return env.DB.prepare('SELECT published, published_at, published_by FROM weeks WHERE start = ?').bind(start).first();
}
// make sure a week has a row before sessions are added to it: a new week starts as a draft; a week that already
// had sessions without a row was on the website, and stays there
async function ensureWeek(env, start) {
  const n = await env.DB.prepare('SELECT count(*) AS n FROM sessions WHERE date BETWEEN ?1 AND ?2').bind(start, addDays(start, 6)).first();
  await env.DB.prepare('INSERT OR IGNORE INTO weeks (start, published, published_at) VALUES (?1, ?2, ?3)')
    .bind(start, n.n > 0 ? 1 : 0, n.n > 0 ? new Date().toISOString() : null).run();
}
const weekLabel = start => `${shortDate(start)} – ${shortDate(addDays(start, 6))}`;

// =========================================================== admin: month overview (calendar popover)
export async function getCalendar(env, monthParam) {
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(monthParam || '') ? monthParam : jakartaToday().slice(0, 7);
  const { results } = await env.DB.prepare(
    `SELECT s.date, count(*) AS sessions,
            SUM(s.status = 'scheduled' AND (SELECT count(*) FROM bookings b WHERE b.session_id = s.id AND b.status IN ('ditahan', 'lunas')) >= s.capacity) AS full
     FROM sessions s WHERE s.date LIKE ?1 AND s.status = 'scheduled' GROUP BY s.date`
  ).bind(`${month}-%`).all();
  return { month, today: jakartaToday(), days: Object.fromEntries(results.map(r => [r.date, { sessions: r.sessions, full: r.full }])) };
}

// =========================================================== admin: week (D1)
export async function getWeek(env, startParam) {
  const start = mondayOf(startParam && isValidDate(startParam) ? startParam : jakartaToday());
  const end = addDays(start, 6);
  const { results } = await env.DB.prepare(
    `SELECT ${SESSION_COLUMNS} ${SESSION_FROM}
     WHERE s.date BETWEEN ?1 AND ?2
     GROUP BY s.id ORDER BY s.date, s.start_time, s.title`
  ).bind(start, end).all();
  const sessions = results.map(shapeSession);

  const live = sessions.filter(s => s.status === 'scheduled');
  const stats = {
    sessions: live.length,
    cancelled: sessions.length - live.length,
    filled: live.reduce((n, s) => n + s.filled, 0),
    capacity: live.reduce((n, s) => n + s.capacity, 0),
    unpaid: live.reduce((n, s) => n + s.held, 0),
    unpaid_sessions: live.filter(s => s.held > 0).length,
    waitlist: live.reduce((n, s) => n + s.waitlist, 0),
    full_sessions: live.filter(s => s.full).length,
  };
  const days = daysBetween(start, end).map(date => ({ date, sessions: sessions.filter(s => s.date === date) }));

  // release state: how many template rows of this week (from today on) are not on the schedule yet
  const today = jakartaToday();
  const { results: tpl } = await env.DB.prepare('SELECT id, weekday FROM templates').all();
  const have = new Set(sessions.filter(s => s.template_id).map(s => `${s.template_id}|${s.date}`));
  const missing = daysBetween(start > today ? start : today, end)
    .reduce((n, date) => n + tpl.filter(t => t.weekday === weekday(date) && !have.has(`${t.id}|${date}`)).length, 0);
  const release = { released: sessions.length > 0, missing, can_release: end >= today && missing > 0 };
  // draft or on the website; and what a new week could start from
  const row = await weekRow(env, start);
  const state = !sessions.length && !row ? 'empty' : row ? (row.published ? 'published' : 'draft') : 'published';
  // the weeks this one can be copied from: earlier weeks with sessions, newest first
  const { results: copyable } = await env.DB.prepare(
    `SELECT date(date, 'weekday 0', '-6 days') AS start, count(*) AS sessions FROM sessions
     WHERE status = 'scheduled' AND date < ?1 GROUP BY 1 ORDER BY 1 DESC LIMIT 8`).bind(start).all();
  // per weekday (Mon … Sun), for the preview of what a copy brings
  if (copyable.length) {
    const { results: per } = await env.DB.prepare(
      `SELECT date(date, 'weekday 0', '-6 days') AS wk, CAST(strftime('%w', date) AS INTEGER) AS wd, count(*) AS n FROM sessions
       WHERE status = 'scheduled' AND date BETWEEN ?1 AND ?2 GROUP BY 1, 2`).bind(copyable[copyable.length - 1].start, addDays(start, -1)).all();
    for (const w of copyable) {
      w.days = [0, 0, 0, 0, 0, 0, 0];
      for (const r of per) if (r.wk === w.start) w.days[(r.wd + 6) % 7] = r.n;
    }
  }
  const publish = { state, published_at: row?.published_at || null, published_by: row?.published_by || null,
    past: end < today, sessions: live.length, copy_from: copyable };
  return { week: { start, end, today }, stats, release, publish, site_sync: await siteSync(env), days };
}

// =========================================================== admin: one session (D2)
export async function getSession(env, id) {
  const row = await env.DB.prepare(`SELECT ${SESSION_COLUMNS} ${SESSION_FROM} WHERE s.id = ?1 GROUP BY s.id`).bind(id).first();
  if (!row || row.id === null) throw new HttpError(404, 'Sesi tidak ditemukan.');
  const { results } = await env.DB.prepare(
    `SELECT b.id, b.name, b.phone, b.status, b.show_name, b.created_at, b.updated_at, b.created_by, b.updated_by,
            b.package_id, b.attended, b.credit_back, b.source, p.uploaded_at AS proof_at, p.uploaded_by AS proof_by
     FROM bookings b LEFT JOIN booking_proofs p ON p.booking_id = b.id
     WHERE b.session_id = ?1 ORDER BY b.created_at, b.id`
  ).bind(id).all();
  const session = shapeSession(row);
  // Paket: the package each name uses, or one of theirs that could pay for this session
  const { byId, byWa } = await sessionPackages(env.DB, session, results);
  const bookings = results.map(b => ({
    ...b, show_name: !!b.show_name, proof_at: b.proof_at || null, credit_back: !!b.credit_back,
    package: brief(byId.get(b.package_id)) || null,
    can_use: b.package_id || b.status === 'batal' ? null : brief((byWa.get(waKey(b.phone)) || [])[0]) || null,
  }));
  return {
    session,
    participants: bookings.filter(b => b.status === 'ditahan' || b.status === 'lunas'),
    waitlist: bookings.filter(b => b.status === 'waitlist'),
    cancelled: bookings.filter(b => b.status === 'batal'),
  };
}

// "Ubah sesi ini": teacher / capacity / cancel, for this date only.
export async function updateSession(env, id, body, email = null) {
  const before = await env.DB.prepare(
    `SELECT s.title, s.date, s.start_time, s.end_time, s.class_id, s.capacity, s.status, s.teacher_id, COALESCE(t.call_name, t.name) AS teacher
     FROM sessions s LEFT JOIN teachers t ON t.id = s.teacher_id WHERE s.id = ?`).bind(id).first();
  if (!before) throw new HttpError(404, 'Sesi tidak ditemukan.');
  const sets = [], binds = [];
  if ('teacher_id' in body) {
    if (body.teacher_id === null) { sets.push('teacher_id = NULL'); }
    else {
      const teacherId = str(body.teacher_id, 'Pengajar', { min: 1, max: 60 });
      const t = await env.DB.prepare('SELECT id FROM teachers WHERE id = ? AND removed_at IS NULL').bind(teacherId).first();
      if (!t) throw new HttpError(400, 'Pengajar tidak ditemukan.');
      sets.push('teacher_id = ?'); binds.push(teacherId);
    }
  }
  if ('capacity' in body) { sets.push('capacity = ?'); binds.push(int(body.capacity, 'Kuota', { min: 1, max: 50 })); }
  // Jadwal per minggu: this date's time and class can change too
  const more = await sessionFields(env, Object.fromEntries(['class_id', 'start', 'end', 'title', 'category'].filter(k => k in body).map(k => [k, body[k]])), { partial: true });
  if (more.class_id) {
    sets.push('class_id = ?'); binds.push(more.class_id);
    if (!more.title) { sets.push('title = ?'); binds.push(more._class.name); }
    if (!more.category) { sets.push('category = ?'); binds.push(more._class.category); }
  }
  for (const [k, col] of [['start_time', 'start_time'], ['title', 'title'], ['category', 'category']]) if (more[k]) { sets.push(`${col} = ?`); binds.push(more[k]); }
  if ('end_time' in more) { sets.push('end_time = ?'); binds.push(more.end_time); }       // '' = no end time
  const newStart = more.start_time || before.start_time, newEnd = 'end_time' in more ? more.end_time : before.end_time;
  if ((more.start_time || 'end_time' in more) && newEnd && newEnd <= newStart) throw new HttpError(400, 'Jam selesai harus setelah jam mulai.');
  if ('status' in body) { sets.push('status = ?'); binds.push(oneOf(body.status, 'Status sesi', ['scheduled', 'cancelled'])); }
  if (!sets.length) throw new HttpError(400, 'Tidak ada perubahan.');
  const said = [];
  if ('teacher_id' in body && (body.teacher_id || null) !== before.teacher_id) {
    const t = body.teacher_id ? await env.DB.prepare('SELECT COALESCE(call_name, name) AS n FROM teachers WHERE id = ?').bind(body.teacher_id).first() : null;
    said.push(`mengganti pengajar: ${before.teacher || '—'} → ${t?.n || '—'}`);
  }
  if ('capacity' in body && Number(body.capacity) !== before.capacity) said.push(`mengubah kuota: ${before.capacity} → ${Number(body.capacity)}`);
  if ('status' in body && body.status !== before.status) said.push(body.status === 'cancelled' ? 'membatalkan sesi' : 'mengaktifkan lagi sesi');
  const span = (a, b) => (b ? `${a}–${b}` : a);
  if ((more.start_time && more.start_time !== before.start_time) || ('end_time' in more && more.end_time !== before.end_time)) said.push(`mengubah jam: ${span(before.start_time, before.end_time)} → ${span(newStart, newEnd)}`);
  if (more.class_id && more.class_id !== before.class_id) said.push(`mengganti kelas: ${before.title} → ${more.title || more._class.name}`);
  const stmts = [env.DB.prepare(
    `UPDATE sessions SET ${sets.join(', ')}, overridden = 1, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`
  ).bind(...binds, id)];
  if (said.length) stmts.push(entry(env.DB, email, 'session.update', `${said.join('; ')}${ctx(before)}`, { session_id: id }));
  try { await env.DB.batch(stmts); }
  catch (err) { if (taken(err)) throw new HttpError(400, 'Sudah ada sesi dengan nama dan jam yang sama di tanggal itu.'); throw err; }
  return getSession(env, id);
}

// =========================================================== admin: bookings
function bookingFields(body, { partial }) {
  const out = {};
  if (!partial || 'name' in body) out.name = str(body.name, 'Nama', { min: 1, max: 80 });
  if (!partial || 'phone' in body) out.phone = str(body.phone ?? '', 'No. WhatsApp', { max: 30, pattern: PHONE });
  if ('status' in body) out.status = oneOf(body.status, 'Status', BOOKING_STATUSES);
  if ('show_name' in body) out.show_name = bool01(body.show_name, 'Tampilkan nama');
  if ('package_id' in body) out.package_id = body.package_id === null ? null : int(body.package_id, 'Paket', { min: 1, max: 1e12 });
  if ('attended' in body) out.attended = oneOf(body.attended, 'Kehadiran', ['', 'tidak']);
  if ('credit_back' in body) out.credit_back = bool01(body.credit_back, 'Kembalikan kredit');
  if (!partial || 'source' in body) {
    if (!SOURCES.includes(body.source)) throw new HttpError(400, 'Pilih asal: CP, INV atau Internal.');
    out.source = body.source;
  }
  return out;
}

// the person's Asal is remembered by WhatsApp number, for the next time they are written down
const rememberSource = (env, phone, source, email) => {
  const wa = waKey(phone);
  return wa.length >= 9 && source ? [env.DB.prepare(
    `INSERT INTO members (wa, source, updated_at, updated_by) VALUES (?1, ?2, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), ?3)
     ON CONFLICT(wa) DO UPDATE SET source = excluded.source, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
  ).bind(wa, source, email)] : [];
};

// A package paying for a seat: it must be this person's (same WhatsApp number) and able to pay for this session.
// counts: whether the seat uses a credit now (Ditahan/Lunas and the credit not given back).
async function checkPackage(env, pkgId, phone, s, counts) {
  const [pk] = await packagesWhere(env.DB, 'p.id = ?', [pkgId]);
  if (!pk) throw new HttpError(400, 'Paket tidak ditemukan.');
  if (waKey(phone) !== pk.wa) throw new HttpError(400, `Paket ini milik nomor lain (${pk.name}).`);
  const why = counts ? cannotUse(pk, s) : pk.status === 'void' ? 'Paket ini sudah dibatalkan.' : (pk.kind === 'express' && s.category !== 'Express' ? 'Kredit Express hanya untuk kelas Express.' : null);
  if (why) throw new HttpError(400, why);
  return pk;
}
const pkSaid = pk => `paket ${pk.label}, sisa ${pk.left - 1} dari ${pk.credits}`;

export async function addBooking(env, sessionId, body, email = null) {
  const f = bookingFields(body, { partial: false });
  const s = await env.DB.prepare(
    `SELECT s.title, s.date, s.start_time, s.category, s.capacity, s.status, COALESCE(SUM(b.status IN ('ditahan', 'lunas')), 0) AS filled
     FROM sessions s LEFT JOIN bookings b ON b.session_id = s.id WHERE s.id = ?1 GROUP BY s.id`
  ).bind(sessionId).first();
  if (!s) throw new HttpError(404, 'Sesi tidak ditemukan.');
  // a full session puts new names on the waitlist unless the admin chose otherwise
  let status = f.status || (s.filled >= s.capacity ? 'waitlist' : 'ditahan');
  let how = STATUS_LABEL[status], pk = null;
  if (f.package_id) {
    if (status === 'batal') throw new HttpError(400, 'Status tidak valid.');
    if (status === 'ditahan') status = 'lunas';                 // a package has been paid for
    pk = await checkPackage(env, f.package_id, f.phone, s, status === 'lunas');
    how = status === 'lunas' ? pkSaid(pk) : `Waitlist, ${pk.label}`;
  }
  await env.DB.batch([
    env.DB.prepare('INSERT INTO bookings (session_id, name, phone, status, show_name, package_id, source, created_by, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(sessionId, f.name, f.phone, status, f.show_name ?? 1, f.package_id || null, f.source, email, email),
    ...rememberSource(env, f.phone, f.source, email),
    entry(env.DB, email, 'booking.add', `menambahkan ${f.name} (${how}, ${f.source})${ctx(s)}`, { session_id: sessionId, package_id: pk?.id || null }),
  ]);
  return getSession(env, sessionId);
}

export async function updateBooking(env, id, body, email = null) {
  const f = bookingFields(body, { partial: true });
  const keys = Object.keys(f);
  if (!keys.length) throw new HttpError(400, 'Tidak ada perubahan.');
  const old = await env.DB.prepare(
    `SELECT b.name, b.phone, b.status, b.show_name, b.session_id, b.package_id, b.attended, b.credit_back, b.source,
            s.title, s.date, s.start_time, s.category
     FROM bookings b JOIN sessions s ON s.id = b.session_id WHERE b.id = ?`
  ).bind(id).first();
  if (!old) throw new HttpError(404, 'Nama tidak ditemukan.');
  const said = [];
  // Paket: a name that uses a package is Lunas (never Ditahan); a credit is checked whenever it starts being used
  const pkgId = 'package_id' in f ? f.package_id : old.package_id;
  if (pkgId && (f.status || old.status) === 'ditahan') { f.status = 'lunas'; if (!keys.includes('status')) keys.push('status'); }
  let pk = null;
  if (pkgId) {
    const isCounted = st => st === 'ditahan' || st === 'lunas';
    const nowUses = old.package_id === pkgId && isCounted(old.status) && !old.credit_back;
    const willUse = isCounted(f.status || old.status) && !('credit_back' in f ? f.credit_back : old.credit_back);
    pk = await checkPackage(env, pkgId, f.phone ?? old.phone, old, willUse && !nowUses);
    if (old.package_id !== pkgId) said.push(`memakai paket ${pk.label} untuk ${old.name}`);
  }
  if ('package_id' in f && !f.package_id && old.package_id) said.push(`melepas paket dari ${old.name} (bayar per kelas)`);
  if ('attended' in f && f.attended !== old.attended) said.push(f.attended === 'tidak' ? `menandai ${old.name} tidak datang (kredit tetap terpakai)` : `menandai ${old.name} hadir`);
  if ('credit_back' in f && f.credit_back !== old.credit_back) said.push(f.credit_back ? `mengembalikan kredit paket ${old.name}` : `memakai lagi kredit paket ${old.name}`);
  if ('status' in f && f.status !== old.status) said.push(`mengubah status ${old.name}: ${STATUS_LABEL[old.status]} → ${STATUS_LABEL[f.status]}`);
  if ('name' in f && f.name !== old.name) said.push(`mengganti nama ${old.name} → ${f.name}`);
  if ('phone' in f && f.phone !== old.phone) said.push(`mengubah nomor WhatsApp ${f.name || old.name}`);
  if ('source' in f && f.source !== old.source) said.push(`mengubah asal ${old.name}: ${old.source || '—'} → ${f.source}`);
  if ('show_name' in f && f.show_name !== old.show_name) said.push(`${f.show_name ? 'menampilkan' : 'menyembunyikan'} nama ${old.name} di website`);
  const stmts = [env.DB.prepare(
    `UPDATE bookings SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_by = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`
  ).bind(...keys.map(k => f[k]), email, id)];
  if ('source' in f) stmts.push(...rememberSource(env, f.phone ?? old.phone, f.source, email));
  if (said.length) stmts.push(entry(env.DB, email, 'booking.update', `${said.join('; ')}${ctx(old)}`, { session_id: old.session_id, booking_id: id, package_id: pkgId || old.package_id || null }));
  await env.DB.batch(stmts);
  return getSession(env, old.session_id);
}

// =========================================================== admin: weekly template (D3)
export async function getTemplates(env) {
  const { results } = await env.DB.prepare(
    `SELECT id, weekday, start_time AS start, end_time AS end, title, category, class_id, teacher_id, capacity
     FROM templates ORDER BY weekday, start_time, title`
  ).all();
  return { rows: results, site_sync: await siteSync(env) };
}

async function validateTemplateRows(env, rows) {
  if (!Array.isArray(rows)) throw new HttpError(400, 'rows harus berupa daftar.');
  if (rows.length > 200) throw new HttpError(400, 'Terlalu banyak baris.');
  const { results: cls } = await env.DB.prepare('SELECT id, name, category, default_capacity FROM classes WHERE removed_at IS NULL').all();
  const { results: tch } = await env.DB.prepare('SELECT id FROM teachers WHERE removed_at IS NULL').all();
  const classes = Object.fromEntries(cls.map(c => [c.id, c])), teachers = new Set(tch.map(t => t.id));
  const seen = new Set();
  return rows.map((r, i) => {
    const at = `Baris ${i + 1}`;
    if (!r || typeof r !== 'object') throw new HttpError(400, `${at}: data tidak valid.`);
    const id = r.id === undefined || r.id === null ? null : int(r.id, `${at} id`, { min: 1, max: 1e9 });
    const wd = int(r.weekday, `${at} hari`, { min: 1, max: 7 });
    const start = str(r.start, `${at} jam mulai`, { min: 5, max: 5, pattern: TIME });
    const end = str(r.end, `${at} jam selesai`, { min: 5, max: 5, pattern: TIME });
    if (end <= start) throw new HttpError(400, `${at}: jam selesai harus setelah jam mulai.`);
    const classId = r.class_id ? str(r.class_id, `${at} kelas`, { min: 1, max: 80 }) : null;
    if (classId && !classes[classId]) throw new HttpError(400, `${at}: kelas tidak ditemukan.`);
    const title = r.title ? str(r.title, `${at} nama kelas`, { min: 1, max: 80 }) : classes[classId]?.name;
    if (!title) throw new HttpError(400, `${at}: pilih kelas.`);
    const category = oneOf(r.category || classes[classId]?.category, `${at} kategori`, CATEGORIES);
    const teacherId = r.teacher_id ? str(r.teacher_id, `${at} pengajar`, { min: 1, max: 60 }) : null;
    if (teacherId && !teachers.has(teacherId)) throw new HttpError(400, `${at}: pengajar tidak ditemukan.`);
    const capacity = r.capacity === undefined || r.capacity === null || r.capacity === ''
      ? (classes[classId]?.default_capacity || 11) : int(r.capacity, `${at} kuota`, { min: 1, max: 50 });
    const key = `${wd}|${start}|${title}`;
    if (seen.has(key)) throw new HttpError(400, `${at}: sesi yang sama sudah ada di hari & jam itu.`);
    seen.add(key);
    return { id, weekday: wd, start, end, title, category, class_id: classId, teacher_id: teacherId, capacity };
  });
}

// Replace the whole weekly template. Then, for dates from today on:
//  - sessions of removed rows go away if nobody is booked (otherwise they stay, unlinked, for the admin to handle)
//  - sessions of changed rows follow the new time/teacher/kuota, unless the admin changed that date by hand
//  - nothing new is put on the schedule: weeks are released by hand (releaseWeek)
export async function saveTemplates(env, body, email = null) {
  const rows = await validateTemplateRows(env, body.rows);
  const today = jakartaToday();
  const { results: existing } = await env.DB.prepare('SELECT id FROM templates').all();
  const keepIds = new Set(rows.filter(r => r.id).map(r => r.id));
  for (const r of rows) if (r.id && !existing.some(e => e.id === r.id)) throw new HttpError(400, `Baris dengan id ${r.id} tidak ditemukan.`);
  const removed = existing.map(e => e.id).filter(id => !keepIds.has(id));

  const db = env.DB, stmts = [];
  for (const id of removed) {
    stmts.push(db.prepare(
      `DELETE FROM sessions WHERE template_id = ?1 AND date >= ?2 AND overridden = 0
       AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.session_id = sessions.id AND b.status <> 'batal')`
    ).bind(id, today));
    stmts.push(db.prepare('DELETE FROM templates WHERE id = ?').bind(id));
  }
  for (const r of rows) {
    const vals = [r.weekday, r.start, r.end, r.title, r.category, r.class_id, r.teacher_id, r.capacity];
    if (r.id) {
      stmts.push(db.prepare(
        `UPDATE templates SET weekday = ?, start_time = ?, end_time = ?, title = ?, category = ?, class_id = ?, teacher_id = ?,
         capacity = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ?`
      ).bind(...vals, r.id));
    } else {
      stmts.push(db.prepare(
        'INSERT INTO templates (weekday, start_time, end_time, title, category, class_id, teacher_id, capacity) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(...vals));
    }
  }
  // released, untouched sessions follow their template row (a moved weekday drops the old date; releasing the week again adds the new one)
  stmts.push(db.prepare(
    `DELETE FROM sessions WHERE date >= ?1 AND overridden = 0 AND template_id IS NOT NULL
     AND (SELECT weekday FROM templates t WHERE t.id = sessions.template_id) <>
         (CAST(strftime('%w', date) AS INTEGER) + 6) % 7 + 1
     AND NOT EXISTS (SELECT 1 FROM bookings b WHERE b.session_id = sessions.id AND b.status <> 'batal')`
  ).bind(today));
  stmts.push(db.prepare(
    `UPDATE OR IGNORE sessions SET
       start_time = (SELECT start_time FROM templates t WHERE t.id = sessions.template_id),
       end_time   = (SELECT end_time   FROM templates t WHERE t.id = sessions.template_id),
       title      = (SELECT title      FROM templates t WHERE t.id = sessions.template_id),
       category   = (SELECT category   FROM templates t WHERE t.id = sessions.template_id),
       class_id   = (SELECT class_id   FROM templates t WHERE t.id = sessions.template_id),
       teacher_id = (SELECT teacher_id FROM templates t WHERE t.id = sessions.template_id),
       capacity   = (SELECT capacity   FROM templates t WHERE t.id = sessions.template_id),
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
     WHERE date >= ?1 AND overridden = 0 AND template_id IS NOT NULL
       AND (SELECT weekday FROM templates t WHERE t.id = sessions.template_id) = (CAST(strftime('%w', date) AS INTEGER) + 6) % 7 + 1`
  ).bind(today));
  await db.batch(stmts);
  await record(env.DB, email, 'templates.save', `menyimpan jadwal mingguan tetap (${rows.length} sesi rutin)`);
  return getTemplates(env);
}

// ---- releasing a week: the admin decides when a week goes on the schedule (the studio posts one week at a time).
// Makes the sessions of that week from the weekly template, for days from today on. Sessions that already exist are
// kept as they are, so pressing it again only adds what is missing (e.g. a row added to the template later).
// Fill a week: from the weekly pattern, from last week (copied a week on), or start empty. Only days from today on.
export async function fillWeek(env, body, email = null) {
  const startParam = typeof body.start === 'string' ? body.start : '';
  if (!isValidDate(startParam)) throw new HttpError(400, 'Pilih minggunya.');
  const start = mondayOf(startParam), end = addDays(start, 6), today = jakartaToday();
  if (end < today) throw new HttpError(400, 'Minggu itu sudah lewat.');
  const from = oneOf(body.from, 'Isi dari', ['template', 'last', 'copy', 'empty']);
  // copy: from any earlier week (source = its Monday); last = the week before
  const source = from === 'last' ? addDays(start, -7) : from === 'copy' ? (isValidDate(body.source || '') ? mondayOf(body.source) : null) : null;
  if (from === 'copy' && (!source || source >= start)) throw new HttpError(400, 'Pilih minggu yang mau disalin.');
  await ensureWeek(env, start);
  const before = await env.DB.prepare('SELECT count(*) AS n FROM sessions WHERE date BETWEEN ?1 AND ?2').bind(start, end).first();
  const first = start > today ? start : today;
  if (from === 'template') {
    await env.DB.batch(daysBetween(first, end).map(date => env.DB.prepare(
      `INSERT OR IGNORE INTO sessions (date, start_time, end_time, title, category, class_id, teacher_id, capacity, template_id)
       SELECT ?1, t.start_time, t.end_time, t.title, t.category, t.class_id, t.teacher_id, t.capacity, t.id
       FROM templates t
       WHERE t.weekday = ?2 AND NOT EXISTS (SELECT 1 FROM sessions s WHERE s.template_id = t.id AND s.date = ?1)`
    ).bind(date, weekday(date))));
  } else if (source) {
    const shift = `+${Math.round((Date.parse(start) - Date.parse(source)) / 864e5)} days`;
    await env.DB.prepare(
      `INSERT OR IGNORE INTO sessions (date, start_time, end_time, title, category, class_id, teacher_id, capacity, overridden)
       SELECT date(s.date, ?4), s.start_time, s.end_time, s.title, s.category, s.class_id, s.teacher_id, s.capacity, 1
       FROM sessions s WHERE s.date BETWEEN ?1 AND ?2 AND s.status = 'scheduled' AND date(s.date, ?4) >= ?3
         AND (s.class_id IS NULL OR s.class_id NOT IN (SELECT id FROM classes WHERE removed_at IS NOT NULL))`,
    ).bind(source, addDays(source, 6), first, shift).run();
  }
  const week = await getWeek(env, start);
  const created = week.days.reduce((n, d) => n + d.sessions.length, 0) - before.n;
  const how = from === 'template' ? 'dari jadwal rutin' : source ? `dari minggu ${weekLabel(source)}` : 'kosong';
  await record(env.DB, email, 'week.fill', `menyiapkan minggu ${weekLabel(start)} ${how}${created > 0 ? ` (${created} sesi)` : ''}`);
  return { created, ...week };
}
// the old "Rilis minggu" button: fill from the pattern
export const releaseWeek = (env, body, email) => fillWeek(env, { ...body, from: 'template' }, email);

// "Rilis ke website" / "Tarik dari website"
export async function publishWeek(env, body, email = null) {
  const startParam = typeof body.start === 'string' ? body.start : '';
  if (!isValidDate(startParam)) throw new HttpError(400, 'Pilih minggunya.');
  const start = mondayOf(startParam), on = bool01(body.published, 'Rilis');
  if (on) {
    const n = await env.DB.prepare(`SELECT count(*) AS n FROM sessions WHERE date BETWEEN ?1 AND ?2 AND status = 'scheduled'`).bind(start, addDays(start, 6)).first();
    if (!n.n) throw new HttpError(400, 'Minggu ini belum punya sesi. Tambah sesi dulu, lalu rilis.');
  }
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO weeks (start, published, published_at, published_by, updated_at) VALUES (?1, ?2, ?3, ?4, ?3)
      ON CONFLICT(start) DO UPDATE SET published = excluded.published, published_at = excluded.published_at, published_by = excluded.published_by, updated_at = excluded.updated_at`)
      .bind(start, on, new Date().toISOString(), email),
    entry(env.DB, email, 'week.publish', on ? `merilis jadwal ${weekLabel(start)} ke website` : `menarik jadwal ${weekLabel(start)} dari website (jadi draf)`),
  ]);
  return getWeek(env, start);
}

// one session on a date: class (gives the name, category and kuota unless set), times, teacher
async function sessionFields(env, body, { partial }) {
  const out = {};
  if (!partial || 'class_id' in body) {
    const c = await env.DB.prepare('SELECT id, name, category, default_capacity FROM classes WHERE id = ? AND removed_at IS NULL').bind(str(body.class_id ?? '', 'Kelas', { min: 1, max: 80 })).first();
    if (!c) throw new HttpError(400, 'Kelas tidak ditemukan.');
    out.class_id = c.id; out._class = c;
  }
  if (!partial || 'start' in body) out.start_time = str(body.start ?? '', 'Jam mulai', { min: 5, max: 5, pattern: TIME });
  // the end time may be left empty (stored as '') when it is not known yet
  if (!partial || 'end' in body) {
    const end = String(body.end ?? '').trim();
    out.end_time = end ? str(end, 'Jam selesai', { min: 5, max: 5, pattern: TIME }) : '';
  }
  if ('title' in body && body.title) out.title = str(body.title, 'Nama di jadwal', { min: 1, max: 80 });
  if ('category' in body && body.category) out.category = oneOf(body.category, 'Kategori', CATEGORIES);
  if ('capacity' in body && body.capacity !== '' && body.capacity != null) out.capacity = int(body.capacity, 'Kuota', { min: 1, max: 50 });
  if ('teacher_id' in body) {
    if (!body.teacher_id) out.teacher_id = null;
    else {
      const t = await env.DB.prepare('SELECT id FROM teachers WHERE id = ? AND removed_at IS NULL').bind(str(body.teacher_id, 'Pengajar', { min: 1, max: 60 })).first();
      if (!t) throw new HttpError(400, 'Pengajar tidak ditemukan.');
      out.teacher_id = t.id;
    }
  }
  return out;
}
const taken = err => /UNIQUE/i.test(String(err?.message || err));

export async function createSession(env, body, email = null) {
  const date = typeof body.date === 'string' ? body.date : '';
  if (!isValidDate(date)) throw new HttpError(400, 'Tanggal tidak valid.');
  if (date < jakartaToday()) throw new HttpError(400, 'Tanggal itu sudah lewat.');
  const f = await sessionFields(env, body, { partial: false });
  if (f.end_time && f.end_time <= f.start_time) throw new HttpError(400, 'Jam selesai harus setelah jam mulai.');
  const title = f.title || f._class.name, category = f.category || f._class.category, capacity = f.capacity || f._class.default_capacity || 11;
  const start = mondayOf(date);
  await ensureWeek(env, start);
  try {
    await env.DB.batch([
      env.DB.prepare(`INSERT INTO sessions (date, start_time, end_time, title, category, class_id, teacher_id, capacity, overridden)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`).bind(date, f.start_time, f.end_time, title, category, f.class_id, f.teacher_id ?? null, capacity),
      entry(env.DB, email, 'session.add', `menambah sesi ${title} — ${shortDate(date)} ${f.start_time}`),
    ]);
  } catch (err) {
    if (taken(err)) throw new HttpError(400, `Sudah ada ${title} jam ${f.start_time} di tanggal itu.`);
    throw err;
  }
  return getWeek(env, start);
}

// Hapus: only a session nobody was written down for (otherwise cancel it, so its names stay on record)
export async function deleteSession(env, id, email = null) {
  const s = await env.DB.prepare('SELECT title, date, start_time, (SELECT count(*) FROM bookings b WHERE b.session_id = sessions.id) AS n FROM sessions WHERE id = ?').bind(id).first();
  if (!s) throw new HttpError(404, 'Sesi tidak ditemukan.');
  if (s.n) throw new HttpError(409, `Sesi ini sudah punya ${s.n} nama, jadi tidak bisa dihapus. Batalkan sesinya saja — catatannya tetap tersimpan.`);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(id),
    entry(env.DB, email, 'session.delete', `menghapus sesi ${s.title} — ${shortDate(s.date)} ${s.start_time}`),
  ]);
  return getWeek(env, mondayOf(s.date));
}

// =========================================================== admin: dropdown options
export async function getOptions(env) {
  const [{ results: teachers }, { results: classes }] = await Promise.all([
    env.DB.prepare('SELECT id, name, call_name, visible FROM teachers WHERE removed_at IS NULL ORDER BY sort, name').all(),
    env.DB.prepare('SELECT id, name, category, default_capacity, visible FROM classes WHERE removed_at IS NULL ORDER BY sort, name').all(),
  ]);
  return {
    teachers: teachers.map(t => ({ id: t.id, name: t.call_name || t.name, full_name: t.name, visible: !!t.visible })),
    classes: classes.map(c => ({ ...c, visible: !!c.visible })),
    categories: CATEGORIES,
    booking_statuses: BOOKING_STATUSES,
  };
}

// =========================================================== public: the website's schedule
// First name + initial, only for people who agreed (show_name). Phone numbers are never part of this.
const publicName = name => {
  const parts = String(name).trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0];
};

// =========================================================== the website's schedule (site Worker)
// Once site_schedule_sync is off, the website shows the sessions released here instead of its own schedule-data.js:
// from today on, cancelled ones left out, in the shape schedule-data.js uses (window.PoisedReleases, one entry per
// week). Spots come from the names written down (Ditahan + Lunas); the waitlist is a count only — no names leave the
// dashboard. null while the site still runs on its own file.
const BLN_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export async function siteReleases(db) {
  const sync = await db.prepare(`SELECT value FROM settings WHERE key = 'site_schedule_sync'`).first();
  if (sync?.value === 'true') return null;
  const { results } = await db.prepare(
    `SELECT ${SESSION_COLUMNS} ${SESSION_FROM}
     WHERE s.date >= ?1 AND s.status = 'scheduled' AND ${ON_WEBSITE}
     GROUP BY s.id ORDER BY s.date, s.start_time, s.title`,
  ).bind(jakartaToday()).all();
  const weeks = [];
  for (const r of results) {
    const mon = mondayOf(r.date);
    let w = weeks[weeks.length - 1];
    if (!w || w.mon !== mon) {
      const sun = addDays(mon, 6), m1 = BLN_EN[Number(mon.slice(5, 7)) - 1], m2 = BLN_EN[Number(sun.slice(5, 7)) - 1];
      weeks.push(w = { mon, week: `${Number(mon.slice(8))}${m1 === m2 ? '' : ` ${m1}`} – ${Number(sun.slice(8))} ${m2} ${sun.slice(0, 4)}`, days: [] });
    }
    let d = w.days[w.days.length - 1];
    if (!d || d[0] !== r.date) w.days.push(d = [r.date, []]);
    d[1].push([r.start_time, r.end_time, r.title, r.teacher_call || r.teacher_name || '', r.category, r.capacity, r.filled, [], r.waitlist]);
  }
  return weeks.map(({ week, days }) => ({ week, days }));
}

export async function getPublicSchedule(env, fromParam, toParam) {
  const today = jakartaToday();
  const from = fromParam && isValidDate(fromParam) ? fromParam : today;
  let to = toParam && isValidDate(toParam) ? toParam : addDays(from, 13);
  if (to < from) throw new HttpError(400, 'Tanggal akhir sebelum tanggal awal.');
  if (to > addDays(from, 41)) to = addDays(from, 41);

  const { results } = await env.DB.prepare(
    `SELECT ${SESSION_COLUMNS} ${SESSION_FROM}
     WHERE s.date BETWEEN ?1 AND ?2 AND s.status = 'scheduled' AND ${ON_WEBSITE}
     GROUP BY s.id ORDER BY s.date, s.start_time, s.title`
  ).bind(from, to).all();
  const ids = results.map(r => r.id);
  const names = {};
  if (ids.length) {
    const { results: wl } = await env.DB.prepare(
      `SELECT session_id, name FROM bookings
       WHERE status = 'waitlist' AND show_name = 1 AND session_id IN (SELECT id FROM sessions WHERE date BETWEEN ?1 AND ?2)
       ORDER BY created_at, id`
    ).bind(from, to).all();
    for (const w of wl) (names[w.session_id] ||= []).push(publicName(w.name));
  }
  const days = [];
  for (const r of results) {
    let day = days[days.length - 1];
    if (!day || day.date !== r.date) days.push(day = { date: r.date, sessions: [] });
    day.sessions.push({
      start: r.start_time, end: r.end_time, title: r.title, category: r.category, class_id: r.class_id,
      teacher: r.teacher_call || r.teacher_name || null, capacity: r.capacity, booked: r.filled,
      spots_left: Math.max(0, r.capacity - r.filled), full: r.filled >= r.capacity,
      waitlist_count: r.waitlist, waitlist: names[r.id] || [],
    });
  }
  return { from, to, today, days };
}
