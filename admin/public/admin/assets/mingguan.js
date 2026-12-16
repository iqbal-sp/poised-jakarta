// D3 Jadwal mingguan tetap: the weekly template, one day at a time. Edits stay in the page until "Simpan perubahan",
// which sends the whole list (PUT /api/admin/templates).
Admin.start(async () => {
  const { api, toast, icon, esc, setTabs, swap } = Admin;
  const $ = id => document.getElementById(id);
  const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];      // weekday 1–7
  let rows = [], options = null, day = 1, dirty = false, nextKey = 1, shownDay = null;

  $('back').innerHTML = `${icon('back', 16)}Jadwal`;
  $('add').innerHTML = `${icon('plus', 16)}Tambah sesi`;

  const withKeys = list => list.map(r => ({ ...r, key: nextKey++ }));
  function setDirty(on) { dirty = on; $('save').disabled = !on; }
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // columns in app.css (.r-tpl); on tablets and phones each session becomes a small card
  const opt = (items, value, empty) => (empty ? `<option value="">${empty}</option>` : '') + items.map(([v, l]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(l)}</option>`).join('');
  // each control sits in a label: the small caption only shows on tablets and phones, where the row is a card
  const F = (cls, label, control) => `<label class="tpl-f tpl-f--${cls}"><span class="tpl-f__l">${label}</span>${control}</label>`;
  const rowHtml = r => `<div class="tbl__row r-tpl" data-key="${r.key}">
    ${F('start', 'Mulai', `<input class="input" type="time" data-f="start" value="${esc(r.start)}" aria-label="Jam mulai">`)}
    ${F('end', 'Selesai', `<input class="input" type="time" data-f="end" value="${esc(r.end)}" aria-label="Jam selesai">`)}
    ${F('title', 'Nama di jadwal', `<input class="input" data-f="title" value="${esc(r.title)}" maxlength="80" aria-label="Nama di jadwal" placeholder="mis. Express Barre the Upper Edit">`)}
    ${F('class', 'Kelas', `<select class="select" data-f="class_id" aria-label="Kelas">${opt(options.classes.map(c => [c.id, c.name]), r.class_id || '', '— tanpa kelas —')}</select>`)}
    ${F('cat', 'Kategori', `<select class="select" data-f="category" aria-label="Kategori">${opt(options.categories.map(c => [c, c]), r.category)}</select>`)}
    ${F('teacher', 'Pengajar', `<select class="select" data-f="teacher_id" aria-label="Pengajar">${opt(options.teachers.map(t => [t.id, t.name]), r.teacher_id || '', '—')}</select>`)}
    ${F('cap', 'Kuota', `<input class="input" type="number" min="1" max="50" data-f="capacity" value="${r.capacity}" aria-label="Kuota">`)}
    <button class="del" type="button" data-del aria-label="Hapus sesi ${esc(r.title)}">${icon('hapus', 18)}</button>
  </div>`;
  const dayRows = () => rows.filter(r => r.weekday === day).sort((a, b) => a.start.localeCompare(b.start));

  // tabs + tray head: updated in place
  function renderHead() {
    setTabs($('tabs'), DAYS.map((d, i) => ({ key: String(i + 1), html: `${d} <b>${rows.filter(r => r.weekday === i + 1).length}</b>` })), String(day), 'data-day');
    $('day-title').textContent = DAYS[day - 1];
    $('day-meta').textContent = `${dayRows().length} sesi rutin`;
  }
  // the rows: a crossfade when the day changes, otherwise a plain refresh
  function renderRows(animate) {
    const list = dayRows();
    swap($('rows'), list.length
      ? `<div class="tbl__head r-tpl"><span>Mulai</span><span>Selesai</span><span>Nama di jadwal</span><span>Kelas</span><span>Kategori</span><span>Pengajar</span><span>Kuota</span><span></span></div>${list.map(rowHtml).join('')}`
      : `<div class="tbl__empty">Belum ada sesi rutin di hari ${DAYS[day - 1]}.</div>`, { animate });
  }
  function render() { renderHead(); renderRows(shownDay !== null && shownDay !== day); shownDay = day; }

  // ---- edits (in place: no re-render while typing)
  $('rows').addEventListener('input', e => {
    const f = e.target.dataset.f; if (!f) return;
    const rowEl = e.target.closest('[data-key]');
    const r = rows.find(x => x.key === Number(rowEl.dataset.key));
    const prevClass = options.classes.find(c => c.id === r.class_id);
    r[f] = f === 'capacity' ? Number(e.target.value) : e.target.value;
    if (f === 'class_id') {                       // picking a class fills in its name, category and kuota
      const c = options.classes.find(x => x.id === r.class_id);
      if (c) {
        if (!r.title || r.title === prevClass?.name) r.title = c.name;
        if (r.category !== 'Express') r.category = c.category;
        r.capacity = c.default_capacity;
        rowEl.querySelector('[data-f="title"]').value = r.title;
        rowEl.querySelector('[data-f="category"]').value = r.category;
        rowEl.querySelector('[data-f="capacity"]').value = r.capacity;
      }
    }
    setDirty(true);
  });
  $('rows').addEventListener('click', e => {
    if (!e.target.closest('[data-del]')) return;
    const rowEl = e.target.closest('[data-key]'), key = Number(rowEl.dataset.key);
    rows = rows.filter(r => r.key !== key); setDirty(true);
    const done = () => { rowEl.remove(); renderHead(); if (!dayRows().length) renderRows(false); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return done();
    rowEl.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateX(12px)' }], { duration: 180, easing: 'ease-in' }).onfinish = done;
  });
  $('tabs').addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b && Number(b.dataset.day) !== day) { day = Number(b.dataset.day); render(); } });
  $('add').addEventListener('click', () => {
    const last = dayRows().sort((a, b) => b.end.localeCompare(a.end))[0];
    const r = { key: nextKey++, id: null, weekday: day, start: last ? last.end : '17:00', end: last ? last.end : '18:00', title: '', class_id: null, category: 'Barre', teacher_id: null, capacity: 11 };
    rows.push(r); setDirty(true);
    if (dayRows().length === 1) renderRows(false);
    else $('rows').insertAdjacentHTML('beforeend', rowHtml(r));
    renderHead();
    const el = $('rows').querySelector(`[data-key="${r.key}"]`);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.22, 1, .36, 1)' });
    el.querySelector('[data-f="title"]').focus();
  });

  // ---- save the whole list
  $('save').addEventListener('click', async () => {
    const btn = $('save'), state = Admin.busyButton(btn, 'Menyimpan…');
    try {
      const body = { rows: rows.map(({ key, ...r }) => ({ ...r, class_id: r.class_id || null, teacher_id: r.teacher_id || null })) };
      const res = await api('/api/admin/templates', { method: 'PUT', body });
      rows = withKeys(res.rows); render();
      state.done('Tersimpan', () => setDirty(false));
      toast('Jadwal mingguan disimpan. Sesi yang sudah dirilis mulai hari ini ikut berubah.');
    } catch (err) {
      state.fail();
      toast(err.message, { error: true });
      const m = err.message.match(/^Baris (\d+)/);       // jump to the day of the row the server complained about
      if (m) { const r = rows[Number(m[1]) - 1]; if (r) { day = r.weekday; render(); } }
    }
  });

  const [tpl, opts] = await Promise.all([api('/api/admin/templates'), api('/api/admin/options')]);
  options = opts; rows = withKeys(tpl.rows); $('sync-note').hidden = !tpl.site_sync;
  render();
});
