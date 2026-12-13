// D1 Jadwal: one week — 3 stats, a calendar to jump to any week, day tabs, the sessions of the chosen day, and
// "Rilis minggu" when the week (or part of it) is not on the schedule yet.
Admin.start(async () => {
  const { api, toast, icon, esc, fmt, addDays, mondayOf, HARI_PENDEK, setTabs, swap, hideSoft, firstPaint } = Admin;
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
    painted = true;
  }

  function renderRelease() {
    const r = week.release, note = $('release-note');
    note.hidden = !r.can_release;
    if (!r.can_release) return;
    $('release-text').textContent = r.released
      ? `${r.missing} sesi dari jadwal mingguan belum ada di minggu ini.`
      : `Minggu ini belum dirilis. ${r.missing} sesi dari jadwal mingguan siap dimasukkan.`;
    $('release-btn').textContent = r.released ? 'Tambahkan' : 'Rilis minggu';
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
    return `<a class="tbl__row r-sess${s.status === 'cancelled' ? ' is-cancelled' : ''}" href="/admin/sesi?id=${s.id}">
      <span class="s-time"><span class="s-start">${esc(s.start)}</span><span class="s-dash"> – </span><span class="s-end">${esc(s.end)}</span></span>
      <span class="s-main"><div class="s-name">${esc(s.title)}${s.full && s.status !== 'cancelled' ? '<span class="s-badge">Penuh</span>' : ''}</div><div class="s-cat">${s.teacher ? `<span class="s-who">${esc(s.teacher.name)} · </span>` : ''}${esc(s.category)}</div></span>
      <span class="s-teacher">${esc(s.teacher?.name || '—')}</span>
      <span class="s-fill">${filled}</span>
      <span class="s-wait${s.waitlist ? ' has' : ''}">${s.waitlist || '—'}</span>
      <span class="s-go">${icon('chevron-right', 16)}</span>
    </a>`;
  }

  // one tray per day, as in Figma (1614:10421): "Senin 14 Des … 4 sesi", then the card with the sessions
  function tray(d) {
    const head = `<div class="tbl__head r-sess"><span>Jam</span><span>Kelas</span><span>Pengajar</span><span>Terisi</span><span>Waitlist</span><span></span></div>`;
    const live = d.sessions.filter(s => s.status === 'scheduled').length;
    const dt = new Date(`${d.date}T00:00:00Z`);
    return `<div class="tray">
      <div class="tray__head"><span class="tray__title">${Admin.HARI[dt.getUTCDay()]}</span><span class="tray__meta">${fmt.short(d.date)}</span>
        <span class="tray__right">${d.sessions.length ? `${live} sesi` : ''}</span></div>
      <div class="tray__card">${d.sessions.length ? head + d.sessions.map(row).join('') : '<div class="tbl__empty">Belum ada sesi di hari ini.</div>'}</div>
    </div>`;
  }

  function renderList() {
    const days = day === 'all' ? week.days.filter(d => d.sessions.length) : week.days.filter(d => d.date === day);
    swap($('list'), days.length ? days.map(tray).join('')
      : '<div class="tray"><div class="tray__card"><div class="tbl__empty">Belum ada sesi di minggu ini.</div></div></div>', { animate: painted });
  }

  // ---------------- interactions
  $('day-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-day]'); if (!b) return;
    day = b.dataset.day; renderTabs(); renderList(); syncUrl();
  });

  $('release-btn').addEventListener('click', async () => {
    const r = week.release;
    const ok = confirm(r.released
      ? `Tambahkan ${r.missing} sesi dari jadwal mingguan ke ${fmt.range(week.week.start, week.week.end)}?`
      : `Rilis ${r.missing} sesi untuk ${fmt.range(week.week.start, week.week.end)}? Sesinya langsung bisa dicatat bookingnya.`);
    if (!ok) return;
    const btn = $('release-btn'); btn.disabled = true;
    try {
      const res = await api('/api/admin/weeks/release', { method: 'POST', body: { start } });
      week = res; render(); toast(`${res.created} sesi dirilis.`);
    } catch (err) { toast(err.message, { error: true }); } finally { btn.disabled = false; }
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
    const data = await api(`/api/admin/calendar?month=${calMonth}`);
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
    if (pick) { day = pick.dataset.date; closeCal(); await load(mondayOf(day)); }
  });
  document.addEventListener('click', e => { if (!cal.hidden && !cal.contains(e.target) && !$('picker').contains(e.target)) closeCal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !cal.hidden) { closeCal(); $('open-cal').focus(); } });

  await load(start);
});
