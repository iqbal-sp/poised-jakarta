// D2 Detail sesi: who is booked (Peserta / Waitlist / Batal), status and "show name" saved on change, add a name,
// raise the next person from the waitlist when a spot opens, and "Ubah sesi ini" (teacher, kuota, cancel — this date only).
Admin.start(async () => {
  const { api, toast, icon, esc, fmt, mondayOf, setTabs, swap, closeDialog } = Admin;
  const $ = id => document.getElementById(id);
  const id = new URLSearchParams(location.search).get('id');
  if (!/^\d+$/.test(id || '')) { location.replace('/admin/'); return; }

  let data = null, tab = 'peserta', options = null, shownKey = null;
  const STATUS = [['ditahan', 'Ditahan'], ['lunas', 'Lunas'], ['waitlist', 'Waitlist'], ['batal', 'Batal']];
  // a name paid by a package: Paket (= Lunas) or Tidak datang (the credit is still used, as the FAQ says)
  const STATUS_PKG = [['lunas', 'Paket'], ['lunas:tidak', 'Tidak datang'], ['waitlist', 'Waitlist'], ['batal', 'Batal']];
  const statusVal = b => (b.package_id && b.status === 'lunas' && b.attended === 'tidak' ? 'lunas:tidak' : b.status);
  const statusCls = b => { const v = statusVal(b); return !b.package_id ? b.status : v === 'lunas' ? 'paket' : v === 'lunas:tidak' ? 'tidak' : v; };
  const statusHTML = b => `<select class="status-select is-${statusCls(b)}" data-field="status" aria-label="Status ${esc(b.name)}">${
    (b.package_id ? STATUS_PKG : STATUS).map(([v, l]) => `<option value="${v}"${v === statusVal(b) ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const shortD = d => (d ? fmt.short(d) : '');
  // the package of a name: what is left, a link to it
  const pkgCell = b => `<a class="pkg-chip${b.package.left <= 0 ? ' is-out' : ''}" href="/admin/paket?id=${b.package.id}" title="${esc(b.package.label)}${b.package.expires ? ` · berlaku s/d ${esc(shortD(b.package.expires))}` : ''}${b.credit_back ? ' · kredit sesi ini dikembalikan' : ''}">${icon('wallet', 14)}<span>Sisa ${Math.max(0, b.package.left)}/${b.package.credits}</span></a>`;
  // someone written down without a package who has one that can pay for this session
  const useCell = b => (b.can_use ? `<button type="button" class="pkg-use" data-use="${b.can_use.id}" title="${esc(b.can_use.label)}">${icon('wallet', 12)}Pakai paket · sisa ${b.can_use.left}</button>` : '');
  // bukti transfer: a small button per name — upload one, or see the one there is
  const proofCell = b => (b.proof_at
    ? `<button type="button" class="proof is-done" data-proof="view" aria-label="Lihat bukti transfer ${esc(b.name)}">${icon('image', 14)}<span>Lihat bukti</span></button>`
    : `<button type="button" class="proof" data-proof="up" aria-label="Upload bukti transfer ${esc(b.name)}">${icon('plus', 14)}<span>Bukti</span></button>`);

  // PIC: the admin who wrote the name down (from the login email, never typed); the last one who changed it in the tooltip
  const who = e => (e ? e.split('@')[0] : '');
  function picCell(b) {
    const by = b.created_by || b.updated_by;                // names from before PIC existed show who last changed them
    if (!by) return '<span class="b-pic is-none" title="Dicatat sebelum ada PIC">—</span>';
    const tip = b.created_by
      ? `Dicatat oleh ${b.created_by}${b.updated_by && b.updated_by !== b.created_by ? ` · diubah terakhir oleh ${b.updated_by}` : ''}`
      : `Diubah terakhir oleh ${b.updated_by}`;
    return `<span class="b-pic" title="${esc(tip)}"><i aria-hidden="true">${esc(who(by)[0].toUpperCase())}</i><span class="b-pic__name">${esc(who(by))}</span></span>`;
  }

  // a phone number opens a WhatsApp chat (0812… and +62 812… both work)
  function waLink(phone) {
    if (!phone) return '—';
    let d = String(phone).replace(/\D/g, '');
    if (d.startsWith('0')) d = `62${d.slice(1)}`;
    if (d.length < 9) return esc(phone);
    return `<a class="b-wa" href="https://wa.me/${d}" target="_blank" rel="noopener" aria-label="Chat WhatsApp ${esc(phone)}">${icon('whatsapp', 14)}<span>${esc(phone)}</span></a>`;
  }

  function render() {
    const s = data.session;
    document.title = `${s.title} · Admin Poised Jakarta`;
    $('back').innerHTML = `${icon('back', 16)}Jadwal`;
    $('back').href = `/admin/?start=${mondayOf(s.date)}&day=${s.date}`;
    $('title').textContent = s.title;

    const filledPill = s.status === 'cancelled' ? '<span class="pill pill--dibatalkan">Dibatalkan</span>' : s.full ? '<span class="pill pill--penuh">Penuh</span>' : '';
    $('facts').innerHTML = [
      ['Tanggal', fmt.long(s.date)], ['Jam', `${s.start} – ${s.end}`], ['Pengajar', s.teacher?.name || '—'],
      ['Terisi', `${s.filled} / ${s.capacity} ${filledPill}`],
    ].map(([k, v]) => `<div class="fact"><span class="fact__k">${k}</span><span class="fact__v">${k === 'Terisi' ? v : esc(v)}</span></div>`).join('');

    // phones: one summary card instead of the four facts — date, time · teacher, and how full it is
    const pct = s.capacity ? Math.min(100, Math.round(s.filled / s.capacity * 100)) : 0;
    const state = s.status === 'cancelled' ? '<span class="pill pill--dibatalkan">Dibatalkan</span>'
      : s.full ? '<span class="sum__badge">Penuh</span>' : `<span class="sum__free">${s.capacity - s.filled} spot kosong</span>`;
    $('summary').innerHTML = `
      <p class="sum__date">${esc(fmt.long(s.date))}</p>
      <p class="sum__when"><span class="sum__time">${esc(s.start)} – ${esc(s.end)}</span>${s.teacher ? `<span class="sum__who"> · ${esc(s.teacher.name)}</span>` : ''}</p>
      <div class="sum__bar${s.full ? ' is-full' : ''}"><i style="width:${pct}%"></i></div>
      <div class="sum__foot"><span><b>${s.filled}</b> dari ${s.capacity} spot terisi</span>${state}</div>`;

    // a spot opened and people are waiting → offer to raise the first one
    const free = s.capacity - s.filled, next = data.waitlist[0];
    $('spot-note').hidden = !(s.status === 'scheduled' && free > 0 && next);
    if (next) $('spot-text').innerHTML = `Ada ${free} spot kosong. Naikkan <b>${esc(next.name)}</b> dari waitlist? Lalu kabari dia lewat WhatsApp.`;

    const tabs = [['peserta', 'Peserta', data.participants.length], ['waitlist', 'Waitlist', data.waitlist.length]];
    if (data.cancelled.length) tabs.push(['batal', 'Batal', data.cancelled.length]);
    tabs.push(['riwayat', 'Riwayat', null]);
    if (!tabs.some(t => t[0] === tab)) tab = 'peserta';
    setTabs($('tabs'), tabs.map(([k, l, n]) => ({ key: k, html: n === null ? l : `${l} <b>${n}</b>` })), tab, 'data-tab');
    $('add-open').innerHTML = `${icon('plus', 16)}Tambah nama`;
    $('edit-session').hidden = false;

    document.querySelector('.b-hint').hidden = tab === 'riwayat';
    if (tab === 'riwayat') { drawLog(); return; }
    const list = tab === 'peserta' ? data.participants : tab === 'waitlist' ? data.waitlist : data.cancelled;
    if (tab === 'peserta') { $('tray-title').textContent = `${list.length} orang`; $('tray-meta').textContent = ''; }
    if (tab === 'waitlist') { $('tray-title').textContent = `${list.length} menunggu`; $('tray-meta').textContent = list.length ? 'urut sesuai waktu ditambahkan' : ''; }
    if (tab === 'batal') { $('tray-title').textContent = `${list.length} batal`; $('tray-meta').textContent = 'tidak tampil di website'; }

    // the table: same people in the same tab → only the changed controls update (the status colour fades);
    // another tab or someone moved in/out → a short crossfade to the new list
    const key = `${tab}:${list.map(b => `${b.id}${b.package_id ? `p${b.package.left}` : ''}${b.can_use ? 'c' : ''}`).join(',')}`;
    if (key === shownKey) {
      for (const b of list) {
        const row = $('table').querySelector(`[data-id="${b.id}"]`); if (!row) continue;
        row.classList.remove('is-saving');
        const sel = row.querySelector('[data-field="status"]'); sel.disabled = false; sel.value = statusVal(b); sel.className = `status-select is-${statusCls(b)}`;
        const chk = row.querySelector('[data-field="show_name"]'); chk.disabled = false; chk.checked = b.show_name;
        const pc = row.querySelector('.b-proof'), ph = b.package_id ? pkgCell(b) : proofCell(b); if (pc && pc.innerHTML !== ph) pc.innerHTML = ph;
        const pk = row.querySelector('.b-picwrap'), pv = picCell(b); if (pk && pk.innerHTML !== pv) pk.innerHTML = pv;
      }
      return;
    }
    const first = shownKey === null;
    shownKey = key;
    const numbered = tab === 'waitlist';
    const rc = `r-book${numbered ? ' r-book--num' : ''}`;            // columns in app.css; a card per name on phones
    swap($('table'), list.length ? `
      <div class="tbl__head ${rc}">${numbered ? '<span>#</span>' : ''}<span>Nama</span><span>No. WhatsApp</span><span>Status</span><span>Bukti transfer</span><span>PIC</span><span style="text-align:center">Tampilkan nama</span></div>
      ${list.map((b, i) => `<div class="tbl__row ${rc}" data-id="${b.id}">
        ${numbered ? `<span class="b-no">${i + 1}</span>` : ''}
        <span class="b-name">${esc(b.name)}${useCell(b)}</span>
        <span class="b-phone">${waLink(b.phone)}</span>
        <span class="b-status">${statusHTML(b)}</span>
        <span class="b-proof">${b.package_id ? pkgCell(b) : proofCell(b)}</span>
        <span class="b-picwrap">${picCell(b)}</span>
        <label class="b-show"><input class="check" type="checkbox" data-field="show_name"${b.show_name ? ' checked' : ''} aria-label="Tampilkan nama ${esc(b.name)} di website"><span class="b-show__label">Tampil di web</span></label>
      </div>`).join('')}`
      : `<div class="tbl__empty">${tab === 'peserta' ? 'Belum ada peserta. Klik “Tambah nama”.' : tab === 'waitlist' ? 'Tidak ada yang menunggu.' : 'Tidak ada yang batal.'}</div>`,
      { animate: !first });
  }

  // ---- Riwayat: everything done to this session and its names, newest first (from the activity log)
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const logTime = iso => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString(); return `${Number(d.slice(8, 10))} ${BLN[Number(d.slice(5, 7)) - 1]} · ${d.slice(11, 16)}`; };
  async function drawLog() {
    $('tray-title').textContent = 'Riwayat sesi ini'; $('tray-meta').textContent = '';
    shownKey = 'riwayat';
    let items = [];
    try { items = (await api(`/api/admin/activity?session=${id}&limit=200`)).items; } catch (err) { toast(err.message, { error: true }); }
    if (tab !== 'riwayat') return;
    swap($('table'), items.length ? `<div class="log">${items.map(it => `<div class="log__row">
        <span class="log__who" title="${esc(it.actor)}"><i aria-hidden="true">${esc(who(it.actor)[0].toUpperCase())}</i>${esc(who(it.actor))}</span>
        <span class="log__what">${esc(it.summary.split(' — ')[0])}</span>
        <span class="log__when">${logTime(it.at)}</span></div>`).join('')}</div>`
      : '<div class="tbl__empty">Belum ada riwayat untuk sesi ini.</div>');
  }

  async function load() { data = await api(`/api/admin/sessions/${id}`); render(); }

  // ---- edits in the table: saved at once
  $('table').addEventListener('change', async e => {
    const el = e.target.closest('[data-field]'); if (!el) return;
    const row = el.closest('[data-id]');
    const pkg = !!findBooking(Number(row.dataset.id))?.package_id;
    let body = el.dataset.field === 'status' ? { status: el.value } : { show_name: el.checked };
    if (el.dataset.field === 'status' && pkg) body = el.value === 'lunas:tidak' ? { status: 'lunas', attended: 'tidak' } : el.value === 'lunas' ? { status: 'lunas', attended: '' } : { status: el.value };
    if (el.dataset.field === 'status') el.className = `status-select is-${pkg ? ({ lunas: 'paket', 'lunas:tidak': 'tidak' }[el.value] || el.value) : el.value}`;   // the colour follows the choice at once
    el.disabled = true; row.classList.add('is-saving');
    try {
      data = await api(`/api/admin/bookings/${row.dataset.id}`, { method: 'PATCH', body });
      render(); toast(body.attended === 'tidak' ? 'Ditandai tidak datang. Kredit paket tetap terpakai.' : el.dataset.field === 'status' ? 'Status disimpan' : 'Disimpan');
    } catch (err) { toast(err.message, { error: true }); shownKey = null; render(); }
  });
  $('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b && b.dataset.tab !== tab) { tab = b.dataset.tab; render(); } });

  $('promote').addEventListener('click', async () => {
    const next = data.waitlist[0]; if (!next) return;
    try {
      data = await api(`/api/admin/bookings/${next.id}`, { method: 'PATCH', body: { status: 'ditahan' } });
      tab = 'peserta'; render(); toast(`${next.name} masuk sebagai ${next.package_id ? 'Paket' : 'Ditahan'}`);
    } catch (err) { toast(err.message, { error: true }); }
  });

  // ---- bukti transfer: upload (resized to 1600px first), see it in a dialog, replace or remove it
  const proofInput = $('proof-input'), proofDlg = $('proof-dlg');
  let proofFor = null;
  const findBooking = bid => [...data.participants, ...data.waitlist, ...data.cancelled].find(b => b.id === bid);
  function pickProof(bid) { proofFor = bid; proofInput.value = ''; proofInput.click(); }
  proofInput.addEventListener('change', async () => {
    const f = proofInput.files[0], bid = proofFor; if (!f || !bid) return;
    const row = $('table').querySelector(`[data-id="${bid}"]`);
    row?.classList.add('is-saving');
    try {
      const blob = await Admin.preparePhoto(f, { px: 1600, quality: 0.82 });
      const res = await fetch(`/api/admin/bookings/${bid}/proof`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': blob.type }, body: blob });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || 'Bukti gagal diunggah.');
      data = out; render();
      const b = findBooking(bid);
      if (proofDlg.open) openProof(bid);
      toast(b?.status === 'ditahan' ? 'Bukti disimpan. Ubah statusnya ke Lunas kalau sudah cocok.' : 'Bukti transfer disimpan');
    } catch (err) { toast(err.message, { error: true }); row?.classList.remove('is-saving'); }
  });
  const stamp = iso => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3); return `${fmt.short(d.toISOString().slice(0, 10))} · ${d.toISOString().slice(11, 16)}`; };
  function openProof(bid) {
    const b = findBooking(bid); if (!b) return;
    proofFor = bid;
    const src = `/api/admin/bookings/${bid}/proof?v=${encodeURIComponent(b.proof_at)}`;
    $('proof-title').textContent = `Bukti transfer · ${b.name}`;
    $('proof-sub').textContent = `Diunggah ${stamp(b.proof_at)} WIB${b.proof_by ? ` oleh ${who(b.proof_by)}` : ''}`;
    $('proof-open').href = src;
    $('proof-open').innerHTML = `<img src="${esc(src)}" alt="Bukti transfer ${esc(b.name)}">`;   // made here: the dialog has no photo until one is opened
    if (!proofDlg.open) proofDlg.showModal();
  }
  $('table').addEventListener('click', async e => {
    const use = e.target.closest('[data-use]');
    if (use) {
      const b = findBooking(Number(use.closest('[data-id]').dataset.id));
      if (!confirm(`Pakai ${b.can_use.label} untuk ${b.name}? Sisa sesinya berkurang satu dan statusnya jadi Paket.`)) return;
      use.disabled = true;
      try { data = await api(`/api/admin/bookings/${b.id}`, { method: 'PATCH', body: { package_id: b.can_use.id } }); render(); toast(`${b.name} memakai paket`); }
      catch (err) { toast(err.message, { error: true }); use.disabled = false; }
      return;
    }
    const btn = e.target.closest('[data-proof]'); if (!btn) return;
    const bid = Number(btn.closest('[data-id]').dataset.id);
    btn.dataset.proof === 'view' ? openProof(bid) : pickProof(bid);
  });
  $('proof-close').addEventListener('click', () => closeDialog(proofDlg));
  $('proof-replace').addEventListener('click', () => pickProof(proofFor));
  $('proof-del').addEventListener('click', async () => {
    const b = findBooking(proofFor);
    if (!confirm(`Hapus bukti transfer ${b?.name || ''}? Fotonya hilang dari dashboard.`)) return;
    try {
      data = await api(`/api/admin/bookings/${proofFor}/proof`, { method: 'DELETE' });
      closeDialog(proofDlg); render(); toast('Bukti transfer dihapus');
    } catch (err) { toast(err.message, { error: true }); }
  });

  // ---- add a name. Desktop: the form opens inside the list. Phones and tablets: it rises as a bottom sheet.
  const form = $('add-form');
  const scrim = document.createElement('div');
  scrim.className = 'sheet-scrim'; document.body.append(scrim);
  // Paket: as the number is typed, its packages show up; one that can pay for this session is picked already
  const pkgBox = $('add-pkg'), pkgSel = $('add-pkg-sel');
  let pkgItems = [], pkgT = 0, pkgAsk = 0;
  function statusOptions() {
    const usePkg = !!pkgSel.value, cur = form.status.value;
    const opts = usePkg ? [['lunas', 'Paket'], ['waitlist', 'Waitlist']] : [['ditahan', 'Ditahan'], ['lunas', 'Lunas'], ['waitlist', 'Waitlist']];
    form.status.innerHTML = opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
    form.status.value = data.session.full || cur === 'waitlist' ? 'waitlist' : usePkg ? 'lunas' : 'ditahan';
  }
  function drawPkg() {
    pkgBox.hidden = !pkgItems.length;
    const ok = pkgItems.filter(p => !p.why);
    pkgSel.innerHTML = `<option value="">Tidak, bayar per kelas</option>${pkgItems.map(p =>
      `<option value="${p.id}"${p.why ? ' disabled' : ''}>${esc(p.label)} · sisa ${Math.max(0, p.left)}/${p.credits}</option>`).join('')}`;
    pkgSel.value = ok[0] ? String(ok[0].id) : '';
    drawPkgInfo();
    statusOptions();
  }
  function drawPkgInfo() {
    const p = pkgItems.find(x => String(x.id) === pkgSel.value);
    const info = $('add-pkg-info');
    if (p) info.innerHTML = p.first ? `Sisa ${p.left} dari ${p.credits} · berlaku s/d ${esc(shortD(p.expires))}. <a href="/admin/paket?id=${p.id}" target="_blank" rel="noopener">Lihat paket</a>`
      : `Belum pernah dipakai: masa berlakunya mulai dihitung dari sesi pertama. <a href="/admin/paket?id=${p.id}" target="_blank" rel="noopener">Lihat paket</a>`;
    else {
      const no = pkgItems.filter(x => x.why);
      info.innerHTML = no.length ? `Paket nomor ini tidak bisa dipakai di sesi ini: ${no.map(x => `${esc(x.label)} — ${esc(x.why)}`).join('; ')}` : 'Nama ini dicatat bayar per kelas.';
    }
  }
  async function findPkgs() {
    const phone = form.phone.value, ask = ++pkgAsk;
    if (phone.replace(/\D/g, '').length < 9) { pkgItems = []; drawPkg(); return; }
    const { items } = await api(`/api/admin/packages/lookup?phone=${encodeURIComponent(phone)}&session=${id}`).catch(() => ({ items: [] }));
    if (ask !== pkgAsk) return;
    pkgItems = items.filter(p => p.state !== 'batal' && (!p.why || p.state === 'aktif' || p.state === 'belum' || p.state === 'habis'));
    drawPkg();
  }
  form.phone.addEventListener('input', () => { clearTimeout(pkgT); pkgT = setTimeout(findPkgs, 300); });
  pkgSel.addEventListener('change', () => { drawPkgInfo(); statusOptions(); });

  function openAdd() {
    form.hidden = false; form.reset(); form.classList.remove('is-closing');
    pkgItems = []; drawPkg();
    form.status.value = data.session.full ? 'waitlist' : 'ditahan';
    $('add-error').hidden = true;
    const s = data.session;
    $('add-sub').textContent = `${s.title} · ${fmt.dayLong(s.date)} · ${s.start}${s.full ? ' · sesi penuh, masuk waitlist' : ''}`;
    if (Admin.compact()) {
      form.classList.add('is-sheet'); scrim.classList.add('is-on');
      document.documentElement.classList.add('is-locked');
      setTimeout(() => form.name.focus({ preventScroll: true }), 320);    // after the sheet has risen
    } else form.name.focus();
  }
  function closeAdd() {
    if (form.hidden) return;
    if (!form.classList.contains('is-sheet') || matchMedia('(prefers-reduced-motion: reduce)').matches) { finishClose(); return; }
    form.classList.add('is-closing'); scrim.classList.remove('is-on');
    setTimeout(finishClose, 260);
  }
  function finishClose() {
    form.hidden = true; form.classList.remove('is-sheet', 'is-closing'); scrim.classList.remove('is-on');
    document.documentElement.classList.remove('is-locked');
  }
  $('add-open').addEventListener('click', openAdd);
  $('add-cancel').addEventListener('click', closeAdd);
  scrim.addEventListener('click', closeAdd);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !form.hidden && !$('dlg').open) closeAdd(); });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const body = { name: form.name.value, phone: form.phone.value, status: form.status.value, show_name: form.show_name.checked };
    if (pkgSel.value) body.package_id = Number(pkgSel.value);
    try {
      data = await api(`/api/admin/sessions/${id}/bookings`, { method: 'POST', body });
      closeAdd(); tab = body.status === 'waitlist' ? 'waitlist' : 'peserta'; render(); toast(`${body.name.trim()} ditambahkan`);
    } catch (err) { $('add-error').textContent = err.message; $('add-error').hidden = false; }
  });

  // ---- "Ubah sesi ini" dialog
  const dlg = $('dlg');
  $('edit-session').addEventListener('click', async () => {
    options ||= await api('/api/admin/options');
    const s = data.session;
    $('dlg-title').textContent = `Ubah sesi ${fmt.dayLong(s.date)}`;
    $('dlg-sub').textContent = `${s.title} · ${s.start} – ${s.end}`;
    $('dlg-teacher').innerHTML = options.teachers.map(t => `<option value="${esc(t.id)}"${t.id === s.teacher?.id ? ' selected' : ''}>${esc(t.name)}</option>`).join('');
    $('dlg-capacity').value = s.capacity;
    $('dlg-cancel-session').textContent = s.status === 'cancelled' ? 'Aktifkan lagi sesi ini' : 'Batalkan sesi ini';
    $('dlg-error').hidden = true;
    dlg.showModal();
  });
  $('dlg-close').addEventListener('click', () => closeDialog(dlg));
  async function saveSession(body, msg) {
    try {
      data = await api(`/api/admin/sessions/${id}`, { method: 'PATCH', body });
      closeDialog(dlg); render(); toast(msg);
    } catch (err) { $('dlg-error').textContent = err.message; $('dlg-error').hidden = false; }
  }
  $('dlg-form').addEventListener('submit', e => {
    e.preventDefault();
    saveSession({ teacher_id: $('dlg-teacher').value, capacity: Number($('dlg-capacity').value) }, 'Sesi diperbarui');
  });
  $('dlg-cancel-session').addEventListener('click', () => {
    const cancelled = data.session.status === 'cancelled';
    if (!cancelled && !confirm(`Batalkan ${data.session.title} pada ${fmt.long(data.session.date)}? Sesi tetap tercatat tapi ditandai Dibatalkan, dan tidak tampil di website.`)) return;
    saveSession({ status: cancelled ? 'scheduled' : 'cancelled' }, cancelled ? 'Sesi aktif lagi' : 'Sesi dibatalkan');
  });

  $('edit-session').hidden = true;
  await load();
});
