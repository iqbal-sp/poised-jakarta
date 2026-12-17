// Payment proofs (bukti transfer), the Excel export, and clearing old data — so the records live in a file the studio
// keeps, and the database stays small.
import { HttpError, json, isValidDate } from './http.js';
import { jakartaToday, addDays } from './dates.js';
import { getSession } from './schedule.js';
import { entry, record } from './activity.js';
import { packagesWhere } from './packages.js';
import { listMembers } from './members.js';

const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const shortDate = d => `${Number(d.slice(8))} ${BLN[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

const TYPES = { 'image/webp': 1, 'image/jpeg': 1, 'image/png': 1 };
const MAX_BYTES = 1_400_000;
const KEEP_DAYS = 28;                 // the last 4 weeks can never be cleared
const now = () => new Date().toISOString();

function toBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromBase64(b64) {
  const s = atob(b64), out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function bookingOf(db, bookingId) {
  const row = await db.prepare(
    `SELECT b.session_id, b.name, s.title, s.date, s.start_time, (SELECT count(*) FROM booking_proofs p WHERE p.booking_id = b.id) AS has_proof
     FROM bookings b JOIN sessions s ON s.id = b.session_id WHERE b.id = ?`).bind(bookingId).first();
  if (!row) throw new HttpError(404, 'Nama tidak ditemukan.');
  return row;
}
const ctx = b => ` — ${b.title}, ${shortDate(b.date).replace(/ \d{4}$/, '')} ${b.start_time}`;

// ---------------- bukti transfer
export async function uploadProof(request, env, bookingId, email) {
  const b = await bookingOf(env.DB, bookingId), sessionId = b.session_id;
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!TYPES[type]) throw new HttpError(415, 'Bukti transfer harus foto JPG, PNG atau WebP.');
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length) throw new HttpError(400, 'Fotonya kosong.');
  if (bytes.length > MAX_BYTES) throw new HttpError(413, 'Foto terlalu besar. Coba foto lain.');
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO booking_proofs (booking_id, type, data, size, uploaded_at, uploaded_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT(booking_id) DO UPDATE SET type = excluded.type, data = excluded.data, size = excluded.size,
         uploaded_at = excluded.uploaded_at, uploaded_by = excluded.uploaded_by`,
    ).bind(bookingId, type, toBase64(bytes), bytes.length, now(), email),
    entry(env.DB, email, 'proof.upload', `${b.has_proof ? 'mengganti' : 'mengunggah'} bukti transfer ${b.name}${ctx(b)}`, { session_id: sessionId, booking_id: bookingId }),
  ]);
  return getSession(env, sessionId);
}

// Admins only (the route is under /api/admin): never cached anywhere but the admin's own browser session.
export async function serveProof(env, bookingId) {
  const row = await env.DB.prepare('SELECT type, data, uploaded_at, uploaded_by FROM booking_proofs WHERE booking_id = ?').bind(bookingId).first();
  if (!row) return json({ error: 'Belum ada bukti transfer.' }, { status: 404 });
  return new Response(fromBase64(row.data), {
    headers: { 'content-type': row.type, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff',
      'content-disposition': `inline; filename="bukti-transfer-${bookingId}.${row.type.split('/')[1].replace('jpeg', 'jpg')}"` },
  });
}

export async function deleteProof(env, bookingId, email) {
  const b = await bookingOf(env.DB, bookingId);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM booking_proofs WHERE booking_id = ?').bind(bookingId),
    entry(env.DB, email, 'proof.delete', `menghapus bukti transfer ${b.name}${ctx(b)}`, { session_id: b.session_id, booking_id: bookingId }),
  ]);
  return getSession(env, b.session_id);
}

// ---------------- data: what's stored, the Excel file, clearing old months
export async function dataStats(env, before) {
  const db = env.DB;
  const cut = before && isValidDate(before) ? before : null;
  const [all, proofs, old, size] = await db.batch([
    db.prepare('SELECT count(*) AS sessions, min(date) AS first, max(date) AS last, (SELECT count(*) FROM bookings) AS bookings FROM sessions'),
    db.prepare(`SELECT (SELECT count(*) FROM booking_proofs) + (SELECT count(*) FROM package_proofs) AS n,
        (SELECT COALESCE(sum(size), 0) FROM booking_proofs) + (SELECT COALESCE(sum(size), 0) FROM package_proofs) AS bytes`),
    db.prepare(`SELECT count(*) AS sessions,
        (SELECT count(*) FROM bookings b JOIN sessions s ON s.id = b.session_id WHERE s.date < ?1) AS bookings,
        (SELECT count(*) FROM booking_proofs p JOIN bookings b ON b.id = p.booking_id JOIN sessions s ON s.id = b.session_id WHERE s.date < ?1) AS proofs,
        (SELECT COALESCE(sum(p.size), 0) FROM booking_proofs p JOIN bookings b ON b.id = p.booking_id JOIN sessions s ON s.id = b.session_id WHERE s.date < ?1) AS proof_bytes
      FROM sessions WHERE date < ?1`).bind(cut || '0000-00-00'),
    db.prepare('SELECT 1'),
  ]);
  return {
    today: jakartaToday(),
    latest_allowed: addDays(jakartaToday(), -KEEP_DAYS),
    sessions: all.results[0].sessions, bookings: all.results[0].bookings,
    first_date: all.results[0].first, last_date: all.results[0].last,
    proofs: proofs.results[0].n, proof_bytes: proofs.results[0].bytes,
    db_bytes: size.meta?.size_after ?? null,
    before: cut, old: cut ? old.results[0] : null,
  };
}

export async function clearOld(env, body, email) {
  const before = body?.before;
  if (!isValidDate(before || '')) throw new HttpError(400, 'Tanggal tidak valid.');
  const limit = addDays(jakartaToday(), -KEEP_DAYS);
  if (before > limit) throw new HttpError(400, 'Data 4 minggu terakhir tidak bisa dihapus.');
  const db = env.DB;
  const old = 'SELECT id FROM sessions WHERE date < ?1';
  // Paket: packages that are over before that date go too (with their bukti transfer); the others keep how many
  // credits the removed sessions used, so what is left stays right
  const gone = (await packagesWhere(db)).filter(p =>
    (p.expires && p.expires < before) || ((p.state === 'habis' || p.state === 'batal') && (p.last || p.paid_on) < before)).map(p => p.id);
  const inGone = gone.length ? gone.join(',') : '0';
  const oldUse = `FROM bookings b JOIN sessions s ON s.id = b.session_id WHERE b.package_id = packages.id AND s.date < ?1 AND b.status IN ('ditahan', 'lunas') AND s.status = 'scheduled'`;
  const pk = await db.batch([
    db.prepare(`UPDATE packages SET cleared_used = cleared_used + (SELECT count(*) ${oldUse} AND b.credit_back = 0),
        cleared_first = COALESCE(cleared_first, (SELECT min(s.date) ${oldUse}))
      WHERE id NOT IN (${inGone}) AND id IN (SELECT b.package_id FROM bookings b JOIN sessions s ON s.id = b.session_id WHERE s.date < ?1)`).bind(before),
    db.prepare(`UPDATE bookings SET package_id = NULL WHERE package_id IN (${inGone})`),
    db.prepare(`DELETE FROM package_proofs WHERE package_id IN (${inGone})`),
    db.prepare(`DELETE FROM packages WHERE id IN (${inGone})`),
  ]);
  const res = await db.batch([
    db.prepare(`DELETE FROM booking_proofs WHERE booking_id IN (SELECT id FROM bookings WHERE session_id IN (${old}))`).bind(before),
    db.prepare(`DELETE FROM bookings WHERE session_id IN (${old})`).bind(before),
    db.prepare('DELETE FROM sessions WHERE date < ?1').bind(before),
    db.prepare('DELETE FROM activity WHERE at < ?1').bind(`${before}T00:00:00Z`),           // the log of those months goes too
  ]);
  const deleted = { proofs: res[0].meta.changes + pk[2].meta.changes, bookings: res[1].meta.changes, sessions: res[2].meta.changes, activity: res[3].meta.changes, packages: pk[3].meta.changes };
  await record(db, email, 'data.clear', `menghapus data sebelum ${shortDate(before)} (${deleted.sessions} sesi, ${deleted.bookings} nama, ${deleted.packages} paket, ${deleted.proofs} bukti transfer)`);
  return { deleted, stats: await dataStats(env) };
}

// ---------------- Excel (.xlsx): two sheets, Peserta (one row per name) and Sesi (one row per session)
const STATUS = { ditahan: 'Ditahan', lunas: 'Lunas', waitlist: 'Waitlist', batal: 'Batal' };
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const day = d => HARI[new Date(`${d}T00:00:00Z`).getUTCDay()];
const jakartaTime = iso => (iso ? new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') : '');

export async function exportXlsx(env, url, email) {
  const from = url.searchParams.get('from'), to = url.searchParams.get('to');
  if ((from && !isValidDate(from)) || (to && !isValidDate(to))) throw new HttpError(400, 'Tanggal tidak valid.');
  const lo = from || '0000-01-01', hi = to || '9999-12-31';
  if (lo > hi) throw new HttpError(400, 'Tanggal "dari" harus sebelum "sampai".');
  const db = env.DB;
  const [people, sessions, log] = await db.batch([
    db.prepare(`SELECT s.date, s.start_time, s.end_time, s.title, s.category, COALESCE(t.call_name, t.name, '') AS teacher,
        b.name, b.phone, b.status, b.show_name, b.created_at, b.created_by, b.updated_by, p.uploaded_at AS proof_at,
        b.package_id, b.attended, b.credit_back, b.source, k.label AS package_label
      FROM bookings b JOIN sessions s ON s.id = b.session_id LEFT JOIN teachers t ON t.id = s.teacher_id
      LEFT JOIN booking_proofs p ON p.booking_id = b.id LEFT JOIN packages k ON k.id = b.package_id
      WHERE s.date BETWEEN ?1 AND ?2 ORDER BY s.date, s.start_time, s.title, b.created_at`).bind(lo, hi),
    db.prepare(`SELECT s.date, s.start_time, s.end_time, s.title, s.category, COALESCE(t.call_name, t.name, '') AS teacher, s.capacity, s.status,
        COALESCE(SUM(b.status IN ('ditahan', 'lunas')), 0) AS filled, COALESCE(SUM(b.status = 'lunas'), 0) AS paid,
        COALESCE(SUM(b.status = 'ditahan'), 0) AS held, COALESCE(SUM(b.status = 'waitlist'), 0) AS waitlist,
        COALESCE(SUM(b.status = 'batal'), 0) AS cancelled
      FROM sessions s LEFT JOIN teachers t ON t.id = s.teacher_id LEFT JOIN bookings b ON b.session_id = s.id
      WHERE s.date BETWEEN ?1 AND ?2 GROUP BY s.id ORDER BY s.date, s.start_time, s.title`).bind(lo, hi),
    // the log, by its Jakarta date (UTC + 7)
    db.prepare(`SELECT at, actor, summary FROM activity WHERE date(at, '+7 hours') BETWEEN ?1 AND ?2 ORDER BY id`).bind(lo, hi),
  ]);
  const peserta = [
    ['Tanggal', 'Hari', 'Mulai', 'Selesai', 'Kelas', 'Kategori', 'Pengajar', 'Nama', 'No. WhatsApp', 'Asal', 'Status', 'Paket', 'Kehadiran', 'Tampil di website', 'Bukti transfer', 'Dicatat', 'PIC', 'Diubah terakhir oleh'],
    ...people.results.map(r => [r.date, day(r.date), r.start_time, r.end_time, r.title, r.category, r.teacher, r.name, r.phone, r.source || '',
      r.package_id && r.status === 'lunas' ? 'Paket' : STATUS[r.status] || r.status,
      r.package_id ? `${r.package_label || 'Paket'} (#${r.package_id})${r.credit_back ? ' · kredit dikembalikan' : ''}` : '',
      r.attended === 'tidak' ? 'Tidak datang' : '',
      r.show_name ? 'Ya' : 'Tidak', r.proof_at ? `Ada (${jakartaTime(r.proof_at)})` : '', jakartaTime(r.created_at),
      r.created_by || r.updated_by || '', r.updated_by && r.updated_by !== r.created_by ? r.updated_by : '']),
  ];
  // Paket: bought in the period, or used in it
  const usedIn = new Set(people.results.map(r => r.package_id).filter(Boolean));
  const pkgs = (await packagesWhere(db)).filter(p => (p.paid_on >= lo && p.paid_on <= hi) || usedIn.has(p.id)).reverse();
  const paket = [
    ['No. paket', 'Nama', 'No. WhatsApp', 'Paket', 'Harga', 'Tanggal bayar', 'Jumlah sesi', 'Terpakai', 'Sisa', 'Mulai', 'Berlaku s/d', 'Status', 'Bukti transfer', 'Catatan', 'PIC'],
    ...pkgs.map(p => [p.id, p.name, p.phone, p.label, p.price, p.paid_on, p.credits, p.used, Math.max(0, p.left), p.first || '', p.expires || '',
      p.state_label, p.proof_at ? `Ada (${jakartaTime(p.proof_at)})` : '', p.note, p.created_by || '']),
  ];
  const sesi = [
    ['Tanggal', 'Hari', 'Mulai', 'Selesai', 'Kelas', 'Kategori', 'Pengajar', 'Kuota', 'Terisi', 'Lunas', 'Ditahan', 'Waitlist', 'Batal', 'Status sesi'],
    ...sessions.results.map(r => [r.date, day(r.date), r.start_time, r.end_time, r.title, r.category, r.teacher, r.capacity, r.filled,
      r.paid, r.held, r.waitlist, r.cancelled, r.status === 'cancelled' ? 'Dibatalkan' : 'Jalan']),
  ];
  // Member: everyone, whatever the period (one row per WhatsApp number)
  const mem = (await listMembers(env)).items.sort((a, b) => a.name.localeCompare(b.name, 'id'));
  const member = [
    ['Nama', 'No. WhatsApp', 'Asal', 'Datang', 'Tidak datang', 'Mendatang', 'Batal', 'Pertama datang', 'Terakhir datang', 'Free trial', 'Paket aktif', 'Catatan'],
    ...mem.map(m => [m.name, m.phone, m.source || '', m.visits, m.no_shows, m.upcoming, m.cancelled, m.first || '', m.last || '',
      m.trial_at ? `Sudah (${m.trial_at})` : '', m.packages.map(p => `${p.label} (sisa ${p.left})`).join('; '), m.note]),
  ];
  const file = xlsx([
    { name: 'Peserta', rows: peserta, widths: [12, 9, 8, 8, 30, 11, 14, 26, 18, 9, 10, 34, 13, 16, 24, 17, 28, 28] },
    { name: 'Sesi', rows: sesi, widths: [12, 9, 8, 8, 30, 11, 14, 7, 7, 7, 8, 9, 7, 13] },
    { name: 'Member', rows: member, widths: [26, 18, 9, 8, 12, 11, 7, 14, 15, 18, 34, 30] },
    { name: 'Paket', rows: paket, widths: [10, 26, 18, 34, 12, 13, 11, 10, 7, 12, 12, 13, 24, 30, 28] },
    { name: 'Riwayat', rows: [['Waktu (WIB)', 'PIC', 'Aktivitas'], ...log.results.map(r => [jakartaTime(r.at), r.actor, r.summary])], widths: [17, 30, 90] },
  ]);
  await record(db, email, 'data.export', `mengunduh Excel (${from ? shortDate(from) : 'awal'} – ${to ? shortDate(to) : 'sekarang'})`);
  const name = `poised-data-${from || people.results[0]?.date || 'awal'}-sd-${to || jakartaToday()}.xlsx`;
  return new Response(file, {
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'private, no-store',
    },
  });
}

// ---- a minimal .xlsx writer: SpreadsheetML parts in a zip without compression (bold header row, frozen, column widths)
const xmlEsc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
const colName = i => { let s = ''; for (i += 1; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };

function sheetXml({ rows, widths }) {
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('');
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => {
    const ref = `${colName(ci)}${ri + 1}`, s = ri === 0 ? ' s="1"' : '';
    if (typeof v === 'number') return `<c r="${ref}"${s}><v>${v}</v></c>`;
    return v === '' || v == null ? '' : `<c r="${ref}" t="inlineStr"${s}><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${body}</sheetData></worksheet>`;
}

export function xlsx(sheets) {
  const files = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${xmlEsc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(s); });
  return zipStore(Object.entries(files).map(([name, text]) => [name, new TextEncoder().encode(text)]));
}

let CRC_TABLE;
function crc32(bytes) {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_TABLE[n] = c >>> 0; }
  }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

// zip, "stored" (no compression): local headers + data, then the central directory
function zipStore(entries) {
  const enc = new TextEncoder(), chunks = [], central = [];
  let offset = 0;
  for (const [name, data] of entries) {
    const nameBytes = enc.encode(name), crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true);   // UTF-8 names
    local.setUint16(8, 0, true); local.setUint16(10, 0, true); local.setUint16(12, 0x21, true);           // stored · 1980-01-01
    local.setUint32(14, crc, true); local.setUint32(18, data.length, true); local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true); local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, data);
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true); cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true); cd.setUint16(12, 0, true); cd.setUint16(14, 0x21, true);
    cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true);
    cd.setUint16(28, nameBytes.length, true); cd.setUint32(42, offset, true);
    central.push(new Uint8Array(cd.buffer), nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const cdSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  const parts = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
