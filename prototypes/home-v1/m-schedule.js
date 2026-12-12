/* Poised — Schedule, PHONE + TABLET (m-schedule.html). The m.html pieces this page shares — no hover on touch, the
   header's tone, the floating "Back to top" — are copied from m-contact.js (the menu itself: m-menu.js); the schedule
   works as on desktop (schedule-page.js), without GSAP:
   - the released days from schedule-data.js (same data + rows as the Home), one block per day;
   - filters: class type chips (scroll sideways on a phone) + a teacher select, kept in the URL (?class=&teacher=);
   - the class name opens the class guide sheet (details.js); "Booking policies" opens the policies sheet;
   - the bar and the day headers stay on screen with CSS sticky (the page isn't scaled here); --bar-h follows the bar;
   - motion: parts and rows rise as they come into view and the spots meters fill (CSS transitions + .is-in);
     a filter change fades the old list out and the new one in. Reduced motion: no movement. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* no hover effects on touch screens (m.js) */
  /* no hover effects on the phone (they also stick after a tap): every :hover selector in the stylesheets is dropped
     here — rules that only hover are removed, shared rules (":hover, :focus-visible") keep their other selectors.
     style.css stays untouched for desktop; scroll-driven motion (manifesto, schedule arrival) is JS and keeps running. */
  (function noHover() {
    const split = sel => {                                       // a selector list split at top-level commas only
      const out = []; let depth = 0, cur = '';
      for (const ch of sel) {
        if (ch === '(') depth++; else if (ch === ')') depth--;
        if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch;
      }
      return out.concat(cur).map(x => x.trim()).filter(Boolean);
    };
    const walk = list => {
      for (let i = list.cssRules.length - 1; i >= 0; i--) {
        const r = list.cssRules[i];
        if (r.cssRules && !r.selectorText) { walk(r); continue; }   // @media, @supports …
        if (!r.selectorText || !r.selectorText.includes(':hover')) continue;
        const keep = split(r.selectorText).filter(x => !x.includes(':hover'));
        if (keep.length) r.selectorText = keep.join(', '); else list.deleteRule(i);
      }
    };
    for (const sh of document.styleSheets) { try { walk(sh); } catch (e) { /* a sheet from another origin */ } }
  })();


  // wider than a tablet → the desktop Schedule page
  matchMedia('(min-width: 1025px)').addEventListener('change', e => { if (e.matches) location.replace('schedule.html' + location.search + location.hash); });

  const cssNum = (el, name, fb) => { const v = parseFloat(getComputedStyle(el).getPropertyValue(name)); return isNaN(v) ? fb : v; };
  const onResize = fn => { let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fn, 120); }); };

  /* ---------------- header: light over dark sections, menu ---------------- */
  const header = $('[data-m-header]');
  const darks = $$('[data-tone="dark"]');
  const tone = () => {
    const y = 34;
    header.classList.toggle('is-light', darks.some(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom >= y; }));
  };

  // the menu (open / close, with its animation): m-menu.js, shared with m.html
  $$('[data-m-top]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); }));
  // the floating "Back to top": only when the reader scrolls back UP from 1.5 screens down (reading down, it stays out
  // of the way), and never while the footer's own link is in view
  {
    const fab = $('[data-m-totop]'), ownLink = $('.m-ft__meta [data-m-top]');
    let footIn = false, ticking = false, lastY = scrollY, up = false;
    const sync = () => {
      ticking = false;
      const y = scrollY;
      if (Math.abs(y - lastY) > 6) { up = y < lastY; lastY = y; }      // ignore tiny jitters
      const on = up && y > innerHeight * 1.5 && !footIn;
      // over a wine section (Classes, Teachers, Pricing…) it turns cream, so it neither vanishes nor shouts
      const fy = innerHeight - 36;
      fab.classList.toggle('is-light', darks.some(s => { const r = s.getBoundingClientRect(); return r.top <= fy && r.bottom >= fy; }));
      if (on === fab.classList.contains('is-on')) return;
      fab.classList.toggle('is-on', on);
      fab.tabIndex = on ? 0 : -1;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(sync); } }, { passive: true });
    if (ownLink) new IntersectionObserver(([e]) => { footIn = e.isIntersecting; sync(); }).observe(ownLink);
    sync();
  }


  /* ---------------- the schedule ---------------- */
  const S = window.PoisedSchedule;
  const sp = $('.m-sp');
  if (S && sp) {
    const daysEl = $('[data-sp-days]', sp), bar = $('[data-sp-bar]', sp), catsEl = $('[data-sp-cats]', sp);
    const sel = $('[data-sp-teacher]', sp), selValue = $('[data-sp-teacher-value]', sp);
    const tablet = matchMedia('(min-width: 768px)');
    const R = S.rolling(), DAYS = R.days;
    // no released-week block on phones / tablets (user 2026-12-10): the day headers carry the dates

    const CATS = [['all', 'All classes'], ['barre', 'Barre'], ['pilates', 'Pilates'], ['yoga', 'Yoga'], ['movements', 'Movements'], ['express', 'Express']];
    const TEACHERS = [...new Set(DAYS.flatMap(d => d.ss.map(x => x[3])))].sort((a, b) => a.localeCompare(b));
    const q = new URLSearchParams(location.search);
    const state = {
      cat: CATS.some(([k]) => k === (q.get('class') || '').toLowerCase()) ? q.get('class').toLowerCase() : 'all',
      teacher: TEACHERS.find(t => t.toLowerCase() === (q.get('teacher') || '').toLowerCase()) || '',
    };
    const chips = CATS.map(([k, label]) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'm-sp__cat'; b.dataset.cat = k; b.textContent = label; b.setAttribute('role', 'radio');
      catsEl.append(b);
      return b;
    });
    sel.innerHTML = '<option value="">All teachers</option>' + TEACHERS.map(t => `<option value="${S.esc(t)}">${S.esc(t)}</option>`).join('');
    const sync = () => {
      chips.forEach(b => { const on = b.dataset.cat === state.cat; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
      sel.value = state.teacher;
      selValue.textContent = state.teacher || (tablet.matches ? 'All teachers' : 'All');
      const on = chips.find(b => b.dataset.cat === state.cat);        // keep the chosen chip in view on the phone
      if (on && !tablet.matches) catsEl.scrollTo({ left: Math.max(0, on.offsetLeft - 24), behavior: REDUCED ? 'auto' : 'smooth' });
    };
    tablet.addEventListener('change', sync);
    const syncURL = () => {
      const u = new URLSearchParams(location.search);
      state.cat === 'all' ? u.delete('class') : u.set('class', state.cat);
      state.teacher ? u.set('teacher', state.teacher.toLowerCase()) : u.delete('teacher');
      const qs = u.toString();
      history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    };

    const match = x => (state.cat === 'all' || x[4].toLowerCase() === state.cat) && (!state.teacher || x[3] === state.teacher);
    const dateText = d => (+d.date === +R.today ? 'Today · ' : '') + `${d.date.getDate()} ${S.MONTH[d.date.getMonth()]}`;
    const html = () => {
      const out = DAYS.map((d, i) => {
        const rows = d.ss.map((x, k) => match(x) ? S.sessionHTML(DAYS, i, k, { classLink: true, metaCat: true }) : '').join('');
        if (!rows) return '';
        const n = d.ss.filter(match).length;
        return `<div class="m-sp__day" role="group" aria-labelledby="m-sp-day-${i}">
            <div class="m-sp__day-head">
              <h2 class="m-sp__day-title" id="m-sp-day-${i}"><span class="m-sp__day-name">${S.DAY_LONG[d.date.getDay()]}</span><span class="m-sp__day-date">${dateText(d)}</span></h2>
              <p class="m-sp__day-count">${n} ${n === 1 ? 'class' : 'classes'}</p>
            </div>
            <div class="m-sp__list">${rows}</div>
          </div>`;
      }).join('');
      if (out) return out;
      if (!DAYS.length) return '<p class="m-sp__empty">The week ahead is posted every weekend.</p>';
      return `<div class="m-sp__empty"><p>No classes match this filter in the released days. The week ahead is posted every weekend.</p>
          <button type="button" class="m-sp__reset" data-sp-reset>Show all classes</button></div>`;
    };

    /* arrival: rise as they come into view */
    const io = 'IntersectionObserver' in window && !REDUCED
      ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' })
      : null;
    if (io) document.documentElement.classList.add('js-in');
    const watch = root => {
      const els = $$('[data-m-in], .m-sp__day-title, .m-sp__day-count, .sched__session', root);
      if (io) els.forEach((el, i) => { el.style.transitionDelay = (i % 4) * 60 + 'ms'; io.observe(el); });
    };

    /* the bar's height feeds the day headers' sticky top; .is-stuck shows the white band behind the Menu */
    const setBarH = () => sp.style.setProperty('--bar-h', bar.offsetHeight + 'px');
    new ResizeObserver(setBarH).observe(bar);
    const barTop = () => parseFloat(getComputedStyle(sp).getPropertyValue('--bar-top')) || 58;
    let stuckTick = false;
    const stuck = () => { stuckTick = false; bar.classList.toggle('is-stuck', bar.getBoundingClientRect().top <= barTop() + .5 && scrollY > 10); };
    addEventListener('scroll', () => { if (!stuckTick) { stuckTick = true; requestAnimationFrame(stuck); } }, { passive: true });

    // after a filter change, bring the top of the list back under the bar if the reader was below it
    const toListTop = () => {
      if (!bar.classList.contains('is-stuck')) return;
      const y = daysEl.getBoundingClientRect().top + scrollY - barTop() - bar.offsetHeight - 8;
      scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
    };
    let swapT = 0;
    const render = animate => {
      sync();
      clearTimeout(swapT);
      const put = () => { daysEl.innerHTML = html(); daysEl.classList.remove('is-out'); watch(daysEl); };
      if (!animate || REDUCED) return put();
      daysEl.classList.add('is-out');
      swapT = setTimeout(put, 200);
    };

    chips.forEach(b => b.addEventListener('click', () => {
      if (state.cat === b.dataset.cat) return;
      state.cat = b.dataset.cat; syncURL(); toListTop(); render(true);
    }));
    catsEl.addEventListener('keydown', e => {
      const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      const i = (chips.findIndex(b => b.dataset.cat === state.cat) + d + chips.length) % chips.length;
      chips[i].click(); chips[i].focus();
    });
    sel.addEventListener('change', () => { state.teacher = sel.value; syncURL(); toListTop(); render(true); });
    daysEl.addEventListener('click', e => {
      if (e.target.closest('[data-sp-reset]')) { state.cat = 'all'; state.teacher = ''; syncURL(); render(true); return; }
      const name = e.target.closest('[data-sc-class]');
      if (name && window.PoisedDetails) {                            // the class guide at that class (Express → its tab)
        const raw = name.dataset.scClass, c = PoisedDetails.classFor(raw);
        PoisedDetails.openClass(c && c.id ? c.id : /^express/i.test(raw) ? 'express' : name.dataset.scCat || 'barre', name);
      }
    });

    render(false);
    if (io) $$('[data-m-in]', sp).forEach((el, i) => { el.style.transitionDelay = i * 80 + 'ms'; io.observe(el); });
    setBarH(); stuck();
  }

  /* ---------------- scroll: the Menu's tone ---------------- */
  let tick = false;
  const onScroll = () => { if (tick) return; tick = true; requestAnimationFrame(() => { tick = false; tone(); }); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  tone();
})();
