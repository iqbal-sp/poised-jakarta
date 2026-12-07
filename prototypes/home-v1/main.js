/* Poised — Home prototype (Hero + Manifesto) · GSAP 3 + ScrollTrigger + Lenis */
gsap.registerPlugin(ScrollTrigger);

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

/* ------------------------------------------------------------------
   Smooth scroll — Lenis, run on GSAP's ticker so scrolling, ScrollTrigger and every tween share one clock
   (no double rAF, no jitter between the pinned sections and the scrubbed timelines).
   Off for reduced-motion users; touch keeps native scrolling (Lenis default).
------------------------------------------------------------------ */
const lenis = (REDUCED || typeof Lenis === 'undefined') ? null : new Lenis({   // falls back to native scroll if the CDN fails
  lerp: 0.06,            // how fast the page catches up with the wheel — low = softer, more "gliding" (was 0.085)
  wheelMultiplier: 0.9,  // a touch slower per notch: the manifesto is meant to be read, not skimmed
});
window.poisedLenis = lenis;                                 // shared with footer.js (in-page links)
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

// quickTo can't drive the "scale" shorthand (GSAP splits it into scaleX/scaleY) → drive both axes together
const quickScale = (target, vars) => {
  const sx = gsap.quickTo(target, 'scaleX', vars), sy = gsap.quickTo(target, 'scaleY', vars);
  return v => { sx(v); sy(v); };
};

/* ------------------------------------------------------------------
   0. Fit the design canvases to the viewport
     manifesto: 1440px wide, scaled to the viewport width (--s)
     hero:      exactly one screen — the 1440×847 composition is scaled to fit (--hs)
                and the canvas grows (--hw × --hh, design px) to fill the rest of the screen
------------------------------------------------------------------ */
let lastW = 0, lastH = 0, refreshTimer;
const lipH = () => Math.round(innerHeight * 0.5);         // liquid fade edge = half the screen height
const vwLabel = document.querySelector('[data-vw]');   // live width shown in the mobile/tablet notice
function fit() {
  const w = root.clientWidth, h = innerHeight;
  if (vwLabel) vwLabel.textContent = w;
  if (w === lastW && h === lastH) return;
  lastW = w; lastH = h;
  const hs = Math.min(w / 1440, h / 847);
  root.style.setProperty('--s', (w / 1440).toFixed(5));   // rescale right away (no gap while resizing)
  root.style.setProperty('--hs', hs.toFixed(5));
  root.style.setProperty('--hw', (w / hs).toFixed(2) + 'px');
  root.style.setProperty('--hh', (h / hs).toFixed(2) + 'px');
  root.style.setProperty('--lip', lipH() + 'px');           // height of the manifesto's liquid edge
  // menu panel: scaled like the hero, but never taller than the screen minus its 40px top + 40px bottom
  const mh = parseFloat(root.style.getPropertyValue('--mh')) || 735;   // panel height, measured when it opens
  root.style.setProperty('--ms', Math.min(hs, (h - 80 * hs) / mh).toFixed(5));
  // Classes: one screen, the 1440×786 composition fitted the same way
  const cls = Math.min(w / 1440, h / 786);
  root.style.setProperty('--cls', cls.toFixed(5));
  root.style.setProperty('--clw', (w / cls).toFixed(2) + 'px');
  root.style.setProperty('--clh', (h / cls).toFixed(2) + 'px');
  // Ch5 (teachers): one screen, the 1440×960 composition fitted the same way
  const c5s = Math.min(w / 1440, h / 960);
  root.style.setProperty('--c5s', c5s.toFixed(5));
  root.style.setProperty('--c5w', (w / c5s).toFixed(2) + 'px');
  root.style.setProperty('--c5h', (h / c5s).toFixed(2) + 'px');
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { ScrollTrigger.refresh(); lenis && lenis.resize(); }, 150);  // re-measure pins once resizing settles
}
fit();
// ResizeObserver also catches width changes that don't fire window.resize reliably (browser sidebars, zoom, scrollbars)
new ResizeObserver(fit).observe(root);
addEventListener('resize', fit);

/* ------------------------------------------------------------------
   1. Sunlight leaf shadow — follows the mouse, slowly
   Three nested layers, each with its own job:
     .leaf__drift  mouse position  → the shadow eases toward the cursor (long, soft ease)
     .leaf__wind   mouse velocity  → a quick flick of the mouse "rustles" the leaves, then settles (spring)
     .leaf__sway   ambient         → slow breathing sway, always on
------------------------------------------------------------------ */
const DRIFT = { x: 36, y: 22, rot: 0.7, dur: 2.4 };   // max offset in design px / deg, ease time in s
const WIND  = { push: 0.0026, stiffness: 0.012, damping: 0.9, max: 1.6 };

const leaves = gsap.utils.toArray('[data-leaf]').map((el, i) => {
  const k = parseFloat(el.dataset.leafStrength) || 1;
  const drift = el.querySelector('.leaf__drift');
  const wind  = el.querySelector('.leaf__wind');
  const sway  = el.querySelector('.leaf__sway');

  // hero shadow touches the frame edges → keep 8% overscan so no cut edge slides into view
  gsap.set(drift, { scale: el.classList.contains('leaf--hero') ? 1.08 : 1, transformOrigin: '50% 50%' });
  // wind + sway pivot from the top-right, where the "tree" stands
  gsap.set([wind, sway], { transformOrigin: '100% 0%' });

  if (!REDUCED) {
    const breathe = gsap.fromTo(sway,
      { rotation: -0.45, x: -4, y: -2 },
      { rotation: 0.45, x: 4, y: 3, duration: parseFloat(el.dataset.leafPeriod) || 5.5 + i * 1.3, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    // only while its section is on screen
    new IntersectionObserver(([e]) => e.isIntersecting ? breathe.resume() : breathe.pause()).observe(el.closest('.sec') || el);
  }

  return {
    k,
    x: gsap.quickTo(drift, 'x', { duration: DRIFT.dur, ease: 'power3.out' }),
    y: gsap.quickTo(drift, 'y', { duration: DRIFT.dur, ease: 'power3.out' }),
    r: gsap.quickTo(drift, 'rotation', { duration: DRIFT.dur * 1.2, ease: 'power3.out' }),
    setRot:  gsap.quickSetter(wind, 'rotation', 'deg'),
    setSkew: gsap.quickSetter(wind, 'skewX', 'deg'),
    setX:    gsap.quickSetter(wind, 'x', 'px'),
  };
});

// warm glow drifts the opposite way, a little — light and shadow stay coherent
const glow = document.querySelector('[data-glow]');
const glowX = glow && gsap.quickTo(glow, 'x', { duration: 3, ease: 'power3.out' });
const glowY = glow && gsap.quickTo(glow, 'y', { duration: 3, ease: 'power3.out' });

if (!REDUCED) {
  let lastX = null, moveX = 0;
  let windPos = 0, windVel = 0;

  function aim(nx, ny) {                       // nx, ny in -1..1 (0 = centre of viewport)
    leaves.forEach(l => {
      l.x(nx * DRIFT.x * l.k);
      l.y(ny * DRIFT.y * l.k);
      l.r(nx * DRIFT.rot * l.k);
    });
    if (glow) { glowX(-nx * 22); glowY(-ny * 14); }
  }

  addEventListener('pointermove', e => {
    const nx = (e.clientX / innerWidth) * 2 - 1;
    const ny = (e.clientY / innerHeight) * 2 - 1;
    aim(nx, ny);
    if (lastX !== null) moveX += e.clientX - lastX;
    lastX = e.clientX;
  }, { passive: true });

  // cursor leaves the window → shadow drifts home
  document.addEventListener('pointerleave', () => { aim(0, 0); lastX = null; });
  addEventListener('blur', () => { aim(0, 0); lastX = null; });

  // damped spring for the "rustle" — frame-rate independent via deltaRatio
  gsap.ticker.add(() => {
    const dr = gsap.ticker.deltaRatio(60);
    const impulse = gsap.utils.clamp(-60, 60, moveX);
    moveX = 0;
    windVel += impulse * WIND.push;
    windVel += -windPos * WIND.stiffness * dr;
    windVel *= Math.pow(WIND.damping, dr);
    windPos = gsap.utils.clamp(-WIND.max, WIND.max, windPos + windVel * dr);
    if (Math.abs(windPos) < 0.0005 && Math.abs(windVel) < 0.0005) return;
    leaves.forEach(l => {
      l.setRot(windPos * 0.55 * l.k);
      l.setSkew(windPos * 0.9 * l.k);
      l.setX(windPos * 5 * l.k);
    });
  });
}

/* ------------------------------------------------------------------
   1b. Hero photos — micro interactions
     · whole hero: photos drift gently AGAINST the mouse (parallax; each has its own depth),
       so they separate from the leaf shadow, which drifts WITH the mouse
     · on hover: the frame tilts toward the cursor and lifts a touch,
       the picture inside zooms in and pans the opposite way (window effect)
------------------------------------------------------------------ */
const heroScale = () => parseFloat(root.style.getPropertyValue('--hs')) || 1;

if (!REDUCED) {
  const qt = (t, p, d) => gsap.quickTo(t, p, { duration: d, ease: 'power3.out' });

  const photos = gsap.utils.toArray('[data-photo]').map(fig => {
    const img = fig.querySelector('img');
    gsap.set(fig, { transformPerspective: 900, transformOrigin: '50% 50%' });
    gsap.set(img, { scale: 1.04 });                       // small overscan so the inner pan never shows an edge
    return {
      fig, depth: parseFloat(fig.dataset.depth) || 1,
      x: qt(fig, 'x', 1.6), y: qt(fig, 'y', 1.6),
      rx: qt(fig, 'rotationX', .8), ry: qt(fig, 'rotationY', .8), s: quickScale(fig, { duration: .8, ease: 'power3.out' }),
      ix: qt(img, 'x', 1), iy: qt(img, 'y', 1), is: quickScale(img, { duration: 1, ease: 'power3.out' }),
    };
  });

  addEventListener('pointermove', e => {
    const nx = (e.clientX / innerWidth) * 2 - 1, ny = (e.clientY / innerHeight) * 2 - 1;
    photos.forEach(p => { p.x(-nx * 12 * p.depth); p.y(-ny * 8 * p.depth); });
  }, { passive: true });

  photos.forEach(p => {
    p.fig.addEventListener('pointermove', e => {
      const r = p.fig.getBoundingClientRect();
      const u = ((e.clientX - r.left) / r.width) * 2 - 1;    // -1..1 across the photo
      const v = ((e.clientY - r.top) / r.height) * 2 - 1;
      p.ry(u * 7); p.rx(-v * 7); p.s(1.035);
      p.ix(-u * 9); p.iy(-v * 9); p.is(1.1);
    });
    p.fig.addEventListener('pointerleave', () => {
      p.ry(0); p.rx(0); p.s(1);
      p.ix(0); p.iy(0); p.is(1.04);
    });
  });
}

/* ------------------------------------------------------------------
   1c. "Book a Class" — magnetic pull + fill that grows from where the cursor entered / leaves
------------------------------------------------------------------ */
// every magnetic CTA (hero + menu panel). k converts screen px to the button's own px, whatever scale it sits in.
document.querySelectorAll('[data-magnetic]').forEach(cta => {
  const inner = cta.querySelector('[data-magnetic-inner]');
  const scaleOf = () => cta.getBoundingClientRect().width / cta.offsetWidth || 1;
  const origin = e => {                                    // cursor position inside the button, in its own px
    const r = cta.getBoundingClientRect(), k = scaleOf();
    cta.style.setProperty('--fx', ((e.clientX - r.left) / k).toFixed(1) + 'px');
    cta.style.setProperty('--fy', ((e.clientY - r.top) / k).toFixed(1) + 'px');
  };
  cta.addEventListener('pointerenter', origin);
  cta.addEventListener('pointerleave', e => {
    origin(e);
    if (!REDUCED) gsap.to([cta, inner], { x: 0, y: 0, duration: 1.1, ease: 'elastic.out(1, 0.45)', overwrite: true });
  });
  if (!REDUCED) {
    cta.addEventListener('pointermove', e => {
      const r = cta.getBoundingClientRect(), k = scaleOf();
      const dx = (e.clientX - (r.left + r.width / 2)) / k;
      const dy = (e.clientY - (r.top + r.height / 2)) / k;
      gsap.to(cta,   { x: dx * 0.28, y: dy * 0.4, duration: .5, ease: 'power3.out', overwrite: true });
      gsap.to(inner, { x: dx * 0.12, y: dy * 0.16, duration: .5, ease: 'power3.out', overwrite: true });
    });
  }
});

/* ------------------------------------------------------------------
   1d. Glazed CTA — a soft reflection glides after the cursor across the stone-like glaze
       (eased toward the pointer, kept mostly in the upper half like light on a dome; fades in/out in CSS)
------------------------------------------------------------------ */
document.querySelectorAll('.cta--glaze').forEach(cta => {
  const W = () => cta.offsetWidth, H = () => cta.offsetHeight;
  const cur = { x: W() * .5, y: H() * .3 }, tgt = { ...cur };
  let raf = 0, last = 0;
  const apply = () => { cta.style.setProperty('--gx', cur.x.toFixed(2) + 'px'); cta.style.setProperty('--gy', cur.y.toFixed(2) + 'px'); };
  const tick = now => {
    const dt = Math.min(.05, (now - (last || now)) / 1000 || .016); last = now;
    const a = REDUCED ? 1 : 1 - Math.exp(-dt / .22);        // ~0.22s lag: the light drifts after the cursor
    cur.x += (tgt.x - cur.x) * a; cur.y += (tgt.y - cur.y) * a;
    apply();
    raf = Math.abs(tgt.x - cur.x) + Math.abs(tgt.y - cur.y) > .1 ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  };
  const aim = e => {
    const r = cta.getBoundingClientRect(), k = r.width / W() || 1;     // screen px → the button's own px
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    tgt.x = Math.max(14, Math.min(W() - 14, x));
    tgt.y = H() * .28 + (y - H() * .5) * .25;                // follows the cursor, but stays near the top of the dome
    if (!raf) raf = requestAnimationFrame(tick);
  };
  cta.addEventListener('pointerenter', e => {                // start where the cursor enters (no slide-in from the middle)
    aim(e); cur.x = tgt.x; cur.y = tgt.y; apply();
  });
  cta.addEventListener('pointermove', aim);
  apply();
});

/* ------------------------------------------------------------------
   2. Hero → Manifesto
   2a. the hero stays put (pinned, no spacing) while the manifesto rises over it like a warm liquid:
       a long, soft fade edge (no hard surface) with a warm glow ahead of it;
       the hero sinks back a little and softens, the manifesto content floats up with the liquid
   2b. the manifesto pins; a scrubbed GSAP timeline carries contrast through the words, dim → solid
   2c. a blurred, breathing aura (4s in / 4s out) sits behind the centre of the stanza
       and warms up as you read — the calm point of the page
------------------------------------------------------------------ */
const hero       = document.querySelector('.sec--hero');
const heroStages = hero.querySelectorAll('.stage');
const heroLayers = hero.querySelectorAll('[data-hero-layer]');   // full-screen layers outside the scaled canvas (museum)
const veil       = hero.querySelector('[data-veil]');

const sec        = document.querySelector('.sec--manifesto');
const canvasM    = sec.querySelector('.canvas--manifesto');
const linesEl    = sec.querySelector('[data-lines]');
const lineEls    = [...linesEl.querySelectorAll('.line')];
const sunline    = sec.querySelector('[data-sunline]');
const rail       = sec.querySelector('.rail');
const railFill   = sec.querySelector('[data-railfill]');
const counter    = sec.querySelector('[data-counter]');
const closing    = sec.querySelector('[data-closing]');
const closingIt  = closing.querySelectorAll('[data-closing-item]');
const markWrap   = sec.querySelector('[data-markers]');
const aura       = sec.querySelector('[data-aura]');
const auraBreath = sec.querySelector('[data-aura-breath]');
const sand       = sec.querySelector('[data-sand]');

const LINE_GAP = 79;          // 65px line + 14px gap (Figma)
const FIRST_Y  = 222;         // centre of line 1 on the canvas
const SUN_LINE = 2;           // the sunlight node in Figma sits on line 3

/* ---- words ---- */
const words = [];
lineEls.forEach((el, li) => {
  const parts = el.textContent.trim().split(' ');
  el.textContent = '';
  parts.forEach((t, i) => {
    const s = document.createElement('span');
    s.className = 'w'; s.textContent = t; s.dataset.line = li;
    el.appendChild(s);
    if (i < parts.length - 1) el.appendChild(document.createTextNode(' '));
    words.push(s);
  });
});


/* ---- rail markers ---- */
const marks = lineEls.map((_, i) => {
  const m = document.createElement('div');
  m.className = 'marker';
  m.style.top = (FIRST_Y + i * LINE_GAP) + 'px';
  m.innerHTML = '<img class="off" src="assets/marker-off.svg" alt=""><img class="on" src="assets/marker-on.svg" alt="">';
  markWrap.appendChild(m);
  return m;
});
new Image().src = 'assets/marker-active.svg'; // preload

/* ---- breathing: sunlight + aura ---- */
if (!REDUCED) {
  const ambient = [
    gsap.fromTo(sunline.querySelector('img'),
      { scaleX: .96, scaleY: .9, opacity: .75 },
      { scaleX: 1.04, scaleY: 1.1, opacity: 1, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
    // one breath = 4s in + 4s out — slow enough to breathe along with
    gsap.fromTo(auraBreath, { scale: .86, opacity: .6 },
      { scale: 1.12, opacity: 1, duration: 4, ease: 'sine.inOut', yoyo: true, repeat: -1 }),
    // the three colours drift around each other so the glow never looks static
    ...[...auraBreath.querySelectorAll('.aura__blob')].map((b, i) =>
      gsap.to(b, { x: [26, -22, 18][i], y: [-10, 12, 8][i], rotation: [8, -10, 6][i],
        duration: [7, 9, 11][i], ease: 'sine.inOut', yoyo: true, repeat: -1 })),
  ];
  // only while the manifesto is on screen (big blurred layers: no reason to keep them moving out of sight)
  new IntersectionObserver(([e]) => ambient.forEach(t => e.isIntersecting ? t.resume() : t.pause())).observe(sec);
}
// the aura stays centred behind the stanza (line 3 is the middle line)
gsap.set(aura, { x: 720, y: FIRST_Y + 2 * LINE_GAP, opacity: .45 });
gsap.set(closingIt, { autoAlpha: 0, y: 14 });

/* ---- 2b. the reading timeline ----
   One GSAP timeline holds the whole reading. Lenis smooths the scroll and ScrollTrigger scrubs the timeline
   with extra inertia (scrub: 1.2), so however hard
   you flick the scroll, GSAP eases the playhead toward it — colour never jumps, it keeps gliding and settles.
   Each word tweens its own colour dim → ink over 1 unit with a sine ease, and the words start 0.2 units apart,
   so ~5 words are always mid-fade: a soft band of contrast travels through the text.               */
const WORD_DUR = 1, WORD_GAP = 0.2, T0 = 0.15;
const wordsEnd = T0 + (words.length - 1) * WORD_GAP + WORD_DUR;
const INK_HEX = '#181716';

const reading = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
  .to(words, { color: INK_HEX, duration: WORD_DUR, ease: 'sine.inOut', stagger: WORD_GAP }, T0)
  // rail fill tracks the reading head, line by line
  .fromTo(railFill, { scaleY: 0 }, { scaleY: 1, duration: wordsEnd - T0 - WORD_DUR / 2 }, T0 + WORD_DUR / 2)
  // the glow warms up as you read…
  .to(aura, { opacity: 1, duration: wordsEnd }, 0)
  // …and opens a little wider at the end — the calm point
  .to(aura, { scale: 1.25, duration: 1.4, ease: 'sine.inOut' }, wordsEnd - .4)
  .to(closingIt, { autoAlpha: 1, y: 0, duration: 1.1, ease: 'power2.out', stagger: .3 }, wordsEnd + .1)
  .to({}, { duration: .8 });                                // a short rest before the section lets go

// rail markers + counter follow the word that is currently half-way through its fade
let lastActive = -1;
function syncMarkers() {
  const head = (reading.time() - T0 - WORD_DUR / 2) / WORD_GAP;
  const idx = gsap.utils.clamp(0, words.length - 1, Math.floor(head));
  const active = head < 0 ? 0 : +words[idx].dataset.line;
  if (active === lastActive) return;
  lastActive = active;
  marks.forEach((m, i) => {
    m.classList.toggle('is-on', i <= active);
    m.classList.toggle('is-active', i === active);
    m.querySelector('.on').src = i === active ? 'assets/marker-active.svg' : 'assets/marker-on.svg';
  });
  counter.textContent = String(active + 1).padStart(2, '0') + ' / 05';
}
reading.eventCallback('onUpdate', syncMarkers);
syncMarkers();

/* ---- scroll wiring ---- */
const canvasH = () => 960 * (root.clientWidth / 1440);
const manifestoStart = () => `top+=${lipH() + Math.max(0, (canvasH() - innerHeight) / 2)} top`;

// ?p=0.45 → freeze the manifesto reading state (for snapshots / review)
const fixedP = new URLSearchParams(location.search).get('p');
if (fixedP !== null) {
  reading.progress(parseFloat(fixedP));
} else {
  // desktop only for now — below 1025px the page shows the "desktop only" notice instead
  gsap.matchMedia().add('(min-width: 1025px)', () => {
    // 2a. hero holds while the liquid covers it
    ScrollTrigger.create({
      trigger: hero, start: 'top top',
      end: () => '+=' + (hero.offsetHeight + lipH()),
      pin: true, pinSpacing: false, invalidateOnRefresh: true,
    });
    const rise = { trigger: sec, start: 'top bottom', end: () => `top+=${lipH()} top`, invalidateOnRefresh: true };
    gsap.timeline({ scrollTrigger: { ...rise, scrub: lenis ? 0.6 : 1.2 } })
      .fromTo(heroStages, { scale: 1, y: 0 }, { scale: .94, y: -70, ease: 'none' }, 0)
      .fromTo(heroLayers, { scale: 1, y: 0 }, { scale: .94, y: () => -70 * heroScale(), ease: 'none' }, 0)
      .fromTo(veil, { opacity: 0 }, { opacity: .55, ease: 'none' }, 0)
      // the sand arrives with the liquid: a long top fade that only closes once the canvas top has left the
      // screen (spans the whole rise, linear), so its top edge is never seen as a line
      .fromTo(sand, { '--sand-fade': '760px', opacity: .2 }, { '--sand-fade': '0px', opacity: 1, ease: 'none', duration: 1.35 }, 0)
      .fromTo([linesEl, rail, markWrap, counter], { y: 160, opacity: 0 },
        { y: 0, opacity: 1, ease: 'power2.out', stagger: .05 }, .2);

    // 2b. pinned reading, scrubbed with inertia
    ScrollTrigger.create({
      trigger: sec, pin: true,
      start: manifestoStart, end: '+=280%',
      invalidateOnRefresh: true,
      animation: reading,
      // Lenis smooths the scroll itself; the scrub adds a gentle extra glide on the colours on top of it
      scrub: REDUCED ? true : lenis ? 1.2 : 2,
    });
  });
}

/* ------------------------------------------------------------------
   Sticky header: the Menu text follows the section under it — ink on light sections, blush on dark ones
   (sections marked data-nav-tone="dark"). Reads what is actually painted under the button, so sections that
   rise over each other (Studio over Teachers, FAQ over Pricing) switch it at the right moment.
------------------------------------------------------------------ */
(() => {
  const head = document.querySelector('.header');
  const btn = head && head.querySelector('.menu');
  if (!btn) return;
  let light = null, queued = false;
  const check = () => {
    queued = false;
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    let sec = null;
    for (const el of document.elementsFromPoint(x, y)) {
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

/* ------------------------------------------------------------------
   4. Menu panel (Figma 1220:2259)
   Sits 40px from the top and 40px from the right. Opens with a clip mask that grows slowly from a hairline at its
   top-right corner into the whole panel, its corners easing from sharp to 12px round on the way.
   Its rows fade up one after another; Close / Esc / a click outside slides it back out.
   While it's open the page doesn't scroll (Lenis stopped) and focus stays inside.
------------------------------------------------------------------ */
(() => {
  const panel = document.querySelector('[data-menu]');
  const openBtn = document.querySelector('[data-menu-open]');
  if (!panel || !openBtn) return;
  const card = panel.querySelector('[data-menu-card]');
  const items = panel.querySelectorAll('[data-menu-item]');
  let isOpen = false;

  // arrival: a clip mask opens slowly from the Menu button's spot (top-right corner) until it is the whole panel.
  // Built on each open with plain px values (GSAP can't interpolate calc() inside inset()).
  gsap.set(items, { autoAlpha: 0, y: 14 });
  let tl = null;
  function buildTimeline() {
    // the card hugs its content: measure the inner layout (design px, unaffected by the scale) and fit it to the screen
    const k = parseFloat(root.style.getPropertyValue('--hs')) || 1;
    const mh = card.querySelector('.menu-panel__inner').offsetHeight;
    root.style.setProperty('--mh', mh + 'px');
    root.style.setProperty('--ms', Math.min(k, (innerHeight - 80 * k) / mh).toFixed(5));
    const w = card.offsetWidth, h = card.offsetHeight;
    // starts (and ends) as a hairline 2px tall across the Menu button's width, faded out — never a solid blob
    const bw = Math.min(w, 104 * k), bh = 2;
    // the mask goes from sharp (0px) to the panel's 12px corners while it opens (radius scaled like the panel)
    const r = 12 * (parseFloat(root.style.getPropertyValue('--ms')) || 1);
    const from = `inset(0px 0px ${(h - bh).toFixed(1)}px ${(w - bw).toFixed(1)}px round 0px)`;
    const to = `inset(0px 0px 0px 0px round ${r.toFixed(2)}px)`;
    if (tl) tl.kill();
    tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
      .fromTo(card, { clipPath: from }, { clipPath: to, duration: REDUCED ? .01 : 1.3, ease: 'power3.inOut' }, 0)
      .fromTo(card, { opacity: 0 }, { opacity: 1, duration: REDUCED ? .01 : .35, ease: 'power1.out' }, 0)
      .fromTo(card.querySelector('.menu-panel__bg'), { scale: 1.12 }, { scale: 1, duration: REDUCED ? .01 : 1.4, ease: 'power2.out' }, 0)
      .fromTo(items, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: REDUCED ? .01 : .6, stagger: REDUCED ? 0 : .035 }, REDUCED ? 0 : .55)
      .fromTo(openBtn, { autoAlpha: 1 }, { autoAlpha: 0, duration: .3, ease: 'power1.out' }, 0);   // crossfades back as the panel closes
  }

  function open() {
    if (isOpen) return;
    isOpen = true;
    panel.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    lenis && lenis.stop();
    buildTimeline();                                            // sizes may have changed since last time
    tl.timeScale(1).play();
    panel.querySelector('.menu-close').focus({ preventScroll: true });
  }
  function close(then) {
    if (!isOpen) return;
    isOpen = false;
    openBtn.setAttribute('aria-expanded', 'false');
    tl.timeScale(1.6).reverse();
    tl.eventCallback('onReverseComplete', () => {
      panel.hidden = true;
      lenis && lenis.start();
      openBtn.focus({ preventScroll: true });
      tl.eventCallback('onReverseComplete', null);
      if (then) then();
    });
  }

  openBtn.addEventListener('click', open);
  panel.querySelectorAll('[data-menu-close]').forEach(el => el.addEventListener('click', () => close()));
  addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {                                     // keep focus inside the panel
      const f = [...card.querySelectorAll('a[href], button')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // in-page links close the panel first, then glide to their section
  panel.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const id = a.getAttribute('href');
    e.preventDefault();
    if (id === '#') { close(); return; }                       // section not built yet
    close(() => {
      let top = document.querySelector(id)?.getBoundingClientRect().top + scrollY;
      // sections that rise over the previous one are fully up when that section's pin ends
      const under = { '#studio': 'sec--ch5' }[id];
      if (under) {
        const pin = ScrollTrigger.getAll().find(t => t.pin && t.trigger.classList.contains(under));
        if (pin) top = pin.end;
      }
      if (lenis) lenis.scrollTo(top, { duration: 2.2, easing: t => 1 - Math.pow(2, -10 * t) });
      else window.scrollTo(0, top);
    });
  }));
})();

/* ------------------------------------------------------------------
   5. Scroll weight — sections marked data-scroll-weight=".5" feel heavier while they're on screen.
   Nothing is pinned: Lenis simply moves the page less per wheel / trackpad step there. The weight ramps in
   smoothly as the section enters, is strongest (×(1 − weight)) while it fills the screen and ramps out as it
   leaves, so the reader slows down there without ever feeling the page stop.
------------------------------------------------------------------ */
if (lenis) {
  const base = { wheel: lenis.options.wheelMultiplier, touch: lenis.options.touchMultiplier };
  const weights = new Map();
  const apply = () => {
    const w = Math.max(0, ...weights.values());
    lenis.options.wheelMultiplier = base.wheel * (1 - w);
    lenis.options.touchMultiplier = base.touch * (1 - w);
  };
  const shape = p => Math.min(1, Math.sin(Math.PI * gsap.utils.clamp(0, 1, p)) * 1.7);   // smooth ramp, flat top
  gsap.matchMedia().add('(min-width: 1025px)', () => {
    document.querySelectorAll('[data-scroll-weight]').forEach(sec => {
      const max = gsap.utils.clamp(0, .85, parseFloat(sec.dataset.scrollWeight) || .5);
      ScrollTrigger.create({
        trigger: sec, start: 'top 80%', end: 'bottom 20%',
        refreshPriority: -1,                     // measured after the pins further down (Teachers' hand-off pin)
        onUpdate: self => { weights.set(sec, max * shape(self.progress)); apply(); },
        onToggle: self => { if (!self.isActive) { weights.set(sec, 0); apply(); } },
      });
    });
    return () => { weights.clear(); apply(); };
  });
}

document.fonts.ready.then(() => ScrollTrigger.refresh());
