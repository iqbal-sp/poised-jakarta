// Menu Pengaturan: read and save the studio's settings (src/site-settings.js) and the list of admin emails.
import { HttpError } from './http.js';
import { SETTINGS, SETTING, cleanSetting, waDisplay, MAX_ADMINS } from './site-settings.js';
import { entry } from './activity.js';
import { developerEmails } from './auth.js';

const UPSERT = `INSERT INTO settings (key, value) VALUES (?1, ?2)
  ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`;

export async function savedSettings(db) {
  const { results } = await db.prepare('SELECT key, value FROM settings').all();
  const out = {};
  for (const r of results) { try { out[r.key] = JSON.parse(r.value); } catch { /* skip */ } }
  return out;
}

export async function getSettings(env, me) {
  const saved = await savedSettings(env.DB);
  const values = {};
  for (const s of SETTINGS) if (s.def !== undefined) values[s.key] = s.key in saved ? saved[s.key] : s.def;
  values.whatsapp = waDisplay(values.whatsapp);
  values.instagram = `@${values.instagram}`;
  return {
    fields: SETTINGS.map(({ key, group, label, hint, type }) => ({ key, group, label, hint, type })),
    values,
    admins: Array.isArray(saved.admin_emails) ? saved.admin_emails : [],
    developers: developerEmails(env),
    max_admins: MAX_ADMINS,
    me,
  };
}

// body: { values?: { key: value }, admins?: [emails] } — only what changed
export async function saveSettings(env, body, me) {
  const stmts = [];
  const values = body.values && typeof body.values === 'object' ? body.values : {};
  for (const [key, v] of Object.entries(values)) {
    if (!SETTING[key]) throw new HttpError(400, `Pengaturan "${key}" tidak dikenal.`);
    let clean;
    try { clean = cleanSetting(key, v); } catch (e) { throw new HttpError(400, e.message, { key }); }
    stmts.push(env.DB.prepare(UPSERT).bind(key, JSON.stringify(clean)));
  }
  // the admin list is locked: it can't be changed from the dashboard (one stolen session must not be able to add an
  // email of its own). The developer changes it in D1 — see README "Admins".
  if (body.admins !== undefined) throw new HttpError(403, 'Daftar admin dikunci. Hubungi developer untuk mengubahnya.', { key: 'admins' });
  if (!stmts.length) throw new HttpError(400, 'Tidak ada perubahan untuk disimpan.');
  const names = Object.keys(values).map(k => SETTING[k].label);
  stmts.push(entry(env.DB, me, 'settings.save', `mengubah Pengaturan: ${names.join(', ')}`));
  await env.DB.batch(stmts);
  return getSettings(env, me);
}
