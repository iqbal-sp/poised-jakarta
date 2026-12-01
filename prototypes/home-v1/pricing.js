/* Poised — Ch8 · Pricing, postcards (Figma "Ch8 · Pricing — postcards (your layout)", 1304:1269)
   Two tabs (Class Packs / Memberships), three postcards each.

   Motion — a tarot spread
   - arriving: eyebrow, title (out of its masks), tabs and the note come in; then the three postcards are dealt from
     a deck just off the bottom-left corner: each sweeps along a curved path (MotionPath) up and across into its
     place, turning from the dealer's angle to its own — all three together as one spread, on one smooth curve.
     As the spread settles the stamps and postmarks are pressed on. The roses and stars drift in last.
   - switching tab: the postcards are gathered back into the deck (last one first), their faces change, and the new
     set is dealt the same way. The dark tab marker glides to the chosen tab.
   - hover: the postcard is picked up — it lifts toward you, comes to the front, its shadow deepens and the stamp
     tilts. The roses sway gently and the stars twinkle.

   DATA: prices and validity are DUMMY (as in Figma) until the studio's packages arrive. The Memberships set mirrors
   the Class Packs layout with placeholder names. */
(() => {
  const sec = document.querySelector('.sec--pricing');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasPath = typeof MotionPathPlugin !== 'undefined';
  if (hasPath) gsap.registerPlugin(MotionPathPlugin);
  const $$ = s => [...sec.querySelectorAll(s)];

  const SETS = {
    packs: [
      { kind: 'Class pack', no: 'No. 01', name: 'Single class', price: '000.000', valid: 'Valid 7 days (dummy)', items: ['1 group class', 'Any category', 'Book via WhatsApp'] },
      { kind: 'Class pack', no: 'No. 02', name: '5-class pack', price: '000.000', valid: 'Valid 30 days (dummy)', items: ['5 group classes', 'Any category', 'Book via WhatsApp'] },
      { kind: 'Class pack', no: 'No. 03', name: '10-class pack', price: '000.000', valid: 'Valid 60 days (dummy)', items: ['10 group classes', 'Any category', 'Book via WhatsApp'] },
    ],
    memberships: [   // placeholders until the studio's memberships are known
      { kind: 'Membership', no: 'No. 01', name: '1-month', price: '000.000', valid: 'Valid 30 days (dummy)', items: ['Group classes (dummy)', 'Any category', 'Book via WhatsApp'] },
      { kind: 'Membership', no: 'No. 02', name: '3-month', price: '000.000', valid: 'Valid 90 days (dummy)', items: ['Group classes (dummy)', 'Any category', 'Book via WhatsApp'] },
      { kind: 'Membership', no: 'No. 03', name: '6-month', price: '000.000', valid: 'Valid 180 days (dummy)', items: ['Group classes (dummy)', 'Any category', 'Book via WhatsApp'] },
    ],
  };

  const cards = $$('[data-pr-card]').map(el => {
    const left = parseFloat(el.style.left), top = parseFloat(el.style.top);
    return { el, rot: parseFloat(el.dataset.rot) || 0, cx: left + 200, cy: top + 260,
      f: Object.fromEntries([...el.querySelectorAll('[data-f]')].map(n => [n.dataset.f, n])),
      press: [el.querySelector('[data-pr-stamp]'), el.querySelector('[data-pr-postmark]')] };
  });
  const tabs = $$('[data-pr-tab]'), ind = sec.querySelector('[data-pr-ind]');
  const roses = $$('[data-pr-rose]'), stars = $$('[data-pr-star]');
  const intro = $$('[data-pr-in]'), lines = $$('[data-pr-line]');

  // postmarks carry today's date
  const d = new Date(), two = n => String(n).padStart(2, '0');
  $$('[data-pr-date]').forEach(n => { n.textContent = `${two(d.getDate())} · ${two(d.getMonth() + 1)} · ${two(d.getFullYear() % 100)}`; });

  function fill(set) {
    SETS[set].forEach((c, i) => {
      const f = cards[i].f;
      f.kind.textContent = c.kind; f.no.textContent = c.no; f.name.textContent = c.name;
      f.price.textContent = c.price; f.valid.textContent = c.valid;
      f.items.innerHTML = c.items.map(t => `<li>${t}</li>`).join('');
    });
  }

  /* ---------------- the deal ---------------- */
  const DECK = { x: -260, y: 1260 };   // just off the bottom-left corner (design px)
  const HAND = -38;                    // the angle cards leave the deck at
  const startOf = c => ({ x: DECK.x - c.cx, y: DECK.y - c.cy });
  const midOf = c => { const s = startOf(c); return { x: s.x * .42, y: s.y * .42 - 230 }; };   // arc up and across
  const atDeck = () => cards.forEach(c => gsap.set(c.el, { ...startOf(c), rotation: HAND, scale: .9, autoAlpha: 0 }));
  const atRest = () => cards.forEach(c => gsap.set(c.el, { x: 0, y: 0, rotation: c.rot, scale: 1, autoAlpha: 1 }));

  // all three travel together as one spread: a tiny offset so they fan out rather than queue, one smooth curve
  // for position, turn and scale alike (no overshoot), and the stamps press on together as the spread settles
  const DEAL = { dur: 1.4, gap: .06, ease: 'power2.inOut' };
  function deal() {
    const tl = gsap.timeline();
    cards.forEach((c, i) => {
      const at = i * DEAL.gap;
      tl.set(c.el, { ...startOf(c), rotation: HAND, scale: .9, autoAlpha: 1 }, at)
        .to(c.el, hasPath
          ? { motionPath: { path: [midOf(c), { x: 0, y: 0 }], curviness: 1.3 }, duration: DEAL.dur, ease: DEAL.ease }
          : { x: 0, y: 0, duration: DEAL.dur, ease: DEAL.ease }, at)
        .to(c.el, { rotation: c.rot, scale: 1, duration: DEAL.dur, ease: DEAL.ease }, at);
    });
    tl.fromTo(cards.flatMap(c => c.press), { '--press': 1.3, autoAlpha: 0 },
      { '--press': 1, autoAlpha: 1, duration: .5, ease: 'power3.out', stagger: .04 }, DEAL.dur - .25);
    return tl;
  }
  function gather() {
    const tl = gsap.timeline();
    tl.to(cards.flatMap(c => c.press), { autoAlpha: 0, duration: .2 }, 0);
    [...cards].reverse().forEach((c, i) => {
      const at = i * .04;
      tl.to(c.el, hasPath
          ? { motionPath: { path: [midOf(c), startOf(c)], curviness: 1.3 }, duration: .7, ease: 'power2.in' }
          : { ...startOf(c), duration: .7, ease: 'power2.in' }, at)
        .to(c.el, { rotation: HAND, scale: .9, duration: .7, ease: 'power2.in' }, at)
        .set(c.el, { autoAlpha: 0 }, at + .7);
    });
    return tl;
  }

  /* ---------------- tabs ---------------- */
  let current = 'packs', busy = null, pending = null;
  const moveInd = (btn, instant) => gsap.to(ind, { y: btn.offsetTop, duration: instant || REDUCED ? 0 : .6, ease: 'expo.out', overwrite: true });
  function select(set) {
    if (set === current && !pending) return;
    const btn = tabs.find(t => t.dataset.prTab === set);
    tabs.forEach(t => t.setAttribute('aria-selected', String(t === btn)));
    moveInd(btn);
    if (REDUCED) { current = set; fill(set); return; }
    if (busy) { pending = set; return; }                         // finish the current deal first, then follow
    current = set;
    busy = gsap.timeline({ onComplete: () => { busy = null; if (pending && pending !== current) { const p = pending; pending = null; select(p); } else pending = null; } })
      .add(gather())
      .add(() => fill(set))
      .add(deal(), '+=.05');
  }
  tabs.forEach(t => t.addEventListener('click', () => select(t.dataset.prTab)));
  sec.querySelector('[data-pr-tabs]').addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const i = (tabs.findIndex(t => t.dataset.prTab === current) + (e.key === 'ArrowDown' ? 1 : -1) + tabs.length) % tabs.length;
    tabs[i].focus(); select(tabs[i].dataset.prTab);
  });

  roses.forEach(r => gsap.set(r, { rotation: parseFloat(r.dataset.rot) || 0 }));
  fill('packs');
  document.fonts.ready.then(() => moveInd(tabs[0], true));
  if (REDUCED) { atRest(); return; }

  /* ---------------- ambient ---------------- */
  roses.forEach((r, i) => gsap.to(r, { rotation: `+=${i ? -3 : 3}`, duration: 5 + i * 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 2.5 }));
  stars.forEach((s, i) => gsap.fromTo(s, { scale: .7, opacity: .5 }, { scale: 1.15, opacity: 1, duration: 2.2 + i * .8, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * .6 }));

  /* ---------------- arrival ---------------- */
  gsap.set(lines, { yPercent: 110 });
  gsap.set(intro, { autoAlpha: 0, y: 14 });
  gsap.set(roses, { autoAlpha: 0, scale: .85 });
  atDeck();

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(intro[0], { autoAlpha: 1, y: 0, duration: .6 }, 0)
    .to(lines, { yPercent: 0, duration: 1, stagger: .12 }, .05)
    .to(intro.slice(1), { autoAlpha: 1, y: 0, duration: .7 }, .3)
    .add(deal(), .35)
    .to(roses, { autoAlpha: 1, scale: 1, duration: 1.2, ease: 'power2.out', stagger: .15 }, 1.2);

  gsap.matchMedia().add('(min-width: 1025px)', () => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 60%',
      onEnter: () => arrive.play(),
      onLeaveBack: () => arrive.reverse(),
    });
  });
})();
