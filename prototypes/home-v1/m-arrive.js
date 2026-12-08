/* Poised — arrivals on the phone / tablet page (m.html), after the desktop's (hero-arc.js, classes.js, teachers.js,
   studio.js, pricing.js, faq.js, you.js, visit.js, footer.js). Those scripts only run on index.html (≥ 1025px), so the
   phone page had none of it. Same choreography, adapted to the stacked layout; each section plays once, as it comes
   up (the schedule already does, in schedule.js; the manifesto's rise and reading are in m.js).

   1 · hero, on load   the hairline arcs draw outwards from the middle; POISED / JAKARTA rise from behind their baselines
                       while their tracking settles; the photos leave the top of the arc together and fan out along it to
                       their places; then the dots, the tagline and Book a Class.
   2 · sections        titles rise out of their masks, copy follows, and each section's own piece arrives the desktop's
                       way: the class photo is uncovered from below, the teachers' fan rises, the studio's paper settles
                       and its strip slides in, the tickets are set down, the FAQ postcard is put down from lower and
                       turned, the wheel swings in, the map opens out from a smaller window, the footer rows rise.
   Only transforms / opacity / clip-path. Reduced motion: nothing moves, nothing is hidden. Needs GSAP + ScrollTrigger. */
(() => {
  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  gsap.registerPlugin(ScrollTrigger);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const OUT = 'power3.out';

  // a line that rises out of a mask: wrap its words in an inner span (the outer one clips)
  const mask = el => {
    if (!el || el.querySelector(':scope > .m-rise__in')) return el && el.firstElementChild;
    el.classList.add('m-rise');
    el.innerHTML = `<span class="m-rise__in">${el.innerHTML}</span>`;
    return el.firstElementChild;
  };
  // a title whose lines are separated by <br>: one mask per line
  const maskBr = el => {
    if (!el) return [];
    el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map(l => `<span class="m-rise"><span class="m-rise__in">${l.trim()}</span></span>`).join('');
    return $$('.m-rise__in', el);
  };
  // plays once, when the section is well on screen (or at once if the page opens below it)
  const onArrive = (trigger, tl, start = 'top 75%') => {
    if (!trigger) return;
    ScrollTrigger.create({ trigger, start, once: true, onEnter: () => tl.play() });
  };

  /* ---------------- 1 · hero ---------------- */
  {
    const body = $('.m-hero__body');
    const arcs = $('.m-hero__arcs'), ring = $('.m-hero__line');
    const lines = $$('.m-hero__title > span').map(mask);
    const items = $$('[data-h-photo]'), arc = $('[data-h-arc]');
    const after = [$('[data-h-dots]'), $('.m-hero__tag'), $('.m-hero__cta')];
    const R = parseFloat(getComputedStyle(arc).getPropertyValue('--arc-r')) || 460;
    // each photo's place on the arc (m.js has put it there): its angle from the top
    const flights = items.map(li => {
      const m = /translate\(([-\d.]+)px,\s*([-\d.]+)px\)/.exec(li.style.transform) || [0, 0, 0];
      const x = +m[1], y = +m[2];
      return { a: li.querySelector('a'), x, y, to: Math.atan2(x, R - y), t: 0 };
    });
    const ls = parseFloat(getComputedStyle($('.m-hero__title')).letterSpacing) || 0;
    const fs = parseFloat(getComputedStyle($('.m-hero__title')).fontSize) || 77;
    const tl = gsap.timeline({ paused: true, defaults: { ease: OUT },
      onComplete: () => gsap.set(flights.map(f => f.a), { clearProps: 'transform,opacity' }) });
    tl.fromTo([arcs, ring], { clipPath: 'inset(0% 50% 0% 50%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.8, ease: 'power2.inOut', stagger: .12 }, 0)
      .fromTo(lines, { yPercent: 110, letterSpacing: `${ls + fs * .08}px` }, { yPercent: 0, letterSpacing: `${ls}px`, duration: 1.3, ease: 'expo.out', stagger: .12 }, .25);
    // the photos start stacked at the top of the arc and fan out along it (beads on a string)
    flights.forEach(f => {
      gsap.set(f.a, { x: -f.x, y: -f.y, opacity: 0, scale: .7 });
      tl.to(f, { t: 1, duration: 1.3, ease: 'power3.inOut', onUpdate: () => {
          const a = f.to * f.t;
          gsap.set(f.a, { x: R * Math.sin(a) - f.x, y: R * (1 - Math.cos(a)) - f.y });
        } }, .65)
        .to(f.a, { opacity: 1, scale: 1, duration: .7 }, .65);
    });
    tl.fromTo(after, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: .8, stagger: .1 }, 1.45);
    gsap.set(body, { opacity: 1 });                                // (m.css hides it until the start state is set)
    const go = () => tl.play();
    // the title is drawn in Svetze: wait for it (but never long)
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 900))]).then(go);
  }

  /* ---------------- 2 · sections ---------------- */
  // Classes: the category list and the big word, then the photo uncovered from below, the next one, the text
  {
    const sec = $('#classes');
    const tl = gsap.timeline({ paused: true, defaults: { ease: OUT } })
      .from($$('.m-cls__head > span', sec), { y: 22, autoAlpha: 0, duration: .8, stagger: .08 }, 0)
      .from($('.m-cls__word', sec), { x: 60, opacity: 0, duration: 1.4, ease: 'expo.out' }, .1)
      .fromTo($('.m-cls__main', sec), { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'expo.inOut' }, .15)
      .from($('.m-cls__main img', sec), { scale: 1.18, duration: 1.6, ease: 'expo.out' }, .3)
      .fromTo($$('.m-cls__next', sec), { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'expo.inOut', stagger: .08 }, .45)
      .from($$('.m-cls__text > *, .m-cls__controls', sec), { y: 18, autoAlpha: 0, duration: .8, stagger: .07 }, .7);
    onArrive(sec, tl);
  }
  // Teachers: the title rises, the orbits and the crown turn in, the fan of cards rises and opens, then the name
  {
    const sec = $('#teachers');
    const lines = $$('.m-tea__title > span', sec).map(mask);
    const tl = gsap.timeline({ paused: true, defaults: { ease: OUT } })
      .from(lines, { yPercent: 110, duration: 1, stagger: .12 }, 0)
      .from($('.m-tea__sky', sec), { opacity: 0, scale: .92, duration: 1.6, ease: 'expo.out' }, .1)
      .from($('.m-tea__crown', sec), { rotation: -90, scale: .4, opacity: 0, duration: 1.2, ease: 'back.out(1.6)' }, .35)
      .from($('.m-tea__cards', sec), { y: 70, scale: .9, opacity: 0, duration: 1.3, ease: 'expo.out' }, .3)
      .from($$('.m-tea__info > *, .m-tea__controls', sec), { y: 16, autoAlpha: 0, duration: .8, stagger: .07 }, .75);
    onArrive(sec, tl);
  }
  // Studio: the curtain drifts in from the right, the paper settles, the title rises, the copy, then the strip slides in
  {
    const sec = $('#studio');
    const lines = maskBr($('.m-st__title', sec));
    const tl = gsap.timeline({ paused: true, defaults: { ease: OUT } })
      .from($('.m-st__curtain', sec), { x: 120, opacity: 0, duration: 2, ease: 'power2.out' }, 0)
      .from($('.m-st__palm', sec), { opacity: 0, duration: 1.6 }, 0)
      .from($('.m-st__paper', sec), { y: 50, rotation: -6, opacity: 0, duration: 1.4, ease: 'expo.out' }, .1)
      .from(lines, { yPercent: 110, duration: 1, stagger: .12 }, .3)
      .from($('.m-st__body', sec), { y: 16, autoAlpha: 0, duration: .8 }, .6)
      .from($('.m-st__band', sec), { x: 140, rotation: 2, opacity: 0, duration: 1.4, ease: 'expo.out' }, .7)
      .from($('.m-st__clip', sec), { y: -30, rotation: 20, opacity: 0, duration: .8, ease: 'back.out(2)' }, 1.3)
      .from($('.m-st__dots', sec), { autoAlpha: 0, y: 10, duration: .6 }, 1.4);
    onArrive(sec, tl);
  }
  // Pricing: eyebrow, title (rising), tabs, then the deck is set down, the dots and the note
  {
    const sec = $('#pricing');
    const title = maskBr($('.m-pr__title', sec));
    const tl = gsap.timeline({ paused: true, defaults: { ease: OUT } })
      .from($('.m-pr__eyebrow', sec), { y: 14, autoAlpha: 0, duration: .6 }, 0)
      .from(title, { yPercent: 110, duration: 1 }, .05)
      .from($('.m-pr__tabs', sec), { y: 14, autoAlpha: 0, duration: .7 }, .3)
      .from($('.m-pr__deck', sec), { y: 80, rotation: -4, opacity: 0, duration: 1.3, ease: 'expo.out' }, .4)
      .from($$('.m-dots--pr, .m-pr__note, .m-pr__policy', sec), { y: 14, autoAlpha: 0, duration: .7, stagger: .08 }, .9);
    onArrive(sec, tl);
  }
  // FAQ: eyebrow, title, sub, the questions one after another, then the postcard is put down (from lower, turning)
  {
    const sec = $('#faq');
    const lines = maskBr($('.m-faq__title', sec));
    const tl = gsap.timeline({ paused: true, defaults: { ease: OUT } })
      .from($('.m-faq__eyebrow', sec), { y: 14, autoAlpha: 0, duration: .6 }, 0)
      .from(lines, { yPercent: 110, duration: 1, stagger: .12 }, .05)
      .from($('.m-faq__sub', sec), { y: 14, autoAlpha: 0, duration: .7 }, .35)
      .from($$('.m-faq__item', sec), { y: 18, autoAlpha: 0, duration: .7, stagger: .06 }, .45);
    onArrive(sec, tl);
    const card = gsap.timeline({ paused: true })
      .from($('.m-faq__policy', sec), { y: 14, autoAlpha: 0, duration: .6, ease: OUT }, 0)
      .from($('.m-faq__card', sec), { y: 90, rotation: -12, opacity: 0, duration: 1.3, ease: 'expo.out' }, .1);
    onArrive($('.m-faq__card', sec), card, 'top 88%');
  }
  // You: the embossed words surface, the copy rises, "yourself." lands last and slowest, the wheel swings in
  {
    const sec = $('#you');
    const tl = gsap.timeline({ paused: true, defaults: { ease: OUT } })
      .from($$('.m-you__emboss', sec), { opacity: 0, y: 30, duration: 2, ease: 'power2.out', stagger: .2 }, 0)
      .from($$('.m-you__copy > *:not(.m-you__self)', sec), { y: 18, autoAlpha: 0, duration: .8, stagger: .08 }, .15)
      .from($('.m-you__self', sec), { y: 40, autoAlpha: 0, duration: 1.6, ease: 'expo.out' }, .45)
      .from($('.m-you__wheel', sec), { y: 80, rotation: 14, opacity: 0, duration: 1.8, ease: 'expo.out', transformOrigin: '50% 100%' }, .3);
    onArrive(sec, tl);
  }
  // Visit: the two panels, then the map opens out from a smaller rounded window while it settles (a slight zoom-out)
  {
    const sec = $('#visit'), win = $('.m-vs__window', sec);
    const tl = gsap.timeline({ paused: true, defaults: { ease: OUT } })
      .from($$('.vs__panel', sec), { y: 20, autoAlpha: 0, duration: .8, stagger: .1 }, 0);
    if (win) tl.fromTo(win, { clipPath: 'inset(10% 8% 10% 8% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 16px)', duration: 1.4, ease: 'expo.inOut' }, .2)
      .from($('.m-vs__size', win), { scale: 1.12, duration: 1.8, ease: 'expo.out' }, .3);
    tl.from($$('.m-vs__credit, .m-vs__open', sec), { y: 16, autoAlpha: 0, duration: .7, stagger: .08 }, .9);
    onArrive(sec, tl);
  }
  // Footer: the tagline, the actions, the rule, the columns and the meta line rise one after another
  {
    const ft = $('.m-ft');
    if (ft) {
      const rows = $$('.m-ft__tagline, .m-ft__actions, .m-ft__rule, .m-ft__col, .m-ft__meta, .m-ft__mark', ft);
      const tl = gsap.timeline({ paused: true }).from(rows, { y: 24, autoAlpha: 0, duration: 1, ease: OUT, stagger: .08 });
      onArrive(ft, tl, 'top 80%');
    }
  }

  // lazy images and fonts move things: measure again once they are in
  addEventListener('load', () => ScrollTrigger.refresh());
})();
