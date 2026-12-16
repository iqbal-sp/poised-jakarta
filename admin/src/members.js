// Menu Member: everyone who was ever written down for a session, one row per person (found by WhatsApp number).
// Who they are and how often they came is counted from the bookings; members keeps what belongs to the person:
// Asal, the free trial (so it is not given twice) and a note.
import { HttpError, str, isValidDate } from './http.js';
import { jakartaToday } from './dates.js';
import { entry } from './activity.js';
import { waKey, packagesWhere } from './packages.js';

const SOURCES = ['CP', 'INV', 'Internal'];
const now = () => new Date().toISOString();

async function everyone(db) {
  const [{ results: rows }, { results: saved }, pkgs] = await Promise.all([
    db.prepare(`SELECT b.id, b.session_id, b.name, b.phone, b.status, b.attended, b.source, b.created_at, s.date, s.start_time, s.title, s.status AS session_status
                FROM bookings b JOIN sessions s ON s.id = b.session_id ORDER BY s.date, s.start_time, b.id`).all(),
    db.prepare('SELECT wa, source, trial_at, trial_by, note FROM members').all(),
    packagesWhere(db),
  ]);
  const today = jakartaToday();
  const byWa = new Map();
  for (const r of rows) {
    const wa = waKey(r.phone);
    if (wa.length < 9) continue;                         // no usable number: cannot be told apart from others
    let m = byWa.get(wa);
    if (!m) byWa.set(wa, m = { wa, name: r.name, phone: r.phone, source: null, visits: 0, no_shows: 0, upcoming: 0, cancelled: 0, waitlist: 0,
      first: null, last: null, next: null, bookings: [] });
    m.name = r.name; m.phone = r.phone;                  // the latest spelling wins
    if (r.source) m.source = r.source;
    const seat = (r.status === 'ditahan' || r.status === 'lunas') && r.session_status !== 'cancelled';
    if (seat && r.date < today) {
      if (r.attended === 'tidak') m.no_shows++; else m.visits++;
      m.first ||= r.date; m.last = r.date;
    } else if (seat) { m.upcoming++; m.next ||= r.date; }
    else if (r.status === 'batal') m.cancelled++;
    else if (r.status === 'waitlist') m.waitlist++;
    m.bookings.push(r);
  }
  const extra = new Map(saved.map(x => [x.wa, x]));
  const live = new Map();
  for (const p of pkgs) if (p.state === 'aktif' || p.state === 'belum') live.set(p.wa, [...(live.get(p.wa) || []), p]);
  return [...byWa.values()].map(m => {
    const x = extra.get(m.wa) || {};
    return { ...m, source: x.source || m.source, trial_at: x.trial_at || null, trial_by: x.trial_by || null, note: x.note || '',
      packages: (live.get(m.wa) || []).map(p => ({ id: p.id, label: p.label, left: p.left, credits: p.credits, expires: p.expires })) };
  });
}

// GET /api/admin/members — the list (no booking history; that is in one member)
export async function listMembers(env) {
  const all = await everyone(env.DB);
  return { today: jakartaToday(), items: all.map(({ bookings, ...m }) => ({ ...m, total: bookings.length })) };
}

// GET /api/admin/members/:wa — one person with every session they were written down for, newest first
export async function getMember(env, wa) {
  const m = (await everyone(env.DB)).find(x => x.wa === wa);
  if (!m) throw new HttpError(404, 'Member tidak ditemukan.');
  return { today: jakartaToday(), member: { ...m, bookings: m.bookings.slice().reverse() } };
}

// PATCH /api/admin/members/:wa { trial_at: 'YYYY-MM-DD' | null, source?, note? }
export async function updateMember(env, wa, body, email) {
  if (!/^\d{9,15}$/.test(wa)) throw new HttpError(400, 'Nomor tidak valid.');
  const { member: m } = await getMember(env, wa);
  const sets = {}, said = [];
  if ('trial_at' in body) {
    const v = body.trial_at || null;
    if (v && !isValidDate(v)) throw new HttpError(400, 'Tanggal free trial tidak valid.');
    sets.trial_at = v; sets.trial_by = v ? email : null;
    said.push(v ? `menandai ${m.name} sudah free trial (${v})` : `menghapus tanda free trial ${m.name}`);
  }
  if ('source' in body) {
    if (body.source !== null && !SOURCES.includes(body.source)) throw new HttpError(400, 'Asal harus CP, INV atau Internal.');
    sets.source = body.source; said.push(`mengubah asal ${m.name}: ${m.source || '—'} → ${body.source || '—'}`);
  }
  if ('note' in body) { sets.note = str(body.note ?? '', 'Catatan', { max: 300 }); said.push(`mengubah catatan ${m.name}`); }
  const keys = Object.keys(sets);
  if (!keys.length) throw new HttpError(400, 'Tidak ada perubahan.');
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO members (wa, ${keys.join(', ')}, updated_at, updated_by) VALUES (?, ${keys.map(() => '?').join(', ')}, ?, ?)
      ON CONFLICT(wa) DO UPDATE SET ${keys.map(k => `${k} = excluded.${k}`).join(', ')}, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
      .bind(wa, ...keys.map(k => sets[k]), now(), email),
    entry(env.DB, email, 'member.update', said.join('; ')),
  ]);
  return getMember(env, wa);
}
