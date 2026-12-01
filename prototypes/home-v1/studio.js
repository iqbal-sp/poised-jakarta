/* Poised — Ch6 · The Studio (Figma 1254:1265)
   Five polaroid prints of the studio hang from a rope on clothespins.

   Motion
   - arriving (as the section comes up): the eyebrow, the title lines (out of their masks), the copy and the CTA
     come in; the twine is drawn across quickly and the prints drop onto it almost together, then swing
     until they settle.
   - swing: every print is a damped pendulum hanging from its pin. Moving the cursor past a print gives it a push in
     the direction of travel (stronger the faster you move and the closer you pass); it sways and comes to rest.
   - hover: the print straightens a little toward level, the paper lifts (CSS), the photo zooms gently;
     the custom cursor's ring grows. */
(() => {
  const sec = document.querySelector('.sec--studio');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = sec.querySelector('.canvas--studio');
  const rope = sec.querySelector('[data-st-rope]');
  const lines = [...sec.querySelectorAll('[data-st-line]')];
  const intro = [...sec.querySelectorAll('[data-st-intro]')];

  const SPRING = .010, DAMP = .955, MAX = 9;      // pendulum: pull back toward rest, energy kept per frame, max swing (deg)
  const items = [...sec.querySelectorAll('[data-st-item]')].map(el => {
    const base = parseFloat(el.dataset.rot) || 0;
    const box = { x: parseFloat(el.style.left) + 126, y: parseFloat(el.style.top) + 158 };   // print centre (design px)
    const swing = el.querySelector('[data-st-swing]');
    gsap.set(el, { rotation: base });                       // resting tilt, around the print's centre (as in Figma)
    return { el, base, phi: 0, vel: 0, straight: { v: 0 }, box, set: gsap.quickSetter(swing, 'rotation', 'deg') };
  });
  if (REDUCED) return;

  /* ---------------- swing ---------------- */
  let awake = 0;                                   // frames left to simulate (stops the loop once everything rests)
  gsap.ticker.add(() => {
    if (awake <= 0) return;
    awake--;
    const dr = gsap.ticker.deltaRatio(60);
    items.forEach(it => {
      it.vel += -it.phi * SPRING * dr;
      it.vel *= Math.pow(DAMP, dr);
      it.phi = gsap.utils.clamp(-MAX, MAX, it.phi + it.vel * dr);
      it.set(-it.base * .7 * it.straight.v + it.phi);        // swing (around the pin) on top of the resting tilt
    });
  });
  const wake = () => { awake = 600; };              // ~10s of simulation after the last push

  // the cursor brushes past: push the prints it passes near, in the direction it moves
  let lastX = null, lastY = null;
  sec.addEventListener('pointermove', e => {
    const r = canvas.getBoundingClientRect(), k = r.width / 1440 || 1;
    const px = (e.clientX - r.left) / k, py = (e.clientY - r.top) / k;
    if (lastX !== null) {
      const vx = (e.clientX - lastX) / k;
      items.forEach(it => {
        const dx = Math.abs(px - it.box.x), dy = py - it.box.y;
        if (dx > 170 || dy < -230 || dy > 190) return;       // only near this print (incl. its pin)
        const near = 1 - dx / 170;
        // the print hangs below its pin: pushing it right swings the bottom right = a negative (counter-clockwise) turn
        it.vel -= gsap.utils.clamp(-40, 40, vx) * .018 * near;
      });
      wake();
    }
    lastX = e.clientX; lastY = e.clientY;
  }, { passive: true });
  sec.addEventListener('pointerleave', () => { lastX = lastY = null; });

  // hover: straighten toward level (the paper lift + photo zoom are CSS)
  items.forEach(it => {
    it.el.addEventListener('pointerenter', () => { gsap.to(it.straight, { v: 1, duration: .8, ease: 'power3.out', overwrite: true, onUpdate: wake }); wake(); });
    it.el.addEventListener('pointerleave', () => { gsap.to(it.straight, { v: 0, duration: 1, ease: 'power3.out', overwrite: true, onUpdate: wake }); wake(); });
  });

  /* ---------------- arrival ---------------- */
  gsap.set(lines, { yPercent: 115 });
  gsap.set(intro, { autoAlpha: 0, y: 14 });
  gsap.set(rope, { clipPath: 'inset(0% 100% 0% 0%)' });
  gsap.set(items.map(it => it.el), { autoAlpha: 0, y: -90 });

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(intro[0], { autoAlpha: 1, y: 0, duration: .7 }, 0)
    .to(lines, { yPercent: 0, duration: .9, stagger: .08 }, .05)
    .to(intro.slice(1), { autoAlpha: 1, y: 0, duration: .7 }, .2)
    // the twine is drawn across quickly, the prints drop onto it almost together (one smooth beat)
    .to(rope, { clipPath: 'inset(0% 0% 0% 0%)', duration: .75, ease: 'power2.inOut' }, 0);
  items.forEach((it, i) => {
    arrive.to(it.el, {
      autoAlpha: 1, y: 0, duration: .75, ease: 'power2.inOut',
      // lands on the rope with a little swing that the pendulum then settles
      onStart() { if (arrive.reversed()) return; it.phi = (i % 2 ? 1 : -1) * 4; it.vel = 0; wake(); },
    }, .25 + i * .05);
  });

  gsap.matchMedia().add('(min-width: 1025px)', () => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 70%',
      onEnter: () => arrive.play(),
      onLeaveBack: () => arrive.reverse(),
    });
  });
})();
