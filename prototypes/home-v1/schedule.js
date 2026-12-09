/* Poised — Ch7 · Schedule (restyled 2026-12-06; layout from Figma "Ch7 · Schedule — Clean (white)", 1355:1460)
   The studio releases ONE week at a time: it is posted at the weekend for the week ahead, and there is no monthly
   schedule. The section rolls: the day picker lists every day from today to the end of the newest release (past days
   and sessions that already started drop out) → that day's sessions.
   Booking stays on WhatsApp: every button opens a chat with a prefilled message (once the studio number is set).

   DATA + the session rows live in schedule-data.js (shared with the full Schedule page, schedule.html).

   Motion (kept quick: this is content people read)
   - arriving: title (out of its mask) · copy · week, then the day cards rise one after another, the sessions fade up
     and their spots meters fill dot by dot.
   - day change: the oxblood tile glides to the new day; the old sessions lift out, the list eases to its new height
     and the new sessions fade up, meters filling.
   - hover: a session row warms faintly and its class name steps in; the glazed button's sheen follows the cursor;
     outline buttons roll their label and pass the arrow through; day cards lift. */
(() => {
  const sec = document.querySelector('.sec--sched');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => sec.querySelector(s);
  const canvas = $('[data-sc-canvas]'), daysEl = $('[data-sc-days]'), ind = $('[data-sc-ind]'), list = $('[data-sc-list]');

  // data, dates and the session rows: schedule-data.js (shared with the Schedule page)
  const S = window.PoisedSchedule;
  if (!S) return;
  const { DAY, fmt } = S;
  const R = S.rolling(), today = R.today;
  const DAYS = R.days;                                               // [{ iso, date, ss, newWeek }]
  const dates = DAYS.map(d => d.date);

  // header: which week(s) are showing + their date range
  const labelEl = $('[data-sc-week-label]'), rangeEl = $('[data-sc-range]');
  if (DAYS.length) { labelEl.textContent = R.label; rangeEl.textContent = R.range; }
  else $('.sched__week').style.display = 'none';                     // the list says when the next week comes

  const PHONE = document.body.classList.contains('m');            // m.html: "teacher · duration · type" (no chip)
  const dayHTML = i => DAYS[i].ss.length ? DAYS[i].ss.map((s, k) => S.sessionHTML(DAYS, i, k, { metaCat: PHONE })).join('') : '<p class="sched__empty">No classes on this day.</p>';

  /* ---------------- day picker (the released days) ---------------- */
  const days = dates.map((d, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sched__day' + (i && (DAYS[i].newWeek || d.getDay() === 1) ? ' sched__day--week' : ''); b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', fmt(d) + (+d === +today ? ' (today)' : ''));
    b.innerHTML = `<span class="sched__day-name">${DAY[d.getDay()]}</span><span class="sched__day-num">${d.getDate()}</span>`;
    daysEl.append(b);
    return b;
  });
  // the first day listed is today (or the next day with classes)
  const startIdx = 0;

  // the section's height follows its content (and eases with it while the list changes height)
  const setH = () => sec.style.setProperty('--sc-h', canvas.offsetHeight + 'px');
  let refreshT;
  new ResizeObserver(() => {
    setH();
    clearTimeout(refreshT);
    refreshT = setTimeout(() => ScrollTrigger.refresh(), 250);
  }).observe(canvas);

  const meters = root => [...root.querySelectorAll('.sched__meter i.is-taken')];
  let current = -1, busy = null;
  function select(i, instant) {
    if (i === current) return;
    const dir = Math.sign(i - current) || 1;
    current = i;
    days.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    gsap.to(ind, { x: days[i].offsetLeft, duration: instant || REDUCED ? 0 : .65, ease: 'expo.out', overwrite: true });

    if (instant || REDUCED) { list.innerHTML = dayHTML(i); return; }
    if (busy) busy.kill();
    const old = [...list.children], h0 = list.offsetHeight;
    busy = gsap.timeline()
      .to(old, { autoAlpha: 0, y: -10 * dir, duration: .2, stagger: .025, ease: 'power2.in' })
      .add(() => {
        list.innerHTML = dayHTML(i);
        const rows = [...list.children], h1 = list.offsetHeight;
        gsap.fromTo(list, { height: h0 }, { height: h1, duration: .5, ease: 'power3.inOut', clearProps: 'height' });
        gsap.fromTo(rows, { autoAlpha: 0, y: 14 * dir }, { autoAlpha: 1, y: 0, duration: .55, stagger: .06, ease: 'power3.out', delay: .05 });
        gsap.fromTo(meters(list), { scale: 0 }, { scale: 1, duration: .45, stagger: .035, ease: 'back.out(2.2)', delay: .2 });
      });
  }
  days.forEach((b, i) => b.addEventListener('click', () => select(i)));
  daysEl.addEventListener('keydown', e => {                          // ← → between days (tablist pattern)
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const n = (current + d + days.length) % days.length;
    select(n); days[n].focus();
  });

  // no studio number yet → the WhatsApp buttons / links stay put instead of jumping to the top
  sec.addEventListener('click', e => { const a = e.target.closest('a[href="#"]'); if (a) e.preventDefault(); });

  // glazed booking pills are rendered per day, so their sheen is driven here (main.js only wires the ones in the page
  // at load): the soft reflection sits near the top of the dome and follows the cursor across it
  list.addEventListener('pointermove', e => {
    const b = e.target.closest('.sched__book');
    if (!b) return;
    const r = b.getBoundingClientRect(), k = r.width / b.offsetWidth || 1;
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k, H = b.offsetHeight;
    b.style.setProperty('--gx', Math.max(14, Math.min(b.offsetWidth - 14, x)).toFixed(1) + 'px');
    b.style.setProperty('--gy', (H * .28 + (y - H * .5) * .25).toFixed(1) + 'px');
  });

  if (DAYS.length) {
    select(startIdx, true);
    document.fonts.ready.then(() => gsap.set(ind, { x: days[current].offsetLeft }));
  } else {                                                           // everything released is over → wait for the next post
    daysEl.hidden = true;
    list.innerHTML = '<p class="sched__empty">The week ahead is posted every weekend.</p>';
  }
  setH();

  if (REDUCED) return;

  /* ---------------- arrival (plays once) ---------------- */
  const intro = [...sec.querySelectorAll('[data-sc-in]')];          // sub · week · note
  const line = sec.querySelectorAll('[data-sc-line]');
  gsap.set(line, { yPercent: 110 });
  gsap.set(intro, { autoAlpha: 0, y: 14 });
  gsap.set(days, { autoAlpha: 0, y: 18 });
  gsap.set(ind, { autoAlpha: 0, scale: .8 });
  gsap.set(list.children, { autoAlpha: 0, y: 16 });
  gsap.set(meters(list), { scale: 0 });

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(line, { yPercent: 0, duration: .9 }, 0)
    .to(intro.slice(0, 2), { autoAlpha: 1, y: 0, duration: .7, stagger: .08 }, .2)
    .to(days, { autoAlpha: 1, y: 0, duration: .6, stagger: .06 }, .3)
    .to(ind, { autoAlpha: 1, scale: 1, duration: .6, ease: 'back.out(1.6)' }, .5)
    .add(() => {                                                     // sessions of whichever day is showing now
      gsap.to(list.children, { autoAlpha: 1, y: 0, duration: .6, stagger: .07, ease: 'power3.out' });
      gsap.to(meters(list), { scale: 1, duration: .45, stagger: .035, ease: 'back.out(2.2)', delay: .25 });
    }, .5)
    .to(intro.slice(2), { autoAlpha: 1, y: 0, duration: .6 }, .95);

  // desktop (index.html) and phones + tablets (m.html) alike
  gsap.matchMedia().add('all', () => {
    ScrollTrigger.create({ trigger: sec, start: 'top 70%', once: true, onEnter: () => arrive.play() });
  });
})();
