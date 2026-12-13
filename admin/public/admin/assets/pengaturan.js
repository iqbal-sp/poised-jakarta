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
      </section>`).join('') + adminsHTML();
  }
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
