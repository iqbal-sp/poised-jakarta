/* Poised — Ch7 · Schedule (restyled 2026-12-06; layout from Figma "Ch7 · Schedule — Clean (white)", 1355:1460)
   The studio releases ONE week at a time: it is posted at the weekend for the week ahead, and there is no monthly
   schedule. The section rolls: the day picker lists every day from today to the end of the newest release (past days
   and sessions that already started drop out) → that day's sessions.
   Booking stays on WhatsApp: every button opens a chat with a prefilled message (once the studio number is set).

   DATA: classes, teachers and times are the client's "Poised Schedule 10-13 Dec 26.docx" (opening week, Thu–Sun),
   copied as written (times "12:10 - 12.55" tidied to 12:10–12:55). Categories follow the class list in the studio
   docs. Capacity, spots taken and waitlist names are SAMPLE until the admin dashboard (Jadwal) feeds real sessions.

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

  const WA_NUMBER = '';   // studio WhatsApp (admin › Pengaturan). Empty → buttons don't navigate yet.

  /* ---------------- released weeks ----------------
     The studio posts each week at the weekend before it. Add every release here (newest last); an older release can
     stay: days that are over drop out on their own. The section rolls: it lists every day from today to the end of
     the newest release, so over the release weekend people see this Saturday/Sunday AND the week ahead.
     day = [date, [[start, end, class, teacher, category, sample: capacity, booked, waitlist], …]]
     Capacity is 11 per class (the studio's limit, 2026-12-07); the booked numbers are sample. */
  const RELEASES = [
    { week: '10 – 13 Dec 2026 (opening week)', days: [
      ['2026-12-10', [   // Thursday
        ['12:10', '12:55', 'Express Barre the Upper Edit', 'Windy', 'Express', 11, 7],
        ['17:00', '18:00', 'Poised Mat Pilates', 'Amanda', 'Pilates', 11, 4],
        ['18:15', '19:15', 'Poised Barreless', 'Miyane', 'Barre', 11, 9],
        ['19:30', '20:30', 'Poised Barre-belles', 'Miyane', 'Barre', 11, 2],
      ]],
      ['2026-12-11', [   // Friday
        ['12:10', '12:55', 'Express Gentle Flow Yoga', 'Nu', 'Express', 11, 3],
        ['17:00', '18:00', 'Toning by Poised', 'Nadiah', 'Movements', 11, 6],
        ['18:15', '19:15', 'Toning by Poised', 'Nadiah', 'Movements', 11, 11, ['Rina A.', 'Sarah K.']],
        ['19:30', '20:30', 'Poised Barre Unwind', 'Windy', 'Barre', 11, 5],
      ]],
      ['2026-12-12', [   // Saturday
        ['08:00', '09:15', 'Gentle Flow Yoga', 'Nu', 'Yoga', 11, 2],
        ['09:30', '10:30', 'Poised Mat Pilates', 'Amanda', 'Pilates', 11, 10],
        ['11:00', '12:00', 'Toning by Poised', 'Nadiah', 'Movements', 11, 4],
      ]],
      ['2026-12-13', [   // Sunday
        ['08:00', '09:15', 'Sunday Vinyasa Flow', 'Stephanie', 'Yoga', 11, 6],
        ['09:30', '10:45', 'Mindful Vinyasa Flow', 'Tari', 'Yoga', 11, 8],
        ['11:00', '12:00', 'Poised Barre Resistance', 'Windy', 'Barre', 11, 3],
      ]],
    ] },
  ];

  /* ---------------- dates ---------------- */
  const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const parse = iso => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const fmt = d => `${DAY[d.getDay()]} ${d.getDate()} ${MONTH[d.getMonth()].slice(0, 3)}`;
  const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3);
  const mins = (a, b) => toMin(b) - toMin(a);

  // now, as the wall clock in Jakarta (WIB): the studio's days and times are Jakarta times, whatever the visitor's
  // device is set to. Preview another moment with ?sc-now=2026-12-12T10:30 (read as Jakarta time).
  const jakartaNow = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Jakarta', hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
      .formatToParts(new Date()).map(x => [x.type, x.value]));
    return new Date(+p.year, p.month - 1, +p.day, +p.hour, +p.minute);
  };
  const nowParam = new URLSearchParams(location.search).get('sc-now');
  const now = nowParam && !isNaN(new Date(nowParam)) ? new Date(nowParam) : jakartaNow();
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // every released day from today on (a later release wins a shared date); today keeps only sessions not yet started
  const byDate = new Map();
  RELEASES.forEach((r, ri) => r.days.forEach(([iso, ss], k) => byDate.set(iso, { iso, ss, newWeek: k === 0 && ri > 0 })));
  const WEEK = [...byDate.values()]
    .map(d => ({ ...d, date: parse(d.iso) }))
    .filter(d => d.date >= today)
    .sort((a, b) => a.date - b.date)
    .map(d => [d.iso, +d.date === +today ? d.ss.filter(s => toMin(s[0]) > nowMin) : d.ss, d.newWeek])
    .filter(d => d[1].length);
  const dates = WEEK.map(([iso]) => parse(iso));

  // header: which week(s) are showing + their date range
  const labelEl = $('[data-sc-week-label]'), rangeEl = $('[data-sc-range]');
  if (dates.length) {
    const first = dates[0], last = dates[dates.length - 1];
    const sunday = new Date(today); sunday.setDate(today.getDate() + (7 - today.getDay()) % 7);   // end of this week
    labelEl.textContent = first > sunday ? 'Next week' : last > sunday ? 'This week & next' : 'This week';
    rangeEl.textContent = first.getMonth() === last.getMonth()
      ? `${first.getDate()} – ${last.getDate()} ${MONTH[last.getMonth()]}`
      : `${first.getDate()} ${MONTH[first.getMonth()].slice(0, 3)} – ${last.getDate()} ${MONTH[last.getMonth()].slice(0, 3)}`;
    if (+first === +last) rangeEl.textContent = `${first.getDate()} ${MONTH[first.getMonth()]}`;
  } else {
    $('.sched__week').style.display = 'none';                       // the list says when the next week comes
  }

  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const wa = msg => WA_NUMBER ? `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}` : '#';
  const ext = href => href.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
  const roll = t => `<span class="roll" data-text="${esc(t)}">${esc(t)}</span>`;
  const arrow = '<span class="sched__arrow" aria-hidden="true"><span class="arw"></span></span>';   // icon: .arw in style.css
  const book = href => `<a class="cta cta--glaze sched__book" href="${href}" data-cursor="blend"${ext(href)}>
      <span class="cta__sheen" aria-hidden="true"></span>
      <span class="cta__inner"><span class="cta__label">${roll('Book via WhatsApp')}</span></span>
    </a>`;
  const waitBtn = href => `<a class="sched__btn" href="${href}" data-cursor="blend"${ext(href)}>
      <span class="sched__btn-label">${roll('Join waitlist')}</span>${arrow}
    </a>`;
  const isFull = s => s[6] >= s[5];

  // the next session of the same class later this week that still has room (the next week isn't released yet)
  function nextOpen(dayIdx, sIdx, name) {
    for (let d = dayIdx; d < WEEK.length; d++) {
      const ss = WEEK[d][1];
      for (let k = d === dayIdx ? sIdx + 1 : 0; k < ss.length; k++) if (ss[k][2] === name && !isFull(ss[k])) return [d, ss[k]];
    }
    return null;
  }

  function sessionHTML(s, dayIdx, sIdx) {
    const [start, end, name, teacher, cat, cap, booked, waitlist = []] = s;
    const left = Math.max(0, cap - booked), full = left === 0;
    const when = `${fmt(dates[dayIdx])} at ${start}`;
    const spots = full ? `Full · ${waitlist.length} on waitlist` : left === 1 ? '1 spot left' : `${left} of ${cap} spots left`;
    const dots = Array.from({ length: cap }, (_, k) => `<i class="${k < booked ? 'is-taken' : ''}"></i>`).join('');
    const action = full
      ? waitBtn(wa(`Hi Poised! Please add me to the waitlist for ${name} (${teacher}) on ${when}.`))
      : book(wa(`Hi Poised! I'd like to book ${name} (${teacher}) on ${when}.`));
    let detail = '';
    if (full) {
      const nx = nextOpen(dayIdx, sIdx, name);
      const next = nx
        ? (() => {
            const [d, n] = nx, day = fmt(dates[d]), l = n[5] - n[6];
            return `<p>This session is full. Next available: ${day} · ${n[0]} — ${l === 1 ? '1 spot left' : `${l} of ${n[5]} spots left`}</p>
              <a class="sched__link" href="${wa(`Hi Poised! I'd like to book ${name} (${n[3]}) on ${day} at ${n[0]}.`)}"${ext(wa(''))}>
                <span class="sched__link-label">${roll(`Book ${day} via WhatsApp`)}</span>${arrow}
              </a>`;
          })()
        : '<p>This session is full. The week ahead is posted every weekend.</p>';
      detail = `<div class="sched__detail"><div class="sched__panel">
          <div class="sched__waitlist"><p class="sched__wl-label">Waitlist (${waitlist.length})</p>${waitlist.map((n, k) => `<span class="sched__wl-name">${k + 1}. ${esc(n)}</span>`).join('')}</div>
          <div class="sched__next">${next}</div>
        </div></div>`;
    }
    return `<article class="sched__session${full ? ' is-full' : ''}">
        <div class="sched__row">
          <p class="sched__time"><span class="sched__start">${start}</span><span class="sched__end">to ${end}</span></p>
          <div class="sched__class"><h3 class="sched__name">${esc(name)}</h3><p class="sched__meta">${esc(teacher)} · ${mins(start, end)} min</p></div>
          <div class="sched__cat"><span class="sched__chip">${cat}</span></div>
          <div class="sched__spots"><span class="sched__meter" aria-hidden="true">${dots}</span><span class="sched__spots-text${full || left === 1 ? ' is-low' : ''}">${spots}</span></div>
          <div class="sched__action">${action}</div>
        </div>${detail}
      </article>`;
  }
  const dayHTML = i => WEEK[i][1].length ? WEEK[i][1].map((s, k) => sessionHTML(s, i, k)).join('') : '<p class="sched__empty">No classes on this day.</p>';

  /* ---------------- day picker (the released days) ---------------- */
  const days = dates.map((d, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sched__day' + (i && (WEEK[i][2] || d.getDay() === 1) ? ' sched__day--week' : ''); b.setAttribute('role', 'tab');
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

  if (WEEK.length) {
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

  // desktop (index.html) and phones (m.html); the 768–1024px tablet notice hides the section
  gsap.matchMedia().add('(min-width: 1025px), (max-width: 767px)', () => {
    ScrollTrigger.create({ trigger: sec, start: 'top 70%', once: true, onEnter: () => arrive.play() });
  });
})();
