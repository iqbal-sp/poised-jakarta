// D5 Kelas & Pengajar — two tabs. Kelas: category chips, the classes in a table (Tampil = shown on the site, saved at
// once), the chosen class in the panel on the right. Pengajar: the same for teachers. Simpan in the panel saves that
// one item; the site follows within a few seconds (details.js, teachers.js, m.js read window.PoisedCatalog).
(() => {
  const { api, toast, icon, esc, swap, setTabs, sitePhoto } = Admin;
  const $ = id => document.getElementById(id);
  const tabsEl = $('tabs'), chipsEl = $('chips'), listEl = $('list'), panelEl = $('panel'), addBtn = $('add'), subEl = $('sub'),
    pickEl = $('pick'), fileInput = $('photo-input');

  let data = { categories: [], classes: [], teachers: [] };
  let tab = 'kelas', chip = 'all', sel = null;          // sel: an id, or 'new'
  let draft = null, base = null, busy = false, uploading = false;

  const KIND = {
    kelas: { list: () => data.classes, one: 'kelas', url: '/api/admin/classes', sub: 'Klik kelas untuk ubah deskripsi, foto, pengajar atau kuota.', add: 'Tambah kelas' },
    pengajar: { list: () => data.teachers, one: 'pengajar', url: '/api/admin/teachers', sub: 'Klik pengajar untuk ubah foto, cerita atau kelas yang diajarnya.', add: 'Tambah pengajar' },
  };
  const K = () => KIND[tab];
  const item = id => K().list().find(x => x.id === id);
  const teacherName = id => data.teachers.find(t => t.id === id)?.name || id;
  const className = id => data.classes.find(c => c.id === id)?.name || id;
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const FIELDS = { kelas: ['name', 'description', 'notes', 'teachers', 'capacity', 'visible', 'photo', 'category'], pengajar: ['name', 'bio', 'classes', 'visible', 'photo'] };
  const formOf = x => Object.fromEntries(FIELDS[tab].map(f => [f, Array.isArray(x[f]) ? x[f].slice() : x[f]]));
  const changed = () => (draft && base ? FIELDS[tab].filter(f => !same(draft[f], base[f])) : []);
  const dirty = () => changed().length > 0;

  function blank() {
    const cat = chip !== 'all' ? chip : 'Barre';
    return tab === 'kelas'
      ? { name: '', description: '', notes: '', teachers: [], capacity: 11, visible: true, photo: null, category: cat }
      : { name: '', bio: '', classes: [], visible: true, photo: null };
  }

  // ---------------- head: tabs + chips
  function drawHead() {
    setTabs(tabsEl, [
      { key: 'kelas', html: `Kelas <b>${data.classes.length}</b>` },
      { key: 'pengajar', html: `Pengajar <b>${data.teachers.length}</b>` },
    ], tab, 'data-tab');
    subEl.textContent = K().sub;
    addBtn.innerHTML = `${icon('plus', 16)}${K().add}`;
    chipsEl.hidden = tab !== 'kelas';
    if (tab !== 'kelas') return;
    const items = [['all', 'Semua', data.classes.length], ...data.categories.map(c => [c, c, data.classes.filter(x => x.category === c).length])];
    const have = new Map([...chipsEl.children].map(b => [b.dataset.chip, b]));
    items.forEach(([key, label, n]) => {
      let b = have.get(key);
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.chip = key; b.setAttribute('role', 'tab'); chipsEl.append(b); }
      const html = `${esc(label)}<b>${n}</b>`;
      if (b.innerHTML !== html) b.innerHTML = html;
      b.classList.toggle('is-active', key === chip);
      b.setAttribute('aria-selected', String(key === chip));
    });
  }

  // ---------------- list
  const COLS = { kelas: 'kr--kelas', pengajar: 'kr--pengajar' };
  function rowHTML(x) {
    const on = x.id === sel;
    const vis = `<span class="kr__vis"><input type="checkbox" class="check" data-vis="${x.id}"${x.visible ? ' checked' : ''} aria-label="Tampilkan ${esc(x.name)} di website"></span>`;
    if (tab === 'kelas') {
      const who = x.teachers.length ? x.teachers.map(teacherName).join(', ') : '—';
      return `<div class="kr ${COLS.kelas}${on ? ' is-sel' : ''}${x.visible ? '' : ' is-off'}" data-id="${x.id}" role="button" tabindex="0" aria-pressed="${on}">
        <span class="kr__name">${esc(x.name)}</span><span class="kr__who" title="${esc(who)}">${esc(who)}</span><span class="kr__num">${x.capacity}</span>${vis}</div>`;
    }
    const cls = x.classes.length ? x.classes.map(className).join(', ') : '—';
    return `<div class="kr ${COLS.pengajar}${on ? ' is-sel' : ''}${x.visible ? '' : ' is-off'}" data-id="${x.id}" role="button" tabindex="0" aria-pressed="${on}">
      <span class="kr__name"><span class="kr__face">${x.photo ? `<img src="${esc(sitePhoto(x.photo))}" alt="">` : esc(x.name[0])}</span>${esc(x.name)}</span>
      <span class="kr__who" title="${esc(cls)}">${esc(cls)}</span>${vis}</div>`;
  }

  function trayHTML(title, items) {
    const off = items.filter(x => !x.visible).length;
    const head = tab === 'kelas'
      ? `<div class="kr kr--head ${COLS.kelas}"><span>Kelas</span><span>Pengajar</span><span>Kuota</span><span>Tampil</span></div>`
      : `<div class="kr kr--head ${COLS.pengajar}"><span>Pengajar</span><span>Kelas</span><span>Tampil</span></div>`;
    return `<section class="tray">
      <div class="tray__head"><span class="tray__title">${esc(title)}</span>
        <span class="tray__meta">${items.length} ${K().one}${off ? ` · ${off} belum tampil` : ''}</span></div>
      <div class="tray__card">${head}${items.length ? items.map(rowHTML).join('') : `<p class="tbl__empty">Belum ada ${K().one}.</p>`}</div>
    </section>`;
  }

  function listHTML() {
    if (tab === 'pengajar') return trayHTML('Pengajar', data.teachers);
    const cats = chip === 'all' ? data.categories : [chip];
    return cats.map(c => trayHTML(c, data.classes.filter(x => x.category === c))).join('');
  }
  const drawList = (animate = true) => swap(listEl, listHTML(), { animate });

  function markSel() {
    listEl.querySelectorAll('.kr[data-id]').forEach(r => { const on = r.dataset.id === sel; r.classList.toggle('is-sel', on); r.setAttribute('aria-pressed', String(on)); });
  }

  // ---------------- panel
  const multiLabel = (ids, nameOf, none) => (ids.length ? ids.map(nameOf).join(', ') : none);

  function panelHTML() {
    if (!draft) return `<div class="kp-empty">Pilih ${K().one} di kiri untuk mengubahnya.</div>`;
    const isNew = sel === 'new', d = draft, kelas = tab === 'kelas';
    const title = isNew ? (kelas ? 'Kelas baru' : 'Pengajar baru') : (base.name || '');
    const photo = d.photo ? `<img src="${esc(sitePhoto(d.photo))}" alt="">` : icon('image', 22);
    // phones/tablets: a subtitle under the title, the close button in the head, and "Tampil di website" as its own
    // settings row near the end (the head toggle is the desktop one; app.css shows one or the other)
    const sub = isNew ? (kelas ? `Kelas ${d.category} baru` : 'Pengajar baru')
      : kelas ? `${base.category} · ${base.teachers.length ? `${base.teachers.length} pengajar` : 'belum ada pengajar'}`
      : `Pengajar · ${base.classes.length ? `${base.classes.length} kelas` : 'belum ada kelas'}`;
    const tg = cls => `<label class="tg ${cls}"><span class="tg__text">Tampil</span><input type="checkbox" class="tg__input" data-f="visible"${d.visible ? ' checked' : ''}><span class="tg__track" aria-hidden="true"></span></label>`;
    return `<form class="kp-form" id="form" novalidate>
      <div class="kp-form__head">
        <div class="kp-form__titles"><h2 class="kp-form__title" id="form-title">${esc(title)}</h2><p class="kp-form__sub" id="form-sub">${esc(sub)}</p></div>
        ${tg('kp-tg-head')}
        <button type="button" class="kp-close" data-close aria-label="Tutup">${icon('close', 18)}</button>
      </div>
      <div class="kp-photo">
        <button type="button" class="kp-photo__img${d.photo ? '' : ' is-empty'}${kelas ? '' : ' is-portrait'}" data-photo aria-label="Ganti foto">${photo}</button>
        <div class="kp-photo__text">
          <span class="kp-photo__t">${kelas ? 'Foto kelas' : 'Foto pengajar'}</span>
          <span class="ct-hint">JPG/PNG · maks 5 MB</span>
          <button type="button" class="kp-photo__go" data-photo>${d.photo ? 'Ganti foto' : 'Pilih foto'}</button>
        </div>
      </div>
      ${kelas && isNew ? `<label class="field"><span class="field__label">Kategori</span>
        <select class="select input--lg" data-f="category">${data.categories.map(c => `<option${c === d.category ? ' selected' : ''}>${c}</option>`).join('')}</select></label>` : ''}
      <label class="field"><span class="field__label">${kelas ? 'Nama kelas' : 'Nama pengajar'}</span>
        <input class="input input--lg" data-f="name" maxlength="${kelas ? 60 : 40}" value="${esc(d.name)}"></label>
      ${kelas ? `
      <label class="field"><span class="field__label">Deskripsi</span>
        <textarea class="input input--area kp-desc" data-f="description" maxlength="3000" placeholder="Beberapa paragraf? Pisahkan dengan baris kosong.">${esc(d.description)}</textarea></label>
      <div class="kp-row">
        <div class="field"><span class="field__label" id="lbl-teachers">Pengajar</span>
          <button type="button" class="select input--lg kp-multi" data-pick="teachers" aria-labelledby="lbl-teachers" aria-haspopup="dialog">${esc(multiLabel(d.teachers, teacherName, 'Pilih pengajar'))}</button></div>
        <label class="field"><span class="field__label">Kuota</span>
          <input class="input input--lg" data-f="capacity" type="number" inputmode="numeric" min="1" max="50" value="${d.capacity}"></label>
      </div>
      <label class="field"><span class="field__label">Catatan (opsional)</span>
        <textarea class="input input--area kp-notes" data-f="notes" maxlength="600" rows="1" placeholder="mis. Please wear grip socks">${esc(d.notes)}</textarea></label>`
      : `
      <label class="field"><span class="field__label">Cerita</span>
        <textarea class="input input--area kp-bio" data-f="bio" maxlength="4000" placeholder="Beberapa paragraf? Pisahkan dengan baris kosong.">${esc(d.bio)}</textarea></label>
      <div class="field"><span class="field__label" id="lbl-classes">Kelas yang diajar</span>
        <button type="button" class="select input--lg kp-multi" data-pick="classes" aria-labelledby="lbl-classes" aria-haspopup="dialog">${esc(multiLabel(d.classes, className, 'Pilih kelas'))}</button></div>`}
      <div class="kp-vis">
        <div class="kp-vis__text"><span class="kp-vis__t">Tampil di website</span>
          <span class="kp-vis__hint">${kelas ? 'Kelas ini muncul di Class guide.' : 'Pengajar ini muncul di roda Teachers.'} Matikan untuk menyembunyikan.</span></div>
        ${tg('kp-tg-row')}
      </div>
      <div class="kp-foot"><button type="submit" class="btn btn--glaze kp-save" id="save" disabled>${isNew ? (kelas ? 'Tambah kelas' : 'Tambah pengajar') : 'Simpan'}</button></div>
      ${isNew ? '' : `<div class="kp-del">
        <button type="button" class="btn btn--text btn--danger" data-remove>${kelas ? 'Hapus kelas ini' : 'Hapus pengajar ini'}</button>
        <p class="kp-del__hint">${kelas ? 'Untuk kelas yang sudah tidak diadakan.' : 'Untuk pengajar yang sudah tidak aktif.'} Hilang dari dashboard dan website; riwayat sesi lama tetap tersimpan.</p>
      </div>`}
    </form>`;
  }

  function drawPanel(animate = true) {
    closePick();
    swap(panelEl, panelHTML(), { animate });
    const after = () => { refreshSave(); panelEl.querySelectorAll('.kp-notes').forEach(autoGrow); };
    if (!animate || matchMedia('(prefers-reduced-motion: reduce)').matches) after();
    else setTimeout(after, 140);
  }
  function refreshSave() {
    const b = panelEl.querySelector('#save'); if (!b) return;
    b.disabled = busy || uploading || (sel !== 'new' && !dirty()) || (sel === 'new' && !draft.name.trim());
  }

  // ---------------- phones and tablets: the panel is a sheet that rises over the list when an item is picked
  const scrim = document.createElement('div');
  scrim.className = 'kp-scrim'; document.body.append(scrim);
  function openSheet() {
    if (!Admin.compact()) return;
    panelEl.classList.add('is-open'); scrim.classList.add('is-on');
    document.documentElement.classList.add('is-locked');
    panelEl.scrollTop = 0;
  }
  function closeSheet() {
    if (!panelEl.classList.contains('is-open')) return true;
    if (dirty() && !confirm(`Perubahan di “${base.name || 'item baru'}” belum disimpan. Tutup tanpa menyimpan?`)) return false;
    panelEl.classList.remove('is-open'); scrim.classList.remove('is-on');
    document.documentElement.classList.remove('is-locked');
    closePick();
    sel = null; draft = base = null;                  // on a phone nothing stays "selected" behind the sheet
    markSel(); writeHash();
    setTimeout(() => { if (!sel) drawPanel(false); }, 420);
    return true;
  }
  scrim.addEventListener('click', closeSheet);
  panelEl.addEventListener('scroll', () => closePick(), { passive: true });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && pickEl.hidden && panelEl.classList.contains('is-open')) closeSheet(); });
  matchMedia('(max-width: 1024px)').addEventListener('change', e => { if (!e.matches) { panelEl.classList.remove('is-open'); scrim.classList.remove('is-on'); document.documentElement.classList.remove('is-locked'); } });

  // ---------------- selection
  function select(id, { animate = true } = {}) {
    if (dirty() && !confirm(`Perubahan di “${base.name || 'item baru'}” belum disimpan. Tinggalkan tanpa menyimpan?`)) return false;
    sel = id;
    const x = id === 'new' ? blank() : item(id);
    if (!x) { sel = null; draft = base = null; } else { draft = formOf(x); base = formOf(x); }
    markSel();
    drawPanel(animate);
    writeHash();
    return true;
  }

  function writeHash() { history.replaceState(null, '', `#${[tab, tab === 'kelas' ? chip : '', sel && sel !== 'new' ? sel : ''].join('/').replace(/\/+$/, '')}`); }

  function show({ animate = true } = {}) {
    drawHead();
    drawList(animate);
  }

  // ---------------- multi-pick popover (teachers of a class / classes of a teacher)
  let pickFor = null;
  function openPick(btn) {
    const field = btn.dataset.pick;
    pickFor = btn;
    const opts = field === 'teachers'
      ? data.teachers.map(t => [t.id, t.name, t.visible ? '' : 'tidak tampil'])
      : data.classes.map(c => [c.id, c.name, c.category + (c.visible ? '' : ' · tidak tampil')]);
    pickEl.innerHTML = `<div class="pick__head"><span>${field === 'teachers' ? 'Pilih pengajar' : 'Pilih kelas'}</span>
      <button type="button" class="btn btn--text" data-pick-done>Selesai</button></div><div class="pick__list">${opts.map(([id, name, meta]) => `
      <label class="pick__opt"><input type="checkbox" class="check" value="${id}"${draft[field].includes(id) ? ' checked' : ''}>
        <span class="pick__name">${esc(name)}</span>${meta ? `<span class="pick__meta">${esc(meta)}</span>` : ''}</label>`).join('')}</div>`;
    const r = btn.getBoundingClientRect();
    pickEl.style.minWidth = `${Math.max(r.width, 240)}px`;
    pickEl.style.left = `${Math.min(r.left + scrollX, scrollX + innerWidth - Math.max(r.width, 240) - 16)}px`;
    pickEl.style.top = `${r.bottom + scrollY + 6}px`;
    pickEl.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    if (!Admin.compact()) pickEl.querySelector('input')?.focus();
  }
  function closePick() {
    if (pickEl.hidden) return;
    pickFor?.setAttribute('aria-expanded', 'false');
    Admin.hideSoft(pickEl);
    pickFor = null;
  }
  pickEl.addEventListener('click', e => { if (e.target.closest('[data-pick-done]')) { const b = pickFor; closePick(); b?.focus(); } });
  pickEl.addEventListener('change', e => {
    if (!pickFor || !draft) return;
    const field = pickFor.dataset.pick, order = (field === 'teachers' ? data.teachers : data.classes).map(x => x.id);
    draft[field] = [...pickEl.querySelectorAll('input:checked')].map(i => i.value).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    pickFor.textContent = field === 'teachers' ? multiLabel(draft.teachers, teacherName, 'Pilih pengajar') : multiLabel(draft.classes, className, 'Pilih kelas');
    refreshSave();
  });
  document.addEventListener('pointerdown', e => { if (!pickEl.hidden && !pickEl.contains(e.target) && e.target !== pickFor) closePick(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !pickEl.hidden) { const b = pickFor; closePick(); b?.focus(); } });

  // ---------------- saving
  async function saveItem() {
    const isNew = sel === 'new';
    const fields = isNew ? FIELDS[tab] : changed();
    const body = {};
    for (const f of fields) if (draft[f] !== null && draft[f] !== undefined) body[f] = f === 'capacity' ? Number(draft[f]) : draft[f];
    if (!isNew) delete body.category;
    busy = true;
    const btn = panelEl.querySelector('#save'), state = Admin.busyButton(btn, isNew ? 'Menambahkan…' : 'Menyimpan…');
    try {
      const r = await api(isNew ? K().url : `${K().url}/${sel}`, { method: isNew ? 'POST' : 'PATCH', body });
      data = r.catalog;
      busy = false;
      const keep = r.id;
      if (isNew) { sel = keep; draft = base = null; if (tab === 'kelas' && chip !== 'all' && item(keep).category !== chip) chip = item(keep).category; }
      draft = formOf(item(keep)); base = formOf(item(keep));
      drawHead(); drawList(false); markSel();
      if (isNew) drawPanel(false);
      else {
        panelEl.querySelector('#form-title').textContent = base.name;
        const x = item(keep), sub = panelEl.querySelector('#form-sub');
        if (sub) sub.textContent = tab === 'kelas' ? `${x.category} · ${x.teachers.length ? `${x.teachers.length} pengajar` : 'belum ada pengajar'}` : `Pengajar · ${x.classes.length ? `${x.classes.length} kelas` : 'belum ada kelas'}`;
        syncInputs();
        state.done('Tersimpan', refreshSave);
      }
      writeHash();
      toast(isNew ? `${base.name} ditambahkan. Website sudah diperbarui.` : `${base.name} tersimpan. Website sudah diperbarui.`);
    } catch (err) {
      busy = false; state.fail(); refreshSave();
      toast(err.message, { error: true });
    }
  }

  // Hapus: refused (with where it is still used) while the weekly template or an upcoming session needs it
  async function removeItem() {
    const x = item(sel); if (!x || busy) return;
    const kelas = tab === 'kelas', id = sel, url = `${K().url}/${sel}`;
    const r = await Admin.confirmAction({
      title: `Hapus ${kelas ? 'kelas' : 'pengajar'} ${x.name}?`,
      body: `${kelas ? 'Kelas ini' : 'Pengajar ini'} hilang dari dashboard dan website. Sesi lama tetap mencatat namanya.`,
      confirm: 'Hapus', busy: 'Menghapus…', done: 'Terhapus',
      busyText: `Sedang menghapus ${x.name} dari dashboard dan website…`,
      help: { href: '/admin/', label: 'Buka Jadwal' },
      run: () => api(url, { method: 'DELETE' }),
    });
    if (!r) return;
    // the sheet goes down (phones), the row folds away, then the list is drawn again
    draft = base = null;
    if (Admin.compact()) { panelEl.classList.remove('is-open'); scrim.classList.remove('is-on'); document.documentElement.classList.remove('is-locked'); sel = null; }
    await Admin.fadeOut(listEl.querySelector(`.kr[data-id="${CSS.escape(id)}"]`));
    data = r.catalog;
    if (!Admin.compact()) sel = (kelas ? data.classes.find(c => chip === 'all' || c.category === chip) : data.teachers[0])?.id || null;
    drawHead(); drawList(false);
    select(sel, { animate: true });
    toast(`${x.name} dihapus dari dashboard dan website.`);
  }

  // after a save the server tidies the text (spaces, blank lines): show what was saved, but never under the cursor
  function syncInputs() {
    panelEl.querySelectorAll('[data-f]').forEach(el => {
      const f = el.dataset.f;
      if (el === document.activeElement || f === 'visible') return;
      const v = draft[f] ?? '';
      if (el.value !== String(v)) el.value = v;
    });
  }

  async function setVisible(id, on, input) {
    const x = item(id); if (!x) return;
    const row = input?.closest('.kr') || listEl.querySelector(`.kr[data-id="${CSS.escape(id)}"]`);
    const box = row?.querySelector('[data-vis]');
    row?.classList.add('is-saving'); Admin.mark.saving(box, x.name);
    try {
      const r = await api(`${K().url}/${id}`, { method: 'PATCH', body: { visible: on } });
      data = r.catalog;
      if (sel === id && draft) { draft.visible = on; base.visible = on; panelEl.querySelectorAll('[data-f="visible"]').forEach(t => { t.checked = on; }); }
      row?.classList.toggle('is-off', !on);
      const tray = row?.closest('.tray');
      if (tray) {                                   // the tray's "· n belum tampil", without redrawing the rows
        const items = tab === 'pengajar' ? data.teachers : data.classes.filter(c => c.category === item(id).category);
        const off = items.filter(c => !c.visible).length;
        tray.querySelector('.tray__meta').textContent = `${items.length} ${K().one}${off ? ` · ${off} belum tampil` : ''}`;
      }
      if (box) box.checked = on;
      Admin.mark.saved(box, row);
      toast(on ? `${x.name} tampil di website.` : `${x.name} disembunyikan dari website.`);
    } catch (err) {
      Admin.mark.clear(box);
      if (input) input.checked = !on;
      toast(err.message, { error: true });
    } finally { row?.classList.remove('is-saving'); }
  }

  // ---------------- events
  tabsEl.addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b || b.dataset.tab === tab) return;
    if (dirty() && !confirm(`Perubahan di “${base.name || 'item baru'}” belum disimpan. Tinggalkan tanpa menyimpan?`)) return;
    draft = base = null;
    tab = b.dataset.tab; chip = 'all';
    show();
    select(Admin.compact() ? null : K().list()[0]?.id || null);
  });
  chipsEl.addEventListener('click', e => {
    const b = e.target.closest('.chip'); if (!b || b.dataset.chip === chip) return;
    chip = b.dataset.chip;
    show();
    const inView = sel && sel !== 'new' && (chip === 'all' || item(sel)?.category === chip);
    if (!inView && !Admin.compact()) { if (!select(data.classes.find(c => chip === 'all' || c.category === chip)?.id || null)) return; }
    else writeHash();
  });
  addBtn.addEventListener('click', () => { if (select('new', { animate: !Admin.compact() })) { openSheet(); panelEl.querySelector('[data-f="name"]')?.focus(); } });

  listEl.addEventListener('change', e => { const id = e.target.dataset.vis; if (id) setVisible(id, e.target.checked, e.target); });
  listEl.addEventListener('click', e => {
    if (e.target.closest('.kr__vis')) return;
    const r = e.target.closest('.kr[data-id]'); if (!r) return;
    if (r.dataset.id === sel || select(r.dataset.id, { animate: !Admin.compact() })) openSheet();
  });
  listEl.addEventListener('keydown', e => {
    const r = e.target.closest('.kr[data-id]');
    if (r && e.target === r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); if (r.dataset.id === sel || select(r.dataset.id, { animate: !Admin.compact() })) openSheet(); }
  });

  panelEl.addEventListener('input', e => {
    const f = e.target.dataset.f; if (!f || !draft || f === 'visible') return;
    draft[f] = f === 'capacity' ? (e.target.value === '' ? '' : Number(e.target.value)) : e.target.value;
    if (f === 'notes') autoGrow(e.target);
    refreshSave();
  });
  panelEl.addEventListener('change', e => {
    if (e.target.dataset.f !== 'visible' || !draft) return;
    panelEl.querySelectorAll('[data-f="visible"]').forEach(t => { t.checked = e.target.checked; });   // the two toggles stay in step
    if (sel === 'new') { draft.visible = e.target.checked; return; }
    setVisible(sel, e.target.checked, null);
  });
  panelEl.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closeSheet(); return; }
    if (e.target.closest('[data-remove]')) { removeItem(); return; }
    const pick = e.target.closest('[data-pick]');
    if (pick) { pickFor === pick ? closePick() : openPick(pick); return; }
    if (e.target.closest('[data-photo]') && !uploading) { fileInput.value = ''; fileInput.click(); }
  });
  panelEl.addEventListener('submit', e => { e.preventDefault(); if (!panelEl.querySelector('#save').disabled) saveItem(); });

  fileInput.addEventListener('change', async () => {
    const f = fileInput.files[0]; if (!f || !draft) return;
    const box = panelEl.querySelector('.kp-photo__img'), go = panelEl.querySelector('.kp-photo__go');
    uploading = true; refreshSave(); box.classList.add('is-busy'); go.textContent = 'Mengunggah…';
    try {
      draft.photo = await Admin.uploadPhoto(f, { px: tab === 'kelas' ? 900 : 1000 });
      box.innerHTML = `<img src="${esc(draft.photo)}" alt="">`; box.classList.remove('is-empty');
    } catch (err) { toast(err.message, { error: true }); }
    finally { uploading = false; box.classList.remove('is-busy'); go.textContent = draft.photo ? 'Ganti foto' : 'Pilih foto'; refreshSave(); }
  });

  function autoGrow(t) { t.style.height = 'auto'; t.style.height = `${Math.max(44, t.scrollHeight + 2)}px`; }
  document.addEventListener('keydown', e => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); const b = panelEl.querySelector('#save'); if (b && !b.disabled) saveItem(); }
  });
  window.addEventListener('beforeunload', e => { if (dirty() || uploading) { e.preventDefault(); e.returnValue = ''; } });

  Admin.start(async () => {
    data = await api('/api/admin/catalog');
    const [t, c, id] = location.hash.slice(1).split('/');
    if (t === 'pengajar') tab = 'pengajar';
    if (tab === 'kelas' && data.categories.includes(c)) chip = c;
    show({ animate: false });
    const first = id && item(id) ? id : (tab === 'kelas' ? data.classes.find(x => chip === 'all' || x.category === chip) : data.teachers[0])?.id;
    select(Admin.compact() && !id ? null : first || null, { animate: false });
    if (Admin.compact() && sel) openSheet();
  });
})();
