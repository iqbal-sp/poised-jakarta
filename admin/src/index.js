// Poised admin Worker.
//   /api/schedule          public: the website's schedule with spots left and the public waitlist names
//   /api/media/<id>.<ext>  public: photos uploaded in menu Konten
//   /api/auth/*            the admin login (email code → session cookie, see auth.js)
//   /api/admin/*           the dashboard's API, for signed-in admins only
//   /admin/login           the login page (public); every other /admin page needs a session
// Weeks go on the schedule only when the admin releases them (POST /api/admin/weeks/release).
import { json, errorResponse, readJson, HttpError, int } from './http.js';
import { requireAdmin, requireSameOrigin, currentAdmin, requestCode, verifyCode, logout } from './auth.js';
import {
  getWeek, getSession, updateSession, addBooking, updateBooking,
  getTemplates, saveTemplates, releaseWeek, fillWeek, publishWeek, createSession, deleteSession, getOptions, getPublicSchedule, getCalendar,
} from './schedule.js';
import { getContent, saveContent, uploadMedia, serveMedia } from './content.js';
import { getCatalog, saveClass, saveTeacher, removeClass, removeTeacher } from './catalog.js';
import { getSettings, saveSettings } from './settings.js';
import { uploadProof, serveProof, deleteProof, dataStats, clearOld, exportXlsx } from './records.js';
import { listActivity } from './activity.js';
import { listMembers, getMember, updateMember } from './members.js';
import {
  listPackages, getPackage, createPackage, updatePackage, lookup, uploadPackageProof, servePackageProof, deletePackageProof,
} from './packages.js';

const PUBLIC = 'public', AUTH = 'auth', ADMIN = 'admin';

const routes = [
  // [method, pattern, handler(ctx), access]
  ['GET', /^\/api\/schedule$/, ({ env, url }) => getPublicSchedule(env, url.searchParams.get('from'), url.searchParams.get('to')), PUBLIC],

  ['GET', /^\/api\/media\/([a-f0-9]{32})\.(webp|jpg|png)$/, ({ env, request, m }) => serveMedia(request, env, m[1]), PUBLIC],

  ['POST', /^\/api\/auth\/request$/, ({ env, request }) => requestCode(request, env), AUTH],
  ['POST', /^\/api\/auth\/verify$/, ({ env, request }) => verifyCode(request, env), AUTH],
  ['POST', /^\/api\/auth\/logout$/, ({ env, request }) => logout(request, env), AUTH],
  ['GET', /^\/api\/auth\/session$/, async ({ env, request }) => ({ email: await currentAdmin(request, env) }), AUTH],

  ['GET', /^\/api\/admin\/me$/, ({ email }) => ({ email }), ADMIN],
  ['GET', /^\/api\/admin\/options$/, ({ env }) => getOptions(env), ADMIN],
  ['GET', /^\/api\/admin\/calendar$/, ({ env, url }) => getCalendar(env, url.searchParams.get('month')), ADMIN],
  ['GET', /^\/api\/admin\/week$/, ({ env, url }) => getWeek(env, url.searchParams.get('start')), ADMIN],
  ['GET', /^\/api\/admin\/sessions\/(\d+)$/, ({ env, m }) => getSession(env, id(m)), ADMIN],
  ['PATCH', /^\/api\/admin\/sessions\/(\d+)$/, async ({ env, m, request, email }) => updateSession(env, id(m), await readJson(request), email), ADMIN],
  ['POST', /^\/api\/admin\/sessions\/(\d+)\/bookings$/, async ({ env, m, request, email }) => addBooking(env, id(m), await readJson(request), email), ADMIN],
  ['PATCH', /^\/api\/admin\/bookings\/(\d+)$/, async ({ env, m, request, email }) => updateBooking(env, id(m), await readJson(request), email), ADMIN],
  ['GET', /^\/api\/admin\/templates$/, ({ env }) => getTemplates(env), ADMIN],
  ['PUT', /^\/api\/admin\/templates$/, async ({ env, request, email }) => saveTemplates(env, await readJson(request), email), ADMIN],
  ['POST', /^\/api\/admin\/weeks\/fill$/, async ({ env, request, email }) => fillWeek(env, await readJson(request), email), ADMIN],
  ['POST', /^\/api\/admin\/weeks\/publish$/, async ({ env, request, email }) => publishWeek(env, await readJson(request), email), ADMIN],
  ['POST', /^\/api\/admin\/sessions$/, async ({ env, request, email }) => createSession(env, await readJson(request), email), ADMIN],
  ['DELETE', /^\/api\/admin\/sessions\/(\d+)$/, ({ env, m, email }) => deleteSession(env, id(m), email), ADMIN],
  ['POST', /^\/api\/admin\/weeks\/release$/, async ({ env, request, email }) => releaseWeek(env, await readJson(request), email), ADMIN],
  ['GET', /^\/api\/admin\/content$/, ({ env }) => getContent(env), ADMIN],
  ['PUT', /^\/api\/admin\/content$/, async ({ env, request, email }) => saveContent(env, await readJson(request), email), ADMIN],
  ['POST', /^\/api\/admin\/media$/, ({ env, request, email }) => uploadMedia(request, env, email), ADMIN],
  ['POST', /^\/api\/admin\/bookings\/(\d+)\/proof$/, ({ env, request, m, email }) => uploadProof(request, env, id(m), email), ADMIN],
  ['GET', /^\/api\/admin\/bookings\/(\d+)\/proof$/, ({ env, m }) => serveProof(env, id(m)), ADMIN],
  ['DELETE', /^\/api\/admin\/bookings\/(\d+)\/proof$/, ({ env, m, email }) => deleteProof(env, id(m), email), ADMIN],
  ['GET', /^\/api\/admin\/members$/, ({ env }) => listMembers(env), ADMIN],
  ['GET', /^\/api\/admin\/members\/(\d{9,15})$/, ({ env, m }) => getMember(env, m[1]), ADMIN],
  ['PATCH', /^\/api\/admin\/members\/(\d{9,15})$/, async ({ env, m, request, email }) => updateMember(env, m[1], await readJson(request), email), ADMIN],
  ['GET', /^\/api\/admin\/packages$/, ({ env }) => listPackages(env), ADMIN],
  ['POST', /^\/api\/admin\/packages$/, async ({ env, request, email }) => createPackage(env, await readJson(request), email), ADMIN],
  ['GET', /^\/api\/admin\/packages\/lookup$/, ({ env, url }) => lookup(env, url), ADMIN],
  ['GET', /^\/api\/admin\/packages\/(\d+)$/, ({ env, m }) => getPackage(env, id(m)), ADMIN],
  ['PATCH', /^\/api\/admin\/packages\/(\d+)$/, async ({ env, m, request, email }) => updatePackage(env, id(m), await readJson(request), email), ADMIN],
  ['POST', /^\/api\/admin\/packages\/(\d+)\/proof$/, ({ env, request, m, email }) => uploadPackageProof(request, env, id(m), email), ADMIN],
  ['GET', /^\/api\/admin\/packages\/(\d+)\/proof$/, ({ env, m }) => servePackageProof(env, id(m)), ADMIN],
  ['DELETE', /^\/api\/admin\/packages\/(\d+)\/proof$/, ({ env, m, email }) => deletePackageProof(env, id(m), email), ADMIN],
  ['GET', /^\/api\/admin\/activity$/, ({ env, url }) => listActivity(env, url), ADMIN],
  ['GET', /^\/api\/admin\/data$/, ({ env, url }) => dataStats(env, url.searchParams.get('before')), ADMIN],
  ['POST', /^\/api\/admin\/data\/clear$/, async ({ env, request, email }) => clearOld(env, await readJson(request), email), ADMIN],
  ['GET', /^\/api\/admin\/export\.xlsx$/, ({ env, url, email }) => exportXlsx(env, url, email), ADMIN],
  ['GET', /^\/api\/admin\/settings$/, ({ env, email }) => getSettings(env, email), ADMIN],
  ['PUT', /^\/api\/admin\/settings$/, async ({ env, request, email }) => saveSettings(env, await readJson(request), email), ADMIN],
  ['GET', /^\/api\/admin\/catalog$/, ({ env }) => getCatalog(env), ADMIN],
  ['POST', /^\/api\/admin\/classes$/, async ({ env, request, email }) => saveClass(env, null, await readJson(request), { create: true, email }), ADMIN],
  ['PATCH', /^\/api\/admin\/classes\/([a-z0-9-]{1,80})$/, async ({ env, request, m, email }) => saveClass(env, m[1], await readJson(request), { email }), ADMIN],
  ['POST', /^\/api\/admin\/teachers$/, async ({ env, request, email }) => saveTeacher(env, null, await readJson(request), { create: true, email }), ADMIN],
  ['DELETE', /^\/api\/admin\/classes\/([a-z0-9-]{1,80})$/, ({ env, m, email }) => removeClass(env, m[1], email), ADMIN],
  ['DELETE', /^\/api\/admin\/teachers\/([a-z0-9-]{1,80})$/, ({ env, m, email }) => removeTeacher(env, m[1], email), ADMIN],
  ['PATCH', /^\/api\/admin\/teachers\/([a-z0-9-]{1,80})$/, async ({ env, request, m, email }) => saveTeacher(env, m[1], await readJson(request), { email }), ADMIN],
];

const id = m => int(m[1], 'id', { min: 1, max: 1e12 });

async function handleApi(request, env, url) {
  const matches = routes.filter(([, re]) => re.test(url.pathname));
  if (!matches.length) throw new HttpError(404, 'Alamat API tidak ditemukan.');
  const route = matches.find(([method]) => method === request.method);
  if (!route) throw new HttpError(405, 'Metode tidak diizinkan.');
  const [method, re, handler, access] = route;

  if (method !== 'GET' && access !== PUBLIC) requireSameOrigin(request);
  const email = access === ADMIN ? await requireAdmin(request, env) : null;
  const data = await handler({ request, env, url, email, m: url.pathname.match(re) });
  if (data instanceof Response) return data;
  return json(data, { headers: access === PUBLIC ? { 'cache-control': 'public, max-age=30' } : {} });
}

// /admin pages: the login page and its files are open; everything else needs a session.
const OPEN_PAGE = /^\/admin\/(login(\.html)?\/?|assets\/.*)$/;

async function handlePage(request, env, url) {
  if (OPEN_PAGE.test(url.pathname)) return env.ASSETS.fetch(request);
  if (!(await currentAdmin(request, env))) {
    const next = url.pathname + url.search;
    return Response.redirect(`${url.origin}/admin/login${next !== '/admin' && next !== '/admin/' ? `?next=${encodeURIComponent(next)}` : ''}`, 302);
  }
  const res = await env.ASSETS.fetch(request);
  const out = new Response(res.body, res);
  out.headers.set('cache-control', 'no-store');          // signed-in pages are never cached
  return out;
}

// Security headers on every dashboard page and admin API answer: no framing (clickjacking), only our own scripts,
// no referrer leaking the URL, HTTPS only. Inline style attributes are used by the page scripts, hence 'unsafe-inline'
// for styles only.
const CSP = [
  "default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data: blob: https://poisedjakarta.com",
  "connect-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "form-action 'self'", "object-src 'none'",
].join('; ');
function secure(res, url) {
  if (!(url.pathname.startsWith('/admin') || url.pathname.startsWith('/api/admin') || url.pathname.startsWith('/api/auth'))) return res;
  const out = new Response(res.body, res);
  const h = out.headers;
  h.set('x-frame-options', 'DENY');
  h.set('x-content-type-options', 'nosniff');
  h.set('referrer-policy', 'same-origin');
  h.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  h.set('cross-origin-opener-policy', 'same-origin');
  h.set('x-robots-tag', 'noindex, nofollow');
  if (url.protocol === 'https:') h.set('strict-transport-security', 'max-age=31536000');
  if ((h.get('content-type') || '').includes('text/html')) h.set('content-security-policy', CSP);
  return out;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    let res;
    try {
      if (url.pathname.startsWith('/api/')) res = await handleApi(request, env, url);
      else if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) res = await handlePage(request, env, url);
      else return env.ASSETS.fetch(request);
    } catch (err) {
      res = errorResponse(err);
    }
    return secure(res, url);
  },
};
