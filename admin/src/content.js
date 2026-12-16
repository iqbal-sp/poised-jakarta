// Menu Konten: read and save the website's text and photos, and keep the uploaded photos.
import { HttpError, json } from './http.js';
import { FIELDS, SECTIONS, publicSchema, cleanValue, sameValue, toTabs } from './site-content.js';
import { entry } from './activity.js';

// "Hero: Tagline, Foto Yoga" — which section each changed key belongs to, for the activity log
function describe(keys) {
  const per = new Map();
  for (const sec of SECTIONS) for (const k of keys) {
    if (!sec.trays.some(t => (t.fields || []).some(f => f.key === k || (f.items || []).some(p => p.key === k)) || t.list?.key === k || t.packages?.key === k)) continue;
    const label = FIELDS[k].type === 'photo' ? `Foto ${FIELDS[k].label}` : FIELDS[k].label;
    const name = sec.group === 'pages' ? `Halaman ${sec.label}` : sec.label;
    per.set(name, [...(per.get(name) || []), label]);
  }
  return [...per].map(([n, ls]) => `${n} (${ls.join(', ')})`).join('; ');
}

const now = () => new Date().toISOString();

// All saved values (only the ones that differ from the site's own text).
export async function savedContent(db) {
  const { results } = await db.prepare('SELECT key, value FROM content').all();
  const out = {};
  for (const r of results) {
    if (!FIELDS[r.key]) continue;                       // a key we no longer use
    try { out[r.key] = JSON.parse(r.value); } catch { /* skip a broken row */ }
    if (r.key === 'pricing.packages' && out[r.key]) out[r.key] = toTabs(out[r.key]);   // saved before categories could change
  }
  return out;
}

export async function getContent(env) {
  return { sections: publicSchema(), values: await savedContent(env.DB) };
}

// body: { values: { key: value } } — only the keys that changed. A value equal to the site's own text removes the row,
// so the page goes back to exactly what is in its HTML.
export async function saveContent(env, body, email) {
  const values = body.values;
  if (!values || typeof values !== 'object' || Array.isArray(values)) throw new HttpError(400, 'Tidak ada perubahan untuk disimpan.');
  const keys = Object.keys(values);
  if (!keys.length) throw new HttpError(400, 'Tidak ada perubahan untuk disimpan.');
  if (keys.length > 200) throw new HttpError(400, 'Terlalu banyak perubahan sekaligus.');

  const stmts = [];
  for (const key of keys) {
    let v;
    try { v = cleanValue(key, values[key]); } catch (e) { throw new HttpError(400, e.message, { key }); }
    if (sameValue(v, FIELDS[key].def)) stmts.push(env.DB.prepare('DELETE FROM content WHERE key = ?').bind(key));
    else {
      stmts.push(env.DB.prepare(
        `INSERT INTO content (key, value, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
      ).bind(key, JSON.stringify(v), now(), email));
    }
  }
  stmts.push(entry(env.DB, email, 'content.save', `mengubah Konten: ${describe(keys)}`));
  await env.DB.batch(stmts);
  return { values: await savedContent(env.DB) };
}

// ---- photos. The dashboard resizes them before upload, so they are small; D1 keeps them as base64 (≤ 2 MB per row).
const TYPES = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
const MAX_BYTES = 1_400_000;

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

export async function uploadMedia(request, env, email) {
  const type = (request.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const ext = TYPES[type];
  if (!ext) throw new HttpError(415, 'Foto harus JPG, PNG atau WebP.');
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length) throw new HttpError(400, 'Fotonya kosong.');
  if (bytes.length > MAX_BYTES) throw new HttpError(413, 'Foto terlalu besar. Coba foto lain.');
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  await env.DB.prepare('INSERT INTO media (id, type, data, size, created_at, created_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
    .bind(id, type, toBase64(bytes), bytes.length, now(), email).run();
  return { url: `/api/media/${id}.${ext}` };
}

// Public. A photo never changes once uploaded (a new photo gets a new id), so browsers and the edge may keep it a year.
export async function serveMedia(request, env, id) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const hit = cache && await cache.match(request);
  if (hit) return hit;
  const row = await env.DB.prepare('SELECT type, data FROM media WHERE id = ?').bind(id).first();
  if (!row) return json({ error: 'Foto tidak ditemukan.' }, { status: 404 });
  const res = new Response(fromBase64(row.data), {
    headers: { 'content-type': row.type, 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' },
  });
  if (cache) await cache.put(request, res.clone());
  return res;
}
