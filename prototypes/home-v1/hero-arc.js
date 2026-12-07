/* Hero · Arc wall (Figma 1463:2385) — the arc tells the story.
   1. Arrival   the hairline arcs draw themselves outwards from the point nearest the centre of the screen, the photo
                arc draws from its top; POISED / JAKARTA rise line by line from behind their baselines while the tracking
                settles; the five photos leave the top of the arc together and fan out along it to their places
                (beads on a string); the stars turn in; then the tagline + CTA.
   2. Hover     the cursor names the class; the photo lifts a touch and a soft band of light crosses it; its neighbours
                slide a little along the arc to make room. Click: to Classes, on that class (You: to Classes).
                The photos also drift against the mouse (depth), apart from the palm shadow that drifts with it.
   3. Leaving   scrubbed with the manifesto's rise: the photos carry on along the arc, out and down, the arcs turn a
                little, the title's tracking opens as it fades, the tagline + CTA lift away.
   4. Breeze    real 3D leaves on the wind: hero-leaves.js (three.js module, loaded separately).
   Only transforms / opacity / one CSS var per frame. Reduced motion: everything in place, no movement.
   Runs only for the arc hero (index.html?hero=rotunda swaps in the previous one). */
(() => {
  const hero = document.querySelector('.sec--hero[data-hero="arc"]');
  if (!hero || !window.gsap) return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DEG = Math.PI / 180;

  const arcsSvg = hero.querySelector('.ha-arcs');
  const arcSvg = hero.querySelector('.ha-arc');
  const stars = hero.querySelectorAll('.ha-star');
  const title = hero.querySelector('.ha-title');
  const lines = [...title.querySelectorAll('span')];
  const foot = hero.querySelector('.ha-foot');

  /* ---------- the photos sit on a circle: centre (720, 1268), r 755 (stage px) ---------- */
  const C = { x: 720, y: 1268 }, R = 755;
  const photos = [...hero.querySelectorAll('.ha-photo')].map((li, i) => {
    const x = parseFloat(li.style.getPropertyValue('--x')) + 71, y = parseFloat(li.style.getPropertyValue('--y')) + 71;
    const orb = li.querySelector('.ha-photo__orb');
    const p = {
      i, li, orb, lift: li.querySelector('.ha-photo__lift'), sheen: li.querySelector('.ha-photo__sheen'),
      link: li.querySelector('.ha-photo__link'), x, y,
      home: Math.atan2(y - C.y, x - C.x) / DEG,     // degrees, -90 = top of the arc
      intro: 0, room: 0, out: 0,                    // offsets along the arc, in degrees
      setX: gsap.quickSetter(orb, 'x', 'px'), setY: gsap.quickSetter(orb, 'y', 'px'),
    };
    return p;
  });
  const place = p => {
    const a = (p.home + p.intro + p.room + p.out) * DEG;
    p.setX(C.x + R * Math.cos(a) - p.x);
    p.setY(C.y + R * Math.sin(a) - p.y);
  };

  /* ---------- click: to Classes, on that class ---------- */
  photos.forEach(p => p.link.addEventListener('click', e => {
    e.preventDefault();
    const target = document.getElementById('classes');
    if (!target) return;
    const idx = p.link.dataset.classIndex;
    const pick = () => { if (idx != null) target.querySelector(`[data-cls-go="${idx}"]`)?.click(); };
    const top = target.getBoundingClientRect().top + scrollY;
    const lenis = window.poisedLenis;
    if (lenis) lenis.scrollTo(top, { duration: 2.2, easing: t => 1 - Math.pow(2, -10 * t), onComplete: pick });
    else { window.scrollTo(0, top); pick(); }
  }));

  if (REDUCED) return;

  /* ---------- 1. arrival ---------- */
  // dash an arc so it grows from the point nearest the screen's centre (720, 423) outwards, both ways
  const STAGE_MID = { x: 720, y: 423 };
  const drawers = [];
  [arcsSvg, arcSvg].forEach(svg => {
    const ox = parseFloat(svg.dataset.ox), oy = parseFloat(svg.dataset.oy);
    svg.querySelectorAll('circle').forEach(c => {
      const cx = +c.getAttribute('cx') + ox, cy = +c.getAttribute('cy') + oy;
      let t = Math.atan2(STAGE_MID.y - cy, STAGE_MID.x - cx) / (2 * Math.PI);   // where on the circle (0..1, from 3 o'clock, clockwise)
      t = (t + 1) % 1;
      drawers.push({ c, t, svg });
    });
  });
  const draw = (list, L) => list.forEach(d => {
    d.c.setAttribute('stroke-dasharray', `${L} ${1 - L + 1e-4}`);
    d.c.setAttribute('stroke-dashoffset', `${L / 2 - d.t}`);
  });
  const arcsD = drawers.filter(d => d.svg === arcsSvg), arcD = drawers.filter(d => d.svg === arcSvg);
  const grow = { arcs: 0, arc: 0 };
  draw(drawers, 0);

  // each title line rises from behind its own baseline (a clip that stays put while the line moves up);
  // whole lines, not letters, so Svetze keeps its kerning. 30px of slack below for the J's tail.
  const rise = lines.map(el => ({ el, v: 0 }));
  const setRise = r => {
    r.el.style.transform = `translateY(${r.v}px)`;
    r.el.style.clipPath = `inset(-30px -20px ${r.v - 30}px -20px)`;
  };
  const clearRise = () => rise.forEach(r => { r.el.style.transform = ''; r.el.style.clipPath = ''; });
  rise.forEach(r => { r.v = 130; setRise(r); });

  photos.forEach(p => { p.intro = -90 - p.home; place(p); });

  const tl = gsap.timeline({ delay: .15, onComplete: () => {
    drawers.forEach(d => { d.c.removeAttribute('stroke-dasharray'); d.c.removeAttribute('stroke-dashoffset'); });
    clearRise();
  } });
  tl.to(grow, { arcs: 1, duration: 2.6, ease: 'power2.inOut', onUpdate: () => draw(arcsD, grow.arcs) }, 0)
    .to(grow, { arc: 1, duration: 1.8, ease: 'power2.inOut', onUpdate: () => draw(arcD, grow.arc) }, .35)
    .fromTo(rise, { v: 130 }, { v: 0, duration: 1.6, ease: 'power3.out', stagger: .16, onUpdate() { this.targets().forEach(setRise); } }, .3)
    .fromTo(title, { '--lsi': .06 }, { '--lsi': 0, duration: 2.4, ease: 'power2.out' }, .3)
    .from(photos.map(p => p.orb), { autoAlpha: 0, duration: .6, ease: 'power1.out' }, 1.05);
  photos.forEach(p => tl.to(p, { intro: 0, duration: 2.1, ease: 'power3.out', onUpdate: () => place(p) }, 1.05));
  tl.from(stars, { scale: 0, rotation: -90, autoAlpha: 0, duration: 1, ease: 'power2.out', stagger: .14 }, 1.9)
    .from(foot, { y: 14, autoAlpha: 0, duration: 1.2, ease: 'power3.out' }, 2.1);

  /* ---------- 2. hover ---------- */
  const ease = 'power3.out';
  const focusOn = hot => photos.forEach(p => {
    const k = p.i - hot.i;
    gsap.to(p, { room: k === 0 ? 0 : Math.sign(k) * 1.8 / Math.abs(k), duration: .9, ease, overwrite: 'auto', onUpdate: () => place(p) });
  });
  const release = () => photos.forEach(p => gsap.to(p, { room: 0, duration: 1.1, ease, overwrite: 'auto', onUpdate: () => place(p) }));
  photos.forEach(p => {
    const enter = () => {
      gsap.to(p.lift, { y: -8, scale: 1.06, duration: .7, ease, overwrite: 'auto' });
      gsap.fromTo(p.sheen, { '--sx': '-160%' }, { '--sx': '260%', duration: 1.2, ease: 'power2.inOut', overwrite: 'auto' });
      focusOn(p);
    };
    const leave = () => { gsap.to(p.lift, { y: 0, scale: 1, duration: .9, ease, overwrite: 'auto' }); release(); };
    p.link.addEventListener('pointerenter', enter);
    p.link.addEventListener('pointerleave', leave);
    p.link.addEventListener('focus', enter);
    p.link.addEventListener('blur', leave);
  });

  // the photos drift against the mouse, each with its own depth
  const drift = photos.map(p => ({
    d: parseFloat(p.li.dataset.depth) || 1,
    x: gsap.quickTo(p.li, 'x', { duration: 1.6, ease }),
    y: gsap.quickTo(p.li, 'y', { duration: 1.6, ease }),
  }));
  let onScreen = true;
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(hero);
  addEventListener('pointermove', e => {
    if (!onScreen) return;
    const nx = (e.clientX / innerWidth) * 2 - 1, ny = (e.clientY / innerHeight) * 2 - 1;
    drift.forEach(q => { q.x(-nx * 10 * q.d); q.y(-ny * 6 * q.d); });
  }, { passive: true });

  /* ---------- 3. leaving: scrubbed with the manifesto's rise (same range as main.js 2a) ---------- */
  const manifesto = document.querySelector('.sec--manifesto');
  if (!manifesto || !window.ScrollTrigger) return;
  const lip = () => parseFloat(document.documentElement.style.getPropertyValue('--lip')) || 200;
  gsap.matchMedia().add('(min-width: 1025px)', () => {
    gsap.set(arcsSvg, { transformOrigin: `${720 + 712}px ${1268 + 1081}px` });   // turn around the photo arc's centre
    const out = gsap.timeline({ defaults: { ease: 'none', immediateRender: false }, scrollTrigger: {
      trigger: manifesto, start: 'top bottom', end: () => `top+=${lip()} top`,
      scrub: window.poisedLenis ? .6 : 1.2, invalidateOnRefresh: true,
    } });
    photos.forEach(p => {
      const dir = Math.abs(p.home + 90) < 1 ? 0 : Math.sign(p.home + 90);          // left ones go left, right ones right
      out.fromTo(p, { out: 0 }, { out: dir * 30, onUpdate: () => place(p) }, 0);
      out.fromTo(p.orb, { autoAlpha: 1, scale: 1 }, { autoAlpha: 0, scale: dir ? .92 : .8 }, 0);
    });
    out.fromTo(arcsSvg, { rotation: 0 }, { rotation: 3 }, 0)
      .fromTo(title, { '--lso': 0, autoAlpha: 1 }, { '--lso': .14, autoAlpha: 0 }, 0)
      .fromTo(foot, { y: 0, autoAlpha: 1 }, { y: -24, autoAlpha: 0, duration: .6 }, 0)
      .fromTo(hero.querySelector('.ha-leaves'), { autoAlpha: 1 }, { autoAlpha: 0 }, 0);   // the leaves go with the hero
    return () => { photos.forEach(p => { p.out = 0; place(p); }); };
  });
})();
