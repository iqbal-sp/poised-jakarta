// Kelas & Pengajar: the classes and teachers in D1 (seeded from the site's details.js), edited from the dashboard,
// and the compact "catalog" the site Worker hands to the site's scripts once an admin has changed anything.
//
// How it reaches the site: until the first save here, nothing is sent and the site runs on its own data (details.js,
// teachers.js, m.js). After that, settings.catalog_edited = true and every page with the class guide gets
// window.PoisedCatalog (see siteCatalog); the scripts apply it over their own lists. The D1 rows were copied from
// details.js, so anything the admins didn't touch comes out the same.
import { HttpError, str, int } from './http.js';
import { MEDIA_URL } from './site-content.js';
import { entry } from './activity.js';
import { jakartaToday } from './dates.js';

const LABELS = { name: 'Nama', description: 'Deskripsi', notes: 'Catatan', teachers: 'Pengajar', capacity: 'Kuota', photo: 'Foto', bio: 'Cerita', classes: 'Kelas' };
function logLine(kind, isNew, oldName, name, body) {
  const who = `${kind} ${name || oldName}`;
  if (isNew) return `menambah ${who}`;
  const keys = Object.keys(body).filter(k => k !== 'visible' && LABELS[k]);
  const parts = [];
  if ('visible' in body) parts.push(`${body.visible ? 'menampilkan' : 'menyembunyikan'} ${who} di website`);
  if (keys.length) parts.push(`mengubah ${who}: ${keys.map(k => LABELS[k]).join(', ')}`);
  if (name && oldName && name !== oldName) parts.push(`(dulu ${oldName})`);
  return parts.join('; ');
}

const CATEGORIES = ['Barre', 'Pilates', 'Yoga', 'Movements'];
const now = () => new Date().toISOString();
const parse = (s, d = []) => { try { return JSON.parse(s); } catch { return d; } };
const slug = s => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'item';

// a site asset ('assets/ch4/x.webp', teachers: 'assets/teachers/windy') or an uploaded photo ('/api/media/…')
const uploaded = key => !!key && MEDIA_URL.test(key);
const classPreview = key => (!key ? null : uploaded(key) ? key : `/${key}`);
const teacherPreview = key => (!key ? null : uploaded(key) ? key : `/${key}-sm.webp`);

// paragraphs ⇄ textarea text (blank line between paragraphs); notes: one per line
const paras = text => String(text).split(/\n\s*\n/).map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean);
const lines = text => String(text).split(/\n/).map(p => p.replace(/\s+/g, ' ').trim()).filter(Boolean);

async function rows(db) {
  const [cls, tea, links] = await db.batch([
    db.prepare('SELECT * FROM classes ORDER BY sort, name'),
    db.prepare('SELECT * FROM teachers ORDER BY sort, name'),
    db.prepare('SELECT class_id, teacher_id FROM class_teachers'),
  ]);
  return { cls: cls.results, tea: tea.results, links: links.results };
}

export async function getCatalog(env) {
  const all = await rows(env.DB);
  // removed ones (Hapus) are kept for the history of past sessions, but no longer shown here
  const cls = all.cls.filter(c => !c.removed_at), tea = all.tea.filter(t => !t.removed_at);
  const live = new Set([...cls.map(c => c.id), ...tea.map(t => t.id)]);
  const links = all.links.filter(l => live.has(l.class_id) && live.has(l.teacher_id));
  const tOrder = Object.fromEntries(tea.map((t, i) => [t.id, i]));
  const cOrder = Object.fromEntries(cls.map((c, i) => [c.id, i]));
  return {
    categories: CATEGORIES,
    classes: cls.map(c => ({
      id: c.id, name: c.name, category: c.category,
      description: parse(c.description).join('\n\n'), notes: parse(c.notes).join('\n'),
      photo: classPreview(c.photo_key), capacity: c.default_capacity, visible: !!c.visible,
      teachers: links.filter(l => l.class_id === c.id).map(l => l.teacher_id).sort((a, b) => tOrder[a] - tOrder[b]),
    })),
    teachers: tea.map(t => ({
      id: t.id, name: t.name, bio: parse(t.bio).join('\n\n'), photo: teacherPreview(t.photo_key), visible: !!t.visible,
      classes: links.filter(l => l.teacher_id === t.id).map(l => l.class_id).sort((a, b) => cOrder[a] - cOrder[b]),
    })),
  };
}

async function markEdited(db, extra = []) {
  await db.batch([
    ...extra,
    db.prepare(`INSERT INTO settings (key, value) VALUES ('catalog_edited', 'true')
                ON CONFLICT(key) DO UPDATE SET value = 'true', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')`),
  ]);
}

function cleanPhoto(value, label) {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !MEDIA_URL.test(value)) throw new HttpError(400, `Foto ${label} tidak valid.`);
  return value;
}

function idsOf(list, known, label) {
  if (!Array.isArray(list)) throw new HttpError(400, `${label} tidak valid.`);
  const out = [...new Set(list)];
  for (const id of out) if (typeof id !== 'string' || !known.has(id)) throw new HttpError(400, `${label} tidak dikenal.`);
  return out;
}

async function uniqueId(db, table, name) {
  const base = slug(name);
  const { results } = await db.prepare(`SELECT id FROM ${table} WHERE id = ?1 OR id LIKE ?2`).bind(base, `${base}-%`).all();
  const taken = new Set(results.map(r => r.id));
  let id = base, n = 2;
  while (taken.has(id)) id = `${base}-${n++}`;
  return id;
}

// ---------------- classes. body (all optional on PATCH): name, category (new only), description, notes,
// teachers [ids], capacity, visible, photo
export async function saveClass(env, id, body, { create = false, email = null } = {}) {
  const db = env.DB;
  const { tea, cls } = await rows(db);
  const existing = create ? null : cls.find(c => c.id === id && !c.removed_at);
  if (!create && !existing) throw new HttpError(404, 'Kelas tidak ditemukan.');

  const name = body.name !== undefined || create ? str(body.name ?? '', 'Nama kelas', { min: 1, max: 60 }) : undefined;
  const category = create ? (CATEGORIES.includes(body.category) ? body.category : (() => { throw new HttpError(400, 'Pilih kategori kelas.'); })()) : undefined;
  if (name && cls.some(c => c.id !== id && !c.removed_at && c.name.toLowerCase() === name.toLowerCase())) throw new HttpError(400, `Sudah ada kelas bernama “${name}”.`);
  const description = body.description !== undefined ? paras(str(body.description, 'Deskripsi', { max: 3000 })) : undefined;
  const notes = body.notes !== undefined ? lines(str(body.notes, 'Catatan', { max: 600 })) : undefined;
  const capacity = body.capacity !== undefined ? int(body.capacity, 'Kuota', { min: 1, max: 50 }) : undefined;
  const visible = body.visible !== undefined ? (body.visible ? 1 : 0) : undefined;
  const photo = cleanPhoto(body.photo, 'kelas');
  const teachers = body.teachers !== undefined ? idsOf(body.teachers, new Set(tea.filter(t => !t.removed_at).map(t => t.id)), 'Pengajar') : undefined;

  const stmts = [];
  if (create) {
    id = await uniqueId(db, 'classes', name);
    const sort = cls.reduce((m, c) => Math.max(m, c.sort), 0) + 1;
    stmts.push(db.prepare(`INSERT INTO classes (id, name, category, description, notes, photo_key, default_capacity, visible, sort, updated_at)
      VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`).bind(id, name, category, JSON.stringify(description || []), JSON.stringify(notes || []),
      photo || null, capacity || 11, visible ?? 1, sort, now()));
  } else {
    const sets = [], vals = [];
    const set = (col, v) => { if (v !== undefined) { sets.push(`${col} = ?`); vals.push(v); } };
    set('name', name); set('description', description && JSON.stringify(description)); set('notes', notes && JSON.stringify(notes));
    set('default_capacity', capacity); set('visible', visible); set('photo_key', photo);
    if (sets.length) stmts.push(db.prepare(`UPDATE classes SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`).bind(...vals, now(), id));
  }

  // which teachers' class labels on the site must be rebuilt from class names
  const before = new Set((await db.prepare('SELECT teacher_id FROM class_teachers WHERE class_id = ?').bind(id).all()).results.map(r => r.teacher_id));
  const touched = new Set();
  if (teachers) {
    stmts.push(db.prepare('DELETE FROM class_teachers WHERE class_id = ?').bind(id));
    for (const t of teachers) stmts.push(db.prepare('INSERT INTO class_teachers (class_id, teacher_id) VALUES (?, ?)').bind(id, t));
    for (const t of teachers) if (!before.has(t)) touched.add(t);
    for (const t of before) if (!teachers.includes(t)) touched.add(t);
  }
  const renamed = existing && name !== undefined && name !== existing.name;
  const hidden = existing && visible !== undefined && visible !== existing.visible;
  if (renamed || hidden) for (const t of (teachers || before)) touched.add(t);
  for (const t of touched) stmts.push(db.prepare('UPDATE teachers SET classes_edited = 1 WHERE id = ?').bind(t));

  { const line = logLine('kelas', create, existing?.name, name, body); if (line) stmts.push(entry(db, email, create ? 'class.add' : 'class.update', line)); }
  await markEdited(db, stmts);
  return { id, catalog: await getCatalog(env) };
}

// ---------------- teachers. body: name, bio, classes [ids], visible, photo
export async function saveTeacher(env, id, body, { create = false, email = null } = {}) {
  const db = env.DB;
  const { tea, cls } = await rows(db);
  const existing = create ? null : tea.find(t => t.id === id && !t.removed_at);
  if (!create && !existing) throw new HttpError(404, 'Pengajar tidak ditemukan.');

  const name = body.name !== undefined || create ? str(body.name ?? '', 'Nama pengajar', { min: 1, max: 40 }) : undefined;
  if (name && tea.some(t => t.id !== id && !t.removed_at && t.name.toLowerCase() === name.toLowerCase())) throw new HttpError(400, `Sudah ada pengajar bernama “${name}”.`);
  const bio = body.bio !== undefined ? paras(str(body.bio, 'Cerita', { max: 4000 })) : undefined;
  const visible = body.visible !== undefined ? (body.visible ? 1 : 0) : undefined;
  const photo = cleanPhoto(body.photo, 'pengajar');
  const classes = body.classes !== undefined ? idsOf(body.classes, new Set(cls.filter(c => !c.removed_at).map(c => c.id)), 'Kelas') : undefined;

  const stmts = [];
  if (create) {
    id = await uniqueId(db, 'teachers', name);
    const sort = tea.reduce((m, t) => Math.max(m, t.sort), 0) + 1;
    stmts.push(db.prepare(`INSERT INTO teachers (id, name, bio, photo_key, visible, sort, classes_edited, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 1, ?7)`)
      .bind(id, name, JSON.stringify(bio || []), photo || null, visible ?? 1, sort, now()));
  } else {
    const sets = [], vals = [];
    const set = (col, v) => { if (v !== undefined) { sets.push(`${col} = ?`); vals.push(v); } };
    set('name', name); set('bio', bio && JSON.stringify(bio)); set('visible', visible); set('photo_key', photo);
    if (classes) {
      const before = (await db.prepare('SELECT class_id FROM class_teachers WHERE teacher_id = ?').bind(id).all()).results.map(r => r.class_id);
      if (before.length !== classes.length || before.some(c => !classes.includes(c))) set('classes_edited', 1);
    }
    if (sets.length) stmts.push(db.prepare(`UPDATE teachers SET ${sets.join(', ')}, updated_at = ? WHERE id = ?`).bind(...vals, now(), id));
  }
  if (classes) {
    stmts.push(db.prepare('DELETE FROM class_teachers WHERE teacher_id = ?').bind(id));
    for (const c of classes) stmts.push(db.prepare('INSERT INTO class_teachers (class_id, teacher_id) VALUES (?, ?)').bind(c, id));
  }

  { const line = logLine('pengajar', create, existing?.name, name, body); if (line) stmts.push(entry(db, email, create ? 'teacher.add' : 'teacher.update', line)); }
  await markEdited(db, stmts);
  return { id, catalog: await getCatalog(env) };
}

// ---------------- Hapus: a class or teacher leaves the dashboard and the website. Refused while the weekly template or
// a session from today on still uses it — the admin changes those first, so nothing on the schedule points at it.
const HARI = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
async function stillUsed(db, col, id) {
  const today = jakartaToday();
  const [tpl, ses] = await db.batch([
    db.prepare(`SELECT weekday, start_time, title FROM templates WHERE ${col} = ? ORDER BY weekday, start_time`).bind(id),
    db.prepare(`SELECT date, start_time, title FROM sessions WHERE ${col} = ? AND date >= ? AND status = 'scheduled' ORDER BY date, start_time`).bind(id, today),
  ]);
  const where = [];
  if (tpl.results.length) where.push(`Jadwal mingguan tetap (${tpl.results.slice(0, 3).map(r => `${HARI[r.weekday]} ${r.start_time}${col === 'teacher_id' ? ` ${r.title}` : ''}`).join(', ')}${tpl.results.length > 3 ? ', …' : ''})`);
  if (ses.results.length) where.push(`${ses.results.length} sesi mendatang (mulai ${Number(ses.results[0].date.slice(8))} ${BLN[Number(ses.results[0].date.slice(5, 7)) - 1]} ${ses.results[0].start_time})`);
  return where;
}

export async function removeClass(env, id, email) {
  const db = env.DB;
  const c = await db.prepare('SELECT id, name FROM classes WHERE id = ? AND removed_at IS NULL').bind(id).first();
  if (!c) throw new HttpError(404, 'Kelas tidak ditemukan.');
  const where = await stillUsed(db, 'class_id', id);
  if (where.length) throw new HttpError(409, `${c.name} masih dipakai di ${where.join(' dan ')}. Ganti atau hapus dulu di sana, lalu coba lagi.`);
  const { results: tl } = await db.prepare('SELECT teacher_id FROM class_teachers WHERE class_id = ?').bind(id).all();
  await markEdited(db, [
    db.prepare('UPDATE classes SET removed_at = ?, visible = 0, updated_at = ? WHERE id = ?').bind(now(), now(), id),
    db.prepare('DELETE FROM class_teachers WHERE class_id = ?').bind(id),
    ...tl.map(t => db.prepare('UPDATE teachers SET classes_edited = 1 WHERE id = ?').bind(t.teacher_id)),   // their labels on the site
    entry(db, email, 'class.remove', `menghapus kelas ${c.name}`),
  ]);
  return { catalog: await getCatalog(env) };
}

export async function removeTeacher(env, id, email) {
  const db = env.DB;
  const t = await db.prepare('SELECT id, name FROM teachers WHERE id = ? AND removed_at IS NULL').bind(id).first();
  if (!t) throw new HttpError(404, 'Pengajar tidak ditemukan.');
  const where = await stillUsed(db, 'teacher_id', id);
  if (where.length) throw new HttpError(409, `${t.name} masih mengajar di ${where.join(' dan ')}. Ganti pengajarnya dulu di sana, lalu coba lagi.`);
  await markEdited(db, [
    db.prepare('UPDATE teachers SET removed_at = ?, visible = 0, updated_at = ? WHERE id = ?').bind(now(), now(), id),
    db.prepare('DELETE FROM class_teachers WHERE teacher_id = ?').bind(id),
    entry(db, email, 'teacher.remove', `menghapus pengajar ${t.name}`),
  ]);
  return { catalog: await getCatalog(env) };
}

// One short line: a category with 3+ of the teacher's classes is named once ("Barre"), other classes by name.
export function wheelLabel(classes) {
  const per = {};
  for (const c of classes) (per[c.category] ||= []).push(c.name);
  const out = [];
  for (const c of classes) {
    const names = per[c.category];
    if (names.length >= 3) { if (!out.includes(c.category)) out.push(c.category); } else out.push(c.name);
  }
  return out.join(' · ');
}

// ---------------- what the site's scripts get (only once something was edited here; null before)
export async function siteCatalog(db) {
  const flag = await db.prepare(`SELECT value FROM settings WHERE key = 'catalog_edited'`).first();
  if (!flag || flag.value !== 'true') return null;
  const { cls, tea, links } = await rows(db);
  const visibleClass = new Map(cls.filter(c => c.visible).map(c => [c.id, c]));
  const classesOf = id => links.filter(l => l.teacher_id === id).map(l => l.class_id)
    .sort((a, b) => cls.findIndex(c => c.id === a) - cls.findIndex(c => c.id === b));
  return {
    classes: cls.map(c => ({
      id: c.id, name: c.name, category: c.category, text: parse(c.description), notes: parse(c.notes),
      img: uploaded(c.photo_key) ? c.photo_key : null, visible: !!c.visible && !c.removed_at,
    })),
    teachers: tea.map(t => {
      const ids = classesOf(t.id);
      return {
        id: t.id, name: t.name, call: t.call_name || null, bio: parse(t.bio), photo: uploaded(t.photo_key) ? t.photo_key : null,
        visible: !!t.visible && !t.removed_at, classes: ids, relabel: !!t.classes_edited,
        // the wheel's line under the name, when the site's hand-written one no longer fits
        label: t.classes_edited ? wheelLabel(ids.filter(id => visibleClass.has(id)).map(id => visibleClass.get(id))) : null,
      };
    }),
  };
}
