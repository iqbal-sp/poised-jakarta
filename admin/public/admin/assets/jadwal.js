// D1 Jadwal: one week — 3 stats, a calendar to jump to any week, day tabs, the sessions of the chosen day, and
// "Rilis minggu" when the week (or part of it) is not on the schedule yet.
Admin.start(async () => {
  const { api, toast, icon, esc, fmt, addDays, mondayOf, HARI_PENDEK, setTabs, swap, hideSoft, firstPaint, closeDialog } = Admin;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  let start = params.get('start') || '', day = params.get('day') || '', week = null, painted = false;

  async function load(newStart) {
    week = await api(`/api/admin/week${newStart ? `?start=${newStart}` : ''}`);
    start = week.week.start;
    const days = week.days.map(d => d.date);
    if (day !== 'all' && !days.includes(day)) day = days.includes(week.week.today) ? week.week.today : (week.days.find(d => d.sessions.length)?.date || start);
    render();
  }

  function syncUrl() {
    const q = new URLSearchParams({ start, day });
    history.replaceState(null, '', `?${q}`);
  }

  // ---------------- render
  function render() {
    syncUrl();
    $('open-cal').innerHTML = `${icon('jadwal', 16)}<span>${fmt.range(week.week.start, week.week.end)}</span>`;
    $('sync-note').hidden = !week.site_sync;
    renderRelease(); renderStats(); renderTabs(); renderList();
    // a week not prepared yet shows only the three ways to start it
    const blank = week.publish.state === 'empty' && !week.publish.past;
    $('stats').hidden = blank; $('day-tabs').closest('section').hidden = blank;
    painted = true;
  }

  // ---------------- the week: empty → prepare it; draft → check, then "Rilis ke website"; on the website → live
  const stamp = iso => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString(); return `${fmt.short(d.slice(0, 10))} ${d.slice(11, 16)}`; };
  function renderRelease() {
    const p = week.publish, r = week.release, bar = $('week-bar'), range = fmt.range(week.week.start, week.week.end);
    const who = e => (e ? e.split('@')[0] : '');
    const extra = '';
    // 1 Siapkan → 2 Sesuaikan → 3 Rilis: where this week is
    const steps = n => `<ol class="wk__steps" aria-label="Langkah">${['Siapkan', 'Sesuaikan per tanggal', 'Rilis ke website'].map((t, k) =>
      `<li class="${k < n ? 'is-done' : k === n ? 'is-now' : ''}"${k === n ? ' aria-current="step"' : ''}><span>${k < n ? icon('check', 12) : k + 1}</span>${t}</li>`).join('')}</ol>`;
    if (p.state === 'empty') {
      bar.hidden = p.past;
      bar.className = 'wk wk--empty';
      const has = p.copy_from.length;
      bar.innerHTML = `${steps(0)}
        <div class="wk__head"><span class="wk__icon">${icon('jadwal', 20)}</span>
          <div><h2 class="wk__title">Belum ada jadwal untuk ${esc(range)}</h2>
          <p class="wk__lead">${has ? 'Paling cepat: salin minggu yang mirip, lalu sesuaikan per tanggal.' : 'Tambah sesinya satu per satu.'} Belum tampil di website sampai kamu rilis.</p></div></div>
        ${has ? `<div class="wk__copy">
          <label class="wk__label" for="copy-src">Salin dari</label>
          <select class="select" id="copy-src">${p.copy_from.map((w, i) =>
            `<option value="${w.start}">${i === 0 && w.start === addDays(week.week.start, -7) ? 'Minggu lalu · ' : ''}${esc(fmt.range(w.start, addDays(w.start, 6)))}</option>`).join('')}</select>
          <div class="wk__preview" id="copy-preview"></div>
          <div class="wk__go"><button type="button" class="btn btn--glaze" data-wk="fill-copy" id="copy-go"></button>
            <span class="wk__or">atau</span><button type="button" class="btn btn--text" data-wk="add-first">mulai dari kosong</button></div>
        </div>` : `<div class="wk__go"><button type="button" class="btn btn--glaze" data-wk="add-first">${icon('plus', 16)}Tambah sesi pertama</button></div>`}`;
      if (has) { drawPreview(); $('copy-src').addEventListener('change', drawPreview); }
      return;
    }
    bar.hidden = false;
    if (p.state === 'draft') {
      bar.className = 'wk wk--draft';
      bar.innerHTML = `${steps(1)}<div class="wk__row"><div class="wk__text"><span class="wk__pill is-draft">Draf</span><span><b>Belum tampil di website.</b> ${p.sessions ? `${p.sessions} sesi. Cek dan ubah per tanggal, lalu rilis.` : 'Tambah sesinya, lalu rilis.'}</span></div>
        <div class="wk__acts">${extra}<button type="button" class="btn btn--glaze" data-wk="publish"${p.sessions ? '' : ' disabled'}>Rilis ke website</button></div></div>`;
    } else {
      bar.className = 'wk wk--live';
      bar.innerHTML = `<div class="wk__text"><span class="wk__pill is-live">Tampil di website</span><span>${p.published_at ? `Dirilis ${esc(stamp(p.published_at))}${p.published_by ? ` oleh ${esc(who(p.published_by))}` : ''}. ` : ''}Perubahan sesi langsung tampil.</span></div>
        <div class="wk__acts">${p.past ? '' : `${extra}<button type="button" class="btn btn--text wk__pull" data-wk="unpublish">Tarik dari website</button>`}</div>`;
    }
  }

  const scheduled = () => week.days.flatMap(d => d.sessions).filter(s => s.status === 'scheduled');

  function dotChart(colorOf) {
    const ss = scheduled();
    if (!ss.length) return '';
    const rows = Math.min(11, Math.max(...ss.map(s => s.capacity)));
    return `<div class="dots" aria-hidden="true">${ss.map((s, i) => `<div class="dots__col" style="--i:${i}">${Array.from({ length: rows }, (_, r) => {
      const c = colorOf(s, r); return `<i class="dots__d"${c ? ` style="background:${c}"` : ''}></i>`;
    }).join('')}</div>`).join('')}</div>`;
  }

  function renderStats() {
    const st = week.stats, pct = st.capacity ? Math.round(st.filled / st.capacity * 100) : 0;
    const firstFull = scheduled().find(s => s.full);
    let i = 0;
    // on phones the three cards are a wallet stack (app.css): the ones behind show their title and number on the edge
    const card = (title, ic, color, soft, num, cap, chart) => `
      <article class="st st--${i}" data-i="${i++}" style="--tone:${color};--tone-soft:${soft}">
        <div class="st__top">
          <span class="st__title"><span class="st__chip" style="background:${soft};color:${color}">${icon(ic, 16)}</span>${title}</span>
          <span class="st__arrow">${icon('arrow-up-right', 16)}</span>
          <span class="st__peek" aria-hidden="true">${num}</span>
        </div>
        <div class="st__bottom">
          <div><div class="st__num">${num}</div><div class="st__cap">${cap}</div></div>
          ${chart}
        </div>
      </article>`;
    const html =
      card('Spot terisi', 'pengajar', 'var(--ox)', 'var(--ox-soft)', st.filled,
        st.capacity ? `<b style="color:var(--ox)">${pct}%</b> dari ${st.capacity} spot` : 'Belum ada sesi',
        dotChart((s, r) => r < s.filled ? 'var(--ox)' : null)) +
      card('Belum bayar', 'wallet', 'var(--amber)', 'var(--amber-soft)', st.unpaid,
        st.unpaid ? `<b style="color:var(--amber)">${st.unpaid_sessions} sesi</b> belum lunas` : 'Semua sudah lunas',
        dotChart((s, r) => r < s.held ? 'var(--amber)' : r < s.filled ? '#E8CFA8' : null)) +
      card('Waitlist', 'waitlist', 'var(--slate)', 'var(--slate-soft)', st.waitlist,
        st.full_sessions ? `<b style="color:var(--slate)">${st.full_sessions} sesi penuh</b>${firstFull ? ` · ${fmt.short(firstFull.date)}` : ''}` : 'Belum ada yang menunggu',
        dotChart((s, r) => r < s.filled ? (s.full ? 'var(--slate)' : '#C9D4E3') : null));
    if (painted) { swap($('stats'), html); setTimeout(stack, 120); }   // another week: a quiet crossfade (new cards land at 110 ms)
    else { $('stats').innerHTML = html; firstPaint($('stats')); }   // first paint: cards rise, dot columns grow
    stack();
  }

  // ---------------- the wallet stack (phones): which card is in front; tap a card behind to bring it forward
  let front = 0;
  const WALLET = matchMedia('(max-width: 720px)');
  function stack() {
    const el = $('stats');
    el.classList.toggle('is-wallet', WALLET.matches);
    const order = [front, ...[0, 1, 2].filter(n => n !== front)];          // front first, then the rest in their order
    el.style.setProperty('--n', 3);
    order.forEach((n, depth) => {
      const c = el.querySelector(`.st[data-i="${n}"]`);
      if (!c) return;
      c.style.setProperty('--depth', depth);
      c.classList.toggle('is-front', depth === 0);
      if (WALLET.matches) { c.setAttribute('role', 'button'); c.tabIndex = depth === 0 ? -1 : 0; c.setAttribute('aria-expanded', String(depth === 0)); }
      else { c.removeAttribute('role'); c.removeAttribute('tabindex'); c.removeAttribute('aria-expanded'); }
    });
  }
  WALLET.addEventListener('change', stack);
  const bringForward = c => { if (!c || !WALLET.matches || c.classList.contains('is-front')) return; front = Number(c.dataset.i); stack(); };
  $('stats').addEventListener('click', e => bringForward(e.target.closest('.st')));
  $('stats').addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const c = e.target.closest('.st'); if (c && !c.classList.contains('is-front')) { e.preventDefault(); bringForward(c); } } });


  function renderTabs() {
    const item = (key, label, num, mark) => ({ key, html: `${label} <b>${num}</b>${mark ? '<i class="tab__mark" title="Ada sesi penuh"></i>' : ''}` });
    setTabs($('day-tabs'), [item('all', 'Semua', 'hari'), ...week.days.map(d => {
      const dt = new Date(`${d.date}T00:00:00Z`);
      return item(d.date, HARI_PENDEK[dt.getUTCDay()], dt.getUTCDate(), d.sessions.some(s => s.full));
    })], day, 'data-day');
  }

  // column widths live in app.css (.r-sess): a narrower set on small laptops, a card per session on phones
  function row(s) {
    let filled;
    if (s.status === 'cancelled') filled = '<span class="pill pill--dibatalkan">Dibatalkan</span>';
    else if (s.full) filled = `<span class="pill pill--penuh">Penuh · ${s.filled}/${s.capacity}</span><span class="s-count is-full">${s.filled}/${s.capacity}</span>`;
    else filled = `<span class="meter"><span class="meter__bar"><i style="width:${Math.round(s.filled / s.capacity * 100)}%"></i></span>${s.filled}/${s.capacity}</span>`;
    // the row opens the session (its title link stretches over the row); the bin removes it: deleted outright while
    // nobody is written down, otherwise cancelled (names stay on record). Not for past days or cancelled sessions.
    const canRemove = s.status === 'scheduled' && s.date >= week.week.today;
    const act = canRemove ? `<button type="button" class="s-act" data-remove="${s.id}" aria-label="${s.names ? 'Batalkan' : 'Hapus'} ${esc(s.title)} ${esc(s.start)}" title="${s.names ? 'Batalkan sesi' : 'Hapus sesi'}">${icon('hapus', 16)}</button>` : '';
    return `<div class="tbl__row r-sess is-link${s.status === 'cancelled' ? ' is-cancelled' : ''}" data-sess="${s.id}">
      <span class="s-time"><span class="s-start">${esc(s.start)}</span><span class="s-dash"> – </span><span class="s-end">${esc(s.end)}</span></span>
      <span class="s-main"><div class="s-name"><a class="s-link" href="/admin/sesi?id=${s.id}">${esc(s.title)}</a>${s.full && s.status !== 'cancelled' ? '<span class="s-badge">Penuh</span>' : ''}</div><div class="s-cat">${s.teacher ? `<span class="s-who">${esc(s.teacher.name)} · </span>` : ''}${esc(s.category)}</div></span>
      <span class="s-teacher">${esc(s.teacher?.name || '—')}</span>
      <span class="s-fill">${filled}</span>
      <span class="s-wait${s.waitlist ? ' has' : ''}">${s.waitlist || '—'}</span>
      <span class="s-go">${act}<span class="s-chev">${icon('chevron-right', 16)}</span></span>
    </div>`;
  }

  // one tray per day, as in Figma (1614:10421): "Senin 14 Des … 4 sesi", then the card with the sessions
  function tray(d) {
    const head = `<div class="tbl__head r-sess"><span>Jam</span><span>Kelas</span><span>Pengajar</span><span>Terisi</span><span>Waitlist</span><span></span></div>`;
    const live = d.sessions.filter(s => s.status === 'scheduled').length;
    const dt = new Date(`${d.date}T00:00:00Z`);
    return `<div class="tray">
      <div class="tray__head"><span class="tray__title">${Admin.HARI[dt.getUTCDay()]}</span><span class="tray__meta">${fmt.short(d.date)}</span>
        <span class="tray__right">${d.sessions.length ? `${live} sesi` : ''}</span></div>
      <div class="tray__card">${d.sessions.length ? head + d.sessions.map(row).join('')
        : `<div class="tbl__empty">Belum ada sesi di hari ini.${d.date >= week.week.today ? ` <button type="button" class="btn btn--text" data-add="${d.date}">Tambah sesi</button>` : ''}</div>`}</div>
    </div>`;
  }

  function renderList() {
    // a week being prepared shows every day from today on (so sessions can be added to an empty day)
    const editing = week.publish.state !== 'empty' && !week.publish.past;
    const days = day === 'all' ? week.days.filter(d => d.sessions.length || (editing && d.date >= week.week.today)) : week.days.filter(d => d.date === day);
    swap($('list'), week.publish.state === 'empty' && !week.publish.past ? ''
      : days.length ? days.map(tray).join('')
      : '<div class="tray"><div class="tray__card"><div class="tbl__empty">Belum ada sesi di minggu ini.</div></div></div>', { animate: painted });
  }

  // ---------------- interactions
  $('day-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    day = b.dataset.day; renderTabs(); renderList(); syncUrl();
  });

  // what a copy brings: sessions per day of the chosen week
  function drawPreview() {
    const w = week.publish.copy_from.find(x => x.start === $('copy-src').value); if (!w) return;
    const names = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    $('copy-preview').innerHTML = w.days.map((n, k) => `<span class="wk__day${n ? '' : ' is-zero'}"><b>${n}</b>${names[k]}</span>`).join('');
    $('copy-go').textContent = `Salin ${w.sessions} sesi`;
  }

  // ---------------- preparing and releasing the week
  const range = () => fmt.range(week.week.start, week.week.end);
  async function fill(from, btn) {
    const source = from === 'copy' ? $('copy-src').value : undefined;
    const state = btn ? Admin.busyButton(btn, from === 'empty' ? 'Menyiapkan…' : 'Menyalin…') : null;
    try {
      const res = await api('/api/admin/weeks/fill', { method: 'POST', body: { start, from, source } });
      week = res; state?.fail(); render();
      toast(from === 'empty' ? `Minggu ${range()} siap diisi. Tambah sesi di tiap hari.`
        : `${res.created} sesi disalin dari ${fmt.range(source, addDays(source, 6))} sebagai draf. Sesuaikan per tanggal, lalu rilis.`);
    } catch (err) { state?.fail(); toast(err.message, { error: true }); }
  }
  $('week-bar').addEventListener('click', async e => {
    const b = e.target.closest('[data-wk]'); if (!b || b.disabled) return;
    const what = b.dataset.wk;
    if (what === 'add-first') return openAddSession();
    if (what.startsWith('fill-')) return fill(what.slice(5), b);
    if (what === 'publish') {
      const res = await Admin.confirmAction({
        title: `Rilis jadwal ${range()} ke website?`,
        body: `${week.publish.sessions} sesi langsung tampil di website dan bisa dibooking lewat WhatsApp.`,
        confirm: 'Rilis ke website', danger: false, busy: 'Merilis…', done: 'Dirilis',
        busyText: `Sedang menampilkan jadwal ${range()} di website…`,
        run: () => api('/api/admin/weeks/publish', { method: 'POST', body: { start, published: true } }),
      });
      if (res) { week = res; render(); toast(`Jadwal ${range()} tampil di website.`); }
    } else if (what === 'unpublish') {
      const res = await Admin.confirmAction({
        title: `Tarik jadwal ${range()} dari website?`,
        body: 'Minggu ini jadi draf lagi: hilang dari website, tapi semua sesi dan nama tetap tersimpan di dashboard.',
        confirm: 'Tarik dari website', busy: 'Menarik…', done: 'Ditarik',
        run: () => api('/api/admin/weeks/publish', { method: 'POST', body: { start, published: false } }),
      });
      if (res) { week = res; render(); toast(`Jadwal ${range()} ditarik dari website. Sekarang draf.`); }
    }
  });

  // ---------------- Tambah sesi (one date)
  const sessDlg = $('sess-dlg'), sf = $('sess-form');
  let opts = null, catalog = null;
  $('add-sess').innerHTML = `${icon('plus', 16)}<span>Tambah sesi</span>`;
  $('add-sess').addEventListener('click', () => openAddSession());
  // which date "Tambah sesi" starts on: the day tab (if not past), else today in this week, else its first day
  function defaultDate() {
    const t = week.week.today;
    if (day !== 'all' && day >= t) return day;
    if (t >= week.week.start && t <= week.week.end) return t;
    return week.week.start > t ? week.week.start : t;
  }
  async function openAddSession(date = defaultDate()) {
    try { [opts, catalog] = await Promise.all([opts || api('/api/admin/options'), catalog || api('/api/admin/catalog')]); }
    catch (err) { toast(err.message, { error: true }); return; }
    sf.reset();
    sf.date.value = date; sf.date.min = week.week.today;
    subLine();
    sf.class_id.innerHTML = '<option value="" disabled selected>Pilih kelas</option>' + opts.classes.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    sf.category.innerHTML = opts.categories.map(c => `<option>${esc(c)}</option>`).join('');
    sf.teacher_id.innerHTML = '<option value="">—</option>' + opts.teachers.map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
    $('sess-error').hidden = true;
    sessDlg.showModal();
  }
  // the line under the title follows the date: which week, and whether it shows on the website yet
  function subLine() {
    const d = sf.date.value; if (!d) { $('sess-sub').textContent = ''; return; }
    const inWeek = d >= week.week.start && d <= week.week.end;
    $('sess-sub').textContent = `${fmt.long(d)} · ${inWeek ? (week.publish.state === 'published' ? 'langsung tampil di website' : 'draf, belum tampil di website') : 'minggu lain — masuk draf kalau minggunya belum dirilis'}`;
  }
  sf.date.addEventListener('change', subLine);
  // a class fills in its name, category, kuota and (first) teacher; all can still be changed
  sf.class_id.addEventListener('change', () => {
    const c = opts.classes.find(x => x.id === sf.class_id.value); if (!c) return;
    sf.title.placeholder = c.name; sf.category.value = c.category; sf.capacity.value = c.default_capacity || 11;
    const t = catalog.classes.find(x => x.id === c.id)?.teachers?.[0]; if (t) sf.teacher_id.value = t;
  });
  sf.start.addEventListener('change', () => {           // a class is an hour unless said otherwise (Express 45 min)
    if (sf.end.value || !sf.start.value) return;
    const [h, m] = sf.start.value.split(':').map(Number), len = sf.category.value === 'Express' ? 45 : 60, t = h * 60 + m + len;
    sf.end.value = `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  });
  $('sess-close').addEventListener('click', () => closeDialog(sessDlg));
  sf.addEventListener('submit', async e => {
    e.preventDefault();
    $('sess-error').hidden = true;
    const state = Admin.busyButton($('sess-save'), 'Menambahkan…');
    try {
      const sessDate = sf.date.value;
      const res = await api('/api/admin/sessions', { method: 'POST', body: {
        date: sessDate, class_id: sf.class_id.value, title: sf.title.value.trim(), start: sf.start.value, end: sf.end.value,
        category: sf.category.value, capacity: sf.capacity.value, teacher_id: sf.teacher_id.value || null,
      } });
      state.done('Ditambahkan');
      const name = sf.title.value.trim() || sf.class_id.selectedOptions[0].text;
      // the week of that date is shown (it may be another week than the one on screen)
      setTimeout(() => { closeDialog(sessDlg); week = res; start = week.week.start; day = sessDate; render();
        toast(`${name} ${fmt.dayLong(sessDate)} ${sf.start.value} ditambahkan${week.publish.state === 'published' ? ' dan tampil di website' : ' (draf)'}.`); }, 450);
    } catch (err) { state.fail(); $('sess-error').textContent = err.message; $('sess-error').hidden = false; }
  });
  $('list').addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) { e.preventDefault(); openAddSession(b.dataset.add); } });

  const published = () => week.publish.state === 'published';
  // remove a session from the list: delete it if nobody is written down, otherwise cancel it (names stay on record,
  // package credits come back on their own, the website drops it)
  $('list').addEventListener('click', async e => {
    const b = e.target.closest('[data-remove]'); if (!b) return;
    e.preventDefault();
    const s = week.days.flatMap(d => d.sessions).find(x => String(x.id) === b.dataset.remove); if (!s) return;
    const when = `${fmt.long(s.date)} · ${s.start} – ${s.end}${s.teacher ? ` · ${s.teacher.name}` : ''}`;
    const rowEl = b.closest('.tbl__row');
    let res;
    if (!s.names) {
      res = await Admin.confirmAction({
        title: `Hapus ${s.title}?`, danger: true,
        body: `${when}. Belum ada nama di sesi ini, jadi sesinya dihapus dari jadwal${published() ? ' dan website' : ''}.`,
        confirm: 'Hapus sesi', busy: 'Menghapus…', done: 'Terhapus',
        busyText: `Sedang menghapus ${s.title} ${s.start}…`,
        run: () => api(`/api/admin/sessions/${s.id}`, { method: 'DELETE' }),
      });
      if (!res) return;
      await Admin.fadeOut(rowEl); week = res; render();
      toast(`${s.title} ${fmt.dayLong(s.date)} ${s.start} dihapus dari jadwal.`);
      return;
    }
    const who = [s.filled ? `${s.filled} peserta` : '', s.waitlist ? `${s.waitlist} waitlist` : ''].filter(Boolean).join(' dan ');
    res = await Admin.confirmAction({
      title: `Batalkan ${s.title}?`, danger: true,
      body: `${when}. Sesi ini sudah ada namanya, jadi tidak dihapus tapi ditandai Dibatalkan${published() ? ' dan hilang dari website' : ''}. Catatan nama tetap tersimpan.`
        + (s.on_package ? ` Kredit paket ${s.on_package} peserta otomatis kembali.` : '')
        + (who ? ` Jangan lupa kabari ${who} lewat WhatsApp.` : ''),
      confirm: 'Batalkan sesi', busy: 'Membatalkan…', done: 'Dibatalkan',
      busyText: `Sedang membatalkan ${s.title} ${s.start}…`,
      run: () => api(`/api/admin/sessions/${s.id}`, { method: 'PATCH', body: { status: 'cancelled' } }),
    });
    if (!res) return;
    await load(start);
    toast(`${s.title} ${fmt.dayLong(s.date)} ${s.start} dibatalkan.${who ? ` Kabari ${who} lewat WhatsApp.` : ''}`);
  });

  // ---------------- calendar popover
  const cal = $('cal'); let calMonth = '';
  async function openCal() {
    calMonth = (day !== 'all' ? day : start).slice(0, 7);
    await drawCal();
    const r = $('picker').getBoundingClientRect();
    cal.style.top = `${r.bottom + window.scrollY + 8}px`;
    cal.style.left = `${Math.max(16, r.right + window.scrollX - 320)}px`;
    cal.hidden = false; $('open-cal').setAttribute('aria-expanded', 'true');
    cal.querySelector('.is-selected, .is-today, .cal__day')?.focus();
  }
  function closeCal() { $('open-cal').setAttribute('aria-expanded', 'false'); hideSoft(cal); }
  async function drawCal() {
    let data;
    try { data = await api(`/api/admin/calendar?month=${calMonth}`); }
    catch (err) { Admin.inlineError(cal, err, () => drawCal(), { title: 'Kalender belum bisa dimuat' }); return; }
    const first = `${calMonth}-01`, gridStart = mondayOf(first);
    const wd = ['Sn', 'Sl', 'Rb', 'Km', 'Jm', 'Sb', 'Mg'];
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const date = addDays(gridStart, i);
      if (i >= 35 && date.slice(0, 7) !== calMonth) break;
      const inWeek = date >= start && date <= week.week.end;
      const cls = ['cal__day', date.slice(0, 7) !== calMonth && 'is-other', inWeek && 'is-week', inWeek && i % 7 === 0 && 'is-mon', inWeek && i % 7 === 6 && 'is-sun',
        date === data.today && 'is-today', day === date && 'is-selected'].filter(Boolean).join(' ');
      cells.push(`<button type="button" class="${cls}" data-date="${date}" aria-label="${fmt.long(date)}"><span class="cal__num"><span>${Number(date.slice(8))}</span><i class="cal__dot${data.days[date] ? '' : ' is-empty'}"></i></span></button>`);
    }
    cal.innerHTML = `<div class="cal__head"><button class="cal__nav" type="button" data-m="-1" aria-label="Bulan sebelumnya">${icon('chevron-left', 16)}</button>
      <span>${fmt.month(calMonth)}</span><button class="cal__nav" type="button" data-m="1" aria-label="Bulan berikutnya">${icon('chevron-right', 16)}</button></div>
      <div class="cal__grid">${wd.map(w => `<span class="cal__wd">${w}</span>`).join('')}${cells.join('')}</div>
      <div class="cal__foot"><button class="btn--text btn" type="button" data-today style="color:var(--ox)">Hari ini</button>
      <span class="cal__legend"><i class="cal__dot"></i>Ada sesi yang sudah dirilis</span></div>`;
  }
  $('open-cal').addEventListener('click', () => (cal.hidden ? openCal() : closeCal()));
  cal.addEventListener('click', async e => {
    const nav = e.target.closest('[data-m]');
    if (nav) { const [y, m] = calMonth.split('-').map(Number); const dt = new Date(Date.UTC(y, m - 1 + Number(nav.dataset.m), 1)); calMonth = dt.toISOString().slice(0, 7); return drawCal(); }
    const pick = e.target.closest('[data-date]') || (e.target.closest('[data-today]') && { dataset: { date: week.week.today } });
    if (pick) {
      // the week loads: the picker says so and the list dims; on failure the old week stays and a toast says why
      const prevDay = day; day = pick.dataset.date; closeCal();
      const state = Admin.busyButton($('open-cal'), 'Memuat minggu…');
      document.querySelector('.sessions, #list')?.classList.add('is-loading-soft');
      try { await load(mondayOf(day)); state.fail(); render(); }
      catch (err) { day = prevDay; state.fail(); render(); toast(err.message, { error: true }); }
      finally { document.querySelector('.sessions, #list')?.classList.remove('is-loading-soft'); }
    }
  });
  document.addEventListener('click', e => { if (!cal.hidden && !cal.contains(e.target) && !$('picker').contains(e.target)) closeCal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !cal.hidden) { closeCal(); $('open-cal').focus(); } });

  await load(start);
});
