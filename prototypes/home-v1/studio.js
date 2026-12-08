/* Poised — Ch6 · The Studio (Figma 1421:1824, "scrapbook · BG A · Sunlit limewash + palm shadow")
   A sunlit limewash wall with a palm shadow and a sheer linen curtain; a torn oxblood paper with the title and copy;
   a tilted print strip of the rooms held by a paperclip, paged by three dots.

   Motion
   - palm shadow: the shared leaf system (main.js) eases it toward the cursor and rustles it on quick moves; here it
     also stirs when the breeze passes.
   - curtain: drifts in from the right when the section arrives (with a first gust), then every 5–9 s a soft breeze
     lifts it — it hangs from the top, so the hem swings out, overshoots a little and settles, while a ripple (an SVG
     displacement, switched on only during the gust) rolls through the folds. Between gusts it slowly breathes.
     Only runs while the section is on screen.
   - arriving: the paper settles in, the title lines rise out of their masks, the copy follows; the strip slides in and
     lands on its tilt, the clip snaps on, the dots appear.
   - strip: shows four prints; each dot is a page of four, and the dots slide it a page at a time (auto every 5 s,
     paused while the cursor is on the strip or the dots). Clicking the strip pages it too: right half → next, left half ← previous (the cursor shows
     the arrow). The photos are shown clean; hovering one eases it in a touch (CSS). */
(() => {
  const sec = document.querySelector('.sec--studio');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const paper = sec.querySelector('[data-st-paper]');
  const board = sec.querySelector('[data-st-board]');
  const clip = sec.querySelector('[data-st-clip]');
  const track = sec.querySelector('[data-st-track]');
  const dotsBox = sec.querySelector('[data-st-dots]');
  const dots = [...dotsBox.children];
  const curtain = sec.querySelector('[data-st-curtain]');
  const sway = sec.querySelector('[data-st-curtain-sway]');
  const cloth = sec.querySelector('[data-st-curtain-img]');
  const ripple = sec.querySelector('[data-st-wind]');
  const palm = sec.querySelector('.leaf--studio');
  const lines = [...sec.querySelectorAll('[data-st-line]')];
  const intro = [...sec.querySelectorAll('[data-st-intro]')];

  /* ---------------- strip pager ---------------- */
  // one dot = one page of four prints. When the last page isn't full, copies of the first prints fill it
  // (11 photos → pages 1–4, 5–8, 9–11 + 1 again)
  const PER = 4;
  const prints = [...track.children];
  for (let i = 0; i < dots.length * PER - prints.length; i++) {
    const copy = prints[i % prints.length].cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelector('img').alt = '';
    track.appendChild(copy);
  }
  const STEP = (274 + 14) * PER;                     // four prints + their gaps (design px)
  let page = 0, timer = null, hold = false, running = false;
  const show = (p, instant) => {
    page = p;
    dots.forEach((d, i) => { d.classList.toggle('is-on', i === p); d.setAttribute('aria-selected', i === p); });
    gsap.to(track, { x: -p * STEP, duration: instant || REDUCED ? 0 : 1.4, ease: 'expo.inOut', overwrite: true });
  };
  const tick = () => { if (!hold) show((page + 1) % dots.length); };
  const start = () => { if (REDUCED || running) return; running = true; timer = setInterval(tick, 5000); };
  const stop = () => { running = false; clearInterval(timer); };
  dots.forEach((d, i) => d.addEventListener('click', () => { show(i); if (running) { stop(); start(); } }));
  [board, dotsBox].forEach(el => {
    el.addEventListener('pointerenter', () => { hold = true; });
    el.addEventListener('pointerleave', () => { hold = false; });
  });
  // the strip itself pages too: on its right half the cursor shows → and a click slides to the next prints,
  // on its left half ← and the previous ones (wrapping round, like the dots)
  const N = dots.length;
  let side = 1;
  const sideOf = e => { const r = board.getBoundingClientRect(); return e.clientX < r.left + r.width / 2 ? -1 : 1; };
  const aim = e => {
    const s = sideOf(e);
    if (s === side) return;
    side = s;
    board.setAttribute('data-cursor', s < 0 ? 'arrow-left' : 'arrow-right');
    document.dispatchEvent(new Event('cursor:refresh'));
  };
  board.addEventListener('pointerenter', aim);
  board.addEventListener('pointermove', aim);
  board.addEventListener('click', e => { aim(e); show((page + side + N) % N); if (running) { stop(); start(); } });
  if (REDUCED) return;

  /* ---------------- curtain + breeze ---------------- */
  gsap.set(sway, { transformOrigin: '50% 0%' });
  gsap.set(palm, { transformOrigin: '0% 0%' });
  // between gusts: a slow breath, pivoting at the top
  const breathe = gsap.timeline({ repeat: -1, yoyo: true, paused: true, defaults: { duration: 4.2, ease: 'sine.inOut' } })
    .fromTo(sway, { rotation: -.5 }, { rotation: .7 });      // rotation only: the gust owns skew / x / scale
  // the ripple's strength; the filter is only attached while it is above zero (it repaints the cloth every frame)
  const wave = { s: 0 };
  const setWave = () => {
    ripple.setAttribute('scale', wave.s.toFixed(1));
    cloth.classList.toggle('is-windy', wave.s > .5);
  };
  // one gust: the hem lifts out to the left (the air comes in from the right), overshoots back, settles
  const gust = (k = 1) => gsap.timeline()
    .to(sway, { skewX: 6 * k, x: -34 * k, scaleX: 1 + .04 * k, duration: 1.6, ease: 'sine.inOut' })
    .to(sway, { skewX: -2.4 * k, x: 12 * k, scaleX: 1 - .012 * k, duration: 1.5, ease: 'sine.inOut' })
    .to(sway, { skewX: 0, x: 0, scaleX: 1, duration: 2.4, ease: 'sine.out' })
    // the folds ripple as the air passes through them
    .to(wave, { s: 46 * k, duration: 1.3, ease: 'sine.out', onUpdate: setWave }, .1)
    .to(wave, { s: 0, duration: 3.2, ease: 'sine.inOut', onUpdate: setWave }, 1.5)
    // the palm shadow stirs with the same air, a beat later and softer
    .to(palm, { skewX: -1.2 * k, x: 8 * k, duration: 1.4, ease: 'sine.inOut' }, .35)
    .to(palm, { skewX: .5 * k, x: -3 * k, duration: 1.5, ease: 'sine.inOut' }, 1.75)
    .to(palm, { skewX: 0, x: 0, duration: 2, ease: 'sine.out' }, 3.25);
  let gustCall = null, visible = false, arrived = false;
  const queue = () => { gustCall = gsap.delayedCall(gsap.utils.random(5, 9), () => { gust(gsap.utils.random(.75, 1.15)); queue(); }); };
  const wind = on => {
    if (on && arrived) { breathe.resume(); if (!gustCall) queue(); start(); }
    else { breathe.pause(); gustCall && gustCall.kill(); gustCall = null; stop(); }
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; wind(visible); }).observe(sec);

  /* ---------------- arrival ---------------- */
  gsap.set(lines, { yPercent: 115 });
  gsap.set(intro, { autoAlpha: 0, y: 14 });
  gsap.set(paper, { autoAlpha: 0, scale: .965, rotation: -2.2 });
  gsap.set(board, { autoAlpha: 0, x: 220, y: 30, rotation: 2.5 });
  gsap.set(clip, { autoAlpha: 0, y: -34, rotation: -18 });
  gsap.set(dotsBox, { autoAlpha: 0 });
  gsap.set(curtain, { autoAlpha: 0, x: 260 });

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(curtain, { autoAlpha: .5, x: 0, duration: 2.4, ease: 'power2.out' }, 0)
    .add(() => { if (!arrive.reversed()) gust(1.25); }, .1)
    .to(paper, { autoAlpha: 1, scale: 1, rotation: -.8, duration: 1.1 }, .05)
    .to(lines, { yPercent: 0, duration: .9, stagger: .08 }, .15)
    .to(intro, { autoAlpha: 1, y: 0, duration: .7 }, .35)
    .to(board, { autoAlpha: 1, x: 0, y: 0, rotation: 0, duration: 1.2, ease: 'expo.out' }, .4)
    .to(clip, { autoAlpha: 1, y: 0, rotation: 0, duration: .55, ease: 'back.out(2.4)' }, 1.1)
    .to(dotsBox, { autoAlpha: 1, duration: .5 }, 1.2)
    .add(() => { arrived = !arrive.reversed(); wind(visible && arrived); }, 1.3);

  gsap.matchMedia().add('(min-width: 1025px)', () => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 70%',
      onEnter: () => arrive.play(),
      onLeaveBack: () => { arrived = false; wind(false); show(0, true); arrive.reverse(); },
    });
  });
})();
