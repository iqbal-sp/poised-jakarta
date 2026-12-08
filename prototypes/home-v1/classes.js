/* Poised — Classes (Figma 1377:1702)
   The current class large in the middle, the next ones small along the bottom edge, its name + one-liner on the left.

   Copy: the four categories and their one-liners are the ones the old "Five ways to move" cards carried (client copy);
   the header lists the same four, as in Figma.

   Motion (GSAP + ScrollTrigger + SplitText)
   - arriving: the section waits underneath the manifesto (z-index below it, no overlap in the flow). As the manifesto
     scrolls away it is uncovered from the bottom up; its content starts almost still (it was shifted up by half a
     screen) and eases into the scroll (power1.out → its speed matches the page's at the end), so the two end up
     rising together. A contact shadow under the manifesto's edge fades as it goes.
   - depth: the three rings from Figma stay the fine hairlines they are, each on its own layer; they settle back from
     a closer zoom while drawing themselves in (scrubbed), then stay exactly where Figma has them, so the two stars keep
     sitting on their crossings. Where the cursor passes near a line it is cut into the background as a groove that
     slowly heals back to the hairline (the old hero's ink, in wine: classes-ink.js). The stars never move: each one
     only turns to face the cursor, easing round the short way.
   - leaving: once Teachers is a little over half-way up the screen, Classes holds back — it keeps rising, but at
     a third of the page's speed, and dims — so Teachers slides over it, scrubbed with the scroll.
   - background: a breathing mesh gradient in shades of the wine red that leans toward the cursor (classes-mesh.js).
   - content: once most of the section is up, the header lines rise out of their masks, then the name letter by
     letter, the one-liner, the link and the controls, while the photos rise out of their frames.
   - slider: next → the first small card opens into the large slot while the current one is wiped away to the left
     behind it (its photo drifting the other way); the other small cards shuffle one place left and the next one comes
     in from the right. Previous runs the same in reverse. Name / one-liner roll out and back in the direction of
     travel; the progress bar, header and depth layers follow. Arrows, the header words, the small cards, drag/swipe
     on the photos, ← → keys and a click anywhere else in the section (left half = previous, right half = next; the
     cursor shows a chevron pointing that way) all drive it; clicks during a change are queued.
   - cursor: "View detail" over any photo. The large photo and "Explore Classes" open the class guide on this
     category's tab (details.js); a small photo brings that class forward.
   - pause: when it fills the screen the page rests on it for a moment before scrolling on (see the end). */
(() => {
  const sec = document.querySelector('.sec--cls');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LENIS = typeof lenis !== 'undefined' ? lenis : null;      // main.js
  const HAS_SPLIT = typeof SplitText !== 'undefined';
  if (HAS_SPLIT) gsap.registerPlugin(SplitText);
  const $ = q => sec.querySelector(q), $$ = q => [...sec.querySelectorAll(q)];

  /* ---------------- data ---------------- */
  const CLASSES = [
    { name: 'Barre',     img: 'assets/classes/card-barre.webp?v=2',     line: 'Ballet feels, gentle on the body, and super strong.' },
    { name: 'Pilates',   img: 'assets/classes/card-pilates.webp?v=2',   line: 'Focus on control, core, and breath—whether on the mat or reformer.' },
    { name: 'Yoga',      img: 'assets/classes/card-yoga.webp?v=2',      line: 'From laid-back Hatha to a chill evening flow into yin.' },
    { name: 'Movements', img: 'assets/classes/card-movements.webp', line: 'Toning, belly dance, and ballet—movement that brings pure joy.' },
  ];
  const N = CLASSES.length;

  /* ---------------- elements ---------------- */
  const canvas = $('[data-cls-canvas]'), shift = $('[data-cls-shift]'), shade = $('[data-cls-shade]');
  const cardsEl = $('[data-cls-cards]');
  const nameEl = $('[data-cls-name]'), lineEl = $('[data-cls-line]'), link = $('[data-cls-link]');
  const controls = $('[data-cls-controls]'), bar = $('[data-cls-bar]');
  const word = $('[data-cls-word]');
  const headLines = $$('[data-cls-headline]'), headBtns = $$('[data-cls-go]');
  const layers = $$('[data-cls-layer]'), stars = $$('[data-cls-star]');

  const rings = $$('[data-cls-ring]');
  const depthOf = el => parseFloat(el.dataset.depth) || 1;

  /* ---------------- cards & slots (design px, Figma) ---------------- */
  const TOP = 57;                                   // large photo starts at the header's top line, runs to the bottom
  const MAIN = { left: 420, width: 521 };
  const SMALL = { left: 977, size: 240, step: 276 };
  const H = () => canvas.offsetHeight;              // canvas height in design px (≥ 786: it fills the screen)
  const smallAt = k => ({ left: SMALL.left + (k - 1) * SMALL.step, width: SMALL.size, height: SMALL.size });
  const WIPED = 'inset(0% 100% 0% 0%)', OPEN = 'inset(0% 0% 0% 0%)';
  // slot p: 0 = large, 1 … N-2 = upcoming (small), N-1 = the previous one (wiped off to the left, out of sight)
  const slot = p => p === 0 ? { left: MAIN.left, width: MAIN.width, height: H() - TOP, clipPath: OPEN }
                  : p === N - 1 ? { left: MAIN.left, width: MAIN.width, height: H() - TOP, clipPath: WIPED }
                  : { ...smallAt(p), clipPath: OPEN };

  const cards = CLASSES.map(c => {
    const el = document.createElement('div');
    el.className = 'cls__card';
    el.setAttribute('aria-hidden', 'true');          // imagery only — the header / arrows are the accessible controls
    // the big card is ~43vw of photo (cover, height-bound): a 1× screen gets the 800w copy, a 2× one the 1600w file
    const md = c.img.match(/^(assets\/classes\/card-(?:barre|pilates|yoga))\.webp/);
    const src = md ? `src="${md[1]}-md.webp?v=3" srcset="${md[1]}-md.webp?v=3 800w, ${c.img} 1600w" sizes="43vw"` : `src="${c.img}"`;
    el.innerHTML = `<div class="cls__media"><img class="cls__img" ${src} alt="" draggable="false"></div>`;
    cardsEl.appendChild(el);
    return el;
  });
  const imgs = cards.map(el => el.querySelector('.cls__img'));
  const media = cards.map(el => el.querySelector('.cls__media'));

  let cur = 0;
  const pos = (i, at = cur) => (i - at + N) % N;
  const roles = () => cards.forEach((el, i) => {
    const p = pos(i);
    el.classList.toggle('is-small', p > 0 && p < N - 1);
    el.setAttribute('data-cursor', 'label');
    el.setAttribute('data-cursor-label', 'View|detail');
  });
  const layout = () => {
    cards.forEach((el, i) => {
      const p = pos(i);
      gsap.set(el, { ...slot(p), autoAlpha: 1, zIndex: p === 0 ? 3 : p === N - 1 ? 0 : 1 });
    });
    gsap.set(imgs, { xPercent: 0, scale: 1 });
    roles();
  };
  layout();

  /* ---------------- copy: split into masks so it can roll ---------------- */
  let nameSplit = null, lineSplit = null;
  const charsOf = () => nameSplit ? nameSplit.chars : [nameEl];
  const linesOf = () => lineSplit ? lineSplit.lines : [lineEl];
  const split = () => {
    if (!HAS_SPLIT) return;
    nameSplit = SplitText.create(nameEl, { type: 'lines,chars', mask: 'lines', linesClass: 'cls-l' });
    lineSplit = SplitText.create(lineEl, { type: 'lines', mask: 'lines', linesClass: 'cls-l' });
  };
  const setCopy = i => {
    nameSplit && nameSplit.revert(); lineSplit && lineSplit.revert();
    nameEl.textContent = CLASSES[i].name;
    lineEl.textContent = CLASSES[i].line;
    split();
  };

  /* ---------------- header, progress, depth pan ---------------- */
  const PAN = 46;                                    // design px of pan per class for a depth-1 layer
  const panX = d => -(cur - (N - 1) / 2) * PAN * d;
  const syncHead = () => headBtns.forEach(b => {
    const on = +b.dataset.clsGo === cur;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-current', on ? 'true' : 'false');
  });
  syncHead();
  gsap.set(bar, { scaleX: (cur + 1) / N });
  gsap.set(word, { x: panX(.6) });
  // turn each star about its own centre (SVG user units, from the Figma paths) — never around anything else
  stars.forEach(st => { const b = st.getBBox(); gsap.set(st, { svgOrigin: `${b.x + b.width / 2} ${b.y + b.height / 2}` }); });

  /* ---------------- the change ---------------- */
  let busy = false;
  const queue = [];
  const run = () => { if (!busy && queue.length) step(...queue.shift()); };

  function step(dir, speed = 1) {
    busy = true;
    const prev = cur;
    cur = (cur + dir + N) % N;
    const D = REDUCED ? 0 : 1.15 / speed;
    const tl = gsap.timeline({
      defaults: { duration: D, ease: 'expo.inOut' },
      onComplete: () => { layout(); busy = false; run(); },
    });

    cards.forEach((el, i) => {
      const from = pos(i, prev), to = pos(i);
      const img = imgs[i];
      if (dir > 0) {
        if (from === 0) {                                     // current → wiped away to the left, photo drifts left
          tl.set(el, { zIndex: 2 }, 0)
            .to(el, { clipPath: WIPED }, 0)
            .to(img, { xPercent: -18, ease: 'expo.in', duration: D * .9 }, 0);
        } else if (to === 0) {                                // first small card opens into the large slot
          tl.set(el, { zIndex: 3 }, 0)
            .to(el, { ...slot(0) }, 0)
            .fromTo(img, { scale: 1.22 }, { scale: 1, duration: D * 1.25, ease: 'expo.out' }, D * .15);
        } else if (from === N - 1) {                          // the hidden one re-enters as the last small card
          tl.set(el, { ...smallAt(to + 1), clipPath: OPEN, autoAlpha: 0, zIndex: 1 }, 0)
            .to(el, { ...smallAt(to), autoAlpha: 1, ease: 'expo.out', duration: D }, D * .35);
        } else {                                              // small cards shuffle one place left
          tl.to(el, { ...smallAt(to) }, (from - 1) * .06 / speed);
        }
      } else {
        if (from === 0) {                                     // current → shrinks back into the first small slot
          tl.set(el, { zIndex: 2 }, 0).to(el, { ...smallAt(1) }, 0);
        } else if (to === 0) {                                // previous one is wiped back in from the left
          tl.set(el, { ...slot(N - 1), autoAlpha: 1, zIndex: 3 }, 0)
            .to(el, { clipPath: OPEN }, 0)
            .fromTo(img, { xPercent: -18, scale: 1.12 }, { xPercent: 0, scale: 1, duration: D * 1.15, ease: 'expo.out' }, D * .1);
        } else if (to === N - 1) {                            // last small card leaves to the right, then hides
          tl.to(el, { ...smallAt(from + 1), autoAlpha: 0, ease: 'expo.in', duration: D * .8 }, 0)
            .set(el, { ...slot(N - 1), autoAlpha: 1, zIndex: 0 });
        } else {
          tl.to(el, { ...smallAt(to) }, (N - 2 - from) * .06 / speed);
        }
      }
    });

    // copy rolls out in the direction of travel, then the new one rolls in from the other side
    const out = dir > 0 ? -110 : 110;
    const oldChars = charsOf(), oldLines = linesOf();
    const swapAt = REDUCED ? 0 : Math.max(D * .4 + .018 / speed * (oldChars.length - 1), D * .35 + .04 / speed * (oldLines.length - 1));
    tl.to(oldChars, { yPercent: out, duration: D * .4, ease: 'power3.in', stagger: .018 / speed }, 0)
      .to(oldLines, { yPercent: out, autoAlpha: 0, duration: D * .35, ease: 'power3.in', stagger: .04 / speed }, 0)
      .add(() => {
        setCopy(cur);
        gsap.fromTo(charsOf(), { yPercent: -out }, { yPercent: 0, duration: D * .8, ease: 'expo.out', stagger: .028 / speed });
        gsap.fromTo(linesOf(), { yPercent: -out, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: D * .8, ease: 'expo.out', stagger: .06 / speed, delay: .08 / speed });
      }, swapAt);

    // header, progress, depth
    syncHead();
    tl.to(bar, { scaleX: (cur + 1) / N }, 0)
      .to(word, { x: panX(.6), duration: D * 1.4, ease: 'power3.inOut' }, 0);
    roles();
  }

  const go = dir => { queue.push([dir, 1]); run(); };
  const goTo = target => {
    let d = (target - cur + N) % N;
    if (!d) return;
    const dir = d <= N / 2 ? 1 : -1, steps = dir > 0 ? d : N - d;
    for (let k = 0; k < steps; k++) queue.push([dir, steps > 1 ? 1.7 : 1]);
    run();
  };

  /* ---------------- input ---------------- */
  // the class guide (details.js) on the current category's tab
  const openGuide = from => window.PoisedDetails && window.PoisedDetails.openClass(CLASSES[cur].name.toLowerCase(), from);
  link.addEventListener('click', () => openGuide(link));
  $('[data-cls-prev]').addEventListener('click', () => go(-1));
  $('[data-cls-next]').addEventListener('click', () => go(1));
  headBtns.forEach(b => b.addEventListener('click', () => { queue.length = 0; goTo(+b.dataset.clsGo); }));
  sec.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });

  // drag / swipe on the photos; a small card that wasn't dragged is a click → jump to it
  const scaleNow = () => canvas.getBoundingClientRect().width / canvas.offsetWidth || 1;
  let drag = null;
  cardsEl.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { x0: e.clientX, card: e.target.closest('.cls__card') };
  });
  addEventListener('pointerup', e => {
    if (!drag) return;
    const dx = (e.clientX - drag.x0) / scaleNow(), card = drag.card;
    drag = null;
    if (Math.abs(dx) > 40) { go(dx < 0 ? 1 : -1); return; }
    const i = cards.indexOf(card);
    if (i < 0) return;
    if (pos(i) > 0 && pos(i) < N - 1) { queue.length = 0; goTo(i); }         // a small photo: bring it forward
    else if (pos(i) === 0) openGuide(link);                                  // the large one: the class guide
  });
  addEventListener('pointercancel', () => { drag = null; });

  // anywhere else in the section: a chevron pointing to the half the cursor is on; a click goes that way
  let side = 'right';
  sec.addEventListener('pointermove', e => {
    const s = e.clientX < innerWidth / 2 ? 'left' : 'right';
    if (s === side) return;
    side = s;
    sec.setAttribute('data-cursor', 'chevron-' + s);
    const over = e.target.closest && e.target.closest('[data-cursor], [data-cursor-hover], a[href], button');
    if (over === sec) document.dispatchEvent(new Event('cursor:refresh'));
  });
  sec.addEventListener('click', e => {
    if (e.target.closest('a, button, .cls__card')) return;
    go(e.clientX < innerWidth / 2 ? -1 : 1);             // from the click itself (a click can come without a move)
  });

  // keep the slots right when the screen (and so the canvas height) changes
  new ResizeObserver(() => { if (!busy) layout(); }).observe(canvas);

  /* ---------------- stars: stay put, turn to face the cursor ---------------- */
  if (!REDUCED) {
    const turners = stars.map(s => ({ s, angle: 0, to: gsap.quickTo(s, 'rotation', { duration: 1.4, ease: 'power3.out' }) }));
    sec.addEventListener('pointermove', e => {
      turners.forEach(t => {
        const r = t.s.getBoundingClientRect();
        let a = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
        a += Math.round((t.angle - a) / 360) * 360;            // unwrap: always turn the short way round
        t.angle = a;
        t.to(a);
      });
    });
  }

  /* ---------------- arrival ---------------- */
  // hold the content back until it plays in (set now, so nothing flashes before the fonts are ready)
  gsap.set([nameEl, lineEl, link, controls], { autoAlpha: 0 });
  gsap.set(headLines, { yPercent: 110 });

  document.fonts.ready.then(() => {
    split();
    gsap.set([nameEl, lineEl], { autoAlpha: 1 });
    gsap.set(charsOf(), { yPercent: 110 });
    gsap.set(linesOf(), { yPercent: 100 });
    gsap.set(link, { autoAlpha: 0, y: 14 });
    gsap.set(controls, { autoAlpha: 0, y: 14 });

    const smalls = () => cards.filter((el, i) => pos(i) > 0 && pos(i) < N - 1).map(el => el.querySelector('.cls__media'));
    const enter = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } })
      .to(headLines, { yPercent: 0, duration: 1.2, stagger: .1 }, 0)
      .to(charsOf(), { yPercent: 0, duration: 1.2, stagger: .035 }, .15)
      .to(linesOf(), { yPercent: 0, duration: 1.1, stagger: .08 }, .35)
      .fromTo(smalls(), { yPercent: 101 }, { yPercent: 0, duration: 1.3, stagger: .12, ease: 'expo.out' }, .1)
      .to(link, { autoAlpha: 1, y: 0, duration: .9 }, .55)
      .to(controls, { autoAlpha: 1, y: 0, duration: .9 }, .65);
    if (REDUCED) enter.progress(1);

    gsap.matchMedia().add('(min-width: 1025px)', () => {
      // covered: from the moment Teachers' top edge is ~45% down the screen until it reaches the top, Classes rises at a
      // third of the scroll speed (it moves down by 2/3 of the distance scrolled) and dims under it
      const next = document.querySelector('.sec--ch5');
      if (next) {
        gsap.timeline({ scrollTrigger: { trigger: next, start: 'top 45%', end: 'top top', scrub: true, invalidateOnRefresh: true } })
          .fromTo('[data-cls-hold]', { y: 0 }, { y: () => innerHeight * .45 * (2 / 3), ease: 'none', duration: 1 }, 0)
          .fromTo('[data-cls-fade]', { opacity: 0 }, { opacity: .45, ease: 'power1.in', duration: 1 }, 0);
      }

      // uncovered: content eases from half a screen up to rest — still at first, then rising with the page
      gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top top', scrub: true, invalidateOnRefresh: true } })
        .fromTo(shift, { y: () => -innerHeight * .5 }, { y: 0, ease: 'power1.out', duration: 1 }, 0)
        .fromTo(shade, { opacity: 1 }, { opacity: 0, ease: 'power1.in', duration: .7 }, 0);

      // depth settles back from a closer zoom, the rings draw in, the photos settle, the giant word lags behind
      const decor = gsap.timeline({ scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top top', scrub: REDUCED ? true : LENIS ? 1 : 1.6, invalidateOnRefresh: true } });
      layers.forEach(l => decor.fromTo(l, { scale: 1 + .3 * depthOf(l), opacity: 0 }, { scale: 1, opacity: 1, ease: 'power2.out', duration: 1 }, 0));
      decor.fromTo(rings, { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: 'power2.inOut', duration: .85, stagger: .06 }, .05)
        .fromTo(word, { yPercent: 55, opacity: 0 }, { yPercent: 0, opacity: .1, ease: 'power2.out', duration: 1 }, 0)
        .fromTo(media, { scale: 1.16 }, { scale: 1, ease: 'power2.out', duration: 1 }, 0);

      // plays once: by the time someone scrolls back the slider may have moved on, so it never runs in reverse
      ScrollTrigger.create({ trigger: sec, start: 'top 45%', once: true, onEnter: () => enter.play() });
    });
  });

  /* ---------------- a pause on the classes ----------------
     The most important screen: when Classes has risen to fill the screen, the page glides to a soft stop there and
     stays until the reader has been with it for DWELL seconds — long enough for the name, line and photos to play in.
     Scrolling back up is always free; the slider works as usual during the pause. Then the page scrolls on normally.
     Same soft wall as Teachers' (teachers.js); the two chain through Lenis' virtualScroll. A jump by the menu / an
     anchor, or being already below on load, skips it. (No scroll weight here any more: weight + a pause felt sluggish.) */
  gsap.matchMedia().add('(min-width: 1025px)', () => {
    if (!LENIS) return;
    const DWELL = 2;
    let since = 0, open = false, easing = false;
    const top = ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom top', invalidateOnRefresh: true,
      onRefresh: self => { if (!since && self.scroll() > self.start + 2) open = true; },   // (re)loaded further down
      onUpdate: () => guard() });
    const wall = () => top.start;
    const ready = () => open || (since && performance.now() - since >= DWELL * 1000 && (open = true));
    // the clock starts when Classes has landed (its top at the top of the screen), so the rest is a real pause
    ScrollTrigger.create({ trigger: sec, start: 'top 1%', onEnter: () => { if (!since) since = performance.now(); } });
    ScrollTrigger.create({ trigger: sec, start: 'top bottom', onLeaveBack: () => { since = 0; open = false; } });   // back up past it: pause again next time

    // wheel / trackpad: glide up to the wall and settle there (never past it) until it opens
    const prev = LENIS.options.virtualScroll;
    LENIS.options.virtualScroll = data => {
      if (data.deltaY > 0 && !ready()) {
        const room = wall() - LENIS.targetScroll;
        if (room > .5) data.deltaY = Math.min(data.deltaY, room);
        else { if (data.event.cancelable) data.event.preventDefault(); return false; }
      }
      return prev ? prev(data) : true;
    };
    const onAnchor = e => { if (e.target.closest('a[href^="#"]')) open = true; };
    document.addEventListener('click', onAnchor, true);
    // keyboard / scrollbar drags skip the wheel path: ease them back to the wall
    function guard() {
      if (easing || ready()) return;
      const y = LENIS.scroll;
      if (y <= wall() + 2) return;
      if (y >= top.end - 2) { open = true; return; }               // jumped well past Classes: don't drag them back
      easing = true;
      LENIS.scrollTo(wall(), { duration: .8, force: true, onComplete: () => { easing = false; } });
    }
    return () => { LENIS.options.virtualScroll = prev; document.removeEventListener('click', onAnchor, true); };
  });
})();
