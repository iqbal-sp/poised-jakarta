/* Poised — Footer (oxblood slab, index.html "FOOTER")

   Motion
   - arriving: the tagline, actions, rule, columns and meta line rise in one after another (soft and slow); then the
     POISED wordmark lifts out of its mask letter by letter.
   - the cursor: a soft light glides over the wordmark after the pointer (eased, like the glazed CTA's sheen) and
     fades out when the pointer leaves the slab.
   - ambient: the warm glow at the top breathes (only while the footer is on screen).
   - links: in-page links glide to their section with Lenis; "Back to top" glides home. */
(() => {
  const ft = document.querySelector('[data-ft]');
  if (!ft || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sec = ft.closest('.sec');
  const mark = ft.querySelector('[data-ft-mark]');
  const letters = [...mark.children];
  const glow = ft.querySelector('.ft__glow');

  // in-page links: glide with Lenis (main.js) when it's there, else the browser's own jump
  const glide = top => {
    const l = window.poisedLenis;
    if (l) l.scrollTo(top, { duration: 2.2, easing: t => 1 - Math.pow(2, -10 * t) });
    else window.scrollTo({ top, behavior: REDUCED ? 'auto' : 'smooth' });
  };
  ft.querySelectorAll('[data-ft-jump]').forEach(a => a.addEventListener('click', e => {
    const el = document.querySelector(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    let top = el.getBoundingClientRect().top + scrollY;
    // Studio rises over Teachers: it's fully up where Teachers' pin ends (same rule as the menu panel)
    if (el.id === 'studio' && typeof ScrollTrigger !== 'undefined') {
      const pin = ScrollTrigger.getAll().find(t => t.pin && t.trigger.classList.contains('sec--ch5'));
      if (pin) top = pin.end;
    }
    glide(top);
  }));
  ft.querySelector('[data-ft-top]').addEventListener('click', e => { e.preventDefault(); glide(0); });

  if (REDUCED) return;

  // ambient: the glow breathes while the footer is on screen
  const breathe = gsap.to(glow, { scale: 1.08, opacity: .75, duration: 5.5, ease: 'sine.inOut', yoyo: true, repeat: -1, paused: true });
  new IntersectionObserver(([e]) => e.isIntersecting ? breathe.play() : breathe.pause()).observe(sec);

  // arriving
  const parts = [...ft.querySelectorAll('[data-ft-in]')];
  const rule = ft.querySelector('.ft__rule');
  gsap.set(parts.filter(p => p !== rule), { y: 28, opacity: 0 });
  gsap.set(rule, { scaleX: 0 });
  gsap.set(letters, { yPercent: 105 });
  if (typeof ScrollTrigger !== 'undefined') {
    const tl = gsap.timeline({ paused: true })
      .to(parts.filter(p => p !== rule), { y: 0, opacity: 1, duration: 1.4, ease: 'power3.out', stagger: .09 }, 0)
      .to(rule, { scaleX: 1, duration: 1.6, ease: 'power3.inOut' }, .15)
      .to(letters, { yPercent: 0, duration: 1.8, ease: 'expo.out', stagger: .07 }, .45);
    ScrollTrigger.create({ trigger: sec, start: 'top 78%', once: true, onEnter: () => tl.play() });
  } else {
    gsap.set(parts, { clearProps: 'all' }); gsap.set(letters, { yPercent: 0 });
  }

  // the light on the wordmark: eased toward the pointer, per letter (each letter clips its own background)
  const cur = { x: 696, y: 120, a: 0 }, tgt = { ...cur };
  let raf = 0, last = 0;
  const apply = () => {
    for (const s of letters) {
      s.style.setProperty('--lx', (cur.x - s.offsetLeft).toFixed(1) + 'px');
      s.style.setProperty('--ly', cur.y.toFixed(1) + 'px');
      s.style.setProperty('--la', cur.a.toFixed(3));
    }
  };
  const tick = now => {
    const dt = Math.min(.05, (now - (last || now)) / 1000 || .016); last = now;
    const k = 1 - Math.exp(-dt / .28), ka = 1 - Math.exp(-dt / .5);
    cur.x += (tgt.x - cur.x) * k; cur.y += (tgt.y - cur.y) * k; cur.a += (tgt.a - cur.a) * ka;
    apply();
    raf = Math.abs(tgt.x - cur.x) + Math.abs(tgt.y - cur.y) + Math.abs(tgt.a - cur.a) * 100 > .1 ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  ft.addEventListener('pointermove', e => {
    const r = mark.getBoundingClientRect(), s = r.width / mark.offsetWidth || 1;   // screen px → design px
    tgt.x = (e.clientX - r.left) / s;
    tgt.y = Math.max(-80, Math.min(mark.offsetHeight + 80, (e.clientY - r.top) / s));
    tgt.a = .55;
    kick();
  });
  ft.addEventListener('pointerleave', () => { tgt.a = 0; kick(); });
})();
