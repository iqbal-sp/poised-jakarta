// Riwayat aktivitas: one row per admin action. `entry()` returns a prepared statement so it goes into the same batch
// as the change itself (both happen, or neither).
import { int } from './http.js';

export const entry = (db, actor, action, summary, { session_id = null, booking_id = null, package_id = null } = {}) =>
  db.prepare('INSERT INTO activity (at, actor, action, summary, session_id, booking_id, package_id) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)')
    .bind(new Date().toISOString(), actor || 'sistem', action, String(summary).slice(0, 400), session_id, booking_id, package_id);

export const record = (db, ...args) => entry(db, ...args).run();

// GET /api/admin/activity?session=&package=&actor=&before=<id>&limit=
export async function listActivity(env, url) {
  const p = url.searchParams, where = [], binds = [];
  if (p.get('session')) { where.push('session_id = ?'); binds.push(int(p.get('session'), 'Sesi', { min: 1, max: 1e12 })); }
  if (p.get('package')) { where.push('package_id = ?'); binds.push(int(p.get('package'), 'Paket', { min: 1, max: 1e12 })); }
  if (p.get('actor')) { where.push('actor = ?'); binds.push(String(p.get('actor')).toLowerCase().slice(0, 200)); }
  if (p.get('before')) { where.push('id < ?'); binds.push(int(p.get('before'), 'before', { min: 1, max: 1e15 })); }
  const limit = p.get('limit') ? int(p.get('limit'), 'limit', { min: 1, max: 200 }) : 50;
  const { results } = await env.DB.prepare(
    `SELECT id, at, actor, action, summary, session_id, booking_id, package_id FROM activity
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC LIMIT ?`,
  ).bind(...binds, limit + 1).all();
  const { results: actors } = await env.DB.prepare('SELECT DISTINCT actor FROM activity ORDER BY actor').all();
  return { items: results.slice(0, limit), more: results.length > limit, actors: actors.map(a => a.actor) };
}

