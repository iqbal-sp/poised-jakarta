// Poised admin — shared shell: sidebar, signed-in check, API helper, toast and date helpers. Pages call
// `Admin.start(render)`; render(admin) runs once we know who is signed in.
window.Admin = (() => {
  const icon = window.PoisedIcons;
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  // ---- dates ('YYYY-MM-DD', worked out in UTC so the browser's time zone never matters)
  const d = iso => new Date(`${iso}T00:00:00Z`);
  const iso = date => date.toISOString().slice(0, 10);
  const addDays = (s, n) => { const x = d(s); x.setUTCDate(x.getUTCDate() + n); return iso(x); };
  const weekday = s => d(s).getUTCDay();                      // 0 = Sunday
  const mondayOf = s => addDays(s, -((weekday(s) + 6) % 7));
  const fmt = {
    long: s => `${HARI[weekday(s)]}, ${d(s).getUTCDate()} ${BULAN[d(s).getUTCMonth()]} ${d(s).getUTCFullYear()}`,
    dayLong: s => `${HARI[weekday(s)]}, ${d(s).getUTCDate()} ${BLN[d(s).getUTCMonth()]}`,
    short: s => `${d(s).getUTCDate()} ${BLN[d(s).getUTCMonth()]}`,
    range(a, b) {
      const A = d(a), B = d(b);
      if (A.getUTCMonth() === B.getUTCMonth()) return `${A.getUTCDate()} – ${B.getUTCDate()} ${BLN[B.getUTCMonth()]} ${B.getUTCFullYear()}`;
      return `${A.getUTCDate()} ${BLN[A.getUTCMonth()]} – ${B.getUTCDate()} ${BLN[B.getUTCMonth()]} ${B.getUTCFullYear()}`;
    },
    month: m => { const [y, mo] = m.split('-').map(Number); return `${BULAN[mo - 1]} ${y}`; },
  };

  const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // ---- API
  async function api(path, { method = 'GET', body } = {}) {
    const res = await fetch(path, {
      method, credentials: 'same-origin',
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) { location.replace(`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`); throw new Error('Silakan masuk dulu.'); }
    let data = {};
    try { data = await res.json(); } catch { /* empty */ }
    if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan. Coba lagi.');
    return data;
  }

  // ---- toast
  let toastEl, toastTimer;
  function toast(msg, { error = false } = {}) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); document.body.append(toastEl); }
    toastEl.textContent = msg; toastEl.classList.toggle('is-error', error);
    requestAnimationFrame(() => toastEl.classList.add('is-on'));
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), error ? 4000 : 2200);
  }

  // ---- sidebar
  const NAV = [
    ['jadwal', 'Jadwal', 'jadwal', '/admin/'],
    ['paket', 'Paket', 'wallet', '/admin/paket'],
    ['konten', 'Konten', 'konten', '/admin/konten'],
    ['kelas', 'Kelas & Pengajar', 'pengajar', '/admin/kelas'],
    ['pengaturan', 'Pengaturan', 'pengaturan', '/admin/pengaturan'],
  ];
  function sidebar(email) {
    const page = document.body.dataset.nav;
    const el = document.getElementById('sidebar');
    el.className = 'sb';
    el.innerHTML = `
      <div>
        <div class="sb__brand"><span class="sb__admin">Admin</span><span class="sb__logo">POISED JAKARTA</span></div>
        <nav class="nav" aria-label="Menu admin">
          ${NAV.map(([id, label, ic, href]) => href
            ? `<a class="nav__item${id === page ? ' is-active' : ''}" href="${href}"${id === page ? ' aria-current="page"' : ''}>${icon(ic, 20)}${label}</a>`
            : `<span class="nav__item is-soon" aria-disabled="true">${icon(ic, 20)}${label}<span class="nav__soon">Segera</span></span>`).join('')}
        </nav>
      </div>
      <div class="sb__account">
        <div class="sb__who"><span class="sb__avatar">${esc(email[0].toUpperCase())}</span>
          <span style="min-width:0"><div class="sb__email" title="${esc(email)}">${esc(email)}</div><div class="sb__role">Masuk sebagai admin</div></span></div>
        <button class="sb__logout" type="button">${icon('keluar', 16)}Keluar</button>
      </div>`;
    // phones and tablets (≤ 1024px, app.css): the sidebar gives way to a bottom navigation bar and a slim top bar with
    // the wordmark and the account button (email + Keluar in a small menu)
    const short = { kelas: 'Kelas', pengaturan: 'Pengaturan' };
    const bnav = document.createElement('nav');
    bnav.className = 'bnav'; bnav.setAttribute('aria-label', 'Menu admin');
    bnav.innerHTML = NAV.map(([id, label, ic, href]) =>
      `<a class="bnav__item${id === page ? ' is-active' : ''}" href="${href}"${id === page ? ' aria-current="page"' : ''}>${icon(ic, 22)}<span>${short[id] || label}</span></a>`).join('');
    document.body.append(bnav);
    const top = document.createElement('div');
    top.className = 'mtop';
    top.innerHTML = `<span class="mtop__brand"><span class="sb__admin">Admin</span><span class="mtop__logo">POISED JAKARTA</span></span>
      <button class="mtop__me" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Akun ${esc(email)}">${esc(email[0].toUpperCase())}</button>
      <div class="mtop__menu" hidden><div class="mtop__email">${esc(email)}</div><div class="sb__role">Masuk sebagai admin</div>
        <button class="sb__logout mtop__out" type="button">${icon('keluar', 16)}Keluar</button></div>`;
    document.getElementById('main')?.prepend(top);
    const me = top.querySelector('.mtop__me'), menu = top.querySelector('.mtop__menu');
    me.addEventListener('click', () => { const open = menu.hidden; menu.hidden = !open; me.setAttribute('aria-expanded', String(open)); });
    document.addEventListener('click', e => { if (!menu.hidden && !top.contains(e.target)) { menu.hidden = true; me.setAttribute('aria-expanded', 'false'); } });

    const out = async () => {
      await api('/api/auth/logout', { method: 'POST', body: {} }).catch(() => {});
      location.replace('/admin/login');
    };
    el.querySelector('.sb__logout').addEventListener('click', out);
    top.querySelector('.mtop__out').addEventListener('click', out);
  }

  // true on phones and tablets, where the layout is a single column (keep in step with app.css)
  const compact = () => matchMedia('(max-width: 1024px)').matches;

  const REDUCED = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.22, 1, .36, 1)';

  // ---- tabs that stay in the page: buttons are reused (so colour fades and the ink bar can slide), only their text
  // changes when it has to. items: [{ key, html }]
  function setTabs(tabs, items, active, attr = 'data-key') {
    const have = new Map([...tabs.querySelectorAll('.tab')].map(b => [b.getAttribute(attr), b]));
    let prev = null;
    for (const it of items) {
      let b = have.get(it.key);
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.setAttribute('role', 'tab'); b.setAttribute(attr, it.key); }
      if (b.innerHTML !== it.html) b.innerHTML = it.html;
      const on = it.key === active;
      b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on));
      if (prev ? prev.nextElementSibling !== b : tabs.firstElementChild !== b) prev ? prev.after(b) : tabs.prepend(b);
      prev = b; have.delete(it.key);
    }
    have.forEach(b => b.remove());
    ink(tabs);
  }

  // one oxblood bar under the tabs, moved and sized with transform only
  function ink(tabs) {
    const active = tabs.querySelector('.tab.is-active');
    let bar = tabs.querySelector('.tabs__ink');
    if (!bar) { bar = document.createElement('span'); bar.className = 'tabs__ink'; bar.setAttribute('aria-hidden', 'true'); tabs.append(bar); }
    const at = p => `translateX(${p.x}px) scaleX(${p.w / 100})`;       // the bar is 100px wide; scale = tab width
    if (!active) { bar.style.transform = 'scaleX(0)'; return; }
    const to = { x: active.offsetLeft, w: active.offsetWidth };
    const first = !tabs._ink;
    if (first) { bar.style.transition = 'none'; bar.style.transform = at(to); bar.getBoundingClientRect(); bar.style.transition = ''; }
    else bar.style.transform = at(to);
    tabs._ink = to;
    // tabs that scroll sideways (phones): keep the chosen one in view
    if (tabs.scrollWidth > tabs.clientWidth + 1) {
      tabs.scrollTo({ left: to.x - (tabs.clientWidth - to.w) / 2, behavior: first || REDUCED() ? 'auto' : 'smooth' });
    }
  }

  // the bar follows its tab when the window (or a phone's rotation) changes the layout
  let inkFrame = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(inkFrame);
    inkFrame = requestAnimationFrame(() => document.querySelectorAll('.tabs').forEach(t => { if (t._ink) { t._ink = null; ink(t); } }));
  });

  // ---- swap a block's content with a short crossfade (out 110 ms, in 260 ms). Quick repeated calls only show the last.
  function swap(el, html, { animate = true } = {}) {
    if (!animate || REDUCED() || !el.childElementCount) { el.innerHTML = html; return; }
    el._next = html;
    if (el._swapping) return;
    el._swapping = true;
    const out = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-out', fill: 'forwards' });
    out.onfinish = () => {
      el.innerHTML = el._next; el._swapping = false; out.cancel();
      el.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
    };
  }

  // ---- popovers and dialogs leave softly too
  function hideSoft(el, done) {
    if (REDUCED() || el.hidden) { el.hidden = true; done?.(); return; }
    el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-4px) scale(.98)' }], { duration: 140, easing: 'ease-in' })
      .onfinish = () => { el.hidden = true; done?.(); };
  }
  function closeDialog(dlg) {
    if (REDUCED() || !dlg.open) { dlg.close(); return; }
    const sheet = compact();                    // phones and tablets: dialogs are bottom sheets and slide back down
    dlg.animate(sheet ? [{ transform: 'none' }, { transform: 'translateY(100%)' }]
      : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(4px) scale(.98)' }],
    { duration: sheet ? 260 : 150, easing: sheet ? 'cubic-bezier(.4, 0, 1, 1)' : 'ease-in' })
      .onfinish = () => dlg.close();
  }

  // first paint of a page: the stat cards rise and the dot columns grow once; never again on later updates
  function firstPaint(el) { el.classList.add('is-first'); setTimeout(() => el.classList.remove('is-first'), 1400); }

  // ---- photos: checked, cropped (square) or just resized to px on the long side, WebP (JPEG where the browser can't
  // make WebP), then uploaded. Resolves to the photo's URL.
  async function uploadPhoto(file, opts = {}) {
    const blob = await preparePhoto(file, opts);
    const res = await fetch('/api/admin/media', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': blob.type }, body: blob });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Foto gagal diunggah.');
    await new Promise(r => { const pre = new Image(); pre.onload = pre.onerror = r; pre.src = data.url; });   // shown at once
    return data.url;
  }
  async function preparePhoto(file, { px = 1200, square = false, quality = 0.86 } = {}) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Pilih foto JPG atau PNG.');
    if (file.size > 5 * 1024 * 1024) throw new Error('Foto terlalu besar (maks 5 MB).');
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    let sw = bmp.width, sh = bmp.height;
    if (square) sw = sh = Math.min(bmp.width, bmp.height);
    const k = Math.min(1, px / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, (bmp.width - sw) / 2, (bmp.height - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    bmp.close?.();
    let blob = await new Promise(r => c.toBlob(r, 'image/webp', quality));
    if (!blob || blob.type !== 'image/webp') blob = await new Promise(r => c.toBlob(r, 'image/jpeg', quality));
    return blob;
  }

  // the site's own images live on the site; while working locally show them from the live site
  const sitePhoto = v => (v && v.startsWith('/assets/') && location.hostname !== 'poisedjakarta.com' ? `https://poisedjakarta.com${v}` : v);

  async function start(render) {
    const { email } = await fetch('/api/auth/session', { credentials: 'same-origin' }).then(r => r.json()).catch(() => ({}));
    if (!email) { location.replace(`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`); return; }
    sidebar(email);
    try { await render({ email }); } catch (err) { toast(err.message, { error: true }); console.error(err); }
  }

  return { compact, uploadPhoto, preparePhoto, sitePhoto, api, toast, icon, esc, fmt, addDays, mondayOf, weekday, HARI, HARI_PENDEK, BULAN, start, setTabs, ink, swap, hideSoft, closeDialog, firstPaint };
})();
