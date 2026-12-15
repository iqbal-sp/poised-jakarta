// D4 Konten — the website's sections in site order on the left, a form for the chosen one on the right. Changes are kept
// as a draft across sections; Simpan sends all of them at once and the site shows them within a few seconds.
(() => {
  const { api, toast, icon, esc, swap } = Admin;
  const SITE = 'https://poisedjakarta.com';
  const $ = id => document.getElementById(id);
  const nav = $('sections'), editor = $('editor'), saveBtn = $('save'), siteLink = $('view-site'), fileInput = $('photo-input');

  let sections = [];
  const fields = {};                    // key → field (with def)
  let base = {}, cur = {};              // values as saved / as edited (defaults filled in)
  let active = null, openFaq = -1, uploading = 0, photoKey = null, faqAnim = false;
  let pkTab = 'regular', openPk = -1, pkAnim = false;      // Pricing: the tab shown and the open ticket

  const clone = v => JSON.parse(JSON.stringify(v));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const filled = saved => Object.fromEntries(Object.entries(fields).map(([k, f]) => [k, clone(k in saved ? saved[k] : f.def)]));
  const dirtyKeys = () => Object.keys(cur).filter(k => !same(cur[k], base[k]));
  const pad = n => String(n).padStart(2, '0');
  const photoSrc = Admin.sitePhoto;

  function keysOf(s) {
    const out = [];
    for (const t of s.trays) {
      for (const f of t.fields || []) f.type === 'photos' ? out.push(...f.items.map(p => p.key)) : out.push(f.key);
      if (t.list) out.push(t.list.key);
      if (t.packages) out.push(t.packages.key);
    }
    return out;
  }

  // ---------------- left: the website's sections
  function drawNav() {
    const group = (g, title) => {
      const list = sections.filter(s => s.group === g);
      return `<p class="ct__group">${title}</p>` + list.map((s, i) => `
        <button type="button" class="ct__item" data-id="${s.id}">
          <span class="ct__no">${g === 'home' ? i + 1 : '·'}</span><span class="ct__label">${esc(s.label)}</span>
          <span class="ct__mark" title="Belum disimpan"></span>
        </button>`).join('');
    };
    nav.innerHTML = group('home', 'Home') + '<span class="ct__gap"></span>' + group('pages', 'Halaman lain');
  }

  // ---------------- phones and tablets: three tabs + "Lainnya", which opens every section in a bottom sheet
  const tabsEl = $('ct-tabs'), sheetEl = $('ct-sheet');
  const PRIMARY = ['hero', 'manifesto', 'studio'];
  const sheetScrim = document.createElement('div');
  sheetScrim.className = 'sheet-scrim'; document.body.append(sheetScrim);
  const labelOf = s => (s.group === 'pages' ? `Halaman ${s.label}` : s.label);

  function drawTabs(dirty) {
    const isDirty = s => keysOf(s).some(k => dirty.has(k));
    const mark = on => (on ? '<i class="tab__mark" title="Belum disimpan"></i>' : '');
    const cur = sections.find(x => x.id === active);
    const inPrimary = PRIMARY.includes(active);
    const items = PRIMARY.map(id => { const x = sections.find(y => y.id === id); return { key: id, html: `${esc(x.label)}${mark(isDirty(x))}` }; });
    const otherDirty = sections.some(x => !PRIMARY.includes(x.id) && isDirty(x));
    items.push({ key: 'more', html: `${inPrimary ? 'Lainnya' : esc(labelOf(cur))}${mark(otherDirty)}${icon('chevron-down', 14)}` });
    Admin.setTabs(tabsEl, items, inPrimary ? active : 'more', 'data-key');
  }

  function sheetHTML(dirty) {
    const row = (s, no) => `<button type="button" class="ct-sheet__item${s.id === active ? ' is-active' : ''}" data-id="${s.id}">
        <span class="ct-sheet__no">${no}</span><span class="ct-sheet__label">${esc(s.label)}</span>
        ${keysOf(s).some(k => dirty.has(k)) ? '<i class="tab__mark" title="Belum disimpan"></i>' : ''}
        <span class="ct-sheet__check">${s.id === active ? icon('check', 16) : ''}</span></button>`;
    const home = sections.filter(s => s.group === 'home'), pages = sections.filter(s => s.group === 'pages');
    return `<div class="ct-sheet__head"><h2 class="ct-sheet__title" id="ct-sheet-title">Bagian website</h2>
        <button type="button" class="kp-close" data-close aria-label="Tutup">${icon('close', 18)}</button></div>
      <p class="ct-sheet__group">Home</p>${home.map((s, i) => row(s, i + 1)).join('')}
      <p class="ct-sheet__group">Halaman lain</p>${pages.map(s => row(s, '·')).join('')}`;
  }
  function openSections() {
    sheetEl.innerHTML = sheetHTML(new Set(dirtyKeys()));
    sheetEl.hidden = false; sheetEl.classList.remove('is-closing');
    sheetScrim.classList.add('is-on'); document.documentElement.classList.add('is-locked');
    sheetEl.querySelector('.is-active')?.scrollIntoView({ block: 'center' });
  }
  function closeSections(then) {
    if (sheetEl.hidden) { then?.(); return; }
    sheetScrim.classList.remove('is-on'); document.documentElement.classList.remove('is-locked');
    const done = () => { sheetEl.hidden = true; sheetEl.classList.remove('is-closing'); then?.(); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else { sheetEl.classList.add('is-closing'); setTimeout(done, 240); }
  }
  tabsEl.addEventListener('click', e => {
    const b = e.target.closest('.tab'); if (!b) return;
    if (b.dataset.key === 'more') openSections();
    else if (b.dataset.key !== active) show(b.dataset.key);
  });
  sheetEl.addEventListener('click', e => {
    if (e.target.closest('[data-close]')) { closeSections(); return; }
    const it = e.target.closest('.ct-sheet__item'); if (!it) return;
    const id = it.dataset.id;
    closeSections(() => { if (id !== active) { show(id); scrollTo({ top: 0, behavior: 'smooth' }); } });
  });
  sheetScrim.addEventListener('click', () => closeSections());
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheetEl.hidden) closeSections(); });

  function refresh() {
    const dirty = new Set(dirtyKeys());
    nav.querySelectorAll('.ct__item').forEach(b => {
      const s = sections.find(x => x.id === b.dataset.id);
      b.classList.toggle('is-active', s.id === active);
      b.setAttribute('aria-current', s.id === active ? 'true' : 'false');
      b.classList.toggle('is-dirty', keysOf(s).some(k => dirty.has(k)));
    });
    saveBtn.disabled = !dirty.size || uploading > 0;
    if (sections.length) drawTabs(dirty);
  }

  // ---------------- right: the form
  function metaOf(s) {
    if (s.group === 'home') return `Home · bagian ${sections.filter(x => x.group === 'home').indexOf(s) + 1}`;
    return `Halaman ${s.label}`;
  }

  function fieldHTML(f) {
    const v = cur[f.key];
    if (f.type === 'photos') {
      return `<div class="field ct-wide">
        <div class="ct-photos__head"><span class="field__label">${esc(f.label)}</span><span class="ct-hint">${esc(f.hint || '')}</span></div>
        <div class="ct-photos">${f.items.map(p => `
          <button type="button" class="ct-photo${f.crop === 'circle' ? ' is-circle' : ''}" data-photo="${p.key}" data-px="${f.px || 1200}" aria-label="Ganti foto ${esc(p.label)}">
            <span class="ct-photo__img"><img src="${esc(photoSrc(cur[p.key]))}" alt=""></span>
            <span class="ct-photo__name">${esc(p.label)}</span>
            <span class="ct-photo__act">Ganti</span>
          </button>`).join('')}
        </div></div>`;
    }
    if (f.type === 'url') {
      return `<label class="field ct-wide"><span class="field__label">${esc(f.label)}</span>
        <input class="input input--lg" type="url" inputmode="url" data-key="${f.key}" maxlength="${f.max}" value="${esc(v)}" placeholder="${esc(f.def)}">
        ${f.hint ? `<span class="ct-hint">${esc(f.hint)}</span>` : ''}</label>`;
    }
    const wide = f.half ? '' : ' ct-wide';
    const control = f.type === 'textarea'
      ? `<textarea class="input input--area" data-key="${f.key}" maxlength="${f.max}" rows="3">${esc(v)}</textarea>`
      : `<input class="input input--lg" data-key="${f.key}" maxlength="${f.max}" value="${esc(v)}">`;
    return `<label class="field${wide}"><span class="field__label">${esc(f.label)}</span>${control}</label>`;
  }

  function faqRowsHTML(key) {
    const items = cur[key];
    return items.map((it, i) => {
      const open = i === openFaq;
      return `<div class="fq${open ? ' is-open' : ''}" data-i="${i}">
        <button type="button" class="fq__row" aria-expanded="${open}">
          <span class="fq__no">${pad(i + 1)}</span>
          <span class="fq__q">${it.q ? esc(it.q) : '<em>Pertanyaan baru</em>'}</span>
          <span class="fq__chev">${icon('chevron-right', 16)}</span>
        </button>
        ${open ? `<div class="fq__edit${faqAnim ? ' is-in' : ''}">
          <label class="field"><span class="field__label">Pertanyaan</span><input class="input input--lg" data-fq="q" maxlength="160" value="${esc(it.q)}"></label>
          <label class="field"><span class="field__label">Jawaban</span><textarea class="input input--area" data-fq="a" maxlength="1200" rows="4">${esc(it.a)}</textarea></label>
          <div class="fq__foot">
            <label class="fq__order">Urutan
              <select class="select select--sm" data-fq="order" aria-label="Urutan">${items.map((_, n) => `<option value="${n}"${n === i ? ' selected' : ''}>${n + 1}</option>`).join('')}</select>
            </label>
            <button type="button" class="btn btn--text btn--danger" data-fq="del"${items.length <= 1 ? ' disabled' : ''}>Hapus pertanyaan</button>
          </div>
        </div>` : ''}
      </div>`;
    }).join('');
  }

  // ---------------- Pricing: one tab per ticket set on the site; each ticket opens like a FAQ question
  const PK_TABS = [['regular', 'Regular'], ['express', 'Express'], ['first', 'First Timer'], ['scbd', 'SCBD Perks']];
  const isAmount = p => /^\d{1,3}(\.\d{3})*$/.test(p) || /^\d+$/.test(p);
  const priceOf = c => (c.price ? (isAmount(c.price) ? `IDR ${c.price}` : c.price) : '');

  function pkRowsHTML(key) {
    const items = cur[key][pkTab].items, max = fields[key].max;
    return items.map((c, i) => {
      const open = i === openPk;
      const title = c.name ? esc(c.name) : '<em>Paket baru</em>';
      return `<div class="fq pk${open ? ' is-open' : ''}" data-i="${i}">
        <button type="button" class="fq__row" aria-expanded="${open}">
          <span class="fq__no">${pad(i + 1)}</span>
          <span class="fq__q">${title}</span>
          <span class="pk__price">${esc(priceOf(c))}</span>
          <span class="fq__chev">${icon('chevron-right', 16)}</span>
        </button>
        ${open ? `<div class="fq__edit pk__edit${pkAnim ? ' is-in' : ''}">
          <div class="pk__grid">
            <label class="field"><span class="field__label">Label kecil</span><input class="input input--lg" data-pk="kind" maxlength="30" value="${esc(c.kind)}" placeholder="Regular Class Credits"></label>
            <label class="field"><span class="field__label">Nama paket</span><input class="input input--lg" data-pk="name" maxlength="24" value="${esc(c.name)}" placeholder="5 classes"></label>
            <label class="field"><span class="field__label">Harga</span><input class="input input--lg" data-pk="price" maxlength="20" value="${esc(c.price)}" placeholder="1.325.000">
              <span class="ct-hint">Angka saja, tampil sebagai IDR. Atau teks, mis. 10% off.</span></label>
            <label class="field"><span class="field__label">Masa berlaku</span><input class="input input--lg" data-pk="valid" maxlength="50" value="${esc(c.valid)}" placeholder="Valid for 5 weeks"></label>
            <label class="field pk-wide"><span class="field__label">Isi paket</span><textarea class="input input--area" data-pk="items" rows="3" placeholder="Satu baris per poin">${esc(c.items.join('\n'))}</textarea>
              <span class="ct-hint">Satu baris per poin, maks ${fields[key].maxItems} baris.</span></label>
            ${pkTab === 'regular' || pkTab === 'express' ? `<div class="pk-wide pk__count">
              <label class="field"><span class="field__label">Jumlah sesi</span><input class="input input--lg" type="number" inputmode="numeric" min="0" max="100" data-pk="credits" value="${c.credits || ''}" placeholder="5"></label>
              <label class="field"><span class="field__label">Berlaku (hari)</span><input class="input input--lg" type="number" inputmode="numeric" min="0" max="365" data-pk="days" value="${c.days || ''}" placeholder="35"></label>
              <span class="ct-hint">Untuk menu Paket: sisa sesi dan masa berlaku dihitung dari sini, mulai sesi pertama. Tidak tampil di website.</span>
            </div>` : ''}
            <label class="field"><span class="field__label">Label tombol</span><input class="input input--lg" data-pk="cta" maxlength="24" value="${esc(c.cta)}" placeholder="Buy via WhatsApp"></label>
            <label class="field"><span class="field__label">Pesan WhatsApp</span><input class="input input--lg" data-pk="msg" maxlength="300" value="${esc(c.msg)}" placeholder="Otomatis: nama paket"></label>
          </div>
          <div class="fq__foot">
            <label class="fq__order">Urutan
              <select class="select select--sm" data-pk="order" aria-label="Urutan">${items.map((_, n) => `<option value="${n}"${n === i ? ' selected' : ''}>${n + 1}</option>`).join('')}</select>
            </label>
            <button type="button" class="btn btn--text btn--danger" data-pk="del"${items.length <= 1 ? ' disabled' : ''}>Hapus paket</button>
          </div>
        </div>` : ''}
      </div>`;
    }).join('') + (items.length >= max ? `<p class="pk__max">Maksimal ${max} paket per tab, sesuai jumlah tiket di website.</p>` : '');
  }

  function pkBodyHTML(key) {
    const t = cur[key][pkTab];
    return `<label class="field pk__note"><span class="field__label">Catatan di bawah tiket</span>
        <input class="input input--lg" data-pk="note" maxlength="200" value="${esc(t.note)}"></label>
      <div class="fq-list pk-list">${pkRowsHTML(key)}</div>`;
  }

  function trayHTML(s, t, first) {
    if (t.packages) {
      const key = t.packages.key, n = cur[key][pkTab].items.length;
      return `<section class="tray" data-pk-tray="${key}">
        <div class="tray__head">
          <span class="tray__title">${esc(t.packages.label)}</span>
          <span class="tray__right"><button type="button" class="btn btn--text" data-pk="add"${n >= t.packages.max ? ' disabled' : ''}>${icon('plus', 16)}Tambah paket</button></span>
        </div>
        <div class="tray__card">
          <div class="tabs pk-tabs" role="tablist" aria-label="Kategori paket"></div>
          <div class="pk-body">${pkBodyHTML(key)}</div>
        </div>
      </section>`;
    }
    if (t.info) return `<p class="note note--quiet ct-info"><span class="note__text"><span class="note__dot"></span>${esc(t.info)}</span></p>`;
    if (t.list) {
      const n = cur[t.list.key].length;
      return `<section class="tray" data-list="${t.list.key}">
        <div class="tray__head">
          <span class="tray__title">${esc(t.list.label)}</span><span class="tray__meta" data-count>${n} pertanyaan</span>
          <span class="tray__right"><button type="button" class="btn btn--text" data-fq="add"${n >= t.list.max ? ' disabled' : ''}>${icon('plus', 16)}Tambah</button></span>
        </div>
        <div class="tray__card"><div class="fq-list">${faqRowsHTML(t.list.key)}</div></div>
      </section>`;
    }
    const title = t.title || (first ? s.label : '');
    const meta = first ? metaOf(s) : (t.note || '');
    return `<section class="tray">
      <div class="tray__head"><span class="tray__title">${esc(title)}</span><span class="tray__meta">${esc(first && t.note ? `${meta} · ${t.note}` : meta)}</span></div>
      <div class="tray__card"><div class="cf">${t.fields.map(fieldHTML).join('')}</div></div>
    </section>`;
  }

  function editorHTML(s) {
    let first = true;
    return s.trays.map(t => { const h = trayHTML(s, t, first && !t.info); if (!t.info) first = false; return h; }).join('');
  }

  function show(id, { animate = true } = {}) {
    const s = sections.find(x => x.id === id) || sections[0];
    if (s.id !== active) { openFaq = -1; openPk = -1; }
    active = s.id;
    swap(editor, editorHTML(s), { animate });
    drawPkTabs();
    siteLink.href = SITE + (s.path || `/${s.anchor || ''}`);
    history.replaceState(null, '', `#${s.id}`);
    refresh();
  }

  // ---------------- FAQ list
  function faqList() { return editor.querySelector('[data-list]'); }
  // anim: the open question's form rises in (only when it was just opened, never on a reorder or retype)
  function redrawFaq(focus, anim = false) {
    const tray = faqList(); if (!tray) return;
    faqAnim = anim;
    const key = tray.dataset.list, n = cur[key].length;
    tray.querySelector('.fq-list').innerHTML = faqRowsHTML(key);
    tray.querySelector('[data-count]').textContent = `${n} pertanyaan`;
    tray.querySelector('[data-fq="add"]').disabled = n >= fields[key].max;
    faqAnim = false;
    if (focus) tray.querySelector(`.fq.is-open [data-fq="${focus}"]`)?.focus();
    refresh();
  }

  // ---------------- Pricing list
  const pkTray = () => editor.querySelector('[data-pk-tray]');
  function drawPkTabs() {
    const tray = pkTray(); if (!tray) return;
    const key = tray.dataset.pkTray;
    const dirty = id => !same(cur[key][id], base[key][id]);
    Admin.setTabs(tray.querySelector('.pk-tabs'), PK_TABS.map(([id, label]) => ({
      key: id, html: `${esc(label)} <b>${cur[key][id].items.length}</b>${dirty(id) ? '<i class="tab__mark" title="Belum disimpan"></i>' : ''}`,
    })), pkTab);
  }
  function redrawPk(focus, { anim = false, body = false } = {}) {
    const tray = pkTray(); if (!tray) return;
    const key = tray.dataset.pkTray, n = cur[key][pkTab].items.length;
    pkAnim = anim;
    if (body) tray.querySelector('.pk-body').innerHTML = pkBodyHTML(key);
    else tray.querySelector('.pk-list').innerHTML = pkRowsHTML(key);
    pkAnim = false;
    tray.querySelector('[data-pk="add"]').disabled = n >= fields[key].max;
    drawPkTabs();
    if (focus) tray.querySelector(`.pk.is-open [data-pk="${focus}"]`)?.focus();
    refresh();
  }

  async function upload(btn, file) {
    const key = btn.dataset.photo;
    uploading++; refresh();
    btn.classList.add('is-busy'); btn.querySelector('.ct-photo__act').textContent = 'Mengunggah…';
    try {
      cur[key] = await Admin.uploadPhoto(file, { px: Number(btn.dataset.px), square: btn.classList.contains('is-circle') });
      btn.querySelector('img').src = cur[key];
      btn.classList.add('is-new');
    } catch (err) {
      toast(err.message || 'Foto gagal diunggah.', { error: true });
    } finally {
      uploading--;
      btn.classList.remove('is-busy'); btn.querySelector('.ct-photo__act').textContent = 'Ganti';
      refresh();
    }
  }

  // ---------------- save
  async function save() {
    const keys = dirtyKeys();
    if (!keys.length) return;
    saveBtn.disabled = true; saveBtn.textContent = 'Menyimpan…';
    try {
      const r = await api('/api/admin/content', { method: 'PUT', body: { values: Object.fromEntries(keys.map(k => [k, cur[k]])) } });
      base = filled(r.values);
      for (const k of keys) cur[k] = clone(base[k]);          // the server tidies spaces; show what was saved
      const focused = document.activeElement;
      editor.querySelectorAll('[data-key]').forEach(el => { if (el !== focused && el.value !== cur[el.dataset.key]) el.value = cur[el.dataset.key]; });
      editor.querySelectorAll('.ct-photo.is-new').forEach(b => b.classList.remove('is-new'));
      if (pkTray() && keys.includes(pkTray().dataset.pkTray)) redrawPk(null, { body: true });
      toast('Tersimpan. Website sudah diperbarui.');
    } catch (err) {
      toast(err.message, { error: true });
    } finally {
      saveBtn.textContent = 'Simpan';
      refresh();
    }
  }

  // ---------------- events (one set, delegated)
  nav.addEventListener('click', e => { const b = e.target.closest('.ct__item'); if (b && b.dataset.id !== active) show(b.dataset.id); });

  editor.addEventListener('input', e => {
    const el = e.target;
    if (el.dataset.key) { cur[el.dataset.key] = el.value; refresh(); return; }
    const pf = el.dataset.pk;
    if (pf && pf !== 'order') {
      const key = pkTray().dataset.pkTray, t = cur[key][pkTab];
      if (pf === 'note') t.note = el.value;
      else {
        const c = t.items[Number(el.closest('.pk').dataset.i)];
        c[pf] = pf === 'items' ? el.value.split('\n') : pf === 'credits' || pf === 'days' ? (el.value === '' ? 0 : Number(el.value)) : el.value;
        const row = el.closest('.pk');
        if (pf === 'name') row.querySelector('.fq__q').innerHTML = el.value ? esc(el.value) : '<em>Paket baru</em>';
        if (pf === 'price') row.querySelector('.pk__price').textContent = priceOf(c);
      }
      drawPkTabs(); refresh();
      return;
    }
    const f = el.dataset.fq;
    if (f === 'q' || f === 'a') {
      const key = faqList().dataset.list, i = Number(el.closest('.fq').dataset.i);
      cur[key][i][f] = el.value;
      if (f === 'q') el.closest('.fq').querySelector('.fq__q').innerHTML = el.value ? esc(el.value) : '<em>Pertanyaan baru</em>';
      refresh();
    }
  });

  editor.addEventListener('change', e => {
    if (e.target.dataset.pk === 'order') {
      const items = cur[pkTray().dataset.pkTray][pkTab].items;
      const to = Number(e.target.value), [it] = items.splice(openPk, 1);
      items.splice(to, 0, it);
      openPk = to;
      redrawPk('order');
      return;
    }
    if (e.target.dataset.fq !== 'order') return;
    const key = faqList().dataset.list, items = cur[key];
    const to = Number(e.target.value), [it] = items.splice(openFaq, 1);
    items.splice(to, 0, it);
    openFaq = to;
    redrawFaq('order');
  });

  editor.addEventListener('click', e => {
    const photo = e.target.closest('.ct-photo');
    if (photo) { if (!photo.classList.contains('is-busy')) { photoKey = photo; fileInput.value = ''; fileInput.click(); } return; }

    const tab = e.target.closest('.pk-tabs .tab');
    if (tab) { if (tab.dataset.key !== pkTab) { pkTab = tab.dataset.key; openPk = -1; redrawPk(null, { body: true }); } return; }

    const pkRow = e.target.closest('.pk .fq__row');
    if (pkRow) { const i = Number(pkRow.closest('.pk').dataset.i); openPk = openPk === i ? -1 : i; redrawPk(openPk === i ? 'name' : null, { anim: true }); return; }

    const pa = e.target.closest('[data-pk]')?.dataset.pk;
    if (pa === 'add') {
      const items = cur[pkTray().dataset.pkTray][pkTab].items, last = items[items.length - 1];
      items.push({ kind: last ? last.kind : '', name: '', price: '', valid: '', items: last ? [...last.items] : [], cta: '', msg: '', credits: 0, days: 0 });
      openPk = items.length - 1;
      redrawPk('name', { anim: true });
      pkTray().querySelector('.pk.is-open')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (pa === 'del') {
      const items = cur[pkTray().dataset.pkTray][pkTab].items, btn = e.target.closest('[data-pk="del"]');
      if (!btn.classList.contains('is-armed')) {
        btn.classList.add('is-armed'); btn.textContent = 'Klik lagi untuk menghapus';
        clearTimeout(btn._t); btn._t = setTimeout(() => { btn.classList.remove('is-armed'); btn.textContent = 'Hapus paket'; }, 3000);
        return;
      }
      items.splice(openPk, 1);
      openPk = -1;
      redrawPk();
      return;
    }

    const row = e.target.closest('.fq__row');
    if (row) { const i = Number(row.closest('.fq').dataset.i); openFaq = openFaq === i ? -1 : i; redrawFaq(openFaq === i ? 'q' : null, true); return; }

    const act = e.target.closest('[data-fq]')?.dataset.fq;
    if (act === 'add') {
      const key = faqList().dataset.list;
      cur[key].push({ q: '', a: '' });
      openFaq = cur[key].length - 1;
      redrawFaq('q', true);
      faqList().querySelector('.fq.is-open')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else if (act === 'del') {
      const key = faqList().dataset.list, it = cur[key][openFaq], btn = e.target.closest('[data-fq="del"]');
      // a filled question asks once more on the button itself
      if ((it.q || it.a) && !btn.classList.contains('is-armed')) {
        btn.classList.add('is-armed'); btn.textContent = 'Klik lagi untuk menghapus';
        clearTimeout(btn._t); btn._t = setTimeout(() => { btn.classList.remove('is-armed'); btn.textContent = 'Hapus pertanyaan'; }, 3000);
        return;
      }
      cur[key].splice(openFaq, 1);
      openFaq = -1;
      redrawFaq();
    }
  });

  fileInput.addEventListener('change', () => { const f = fileInput.files[0]; if (f && photoKey) upload(photoKey, f); });
  saveBtn.addEventListener('click', save);
  document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); if (!saveBtn.disabled) save(); } });
  window.addEventListener('beforeunload', e => { if (dirtyKeys().length || uploading) { e.preventDefault(); e.returnValue = ''; } });

  siteLink.insertAdjacentHTML('beforeend', icon('external', 15));

  Admin.start(async () => {
    const data = await api('/api/admin/content');
    sections = data.sections;
    for (const s of sections) for (const t of s.trays) {
      for (const f of t.fields || []) f.type === 'photos' ? f.items.forEach(p => { fields[p.key] = p; }) : (fields[f.key] = f);
      if (t.list) fields[t.list.key] = t.list;
      if (t.packages) fields[t.packages.key] = t.packages;
    }
    base = filled(data.values);
    cur = clone(base);
    drawNav();
    show(location.hash.slice(1), { animate: false });
  });
})();
