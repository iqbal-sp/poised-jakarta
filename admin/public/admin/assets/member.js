// Menu Member: everyone who was ever written down, one row per WhatsApp number. Filters (Asal, free trial, activity),
// sorting and search run in the page; a row opens the person: Asal, free trial (given once), note, packages and every
// session they were in.
Admin.start(async () => {
  const { api, toast, icon, esc, fmt, addDays, closeDialog } = Admin;
  const $ = id => document.getElementById(id);
  let data = { items: [], today: '' };
  const F = { q: '', source: '', trial: '', act: '', sort: 'last' };

  const short = d => (d ? fmt.short(d) : '—');
  const who = e => (e ? e.split('@')[0] : '');
  const wa = m => `<a class="b-wa" href="https://wa.me/${m.wa}" target="_blank" rel="noopener">${icon('whatsapp', 14)}<span>${esc(m.phone)}</span></a>`;
  const srcPill = s => (s ? `<span class="mb-src">${esc(s)}</span>` : '<span class="mb-src is-none">—</span>');
  const trialPill = m => (m.trial_at ? `<span class="pill pill--ditahan" title="${m.trial_by ? `Ditandai ${esc(who(m.trial_by))}` : ''}">Sudah · ${esc(short(m.trial_at))}</span>` : '<span class="mb-muted">Belum</span>');

  // ---------------- filters
  function match(m) {
    const t = data.today, month = addDays(t, -30);
    if (F.q) { const q = F.q.toLowerCase(), d = q.replace(/\D/g, ''); if (!m.name.toLowerCase().includes(q) && !(d && m.wa.includes(d.replace(/^0/, '62')))) return false; }
    if (F.source && (F.source === 'none' ? m.source : m.source !== F.source)) return false;
    if (F.trial === 'yes' && !m.trial_at) return false;
    if (F.trial === 'no' && m.trial_at) return false;
    if (F.act === 'upcoming' && !m.upcoming) return false;
    if (F.act === 'active' && !(m.last && m.last >= month)) return false;
    if (F.act === 'idle' && !(m.last && m.last < month)) return false;
    if (F.act === 'never' && m.visits + m.no_shows > 0) return false;
    if (F.act === 'package' && !m.packages.length) return false;
    return true;
  }
  const SORT = {
    last: (a, b) => String(b.last || b.next || '').localeCompare(String(a.last || a.next || '')) || a.name.localeCompare(b.name),
    visits: (a, b) => b.visits - a.visits || a.name.localeCompare(b.name),
    name: (a, b) => a.name.localeCompare(b.name, 'id'),
    new: (a, b) => String(b.first || b.next || '').localeCompare(String(a.first || a.next || '')),
  };
  const filtered = () => !!(F.q || F.source || F.trial || F.act);

  function drawStats() {
    const all = data.items, month = addDays(data.today, -30);
    const n = f => all.filter(f).length;
    const stat = (k, v, sub, set) => `<button type="button" class="mb-stat" data-set='${JSON.stringify(set)}'><span class="mb-stat__k">${k}</span><span class="mb-stat__v">${v}</span><span class="mb-stat__sub">${sub}</span></button>`;
    $('stats').innerHTML = stat('Total member', all.length, 'pernah tercatat', { source: '', trial: '', act: '' })
      + stat('Aktif', n(m => m.last && m.last >= month), 'datang 30 hari terakhir', { act: 'active' })
      + stat('Sudah free trial', n(m => m.trial_at), 'jangan diberi lagi', { trial: 'yes' })
      + stat('Asal belum diisi', n(m => !m.source), 'lengkapi di detail', { source: 'none' });
  }

  function draw() {
    const list = data.items.filter(match).sort(SORT[F.sort]);
    $('count').textContent = filtered() ? `${list.length} dari ${data.items.length} member` : `${data.items.length} member`;
    $('reset').hidden = !filtered();
    $('table').innerHTML = list.length ? `
      <div class="tbl__head r-mem"><span>Nama</span><span>Asal</span><span>Datang</span><span>Terakhir datang</span><span>Mendatang</span><span>Free trial</span><span></span></div>
      ${list.map(m => `<button type="button" class="tbl__row r-mem" data-wa="${m.wa}">
        <span class="mb-who"><b>${esc(m.name)}</b><span>${esc(m.phone)}</span></span>
        <span class="mb-c-src">${srcPill(m.source)}</span>
        <span class="mb-c-visits"><b>${m.visits}</b>${m.no_shows ? `<span class="mb-muted"> · ${m.no_shows} tidak datang</span>` : ''}</span>
        <span class="mb-c-last${m.last ? "" : " is-none"}">${esc(short(m.last))}</span>
        <span class="mb-c-next">${m.upcoming ? `${m.upcoming} sesi · ${esc(short(m.next))}` : '<span class="mb-muted">—</span>'}${m.packages.length ? `<span class="mb-pkg">${icon('wallet', 12)}Paket</span>` : ''}</span>
        <span class="mb-c-trial">${trialPill(m)}</span>
        <span class="pg-chev">${icon('chevron-right', 16)}</span>
      </button>`).join('')}`
      : `<div class="tbl__empty">${filtered() ? 'Tidak ada member yang cocok dengan filter ini.' : 'Belum ada member. Member muncul setelah namanya dicatat di sebuah sesi.'}</div>`;
  }

  async function load() {
    try { data = await api('/api/admin/members'); }
    catch (err) { Admin.inlineError($('table'), err, load, { title: 'Daftar member belum bisa dimuat' }); return; }
    drawStats(); draw();
  }

  let qt;
  $('q').addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(() => { F.q = $('q').value.trim(); draw(); }, 150); });
  [['f-source', 'source'], ['f-trial', 'trial'], ['f-act', 'act'], ['f-sort', 'sort']].forEach(([id, k]) => $(id).addEventListener('change', () => { F[k] = $(id).value; draw(); }));
  function setFilters(set) {
    Object.assign(F, set);
    $('f-source').value = F.source; $('f-trial').value = F.trial; $('f-act').value = F.act;
    draw();
  }
  $('reset').addEventListener('click', () => { $('q').value = ''; F.q = ''; setFilters({ source: '', trial: '', act: '' }); });
  $('stats').addEventListener('click', e => { const b = e.target.closest('[data-set]'); if (b) setFilters(JSON.parse(b.dataset.set)); });

  // ---------------- one member
  const dlg = $('mem-dlg');
  let cur = null;
  const STATUS = { ditahan: 'Ditahan', lunas: 'Lunas', waitlist: 'Waitlist', batal: 'Batal' };
  function drawMember() {
    const m = cur, t = data.today;
    const hist = m.bookings.map(b => {
      const seat = (b.status === 'ditahan' || b.status === 'lunas') && b.session_status !== 'cancelled';
      const label = b.session_status === 'cancelled' ? 'Sesi dibatalkan' : !seat ? STATUS[b.status] : b.date >= t ? 'Terdaftar' : b.attended === 'tidak' ? 'Tidak datang' : 'Datang';
      const cls = label === 'Datang' ? 'lunas' : label === 'Tidak datang' ? 'ditahan' : label === 'Terdaftar' ? 'waitlist' : 'batal';
      return `<a class="mb-h" href="/admin/sesi?id=${b.session_id || ''}"><span class="mb-h__when">${esc(fmt.dayLong(b.date))} · ${esc(b.start_time)}</span>
        <span class="mb-h__what">${esc(b.title)}</span><span class="pill pill--${cls}">${label}</span></a>`;
    }).join('');
    $('mem-body').innerHTML = `
      <div class="mb-d__head"><div><h2 class="dlg__title" id="mem-title">${esc(m.name)}</h2><p class="dlg__sub">${wa(m)}</p></div>
        <button type="button" class="kp-close" data-close aria-label="Tutup">${icon('close', 18)}</button></div>
      <div class="mb-d__nums">
        <span><b>${m.visits}</b>Datang</span><span><b>${m.no_shows}</b>Tidak datang</span><span><b>${m.upcoming}</b>Mendatang</span><span><b>${m.cancelled}</b>Batal</span>
      </div>
      <div class="mb-d__rows">
        <div class="mb-d__row"><span class="mb-d__k">Asal</span>
          <select class="status-select src-select${m.source ? '' : ' is-empty'}" id="mem-src" aria-label="Asal">${m.source ? '' : '<option value="" selected disabled>Pilih asal</option>'}${['CP', 'INV', 'Internal'].map(v => `<option${v === m.source ? ' selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="mb-d__row mb-d__row--trial"><span class="mb-d__k">Free trial</span>
          ${m.trial_at
            ? `<span class="mb-trial is-yes">${icon('check', 14)}Sudah, ${esc(fmt.long(m.trial_at))}${m.trial_by ? ` · ${esc(who(m.trial_by))}` : ''}</span><button type="button" class="btn btn--text mb-muted" id="trial-off">Hapus tanda</button>`
            : `<span class="mb-trial">Belum pernah</span><button type="button" class="btn" id="trial-on">Tandai sudah free trial</button>`}</div>
        <div class="mb-d__row"><span class="mb-d__k">Paket</span><span>${m.packages.length ? m.packages.map(p => `<a class="pkg-chip" href="/admin/paket?id=${p.id}">${icon('wallet', 14)}<span>${esc(p.label)} · sisa ${p.left}/${p.credits}</span></a>`).join(' ') : '<span class="mb-muted">Tidak ada paket aktif</span>'}</span></div>
        <div class="mb-d__row mb-d__row--note"><span class="mb-d__k">Catatan</span>
          <span class="mb-note"><input class="input" id="mem-note" maxlength="300" value="${esc(m.note)}" placeholder="mis. teman dari Rina, minat Pilates"><button type="button" class="btn" id="note-save" disabled>Simpan</button></span></div>
      </div>
      <div><p class="mb-d__h">Riwayat sesi <span class="mb-muted">${m.bookings.length}</span></p>
        <div class="mb-hist">${hist || '<p class="tbl__empty">Belum ada sesi.</p>'}</div></div>`;
  }
  async function openMember(w) {
    try { cur = (await api(`/api/admin/members/${w}`)).member; } catch (err) { toast(err.message, { error: true }); return; }
    drawMember();
    if (!dlg.open) dlg.showModal();
  }
  async function patch(body, msg, ctl) {
    try {
      const r = await api(`/api/admin/members/${cur.wa}`, { method: 'PATCH', body });
      cur = r.member;
      const i = data.items.findIndex(x => x.wa === cur.wa);
      if (i >= 0) { const { bookings, ...rest } = cur; data.items[i] = { ...data.items[i], ...rest }; }
      drawMember(); drawStats(); draw(); toast(msg);
      return true;
    } catch (err) { ctl?.fail?.(); toast(err.message, { error: true }); return false; }
  }
  $('table').addEventListener('click', e => { const r = e.target.closest('[data-wa]'); if (r) openMember(r.dataset.wa); });
  dlg.addEventListener('click', e => { if (e.target.closest('[data-close]') || e.target === dlg) closeDialog(dlg); });
  dlg.addEventListener('change', e => {
    if (e.target.id !== 'mem-src') return;
    Admin.mark.saving(e.target, `asal ${cur.name}`);
    patch({ source: e.target.value }, `Asal ${cur.name}: ${e.target.value}.`);
  });
  dlg.addEventListener('input', e => { if (e.target.id === 'mem-note') $('note-save').disabled = e.target.value.trim() === cur.note; });
  dlg.addEventListener('click', async e => {
    if (e.target.closest('#trial-on')) {
      const st = Admin.busyButton(e.target.closest('#trial-on'), 'Menandai…');
      await patch({ trial_at: data.today }, `${cur.name} ditandai sudah free trial. Saat dicatat lagi akan muncul peringatan.`, st);
    } else if (e.target.closest('#trial-off')) {
      const r = await Admin.confirmAction({ title: `Hapus tanda free trial ${cur.name}?`, body: 'Orang ini akan dianggap belum pernah free trial.',
        confirm: 'Hapus tanda', busy: 'Menghapus…', done: 'Dihapus', run: () => api(`/api/admin/members/${cur.wa}`, { method: 'PATCH', body: { trial_at: null } }) });
      if (r) { cur = r.member; const i = data.items.findIndex(x => x.wa === cur.wa); if (i >= 0) data.items[i].trial_at = null; drawMember(); drawStats(); draw(); toast('Tanda free trial dihapus.'); }
    } else if (e.target.closest('#note-save')) {
      const st = Admin.busyButton(e.target.closest('#note-save'), 'Menyimpan…');
      await patch({ note: $('mem-note').value }, 'Catatan disimpan.', st);
    }
  });

  await load();
});
