/* Poised — schedule data + session rows, shared by the Home's Ch7 (schedule.js, index.html + m.html) and the full
   Schedule page (schedule-page.js, schedule.html).

   The studio releases ONE week at a time: it is posted at the weekend for the week ahead, and there is no monthly
   schedule. Both views roll: they list every day from today to the end of the newest release (past days and sessions
   that already started drop out).
   Booking stays on WhatsApp: every button opens a chat with a prefilled message.

   DATA: classes, teachers and times are the client's "Poised Schedule 10-13 Dec 26.docx" (opening week, Thu–Sun),
   copied as written (times "12:10 - 12.55" tidied to 12:10–12:55), and "Jadwal 14-20 Desember 2026.pdf" (start times
   only: each slot ends as in the opening week — Express :55, weekday evenings 60 min, weekend 08:00 and Sunday 09:30
   75 min, the rest 60 min). Categories follow the class list in the studio docs. The weeks below are the fallback (their spot numbers are sample):
   once the dashboard is the source (settings.site_schedule_sync = false), the site Worker puts the released sessions
   of menu Jadwal in window.PoisedReleases — real spots and waitlist counts, no names — and rolling() uses those.

   API: PoisedSchedule.rolling() → { days: [{ iso, date, ss, newWeek }], today, label, range }
        PoisedSchedule.sessionHTML(days, dayIdx, sIdx, { classLink, metaCat }) → one session row (article.sched__session);
          metaCat adds the class type to the teacher · duration line (the phone / tablet page, instead of the chip)
        plus the helpers below (fmt, DAY, MONTH, wa, esc …). */
(() => {
  if (window.PoisedSchedule) return;

  const WA_NUMBER = (window.PoisedSettings && window.PoisedSettings.wa) || '628138854545';   // studio WhatsApp +62 813 8854 545; admin › Pengaturan can change it (window.PoisedSettings, from the site Worker)

  /* ---------------- released weeks ----------------
     The studio posts each week at the weekend before it. Add every release here (newest last); an older release can
     stay: days that are over drop out on their own. Over the release weekend people see this Saturday/Sunday AND the
     week ahead. `label` (optional) names a special week in the header ("Opening week"); otherwise it reads
     "This week" / "Next week" / "This week & next".
     day = [date, [[start, end, class, teacher, category, sample: capacity, booked, waitlist], …]]
     Capacity is 11 per class (the studio's limit, 2026-12-07); the booked numbers are sample. */
  const RELEASES = [
    { week: '10 – 13 Dec 2026', label: 'Opening week', days: [
      ['2026-12-10', [   // Thursday
        ['12:10', '12:55', 'Express Barre the Upper Edit', 'Windy', 'Express', 11, 7],
        ['17:00', '18:00', 'Poised Mat Pilates', 'Amanda', 'Pilates', 11, 4],
        ['18:15', '19:15', 'Poised Barreless', 'Miyane', 'Barre', 11, 9],
        ['19:30', '20:30', 'Poised Barre-bells', 'Miyane', 'Barre', 11, 2],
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
    { week: '14 – 20 Dec 2026', days: [
      ['2026-12-14', [   // Monday
        ['12:10', '12:55', 'Express Barre the Upper Edit', 'Windy', 'Express', 11, 6],
        ['17:00', '18:00', 'Poised Mat Pilates', 'Karina', 'Pilates', 11, 4],
        ['18:15', '19:15', 'Raks Sharki', 'Uul', 'Movements', 11, 8],
        ['19:30', '20:30', 'Yoga After Hours', 'Stephanie', 'Yoga', 11, 5],
      ]],
      ['2026-12-15', [   // Tuesday
        ['12:10', '12:55', 'Express Barre on the Ball', 'Windy', 'Express', 11, 3],
        ['17:00', '18:00', 'Poised Barre', 'Windy', 'Barre', 11, 9],
        ['18:15', '19:15', 'Mindful Vinyasa', 'Tari', 'Yoga', 11, 2],
        ['19:30', '20:30', 'Yin Yoga', 'Anne', 'Yoga', 11, 6],
      ]],
      ['2026-12-16', [   // Wednesday
        ['12:10', '12:55', 'Express Barre-bells', 'Miyane', 'Express', 11, 4],
        ['18:15', '19:15', 'Poised Mat Pilates', 'Nat', 'Pilates', 11, 7],
        ['19:30', '20:30', 'Poised Barre Unwind', 'Windy', 'Barre', 11, 3],
      ]],
      ['2026-12-17', [   // Thursday
        ['12:10', '12:55', 'Express Barre the Lower Edit', 'Windy', 'Express', 11, 5],
        ['17:00', '18:00', 'Poised Mat Pilates', 'Amanda', 'Pilates', 11, 8],
        ['18:15', '19:15', 'Poised Barre-bells', 'Miyane', 'Barre', 11, 2],
        ['19:30', '20:30', 'Poised Barreless', 'Miyane', 'Barre', 11, 6],
      ]],
      ['2026-12-18', [   // Friday
        ['12:10', '12:55', 'Express Gentle Flow', 'Nu', 'Express', 11, 3],
        ['17:00', '18:00', 'Toning by Poised', 'Nadiah', 'Movements', 11, 7],
        ['18:15', '19:15', 'Toning by Poised', 'Nadiah', 'Movements', 11, 11, ['Rina A.', 'Sarah K.']],
        ['19:30', '20:30', 'Poised Barre Unwind', 'Windy', 'Barre', 11, 5],
      ]],
      ['2026-12-19', [   // Saturday
        ['08:00', '09:15', 'Qigong', 'Putri', 'Movements', 11, 2],
        ['09:30', '10:30', 'Poised Mat Pilates', 'Amanda', 'Pilates', 11, 9],
        ['11:00', '12:00', 'Toning by Poised', 'Nadiah', 'Movements', 11, 4],
      ]],
      ['2026-12-20', [   // Sunday
        ['08:00', '09:15', 'Sunday Vinyasa Flow', 'Stephanie', 'Yoga', 11, 6],
        ['09:30', '10:45', 'Mindful Vinyasa Yoga', 'Tari', 'Yoga', 11, 5],
        ['11:00', '12:00', 'Poised Barre Resistance', 'Windy', 'Barre', 11, 3],
      ]],
    ] },
  ];

  /* ---------------- dates ---------------- */
  const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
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

  // every released day from today on (a later release wins a shared date); today keeps only sessions not yet started
  function rolling() {
    const nowParam = new URLSearchParams(location.search).get('sc-now');
    const now = nowParam && !isNaN(new Date(nowParam)) ? new Date(nowParam) : jakartaNow();
    const today = new Date(now); today.setHours(0, 0, 0, 0);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const byDate = new Map();
    // the dashboard's sessions (menu Jadwal, via the site Worker) once it is the source; else the weeks above
    const source = Array.isArray(window.PoisedReleases) ? window.PoisedReleases : RELEASES;
    source.forEach((r, ri) => r.days.forEach(([iso, ss], k) => byDate.set(iso, { iso, ss, newWeek: k === 0 && ri > 0, release: r })));
    const days = [...byDate.values()]
      .map(d => ({ ...d, date: parse(d.iso) }))
      .filter(d => d.date >= today)
      .sort((a, b) => a.date - b.date)
      .map(d => ({ ...d, ss: +d.date === +today ? d.ss.filter(s => toMin(s[0]) > nowMin) : d.ss }))
      .filter(d => d.ss.length);

    let label = '', range = '';
    if (days.length) {
      const first = days[0].date, last = days[days.length - 1].date;
      const sunday = new Date(today); sunday.setDate(today.getDate() + (7 - today.getDay()) % 7);   // end of this week
      const releases = new Set(days.map(d => d.release));
      const named = releases.size === 1 && days[0].release.label;
      label = named || (first > sunday ? 'Next week' : last > sunday ? 'This week & next' : 'This week');
      range = +first === +last ? `${first.getDate()} ${MONTH[first.getMonth()]}`
        : first.getMonth() === last.getMonth() ? `${first.getDate()} – ${last.getDate()} ${MONTH[last.getMonth()]}`
        : `${first.getDate()} ${MONTH[first.getMonth()].slice(0, 3)} – ${last.getDate()} ${MONTH[last.getMonth()].slice(0, 3)}`;
    }
    return { days, today, label, range };
  }

  /* ---------------- session rows ---------------- */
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

  // the next session of the same class later in the released days that still has room
  function nextOpen(days, dayIdx, sIdx, name) {
    for (let d = dayIdx; d < days.length; d++) {
      const ss = days[d].ss;
      for (let k = d === dayIdx ? sIdx + 1 : 0; k < ss.length; k++) if (ss[k][2] === name && !isFull(ss[k])) return [d, ss[k]];
    }
    return null;
  }

  function sessionHTML(days, dayIdx, sIdx, opts = {}) {
    const s = days[dayIdx].ss[sIdx];
    const [start, end, name, teacher, cat, cap, booked, waitlist = [], wlCount = waitlist.length] = s;
    const left = Math.max(0, cap - booked), full = left === 0;
    const when = `${fmt(days[dayIdx].date)} at ${start}`;
    const spots = full ? `Full · ${wlCount} on waitlist` : left === 1 ? '1 spot left' : `${left} of ${cap} spots left`;
    const dots = Array.from({ length: cap }, (_, k) => `<i class="${k < booked ? 'is-taken' : ''}"></i>`).join('');
    const action = full
      ? waitBtn(wa(`Hi Poised! Please add me to the waitlist for ${name} (${teacher}) on ${when}.`))
      : book(wa(`Hi Poised! I'd like to book ${name} (${teacher}) on ${when}.`));
    let detail = '';
    if (full) {
      const nx = nextOpen(days, dayIdx, sIdx, name);
      const next = nx
        ? (() => {
            const [d, n] = nx, day = fmt(days[d].date), l = n[5] - n[6];
            return `<p>This session is full. Next available: ${day} · ${n[0]} — ${l === 1 ? '1 spot left' : `${l} of ${n[5]} spots left`}</p>
              <a class="sched__link" href="${wa(`Hi Poised! I'd like to book ${name} (${n[3]}) on ${day} at ${n[0]}.`)}"${ext(wa(''))}>
                <span class="sched__link-label">${roll(`Book ${day} via WhatsApp`)}</span>${arrow}
              </a>`;
          })()
        : '<p>This session is full. The week ahead is posted every weekend.</p>';
      detail = `<div class="sched__detail"><div class="sched__panel">
          <div class="sched__waitlist"><p class="sched__wl-label">Waitlist (${wlCount})</p>${waitlist.length ? `<span class="sched__wl-names">${waitlist.map((n, k) => `<span class="sched__wl-name">${k + 1}. ${esc(n)}</span>`).join('')}</span>` : ''}</div>
          <div class="sched__next">${next}</div>
        </div></div>`;
    }
    // on the Schedule page the class name opens the class guide (details.js)
    const nameHTML = opts.classLink
      ? `<button type="button" class="sched__name-btn" data-sc-class="${esc(name)}" data-sc-cat="${esc(cat.toLowerCase())}" aria-haspopup="dialog">${esc(name)}</button>`
      : esc(name);
    return `<article class="sched__session${full ? ' is-full' : ''}">
        <div class="sched__row">
          <p class="sched__time"><span class="sched__start">${start}</span>${end ? `<span class="sched__end">to ${end}</span>` : ''}</p>
          <div class="sched__class"><h3 class="sched__name">${nameHTML}</h3><p class="sched__meta">${[esc(teacher), end ? `${mins(start, end)} min` : '', opts.metaCat ? esc(cat) : ''].filter(Boolean).join(' · ')}</p></div>
          <div class="sched__cat"><span class="sched__chip">${cat}</span></div>
          <div class="sched__spots"><span class="sched__meter" aria-hidden="true">${dots}</span><span class="sched__spots-text${full || left === 1 ? ' is-low' : ''}">${spots}</span></div>
          <div class="sched__action">${action}</div>
        </div>${detail}
      </article>`;
  }

  window.PoisedSchedule = { WA_NUMBER, RELEASES, DAY, DAY_LONG, MONTH, parse, fmt, toMin, mins, rolling, esc, wa, isFull, sessionHTML };
})();
