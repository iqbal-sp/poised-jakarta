/* Poised — Ch10 · You, community wheel (Figma 1453:2079 "Community Wheel B (light)")
   Quote on the left, a wheel of Instagram moments turning in from the right edge, two embossed words in the paper.

   Motion
   - ambient: the wheel turns clockwise, one turn per 90 s (as in Figma). The slice passing 9 o'clock — the one closest
     to the quote — eases its photo in to 1.07 and back over ±24° (≈ 6 s each way). Hovering the wheel slows it right
     down (eased), so a photo can be read or clicked; leaving lets it pick up again. Runs only while the section is on
     screen; nothing turns under prefers-reduced-motion.
   - arriving: the embossed words surface slowly out of the paper, the wheel swings in the last 24° while its slices
     appear one after another, the quote rises line by line (GSAP SplitText) and "yourself." lands last, then the
     eyebrow + CTA. */
(() => {
  const sec = document.querySelector('.sec--you');
  if (!sec) return;
  const $ = s => sec.querySelector(s), $$ = s => [...sec.querySelectorAll(s)];
  const wheel = $('[data-yw-wheel]'), spin = $('[data-yw-spin]');
  const wedges = $$('.yw__wedge');
  const imgs = wedges.map(w => w.querySelector('.yw__img'));
  const ks = wedges.map(w => +getComputedStyle(w).getPropertyValue('--k') || 0);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || typeof gsap === 'undefined') return;   // still wheel, everything visible

  /* ---------- ambient turn + 9 o'clock zoom ---------- */
  const DEG_PER_S = 360 / 90, STEP = 30, WINDOW = 24, PEAK = 0.07;
  let angle = 0, pace = 1, paceTo = 1, onScreen = false;
  const lastScale = imgs.map(() => -1);
  const render = () => {
    wheel.style.transform = `rotate(${angle.toFixed(3)}deg)`;
    for (let i = 0; i < imgs.length; i++) {
      const a = (((ks[i] * STEP + angle) % 360) + 360) % 360;     // 0 = the slice sits at 9 o'clock
      const d = Math.min(a, 360 - a);
      const f = d < WINDOW ? 0.5 + 0.5 * Math.cos(Math.PI * d / WINDOW) : 0;
      const sc = Math.round((1 + PEAK * f) * 10000) / 10000;
      if (sc !== lastScale[i]) { imgs[i].style.transform = sc === 1 ? '' : `scale(${sc})`; lastScale[i] = sc; }
    }
  };
  render();
  gsap.ticker.add((time, dt) => {
    if (!onScreen) return;
    pace += (paceTo - pace) * Math.min(1, dt / 400);                 // ease the speed change over ~0.4 s
    angle = (angle + DEG_PER_S * pace * dt / 1000) % 360;
    render();
  });
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; }).observe(sec);
  wheel.addEventListener('pointerenter', () => { paceTo = 0.12; });
  wheel.addEventListener('pointerleave', () => { paceTo = 1; });
  wheel.addEventListener('focusin', () => { paceTo = 0; });
  wheel.addEventListener('focusout', () => { paceTo = 1; });

  /* ---------- arrival ---------- */
  const text = $('[data-yw-text]'), self = $('[data-yw-self]'), ins = $$('[data-yw-in]'), emboss = $$('[data-yw-emboss]');
  gsap.set(emboss, { autoAlpha: 0 });
  gsap.set(spin, { rotation: -24 });
  gsap.set(wedges, { autoAlpha: 0 });
  gsap.set(self, { yPercent: 110 });
  gsap.set(ins, { autoAlpha: 0, y: 14 });
  gsap.set(text, { autoAlpha: 0 });                       // until it is split into lines

  // slices appear in the order they are seen: from the top of the visible arc down to the bottom
  const order = wedges.map((w, i) => ({ w, a: (((90 - ks[i] * STEP) % 360) + 360) % 360 }))   // 0 = 12 o'clock
    .sort((p, q) => p.a - q.a).map(p => p.w);

  const build = () => {
    let lines = [];
    if (typeof SplitText !== 'undefined') {
      gsap.registerPlugin(SplitText);
      lines = SplitText.create(text, { type: 'lines', mask: 'lines', linesClass: 'yw-line' }).lines;
    }
    gsap.set(text, { autoAlpha: 1 });
    if (lines.length) gsap.set(lines, { yPercent: 105 });

    const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
      .to(emboss, { autoAlpha: .75, duration: 2.6, ease: 'sine.out', stagger: .4 }, 0)   // .75 = its resting opacity (CSS)
      .to(spin, { rotation: 0, duration: 2.4, ease: 'expo.out' }, 0)
      .to(order, { autoAlpha: 1, duration: 1.1, ease: 'sine.out', stagger: .07 }, .05)
      .to(ins[0], { autoAlpha: 1, y: 0, duration: .8 }, .2);
    if (lines.length) arrive.to(lines, { yPercent: 0, duration: 1, stagger: .12 }, .3);
    const landAt = .3 + lines.length * .12 + .35;       // "yourself." lands last…
    arrive.to(self, { yPercent: 0, duration: 1.6, ease: 'expo.out' }, landAt)   // …slower, and it lingers
      .to(ins.slice(1), { autoAlpha: 1, y: 0, duration: .8 }, landAt + .35);

    gsap.matchMedia().add('(min-width: 1025px)', () => {
      ScrollTrigger.create({
        trigger: sec, start: 'top 70%',
        onEnter: () => arrive.play(),
        onLeaveBack: () => arrive.reverse(),
      });
    });
  };
  // split once the serif has loaded, so the lines break where they will be read
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(build);
})();
