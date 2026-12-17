// Menu Paket: class credits bought over WhatsApp and written down by an admin. Nothing about what is left is stored —
// it is counted from the bookings that use the package (see migrations/0009_packages.sql for the rules).
import { HttpError, json, str, int, isValidDate } from './http.js';
import { jakartaToday, addDays } from './dates.js';
import { entry } from './activity.js';
import { packageTypes } from './site-content.js';

const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const shortDate = d => `${Number(d.slice(8))} ${BLN[Number(d.slice(5, 7)) - 1]}`;
const PHONE = /^[+0-9 ()-]*$/;
const now = () => new Date().toISOString();

// 0812-3456-789, +62 812 3456 789, 62812… → 628123456789: the key to find the same person again
export function waKey(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('0')) d = `62${d.slice(1)}`;
  else if (d.startsWith('8')) d = `62${d}`;
  return d;
}

export const STATE_LABEL = { belum: 'Belum dipakai', aktif: 'Aktif', habis: 'Habis', kedaluwarsa: 'Kedaluwarsa', batal: 'Dibatalkan' };
// a seat in a session that still runs: a cancelled session gives the credit back on its own
const counted = u => (u.status === 'ditahan' || u.status === 'lunas') && u.session_status !== 'cancelled';

// p: a packages row; uses: its bookings joined with their session ({ id, status, credit_back, attended, date, … })
export function shape(p, uses = [], today = jakartaToday()) {
  const live = uses.filter(counted);
  const used = p.cleared_used + live.filter(u => !u.credit_back).length;
  const dates = live.map(u => u.date).sort();
  const first = [p.cleared_first, dates[0]].filter(Boolean).sort()[0] || null;
  const last = dates[dates.length - 1] || p.cleared_first || null;
  const expires = p.expires_on || (first ? addDays(first, p.valid_days - 1) : null);
  const left = p.credits - used;
  const state = p.status === 'void' ? 'batal' : left <= 0 ? 'habis' : expires && today > expires ? 'kedaluwarsa' : !first ? 'belum' : 'aktif';
  return {
    id: p.id, name: p.name, phone: p.phone, wa: p.wa, kind: p.kind, label: p.label, price: p.price,
    credits: p.credits, valid_days: p.valid_days, paid_on: p.paid_on, note: p.note, status: p.status,
    expires_manual: !!p.expires_on, used, left, first, last, expires, state, state_label: STATE_LABEL[state],
    proof_at: p.proof_at || null, proof_by: p.proof_by || null,
    created_at: p.created_at, created_by: p.created_by, updated_by: p.updated_by,
  };
}

// Why this package cannot pay for a seat in this session (null = it can). s: { date, category }.
export function cannotUse(pk, s) {
  if (pk.status === 'void') return 'Paket ini sudah dibatalkan.';
  if (pk.kind === 'express' && s.category !== 'Express') return 'Kredit Express hanya untuk kelas Express.';
  if (pk.left <= 0) return `Sisa sesi paket ini sudah habis (${pk.used}/${pk.credits} terpakai).`;
  if (pk.expires && s.date > pk.expires) return `Sesi ini lewat masa berlaku paket (s/d ${shortDate(pk.expires)}).`;
  // booked before the first session it was used for: the package would start earlier and end sooner
  if (!pk.expires_manual && pk.first && s.date < pk.first && pk.last && pk.last > addDays(s.date, pk.valid_days - 1))
    return 'Sesi ini terlalu awal: sesi lain di paket ini jadi lewat masa berlaku.';
  return null;
}

// ---- reading
const PKG_COLS = `p.*, pp.uploaded_at AS proof_at, pp.uploaded_by AS proof_by`;
const USE_COLS = `b.package_id, b.id, b.name, b.status, b.credit_back, b.attended, b.session_id,
  s.date, s.start_time, s.title, s.category, s.status AS session_status`;

async function usesFor(db, where, binds) {
  const { results } = await db.prepare(
    `SELECT ${USE_COLS} FROM bookings b JOIN sessions s ON s.id = b.session_id WHERE ${where} ORDER BY s.date, s.start_time`,
  ).bind(...binds).all();
  const by = new Map();
  for (const u of results) by.set(u.package_id, [...(by.get(u.package_id) || []), u]);
  return by;
}

export async function packagesWhere(db, where = '1', binds = []) {
  const { results } = await db.prepare(
    `SELECT ${PKG_COLS} FROM packages p LEFT JOIN package_proofs pp ON pp.package_id = p.id WHERE ${where} ORDER BY p.created_at DESC, p.id DESC`,
  ).bind(...binds).all();
  if (!results.length) return [];
  const ids = results.map(p => p.id);
  const uses = await usesFor(db, `b.package_id IN (${ids.map(() => '?').join(',')})`, ids);
  const today = jakartaToday();
  return results.map(p => shape(p, uses.get(p.id) || [], today));
}

async function one(db, id) {
  const [pk] = await packagesWhere(db, 'p.id = ?', [id]);
  if (!pk) throw new HttpError(404, 'Paket tidak ditemukan.');
  return pk;
}

async function savedPricing(db) {
  const row = await db.prepare(`SELECT value FROM content WHERE key = 'pricing.packages'`).first();
  try { return row ? JSON.parse(row.value) : null; } catch { return null; }
}
export async function types(db) { return packageTypes(await savedPricing(db)); }

// GET /api/admin/packages
export async function listPackages(env) {
  const [items, t] = await Promise.all([packagesWhere(env.DB), types(env.DB)]);
  return { items, types: t, today: jakartaToday() };
}

// GET /api/admin/packages/:id — the package, and every session it was used for
export async function getPackage(env, id) {
  const pk = await one(env.DB, id);
  const uses = (await usesFor(env.DB, 'b.package_id = ?', [id])).get(id) || [];
  return { package: pk, uses, types: await types(env.DB), today: jakartaToday() };
}

// GET /api/admin/packages/lookup?phone=&session= — the packages of this number, and whether each can pay for the session
export async function lookup(env, url) {
  const wa = waKey(url.searchParams.get('phone'));
  if (wa.length < 9) return { items: [], source: null };
  const sid = url.searchParams.get('session');
  const s = sid ? await env.DB.prepare('SELECT date, category FROM sessions WHERE id = ?').bind(int(sid, 'Sesi', { min: 1, max: 1e12 })).first() : null;
  const member = await env.DB.prepare('SELECT source, trial_at FROM members WHERE wa = ?').bind(wa).first();
  const items = (await packagesWhere(env.DB, 'p.wa = ?', [wa]))
    .filter(p => p.state !== 'batal')
    .map(p => ({ ...p, why: s ? cannotUse(p, s) : null }))
    .sort((a, b) => (!!a.why - !!b.why) || String(a.expires || '9999').localeCompare(String(b.expires || '9999')));
  return { items, source: member?.source || null, trial_at: member?.trial_at || null };   // + what is remembered for this number
}

// For Detail sesi: the package of each name that uses one, and for the others an active package that could pay.
export async function sessionPackages(db, session, bookings) {
  const was = [...new Set(bookings.map(b => waKey(b.phone)).filter(w => w.length >= 9))];
  const ids = [...new Set(bookings.map(b => b.package_id).filter(Boolean))];
  const where = [], binds = [];
  if (was.length) { where.push(`p.wa IN (${was.map(() => '?').join(',')})`); binds.push(...was); }
  if (ids.length) { where.push(`p.id IN (${ids.map(() => '?').join(',')})`); binds.push(...ids); }
  if (!where.length) return { byId: new Map(), byWa: new Map() };
  const all = await packagesWhere(db, where.join(' OR '), binds);
  const byId = new Map(all.map(p => [p.id, p]));
  const byWa = new Map();
  for (const p of all) if (!cannotUse(p, session)) byWa.set(p.wa, [...(byWa.get(p.wa) || []), p]);
  return { byId, byWa };
}
export const brief = p => p && ({ id: p.id, label: p.label, kind: p.kind, credits: p.credits, used: p.used, left: p.left, expires: p.expires, state: p.state });

// ---- writing
function fields(body, { partial }) {
  const out = {};
  if (!partial || 'name' in body) out.name = str(body.name, 'Nama', { min: 1, max: 80 });
  if (!partial || 'phone' in body) {
    out.phone = str(body.phone ?? '', 'No. WhatsApp', { min: 1, max: 30, pattern: PHONE });
    out.wa = waKey(out.phone);
    if (out.wa.length < 9 || out.wa.length > 15) throw new HttpError(400, 'No. WhatsApp tidak valid.');
  }
  if (!partial || 'paid_on' in body) {
    out.paid_on = body.paid_on || jakartaToday();
    if (!isValidDate(out.paid_on)) throw new HttpError(400, 'Tanggal bayar tidak valid.');
    if (out.paid_on > addDays(jakartaToday(), 1)) throw new HttpError(400, 'Tanggal bayar tidak boleh di masa depan.');
  }
  if ('note' in body) out.note = str(body.note ?? '', 'Catatan', { max: 300 });
  if ('credits' in body) out.credits = int(body.credits, 'Jumlah sesi', { min: 1, max: 100 });
  if ('valid_days' in body) out.valid_days = int(body.valid_days, 'Masa berlaku (hari)', { min: 1, max: 365 });
  if ('expires_on' in body) {
    out.expires_on = body.expires_on || null;
    if (out.expires_on && !isValidDate(out.expires_on)) throw new HttpError(400, 'Tanggal berlaku tidak valid.');
  }
  if ('status' in body) {
    if (!['active', 'void'].includes(body.status)) throw new HttpError(400, 'Status paket tidak valid.');
    out.status = body.status;
  }
  return out;
}

// POST /api/admin/packages { name, phone, type: 'regular:2', paid_on, note }
export async function createPackage(env, body, email) {
  const f = fields(body, { partial: false });
  const t = (await types(env.DB)).find(x => x.id === body.type);
  if (!t) throw new HttpError(400, 'Pilih jenis paket.');
  const res = await env.DB.prepare(
    `INSERT INTO packages (name, phone, wa, kind, label, price, credits, valid_days, paid_on, note, created_by, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
  ).bind(f.name, f.phone, f.wa, t.kind, t.label, t.price, t.credits, t.days, f.paid_on, f.note || '', email, email).first();
  await entry(env.DB, email, 'package.add', `mencatat paket ${t.label} untuk ${f.name} (bayar ${shortDate(f.paid_on)})`, { package_id: res.id }).run();
  return getPackage(env, res.id);
}

// PATCH /api/admin/packages/:id
export async function updatePackage(env, id, body, email) {
  const f = fields(body, { partial: true });
  const keys = Object.keys(f);
  if (!keys.length) throw new HttpError(400, 'Tidak ada perubahan.');
  const old = await one(env.DB, id);
  const said = [];
  if ('name' in f && f.name !== old.name) said.push(`mengganti nama ${old.name} → ${f.name}`);
  if ('phone' in f && f.wa !== old.wa) said.push('mengubah nomor WhatsApp');
  if ('paid_on' in f && f.paid_on !== old.paid_on) said.push(`tanggal bayar ${shortDate(old.paid_on)} → ${shortDate(f.paid_on)}`);
  if ('credits' in f && f.credits !== old.credits) said.push(`jumlah sesi ${old.credits} → ${f.credits}`);
  if ('valid_days' in f && f.valid_days !== old.valid_days) said.push(`masa berlaku ${old.valid_days} → ${f.valid_days} hari`);
  if ('expires_on' in f && (f.expires_on || null) !== (old.expires_manual ? old.expires : null))
    said.push(f.expires_on ? `berlaku s/d diatur ke ${shortDate(f.expires_on)}` : 'berlaku s/d dihitung otomatis lagi');
  if ('note' in f && f.note !== old.note) said.push('mengubah catatan');
  if ('status' in f && f.status !== old.status) said.push(f.status === 'void' ? 'membatalkan paket' : 'mengaktifkan lagi paket');
  await env.DB.batch([
    env.DB.prepare(`UPDATE packages SET ${keys.map(k => `${k} = ?`).join(', ')}, updated_by = ?, updated_at = ? WHERE id = ?`)
      .bind(...keys.map(k => f[k]), email, now(), id),
    ...(said.length ? [entry(env.DB, email, 'package.update', `paket ${old.label} ${old.name}: ${said.join('; ')}`, { package_id: id })] : []),
  ]);
  return getPackage(env, id);
}

// ---- bukti transfer per package (private)
const TYPES = { 'image/webp': 1, 'image/jpeg': 1, 'image/png': 1 };
const toBase64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
const fromBase64 = b64 => { const s = atob(b64), out = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i); return out; };

export async function uploadPackageProof(request, env, id, email) {
  const pk = await one(env.DB, id);
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!TYPES[type]) throw new HttpError(415, 'Bukti transfer harus foto JPG, PNG atau WebP.');
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length) throw new HttpError(400, 'Fotonya kosong.');
  if (bytes.length > 1_400_000) throw new HttpError(413, 'Foto terlalu besar. Coba foto lain.');
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO package_proofs (package_id, type, data, size, uploaded_at, uploaded_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(package_id) DO UPDATE SET type = excluded.type, data = excluded.data, size = excluded.size,
         uploaded_at = excluded.uploaded_at, uploaded_by = excluded.uploaded_by`,
    ).bind(id, type, toBase64(bytes), bytes.length, now(), email),
    entry(env.DB, email, 'package.proof', `${pk.proof_at ? 'mengganti' : 'mengunggah'} bukti transfer paket ${pk.label} ${pk.name}`, { package_id: id }),
  ]);
  return getPackage(env, id);
}

export async function servePackageProof(env, id) {
  const row = await env.DB.prepare('SELECT type, data FROM package_proofs WHERE package_id = ?').bind(id).first();
  if (!row) return json({ error: 'Belum ada bukti transfer.' }, { status: 404 });
  return new Response(fromBase64(row.data), {
    headers: { 'content-type': row.type, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff',
      'content-disposition': `inline; filename="bukti-paket-${id}.${row.type.split('/')[1].replace('jpeg', 'jpg')}"` },
  });
}

export async function deletePackageProof(env, id, email) {
  const pk = await one(env.DB, id);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM package_proofs WHERE package_id = ?').bind(id),
    entry(env.DB, email, 'package.proof', `menghapus bukti transfer paket ${pk.label} ${pk.name}`, { package_id: id }),
  ]);
  return getPackage(env, id);
}

