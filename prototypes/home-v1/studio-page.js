/* Poised — Studio page (studio.html)
   main.js is written for the Home page (it needs the hero + manifesto), so this file carries the shared pieces the
   page needs — smooth scroll, the canvas fit, the sticky Menu's tone, the menu panel, the glazed pill's sheen (as
   contact.js) — plus the hero (Figma 1519:2333 "Classic wall + framed photos"):
   - arriving (soft and gradual, no hard cuts): the room is dark; the brass picture light warms up and pours down onto
     the gilded frame, the focus photo surfaces from the dark and settles, then the room comes up around it; the title
     rises line by line, the crumbs and the line underneath follow, the accents come out of the dark last. The light
     then keeps breathing slowly.
   - the cursor (fine pointers): over the focus photo a glare glides across the glass after the cursor; a hovered
     accent comes a little out of the shade. The frames themselves stay still (the user removed the swing).
   - scroll: as the hero leaves, the frames sink at different speeds (accents faster) and the title lifts away. */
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
  root.style.setProperty('--hw', (w / hs).toFixed(2) + 'px');     // the hero canvas grows to fill the screen (main.js)
  root.style.setProperty('--hh', (h / hs).toFixed(2) + 'px');
  const mh = parseFloat(root.style.getPropertyValue('--mh')) || 735;
  root.style.setProperty('--ms', Math.min(hs, (h - 80 * hs) / mh).toFixed(5));
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { ScrollTrigger.refresh(); lenis && lenis.resize(); }, 150);
}
fit();
new ResizeObserver(() => fit()).observe(root);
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
  // "Studio" is this page: just close the panel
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


/* ---- HERO ---- */
(() => {
  const sh = document.querySelector('[data-sh]');
  if (!sh) return;
  const sec = sh.closest('.sec');
  const $ = s => sh.querySelector(s), $$ = s => [...sh.querySelectorAll(s)];
  const wall = $('[data-sh-wall]');
  const dusk = $('[data-sh-dusk]');
  const cone = $('[data-sh-cone]');
  const frames = $$('[data-sh-frame]');
  const focus = $('.sh-frame--focus');
  const pic = $('[data-sh-pic]'), veil = $('[data-sh-veil]'), glare = $('[data-sh-glare]');
  const accents = $$('.sh-frame--oval [data-sh-in], .sh-frame--walnut [data-sh-in]');
  const lines = $$('.sh-line > span');
  const ups = $$('[data-sh-up]');
  // the picture light's level, 0 (off) → 1 (on); the WebGL light (studio-light.js) reads it, the CSS pool follows it
  const lamp = window.poisedStudioLamp = { on: 0 };
  if (REDUCED) { gsap.set(cone, { opacity: .8 }); lamp.on = 1; return; }

  /* ---- arriving: soft and gradual — the lamp warms up first, then the room comes up around it ---- */
  // 2026-12-10 (user: the content took too long to show): the same story, told in ≈2s instead of ≈5s — the room starts
  // dimmed (not dark), the lamp, photo and room come up together, the text follows right after
  gsap.set(dusk, { opacity: .55 });
  gsap.set(cone, { opacity: 0, scaleY: .7, scaleX: .88 });
  gsap.set(veil, { opacity: .6 });
  gsap.set(pic, { scale: 1.04 });
  gsap.set(wall, { scale: 1.015 });
  gsap.set(accents, { opacity: 0 });
  gsap.set(lines, { yPercent: 108 });
  gsap.set(ups, { y: 18, opacity: 0 });
  const breathe = () => gsap.to(cone, { opacity: .68, duration: 5.5, ease: 'sine.inOut', yoyo: true, repeat: -1 });
  // start once the two brand fonts are in (they're preloaded), but never wait longer than .6s for them
  Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 600))]).then(() => {
    gsap.timeline({ onComplete: breathe })
      // the picture light warms up and pours down onto the gilded frame
      .to(cone, { opacity: .95, scaleY: 1, scaleX: 1, duration: 1.4, ease: 'sine.inOut' }, 0)
      .to(lamp, { on: 1, duration: 1.4, ease: 'sine.inOut' }, 0)
      // the photo surfaces from the shade under it, settling as if the eye adjusts
      .to(veil, { opacity: 0, duration: 1.3, ease: 'sine.inOut' }, .1)
      .to(pic, { scale: 1, duration: 2, ease: 'power2.out' }, 0)
      // the room comes up around it
      .to(dusk, { opacity: 0, duration: 1.3, ease: 'sine.inOut' }, .15)
      .to(wall, { scale: 1, duration: 2.2, ease: 'power2.out' }, 0)
      .to(lines, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: .1 }, .3)
      .to(ups, { y: 0, opacity: 1, duration: 1, ease: 'power3.out', stagger: .08 }, .5)
      .to(accents, { opacity: 1, duration: 1.4, ease: 'sine.inOut', stagger: .2 }, .6);
  });

  /* ---- the cursor (fine pointers): glare on the glass, accents out of the shade ---- */
  if (!matchMedia('(pointer: fine)').matches) return;

  // is the cursor over a frame? (the visible frame, not the feathered wall around it)
  const hangs = frames.map(f => ({ f, near: false }));
  const inner = { 'sh-frame--focus': [.2, .2, .8, .78], 'sh-frame--oval': [.2, .14, .8, .86], 'sh-frame--walnut': [.18, .16, .82, .8] };
  const over = (h, x, y) => {
    const r = h.f.getBoundingClientRect();
    const k = inner[[...h.f.classList].find(c => inner[c])];
    return x > r.left + r.width * k[0] && x < r.left + r.width * k[2] && y > r.top + r.height * k[1] && y < r.top + r.height * k[3];
  };

  // glare: eased toward the cursor's x across the photo
  const gx = { v: .5 };
  const glideGlare = gsap.quickTo(gx, 'v', { duration: 1.1, ease: 'power3.out', onUpdate: () => glare.style.setProperty('--gx', gx.v.toFixed(3)) });
  const photo = focus.querySelector('.sh-photo');

  sec.addEventListener('pointermove', e => {
    for (const h of hangs) {
      const near = over(h, e.clientX, e.clientY);
      if (near !== h.near) { h.near = near; h.f.classList.toggle('is-near', near); }
    }
    if (focus.classList.contains('is-near')) {
      const r = photo.getBoundingClientRect();
      glideGlare(Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)));
    }
  });
  sec.addEventListener('pointerleave', () => {
    hangs.forEach(h => { if (h.near) { h.near = false; h.f.classList.remove('is-near'); } });
  });
})();

/* ---- scroll: as the hero leaves, the frames (and the lamp's pool with the focus frame) sink at their own speeds ---- */
(() => {
  const sh = document.querySelector('[data-sh]');
  if (!sh || REDUCED) return;
  const sec = sh.closest('.sec');
  if (sec.closest('[data-run]')) return;                             // in the run, the hero leaves sideways (studio-gallery.js)
  const st = () => ({ trigger: sec, start: 'top top', end: 'bottom top', scrub: true });
  sh.querySelectorAll('[data-sh-frame]').forEach(f => gsap.to(f, { y: 90 * (parseFloat(f.dataset.depth) || 1), ease: 'none', scrollTrigger: st() }));
  gsap.to(sh.querySelector('.stage--light'), { y: 90 * .55, ease: 'none', scrollTrigger: st() });
  gsap.to(sh.querySelector('.stage--front'), { y: -60, opacity: .2, ease: 'none', scrollTrigger: st() });
})();
