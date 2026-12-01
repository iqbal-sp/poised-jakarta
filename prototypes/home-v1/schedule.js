/* Poised — Ch7 · Schedule (Figma "Ch7 · Schedule — Clean (white)", 1265:1237)
   This week (Mon–Sun of the current week, today selected) → that day's sessions.
   Booking stays on WhatsApp: every button opens a chat with a prefilled message (once the studio number is set).

   DATA: SAMPLE ONLY. Classes and who teaches them follow "Poised Classes and Teachers.docx" (Express: 45 min, lunchtime
   Mon–Fri, the doc's day plan). Times, the 60-minute length, spots taken and waitlist names are placeholders until the
   admin dashboard (Jadwal) feeds real sessions. Monday matches the Figma frame exactly.

   Motion (kept quick: this is content people read)
   - arriving: eyebrow · title (out of its mask) · copy · link, then the day cards rise one after another, the sessions
     fade up and their spots meters fill dot by dot.
   - day change: the dark pill glides to the new day; the old sessions lift out, the list eases to its new height and
     the new sessions fade up, meters filling.
   - hover: a session row warms faintly and its class name steps in; buttons roll their label and pass the arrow
     through; links redraw their underline; day cards lift. */
(() => {
  const sec = document.querySelector('.sec--sched');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => sec.querySelector(s);
  const canvas = $('[data-sc-canvas]'), daysEl = $('[data-sc-days]'), ind = $('[data-sc-ind]'), list = $('[data-sc-list]');

  const WA_NUMBER = '';   // studio WhatsApp (admin › Pengaturan). Empty → buttons don't navigate yet.

  const CHIP = { Barre: '#EFD3D3', Express: '#F7DCC6', Yoga: '#E9DDC8', Movements: '#EBC3B6', Pilates: '#E6D6DF' };
  // [time, class, teacher, minutes, category, capacity, booked, waitlist]
  const WEEK = [
    [ // Mon (Figma)
      ['07:00', 'Poised Barre', 'Windy', 60, 'Barre', 5, 3],
      ['12:15', 'Express Barre the Upper Edit', 'Windy', 45, 'Express', 5, 5, ['Rina A.', 'Sarah K.']],
      ['18:30', 'Mindful Vinyasa', 'Tari', 60, 'Yoga', 5, 4],
      ['19:30', 'Toning by Poised', 'Nadiah', 60, 'Movements', 5, 1],
    ],
    [ // Tue
      ['07:00', 'Mat Pilates', 'Amanda', 60, 'Pilates', 5, 2],
      ['12:15', 'Express Barre on the Ball', 'Windy', 45, 'Express', 5, 3],
      ['18:30', 'Barreless', 'Miyane', 60, 'Barre', 5, 5, ['Dewi P.']],
      ['19:30', 'Raks Sharki', 'Uul', 60, 'Movements', 5, 2],
    ],
    [ // Wed
      ['07:00', 'Poised Barre Resistance', 'Windy', 60, 'Barre', 5, 1],
      ['12:15', 'Express Gentle Flow Yoga', 'Nu', 45, 'Express', 5, 2],
      ['18:30', 'Barre-belles', 'Miyane', 60, 'Barre', 5, 4],
      ['19:30', 'Mat Pilates', 'Natalia', 60, 'Pilates', 5, 3],
    ],
    [ // Thu
      ['07:00', 'Poised Barre on the Ball', 'Windy', 60, 'Barre', 5, 2],
      ['12:15', 'Express Barre the Lower Edit', 'Windy', 45, 'Express', 5, 4],
      ['18:30', 'Mindful Vinyasa', 'Tari', 60, 'Yoga', 5, 2],
      ['19:30', 'Toning by Poised', 'Nadiah', 60, 'Movements', 5, 5, ['Maya L.']],
    ],
    [ // Fri
      ['07:00', 'Mat Pilates', 'Natalia', 60, 'Pilates', 5, 1],
      ['12:15', 'Express Gentle Flow Yoga', 'Nu', 45, 'Express', 5, 3],
      ['18:30', 'Poised Barre Unwind', 'Windy', 60, 'Barre', 5, 2],
      ['19:30', 'Yoga After Hours', 'Stephanie', 60, 'Yoga', 5, 4],
    ],
    [ // Sat
      ['08:00', 'Poised Barre', 'Windy', 60, 'Barre', 5, 4],
      ['09:30', 'Barreless', 'Miyane', 60, 'Barre', 5, 2],
      ['11:00', 'Raks Sharki', 'Uul', 60, 'Movements', 5, 1],
    ],
    [ // Sun
      ['08:00', 'Sunday Vinyasa Flow', 'Stephanie', 60, 'Yoga', 5, 3],
      ['10:00', 'Yin Yoga', 'Anne', 60, 'Yoga', 5, 2],
    ],
  ];

  /* ---------------- dates: this week, Monday first ---------------- */
  const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todayIdx = (today.getDay() + 6) % 7;                       // Mon = 0
  const monday = new Date(today); monday.setDate(today.getDate() - todayIdx);
  const dateOf = (i, plusWeeks = 0) => { const d = new Date(monday); d.setDate(monday.getDate() + i + plusWeeks * 7); return d; };
  const fmt = d => `${DAY[(d.getDay() + 6) % 7]} ${d.getDate()} ${MON[d.getMonth()]}`;

  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const wa = msg => WA_NUMBER ? `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}` : '#';
  const roll = t => `<span class="roll" data-text="${esc(t)}">${esc(t)}</span>`;
  const btn = (kind, label, href) => `<a class="sched__btn sched__btn--${kind}" href="${href}" data-cursor="blend"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>
      <span class="sched__btn-label">${roll(label)}</span>
      <span class="sched__btn-icon" aria-hidden="true"><img src="assets/schedule/arrow-${kind === 'dark' ? 'light' : 'dark'}.svg" alt=""><img src="assets/schedule/arrow-${kind === 'dark' ? 'light' : 'dark'}.svg" alt=""></span>
    </a>`;

  function sessionHTML([time, name, teacher, mins, cat, cap, booked, waitlist = []], dayIdx) {
    const left = Math.max(0, cap - booked), full = left === 0;
    const when = `${fmt(dateOf(dayIdx))} at ${time}`;
    const spots = full ? `Full · ${waitlist.length} on waitlist` : left === 1 ? '1 spot left' : `${left} of ${cap} spots left`;
    const dots = Array.from({ length: cap }, (_, k) => `<i class="${k < booked ? 'is-taken' : ''}"></i>`).join('');
    const action = full
      ? btn('line', 'Join waitlist', wa(`Hi Poised! Please add me to the waitlist for ${name} (${teacher}) on ${when}.`))
      : btn('dark', 'Book via WhatsApp', wa(`Hi Poised! I'd like to book ${name} (${teacher}) on ${when}.`));
    let detail = '';
    if (full) {
      const next = fmt(dateOf(dayIdx, 1));
      detail = `<div class="sched__detail"><div class="sched__panel">
          <div class="sched__waitlist"><p class="sched__wl-label">Waitlist (${waitlist.length})</p>${waitlist.map((n, k) => `<span class="sched__wl-name">${k + 1}. ${esc(n)}</span>`).join('')}</div>
          <div class="sched__next"><p>This session is full. Next available: ${next} · ${time} — 4 of ${cap} spots left</p>
            <a class="sched__link" href="${wa(`Hi Poised! I'd like to book ${name} (${teacher}) on ${next} at ${time}.`)}">
              <span class="sched__link-label">${roll(`Book ${next} via WhatsApp`)}</span>
              <span class="sched__arrow" aria-hidden="true"><span data-g="→">→</span></span>
            </a></div>
        </div></div>`;
    }
    return `<article class="sched__session${full ? ' is-full' : ''}">
        <div class="sched__row">
          <p class="sched__time">${time}</p>
          <div class="sched__class"><h3 class="sched__name">${esc(name)}</h3><p class="sched__meta">${esc(teacher)} · ${mins} min</p></div>
          <div class="sched__cat"><span class="sched__chip" style="--chip:${CHIP[cat] || '#EFD3D3'}">${cat}</span></div>
          <div class="sched__spots"><span class="sched__meter" aria-hidden="true">${dots}</span><span class="sched__spots-text${full || left === 1 ? ' is-low' : ''}">${spots}</span></div>
          <div class="sched__action">${action}</div>
        </div>${detail}
      </article>`;
  }
  const dayHTML = i => WEEK[i].length ? WEEK[i].map(s => sessionHTML(s, i)).join('') : '<p class="sched__empty">No classes on this day.</p>';

  /* ---------------- day picker ---------------- */
  const days = DAY.map((d, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sched__day'; b.setAttribute('role', 'tab');
    b.setAttribute('aria-label', fmt(dateOf(i)) + (i === todayIdx ? ' (today)' : ''));
    b.innerHTML = `<span class="sched__day-name">${d}</span><span class="sched__day-num">${dateOf(i).getDate()}</span>`;
    daysEl.append(b);
    return b;
  });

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
    const n = (current + d + 7) % 7;
    select(n); days[n].focus();
  });

  // no studio number yet → the WhatsApp buttons / links stay put instead of jumping to the top
  sec.addEventListener('click', e => { const a = e.target.closest('a[href="#"]'); if (a) e.preventDefault(); });

  select(todayIdx, true);
  setH();
  document.fonts.ready.then(() => gsap.set(ind, { x: days[current].offsetLeft }));

  if (REDUCED) return;

  /* ---------------- arrival (plays once) ---------------- */
  const intro = [...sec.querySelectorAll('[data-sc-in]')];
  const line = sec.querySelectorAll('[data-sc-line]');
  gsap.set(line, { yPercent: 110 });
  gsap.set(intro, { autoAlpha: 0, y: 14 });
  gsap.set(days, { autoAlpha: 0, y: 18 });
  gsap.set(ind, { autoAlpha: 0, scale: .8 });
  gsap.set(list.children, { autoAlpha: 0, y: 16 });
  gsap.set(meters(list), { scale: 0 });

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(intro[0], { autoAlpha: 1, y: 0, duration: .6 }, 0)
    .to(line, { yPercent: 0, duration: .9 }, .05)
    .to(intro.slice(1, 3), { autoAlpha: 1, y: 0, duration: .7, stagger: .08 }, .25)
    .to(days, { autoAlpha: 1, y: 0, duration: .6, stagger: .045 }, .35)
    .to(ind, { autoAlpha: 1, scale: 1, duration: .6, ease: 'back.out(1.6)' }, .55)
    .add(() => {                                                     // sessions of whichever day is showing now
      gsap.to(list.children, { autoAlpha: 1, y: 0, duration: .6, stagger: .07, ease: 'power3.out' });
      gsap.to(meters(list), { scale: 1, duration: .45, stagger: .035, ease: 'back.out(2.2)', delay: .25 });
    }, .55)
    .to(intro.slice(3), { autoAlpha: 1, y: 0, duration: .6 }, 1);

  gsap.matchMedia().add('(min-width: 1025px)', () => {
    ScrollTrigger.create({ trigger: sec, start: 'top 70%', once: true, onEnter: () => arrive.play() });
  });
})();
