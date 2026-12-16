// poisedjakarta.com — serves the static site (dist/) and brings in what the admins changed in the dashboard:
//   · menu Konten: text and photos swapped into the page as it is served (admin/src/site-content.js)
//   · menu Pengaturan: WhatsApp, Instagram, Maps link, address, hours, email, announcement bar (site-settings.js)
//   · menu Kelas & Pengajar: window.PoisedCatalog in <head> of the pages with the class guide, which details.js,
//     teachers.js and m.js apply over their own lists (admin/src/catalog.js → siteCatalog)
//   · menu Jadwal: window.PoisedReleases on the pages with the schedule, which schedule-data.js shows instead of its
//     own weeks — once settings.site_schedule_sync is off (admin/src/schedule.js → siteReleases)
// Only the page URLs listed under run_worker_first in wrangler.jsonc come through here; every script, style and image
// is served straight from static assets. If reading the database fails, the page is served exactly as it is in dist/.
import { pageOf, applyContent, FIELDS } from '../../admin/src/site-content.js';
import { siteCatalog } from '../../admin/src/catalog.js';
import { changedSettings, settingsRules } from '../../admin/src/site-settings.js';
import { siteReleases } from '../../admin/src/schedule.js';

const GUIDE_PAGES = new Set(['index', 'm', 'schedule', 'm-schedule']);   // the pages that load details.js
const FRESH_MS = 5_000;                 // a save in the dashboard shows on the site within a few seconds
let memo = { at: 0, data: null };

async function load(db) {
  if (memo.data && Date.now() - memo.at < FRESH_MS) return memo.data;
  const [{ results }, catalog, { results: set }, releases] = await Promise.all([
    db.prepare('SELECT key, value FROM content').all(), siteCatalog(db), db.prepare('SELECT key, value FROM settings').all(), siteReleases(db),
  ]);
  const saved = {};
  for (const r of set) { try { saved[r.key] = JSON.parse(r.value); } catch { /* skip */ } }
  const settings = settingsRules(changedSettings(saved));
  const values = {};
  for (const r of results) {
    if (!FIELDS[r.key]) continue;
    try { values[r.key] = JSON.parse(r.value); } catch { /* skip */ }
  }
  memo = { at: Date.now(), data: { values, catalog, settings, releases } };
  return memo.data;
}

// JSON that is safe inside <script>
const scriptJson = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const page = request.method === 'GET' ? pageOf(url.pathname) : null;
    if (!page || !env.DB) return env.ASSETS.fetch(request);

    let data;
    try { data = await load(env.DB); } catch (err) { console.error('dashboard data', err); return env.ASSETS.fetch(request); }
    const catalog = GUIDE_PAGES.has(page) ? data.catalog : null;
    const releases = GUIDE_PAGES.has(page) ? data.releases : null;          // the same pages load schedule-data.js
    const { settings } = data;
    if (!Object.keys(data.values).length && !catalog && !releases && !settings.rules.length) return env.ASSETS.fetch(request);

    // Ask for the full page (no 304): the browser's copy may hold older dashboard data even when the file is unchanged.
    const plain = new Request(request);
    plain.headers.delete('if-none-match');
    plain.headers.delete('if-modified-since');
    const res = await env.ASSETS.fetch(plain);
    if (res.status !== 200 || !(res.headers.get('content-type') || '').includes('text/html')) return res;

    // uploaded photos are served by the admin Worker, which is routed on the bare domain only
    const mediaOrigin = url.hostname === 'www.poisedjakarta.com' ? 'https://poisedjakarta.com' : '';
    let out = applyContent(res, page, data.values, { mediaOrigin });
    if (settings.rules.length || settings.head.length) {
      const rw = new HTMLRewriter();
      for (const [sel, h] of settings.rules) rw.on(sel, h);
      if (settings.head.length) rw.on('head', { element(el) { el.prepend(settings.head.join(''), { html: true }); } });
      out = rw.transform(out);
    }
    if (catalog) {
      const k = !mediaOrigin ? catalog : {                    // a copy: the memo is shared between requests
        classes: catalog.classes.map(c => (c.img ? { ...c, img: mediaOrigin + c.img } : c)),
        teachers: catalog.teachers.map(t => (t.photo ? { ...t, photo: mediaOrigin + t.photo } : t)),
      };
      const tag = `<script>window.PoisedCatalog=${scriptJson(k)};</script>`;
      out = new HTMLRewriter().on('head', { element(el) { el.append(tag, { html: true }); } }).transform(out);
    }
    if (releases) {
      const tag = `<script>window.PoisedReleases=${scriptJson(releases)};</script>`;
      out = new HTMLRewriter().on('head', { element(el) { el.append(tag, { html: true }); } }).transform(out);
    }
    if (out === res) return res;
    const headers = new Headers(out.headers);
    headers.delete('etag');
    headers.delete('last-modified');
    headers.set('cache-control', 'no-cache');
    return new Response(out.body, { status: out.status, statusText: out.statusText, headers });
  },
};
