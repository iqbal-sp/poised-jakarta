/* Poised — Ch8 · Pricing, tickets on grey (Figma "Ch8 · Pricing — A2 · Tickets on grey", 1413:1843)
   Two tabs (Class Packs / Memberships), three cinema tickets each. No flowers (the client's call).

   Motion — a poker deal from the middle
   - arriving: eyebrow, title (out of its masks), tabs and the note come in. The middle ticket rises into place first,
     on its own. Then the other two are dealt out from under it like poker cards: each slips out from beneath the
     middle one, flicks along a short arc to the left / right, spins to its own angle and settles (a touch of
     overshoot on the turn only). The stars drift in last.
   - switching tab: the two side tickets slide back under the middle one, the middle one drops away, the faces
     change, and the new set is dealt the same way. The oxblood tab marker glides to the chosen tab.
   - hover: the ticket is picked up — it comes to the front, lifts and turns a little toward level, tilts gently toward
     the cursor and a soft light follows the cursor across the paper; its own shadow simply comes along (no extra
     hover shadow — the client found it odd). On
     leave it is laid back down and only drops behind the others once it has settled (no z-order pop). Hover waits
     while the tickets are being dealt.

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
      f: Object.fromEntries([...el.querySelectorAll('[data-f]')].map(n => [n.dataset.f, n])) };
  });
  const mid = cards.find(c => c.el.classList.contains('pr-card--mid')) || cards[1];
  const sides = cards.filter(c => c !== mid);          // left first, then right — the dealer's order
  const onTop = sides[sides.length - 1].el;            // the right ticket ends over the middle one's edge
  const tabs = $$('[data-pr-tab]'), ind = sec.querySelector('[data-pr-ind]');
  const stars = $$('[data-pr-star]');
  const intro = $$('[data-pr-in]'), lines = $$('[data-pr-line]');

  function fill(set) {
    SETS[set].forEach((c, i) => {
      const f = cards[i].f;
      f.kind.textContent = c.kind; f.no.textContent = c.no; f.name.textContent = c.name;
      f.price.textContent = c.price; f.valid.textContent = c.valid;
      f.items.innerHTML = c.items.map(t => `<li>${t}</li>`).join('');
      if (f.buy) f.buy.href = `https://wa.me/628138854545?text=${encodeURIComponent(`Hi Poised! I'd like to buy: ${c.kind} · ${c.name}.`)}`;
    });
  }

  /* ---------------- the deal ---------------- */
  // a side ticket waits squared up exactly under the middle one (its notches line up with the middle's, so nothing shows)
  const stackOf = c => ({ x: mid.cx - c.cx, y: mid.cy - c.cy });
  const arcOf = c => { const s = stackOf(c); return { x: s.x * .45, y: s.y * .45 - 46 }; };   // a short hop on the way out
  const MID_IN = { y: 70, scale: .94, rotation: -4 };
  const hidden = () => {
    gsap.set(mid.el, { x: 0, ...MID_IN, autoAlpha: 0 });
    sides.forEach(c => gsap.set(c.el, { ...stackOf(c), rotation: 0, scale: 1, autoAlpha: 0 }));
  };
  const atRest = () => { cards.forEach(c => gsap.set(c.el, { x: 0, y: 0, rotation: c.rot, scale: 1, autoAlpha: 1 })); gsap.set(onTop, { zIndex: 3 }); };

  const DEAL = { mid: 1, at: .55, gap: .1, fly: 1.05, turn: 1.25 };
  function deal() {
    const tl = gsap.timeline();
    // 1 · the middle ticket rises into place on its own
    tl.fromTo(mid.el, { x: 0, ...MID_IN, autoAlpha: 0 },
      { y: 0, scale: 1, rotation: 0, autoAlpha: 1, duration: DEAL.mid, ease: 'power3.out' }, 0);
    // 2 · the other two are dealt out from under it: a quick flick that glides to a stop, the spin settles last
    sides.forEach((c, i) => {
      const at = DEAL.at + i * DEAL.gap;
      tl.set(c.el, { ...stackOf(c), rotation: 0, scale: 1, autoAlpha: 1 }, at)
        .to(c.el, hasPath
          ? { motionPath: { path: [arcOf(c), { x: 0, y: 0 }], curviness: 1.2 }, duration: DEAL.fly, ease: 'power4.out' }
          : { x: 0, y: 0, duration: DEAL.fly, ease: 'power4.out' }, at)
        .to(c.el, { rotation: c.rot, duration: DEAL.turn, ease: 'back.out(1.6)' }, at)
        // lifted off the table while it flies, then laid down
        .to(c.el, { scale: 1.04, duration: DEAL.fly * .35, ease: 'power2.out' }, at)
        .to(c.el, { scale: 1, duration: DEAL.fly * .6, ease: 'power2.inOut' }, at + DEAL.fly * .35);
      // the right ticket rests over the middle one's edge (as in Figma): it comes out from under it and is laid down
      // on top, at the top of its lift, when only a sliver of the two still overlaps
      if (c.el === onTop) tl.set(c.el, { zIndex: 3 }, at + DEAL.fly * .45);
    });
    return tl;
  }
  function gather() {
    const tl = gsap.timeline();
    tl.set(onTop, { zIndex: '' }, 0);
    [...sides].reverse().forEach((c, i) => {
      tl.to(c.el, { ...stackOf(c), rotation: 0, duration: .55, ease: 'power2.in' }, i * .06);
    });
    tl.to(mid.el, { ...MID_IN, y: 40, autoAlpha: 0, duration: .35, ease: 'power2.in' }, .5)
      .set(sides.map(c => c.el), { autoAlpha: 0 }, .85);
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
    lowerAll();                                                  // a picked-up ticket is put down before the gather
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

  /* ---------------- hover: pick a ticket up ---------------- */
  const LIFT = { y: -16, scale: 1.03, level: .35, tilt: 5 };
  cards.forEach(c => {
    const paper = c.el.querySelector('.pr-card__paper');
    const sheen = c.el.querySelector('.pr-card__sheen');
    let up = false, drop = null, r = null, restZ = '';
    gsap.set(paper, { transformPerspective: 1100 });
    const tiltX = gsap.quickTo(paper, 'rotationX', { duration: .7, ease: 'power3.out' });
    const tiltY = gsap.quickTo(paper, 'rotationY', { duration: .7, ease: 'power3.out' });
    c.lift = () => {
      if (up || busy || gsap.isTweening(c.el) || gsap.getProperty(c.el, 'opacity') < 1) return;
      up = true;
      if (drop) drop.kill(); else restZ = c.el.style.zIndex;   // its place in the stack (the right ticket rests at 3)
      drop = null;
      c.el.style.zIndex = 5;
      paper.classList.add('is-up');
      r = c.el.getBoundingClientRect();
      if (REDUCED) return;
      gsap.to(paper, { y: LIFT.y, scale: LIFT.scale, rotation: -c.rot * LIFT.level, duration: .75, ease: 'power3.out', overwrite: 'auto' });
    };
    c.lower = instant => {
      if (!up) return;
      up = false;
      paper.classList.remove('is-up');
      const d = instant || REDUCED ? 0 : .85;
      if (!REDUCED) { tiltX(0); tiltY(0); }
      gsap.to(paper, { y: 0, scale: 1, rotation: 0, duration: d, ease: 'power3.out', overwrite: 'auto' });
      // stay in front until it is (almost) back down, then slip back into the stack
      drop = gsap.delayedCall(d * .6, () => { c.el.style.zIndex = restZ; drop = null; });
    };
    c.el.addEventListener('pointerenter', c.lift);
    c.el.addEventListener('pointerleave', () => c.lower());
    c.el.addEventListener('pointermove', e => {
      if (!up) { c.lift(); if (!up) return; }                 // the deal may have just finished under a resting cursor
      if (!r) r = c.el.getBoundingClientRect();
      const nx = gsap.utils.clamp(-1, 1, ((e.clientX - r.left) / r.width) * 2 - 1);
      const ny = gsap.utils.clamp(-1, 1, ((e.clientY - r.top) / r.height) * 2 - 1);
      sheen.style.setProperty('--mx', `${((nx + 1) * 50).toFixed(1)}%`);
      sheen.style.setProperty('--my', `${((ny + 1) * 50).toFixed(1)}%`);
      if (REDUCED) return;
      tiltY(nx * LIFT.tilt); tiltX(-ny * LIFT.tilt);
    }, { passive: true });
  });
  const lowerAll = () => cards.forEach(c => c.lower && c.lower(true));

  fill('packs');
  document.fonts.ready.then(() => moveInd(tabs[0], true));
  if (REDUCED) { atRest(); return; }

  /* ---------------- ambient ---------------- */
  const twinkle = stars.map((s, i) => gsap.fromTo(s, { scale: .7, opacity: .5 }, { scale: 1.15, opacity: 1, duration: 2.2 + i * .8, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * .6 }));
  // only while Pricing is on screen
  new IntersectionObserver(([e]) => twinkle.forEach(t => e.isIntersecting ? t.resume() : t.pause())).observe(sec);

  /* ---------------- arrival ---------------- */
  gsap.set(lines, { yPercent: 110 });
  gsap.set(intro, { autoAlpha: 0, y: 14 });
  hidden();

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(intro[0], { autoAlpha: 1, y: 0, duration: .6 }, 0)
    .to(lines, { yPercent: 0, duration: 1, stagger: .12 }, .05)
    .to(intro.slice(1), { autoAlpha: 1, y: 0, duration: .7 }, .3)
    .add(deal(), .35);

  gsap.matchMedia().add('(min-width: 1025px)', () => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 60%',
      onEnter: () => arrive.play(),
      onLeaveBack: () => arrive.reverse(),
    });
  });
})();
