/* Poised — Schedule page (schedule.html · Figma 02 Schedule /schedule hi-fi A "Week agenda", 1572:2286)
   main.js is written for the Home page, so — as contact.js — this file carries the shared pieces the page needs
   (smooth scroll, the canvas fit, the sticky Menu's tone, the menu panel, the glazed pill's sheen) plus the schedule:
   - the released days (schedule-data.js, the same data + rows as the Home's Ch7), one block per day with its header;
   - filters: class type chips (an oxblood glaze tile glides to the chosen one) + a teacher select; both are kept in the
     URL (?class=barre&teacher=windy) so other pages can link to a filtered view;
   - the class name opens the class guide (details.js); "Booking policies" opens the policies drawer;
   - the filter bar stays under the Menu while the list scrolls, and each day's header stays under the bar while its
     day passes (the canvas is scaled, so CSS sticky can't do it: ScrollTrigger moves them);
   Motion (quick: this is content people read): the title rises out of its mask, the intro / bar fade up, then the day
   headers and rows rise as they come into view and the spots meters fill dot by dot. A filter change lifts the old
   rows out and fades the new ones up. Reduced motion: no movement. */
gsap.registerPlugin(ScrollTrigger);

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

/* ---- smooth scroll: Lenis on GSAP's ticker (as main.js); visit.js and footer.js pick it up ---- */
const lenis = (REDUCED || typeof Lenis === 'undefined') ? null : new Lenis({ lerp: 0.06, wheelMultiplier: 0.9 });
window.poisedLenis = lenis;
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ---- fit the 1440 design canvases to the viewport (--s), the header + menu panel like the hero (--hs, --ms) ---- */
const sp = document.querySelector('[data-sp]');
const vwLabel = document.querySelector('[data-vw]');
let lastW = 0, lastH = 0, refreshTimer;
function fit(force) {
  const w = root.clientWidth, h = innerHeight;
  if (vwLabel) vwLabel.textContent = w;
  if (!force && w === lastW && h === lastH) return;
  lastW = w; lastH = h;
  const hs = Math.min(w / 1440, h / 847);
  root.style.setProperty('--s', (w / 1440).toFixed(5));
  root.style.setProperty('--hs', hs.toFixed(5));
  const mh = parseFloat(root.style.getPropertyValue('--mh')) || 735;
  root.style.setProperty('--ms', Math.min(hs, (h - 80 * hs) / mh).toFixed(5));
  measure();
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { ScrollTrigger.refresh(); lenis && lenis.resize(); }, 150);
}
// the schedule canvas has no fixed height: the section takes its content's height (design px × --s)
function measure() { if (sp) root.style.setProperty('--sp-h', sp.offsetHeight + 'px'); }
fit();
new ResizeObserver(() => fit()).observe(root);
if (sp) new ResizeObserver(() => { measure(); clearTimeout(refreshTimer); refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 150); }).observe(sp);   // filtering changes the list's height
addEventListener('resize', () => fit());
document.fonts.ready.then(() => fit(true));

/* ---- sticky Menu: ink on light sections, light over data-nav-tone="dark" (the footer slab) — as main.js ---- */
(() => {
  const head = document.querySelector('.header');
  const btn = head && head.querySelector('.menu');
  if (!btn) return;
  let light = null, queued = false;
  const check = () => {
    queued = false;
    const r = btn.getBoundingClientRect();
    let sec = null;
    for (const el of document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)) {
      if (head.contains(el)) continue;
      sec = el.closest('[data-nav-tone], .sec');
      if (sec) break;
    }
    const l = !!sec && sec.dataset.navTone === 'dark';
    if (l !== light) { light = l; head.classList.toggle('is-light', l); }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  check();
})();

/* ---- menu panel (Figma 1220:2259) — the same open / close as main.js 4; its links lead back to the Home ---- */
(() => {
  const panel = document.querySelector('[data-menu]');
  const openBtn = document.querySelector('[data-menu-open]');
  if (!panel || !openBtn) return;
  const card = panel.querySelector('[data-menu-card]');
  const items = panel.querySelectorAll('[data-menu-item]');
  let isOpen = false, tl = null;
  gsap.set(items, { autoAlpha: 0, y: 14 });

  function buildTimeline() {
    const k = parseFloat(root.style.getPropertyValue('--hs')) || 1;
    const mh = card.querySelector('.menu-panel__inner').offsetHeight;
    root.style.setProperty('--mh', mh + 'px');
    root.style.setProperty('--ms', Math.min(k, (innerHeight - 80 * k) / mh).toFixed(5));
    const w = card.offsetWidth, h = card.offsetHeight;
    const bw = Math.min(w, 104 * k), bh = 2;
    const r = 12 * (parseFloat(root.style.getPropertyValue('--ms')) || 1);
    const from = `inset(0px 0px ${(h - bh).toFixed(1)}px ${(w - bw).toFixed(1)}px round 0px)`;
    const to = `inset(0px 0px 0px 0px round ${r.toFixed(2)}px)`;
    if (tl) tl.kill();
    tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
      .fromTo(card, { clipPath: from }, { clipPath: to, duration: REDUCED ? .01 : 1.3, ease: 'power3.inOut' }, 0)
      .fromTo(card, { opacity: 0 }, { opacity: 1, duration: REDUCED ? .01 : .35, ease: 'power1.out' }, 0)
      .fromTo(items, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: REDUCED ? .01 : .6, stagger: REDUCED ? 0 : .035 }, REDUCED ? 0 : .55)
      .fromTo(openBtn, { autoAlpha: 1 }, { autoAlpha: 0, duration: .3, ease: 'power1.out' }, 0);
  }
  function open() {
    if (isOpen) return;
    isOpen = true;
    panel.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    lenis && lenis.stop();
    buildTimeline();
    tl.timeScale(1).play();
    panel.querySelector('.menu-close').focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    openBtn.setAttribute('aria-expanded', 'false');
    tl.timeScale(1.6).reverse();
    tl.eventCallback('onReverseComplete', () => {
      panel.hidden = true;
      lenis && lenis.start();
      openBtn.focus({ preventScroll: true });
      tl.eventCallback('onReverseComplete', null);
    });
  }
  openBtn.addEventListener('click', open);
  panel.querySelectorAll('[data-menu-close]').forEach(el => el.addEventListener('click', close));
  // "Schedule" is this page: just close the panel
  panel.querySelectorAll('[aria-current="page"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); close(); }));
  addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      const f = [...card.querySelectorAll('a[href], button')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
})();

/* ---- glazed pill: a soft reflection glides after the cursor (main.js 1d) ---- */
document.querySelectorAll('.cta--glaze').forEach(cta => {
  const W = () => cta.offsetWidth, H = () => cta.offsetHeight;
  const cur = { x: W() * .5, y: H() * .3 }, tgt = { ...cur };
  let raf = 0, last = 0;
  const apply = () => { cta.style.setProperty('--gx', cur.x.toFixed(2) + 'px'); cta.style.setProperty('--gy', cur.y.toFixed(2) + 'px'); };
  const tick = now => {
    const dt = Math.min(.05, (now - (last || now)) / 1000 || .016); last = now;
    const a = REDUCED ? 1 : 1 - Math.exp(-dt / .22);
    cur.x += (tgt.x - cur.x) * a; cur.y += (tgt.y - cur.y) * a;
    apply();
    raf = Math.abs(tgt.x - cur.x) + Math.abs(tgt.y - cur.y) > .1 ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  };
  const aim = e => {
    const r = cta.getBoundingClientRect(), k = r.width / W() || 1;
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    tgt.x = Math.max(14, Math.min(W() - 14, x));
    tgt.y = H() * .28 + (y - H() * .5) * .25;
    if (!raf) raf = requestAnimationFrame(tick);
  };
  cta.addEventListener('pointerenter', e => { aim(e); cur.x = tgt.x; cur.y = tgt.y; apply(); });
  cta.addEventListener('pointermove', aim);
  apply();
});

/* ---- the schedule ---- */
(() => {
  const S = window.PoisedSchedule;
  if (!sp || !S) return;
  const $ = s => sp.querySelector(s), $$ = (s, r = sp) => [...r.querySelectorAll(s)];
  const s = () => parseFloat(root.style.getPropertyValue('--s')) || 1;
  const daysEl = $('[data-sp-days]'), bar = $('[data-sp-bar]'), barIn = bar.querySelector('.sp__bar-in');
  const catsEl = $('[data-sp-cats]'), catInd = $('[data-sp-cat-ind]');
  const sel = $('[data-sp-teacher]'), selValue = $('[data-sp-teacher-value]');

  const R = S.rolling(), DAYS = R.days;
  if (DAYS.length) { $('[data-sp-week-label]').textContent = R.label; $('[data-sp-range]').textContent = R.range; }
  else $('.sp__week').style.display = 'none';

  /* filters: class types as the Home's chips, teachers who teach in the released days */
  const CATS = [['all', 'All classes'], ['barre', 'Barre'], ['pilates', 'Pilates'], ['yoga', 'Yoga'], ['movements', 'Movements'], ['express', 'Express']];
  const TEACHERS = [...new Set(DAYS.flatMap(d => d.ss.map(x => x[3])))].sort((a, b) => a.localeCompare(b));
  const q = new URLSearchParams(location.search);
  const state = {
    cat: CATS.some(([k]) => k === (q.get('class') || '').toLowerCase()) ? q.get('class').toLowerCase() : 'all',
    teacher: TEACHERS.find(t => t.toLowerCase() === (q.get('teacher') || '').toLowerCase()) || '',
  };
  const chips = CATS.map(([k, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sp__cat'; b.dataset.cat = k; b.textContent = label;
    b.setAttribute('role', 'radio');
    catsEl.append(b);
    return b;
  });
  sel.innerHTML = '<option value="">All teachers</option>' + TEACHERS.map(t => `<option value="${S.esc(t)}">${S.esc(t)}</option>`).join('');

  const placeInd = animate => {
    const c = chips.find(b => b.dataset.cat === state.cat) || chips[0];
    const v = { x: c.offsetLeft, y: c.offsetTop, width: c.offsetWidth, height: c.offsetHeight };
    if (animate && !REDUCED) gsap.to(catInd, { ...v, duration: .6, ease: 'expo.out', overwrite: true });
    else gsap.set(catInd, v);
  };
  const syncControls = () => {
    chips.forEach(b => { const on = b.dataset.cat === state.cat; b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; });
    sel.value = state.teacher;
    selValue.textContent = state.teacher || 'All teachers';
  };
  const syncURL = () => {
    const u = new URLSearchParams(location.search);
    state.cat === 'all' ? u.delete('class') : u.set('class', state.cat);
    state.teacher ? u.set('teacher', state.teacher.toLowerCase()) : u.delete('teacher');
    const qs = u.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
  };

  /* the days, filtered */
  const match = x => (state.cat === 'all' || x[4].toLowerCase() === state.cat) && (!state.teacher || x[3] === state.teacher);
  const dateText = d => (+d.date === +R.today ? 'Today · ' : '') + `${d.date.getDate()} ${S.MONTH[d.date.getMonth()]}`;
  function daysHTML() {
    const out = DAYS.map((d, i) => {
      const rows = d.ss.map((x, k) => match(x) ? S.sessionHTML(DAYS, i, k, { classLink: true }) : '').join('');
      if (!rows) return '';
      const n = d.ss.filter(match).length;
      return `<section class="sp__day" aria-labelledby="sp-day-${i}">
          <header class="sp__day-head">
            <h2 class="sp__day-title" id="sp-day-${i}"><span class="sp__day-name">${S.DAY_LONG[d.date.getDay()]}</span><span class="sp__day-date">${dateText(d)}</span></h2>
            <p class="sp__day-count">${n} ${n === 1 ? 'class' : 'classes'}</p>
          </header>
          <div class="sp__list">${rows}</div>
        </section>`;
    }).join('');
    if (out) return out;
    if (!DAYS.length) return '<p class="sp__empty">The week ahead is posted every weekend.</p>';
    return `<div class="sp__empty"><p>No classes match this filter in the released days. The week ahead is posted every weekend.</p>
        <button type="button" class="sched__link sp__reset" data-sp-reset><span class="sched__link-label"><span class="roll" data-text="Show all classes">Show all classes</span></span>${'<span class="sched__arrow" aria-hidden="true"><span class="arw"></span></span>'}</button></div>`;
  }

  /* the bar stays under the Menu, each day header under the bar (design px; the canvas is scaled by --s) */
  const TOP = 84;                                                  // clear of the Menu button (40px + 24px + air)
  let headTriggers = [];
  const barST = ScrollTrigger.create({
    trigger: bar, start: () => `top top+=${TOP * s()}`,
    endTrigger: daysEl, end: () => `bottom top+=${(TOP + barIn.offsetHeight + 120) * s()}`,
    onRefresh: self => moveBar(self), onUpdate: self => moveBar(self),
  });
  function moveBar(self) {
    gsap.set(barIn, { y: (self.end - self.start) * self.progress / s() });
    bar.classList.toggle('is-stuck', self.progress > 0 && self.progress < 1);
  }
  function stickHeads() {
    headTriggers.forEach(t => t.kill());
    headTriggers = $$('.sp__day', daysEl).map(day => {
      const head = day.querySelector('.sp__day-head');
      const set = self => gsap.set(head, { y: (self.end - self.start) * self.progress / s() });
      return ScrollTrigger.create({
        trigger: day, start: () => `top top+=${(TOP + barIn.offsetHeight) * s()}`,
        end: () => `bottom top+=${(TOP + barIn.offsetHeight + head.offsetHeight) * s()}`,
        onRefresh: set, onUpdate: set,
      });
    });
  }

  const meters = r => $$('.sched__meter i.is-taken', r);
  let busy = null;
  function render(animate) {
    syncControls();
    if (!animate || REDUCED) { daysEl.innerHTML = daysHTML(); stickHeads(); measure(); ScrollTrigger.refresh(); return; }
    if (busy) busy.kill();
    const old = $$('.sp__day, .sp__empty', daysEl);
    busy = gsap.timeline()
      .to(old, { autoAlpha: 0, y: -10, duration: .22, stagger: .03, ease: 'power2.in' })
      .add(() => {
        daysEl.innerHTML = daysHTML();
        stickHeads(); measure(); ScrollTrigger.refresh();
        const items = $$('.sp__day-title, .sp__day-count, .sched__session, .sp__empty', daysEl);   // not the head itself: it carries the sticky y
        gsap.fromTo(items, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: .55, stagger: { each: .04, amount: .6 }, ease: 'power3.out' });
        gsap.fromTo(meters(daysEl), { scale: 0 }, { scale: 1, duration: .45, stagger: { each: .02, amount: .8 }, ease: 'back.out(2.2)', delay: .15 });
      });
  }
  // keep the list in view when it gets shorter: if the bar was stuck, bring the top of the list back under it
  function toListTop() {
    if (!bar.classList.contains('is-stuck')) return;
    const y = barST.start + 1;
    lenis ? lenis.scrollTo(y, { duration: .8 }) : scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
  }

  chips.forEach(b => b.addEventListener('click', () => {
    if (state.cat === b.dataset.cat) return;
    state.cat = b.dataset.cat; placeInd(true); syncURL(); toListTop(); render(true);
  }));
  catsEl.addEventListener('keydown', e => {                          // ← → between chips (radio group)
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const i = (chips.findIndex(b => b.dataset.cat === state.cat) + d + chips.length) % chips.length;
    chips[i].click(); chips[i].focus();
  });
  sel.addEventListener('change', () => { state.teacher = sel.value; syncURL(); toListTop(); render(true); });

  daysEl.addEventListener('click', e => {
    const reset = e.target.closest('[data-sp-reset]');
    if (reset) { state.cat = 'all'; state.teacher = ''; placeInd(true); syncURL(); render(true); return; }
    const name = e.target.closest('[data-sc-class]');
    if (name && window.PoisedDetails) {                              // the class guide at that class (Express → its tab)
      const raw = name.dataset.scClass, c = PoisedDetails.classFor(raw);
      PoisedDetails.openClass(c && c.id ? c.id : /^express/i.test(raw) ? 'express' : name.dataset.scCat || 'barre', name);
    }
  });
  // glazed booking pills are rendered here, so their sheen is driven by the list (as schedule.js)
  daysEl.addEventListener('pointermove', e => {
    const b = e.target.closest('.sched__book');
    if (!b) return;
    const r = b.getBoundingClientRect(), k = r.width / b.offsetWidth || 1;
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k, H = b.offsetHeight;
    b.style.setProperty('--gx', Math.max(14, Math.min(b.offsetWidth - 14, x)).toFixed(1) + 'px');
    b.style.setProperty('--gy', (H * .28 + (y - H * .5) * .25).toFixed(1) + 'px');
  });

  render(false);
  placeInd(false);
  document.fonts.ready.then(() => { placeInd(false); measure(); ScrollTrigger.refresh(); });
  new ResizeObserver(() => placeInd(false)).observe(catsEl);

  if (REDUCED) return;
  /* arriving: title out of its mask, intro + bar, then the days as they come into view */
  const title = $('.sp__line > span'), parts = $$('[data-sp-in]');
  const items = $$('.sp__day-title, .sp__day-count, .sched__session, .sp__empty', daysEl);
  gsap.set(title, { yPercent: 108 });
  gsap.set(parts, { y: 22, autoAlpha: 0 });
  gsap.set(bar, { autoAlpha: 0 });                                  // the bar only fades: its place is the sticky start
  gsap.set(items, { y: 16, autoAlpha: 0 });
  gsap.set(meters(daysEl), { scale: 0 });
  document.fonts.ready.then(() => {
    gsap.timeline({ delay: .15 })
      .to(title, { yPercent: 0, duration: 1.4, ease: 'expo.out' }, 0)
      .to(parts, { y: 0, autoAlpha: 1, duration: 1.1, ease: 'power3.out', stagger: .08 }, .2)
      .to(bar, { autoAlpha: 1, duration: 1, ease: 'power2.out' }, .4)
      .add(() => ScrollTrigger.batch(items, {
        start: 'top 94%', once: true,
        onEnter: batch => {
          gsap.to(batch, { y: 0, autoAlpha: 1, duration: .6, stagger: .07, ease: 'power3.out', overwrite: true });
          batch.forEach((n, i) => gsap.to(meters(n), { scale: 1, duration: .45, stagger: .03, ease: 'back.out(2.2)', delay: .2 + i * .07 }));
        },
      }), .45);
  });
})();
