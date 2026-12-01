/* Poised — Ch9 · FAQ "Before your first class" (Figma 1316:1278)
   Left: intro + a "Still curious?" postcard with a WhatsApp CTA. Right: 7 questions, one open at a time.

   Motion
   - entering: FAQ rises over Pricing. Pricing doesn't stop — it keeps drifting up, but at half speed, so the FAQ sheet
     catches it and slides over it (a soft shadow on FAQ's top edge sells the overlap).
   - arriving: the eyebrow, the title (out of its masks) and the sub come in; the postcard is set down (from lower and
     straighter to its 4° tilt); the list's rules draw in from the left and the questions rise in one after another.
   - accordion: the answer unfolds (height + a short rise of the text); the toggle fills dark from its centre and its
     vertical bar folds away (+ → −). Opening one closes the other.
   - hover: a question slides a little to the right, its number warms and its toggle ring darkens; the postcard lifts
     and straightens a touch, its shadow deepens and the stamp tilts (CSS); the CTA is magnetic (main.js). */
(() => {
  const sec = document.querySelector('.sec--faq');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = s => [...sec.querySelectorAll(s)];
  const canvas = sec.querySelector('[data-fq-canvas]');
  const card = sec.querySelector('[data-fq-card]');
  const items = $$('[data-fq-item]').map(el => ({ el, btn: el.querySelector('.faq__q'), a: el.querySelector('.faq__a') }));
  items.forEach(it => { it.p = it.a.querySelector('p'); });

  /* ---------------- height: the section follows its content ---------------- */
  let refreshT;
  const setH = () => {
    sec.style.setProperty('--fq-h', canvas.offsetHeight + 'px');
    clearTimeout(refreshT);
    refreshT = setTimeout(() => ScrollTrigger.refresh(), 200);
  };
  new ResizeObserver(setH).observe(canvas);
  setH();

  /* ---------------- accordion ---------------- */
  const EASE = 'power3.inOut';
  function open(it) {
    it.el.classList.add('is-open');
    it.btn.setAttribute('aria-expanded', 'true');
    it.a.hidden = false;
    if (REDUCED) return;
    gsap.fromTo(it.a, { height: 0 }, { height: 'auto', duration: .7, ease: EASE, overwrite: true });
    gsap.fromTo(it.p, { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .7, ease: 'power3.out', delay: .12, overwrite: true });
  }
  function close(it) {
    it.el.classList.remove('is-open');
    it.btn.setAttribute('aria-expanded', 'false');
    if (REDUCED) { it.a.hidden = true; return; }
    gsap.to(it.p, { autoAlpha: 0, y: -6, duration: .3, ease: 'power2.in', overwrite: true });
    gsap.to(it.a, { height: 0, duration: .6, ease: EASE, overwrite: true,
      onComplete: () => { it.a.hidden = true; gsap.set(it.a, { clearProps: 'height' }); } });
  }
  items.forEach(it => it.btn.addEventListener('click', () => {
    const wasOpen = it.el.classList.contains('is-open');
    items.forEach(o => { if (o !== it && o.el.classList.contains('is-open')) close(o); });
    wasOpen ? close(it) : open(it);
  }));

  /* ---------------- the postcard ---------------- */
  const REST = 4;                                     // its tilt in Figma
  gsap.set(card, { rotation: REST });
  if (!REDUCED) {
    card.addEventListener('pointerenter', () => gsap.to(card, { y: -10, rotation: REST - 1.5, scale: 1.02, duration: .8, ease: 'power3.out', overwrite: 'auto' }));
    card.addEventListener('pointerleave', () => gsap.to(card, { y: 0, rotation: REST, scale: 1, duration: 1, ease: 'power3.out', overwrite: 'auto' }));
  }
  if (REDUCED) return;

  /* ---------------- arrival ---------------- */
  const lines = $$('[data-fq-line]'), intro = $$('[data-fq-in]');
  const rules = $$('.faq__rule');
  const rows = items.map(it => it.btn);
  const firstP = items[0] && items[0].p;
  gsap.set(lines, { yPercent: 110 });
  gsap.set(intro, { autoAlpha: 0, y: 14 });
  gsap.set(card, { autoAlpha: 0, y: 90, rotation: -3 });
  gsap.set(rules, { scaleX: 0 });
  gsap.set(rows, { autoAlpha: 0, y: 18 });
  if (firstP) gsap.set(firstP, { autoAlpha: 0, y: 12 });

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(intro[0], { autoAlpha: 1, y: 0, duration: .6 }, 0)
    .to(lines, { yPercent: 0, duration: 1, stagger: .1 }, .05)
    .to(intro.slice(1), { autoAlpha: 1, y: 0, duration: .7 }, .3)
    .to(card, { autoAlpha: 1, y: 0, rotation: REST, duration: 1.2, ease: 'expo.out' }, .4)
    .to(rules, { scaleX: 1, duration: 1.1, ease: 'expo.inOut', stagger: .05 }, .1)
    .to(rows, { autoAlpha: 1, y: 0, duration: .8, stagger: .06 }, .3);
  if (firstP) arrive.to(firstP, { autoAlpha: 1, y: 0, duration: .8 }, .55);

  gsap.matchMedia().add('(min-width: 1025px)', () => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 75%',
      onEnter: () => arrive.play(),
      onLeaveBack: () => arrive.reverse(),
    });

    // ---- Pricing drifts up at half speed while FAQ rises over it ----
    const prev = document.querySelector('.canvas--pricing');
    if (!prev) return;
    const s = () => parseFloat(document.documentElement.style.getPropertyValue('--s')) || 1;
    const drift = p => {
      prev.style.transform = p > 0 ? `translate3d(0,${(p * innerHeight * .5).toFixed(1)}px,0) scale(${s()})` : '';
    };
    ScrollTrigger.create({
      trigger: sec, start: 'top bottom', end: 'top top',
      onUpdate: self => drift(self.progress),
      onRefresh: self => drift(self.progress),
      onLeave: () => drift(1), onLeaveBack: () => drift(0),
    });
    return () => drift(0);
  });
})();
