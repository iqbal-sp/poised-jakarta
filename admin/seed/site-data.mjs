// Reads the website's own data files (browser scripts) in a small sandbox, for the seed and the schedule sync:
//   prototypes/home-v1/details.js        → CATS (classes per category), TEACHERS, classFor(scheduleName)
//   prototypes/home-v1/schedule-data.js  → RELEASES (the weeks the studio has released)
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const site = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'prototypes', 'home-v1');

export function loadSiteData() {
  const stub = () => new Proxy(function () {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : stub()),
    apply: () => stub(),
    construct: () => stub(),
  });
  const window = {
    matchMedia: () => ({ matches: false, addEventListener() {}, addListener() {} }),
    addEventListener() {}, removeEventListener() {},
    location: { search: '', hash: '', href: 'http://localhost/' },
    document: stub(), navigator: { userAgent: 'node' }, requestAnimationFrame() {},
  };
  window.window = window;
  const ctx = vm.createContext({ window, document: window.document, matchMedia: window.matchMedia, location: window.location,
    navigator: window.navigator, requestAnimationFrame() {}, setTimeout, clearTimeout, console, URLSearchParams, Intl, Date });

  // details.js keeps its lists private: expose them for this read only (the file on disk is not changed)
  const details = readFileSync(join(site, 'details.js'), 'utf8')
    .replace('window.PoisedDetails = {', 'window.__CATS = CATS; window.__TEACHERS = TEACHERS; window.PoisedDetails = {');
  vm.runInContext(details, ctx, { filename: 'details.js' });
  vm.runInContext(readFileSync(join(site, 'schedule-data.js'), 'utf8'), ctx, { filename: 'schedule-data.js' });

  const CATS = window.__CATS, TEACHERS = window.__TEACHERS, RELEASES = window.PoisedSchedule?.RELEASES, classFor = window.PoisedDetails?.classFor;
  if (!CATS || !TEACHERS || !RELEASES || !classFor) throw new Error('Could not read the site data files');
  return { CATS, TEACHERS, RELEASES, classFor };
}

// ---- small helpers shared by the generators
export const q = v => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
export const json = v => q(JSON.stringify(v));
export const slug = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const weekday = iso => { const d = new Date(`${iso}T00:00:00Z`).getUTCDay(); return d === 0 ? 7 : d; };   // 1 = Monday … 7 = Sunday
export const jakartaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
