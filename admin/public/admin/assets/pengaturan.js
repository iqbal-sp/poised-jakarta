// D6 Pengaturan — contact, location, look and the admin emails, as label | control rows in four trays. One Simpan for
// everything that changed; the site follows within a few seconds (src/site-settings.js says where each value lands).
(() => {
  const { api, toast, esc, icon } = Admin;
  const form = document.getElementById('form'), saveBtn = document.getElementById('save');

  let fields = [], base = {}, cur = {}, baseAdmins = [], admins = [], me = '', maxAdmins = 3, editing = -1;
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

  function adminsHTML() {
    const rows = admins.map((e, i) => {
      const mine = e === me;
      const ctl = editing === i
        ? `<div class="st-adm"><input class="input input--lg" type="email" data-admin="${i}" value="${esc(e)}" placeholder="nama@email.com">
             <button type="button" class="btn btn--text" data-adm-done="${i}">Selesai</button></div>`
        : `<div class="st-adm"><span class="st-adm__email">${esc(e) || '<em>belum diisi</em>'}${mine ? ' <span class="st-adm__me">kamu</span>' : ''}</span>
             <span class="st-adm__acts"><button type="button" class="btn btn--text" data-adm-edit="${i}"${mine ? ' disabled title="Email yang sedang dipakai masuk"' : ''}>Ganti</button>
             ${!mine && admins.length > 1 ? `<button type="button" class="btn btn--text btn--danger" data-adm-del="${i}">Hapus</button>` : ''}</span></div>`;
      return rowHTML(`Admin ${i + 1}`, i === 0 ? 'Login pakai kode yang dikirim ke email.' : '', ctl, ' st-row--admin');
    }).join('');
    return `<section class="tray" id="tray-admin">
      <div class="tray__head"><span class="tray__title">Admin</span><span class="tray__meta">maksimal ${maxAdmins}</span>
        <span class="tray__right">${admins.length < maxAdmins ? `<button type="button" class="btn btn--text" data-adm-add>${icon('plus', 16)}Tambah</button>` : ''}</span></div>
      <div class="tray__card">${rows}
        <p class="st-note">Email admin baru harus diverifikasi dulu di Cloudflare (Email Routing › Destination addresses) supaya bisa menerima kode masuk.</p>
      </div></section>`;
  }

  function draw() {
    form.innerHTML = TRAYS.map(([g, title, meta]) => `<section class="tray">
        <div class="tray__head"><span class="tray__title">${title}</span>${meta ? `<span class="tray__meta">${meta}</span>` : ''}</div>
        <div class="tray__card">${fields.filter(f => f.group === g).map(f => rowHTML(f.label, f.hint, control(f), f.type === 'textarea' ? ' st-row--top' : '')).join('')}</div>
      </section>`).join('') + dataTrayHTML() + adminsHTML();
    loadData();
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
        ${rowHTML('Unduh data', 'File Excel: satu baris per nama, plus ringkasan per sesi.', `<div class="st-dl">
          <label class="st-dl__f"><span>Dari</span><input class="input input--lg" type="date" id="dl-from"></label>
          <label class="st-dl__f"><span>Sampai</span><input class="input input--lg" type="date" id="dl-to"></label>
          <button type="button" class="btn st-dl__go" id="dl-go">${icon('chart', 16)}Unduh Excel</button></div>`)}
        ${rowHTML('Bersihkan data lama', 'Menghapus sesi, nama dan bukti transfer sebelum tanggal itu, untuk selamanya. Unduh datanya dulu.', `<div class="st-clr">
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
      const a = document.createElement('a');
      a.href = `/api/admin/export.xlsx?${new URLSearchParams({ ...(from && { from }), ...(to && { to }) })}`;
      a.download = ''; document.body.append(a); a.click(); a.remove();
      toast('Mengunduh file Excel…');
      return;
    }
    const go = e.target.closest('#clr-go');
    if (go && !go.disabled) {
      const o = stats.old, before = go.dataset.before;
      if (!confirm(`Hapus ${o.sessions} sesi, ${o.bookings} nama dan ${o.proofs} bukti transfer sebelum ${longDate(before)}?\n\nIni tidak bisa dibatalkan. Pastikan file Excel-nya sudah diunduh.`)) return;
      go.disabled = true; go.textContent = 'Menghapus…';
      try {
        const r = await api('/api/admin/data/clear', { method: 'POST', body: { before } });
        toast(`Terhapus: ${r.deleted.sessions} sesi, ${r.deleted.bookings} nama, ${r.deleted.proofs} bukti transfer.`);
      } catch (err) { toast(err.message, { error: true }); }
      go.textContent = 'Hapus data lama';
      stats = { today: stats.today }; loadData();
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
    else if (t.dataset.admin !== undefined) admins[Number(t.dataset.admin)] = t.value.trim().toLowerCase();
    refresh();
  });
  form.addEventListener('change', e => {
    if (e.target.dataset.ann === 'on') { cur.announcement = { ...cur.announcement, on: e.target.checked }; refresh(); }
  });
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.dataset.admin !== undefined) { e.preventDefault(); editing = -1; admins = admins.filter(Boolean); drawAdmins(); }
  });
  form.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.admEdit !== undefined) { editing = Number(b.dataset.admEdit); drawAdmins(editing); }
    else if (b.dataset.admDone !== undefined) { editing = -1; admins = admins.filter(Boolean); drawAdmins(); }
    else if (b.dataset.admDel !== undefined) { admins.splice(Number(b.dataset.admDel), 1); editing = -1; drawAdmins(); }
    else if (b.hasAttribute('data-adm-add')) { admins.push(''); editing = admins.length - 1; drawAdmins(editing); }
  });

  async function save() {
    const keys = dirtyKeys();
    const body = {};
    if (keys.length) body.values = Object.fromEntries(keys.map(k => [k, cur[k]]));
    if (adminsDirty()) body.admins = admins.filter(Boolean);
    saveBtn.disabled = true; saveBtn.textContent = 'Menyimpan…';
    try {
      load(await api('/api/admin/settings', { method: 'PUT', body }));
      toast('Tersimpan. Website sudah diperbarui.');
    } catch (err) {
      toast(err.message, { error: true });
      refresh();
    } finally { saveBtn.textContent = 'Simpan'; }
  }
  saveBtn.addEventListener('click', save);
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (!saveBtn.disabled) save(); } });
  window.addEventListener('beforeunload', e => { if (dirtyKeys().length || adminsDirty()) { e.preventDefault(); e.returnValue = ''; } });

  // after a save the server tidies values (+62 813 …, @handle): show them, but never change the field under the cursor
  function load(d) {
    fields = d.fields; me = d.me; maxAdmins = d.max_admins;
    base = clone(d.values); cur = clone(d.values);
    baseAdmins = d.admins.slice(); admins = d.admins.slice(); editing = -1;
    if (!form.querySelector('.tray')) { draw(); refresh(); return; }
    const focused = document.activeElement;
    form.querySelectorAll('[data-key]').forEach(el => { if (el !== focused && el.value !== cur[el.dataset.key]) el.value = cur[el.dataset.key]; });
    drawAdmins();
  }

  Admin.start(async () => load(await api('/api/admin/settings')));
})();
