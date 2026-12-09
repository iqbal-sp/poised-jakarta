/* Poised — The Studio, PHONE + TABLET (m-studio.html). Figma: "MOBILE · 390 — Studio · vertical scroll" (1561:2280).
   The shared m.html pieces (no hover on touch, the Menu's tone, the floating Back to top) are copied from m-contact.js;
   the menu itself is m-menu.js. Then:
   - hero: as on desktop, soft and gradual — the room is dark, the picture light warms up and pours onto the gilded
     frame, the photo surfaces, the room comes up, the title rises line by line; the frames and text sit in a 390 × 844
     frame fitted to the screen (--k). CSS light only (no WebGL on phones).
   - the hand-over: the hero stays put (sticky) and the gallery rises over it inside a dome — a cream cap that is a
     half circle as it comes up and flattens as it covers the hero; meanwhile the hero's frames drift up a little and
     its text a little faster. Normal scrolling: nothing is pinned.
   - the gallery: a vertical scroll in a 390-wide column (--kc, up to 1.75× on tablets). The room's name stays in the
     middle of the screen (sticky); when the next room's photos reach the middle it swaps letter by letter — the old
     letters drop out downwards, the new ones drop in from above in one even left-to-right wave, a letter only entering
     its column once the old ones there have gone (GSAP SplitText; Svetze's kerning kept). Scrolling back: the other way.
     Each photo opens like a blind as it comes up (big: from the top, small: from the bottom) and then floats gently.
   Reduced motion: no arrival, no drift, no float; the dome stays flat; the title simply swaps. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;

  /* no hover effects on touch screens (as m-contact.js) */
  (function noHover() {
    const split = sel => {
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
        if (r.cssRules && !r.selectorText) { walk(r); continue; }
        if (!r.selectorText || !r.selectorText.includes(':hover')) continue;
        const keep = split(r.selectorText).filter(x => !x.includes(':hover'));
        if (keep.length) r.selectorText = keep.join(', '); else list.deleteRule(i);
      }
    };
    for (const sh of document.styleSheets) { try { walk(sh); } catch (e) { /* another origin */ } }
  })();

  // wider than a tablet → the desktop Studio page
  matchMedia('(min-width: 1025px)').addEventListener('change', e => { if (e.matches) location.replace('studio.html' + location.search + location.hash); });

  const hero = $('[data-ms-hero]'), gal = $('[data-ms-gal]'), cap = $('[data-ms-cap]');
  const header = $('[data-m-header]'), footer = $('.m-ft');
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

  /* ---------------- fit: the hero frame to the screen, the gallery column to the width ---------------- */
  let vw = 0, vh = 0, k = 1, kc = 1;
  const fit = () => {
    vw = root.clientWidth; vh = innerHeight;
    k = Math.min(vw / 390, vh / 844);
    kc = Math.min(vw / 390, 1.75);
    root.style.setProperty('--k', k.toFixed(5));
    /* the hero frame spans the whole screen width (in design px): text on the left gutter, oval on the right edge,
       gilded frame centred — no empty side bands on tablets */
    root.style.setProperty('--cw', (vw / k).toFixed(2));
    root.style.setProperty('--tx', (vw >= 768 ? 40 / k : 24).toFixed(2));
    root.style.setProperty('--kc', kc.toFixed(5));
  };
  fit();

  /* ---------------- the Menu's tone: light over the hero (until the gallery covers it) and the footer ---------------- */
  const tone = () => {
    const y = 34;
    const g = gal.getBoundingClientRect(), f = footer.getBoundingClientRect();
    const overHero = g.top - cap.offsetHeight * capScale > y;          // the dome hasn't reached the Menu yet
    const overFoot = f.top <= y && f.bottom >= y;
    header.classList.toggle('is-light', overHero || overFoot);
  };

  /* ---------------- the floating Back to top (as m-contact.js) ---------------- */
  $$('[data-m-top]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); }));
  {
    const fab = $('[data-m-totop]'), ownLink = $('.m-ft__meta [data-m-top]');
    let footIn = false, ticking = false, lastY = scrollY, up = false;
    const sync = () => {
      ticking = false;
      const y = scrollY;
      if (Math.abs(y - lastY) > 6) { up = y < lastY; lastY = y; }
      const on = up && y > innerHeight * 1.5 && !footIn;
      if (on === fab.classList.contains('is-on')) return;
      fab.classList.toggle('is-on', on);
      fab.tabIndex = on ? 0 : -1;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(sync); } }, { passive: true });
    if (ownLink) new IntersectionObserver(([e]) => { footIn = e.isIntersecting; sync(); }).observe(ownLink);
    sync();
  }

  /* ---------------- hero: arriving (needs GSAP; without it the hero simply shows) ---------------- */
  const G = typeof gsap !== 'undefined';
  const heroWall = $('[data-ms-wall]'), dusk = $('[data-ms-dusk]'), cone = $('[data-ms-cone]');
  const pic = $('[data-ms-pic]'), veil = $('[data-ms-veil]');
  const accents = $$('.ms-frame--oval [data-ms-in]');
  const lines = $$('.ms-line > span'), ups = $$('[data-ms-up]');
  const heroFrames = $$('[data-ms-frame]').map(f => ({ el: f, d: parseFloat(f.dataset.depth) || 1 }));
  const heroText = $('[data-ms-text]');
  if (G && !REDUCED) {
    // a shorter arrival (≈2s instead of ≈5s, user 2026-12-10), as studio-page.js
    gsap.set(dusk, { opacity: .55 });
    gsap.set(cone, { opacity: 0, scaleY: .7, scaleX: .88 });
    gsap.set(veil, { opacity: .6 });
    gsap.set(pic, { scale: 1.04 });
    gsap.set(heroWall, { scale: 1.015 });
    gsap.set(accents, { opacity: 0 });
    gsap.set(lines, { yPercent: 108 });
    gsap.set(ups, { y: 14, opacity: 0 });
    const breathe = () => gsap.to(cone, { opacity: .7, duration: 5.5, ease: 'sine.inOut', yoyo: true, repeat: -1 });
    Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 600))]).then(() => {
      gsap.timeline({ onComplete: breathe })
        .to(cone, { opacity: .95, scaleY: 1, scaleX: 1, duration: 1.4, ease: 'sine.inOut' }, 0)
        .to(veil, { opacity: 0, duration: 1.3, ease: 'sine.inOut' }, .1)
        .to(pic, { scale: 1, duration: 2, ease: 'power2.out' }, 0)
        .to(dusk, { opacity: 0, duration: 1.3, ease: 'sine.inOut' }, .15)
        .to(heroWall, { scale: 1, duration: 2.2, ease: 'power2.out' }, 0)
        .to(lines, { yPercent: 0, duration: 1.2, ease: 'expo.out', stagger: .1 }, .3)
        .to(ups, { y: 0, opacity: 1, duration: 1, ease: 'power3.out', stagger: .08 }, .5)
        .to(accents, { opacity: 1, duration: 1.4, ease: 'sine.inOut', stagger: .2 }, .6);
    });
  }

  /* ---------------- the title: split into letters, kerning kept ---------------- */
  const title = $('[data-ms-title]');
  const tWords = $$('[data-ms-tword]', title);
  const names = tWords.map(w => $('[data-ms-tname]', w));
  const OUT = 110, WAVE = .0009, D_OUT = .45, D_IN = .95, GAP = .03;  // WAVE: s per css px across the title
  let letters = [], splits = [];
  const split = () => {
    splits.forEach(s => s.revert()); splits = [];
    letters = names.map(name => {
      const tn = name.firstChild, r0 = name.getBoundingClientRect();
      const ratio = name.offsetWidth / (r0.width || 1);
      const range = document.createRange(), kerned = [];
      for (let i = 0; i < tn.length; i++) { range.setStart(tn, i); range.setEnd(tn, i + 1); kerned.push((range.getBoundingClientRect().left - r0.left) * ratio); }
      if (!G || typeof SplitText === 'undefined') return [{ el: name, x0: -name.offsetWidth / 2, x1: name.offsetWidth / 2 }];
      const st = SplitText.create(name, { type: 'chars', mask: 'chars', charsClass: 'ms-ch' });
      splits.push(st);
      const boxes = st.chars.map(c => (c.parentElement !== name ? c.parentElement : c));
      const base = name.getBoundingClientRect().left;
      const lefts = boxes.map(b => (b.getBoundingClientRect().left - base) * ratio);
      for (let i = 1; i < boxes.length; i++) {
        const m = (kerned[i] - kerned[i - 1]) - (lefts[i] - lefts[i - 1]);
        if (Math.abs(m) > .05) boxes[i].style.marginLeft = `calc(${m.toFixed(2)}px - .06em)`;
      }
      const w = name.offsetWidth;
      return st.chars.map((c, i) => ({ el: c, x0: boxes[i].offsetLeft - w / 2, x1: boxes[i].offsetLeft + boxes[i].offsetWidth - w / 2 }));
    });
    if (G) letters.flat().forEach(l => gsap.set(l.el, { yPercent: -OUT, rotation: 0 }));
  };
  if (G) gsap.set(tWords, { xPercent: -50 });
  else tWords.forEach(w => { w.style.transform = 'translateX(-50%)'; });

  let shown = -1, lastSwap = -9;
  // to = a room (0…4) or −1 (none: before the first room / after the last); dir: 1 scrolling down, −1 up
  const showTitle = (to, dir) => {
    if (!G) { tWords.forEach((w, i) => { w.style.opacity = i === to ? 1 : 0; }); shown = to; return; }
    const up = dir >= 0 ? 1 : -1;
    if (REDUCED) {
      letters.forEach((ls, i) => ls.forEach(l => { gsap.killTweensOf(l.el); gsap.set(l.el, { yPercent: i === to ? 0 : -OUT, rotation: 0 }); }));
      shown = to; return;
    }
    const now = gsap.ticker.time, fast = now - lastSwap < .8;
    lastSwap = now;
    const wave = fast ? WAVE * .35 : WAVE, dOut = fast ? .3 : D_OUT, dIn = fast ? .65 : D_IN, turn = fast ? 0 : 1;
    const X0 = -vw / 2;
    const gone = [];
    letters.forEach((ls, i) => {
      if (i === to) return;
      ls.forEach(l => {
        if (l.outTween && l.outTween.isActive()) { gone.push({ x0: l.x0, x1: l.x1, t: Math.max(0, l.outEnd - now) }); return; }
        const y = +gsap.getProperty(l.el, 'yPercent');
        gsap.killTweensOf(l.el); l.outTween = null;
        if (Math.abs(y) >= OUT - .5) { gsap.set(l.el, { yPercent: -OUT, rotation: 0 }); return; }
        const delay = Math.max(0, (l.x0 - X0) * wave);
        l.outEnd = now + delay + dOut;
        l.outTween = gsap.to(l.el, { yPercent: up * OUT, rotation: up * 5 * turn, duration: dOut, ease: 'power2.in', delay,
          onComplete: () => { l.outTween = null; gsap.set(l.el, { yPercent: -OUT, rotation: 0 }); } });
        gone.push({ x0: l.x0, x1: l.x1, t: delay + dOut });
      });
    });
    if (to >= 0) {
      const incoming = letters[to].map(l => {
        const y = +gsap.getProperty(l.el, 'yPercent');
        gsap.killTweensOf(l.el); l.outTween = null;
        const base = Math.max(0, (l.x0 - X0) * wave);
        let need = 0;
        for (const g of gone) if (g.x0 < l.x1 + 6 && g.x1 > l.x0 - 6) need = Math.max(need, g.t + GAP);
        return { l, inView: Math.abs(y) < OUT - .5, base, need };
      });
      // one even wave, shifted by a single shared delay so no letter shows up alone and none meets an old one
      const shift = Math.max(gone.length ? (fast ? .04 : .1) : 0, ...incoming.filter(o => !o.inView).map(o => o.need - o.base));
      incoming.forEach(({ l, inView, base }) => {
        if (!inView) gsap.set(l.el, { yPercent: -up * OUT, rotation: -up * 7 * turn });
        gsap.to(l.el, { yPercent: 0, rotation: 0, duration: dIn, ease: 'expo.out', delay: inView ? 0 : base + shift,
          onComplete: () => gsap.set(l.el, { clearProps: 'transform' }) });
      });
    }
    shown = to;
  };

  /* ---------------- scroll: the dome, the hero's drift, the photos, the title ---------------- */
  const rooms = $$('[data-ms-room]');
  const photos = $$('[data-ms-photo]').map((el, i) => ({ el, inner: el.firstElementChild, big: el.classList.contains('ms-photo--big'), phase: i * 1.7, v: -1 }));
  let capScale = 1, room = -1, lastY = scrollY, galIn = false, running = false;

  const frame = time => {
    const t = (time || performance.now()) / 1000;
    const g = gal.getBoundingClientRect();
    const capH = cap.offsetHeight;
    // the dome: 0 while its peak waits at the bottom of the screen, 1 when the gallery's top reaches the top
    const p = clamp01((vh + capH - g.top) / (vh + capH));
    capScale = REDUCED ? 0 : Math.pow(1 - p, 1.15);
    cap.style.transform = `scaleY(${capScale.toFixed(4)})`;
    // the hero: its wall stays; what hangs on it drifts up a little (text faster), in the fitted frame's own px
    if (!REDUCED) {
      heroFrames.forEach(f => { f.el.style.transform = p ? `translate3d(0,${(-p * 90 * f.d).toFixed(2)}px,0)` : ''; });
      heroText.style.transform = `scale(var(--k,1)) translate3d(0,${(-p * 170).toFixed(2)}px,0)`;
    }
    hero.style.visibility = g.top <= -2 ? 'hidden' : '';             // covered: nothing to paint underneath
    // photos: open like a blind as they come up, then float
    for (const ph of photos) {
      const r = ph.el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) continue;
      const v = REDUCED ? 1 : 1 - Math.pow(1 - clamp01((vh * .96 - r.top) / (vh * .38)), 3);
      if (Math.abs(v - ph.v) > .001) {
        const hide = ((1 - v) * 100).toFixed(2) + '%';
        ph.el.style.clipPath = ph.big ? `inset(0 0 ${hide} 0)` : `inset(${hide} 0 0 0)`;
        ph.v = v;
      }
      const fy = REDUCED ? 0 : Math.sin(t * .23 * Math.PI * 2 + ph.phase) * 5 * kc;
      ph.inner.style.transform = `translate3d(0,${fy.toFixed(2)}px,0) scale(${(1 + .12 * (1 - v)).toFixed(4)})`;
    }
    // the title: the room whose band (y 332 of 660 in its block) is nearest the middle of the screen
    let best = -1, bd = Infinity;
    rooms.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.top + 332 * kc - vh / 2);
      if (d < bd) { bd = d; best = i; }
    });
    if (bd > 330 * kc) best = -1;                                       // between the gallery's edges and the rooms
    if (best !== room) { const dir = scrollY >= lastY ? 1 : -1; room = best; showTitle(best, best === -1 ? -dir : dir); }
    lastY = scrollY;
    tone();
  };
  const loop = time => { if (!galIn) { running = false; return; } frame(time); requestAnimationFrame(loop); };
  const kick = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
  // while the gallery (or its dome) is on screen the loop runs (the photos float); otherwise the scroll drives one frame
  new IntersectionObserver(([e]) => { galIn = e.isIntersecting; if (galIn) kick(); }, { rootMargin: '50% 0px' }).observe(gal);
  addEventListener('scroll', () => { if (!galIn) requestAnimationFrame(frame); }, { passive: true });
  let rt;
  // a new width (rotation, tablet split view): the title's size changes, so re-split it and show the room again
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { const w = vw; fit(); if (w !== vw) { split(); room = -2; } frame(); }, 150); });

  document.fonts.ready.then(() => { split(); title.classList.add('is-ready'); room = -2; frame(); });
  frame();
})();
