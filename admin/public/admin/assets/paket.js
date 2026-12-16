// Menu Paket: class credits bought over WhatsApp. The list (tabs by state, search), one package (what is left, until
// when, the sessions it paid for — no-shows can get their credit back), adding and correcting a package, its bukti
// transfer and its own Riwayat. What is left and until when is counted by the server from the schedule.
Admin.start(async () => {
  const { api, toast, icon, esc, fmt, setTabs, swap, closeDialog } = Admin;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const pid = params.get('id');

  const PILL = { aktif: 'lunas', belum: 'waitlist', habis: 'batal', kedaluwarsa: 'ditahan', batal: 'batal' };
  const pill = p => `<span class="pill pill--${PILL[p.state]}">${esc(p.state_label)}</span>`;
  const who = e => (e ? e.split('@')[0] : '');
  const short = d => (d ? fmt.short(d) : '—');
  const days = d => (d % 7 === 0 ? `${d / 7} minggu` : `${d} hari`);
  const until = p => (p.expires ? `${short(p.expires)}${p.expires_manual ? ' *' : ''}` : 'mulai sesi pertama');
  function waLink(phone) {
    let d = String(phone || '').replace(/\D/g, '');
    if (d.startsWith('0')) d = `62${d.slice(1)}`;
    return d.length < 9 ? esc(phone || '—') : `<a class="b-wa" href="https://wa.me/${d}" target="_blank" rel="noopener">${icon('whatsapp', 14)}<span>${esc(phone)}</span></a>`;
  }
  const meter = p => {
    const pct = p.credits ? Math.max(0, Math.min(100, Math.round(p.used / p.credits * 100))) : 0;
    return `<span class="pg-meter${p.left <= 0 ? ' is-empty' : ''}"><i style="width:${pct}%"></i></span>`;
  };

  // ---------------- dialogs shared by both views
  let types = [];
  const addDlg = $('add-dlg'), addForm = $('add-form');
  async function openAdd(prefill = {}) {
    if (!types.length) types = (await api('/api/admin/packages')).types;
    $('add-type').innerHTML = types.map(t => `<option value="${esc(t.id)}">${esc(t.label)} · IDR ${esc(t.price)} · ${t.credits} sesi, ${esc(days(t.days))}</option>`).join('')
      || '<option value="">Belum ada paket di Konten › Pricing</option>';
    addForm.reset();
    addForm.name.value = prefill.name || ''; addForm.phone.value = prefill.phone || '';
    addForm.paid_on.value = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
    $('add-file-label').textContent = 'Pilih foto';
    $('add-error').hidden = true; $('add-same').hidden = true;
    addDlg.showModal();
    if (prefill.phone) checkSame();
  }
  // the same number already has a package that is still running: say so (buying another is fine)
  let sameT;
  async function checkSame() {
    const phone = addForm.phone.value;
    if (phone.replace(/\D/g, '').length < 9) { $('add-same').hidden = true; return; }
    const { items } = await api(`/api/admin/packages/lookup?phone=${encodeURIComponent(phone)}`).catch(() => ({ items: [] }));
    const live = items.filter(p => p.state === 'aktif' || p.state === 'belum');
    $('add-same').hidden = !live.length;
    if (live.length) $('add-same-text').innerHTML = `Nomor ini masih punya paket berjalan: ${live.map(p => `<b>${esc(p.label)}</b> (sisa ${p.left}, s/d ${esc(until(p))})`).join(', ')}. Tetap boleh menambah paket baru.`;
  }
  addForm.phone.addEventListener('input', () => { clearTimeout(sameT); sameT = setTimeout(checkSame, 350); });
  addForm.proof.addEventListener('change', () => { $('add-file-label').textContent = addForm.proof.files[0]?.name || 'Pilih foto'; });
  $('add-close').addEventListener('click', () => closeDialog(addDlg));
  addForm.addEventListener('submit', async e => {
    e.preventDefault();
    $('add-error').hidden = true;
    const file = addForm.proof.files[0];
    const state = Admin.busyButton($('add-save'), 'Menyimpan paket…');
    try {
      const out = await api('/api/admin/packages', { method: 'POST', body: {
        name: addForm.name.value, phone: addForm.phone.value, type: addForm.type.value, paid_on: addForm.paid_on.value, note: addForm.note.value,
      } });
      let proofFailed = '';
      if (file) {
        $('add-save').querySelector('span:last-child').textContent = 'Mengunggah bukti…';
        await sendProof(out.package.id, file).catch(err => { proofFailed = err.message; });
      }
      state.done('Tersimpan');
      // the next page says it (this one is about to go)
      Admin.toastNext(proofFailed ? `Paket ${out.package.name} tersimpan, tapi bukti transfer gagal diunggah (${proofFailed}). Upload lagi di Info paket.`
        : `Paket ${out.package.label} untuk ${out.package.name} tersimpan.`);
      setTimeout(() => { location.href = `/admin/paket?id=${out.package.id}`; }, 500);
    } catch (err) { state.fail(); $('add-error').textContent = err.message; $('add-error').hidden = false; }
  });

  async function sendProof(id, file) {
    const blob = await Admin.preparePhoto(file, { px: 1600, quality: 0.82 });
    const res = await Admin.send(`/api/admin/packages/${id}/proof`, { method: 'POST', headers: { 'content-type': blob.type }, body: blob }, 60000);
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out.error || 'Bukti gagal diunggah.');
    return out;
  }

  if (!/^\d+$/.test(pid || '')) await listView();
  else await detailView(Number(pid));

  // ================================================================ the list
  async function listView() {
    $('list-view').hidden = false;
    let data = await api('/api/admin/packages');
    types = data.types;
    let tab = params.get('tab') || 'aktif', q = '';
    const GROUPS = { aktif: ['aktif'], belum: ['belum'], selesai: ['habis', 'kedaluwarsa', 'batal'], semua: null };
    const inTab = (p, t) => !GROUPS[t] || GROUPS[t].includes(p.state);
    const match = p => !q || p.name.toLowerCase().includes(q) || p.wa.includes(q.replace(/\D/g, '') || '¤');

    function draw(animate = true) {
      const n = t => data.items.filter(p => inTab(p, t)).length;
      setTabs($('tabs'), [['aktif', 'Aktif'], ['belum', 'Belum dipakai'], ['selesai', 'Selesai'], ['semua', 'Semua']]
        .map(([k, l]) => ({ key: k, html: `${l} <b>${n(k)}</b>` })), tab);
      const list = data.items.filter(p => inTab(p, tab) && match(p));
      swap($('table'), list.length ? `
        <div class="tbl__head r-pkg"><span>Nama</span><span>Paket</span><span>Sisa sesi</span><span>Berlaku s/d</span><span>Status</span><span></span></div>
        ${list.map(p => `<a class="tbl__row r-pkg" href="/admin/paket?id=${p.id}">
          <span class="pg-who"><b>${esc(p.name)}</b><span>${esc(p.phone)}</span></span>
          <span class="pg-what">${esc(p.label)}<span>${p.price ? `IDR ${esc(p.price)} · ` : ''}bayar ${short(p.paid_on)}</span></span>
          <span class="pg-left-cell"><b>${Math.max(0, p.left)}</b><span> / ${p.credits}</span>${meter(p)}</span>
          <span class="pg-until">${esc(until(p))}</span>
          <span class="pg-state">${pill(p)}</span>
          <span class="pg-chev">${icon('chevron-right', 16)}</span>
        </a>`).join('')}`
        : `<div class="tbl__empty">${q ? 'Tidak ada paket yang cocok.' : tab === 'aktif' ? 'Belum ada paket aktif. Klik “Tambah paket” setelah pembayaran diterima.' : 'Tidak ada paket di sini.'}</div>`,
      { animate });
    }
    draw(false);
    $('tabs').addEventListener('click', e => {
      const b = e.target.closest('.tab'); if (!b || b.dataset.key === tab) return;
      tab = b.dataset.key; history.replaceState(null, '', tab === 'aktif' ? '/admin/paket' : `/admin/paket?tab=${tab}`); draw();
    });
    let qt;
    $('q').addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { q = $('q').value.trim().toLowerCase(); draw(); }, 150); });
    $('add-open').addEventListener('click', () => openAdd());
  }

  // ================================================================ one package
  async function detailView(id) {
    $('detail-view').hidden = false;
    $('back').innerHTML = `${icon('back', 16)}Paket`;
    let data;
    try { data = await api(`/api/admin/packages/${id}`); } catch (err) { toast(err.message, { error: true }); location.replace('/admin/paket'); return; }

    const STATUS = { ditahan: 'Ditahan', lunas: 'Hadir', waitlist: 'Waitlist', batal: 'Batal' };
    function draw() {
      const p = data.package;
      document.title = `${p.name} · Paket · Admin Poised Jakarta`;
      $('d-title').textContent = p.name;
      $('d-sub').textContent = `${p.label}${p.price ? ` · IDR ${p.price}` : ''}`;
      $('d-facts').innerHTML = [
        ['Sisa sesi', `${Math.max(0, p.left)} dari ${p.credits}`],
        ['Mulai', p.first ? short(p.first) : 'Belum dipakai'],
        ['Berlaku s/d', until(p)],
        ['Status', pill(p)],
      ].map(([k, v]) => `<div class="fact"><span class="fact__k">${k}</span><span class="fact__v">${k === 'Status' ? v : esc(v)}</span></div>`).join('');
      // phones: one card — the big number of sessions left, the bar, until when
      $('d-left').innerHTML = `<div class="pg-left__top"><span class="pg-left__n">${Math.max(0, p.left)}<small> / ${p.credits} sesi tersisa</small></span>${pill(p)}</div>
        ${meter(p)}<p class="pg-left__foot">${p.first ? `Mulai ${short(p.first)} · berlaku s/d ${esc(until(p))}` : `Mulai dihitung dari sesi pertama · berlaku ${esc(days(p.valid_days))}`}</p>`;
      const proof = p.proof_at
        ? `<button type="button" class="proof is-done" data-proof="view">${icon('image', 14)}<span>Lihat bukti</span></button>`
        : `<button type="button" class="proof" data-proof="up">${icon('plus', 14)}<span>Upload bukti</span></button>`;
      $('d-info').innerHTML = [
        ['No. WhatsApp', waLink(p.phone)],
        ['Tanggal bayar', esc(fmt.long(p.paid_on))],
        ['Jumlah sesi', `${p.credits} sesi · berlaku ${esc(days(p.valid_days))} sejak sesi pertama`],
        ['Berlaku s/d', p.expires_manual ? `${esc(short(p.expires))} <span class="pg-opt">(diatur manual)</span>` : esc(until(p))],
        ['Bukti transfer', proof],
        ['Catatan', p.note ? esc(p.note) : '<span class="pg-opt">—</span>'],
        ['PIC', p.created_by ? `<span class="b-pic"><i aria-hidden="true">${esc(who(p.created_by)[0].toUpperCase())}</i><span class="b-pic__name">${esc(who(p.created_by))}</span></span>` : '—'],
      ].map(([k, v]) => `<div class="pg-info__row"><span class="pg-info__k">${k}</span><span class="pg-info__v">${v}</span></div>`).join('');

      // the sessions: counted ones first by date; the credit of a no-show can be given back
      const uses = data.uses;
      const counted = u => u.status === 'ditahan' || u.status === 'lunas';
      const cleared = p.used - uses.filter(u => counted(u) && !u.credit_back).length;
      $('d-uses-meta').textContent = `${p.used} terpakai`;
      $('d-uses').innerHTML = (uses.length || cleared > 0) ? `
        <div class="tbl__head r-use"><span>Sesi</span><span>Kehadiran</span><span>Kredit</span><span></span></div>
        ${uses.map(u => {
          const c = counted(u);
          // kehadiran: marked once the session has started (here or in Detail sesi); before that it is just booked
          const att = !c ? `<span class="pill pill--${u.status === 'batal' ? 'batal' : 'waitlist'}">${STATUS[u.status]}</span>`
            : u.date > data.today ? '<span class="pill pill--waitlist">Terdaftar</span>'
            : `<select class="status-select pg-attsel is-${u.attended === 'tidak' ? 'ditahan' : 'lunas'}" data-att="${u.id}" aria-label="Kehadiran ${esc(u.title)}">
                <option value=""${u.attended ? '' : ' selected'}>Hadir</option><option value="tidak"${u.attended === 'tidak' ? ' selected' : ''}>Tidak datang</option></select>`;
          const credit = !c ? '<span class="pg-opt">tidak dihitung</span>' : u.credit_back ? '<span class="pg-back">Dikembalikan</span>' : 'Terpakai';
          const act = c ? `<button type="button" class="btn btn--text pg-act" data-back="${u.id}" data-on="${u.credit_back ? 0 : 1}">${u.credit_back ? 'Pakai lagi' : 'Kembalikan kredit'}</button>` : '';
          return `<div class="tbl__row r-use" data-id="${u.id}">
            <a class="pg-sess" href="/admin/sesi?id=${u.session_id}"><b>${esc(u.title)}</b><span>${esc(fmt.dayLong(u.date))} · ${esc(u.start_time)}</span></a>
            <span class="pg-att">${att}</span><span class="pg-credit">${credit}</span><span class="pg-actcell">${act}</span></div>`;
        }).join('')}
        ${cleared > 0 ? `<div class="tbl__row r-use pg-cleared"><span class="pg-sess"><b>${cleared} sesi lama</b><span>sudah dibersihkan dari jadwal</span></span><span></span><span class="pg-credit">Terpakai</span><span></span></div>` : ''}`
        : '<div class="tbl__empty">Belum dipakai. Saat menambah nama di Detail sesi, paket ini muncul otomatis dari nomor WhatsApp-nya.</div>';
      $('edit-void').textContent = p.status === 'void' ? 'Aktifkan lagi paket' : 'Batalkan paket';
      drawLog();
    }

    const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const logTime = iso => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString(); return `${Number(d.slice(8, 10))} ${BLN[Number(d.slice(5, 7)) - 1]} · ${d.slice(11, 16)}`; };
    async function drawLog() {
      if (!$('d-log').childElementCount) $('d-log').innerHTML = Admin.loadingHTML('Memuat riwayat…');
      let items;
      try { ({ items } = await api(`/api/admin/activity?package=${id}&limit=100`)); }
      catch (err) { Admin.inlineError($('d-log'), err, drawLog, { title: 'Riwayat belum bisa dimuat' }); return; }
      swap($('d-log'), items.length ? `<div class="log">${items.map(it => `<div class="log__row">
          <span class="log__who" title="${esc(it.actor)}"><i aria-hidden="true">${esc(who(it.actor)[0].toUpperCase())}</i>${esc(who(it.actor))}</span>
          <span class="log__what">${esc(it.summary)}</span><span class="log__when">${logTime(it.at)}</span></div>`).join('')}</div>`
        : '<div class="tbl__empty">Belum ada riwayat.</div>', { animate: false });
    }
    draw();

    // kehadiran (a no-show still uses the credit, as the FAQ says)
    $('d-uses').addEventListener('change', async e => {
      const sel = e.target.closest('[data-att]'); if (!sel) return;
      sel.className = `status-select pg-attsel is-${sel.value === 'tidak' ? 'ditahan' : 'lunas'}`; sel.disabled = true;
      const bid = sel.dataset.att; Admin.mark.saving(sel, 'kehadiran');
      try {
        await api(`/api/admin/bookings/${bid}`, { method: 'PATCH', body: { attended: sel.value } });
        data = await api(`/api/admin/packages/${id}`); draw();
        const row = $('d-uses').querySelector(`[data-id="${bid}"]`);
        Admin.mark.saved(row?.querySelector('[data-att]'), row);
        toast(sel.value === 'tidak' ? 'Ditandai tidak datang. Kredit tetap terpakai.' : 'Ditandai hadir.');
      } catch (err) { toast(err.message, { error: true }); data = await api(`/api/admin/packages/${id}`); draw(); }
    });

    // give a credit back (or use it again)
    $('d-uses').addEventListener('click', async e => {
      const b = e.target.closest('[data-back]'); if (!b) return;
      const on = b.dataset.on === '1';
      const row = b.closest('[data-id]'), bid = b.dataset.back; row.classList.add('is-saving');
      const state = Admin.busyButton(b, on ? 'Mengembalikan…' : 'Menyimpan…');
      try {
        await api(`/api/admin/bookings/${bid}`, { method: 'PATCH', body: { credit_back: on } });
        data = await api(`/api/admin/packages/${id}`); draw();
        Admin.mark.saved(null, $('d-uses').querySelector(`[data-id="${bid}"]`));
        toast(on ? `Kredit dikembalikan. Sisa sekarang ${data.package.left}.` : `Kredit dipakai lagi. Sisa sekarang ${data.package.left}.`);
      } catch (err) { state.fail(); toast(err.message, { error: true }); row.classList.remove('is-saving'); }
    });

    // Ubah paket
    const editDlg = $('edit-dlg'), ef = $('edit-form');
    $('edit-open').addEventListener('click', () => {
      const p = data.package;
      $('edit-sub').textContent = p.label;
      ef.name.value = p.name; ef.phone.value = p.phone; ef.credits.value = p.credits; ef.valid_days.value = p.valid_days;
      ef.paid_on.value = p.paid_on; ef.expires_on.value = p.expires_manual ? p.expires : ''; ef.note.value = p.note || '';
      $('edit-error').hidden = true;
      editDlg.showModal();
    });
    $('edit-close').addEventListener('click', () => closeDialog(editDlg));
    async function savePkg(body, msg, btn, label) {
      $('edit-error').hidden = true;
      const state = Admin.busyButton(btn, label);
      try {
        data = await api(`/api/admin/packages/${id}`, { method: 'PATCH', body });
        state.done('Tersimpan');
        setTimeout(() => { closeDialog(editDlg); draw(); toast(msg); }, 500);
      } catch (err) { state.fail(); $('edit-error').textContent = err.message; $('edit-error').hidden = false; }
    }
    ef.addEventListener('submit', e => {
      e.preventDefault();
      savePkg({ name: ef.name.value, phone: ef.phone.value, credits: Number(ef.credits.value), valid_days: Number(ef.valid_days.value),
        paid_on: ef.paid_on.value, expires_on: ef.expires_on.value || null, note: ef.note.value },
      `Paket ${ef.name.value.trim()} diperbarui.`, ef.querySelector('[type="submit"]'), 'Menyimpan…');
    });
    $('edit-void').addEventListener('click', async () => {
      const p = data.package;
      if (p.status === 'void') { savePkg({ status: 'active' }, 'Paket aktif lagi dan bisa dipakai.', $('edit-void'), 'Mengaktifkan…'); return; }
      const r = await Admin.confirmAction({
        title: `Batalkan paket ${p.name}?`, body: `${p.label}. Paket tidak bisa dipakai lagi, tapi tetap tercatat beserta riwayatnya.`,
        confirm: 'Batalkan paket', busy: 'Membatalkan…', done: 'Dibatalkan',
        run: () => api(`/api/admin/packages/${id}`, { method: 'PATCH', body: { status: 'void' } }),
      });
      if (r) { data = r; closeDialog(editDlg); draw(); toast(`Paket ${p.name} dibatalkan.`); }
    });

    // bukti transfer
    const proofDlg = $('proof-dlg'), proofInput = $('proof-input');
    const stamp = iso => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString(); return `${fmt.short(d.slice(0, 10))} · ${d.slice(11, 16)}`; };
    function openProof() {
      const p = data.package, src = `/api/admin/packages/${id}/proof?v=${encodeURIComponent(p.proof_at)}`;
      $('proof-title').textContent = `Bukti transfer · ${p.name}`;
      $('proof-sub').textContent = `Diunggah ${stamp(p.proof_at)} WIB${p.proof_by ? ` oleh ${who(p.proof_by)}` : ''}`;
      $('proof-open').href = src;
      $('proof-open').innerHTML = `<img src="${esc(src)}" alt="Bukti transfer ${esc(p.name)}">`;
      if (!proofDlg.open) proofDlg.showModal();
    }
    const pick = () => { proofInput.value = ''; proofInput.click(); };
    $('d-info').addEventListener('click', e => { const b = e.target.closest('[data-proof]'); if (b) b.dataset.proof === 'view' ? openProof() : pick(); });
    proofInput.addEventListener('change', async () => {
      const f = proofInput.files[0]; if (!f) return;
      const btn = proofDlg.open ? $('proof-replace') : $('d-info').querySelector('[data-proof]');
      const state = btn ? Admin.busyButton(btn, 'Mengunggah…') : null;
      try { data = await sendProof(id, f); state?.fail(); draw(); if (proofDlg.open) openProof(); toast(`Bukti transfer ${data.package.name} disimpan.`); }
      catch (err) { state?.fail(); toast(err.message, { error: true }); }
    });
    $('proof-close').addEventListener('click', () => closeDialog(proofDlg));
    $('proof-replace').addEventListener('click', pick);
    $('proof-del').addEventListener('click', async () => {
      const r = await Admin.confirmAction({
        title: `Hapus bukti transfer paket ${data.package.name}?`, body: 'Fotonya hilang dari dashboard. Paketnya tetap aktif.',
        confirm: 'Hapus bukti', busy: 'Menghapus…', done: 'Terhapus',
        run: () => api(`/api/admin/packages/${id}/proof`, { method: 'DELETE' }),
      });
      if (r) { data = r; closeDialog(proofDlg); draw(); toast(`Bukti transfer ${data.package.name} dihapus.`); }
    });
  }
});
