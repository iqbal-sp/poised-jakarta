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
  // no connection (or the server did not answer at all): one plain message, marked err.network
  const OFFLINE = 'Tidak terhubung ke server. Cek koneksi internet, lalu coba lagi.';
  // a request that gets no answer within its time is stopped: 20 s (60 s for uploads and the Excel file). A change that
  // timed out may or may not have reached the server, so the message says to check before trying again.
  const SLOW_GET = 'Koneksi terlalu lambat, server belum menjawab. Coba lagi.';
  const SLOW_WRITE = 'Koneksi terlalu lambat. Perubahan ini belum pasti tersimpan — muat ulang halaman untuk mengecek, lalu coba lagi.';
  async function send(path, opts = {}, ms = 20000) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    const write = (opts.method || 'GET') !== 'GET';
    try { return await fetch(path, { credentials: 'same-origin', ...opts, signal: ctl.signal }); }
    catch (e) {
      const err = new Error(ctl.signal.aborted ? (write ? SLOW_WRITE : SLOW_GET) : OFFLINE);
      err.network = true; err.timeout = ctl.signal.aborted; err.write = write; throw err;
    } finally { clearTimeout(t); }
  }
  async function api(path, { method = 'GET', body } = {}) {
    const res = await send(path, {
      method,
      headers: body !== undefined ? { 'content-type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (res.status === 401) { location.replace(`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`); throw new Error('Silakan masuk dulu.'); }
    let data = {};
    try { data = await res.json(); } catch { /* empty */ }
    if (!res.ok) { const err = new Error(data.error || 'Terjadi kesalahan. Coba lagi.'); err.status = res.status; throw err; }
    return data;
  }

  // ---- toast: what just happened. A popover, so it sits above open dialogs and bottom sheets (the top layer);
  // shown again each time so the newest is on top. Success leaves after 4 s; an error stays until closed.
  let toastEl, toastTimer, toastOut;
  const canPop = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;
  function hideToast() {
    if (!toastEl) return;
    toastEl.classList.remove('is-on');
    clearTimeout(toastOut);
    toastOut = setTimeout(() => { if (canPop && !toastEl.classList.contains('is-on')) try { toastEl.hidePopover(); } catch { /* already hidden */ } }, 300);
  }
  function toast(msg, { error = false, sticky = error, busy = false } = {}) {
    if (!toastEl) {
      toastEl = document.createElement('div'); toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
      if (canPop) toastEl.popover = 'manual';
      toastEl.addEventListener('click', e => { if (e.target.closest('.toast__x')) hideToast(); });
      document.body.append(toastEl);
    }
    toastEl.innerHTML = `<span class="toast__ic">${busy ? '<span class="spin" aria-hidden="true"></span>' : icon(error ? 'alert' : 'check', 16)}</span><span class="toast__msg">${esc(msg)}</span>`
      + (sticky ? `<button type="button" class="toast__x" aria-label="Tutup">${icon('close', 14)}</button>` : '');
    toastEl.classList.toggle('is-error', error); toastEl.classList.toggle('is-busy', busy);
    toastEl.setAttribute('role', error ? 'alert' : 'status');
    clearTimeout(toastOut);
    if (canPop) { try { toastEl.hidePopover(); } catch { /* not shown */ } try { toastEl.showPopover(); } catch { /* not supported */ } }
    toastEl.classList.remove('is-on'); void toastEl.offsetWidth;            // replay the rise for a new message
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer); if (!sticky) toastTimer = setTimeout(hideToast, busy ? 25000 : 4000);
  }
  // a message for the next page (an action that ends by going somewhere else)
  const toastNext = msg => { try { sessionStorage.setItem('poised-toast', msg); } catch { /* private mode */ } };

  // ---- a button while its action runs: spinner + "Menyimpan…" (after 3 s "Masih menyimpan…"), then ✓ for a moment.
  // const b = busyButton(btn, 'Menyimpan…'); … b.done('Tersimpan', after) | b.fail()
  function busyButton(btn, label = 'Menyimpan…', { slow = `Masih ${label.charAt(0).toLowerCase()}${label.slice(1)}` } = {}) {
    const orig = btn.innerHTML;
    btn.disabled = true; btn.classList.remove('is-done'); btn.classList.add('is-busy'); btn.setAttribute('aria-busy', 'true');
    const set = t => { btn.innerHTML = `<span class="spin" aria-hidden="true"></span><span>${esc(t)}</span>`; };
    set(label);
    const tSlow = setTimeout(() => set(slow), 3000);
    const end = () => { clearTimeout(tSlow); btn.classList.remove('is-busy'); btn.removeAttribute('aria-busy'); };
    return {
      done(text = 'Tersimpan', after) {
        end(); btn.classList.add('is-done'); btn.innerHTML = `${icon('check', 16)}<span>${esc(text)}</span>`;
        setTimeout(() => { btn.classList.remove('is-done'); btn.innerHTML = orig; btn.disabled = false; after?.(); }, 1600);
      },
      fail() { end(); btn.innerHTML = orig; btn.disabled = false; },
    };
  }

  // ---- confirm, then wait, in the same dialog: the question → "Menghapus…" (what is happening, and after 3 s that it is
  // still going) → ✓ and close; a refusal or failure is said in the dialog. Resolves to run()'s result, or null.
  // opts: { title, body, confirm, danger, busy, busyText, done, run, help: { href, label } (shown with a refusal) }
  let cfm;
  function confirmAction(o) {
    if (!cfm) {
      cfm = document.createElement('dialog');
      cfm.className = 'dlg dlg--confirm';
      cfm.setAttribute('aria-labelledby', 'cfm-title');
      cfm.innerHTML = `<div class="dlg__body">
          <div><h2 class="dlg__title" id="cfm-title"></h2><p class="dlg__sub cfm__body" id="cfm-body"></p></div>
          <p class="cfm__status" id="cfm-status" aria-live="polite" hidden></p>
          <div class="cfm__error" id="cfm-error" role="alert" hidden><span class="cfm__error-ic">${icon('alert', 16)}</span><span><span id="cfm-error-text"></span> <a id="cfm-help" hidden></a></span></div>
          <div class="dlg__foot"><span></span><span class="dlg__btns"><button class="btn" type="button" id="cfm-cancel">Batal</button><button class="btn" type="button" id="cfm-go"></button></span></div>
        </div>`;
      document.body.append(cfm);
    }
    const q = id => cfm.querySelector(`#${id}`);
    const go = q('cfm-go'), cancel = q('cfm-cancel'), body = q('cfm-body'), status = q('cfm-status'), errBox = q('cfm-error');
    return new Promise(resolve => {
      let busy = false, finished = false;
      const reset = () => {
        q('cfm-title').textContent = o.title; body.textContent = o.body || ''; body.hidden = !o.body;
        status.hidden = true; errBox.hidden = true;
        go.hidden = false; go.disabled = false; go.className = `btn ${o.danger === false ? 'btn--glaze' : 'btn--danger-solid'}`; go.textContent = o.confirm || 'Hapus';
        cancel.disabled = false; cancel.textContent = 'Batal';
      };
      const finish = v => { if (finished) return; finished = true; cleanup(); resolve(v); };
      const onCancel = e => { if (busy) e.preventDefault(); else finish(null); };      // Esc while it runs does nothing
      const onClose = () => finish(null);
      async function onGo() {
        busy = true; errBox.hidden = true;
        go.disabled = true; cancel.disabled = true;
        go.innerHTML = `<span class="spin" aria-hidden="true"></span><span>${esc(o.busy || 'Menghapus…')}</span>`;
        if (o.busyText) { body.textContent = o.busyText; body.hidden = false; }
        const tSlow = setTimeout(() => { status.textContent = 'Masih memproses, koneksi agak lambat. Jangan tutup halaman ini.'; status.hidden = false; }, 3000);
        try {
          const out = await o.run();
          clearTimeout(tSlow); status.hidden = true;
          go.innerHTML = `${icon('check', 16)}<span>${esc(o.done || 'Selesai')}</span>`; go.classList.add('is-done');
          await new Promise(r => setTimeout(r, 650));
          busy = false; finish(out); closeDialog(cfm);
        } catch (err) {
          clearTimeout(tSlow); status.hidden = true; busy = false;
          const net = !err.status || err.status >= 500;              // nothing reached the server, or it failed: try again
          q('cfm-error-text').textContent = err.timeout ? 'Koneksi terlalu lambat, belum ada jawaban dari server. Aksi ini belum pasti berhasil — tutup dan muat ulang halaman untuk mengecek, atau coba lagi.'
            : net ? 'Belum berhasil. Cek koneksi internet, lalu coba lagi. Tidak ada data yang berubah.' : err.message;
          const help = q('cfm-help');
          help.hidden = net || !o.help; if (o.help && !net) { help.href = o.help.href; help.textContent = o.help.label; }
          errBox.hidden = false;
          if (o.busyText) body.textContent = o.body || '';
          cancel.disabled = false;
          if (net) { go.disabled = false; go.textContent = 'Coba lagi'; cancel.textContent = 'Batal'; }
          else { go.hidden = true; cancel.textContent = 'Tutup'; }
        }
      }
      function cleanup() { go.removeEventListener('click', onGo); cancel.removeEventListener('click', onCancelBtn); cfm.removeEventListener('cancel', onCancel); cfm.removeEventListener('close', onClose); }
      function onCancelBtn() { if (!busy) { finish(null); closeDialog(cfm); } }
      reset();
      go.addEventListener('click', onGo); cancel.addEventListener('click', onCancelBtn);
      cfm.addEventListener('cancel', onCancel); cfm.addEventListener('close', onClose);
      cfm.showModal();
      cancel.focus();
    });
  }

  // ---- a change saved right in a row: the control spins, then ✓ and a short green glow on the row.
  // mark.saving(control) → mark.saved(control, row) | mark.clear(control)
  // what (e.g. "status Intan Sari"): after 3 s a toast says it is still saving, since the control has no room for text
  const mark = {
    saving(el, what) {
      el?.classList.remove('is-ok'); el?.classList.add('is-saving'); el?.setAttribute('aria-busy', 'true');
      if (el) { clearTimeout(el._slow); el._slow = setTimeout(() => toast(`Masih menyimpan${what ? ` ${what}` : ''}… koneksi agak lambat.`, { busy: true }), 3000); }
    },
    saved(el, row) {
      if (el) clearTimeout(el._slow);
      if (el) { el.classList.remove('is-saving'); el.removeAttribute('aria-busy'); el.classList.add('is-ok'); clearTimeout(el._ok); el._ok = setTimeout(() => el.classList.remove('is-ok'), 1400); }
      if (row) { row.classList.remove('row-ok'); void row.offsetWidth; row.classList.add('row-ok'); }
    },
    clear(el) { if (el) clearTimeout(el._slow); el?.classList.remove('is-saving', 'is-ok'); el?.removeAttribute('aria-busy'); },
  };

  // a row that was removed: it folds away before the list is redrawn
  function fadeOut(el) {
    if (!el || REDUCED()) return Promise.resolve();
    const h = el.offsetHeight;
    return el.animate([{ opacity: 1, height: `${h}px` }, { opacity: 0, height: '0px', paddingTop: 0, paddingBottom: 0 }],
      { duration: 320, easing: 'cubic-bezier(.4, 0, .2, 1)', fill: 'forwards' }).finished.catch(() => {});
  }

  // ---- sidebar
  const NAV = [
    ['jadwal', 'Jadwal', 'jadwal', '/admin/'],
    ['member', 'Member', 'member', '/admin/member'],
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
    const short = { kelas: 'Kelas', pengaturan: 'Atur' };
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

    const out = async e => {
      const b = e.currentTarget; b.disabled = true; b.innerHTML = '<span class="spin" aria-hidden="true"></span>Keluar…';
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
  // done() runs once the new content is in place (after the fade when animated), for anything drawn into it
  function swap(el, html, { animate = true, done } = {}) {
    if (!animate || REDUCED() || !el.childElementCount) { el.innerHTML = html; done?.(); return; }
    el._next = html; el._done = done;
    if (el._swapping) return;
    el._swapping = true;
    const out = el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: 'ease-out', fill: 'forwards' });
    out.onfinish = () => {
      el.innerHTML = el._next; el._swapping = false; out.cancel();
      const d = el._done; el._done = null; d?.();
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

  // ---- loading and failing to load, where the content would be
  const loadingHTML = (text = 'Memuat…') => `<p class="loading" role="status"><span class="spin" aria-hidden="true"></span>${esc(text)}</p>`;
  // el: where it failed; retry: what "Coba lagi" runs (it gets the error box back while it works)
  function inlineError(el, err, retry, { title = 'Belum bisa dimuat' } = {}) {
    if (!el) return;
    el.innerHTML = `<div class="inl-err" role="alert"><span class="inl-err__ic">${icon('alert', 18)}</span>
      <div class="inl-err__text"><b>${esc(title)}</b><span>${esc(err?.timeout ? err.message : err?.network ? OFFLINE : err?.message || OFFLINE)}</span></div>
      ${retry ? '<button type="button" class="btn inl-err__go">Coba lagi</button>' : ''}</div>`;
    el.querySelector('.inl-err__go')?.addEventListener('click', e => { busyButton(e.currentTarget, 'Memuat…'); retry(); });
  }
  // the whole page could not load: one card under the title, "Coba lagi" loads the page again
  function pageError(err) {
    const main = document.getElementById('main'); if (!main) { toast(err.message, { error: true }); return; }
    main.querySelectorAll('.loading').forEach(n => n.remove());
    let box = main.querySelector('.page-err');
    if (!box) { box = document.createElement('section'); box.className = 'page-err'; const at = [...main.querySelectorAll('.ph')].find(h => h.offsetParent); if (at) at.after(box); else main.prepend(box); }
    inlineError(box, err, () => location.reload(), { title: 'Halaman ini belum bisa dimuat' });
  }

  async function start(render) {
    let email;
    try {
      const r = await fetch('/api/auth/session', { credentials: 'same-origin' });
      ({ email } = await r.json());
    } catch {                                    // offline: say so (signing in again would not help)
      document.body.classList.add('is-offline-start');
      const main = document.getElementById('main');
      if (main) { main.innerHTML = '<section class="page-err"></section>'; inlineError(main.firstElementChild, { network: true }, () => location.reload(), { title: 'Dashboard belum bisa dibuka' }); }
      return;
    }
    if (!email) { location.replace(`/admin/login?next=${encodeURIComponent(location.pathname + location.search)}`); return; }
    sidebar(email);
    try { const m = sessionStorage.getItem('poised-toast'); if (m) { sessionStorage.removeItem('poised-toast'); setTimeout(() => toast(m), 300); } } catch { /* private mode */ }
    try { await render({ email }); } catch (err) { console.error(err); pageError(err); }
  }

  return { compact, uploadPhoto, preparePhoto, sitePhoto, api, toast, toastNext, busyButton, confirmAction, fadeOut, mark, loadingHTML, inlineError, pageError, OFFLINE, send, icon, esc, fmt, addDays, mondayOf, weekday, HARI, HARI_PENDEK, BULAN, start, setTabs, ink, swap, hideSoft, closeDialog, firstPaint };
})();
