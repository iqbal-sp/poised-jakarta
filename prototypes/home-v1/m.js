/* Poised — Home, MOBILE (m.html). Interactions for the phone layout (Figma "MOBILE · 390 — Home", 1432:1821).
   Kept light: native scrolling, CSS transitions, GSAP only for the FAQ heights. schedule.js runs the schedule as on
   desktop. Swipes: a horizontal drag of 30px or more on a carousel turns it; vertical drags still scroll the page. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = n => String(n).padStart(2, '0');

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

  // back to the desktop page if the window grows past tablet width (the desktop page sends phones + tablets here)
  matchMedia('(min-width: 1025px)').addEventListener('change', e => { if (e.matches) location.replace('./' + location.search + location.hash); });

  // a number from a CSS custom property (m.css sets phone values, the tablet block overrides them)
  const cssNum = (el, name, fb) => { const v = parseFloat(getComputedStyle(el).getPropertyValue(name)); return isNaN(v) ? fb : v; };
  const onResize = fn => { let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fn, 120); }); };

  /* a horizontal swipe on el → fn(+1 | -1). Taps still click; vertical drags scroll the page. */
  function swipe(el, fn) {
    let x0 = 0, y0 = 0, on = false;
    el.addEventListener('pointerdown', e => { on = true; x0 = e.clientX; y0 = e.clientY; el.dataset.swiped = ''; });
    el.addEventListener('pointerup', e => {
      if (!on) return; on = false;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      if (Math.abs(dx) > 30 && Math.abs(dx) > Math.abs(dy)) { el.dataset.swiped = '1'; fn(dx < 0 ? 1 : -1); }
    });
    el.addEventListener('pointercancel', () => { on = false; });
    // a swipe that ends on a link must not follow it
    el.addEventListener('click', e => { if (el.dataset.swiped) { e.preventDefault(); e.stopPropagation(); el.dataset.swiped = ''; } }, true);
  }

  /* ---------------- header: light over dark sections, menu ---------------- */
  const header = $('[data-m-header]');
  const darks = $$('[data-tone="dark"]');
  const tone = () => {
    const y = 34;
    header.classList.toggle('is-light', darks.some(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom >= y; }));
  };

  const menu = $('[data-m-menu]'), openBtn = $('[data-m-menu-open]');
  const setMenu = open => {
    menu.hidden = !open;
    openBtn.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('m-lock', open);
    header.classList.toggle('is-hidden', open);
    if (open) $('.m-menu__close', menu).focus(); else openBtn.focus({ preventScroll: true });
  };
  openBtn.addEventListener('click', () => setMenu(true));
  $$('[data-m-menu-close]', menu).forEach(b => b.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });
  $$('[data-m-top]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); }));
  // no studio number / pages yet → "#" links stay put
  document.addEventListener('click', e => { const a = e.target.closest('a[href="#"]'); if (a) e.preventDefault(); });

  /* ---------------- M01 · hero: the photo arc ---------------- */
  {
    const arc = $('[data-h-arc]'), items = $$('[data-h-photo]'), dotsEl = $('[data-h-dots]');
    const N = items.length;
    let R = 460, STEP = 16;                                          // phone: r 460, 16° apart (tablet: --arc-r / --arc-step)
    const measure = () => { R = cssNum(arc, '--arc-r', 460); STEP = cssNum(arc, '--arc-step', 16); };
    measure();
    let active = 2;                                                  // "You" in the middle, as on desktop
    const offOf = k => ((k - active) % N + N + Math.floor(N / 2)) % N - Math.floor(N / 2);   // −2 … 2
    const last = items.map(() => 0);
    const dots = items.map((_, k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', items[k].querySelector('a').getAttribute('aria-label'));
      b.addEventListener('click', () => go(k));
      dotsEl.append(b);
      return b;
    });
    function place(first) {
      items.forEach((li, k) => {
        const off = offOf(k), a = off * STEP * Math.PI / 180;
        const jump = !first && Math.abs(off - last[k]) > 2;          // wrapping round the back: no flight across the screen
        li.style.transition = first || jump ? 'none' : '';
        li.style.transform = `translate(${(R * Math.sin(a)).toFixed(1)}px, ${(R * (1 - Math.cos(a))).toFixed(1)}px)`;
        li.style.zIndex = 5 - Math.abs(off);
        li.querySelector('a').tabIndex = off === 0 ? 0 : -1;
        last[k] = off;
      });
      dots.forEach((d, k) => { d.classList.toggle('is-on', k === active); d.setAttribute('aria-selected', String(k === active)); });
    }
    const go = k => { active = (k + N) % N; place(); };
    place(true);
    onResize(() => { measure(); place(true); });
    swipe(arc, d => go(active + d));
    // tap a side photo → turn it to the middle; tap the middle one → that class
    items.forEach((li, k) => li.querySelector('a').addEventListener('click', e => {
      if (k !== active) { e.preventDefault(); go(k); return; }
      const ci = li.querySelector('a').dataset.classIndex;
      if (ci != null) document.dispatchEvent(new CustomEvent('m:class', { detail: +ci }));
    }));
  }

  /* ---------------- M02 · manifesto: lines light up as they pass the middle ---------------- */
  const man = (() => {
    const lines = $$('.m-man__line'), rail = $('.m-man__rail'), fill = $('[data-man-fill]'), count = $('[data-man-count]');
    const marks = lines.map(() => {
      const m = document.createElement('span'); m.className = 'm-man__mark'; m.innerHTML = '<img src="assets/marker-off.svg" alt="">';
      rail.append(m); return m;
    });
    // each marker sits on the middle of its line's first row; the rail runs from the first marker to the last
    const mid = i => lines[i].offsetTop + parseFloat(getComputedStyle(lines[i]).lineHeight) / 2;
    const layout = () => {
      marks.forEach((m, i) => { m.style.top = mid(i) + 'px'; });
      rail.style.setProperty('--rail-top', mid(0) + 'px');
      rail.style.setProperty('--rail-end', (rail.offsetHeight - mid(lines.length - 1)) + 'px');
    };
    let lit = -1;
    const update = () => {
      const edge = innerHeight * .62;
      let n = -1;
      lines.forEach((l, i) => { if (l.getBoundingClientRect().top < edge) n = i; });
      if (n === lit) return;
      lit = n;
      lines.forEach((l, i) => l.classList.toggle('is-on', i <= n));
      marks.forEach((m, i) => {
        m.classList.toggle('is-active', i === n);
        m.firstChild.src = i === n ? 'assets/marker-active.svg' : i < n ? 'assets/marker-on.svg' : 'assets/marker-off.svg';
      });
      fill.style.transform = `scaleY(${n < 0 ? 0 : Math.min(1, (mid(n) - mid(0)) / (fill.offsetHeight || 1)).toFixed(4)})`;
      count.textContent = pad(Math.max(1, n + 1));
    };
    layout();
    document.fonts && document.fonts.ready.then(() => { layout(); lit = -2; update(); });
    addEventListener('resize', layout);
    return update;
  })();

  /* ---------------- M03 · classes ---------------- */
  {
    const CLASSES = [
      { name: 'Barre',     img: 'assets/classes/card-barre.webp?v=2',     line: 'Ballet feels, gentle on the body, and super strong.' },
      { name: 'Pilates',   img: 'assets/classes/card-pilates.webp?v=2',   line: 'Focus on control, core, and breath—whether on the mat or reformer.' },
      { name: 'Yoga',      img: 'assets/classes/card-yoga.webp?v=2',      line: 'From laid-back Hatha to a chill evening flow into yin.' },
      { name: 'Movements', img: 'assets/classes/card-movements.webp',     line: 'Toning, belly dance, and ballet—movement that brings pure joy.' },
    ];
    const N = CLASSES.length;
    const main = $('[data-cls-main]'), next = $('[data-cls-thumb]'), next2 = $('[data-cls-thumb2]'), name = $('[data-cls-name]'), line = $('[data-cls-line]');
    const bar = $('[data-cls-bar]'), tabs = $$('[data-cls-go]');
    CLASSES.forEach(c => { const i = new Image(); i.src = c.img; });   // warm the cache: swaps don't flash
    let i = 0;
    function show(n, dir = 1) {
      i = (n + N) % N;
      const c = CLASSES[i], nx = CLASSES[(i + 1) % N], nx2 = CLASSES[(i + 2) % N];
      const swap = () => { main.src = c.img; next.src = nx.img; next2.src = nx2.img; name.textContent = c.name; line.textContent = c.line; };
      if (REDUCED || typeof gsap === 'undefined') swap();
      else gsap.timeline()
        .to([main, name, line], { autoAlpha: 0, x: -14 * dir, duration: .22, ease: 'power2.in' })
        .add(swap)
        .fromTo([main, name, line], { autoAlpha: 0, x: 14 * dir }, { autoAlpha: 1, x: 0, duration: .5, ease: 'power3.out', stagger: .04 });
      tabs.forEach((b, k) => { b.classList.toggle('is-on', k === i); b.setAttribute('aria-pressed', String(k === i)); });
      bar.style.transform = `translateX(${i * 100}%)`;            // the lit segment is a quarter of the bar
    }
    tabs.forEach((b, k) => { b.classList.toggle('is-on', k === 0); b.addEventListener('click', () => k !== i && show(k, k > i ? 1 : -1)); });
    $('[data-cls-prev]').addEventListener('click', () => show(i - 1, -1));
    $('button[data-cls-next]').addEventListener('click', () => show(i + 1, 1));
    $('[data-cls-track]').addEventListener('click', e => {         // tap the bar → that quarter's class
      const r = e.currentTarget.getBoundingClientRect(), k = Math.max(0, Math.min(N - 1, Math.floor((e.clientX - r.left) / r.width * N)));
      if (k !== i) show(k, k > i ? 1 : -1);
    });
    swipe($('[data-cls-stage]'), d => show(i + d, d));
    $('.m-cls__next').addEventListener('click', () => show(i + 1, 1));
    $('.m-cls__next--2').addEventListener('click', () => show(i + 2, 1));   // tablet: the one after next
    document.addEventListener('m:class', e => { if (e.detail !== i) show(e.detail, 1); });
  }

  /* ---------------- M04 · teachers ---------------- */
  {
    const T = [
      ['Windy', 'Barre · Barreless · Toning by Poised'],
      ['Miyane', 'Barreless · Barre-belles'],
      ['Amanda', 'Mat Pilates · Reformer Pilates'],
      ['Natalia', 'Mat Pilates · Reformer Pilates'],
      ['Tari', 'Mindful Vinyasa'],
      ['Nu', 'Gentle Flow Yoga'],
      ['Anne', 'Yin Yoga'],
      ['Stephanie', 'Yoga After Hours · Sunday Vinyasa Flow'],
      ['Nadiah', 'Toning by Poised'],
      ['Uul', 'Raks Sharki'],
      ['Karina', 'Mat Pilates · Reformer Pilates'],
    ];
    const NO_PHOTO = new Set(['Amanda']);
    const photo = n => NO_PHOTO.has(n) ? 'assets/teachers/teacher-placeholder-toned.webp' : `assets/teachers/${n.toLowerCase()}.webp?v=4`;
    const N = T.length, wrap = $('[data-tea-cards]');
    const cards = T.map(([n]) => {
      const c = document.createElement('div');
      c.className = 'm-tea__card';
      c.innerHTML = `<img src="${photo(n)}" alt="${n}" loading="lazy" draggable="false">`;
      wrap.append(c);
      return c;
    });
    const nameEl = $('[data-tea-name]'), clsEl = $('[data-tea-classes]'), cur = $('[data-tea-cur]'), bar = $('[data-tea-bar]');
    let a = 0;
    const last = cards.map(() => 0);
    const offOf = k => { let o = ((k - a) % N + N) % N; if (o > N / 2) o -= N; return o; };
    // the neighbours sit 14px clear of the halo and peek in at the screen edges (Figma M04); on a tablet the next
    // two show as well (--tea-* in m.css)
    const stage = $('[data-tea-stage]');
    let P = {};
    const measure = () => { P = { side: cssNum(stage, '--tea-side', 215), sy: cssNum(stage, '--tea-side-y', 34), ss: cssNum(stage, '--tea-side-s', .667),
      far: cssNum(stage, '--tea-far', 420), fy: cssNum(stage, '--tea-far-y', 120), fs: cssNum(stage, '--tea-far-s', .6), fo: cssNum(stage, '--tea-far-o', 0) }; };
    measure();
    const pose = o => o === 0 ? 'translate(0,0)'
      : Math.abs(o) === 1 ? `translate(${o * P.side}px,${P.sy}px) rotate(${o * 8}deg) scale(${P.ss})`
      : Math.abs(o) === 2 ? `translate(${Math.sign(o) * P.far}px,${P.fy}px) rotate(${Math.sign(o) * 16}deg) scale(${P.fs})`
      : `translate(${Math.sign(o) * (P.far + 300)}px,${P.fy + 120}px) rotate(${Math.sign(o) * 24}deg) scale(${P.fs})`;
    function place(first) {
      cards.forEach((c, k) => {
        const o = offOf(k), jump = !first && Math.abs(o - last[k]) > 2;
        c.style.transition = first || jump ? 'none' : '';
        c.style.transform = pose(o);
        c.style.opacity = o === 0 ? 1 : Math.abs(o) === 1 ? .6 : Math.abs(o) === 2 ? P.fo : 0;
        c.classList.toggle('is-active', o === 0); c.classList.toggle('is-side', Math.abs(o) === 1);
        last[k] = o;
      });
      nameEl.textContent = T[a][0]; clsEl.textContent = T[a][1];
      cur.textContent = pad(a + 1);
      bar.style.transform = `translateX(${a * 100}%)`;
    }
    const go = n => { a = (n + N) % N; place(); };
    place(true);
    onResize(() => { measure(); place(true); });
    $('[data-tea-prev]').addEventListener('click', () => go(a - 1));
    $('[data-tea-next]').addEventListener('click', () => go(a + 1));
    swipe($('[data-tea-stage]'), d => go(a + d));
    cards.forEach((c, k) => c.addEventListener('click', () => { const o = offOf(k); if (Math.abs(o) === 1) go(k); }));
  }

  /* ---------------- M05 · studio: the strip + its dots ---------------- */
  {
    const strip = $('[data-st-strip]'), dotsEl = $('[data-st-dots]'), photos = $$('li', strip);
    const dots = photos.map((li, k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-label', li.querySelector('img').alt);
      b.addEventListener('click', () => strip.scrollTo({ left: li.offsetLeft - 9, behavior: REDUCED ? 'auto' : 'smooth' }));
      dotsEl.append(b); return b;
    });
    const sync = () => {
      const max = strip.scrollWidth - strip.clientWidth;
      const k = strip.scrollLeft >= max - 4 ? photos.length - 1 : Math.round(strip.scrollLeft / (photos[1].offsetLeft - photos[0].offsetLeft));
      dots.forEach((d, j) => { d.classList.toggle('is-on', j === k); d.setAttribute('aria-selected', String(j === k)); });
    };
    strip.addEventListener('scroll', sync, { passive: true });
    sync();
  }

  /* ---------------- M06 · schedule: "View detail" → the class drawer ----------------
     schedule.js (shared with desktop) renders the sessions; here each one gets a "View detail" button, and the drawer
     is filled from that session (time, teacher · duration, category, spots, waitlist, booking link) plus the class
     description + photo below. Descriptions: "Poised Classes and Teachers.docx", condensed (as the old Classes section). */
  {
    const EXPRESS = 'Short on time? 45-minute lunchtime classes, Monday through Friday, to help you move, reset and get back to your day energized.';
    const C = (img, desc) => ({ img: `assets/ch4/${img}`, desc });
    const INFO = {
      'Poised Barre': C('poised-barre.webp', 'A low-impact blend of ballet, Pilates, yoga and strength training that builds posture, balance and flexibility — open to all fitness levels.'),
      'Poised Barre Resistance': C('poised-barre-resistance.jpg', 'A barre class with resistance bands woven into the practice to bring an extra challenge to your legs, hips and core.'),
      'Poised Barre on the Ball': C('poised-barre-on-the-ball.jpg', 'A barre class that uses a small Pilates ball to bring a playful challenge to your workout, from the legs and hips to the core.'),
      'Poised the Upper Edit': C('poised-the-upper-edit.jpg', 'A barre or barreless class focusing on strengthening the upper body, with movements adapted to different fitness levels.'),
      'Poised the Lower Edit': C('poised-the-lower-edit.jpg', 'A barre or barreless class focusing on strengthening the lower body — legs and hips — adapted to different fitness levels.'),
      'Poised Barre Unwind': C('poised-barre-unwind.jpg', 'A softer barre session of graceful movement and gentle stretches — move, lengthen and release without the intensity of a barre burn.'),
      'Barreless': C('barreless.jpg', 'Barre precision on the centre floor, using light weights and slow, deliberate tension to build core stability, mobility and alignment.'),
      'Barre-belles': C('barre-belles.jpg', 'Barre mechanics meet heavier dumbbells and kettlebells, building functional strength, power and lasting joint resilience.'),
      'Poised Mat Pilates': C('poised-mat-pilates.jpg', 'A floor-based practice using your body weight, with controlled, joint-friendly movements for core strength, flexibility and balance.'),
      'Poised Reformer Pilates': C('poised-reformer-pilates.webp', 'Full-body strength, stability and flexibility on Merrithew reformers — private or small-group sessions of up to three people.'),
      'Hatha Yoga': C('hatha-yoga.jpg', 'A slower-paced practice that holds each posture for several slow breaths, focusing on alignment and a calm body and mind.'),
      'Vinyasa Flow': C('vinyasa-flow.jpg', 'A dynamic, flowing style that links postures together with rhythmic breathing, moving smoothly from one pose to the next.'),
      'Gentle Flow Yoga': C('gentle-flow.jpg', 'A gentle, graceful flow of yoga poses focused on flexibility and body awareness, bringing a little balance to busy days in Jakarta.'),
      'Mindful Vinyasa Flow': C('mindful-vinyasa.webp', 'An accessible, alignment-focused vinyasa with detailed cues and hands-on support, meeting you exactly where you are.'),
      'Sunday Vinyasa Flow': C('sunday-vinyasa-flow.jpg', 'A gently paced class blending movement, breath and energy with a refreshing playlist, leaving you feeling refreshed.'),
      'Yoga After Hours': C('yoga-after-hours.jpg', 'An evening practice moving from energizing vinyasa into calming yin — build warmth and strength, then unwind at the end of the day.'),
      'Yin Yoga': C('yin-yoga.jpg', 'Description coming soon.'),
      'Toning by Poised': C('toning-by-poised.jpg', 'A Poised signature full-body conditioning class combining bodyweight strength, dynamic cardio and rhythmic, functional movement.'),
      'Raks Sharki': C('raks-sharki.webp', 'Traditional Middle Eastern dance as feminine fitness, isolating the hips, pelvis, chest and arms for core stability and rhythm.'),
      'Ballet Fitness': C('ballet-fitness.jpg', 'A low-impact class combining classical ballet foundations with strength and flexibility. No prior dance experience needed.'),
      'Express Barre the Upper Edit': C('poised-the-upper-edit.jpg', EXPRESS),
      'Express Barre the Lower Edit': C('poised-the-lower-edit.jpg', EXPRESS),
      'Express Barre on the Ball': C('poised-barre-on-the-ball.jpg', EXPRESS),
      'Express Gentle Flow Yoga': C('gentle-flow.jpg', EXPRESS),
    };
    const CAT_IMG = { Barre: 'assets/classes/card-barre.webp?v=2', Pilates: 'assets/classes/card-pilates.webp?v=2', Yoga: 'assets/classes/card-yoga.webp?v=2',
      Movements: 'assets/classes/card-movements.webp', Express: 'assets/classes/card-barre.webp?v=2' };
    const info = name => INFO[name] || INFO[name.replace(/^Poised /, '')] || INFO['Poised ' + name] || null;

    const list = $('[data-sc-list]'), dw = $('[data-sd]'), sheet = $('[data-sd-sheet]');
    const f = k => $(`[data-sd-${k}]`, dw);
    let opener = null;

    function fill(ses) {
      const t = sel => (ses.querySelector(sel) || {}).textContent || '';
      const name = t('.sched__name'), start = t('.sched__start'), end = t('.sched__end').replace(/^to\s*/, '');
      const [teacher = '', dur = ''] = t('.sched__meta').split(' · ');
      const cat = t('.sched__chip');
      const day = ($('.sched__day[aria-selected="true"]') || { getAttribute: () => '' }).getAttribute('aria-label').replace(/\s*\(today\)/, '');
      const ci = info(name);
      f('img').src = ci ? ci.img : (CAT_IMG[cat] || CAT_IMG.Barre);
      f('when').textContent = `${day} · ${start} – ${end}`;
      f('name').textContent = name;
      f('desc').textContent = ci ? ci.desc : '';
      f('teacher').textContent = teacher; f('dur').textContent = dur; f('cat').textContent = cat;
      f('meter').innerHTML = (ses.querySelector('.sched__meter') || { innerHTML: '' }).innerHTML;
      const sp = ses.querySelector('.sched__spots-text');
      f('spots').textContent = sp ? sp.textContent : '';
      f('spots').classList.toggle('is-low', !!sp && sp.classList.contains('is-low'));
      f('wait').innerHTML = (ses.querySelector('.sched__detail') || { innerHTML: '' }).innerHTML;
      const act = ses.querySelector('.sched__book, .sched__btn');
      f('foot').innerHTML = '';
      if (act) {                                                     // the drawer has room: the full "Book via WhatsApp"
        const c = act.cloneNode(true);
        if (c.classList.contains('sched__book')) label(c, 'Book via WhatsApp');
        f('foot').append(c);
      }
    }
    function open(ses, btn) {
      fill(ses); opener = btn;
      dw.hidden = false; dw.style.removeProperty('--drag');
      document.documentElement.classList.add('m-lock'); header.classList.add('is-hidden');
      $('.m-sd__scroll', dw).scrollTop = 0;
      requestAnimationFrame(() => requestAnimationFrame(() => dw.classList.add('is-open')));
      $('.m-sd__close', dw).focus({ preventScroll: true });
    }
    function close() {
      if (dw.hidden) return;
      dw.classList.remove('is-open', 'is-dragging'); dw.style.removeProperty('--drag');
      document.documentElement.classList.remove('m-lock'); header.classList.remove('is-hidden');
      setTimeout(() => { if (!dw.classList.contains('is-open')) dw.hidden = true; }, REDUCED ? 0 : 450);
      if (opener) opener.focus({ preventScroll: true });
    }
    $$('[data-sd-close]', dw).forEach(b => b.addEventListener('click', close));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dw.hidden) close(); });
    // drag the handle down to close
    const grab = $('[data-sd-grab]', dw);
    let y0 = null;
    grab.addEventListener('pointerdown', e => { y0 = e.clientY; dw.classList.add('is-dragging'); grab.setPointerCapture(e.pointerId); });
    grab.addEventListener('pointermove', e => { if (y0 != null) dw.style.setProperty('--drag', Math.max(0, e.clientY - y0) + 'px'); });
    const drop = e => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; dw.classList.remove('is-dragging');
      if (dy > 80) close(); else dw.style.removeProperty('--drag'); };
    grab.addEventListener('pointerup', drop); grab.addEventListener('pointercancel', drop);

    // a glazed pill's label (the .roll keeps its hover copy in data-text)
    const label = (btn, text) => { const r = btn.querySelector('.roll'); if (r) { r.textContent = text; r.dataset.text = text; } };
    // every session (re-rendered on each day change) gets its "View detail" button, first in the action row,
    // and the card's booking pill is shortened to "Book now" (it still opens WhatsApp)
    const enhance = () => $$('.sched__session', list).forEach(ses => {
      const act = ses.querySelector('.sched__action');
      if (!act || act.querySelector('.m-sd-open')) return;
      const bk = act.querySelector('.sched__book');
      if (bk) { label(bk, 'Book now'); bk.setAttribute('aria-label', 'Book now via WhatsApp'); }
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'm-sd-open';
      b.setAttribute('aria-label', `View detail — ${(ses.querySelector('.sched__name') || {}).textContent || 'class'}`);
      b.textContent = 'View detail';
      b.addEventListener('click', () => open(ses, b));
      act.prepend(b);
    });
    enhance();
    new MutationObserver(enhance).observe(list, { childList: true });
  }

  /* ---------------- M07 · pricing: the ticket deck ---------------- */
  {
    const DATA = {   // prices and validity are DUMMY (as on desktop, pricing.js) until the studio's packages arrive
      packs: [
        { kind: 'Class pack', no: 'No. 01', name: 'Single class', price: '000.000', valid: 'Valid 7 days (dummy)', items: ['1 group class', 'Any category', 'Book via WhatsApp'] },
        { kind: 'Class pack', no: 'No. 02', name: '5-class pack', price: '000.000', valid: 'Valid 30 days (dummy)', items: ['5 group classes', 'Any category', 'Book via WhatsApp'] },
        { kind: 'Class pack', no: 'No. 03', name: '10-class pack', price: '000.000', valid: 'Valid 60 days (dummy)', items: ['10 group classes', 'Any category', 'Book via WhatsApp'] },
      ],
      memberships: [
        { kind: 'Membership', no: 'No. 01', name: '1-month', price: '000.000', valid: 'Valid 30 days (dummy)', items: ['Group classes (dummy)', 'Any category', 'Book via WhatsApp'] },
        { kind: 'Membership', no: 'No. 02', name: '3-month', price: '000.000', valid: 'Valid 90 days (dummy)', items: ['Group classes (dummy)', 'Any category', 'Book via WhatsApp'] },
        { kind: 'Membership', no: 'No. 03', name: '6-month', price: '000.000', valid: 'Valid 180 days (dummy)', items: ['Group classes (dummy)', 'Any category', 'Book via WhatsApp'] },
      ],
    };
    const deck = $('[data-pr-deck]'), dotsEl = $('[data-pr-dots]'), tabs = $$('[data-pr-tab]');
    const card = c => `<article class="pr-card"><div class="pr-card__paper">
        <img class="pr-card__ticket" src="assets/pricing/ticket.svg?v=2" alt="" aria-hidden="true" draggable="false">
        <div class="pr-card__top"><span class="pr-card__kind">${c.kind}</span><span class="pr-card__no">${c.no}</span></div>
        <h3 class="pr-card__name">${c.name}</h3>
        <p class="pr-card__price"><span class="pr-card__cur">IDR</span><span class="pr-card__amt">${c.price}</span></p>
        <p class="pr-card__valid">${c.valid}</p>
        <i class="pr-card__rule" aria-hidden="true"></i>
        <ul class="pr-card__list">${c.items.map(t => `<li>${t}</li>`).join('')}</ul>
        <span class="pr-card__spacer"></span>
        <div class="pr-card__stub">
          <a class="cta cta--glaze pr-card__cta" href="#"><span class="cta__sheen" aria-hidden="true"></span>
            <span class="cta__inner"><span class="cta__label"><span class="roll" data-text="Buy via WhatsApp">Buy via WhatsApp</span></span></span></a>
          <img class="pr-card__barcode" src="assets/pricing/barcode.svg" alt="" aria-hidden="true" draggable="false">
        </div></div></article>`;
    // the dots are buttons: tap one → that ticket comes to the front
    const dots = [0, 1, 2].map(k => {
      const d = document.createElement('button');
      d.type = 'button'; d.setAttribute('role', 'tab'); d.setAttribute('aria-label', `Ticket ${k + 1}`);
      d.addEventListener('click', () => { front = k; place(); });
      dotsEl.append(d); return d;
    });
    let cards = [], front = 1;                                       // the 5-class pack in front, as in the Figma deck
    function place() {
      cards.forEach((c, k) => {
        const pos = (k - front + 3) % 3;
        c.dataset.pos = pos;
        c.setAttribute('aria-hidden', String(pos !== 0));
        c.querySelector('a').tabIndex = pos === 0 ? 0 : -1;
      });
      dots.forEach((d, k) => { d.classList.toggle('is-on', k === front); d.setAttribute('aria-selected', String(k === front)); });
    }
    function fill(set) { deck.innerHTML = DATA[set].map(card).join(''); cards = $$('.pr-card', deck); front = 1; place(); }
    fill('packs');
    swipe(deck, d => { front = (front + d + 3) % 3; place(); });
    deck.addEventListener('click', e => { const c = e.target.closest('.pr-card'); if (c && c.dataset.pos !== '0') { front = cards.indexOf(c); place(); } });
    tabs.forEach(t => t.addEventListener('click', () => {
      if (t.getAttribute('aria-selected') === 'true') return;
      tabs.forEach(x => x.setAttribute('aria-selected', String(x === t)));
      if (REDUCED || typeof gsap === 'undefined') return fill(t.dataset.prTab);
      gsap.to(deck, { autoAlpha: 0, y: 12, duration: .25, ease: 'power2.in', onComplete: () => {
        fill(t.dataset.prTab);
        gsap.to(deck, { autoAlpha: 1, y: 0, duration: .5, ease: 'power3.out' });
      } });
    }));
  }

  /* ---------------- M08 · FAQ: one open at a time ---------------- */
  {
    const items = $$('.m-faq__item');
    const set = (it, open) => {
      const q = $('.m-faq__q', it), a = $('.m-faq__a', it);
      it.classList.toggle('is-open', open); q.setAttribute('aria-expanded', String(open));
      if (REDUCED || typeof gsap === 'undefined') { a.hidden = !open; return; }
      if (open) { a.hidden = false; gsap.fromTo(a, { height: 0 }, { height: 'auto', duration: .45, ease: 'power3.out' }); }
      else gsap.to(a, { height: 0, duration: .35, ease: 'power3.inOut', onComplete: () => { a.hidden = true; gsap.set(a, { clearProps: 'height' }); } });
    };
    items.forEach(it => $('.m-faq__q', it).addEventListener('click', () => {
      const open = !it.classList.contains('is-open');
      items.forEach(o => { if (o !== it && o.classList.contains('is-open')) set(o, false); });
      set(it, open);
    }));
  }

  /* ---------------- M10 · visit: the map window, pins, routes ---------------- */
  {
    const win = $('.m-vs__size');
    const S = cssNum(win, '--map-s', .8);                           // the map's scale in the window (phone .8, tablet 1)
    // open on the walk from the MRT to the tower (map point 790 / 372)
    const centre = () => { win.scrollLeft = 790 * S - win.clientWidth / 2; win.scrollTop = 372 * S - win.clientHeight / 2; };
    centre();
    const cardsBy = Object.fromEntries($$('[data-vs-card]').map(c => [c.dataset.vsCard, c]));
    $$('[data-vs-pin]').forEach(p => $('.vs-pin__badge', p).addEventListener('click', e => {
      e.preventDefault();
      const c = cardsBy[p.dataset.vsPin], on = !c.classList.contains('is-on');
      Object.values(cardsBy).forEach(x => x.classList.remove('is-on'));
      c.classList.toggle('is-on', on);
      if (!on) return;
      // bring the opened card into the window (the cards sit beside their pins, often off to one side)
      const w = win.getBoundingClientRect(), r = c.getBoundingClientRect();
      const dx = r.left < w.left + 12 ? r.left - w.left - 12 : r.right > w.right - 12 ? r.right - w.right + 12 : 0;
      const dy = r.top < w.top + 12 ? r.top - w.top - 12 : r.bottom > w.bottom - 12 ? r.bottom - w.bottom + 12 : 0;
      if (dx || dy) win.scrollBy({ left: dx, top: dy, behavior: REDUCED ? 'auto' : 'smooth' });
    }));
    $('.m-vs__map').addEventListener('click', e => {             // tap the map elsewhere → close the card
      if (!e.target.closest('.vs-pin,.vs-card')) Object.values(cardsBy).forEach(x => x.classList.remove('is-on'));
    });
    const chips = $$('[data-vs-chip]'), ind = $('[data-vs-seg-ind]');
    chips.forEach(ch => ch.addEventListener('click', () => {
      const r = ch.dataset.vsChip;
      chips.forEach(x => { x.classList.toggle('is-active', x === ch); x.setAttribute('aria-pressed', String(x === ch)); });
      ind.style.transform = r === 'car' ? 'translateX(100%)' : '';
      $$('[data-vs-route]').forEach(g => g.classList.toggle('is-active', g.dataset.vsRoute === r));
      $$('[data-vs-how]').forEach(l => l.classList.toggle('is-on', l.dataset.vsHow === r));
    }));
    ind.style.transition = 'transform .5s cubic-bezier(.16,1,.3,1)';
  }

  /* ---------------- scroll ---------------- */
  let tick = false;
  const onScroll = () => { if (tick) return; tick = true; requestAnimationFrame(() => { tick = false; tone(); man(); }); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  tone(); man();
})();
