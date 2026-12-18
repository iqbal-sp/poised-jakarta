// Menu Pengaturan: the studio's contact details and general settings, and how each one reaches every page of the site.
//
// Like Konten, the site's own HTML is the default: the site Worker changes a page only for a setting whose saved value
// differs from `def` below. Links (wa.me, Instagram, Google Maps) are rewritten wherever they appear; the scripts that
// build WhatsApp links themselves (details.js, schedule-data.js, pricing-data.js, contact.js, m-contact.js) read
// window.PoisedSettings.wa, which the Worker adds only when the number changed.

export const SITE_WA = '628138854545';
export const SITE_IG = 'poisedjakarta';
export const SITE_MAPS = 'https://maps.app.goo.gl/wKiFP6XiaYQsVHo19';
const SITE_ADDRESS = 'Treasury Office Tower, 1B\nJl. Jend. Sudirman Kav. 52-53, Lot 28 District 8\nSenayan, Jakarta Selatan 12190';

// group: the tray it sits in. type: phone · handle · email · text · textarea · url · announcement · logo (no input)
export const SETTINGS = [
  { key: 'whatsapp', group: 'kontak', label: 'WhatsApp', hint: 'Nomor untuk semua tombol booking.', type: 'phone', def: SITE_WA },
  { key: 'instagram', group: 'kontak', label: 'Instagram', type: 'handle', def: SITE_IG },
  { key: 'email', group: 'kontak', label: 'Email', hint: 'Tampil di footer. Kosongkan jika tidak dipakai.', type: 'email', def: '' },
  { key: 'address', group: 'lokasi', label: 'Alamat', hint: 'Satu baris di sini = satu baris di footer.', type: 'textarea', def: SITE_ADDRESS, max: 200 },
  { key: 'opening_hours', group: 'lokasi', label: 'Jam buka', hint: 'Tampil sebagai “Opening hours — …”.', type: 'text', def: 'check WhatsApp for updates', max: 80 },
  { key: 'maps_url', group: 'lokasi', label: 'Link Google Maps', hint: 'Tombol “Open in Maps” membuka link ini.', type: 'url', def: SITE_MAPS },
  { key: 'logo', group: 'tampilan', label: 'Logo', hint: 'Website menulis namanya dengan huruf Svetze, belum dari file logo.', type: 'logo' },
  { key: 'announcement', group: 'tampilan', label: 'Pengumuman', hint: 'Baris tipis di atas semua halaman.', type: 'announcement', def: { on: false, text: '' } },
];
export const SETTING = Object.fromEntries(SETTINGS.map(s => [s.key, s]));
export const MAX_ADMINS = 2;   // the studio's two accounts; the list is changed by the developer only (README)

// ---- formats
export const waDigits = v => {
  let d = String(v).replace(/\D/g, '');
  if (d.startsWith('0')) d = `62${d.slice(1)}`;
  return d;
};
export const waDisplay = d => {          // 628138854545 → +62 813 8854 545
  const n = d.replace(/^62/, '');
  return `+62 ${n.slice(0, 3)} ${n.slice(3, 7)} ${n.slice(7)}`.trim();
};

export function cleanSetting(key, value) {
  const s = SETTING[key];
  if (!s || s.type === 'logo') throw new Error(`Pengaturan "${key}" tidak dikenal.`);
  if (s.type === 'announcement') {
    if (!value || typeof value !== 'object') throw new Error('Pengumuman tidak valid.');
    const text = typeof value.text === 'string' ? value.text.replace(/\s+/g, ' ').trim() : '';
    if (text.length > 120) throw new Error('Pengumuman terlalu panjang (maks 120 karakter).');
    if (value.on && !text) throw new Error('Tulis isi pengumuman dulu, atau matikan tombol Tampil.');
    return { on: !!value.on, text };
  }
  if (typeof value !== 'string') throw new Error(`${s.label} harus berupa teks.`);
  const v = value.trim();
  switch (s.type) {
    case 'phone': {
      const d = waDigits(v);
      if (!/^62\d{8,13}$/.test(d)) throw new Error('Nomor WhatsApp tidak valid. Contoh: +62 813 8854 545.');
      return d;
    }
    case 'handle': {
      const h = v.replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
      if (!/^[A-Za-z0-9._]{1,30}$/.test(h)) throw new Error('Akun Instagram tidak valid. Contoh: @poisedjakarta.');
      return h;
    }
    case 'email':
      if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) throw new Error('Email tidak valid.');
      return v.toLowerCase();
    case 'url':
      if (!/^https:\/\/[^\s]+$/.test(v) || v.length > 300) throw new Error('Link Google Maps harus diawali https://.');
      return v;
    case 'textarea': {
      const lines = v.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
      if (!lines.length) throw new Error(`${s.label} wajib diisi.`);
      const out = lines.join('\n');
      if (out.length > s.max) throw new Error(`${s.label} terlalu panjang (maks ${s.max} karakter).`);
      return out;
    }
    default: {
      const t = v.replace(/\s+/g, ' ');
      if (!t) throw new Error(`${s.label} wajib diisi.`);
      if (t.length > (s.max || 120)) throw new Error(`${s.label} terlalu panjang.`);
      return t;
    }
  }
}

export function cleanAdmins(list, me) {
  if (!Array.isArray(list)) throw new Error('Daftar admin tidak valid.');
  const out = [...new Set(list.map(e => String(e || '').trim().toLowerCase()).filter(Boolean))];
  if (!out.length) throw new Error('Minimal satu admin.');
  if (out.length > MAX_ADMINS) throw new Error(`Maksimal ${MAX_ADMINS} email admin.`);
  for (const e of out) if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw new Error(`Email admin “${e}” tidak valid.`);
  if (me && !out.includes(me)) throw new Error('Email yang sedang kamu pakai masuk tidak bisa dihapus dari sini.');
  return out;
}

// ---- the site Worker
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// saved: { key: value } as stored. Returns only the settings that differ from the site's own.
export function changedSettings(saved) {
  const out = {};
  for (const s of SETTINGS) if (s.key in saved && s.def !== undefined && !same(saved[s.key], s.def)) out[s.key] = saved[s.key];
  return out;
}

const BAR_CSS = `.pj-bar{position:fixed;top:0;left:0;right:0;z-index:48;height:34px;display:flex;align-items:center;justify-content:center;padding:0 96px;
background:#770E17;color:#FEF6EB;font:500 12px/1.2 "Acumin Variable Concept","Acumin Pro",system-ui,sans-serif;letter-spacing:.02em;
transition:transform .5s cubic-bezier(.22,1,.36,1)}.pj-bar p{margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pj-bar-gone .pj-bar{transform:translateY(-100%)}
.header,.m-header{transition:top .5s cubic-bezier(.22,1,.36,1)}html:not(.pj-bar-gone) .header,html:not(.pj-bar-gone) .m-header{top:34px}
@media (max-width:600px){.pj-bar{padding:0 16px;justify-content:flex-start}html:not(.pj-bar-gone) .m-header{top:34px}}
@media (prefers-reduced-motion:reduce){.pj-bar,.header,.m-header{transition:none}}`;
const BAR_JS = `(function(){var h=document.documentElement;function f(){h.classList.toggle('pj-bar-gone',(window.scrollY||0)>40)}addEventListener('scroll',f,{passive:true});f()})();`;

// HTMLRewriter rules [selector, handler] + extra <head> markup, for one page.
export function settingsRules(changed) {
  const rules = [], head = [];
  const swapHref = (match, to) => ({ element(el) { const h = el.getAttribute('href'); if (h) el.setAttribute('href', to(h)); } });

  if (changed.whatsapp) {
    const d = changed.whatsapp, shown = waDisplay(d), old = waDisplay(SITE_WA);
    rules.push([`a[href*="wa.me/${SITE_WA}"]`, swapHref(null, h => h.replace(`wa.me/${SITE_WA}`, `wa.me/${d}`))]);
    rules.push([`a[href*="wa.me/"] .ct__main`, { element(el) { el.setInnerContent(shown); } }]);
    rules.push([`a[href*="wa.me/"] .m-ct__main`, { element(el) { el.setInnerContent(shown); } }]);
    // text chunks arrive as source HTML (&amp; still encoded), so they go back in as HTML
    rules.push(['.notice__body', { text(t) { if (t.text.includes(old)) t.replace(t.text.split(old).join(shown), { html: true }); } }]);
    head.push(`<script>window.PoisedSettings=Object.assign(window.PoisedSettings||{},{wa:${JSON.stringify(d)}});</script>`);
  }
  if (changed.instagram) {
    const h = changed.instagram;
    rules.push([`a[href="https://www.instagram.com/${SITE_IG}/"]`, { element(el) { el.setAttribute('href', `https://www.instagram.com/${h}/`); } }]);
    for (const sel of [`a[href*="instagram.com/"] .ct__main`, `a[href*="instagram.com/"] .m-ct__main`, '.yw__eyebrow'])
      rules.push([sel, { element(el) { el.setInnerContent(`@${h}`); } }]);
  }
  if (changed.maps_url) rules.push([`a[href="${SITE_MAPS}"]`, { element(el) { el.setAttribute('href', changed.maps_url); } }]);
  if (changed.address) {
    const html = changed.address.split('\n').map(esc).join('<br>');
    rules.push(['address.ft__text', { element(el) { el.setInnerContent(html, { html: true }); } }]);
    rules.push(['address.m-ft__text', { element(el) { el.setInnerContent(html, { html: true }); } }]);
  }
  if (changed.opening_hours !== undefined) {
    const t = `Opening hours — ${changed.opening_hours}`;
    for (const sel of ['.ft__text--dim', '.m-ft__text--dim', '.ct__note--dim', '.m-ct__note--dim'])
      rules.push([sel, { element(el) { el.setInnerContent(t); } }]);
  }
  if (changed.email) {
    const e = esc(changed.email);
    rules.push(['.ft__text--dim', { element(el) { el.after(`<p class="ft__text"><a class="ft__link" href="mailto:${e}">${e}</a></p>`, { html: true }); } }]);
    rules.push(['.m-ft__text--dim', { element(el) { el.after(`<p class="m-ft__text"><a href="mailto:${e}">${e}</a></p>`, { html: true }); } }]);
  }
  if (changed.announcement?.on && changed.announcement.text) {
    const bar = `<div class="pj-bar" role="note"><p>${esc(changed.announcement.text)}</p></div>`;
    head.push(`<style>${BAR_CSS}</style>`);
    rules.push(['body', { element(el) { el.prepend(bar + `<script>${BAR_JS}</script>`, { html: true }); } }]);
  }
  return { rules, head };
}
