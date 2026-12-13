// Small HTTP helpers shared by the routes.

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function json(data, init = {}) {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json; charset=utf-8');
  if (!headers.has('cache-control')) headers.set('cache-control', 'no-store');
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function errorResponse(err) {
  if (err instanceof HttpError) {
    return json({ error: err.message, ...(err.details ? { details: err.details } : {}) }, { status: err.status });
  }
  console.error(err);
  return json({ error: 'Terjadi kesalahan di server.' }, { status: 500 });
}

export async function readJson(request) {
  const type = request.headers.get('content-type') || '';
  if (!type.toLowerCase().startsWith('application/json')) throw new HttpError(415, 'Kirim data sebagai JSON.');
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('not an object');
    return body;
  } catch {
    throw new HttpError(400, 'Data JSON tidak valid.');
  }
}

// ---- validation
export const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidDate(iso) {
  if (!ISO_DATE.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

export function str(value, field, { min = 0, max = 200, pattern } = {}) {
  if (typeof value !== 'string') throw new HttpError(400, `${field} harus berupa teks.`);
  const v = value.trim();
  if (v.length < min) throw new HttpError(400, min === 1 ? `${field} wajib diisi.` : `${field} terlalu pendek.`);
  if (v.length > max) throw new HttpError(400, `${field} terlalu panjang (maks ${max} karakter).`);
  if (pattern && v && !pattern.test(v)) throw new HttpError(400, `${field} tidak valid.`);
  return v;
}

export function int(value, field, { min, max }) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `${field} harus angka ${min}–${max}.`);
  return n;
}

export function bool01(value, field) {
  if (value === true || value === 1) return 1;
  if (value === false || value === 0) return 0;
  throw new HttpError(400, `${field} harus true atau false.`);
}

export function oneOf(value, field, allowed) {
  if (!allowed.includes(value)) throw new HttpError(400, `${field} harus salah satu dari: ${allowed.join(', ')}.`);
  return value;
}
