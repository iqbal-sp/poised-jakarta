/* Poised — Ch10 · You, Instagram bento (Figma 1324:1278)
   A quote card beside four Instagram posts (2 × 2).

   Motion
   - arriving: the quote card rises out of the ground (its edge wipes up), then the quote is revealed line by line out
     of masks (GSAP SplitText) and "yourself." lands last, slower and a touch longer, with its little star turning in.
     The handle + CTA follow. The posts wipe in one after another.
   - ambient: the star turns slowly (only while the section is on screen).
   - hover: a post's photo eases in closer and its caption lifts; the type card's lines part slightly (CSS). The CTA is
     magnetic (main.js) and the cursor reads "View" over the posts. */
(() => {
  const sec = document.querySelector('.sec--you');
  if (!sec || typeof gsap === 'undefined') return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const $ = s => sec.querySelector(s), $$ = s => [...sec.querySelectorAll(s)];
  const card = $('[data-you-quote]'), text = $('[data-you-text]'), self = $('[data-you-self]'), star = $('[data-you-star]');
  const bottom = $('[data-you-bottom]'), tiles = $$('[data-you-tile]');

  // ambient: the star turns slowly while the section is in view
  const spin = gsap.to(star, { rotation: 360, duration: 16, ease: 'none', repeat: -1, paused: true });
  new IntersectionObserver(([e]) => e.isIntersecting ? spin.play() : spin.pause()).observe(sec);

  const WIPE_FROM = 'inset(100% 0% 0% 0% round 8px)', WIPE_TO = 'inset(0% 0% 0% 0% round 8px)';
  gsap.set(card, { clipPath: WIPE_FROM, y: 40 });
  gsap.set(self, { yPercent: 110 });
  gsap.set(star, { scale: 0 });
  gsap.set(bottom, { autoAlpha: 0, y: 14 });
  gsap.set(tiles, { clipPath: WIPE_FROM, y: 40 });
  gsap.set(text, { autoAlpha: 0 });                       // until it is split into lines

  const build = () => {
    let lines = [];
    if (typeof SplitText !== 'undefined') {
      gsap.registerPlugin(SplitText);
      lines = SplitText.create(text, { type: 'lines', mask: 'lines', linesClass: 'you-line' }).lines;
    }
    gsap.set(text, { autoAlpha: 1 });
    if (lines.length) gsap.set(lines, { yPercent: 105 });

    const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
      .to(card, { clipPath: WIPE_TO, y: 0, duration: 1.2, ease: 'expo.out' }, 0)
      .to(tiles, { clipPath: WIPE_TO, y: 0, duration: 1.1, ease: 'expo.out', stagger: .1 }, .15);
    if (lines.length) arrive.to(lines, { yPercent: 0, duration: 1, stagger: .12 }, .35);
    const landAt = .35 + lines.length * .12 + .35;      // "yourself." lands last…
    arrive.to(self, { yPercent: 0, duration: 1.6, ease: 'expo.out' }, landAt)   // …slower, and it lingers
      .to(star, { scale: 1, duration: 1.2, ease: 'back.out(2)' }, landAt + .45)      // (its turn is the ambient spin)
      .to(bottom, { autoAlpha: 1, y: 0, duration: .8 }, landAt + .3);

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
