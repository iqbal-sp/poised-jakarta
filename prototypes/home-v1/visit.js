/* Poised — Ch11 · See you on the mat, Visit (Figma 1343:1300)
   An isometric map of SCBD with the studio (Treasury Tower), the MRT walk and the car route.

   Motion
   - arriving: the map opens out from a smaller rounded window while the "camera" settles (slight zoom-out); the
     Treasury Tower rises out of the ground; the active route draws itself from its start to the tower, then the other;
     the pins drop in on their stems (the studio first) and the label slides out; the left cards and the studio card
     come up. A small light then keeps travelling along the active route to the tower.
   - pins: hovering (or focusing) a pin lifts it and its photo card opens out of it (Treasury Tower, MRT Istora
     Mandiri, ASHTA District 8); clicking a pin (or the studio card) opens the photo in a popup that grows from where
     you clicked — close with ×, Esc or a click outside. The car pin also switches to the car route.
   - routes: the "Getting here" switch slides its marker to "By MRT" / "By car", says how that way works, brings that
     route forward (the other fades back), draws it again and sends the traveller along it.
   - the mouse: the map (and everything on it) drifts a little the other way, for depth; the cards stay put.
   - ambient: the studio's ground dot ripples (only while the section is on screen). */
(() => {
  const sec = document.querySelector('.sec--visit');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => sec.querySelector(s), $$ = s => [...sec.querySelectorAll(s)];
  const hasPath = typeof MotionPathPlugin !== 'undefined';
  if (hasPath) gsap.registerPlugin(MotionPathPlugin);

  // photos + copy from Figma "Visit · Pin hover states" (1351:5051); the Wikimedia photos carry their credit
  const PLACES = {
    tower: { img: 'assets/visit/tower-full.jpg', title: 'Poised · Treasury Tower', sub: 'Your studio is here',
      credit: 'Photo: BimTja · CC BY 4.0 (Wikimedia Commons)' },
    mrt: { img: 'assets/visit/mrt-full.jpg', title: 'MRT Istora Mandiri', sub: 'Start here · ≈ 11 min walk',
      credit: 'Photo: RasyaAbhirama13 · CC BY-SA 4.0 (Wikimedia Commons)' },
    ashta: { img: 'assets/visit/ashta-full.jpg', title: 'ASHTA District 8', sub: 'By car via Jl. Senopati',
      credit: 'Photo: Whatsup236 · CC BY-SA 4.0 (Wikimedia Commons)' },
    studio: { img: 'assets/visit/studio-full.jpg', title: 'Poised Jakarta', sub: 'Treasury Tower · District 8, SCBD', credit: '' },
  };

  const map = $('[data-vs-map]'), layers = $$('[data-vs-layer]');
  const tower = $('[data-vs-tower]'), traveller = $('[data-vs-traveller]');
  const routes = Object.fromEntries(['mrt', 'car'].map(k => [k, {
    g: $(`[data-vs-route="${k}"]`), draw: $(`[data-vs-draw="${k}"]`), path: $(`[data-vs-path="${k}"]`),
    chip: $(`[data-vs-chip="${k}"]`),
  }]));
  const pins = $$('[data-vs-pin]').map(el => ({
    el, key: el.dataset.vsPin, badge: el.querySelector('.vs-pin__badge'), stem: el.querySelector('.vs-pin__stem'),
    dot: el.querySelector('.vs-pin__dot'), card: $(`[data-vs-card="${el.dataset.vsPin}"]`),
  }));
  const label = $('[data-vs-label]'), ins = $$('[data-vs-in]');
  const segInd = $('[data-vs-seg-ind]'), hows = $$('[data-vs-how]');

  // ambient ripple only while on screen
  new IntersectionObserver(([e]) => sec.classList.toggle('is-live', e.isIntersecting)).observe(sec);

  /* ---------------- routes ---------------- */
  let active = 'mrt', travel = null;
  const drawRoute = (k, dur = 1.2) => gsap.fromTo(routes[k].draw, { attr: { 'stroke-dashoffset': 1 } },
    { attr: { 'stroke-dashoffset': 0 }, duration: dur, ease: 'power2.inOut', overwrite: true });
  function sendTraveller(k) {
    if (travel) travel.kill();
    if (!hasPath || REDUCED) return;
    gsap.set(traveller, { opacity: 0 });
    travel = gsap.timeline({ repeat: -1, repeatDelay: .8, delay: .4 })
      .to(traveller, { opacity: 1, duration: .3 }, 0)
      .to(traveller, { motionPath: { path: routes[k].path, align: routes[k].path, alignOrigin: [.5, .5] },
        duration: k === 'mrt' ? 5.5 : 3.6, ease: 'none' }, 0)
      .to(traveller, { opacity: 0, duration: .35 }, '>-0.35');
    traveller.style.background = k === 'mrt' ? '#D9727E' : '#6E3F52';
  }
  function choose(k, redraw = true) {
    active = k;
    Object.entries(routes).forEach(([key, r]) => {
      const on = key === k;
      r.g.classList.toggle('is-active', on);
      r.chip.classList.toggle('is-active', on);
      r.chip.setAttribute('aria-pressed', String(on));
    });
    // the white marker slides under the chosen half; the line below says how that way works
    gsap.to(segInd, { x: routes[k].chip.offsetLeft - 4, duration: REDUCED ? 0 : .6, ease: 'expo.out', overwrite: true });
    hows.forEach(el => el.classList.toggle('is-on', el.dataset.vsHow === k));
    if (redraw && !REDUCED) drawRoute(k, 1.1);
    sendTraveller(k);
  }
  Object.entries(routes).forEach(([k, r]) => r.chip.addEventListener('click', () => { if (k !== active) choose(k); }));
  $$('[data-vs-route-btn]').forEach(b => b.addEventListener('click', () => choose(b.dataset.vsRouteBtn)));

  /* ---------------- pin hover cards ---------------- */
  pins.forEach(p => {
    if (!p.card) return;
    // the card opens out of its pin
    const pr = { x: parseFloat(p.el.style.left) + p.el.offsetWidth / 2, y: parseFloat(p.el.style.top) };
    const cx = parseFloat(p.card.style.left), cy = parseFloat(p.card.style.top);
    gsap.set(p.card, { transformOrigin: `${pr.x - cx}px ${pr.y - cy}px` });
    let hideT;
    const show = () => {
      clearTimeout(hideT);
      p.el.classList.add('is-hot'); p.card.classList.add('is-on');
      gsap.to(p.card, { autoAlpha: 1, scale: 1, y: 0, duration: REDUCED ? 0 : .55, ease: 'expo.out', overwrite: true });
    };
    const hide = () => {
      hideT = setTimeout(() => {
        p.el.classList.remove('is-hot'); p.card.classList.remove('is-on');
        gsap.to(p.card, { autoAlpha: 0, scale: .86, y: 6, duration: REDUCED ? 0 : .35, ease: 'power2.in', overwrite: true });
      }, 60);
    };
    gsap.set(p.card, { scale: .86, y: 6 });
    p.badge.addEventListener('pointerenter', show);
    p.badge.addEventListener('pointerleave', hide);
    p.badge.addEventListener('focus', () => { if (p.badge.matches(':focus-visible')) show(); });   // keyboard focus only
    p.badge.addEventListener('blur', hide);
  });

  /* ---------------- popup ---------------- */
  const pop = document.querySelector('[data-vs-pop]');
  const panel = pop.querySelector('[data-vs-panel]'), scrim = pop.querySelector('.vs-pop__scrim');
  const pImg = pop.querySelector('[data-vs-pop-img]'), pTitle = pop.querySelector('[data-vs-pop-title]'), pSub = pop.querySelector('[data-vs-pop-sub]');
  const pCredit = pop.querySelector('[data-vs-pop-credit]');
  const LENIS = typeof lenis !== 'undefined' ? lenis : null;
  let from = null, opener = null, isOpen = false;
  async function openPop(key, srcEl) {
    const d = PLACES[key];
    if (!d || isOpen) return;
    isOpen = true; opener = srcEl;
    pImg.src = d.img; pTitle.textContent = d.title; pSub.textContent = d.sub; pCredit.textContent = d.credit;
    pins.forEach(p => p.badge.blur());
    pop.hidden = false;
    LENIS && LENIS.stop();
    try { await pImg.decode(); } catch (e) { /* show anyway */ }
    // grow out of the thing that was clicked
    const r = srcEl.getBoundingClientRect(), pr = panel.getBoundingClientRect();
    from = { x: r.left + r.width / 2 - (pr.left + pr.width / 2), y: r.top + r.height / 2 - (pr.top + pr.height / 2),
      scale: Math.max(.08, Math.min(r.width / pr.width, .4)) };
    if (REDUCED) { gsap.set([scrim, panel], { autoAlpha: 1 }); }
    else {
      gsap.fromTo(scrim, { autoAlpha: 0 }, { autoAlpha: 1, duration: .5, ease: 'power2.out' });
      gsap.fromTo(panel, { ...from, autoAlpha: 0 }, { x: 0, y: 0, scale: 1, autoAlpha: 1, duration: .8, ease: 'expo.out' });
      gsap.fromTo(pImg, { scale: 1.12 }, { scale: 1, duration: 1.2, ease: 'expo.out' });
    }
    pop.querySelector('.vs-pop__close').focus({ preventScroll: true });
  }
  function closePop() {
    if (!isOpen) return;
    isOpen = false;
    const done = () => { pop.hidden = true; LENIS && LENIS.start(); opener && opener.focus({ preventScroll: true }); };
    if (REDUCED) return done();
    gsap.to(scrim, { autoAlpha: 0, duration: .4, ease: 'power2.in' });
    gsap.to(panel, { ...from, autoAlpha: 0, duration: .45, ease: 'power3.in', onComplete: done });
  }
  $$('[data-vs-open]').forEach(b => b.addEventListener('click', () => openPop(b.dataset.vsOpen, b)));
  pop.querySelectorAll('[data-vs-close]').forEach(b => b.addEventListener('click', closePop));
  addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') closePop();
    if (e.key === 'Tab') { e.preventDefault(); pop.querySelector('.vs-pop__close').focus(); }   // one control: keep focus on it
  });

  if (REDUCED) { choose('mrt', false); return; }

  /* ---------------- the mouse: depth ---------------- */
  const qx = layers.map(l => gsap.quickTo(l, 'x', { duration: 1.6, ease: 'power3.out' }));
  const qy = layers.map(l => gsap.quickTo(l, 'y', { duration: 1.6, ease: 'power3.out' }));
  sec.addEventListener('pointermove', e => {
    const r = map.getBoundingClientRect();
    const nx = (e.clientX - r.left) / r.width * 2 - 1, ny = (e.clientY - r.top) / r.height * 2 - 1;
    qx.forEach(f => f(-nx * 10)); qy.forEach(f => f(-ny * 7));
  }, { passive: true });
  sec.addEventListener('pointerleave', () => { qx.forEach(f => f(0)); qy.forEach(f => f(0)); });

  /* ---------------- arrival ---------------- */
  const badges = pins.map(p => p.badge), stems = pins.map(p => p.stem), dots = pins.map(p => p.dot);
  gsap.set(map, { clipPath: 'inset(7% 9% 7% 9% round 40px)' });
  gsap.set(layers, { scale: 1.1, transformOrigin: '42% 50%' });
  gsap.set(tower, { scaleY: 0 });
  Object.values(routes).forEach(r => gsap.set(r.draw, { attr: { 'stroke-dashoffset': 1 } }));
  gsap.set(badges, { autoAlpha: 0, y: -26 });
  gsap.set(stems, { scaleY: 0 });
  gsap.set(dots, { scale: 0 });
  gsap.set(label, { autoAlpha: 0, x: -14 });
  gsap.set(ins, { autoAlpha: 0, y: 22 });

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(map, { clipPath: 'inset(0% 0% 0% 0% round 28px)', duration: 1.5, ease: 'expo.out' }, 0)
    .to(layers, { scale: 1, duration: 2.2, ease: 'expo.out' }, 0)
    .to(ins, { autoAlpha: 1, y: 0, duration: .9, stagger: .09 }, .3)
    .to(tower, { scaleY: 1, duration: 1.1, ease: 'back.out(1.6)' }, .55)
    .add(drawRoute('mrt', 1.6), .9)
    .add(drawRoute('car', 1.2), 1.15)
    .to(dots, { scale: 1, duration: .5, ease: 'back.out(2)', stagger: .12 }, 1.1)
    .to(stems, { scaleY: 1, duration: .6, ease: 'power3.out', stagger: .12 }, 1.2)
    .to(badges, { autoAlpha: 1, y: 0, duration: .9, ease: 'back.out(2.2)', stagger: .12 }, 1.3)
    .to(label, { autoAlpha: 1, x: 0, duration: .8 }, 1.65)
    .add(() => sendTraveller(active), 2.3);

  gsap.matchMedia().add('(min-width: 1025px)', () => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 65%',
      onEnter: () => arrive.play(),
      onLeaveBack: () => { arrive.reverse(); if (travel) travel.kill(); gsap.set(traveller, { opacity: 0 }); },
    });
  });
})();
