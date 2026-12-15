/* Poised — Ch8 · Pricing, tickets on grey (Figma "Ch8 · Pricing — A2 · Tickets on grey", 1413:1843)
   Four tabs (Regular / Express / First Timer / SCBD Perks), one to four cinema tickets each, filled from
   pricing-data.js (the studio's price cards). No flowers (the client's call).

   Motion — a poker deal from the lead ticket
   - arriving: eyebrow, title (out of its masks), tabs and the note come in. The lead ticket rises into place first,
     on its own. Then the others are dealt out from under it like poker cards: each slips out from beneath the
     lead one, flicks along a short arc to the left / right, spins to its own angle and settles (a touch of
     overshoot on the turn only). The stars drift in last.
   - switching tab: the other tickets slide back under the lead one, the lead one drops away, the faces
     change, and the new set is dealt the same way. The oxblood tab marker glides to the chosen tab.
   - hover: the ticket is picked up — it comes to the front, lifts and turns a little toward level, tilts gently toward
     the cursor and a soft light follows the cursor across the paper; its own shadow simply comes along (no extra
     hover shadow — the client found it odd). On
     leave it is laid back down and only drops behind the others once it has settled (no z-order pop). Hover waits
     while the tickets are being dealt.

   Layout: where each ticket rests (its centre on the 1440×1048 canvas, its angle, its size) depends on how many
   tickets the tab has. Three is the Figma fan; four are drawn a little smaller so the fan still fits. Tickets further
   right rest over the ones on their left. The four ticket elements are in the page from the start (so main.js gives
   their WhatsApp pills the glaze hover); a tab simply uses as many as it needs. */
(() => {
  const sec = document.querySelector('.sec--pricing');
  const P = window.POISED_PRICING;
  if (!sec || !P || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasPath = typeof MotionPathPlugin !== 'undefined';
  if (hasPath) gsap.registerPlugin(MotionPathPlugin);
  const $$ = s => [...sec.querySelectorAll(s)];

  // x, y = the ticket's centre; r = angle; s = size. lead = the ticket that rises first, the rest are dealt from under it.
  const LAYOUT = {
    1: { lead: 0, at: [{ x: 700, y: 540, r: -4, s: 1 }] },
    2: { lead: 0, at: [{ x: 560, y: 610, r: -7, s: 1 }, { x: 965, y: 470, r: 7, s: 1 }] },
    3: { lead: 1, at: [{ x: 365.08, y: 710.14, r: -11, s: 1 }, { x: 686, y: 538, r: 0, s: 1 }, { x: 1067.24, y: 436.3, r: 12, s: 1 }] },
    4: { lead: 1, at: [{ x: 430, y: 745, r: -10, s: .84 }, { x: 690, y: 610, r: -3, s: .84 }, { x: 950, y: 495, r: 4, s: .84 }, { x: 1210, y: 395, r: 11, s: .84 }] },
  };

  const pool = $$('[data-pr-card]').map(el => ({ el,
    f: Object.fromEntries([...el.querySelectorAll('[data-f]')].map(n => [n.dataset.f, n])) }));
  const note = sec.querySelector('[data-pr-note]');
  const tabs = $$('[data-pr-tab]'), ind = sec.querySelector('[data-pr-ind]');
  const stars = $$('[data-pr-star]');
  const intro = $$('[data-pr-in]'), lines = $$('[data-pr-line]');
  let cards = [], mid = null, sides = [];

  function fill(set) {
    const data = P.sets[set], L = LAYOUT[data.length];
    pool.forEach((c, i) => {
      const d = data[i];
      c.el.hidden = !d;
      if (!d) return;
      const at = L.at[i];
      Object.assign(c, { cx: at.x, cy: at.y, rot: at.r, s: at.s, z: i + 1 });
      c.el.style.left = `${at.x - 200}px`; c.el.style.top = `${at.y - 260}px`; c.el.style.zIndex = c.z;
      const f = c.f;
      f.kind.textContent = d.kind; f.no.textContent = P.no(i); f.name.textContent = d.name;
      f.cur.textContent = d.cur; f.cur.hidden = !d.cur;
      f.price.textContent = d.price; f.valid.textContent = d.valid;
      f.items.innerHTML = d.items.map(t => `<li>${P.esc(t)}</li>`).join('');
      f.buy.href = P.wa(d);
      const label = d.cta || 'Buy via WhatsApp';
      f.cta.textContent = label; f.cta.dataset.text = label;
    });
    cards = pool.slice(0, data.length);
    mid = cards[L.lead];
    sides = cards.filter(c => c !== mid);          // left to right — the dealer's order
    if (note) note.textContent = P.notes[set];
  }

  /* ---------------- the deal ---------------- */
  // a side ticket waits squared up exactly under the lead one (its notches line up with the lead's, so nothing shows)
  const stackOf = c => ({ x: mid.cx - c.cx, y: mid.cy - c.cy });
  const arcOf = c => { const s = stackOf(c); return { x: s.x * .45, y: s.y * .45 - 46 }; };   // a short hop on the way out
  // the lead ticket rises from (and sinks back to) a little below its place, slightly smaller and turned
  const MID_IN = (c, y = 70) => ({ y, scale: .94 * c.s, rotation: c.rot - 4 });
  const hidden = () => {
    gsap.set(mid.el, { x: 0, ...MID_IN(mid), autoAlpha: 0 });
    sides.forEach(c => gsap.set(c.el, { ...stackOf(c), rotation: mid.rot, scale: c.s, autoAlpha: 0 }));
  };
  const atRest = () => cards.forEach(c => gsap.set(c.el, { x: 0, y: 0, rotation: c.rot, scale: c.s, autoAlpha: 1, zIndex: c.z }));

  // arrival: an unhurried first deal. Tab switch: the same deal, quicker and more overlapped, so the change reads as
  // one continuous motion rather than "everything leaves, a pause, everything comes back".
  const DEAL = { mid: 1, rise: 70, at: .55, gap: .1, fly: 1.05, turn: 1.25 };
  const SWAP = { mid: .7, rise: 44, at: .22, gap: .07, fly: .85, turn: 1 };
  function deal(o = DEAL) {
    const tl = gsap.timeline();
    // 1 · the lead ticket rises into place on its own
    tl.fromTo(mid.el, { x: 0, ...MID_IN(mid, o.rise), autoAlpha: 0, zIndex: mid.z },
      { y: 0, scale: mid.s, rotation: mid.rot, autoAlpha: 1, duration: o.mid, ease: 'power3.out' }, 0);
    // 2 · the others are dealt out from under it: a quick flick that glides to a stop, the spin settles last
    sides.forEach((c, i) => {
      const at = o.at + i * o.gap;
      tl.set(c.el, { ...stackOf(c), rotation: mid.rot, scale: c.s, autoAlpha: 1, zIndex: 0 }, at)
        .to(c.el, hasPath
          ? { motionPath: { path: [arcOf(c), { x: 0, y: 0 }], curviness: 1.2 }, duration: o.fly, ease: 'power4.out' }
          : { x: 0, y: 0, duration: o.fly, ease: 'power4.out' }, at)
        .to(c.el, { rotation: c.rot, duration: o.turn, ease: 'back.out(1.4)' }, at)
        // lifted off the table while it flies, then laid down
        .to(c.el, { scale: c.s * 1.04, duration: o.fly * .35, ease: 'power2.out' }, at)
        .to(c.el, { scale: c.s, duration: o.fly * .6, ease: 'power2.inOut' }, at + o.fly * .35)
        // at the top of its lift it takes its own place in the fan: tickets right of the lead one are laid down over
        // its edge (as in Figma), the ones on its left stay under it
        .set(c.el, { zIndex: c.z }, at + o.fly * .45);
    });
    return tl;
  }
  // tab switch, part 1: the fan folds back under the lead ticket and the whole stack sinks away. Nothing waits: the
  // side tickets start folding at once (no z-index jump — each one fades as it slides under the lead), and the lead
  // ticket starts sinking while they are still on their way.
  function gather() {
    const tl = gsap.timeline();
    [...sides].reverse().forEach((c, i) => {
      const at = i * .035;
      tl.to(c.el, { ...stackOf(c), rotation: mid.rot, scale: c.s * .98, duration: .48, ease: 'power3.inOut' }, at)
        .to(c.el, { autoAlpha: 0, duration: .2, ease: 'power1.in' }, at + .26);
    });
    tl.to(mid.el, { ...MID_IN(mid, 36), autoAlpha: 0, duration: .38, ease: 'power2.in' }, sides.length ? .24 : 0);
    if (note) tl.to(note, { autoAlpha: 0, duration: .25, ease: 'power1.in' }, 0);
    return tl;
  }

  /* ---------------- tabs ---------------- */
  // busy = the gather or deal running now (phase says which). A tab clicked mid-way is answered at once: during a
  // deal the tickets fold back from wherever they are; during a gather the new choice simply replaces the old one.
  let current = P.order[0], busy = null, phase = null;
  const run = (tl, ph) => { busy = tl; phase = ph; return tl; };
  const moveInd = (btn, instant) => gsap.to(ind, { y: btn.offsetTop, duration: instant || REDUCED ? 0 : .6, ease: 'expo.out', overwrite: true });
  function select(set) {
    if (set === current) return;
    const btn = tabs.find(t => t.dataset.prTab === set);
    tabs.forEach(t => t.setAttribute('aria-selected', String(t === btn)));
    moveInd(btn);
    current = set;
    if (REDUCED) { fill(set); atRest(); return; }
    if (busy && phase === 'gather') return;                      // its end deals whatever tab is current by then
    if (busy) busy.kill();
    lowerAll();                                                  // a picked-up ticket is put down before the gather
    run(gather(), 'gather').eventCallback('onComplete', () => {
      fill(current);
      if (note) gsap.to(note, { autoAlpha: 1, duration: .5, ease: 'power2.out' });
      run(deal(SWAP), 'deal').eventCallback('onComplete', () => { busy = null; phase = null; });
    });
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
  pool.forEach(c => {
    const paper = c.el.querySelector('.pr-card__paper');
    const sheen = c.el.querySelector('.pr-card__sheen');
    let up = false, drop = null, r = null, restZ = '';
    gsap.set(paper, { transformPerspective: 1100 });
    const tiltX = gsap.quickTo(paper, 'rotationX', { duration: .7, ease: 'power3.out' });
    const tiltY = gsap.quickTo(paper, 'rotationY', { duration: .7, ease: 'power3.out' });
    c.lift = () => {
      if (up || busy || gsap.isTweening(c.el) || gsap.getProperty(c.el, 'opacity') < 1) return;
      up = true;
      if (drop) drop.kill(); else restZ = c.el.style.zIndex;   // its place in the fan
      drop = null;
      c.el.style.zIndex = 9;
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
      // stay in front until it is (almost) back down, then slip back into the fan
      if (d) drop = gsap.delayedCall(d * .6, () => { c.el.style.zIndex = restZ; drop = null; });
      else { c.el.style.zIndex = restZ; drop = null; }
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
  const lowerAll = () => pool.forEach(c => c.lower && c.lower(true));

  fill(current);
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
    .to(intro.slice(1), { autoAlpha: 1, y: 0, duration: .7 }, .3);

  // the deal is built when it plays, for whichever tab is showing
  gsap.matchMedia().add('(min-width: 1025px)', () => {
    ScrollTrigger.create({
      trigger: sec, start: 'top 60%',
      onEnter: () => {
        arrive.play();
        if (busy) busy.kill();
        fill(current);                                           // a tab switch cut short by scrolling away
        if (note) gsap.set(note, { autoAlpha: 1 });
        hidden();
        run(deal().delay(.35), 'deal').eventCallback('onComplete', () => { busy = null; phase = null; });
      },
      onLeaveBack: () => {
        arrive.reverse();
        if (busy) busy.kill();
        busy = null; phase = null;
        lowerAll();
        gsap.to(cards.map(c => c.el), { autoAlpha: 0, duration: .4, ease: 'power2.in', overwrite: true });
      },
    });
  });
})();
