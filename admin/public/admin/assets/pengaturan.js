// D6 Pengaturan — contact, location, look and the admin emails, as label | control rows in four trays. One Simpan for
// everything that changed; the site follows within a few seconds (src/site-settings.js says where each value lands).
(() => {
  const { api, toast, esc, icon } = Admin;
  const form = document.getElementById('form'), saveBtn = document.getElementById('save');

  let fields = [], base = {}, cur = {}, baseAdmins = [], admins = [], developers = [], me = '', maxAdmins = 3, editing = -1;
  const clone = v => JSON.parse(JSON.stringify(v));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const dirtyKeys = () => Object.keys(cur).filter(k => !same(cur[k], base[k]));
  const adminsDirty = () => !same(admins, baseAdmins);

  const TRAYS = [
    ['kontak', 'Kontak', 'dipakai di tombol WhatsApp, footer dan Contact'],
    ['lokasi', 'Lokasi', 'footer dan halaman Contact'],
    ['tampilan', 'Tampilan', ''],
  ];

  function control(f) {
    const v = cur[f.key];
    switch (f.type) {
      case 'textarea': return `<textarea class="input input--area st-area" data-key="${f.key}" rows="3">${esc(v)}</textarea>`;
      case 'logo': return `<div class="st-logo"><span class="st-logo__mark">POISED JAKARTA</span></div>`;
      case 'announcement': return `<div class="st-ann">
          <label class="tg"><input type="checkbox" class="tg__input" data-ann="on"${v.on ? ' checked' : ''}><span class="tg__track" aria-hidden="true"></span><span class="st-ann__label">Tampil di bagian atas website</span></label>
          <input class="input input--lg" data-ann="text" maxlength="120" value="${esc(v.text)}" placeholder="mis. Studio closed on 25 December. Merry Christmas!">
        </div>`;
      default: {
        const type = f.type === 'email' ? 'email' : f.type === 'url' ? 'url' : 'text';
        const ph = f.type === 'email' ? 'Belum ada' : '';
        return `<input class="input input--lg" type="${type}" data-key="${f.key}" value="${esc(v)}"${ph ? ` placeholder="${ph}"` : ''}${f.type === 'phone' ? ' inputmode="tel"' : ''}>`;
      }
    }
  }

  const rowHTML = (label, hint, ctl, cls = '') => `<div class="st-row${cls}">
      <div class="st-row__label"><span class="st-row__title">${esc(label)}</span>${hint ? `<span class="st-row__hint">${esc(hint)}</span>` : ''}</div>
      <div class="st-row__ctl">${ctl}</div></div>`;

  // the admin list is locked (src/settings.js): shown here, changed by the developer only
  function adminsHTML() {
    const row = (label, hint, e) => rowHTML(label, hint,
      `<div class="st-adm"><span class="st-adm__email">${esc(e)}${e === me ? ' <span class="st-adm__me">kamu</span>' : ''}</span></div>`, ' st-row--admin');
    const rows = admins.map((e, i) => row(`Admin ${i + 1}`, i === 0 ? 'Masuk pakai kode yang dikirim ke email ini.' : '', e)).join('')
      + developers.map(e => row('Developer', 'Akun teknis untuk perawatan dashboard. Aksinya tetap tercatat di riwayat.', e)).join('');
    return `<section class="tray" id="tray-admin">
      <div class="tray__head"><span class="tray__title">Admin</span><span class="tray__meta">${admins.length} admin${developers.length ? ` + ${developers.length} developer` : ''} · dikunci</span></div>
      <div class="tray__card">${rows}
        <p class="st-note">Hanya email di atas yang bisa masuk ke dashboard. Daftarnya dikunci demi keamanan; untuk menambah atau mengganti, hubungi developer.</p>
      </div></section>`;
  }

  // ---------------- Riwayat aktivitas: who did what, newest first; filter by admin; "Muat lagi" for older
  let logItems = [], logMore = false, logActor = '', logActors = [], logLoading = true;
  const logTime = iso => {
    const d = new Date(new Date(iso).getTime() + 7 * 3600e3), ymd = d.toISOString().slice(0, 10);
    return `${Number(ymd.slice(8))} ${['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][Number(ymd.slice(5, 7)) - 1]} · ${d.toISOString().slice(11, 16)}`;
  };
  const shortWho = e => e.split('@')[0];
  function logHTML() {
    return `<section class="tray" id="tray-log">
      <div class="tray__head"><span class="tray__title">Riwayat aktivitas</span><span class="tray__meta">siapa melakukan apa</span>
        <span class="tray__right"><select class="select select--sm" id="log-actor" aria-label="Pilih admin">
          <option value="">Semua admin</option>${logActors.map(a => `<option value="${esc(a)}"${a === logActor ? ' selected' : ''}>${esc(shortWho(a))}</option>`).join('')}</select></span></div>
      <div class="tray__card"><div class="log" id="log-list">${logListHTML()}</div></div></section>`;
  }
  function logListHTML() {
    if (logLoading && !logItems.length) return Admin.loadingHTML('Memuat riwayat…');
    if (!logItems.length) return '<p class="tbl__empty">Belum ada aktivitas.</p>';
    return logItems.map(it => `<div class="log__row">
        <span class="log__who" title="${esc(it.actor)}"><i aria-hidden="true">${esc(shortWho(it.actor)[0].toUpperCase())}</i>${esc(shortWho(it.actor))}</span>
        <span class="log__what">${esc(it.summary)}</span>
        <span class="log__when">${logTime(it.at)}</span></div>`).join('')
      + (logMore ? '<div class="log__more"><button type="button" class="btn" id="log-more">Muat lagi</button></div>' : '');
  }
  async function loadLog(more = false) {
    const q = new URLSearchParams({ limit: 30 });
    if (logActor) q.set('actor', logActor);
    if (more && logItems.length) q.set('before', logItems[logItems.length - 1].id);
    // "Muat lagi" spins; a new filter dims the list until the answer is in
    const moreBtn = more ? document.getElementById('log-more') : null;
    const state = moreBtn ? Admin.busyButton(moreBtn, 'Memuat…') : null;
    const list = document.getElementById('log-list');
    if (!more) list?.classList.add('is-loading-soft');
    logLoading = true;
    try {
      const r = await api(`/api/admin/activity?${q}`);
      logItems = more ? [...logItems, ...r.items] : r.items; logMore = r.more; logActors = r.actors;
    } catch (err) {
      logLoading = false; state?.fail(); list?.classList.remove('is-loading-soft');
      if (more) toast(err.message, { error: true });
      else Admin.inlineError(document.getElementById('log-list'), err, () => loadLog(), { title: 'Riwayat belum bisa dimuat' });
      return;
    }
    logLoading = false;
    const tray = document.getElementById('tray-log');
    if (tray) tray.outerHTML = logHTML();
  }

  function draw() {
    form.innerHTML = TRAYS.map(([g, title, meta]) => `<section class="tray">
        <div class="tray__head"><span class="tray__title">${title}</span>${meta ? `<span class="tray__meta">${meta}</span>` : ''}</div>
        <div class="tray__card">${fields.filter(f => f.group === g).map(f => rowHTML(f.label, f.hint, control(f), f.type === 'textarea' ? ' st-row--top' : '')).join('')}</div>
      </section>`).join('') + dataTrayHTML() + adminsHTML() + logHTML();
    loadData(); loadLog();
  }

  // ---------------- Data peserta: download everything as Excel, clear old months, see how much is stored
  let stats = null;
  const BULAN = Admin.BULAN;
  const longDate = iso => (iso ? `${Number(iso.slice(8))} ${BULAN[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}` : '—');
  const mb = n => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024)).toLocaleString('id-ID')} KB`
    : `${(n / 1048576).toLocaleString('id-ID', { maximumFractionDigits: n < 10485760 ? 1 : 0 })} MB`);
  function monthsAgo(iso, n) {
    const [y, m, d] = iso.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1 - n, 1)), last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
    t.setUTCDate(Math.min(d, last));
    return t.toISOString().slice(0, 10);
  }
  function dataTrayHTML() {
    return `<section class="tray" id="tray-data">
      <div class="tray__head"><span class="tray__title">Data peserta</span><span class="tray__meta">unduh, lalu bersihkan yang lama</span></div>
      <div class="tray__card">
        ${rowHTML('Unduh data', 'File Excel: satu baris per nama, ringkasan per sesi, daftar member dan paket.', `<div class="st-dl">
          <label class="st-dl__f"><span>Dari</span><input class="input input--lg" type="date" id="dl-from"></label>
          <label class="st-dl__f"><span>Sampai</span><input class="input input--lg" type="date" id="dl-to"></label>
          <button type="button" class="btn st-dl__go" id="dl-go">${icon('chart', 16)}Unduh Excel</button></div>`)}
        ${rowHTML('Bersihkan data lama', 'Menghapus sesi, nama, bukti transfer dan paket yang sudah selesai sebelum tanggal itu, untuk selamanya. Paket yang masih berjalan tetap aman. Unduh datanya dulu.', `<div class="st-clr">
          <select class="select input--lg st-clr__sel" id="clr-age" aria-label="Umur data">
            <option value="3">Lebih lama dari 3 bulan</option><option value="6" selected>Lebih lama dari 6 bulan</option><option value="12">Lebih lama dari 12 bulan</option></select>
          <button type="button" class="btn btn--danger st-clr__go" id="clr-go" disabled>Hapus data lama</button>
          <p class="st-clr__sum" id="clr-sum">Menghitung…</p></div>`)}
        ${rowHTML('Penyimpanan', '', '<p class="st-store" id="store">Menghitung…</p>')}
      </div></section>`;
  }
  async function loadData() {
    const months = Number(document.getElementById('clr-age')?.value || 6);
    const today = stats?.today || new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    let before = monthsAgo(today, months);
    try {
      stats = await api(`/api/admin/data?before=${before}`);
      if (before > stats.latest_allowed) { before = stats.latest_allowed; stats = await api(`/api/admin/data?before=${before}`); }
    } catch (err) { toast(err.message, { error: true }); return; }
    const from = document.getElementById('dl-from'), to = document.getElementById('dl-to');
    if (from && !from.value) from.value = stats.first_date || stats.today;
    if (to && !to.value) to.value = stats.last_date || stats.today;
    const o = stats.old, sum = document.getElementById('clr-sum'), go = document.getElementById('clr-go');
    if (o && o.sessions) {
      sum.innerHTML = `Sebelum <b>${longDate(before)}</b>: ${o.sessions} sesi · ${o.bookings} nama · ${o.proofs} bukti transfer${o.proofs ? ` (${mb(o.proof_bytes)})` : ''}`;
      go.disabled = false;
    } else { sum.textContent = `Tidak ada data sebelum ${longDate(before)}.`; go.disabled = true; }
    go.dataset.before = before;
    document.getElementById('store').innerHTML = [
      stats.db_bytes != null ? `Database terpakai <b>${mb(stats.db_bytes)}</b> dari 500 MB` : '',
      `${stats.proofs} bukti transfer${stats.proofs ? ` (${mb(stats.proof_bytes)})` : ''}`,
      `${stats.sessions} sesi · ${stats.bookings} nama${stats.first_date ? ` sejak ${longDate(stats.first_date)}` : ''}`,
    ].filter(Boolean).join('<br>');
  }
  form.addEventListener('change', e => { if (e.target.id === 'clr-age') loadData(); });
  form.addEventListener('click', async e => {
    if (e.target.closest('#dl-go')) {
      const from = document.getElementById('dl-from').value, to = document.getElementById('dl-to').value;
      if (from && to && from > to) { toast('Tanggal "Dari" harus sebelum "Sampai".', { error: true }); return; }
      // made on the server first (a few seconds with many names), then saved: the button says which part it is in
      const btn = e.target.closest('#dl-go'); if (btn.disabled) return;
      const state = Admin.busyButton(btn, 'Menyiapkan file…', { slow: 'Masih menyiapkan file…' });
      try {
        const res = await Admin.send(`/api/admin/export.xlsx?${new URLSearchParams({ ...(from && { from }), ...(to && { to }) })}`, {}, 60000);
        if (!res.ok) { const j = await res.json().catch(() => ({})); throw new Error(j.error || 'File Excel gagal dibuat. Coba lagi.'); }
        const name = (res.headers.get('content-disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'poised-data.xlsx';
        const url = URL.createObjectURL(await res.blob());
        const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        state.done('Terunduh');
        toast(`File ${name} terunduh. Cek folder Downloads.`);
        loadLog();
      } catch (err) { state.fail(); toast(err.message, { error: true }); }
      return;
    }
    const go = e.target.closest('#clr-go');
    if (go && !go.disabled) {
      const o = stats.old, before = go.dataset.before;
      const r = await Admin.confirmAction({
        title: `Hapus data sebelum ${longDate(before)}?`,
        body: `${o.sessions} sesi, ${o.bookings} nama dan ${o.proofs} bukti transfer dihapus untuk selamanya, juga paket yang sudah selesai. Pastikan file Excel-nya sudah diunduh.`,
        confirm: 'Hapus untuk selamanya', busy: 'Menghapus…', done: 'Terhapus',
        busyText: 'Sedang menghapus data lama. Ini bisa makan beberapa detik…',
        run: () => api('/api/admin/data/clear', { method: 'POST', body: { before } }),
      });
      if (!r) return;
      toast(`Terhapus: ${r.deleted.sessions} sesi, ${r.deleted.bookings} nama, ${r.deleted.packages || 0} paket, ${r.deleted.proofs} bukti transfer.`);
      stats = { today: stats.today }; loadData(); loadLog();
    }
  });
  function drawAdmins(focus) {
    document.getElementById('tray-admin').outerHTML = adminsHTML();
    if (focus !== undefined) document.querySelector(`[data-admin="${focus}"]`)?.focus();
    refresh();
  }

  function refresh() { saveBtn.disabled = !dirtyKeys().length && !adminsDirty(); }

  form.addEventListener('input', e => {
    const t = e.target;
    if (t.dataset.key) cur[t.dataset.key] = t.value;
    else if (t.dataset.ann === 'text') cur.announcement = { ...cur.announcement, text: t.value };
    refresh();
  });
  form.addEventListener('change', e => {
    if (e.target.dataset.ann === 'on') { cur.announcement = { ...cur.announcement, on: e.target.checked }; refresh(); }
  });
  form.addEventListener('change', e => { if (e.target.id === 'log-actor') { logActor = e.target.value; loadLog(); } });
  form.addEventListener('click', e => { if (e.target.closest('#log-more')) loadLog(true); });

  async function save() {
    const keys = dirtyKeys();
    const body = {};
    if (keys.length) body.values = Object.fromEntries(keys.map(k => [k, cur[k]]));
    const state = Admin.busyButton(saveBtn, 'Menyimpan…');
    try {
      load(await api('/api/admin/settings', { method: 'PUT', body }));
      state.done('Tersimpan', refresh);
      toast('Pengaturan tersimpan. Website sudah diperbarui.');
      loadLog();
    } catch (err) {
      state.fail(); refresh();
      toast(err.message, { error: true });
    }
  }
  saveBtn.addEventListener('click', save);
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (!saveBtn.disabled) save(); } });
  window.addEventListener('beforeunload', e => { if (dirtyKeys().length || adminsDirty()) { e.preventDefault(); e.returnValue = ''; } });

  // after a save the server tidies values (+62 813 …, @handle): show them, but never change the field under the cursor
  function load(d) {
    fields = d.fields; me = d.me; maxAdmins = d.max_admins;
    base = clone(d.values); cur = clone(d.values);
    baseAdmins = d.admins.slice(); admins = d.admins.slice(); developers = d.developers || []; editing = -1;
    if (!form.querySelector('.tray')) { draw(); refresh(); return; }
    const focused = document.activeElement;
    form.querySelectorAll('[data-key]').forEach(el => { if (el !== focused && el.value !== cur[el.dataset.key]) el.value = cur[el.dataset.key]; });
    drawAdmins();
  }

  Admin.start(async () => load(await api('/api/admin/settings')));
})();
