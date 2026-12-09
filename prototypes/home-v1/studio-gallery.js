/* Poised — Studio page · Inside the studio (Figma 1522:2448 "Studio gallery · E3 — Horizontal exhibition")

   A long cream wall (6357 × 900 design px) of the five rooms. The section pins; scrolling down slides the wall left.
   Motion (everything follows the scroll, so it plays backwards too):
   - glide: the wall follows the scroll with a little inertia, so it settles softly instead of stopping dead.
   - depth: photos hung behind a word move a touch slower than the wall, photos over it a touch faster. The offsets
     are measured from each room's middle, so every room lands as composed when it reaches the centre of the screen.
   - words: each giant word rises out of its own baseline as its room comes in (one piece — no letter splitting, so
     Svetze's kerning stays intact), its letter spacing closing in as it rises; the room number fades up with it.
   - photos: each opens like a blind — behind the word from the top, over it from the bottom — while the picture
     inside settles from a slight zoom.
   - speed: the photos and words lean a little with the scroll's speed (skew) and straighten as it slows.
   - focus: a photo grows a touch as it nears the middle of the screen.
   - window: the picture slides a little inside its frame as it crosses the screen.
   - float: the photos drift up and down very gently, each on its own beat (only while the section is on screen).
   - title: the room's name, fixed in the middle, swaps letter by letter as the rooms pass (GSAP SplitText).
   - arriving: as the section comes up, the first room's photos and word open in turn and the eyebrow, counter and
     line fade in.
   Tuning: studio.html?tune=1 opens a small panel with a slider for each of these (kept in localStorage for that
   browser only; the page itself always uses DEFAULTS). "Copy" puts the values on the clipboard.
   Reduced motion: still pinned and sliding, but no inertia, no depth, no lean / focus / float and nothing hidden. */
(() => {
  const sec = document.querySelector('.sec--sg');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED_SG = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TUNE = /[?&]tune=1/.test(location.search);
  const pin = sec.querySelector('[data-sg-pin]');
  // the run (studio.html): the hero and this gallery share one pinned screen; the hero leaves to the left as the
  // gallery comes in from the right, then the same scroll carries on along the rooms
  const run = sec.closest('[data-run]');
  const hero = run && run.querySelector('.sec--sh');
  const heroText = hero && hero.querySelector('.stage--front');
  const heroLight = hero && hero.querySelector('.stage--light');
  const dome = sec.querySelector('[data-sg-dome]'), domeIn = sec.querySelector('[data-sg-dome-in]');
  const rim = sec.querySelector('[data-sg-rim]');
  const heroFrames = hero ? [...hero.querySelectorAll('[data-sh-frame]')].map(f => ({ el: f, d: parseFloat(f.dataset.depth) || 1 })) : [];
  const tracks = [...sec.querySelectorAll('[data-sg-track]')];          // photos behind the title, photos over it
  const ui = [...sec.querySelectorAll('[data-sg-ui]')];
  const title = sec.querySelector('[data-sg-title]');
  const tWords = [...sec.querySelectorAll('[data-sg-tword]')];
  const TRACK_W = parseFloat(tracks[0].style.width) || 6520, STAGE_H = 900;   // the wall's length, set in studio.html

  /* the knobs (design px / ms / degrees). The page uses these; ?tune=1 lets you change them live.
     Values tuned by the user with the ?tune=1 panel (2026-12-09). */
  const DEFAULTS = {
    inertia: 140,      // ms — how long the wall takes to catch up with the scroll (0 = locked to it)
    depthBack: .13,    // how much slower the photos behind a word move
    depthFront: .14,   // how much faster the photos over a word move
    reveal: .89,       // how far into the screen (share of its width) a photo / word takes to open fully
    skew: 9.5,         // ° — the most the photos and words lean when the wall moves fast
    skewSens: 1.6,     // ° per (px / ms) of wall speed
    focus: .12,        // how much a photo grows at the middle of the screen
    window: .07,       // how far the picture slides inside its frame (share of the distance from the middle)
    tracking: .08,     // em — the extra letter spacing a word starts with before it closes in
    float: 8,          // px — how far the photos drift up and down
    floatSpeed: .23,   // drifts per second
  };
  const LS = 'poised.studio.gallery.tune';
  const P = { ...DEFAULTS };
  if (TUNE) { try { Object.assign(P, JSON.parse(localStorage.getItem(LS) || '{}')); } catch (e) { /* ignore */ } }
  if (REDUCED_SG) Object.assign(P, { inertia: 0, depthBack: 0, depthFront: 0, skew: 0, focus: 0, window: 0, tracking: 0, float: 0 });

  // the rooms: their (invisible) headings on the wall; each room's middle = the middle of its word as drawn there
  const words = [...sec.querySelectorAll('[data-sg-word]')].map(el => ({
    el, left: parseFloat(el.style.left), center: parseFloat(el.dataset.sgCenter) || 0, name: el.textContent.trim(),
  }));
  // the middle is given in the markup (data-sg-center); measured from the heading only if it's missing
  const measure = () => words.forEach(w => { if (!w.el.dataset.sgCenter) w.center = w.left + w.el.offsetWidth / 2; });
  measure();
  const items = [...sec.querySelectorAll('[data-sg-item]')].map((el, i) => ({
    el, inner: el.firstElementChild, i,
    back: el.dataset.sgLayer === 'back',
    left: parseFloat(el.style.left), width: parseFloat(el.style.width),
    room: +el.dataset.sgRoom,
    phase: i * 1.7 + (i % 3) * .9,
    v: -1, tf: '', inTf: '',
  }));

  /* fit: the 900-tall stage scaled to the screen, as wide as the screen */
  // the wall runs from the first room's middle to the last room's middle, each one centred on the screen
  let gs = 1, gw = 1440, travel = 0, x0 = 0, introD = 0;
  const fit = () => {
    const w = document.documentElement.clientWidth, h = innerHeight;
    gs = Math.min(w / 1440, h / STAGE_H);
    gw = w / gs;
    x0 = words[0].center - gw / 2;
    travel = Math.max(1, words[words.length - 1].center - words[0].center);
    introD = run ? gw : 0;                                             // the hand-over: one screen sideways
    sec.style.setProperty('--sg-dome', (h / 2).toFixed(1) + 'px');     // the dome's edge: a half circle the height of the screen
    sec.style.setProperty('--gs', gs.toFixed(5));
    sec.style.setProperty('--gw', gw.toFixed(2) + 'px');
    sec.style.setProperty('--gt', ((h - STAGE_H * gs) / 2).toFixed(2) + 'px');
  };
  fit();

  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const clamp = (v, a) => v < -a ? -a : v > a ? a : v;
  const easeOut = v => 1 - Math.pow(1 - v, 3);
  const state = { target: x0 - introD, cur: x0 - introD, prev: x0 - introD, arrived: false, heroH: -1, vel: 0, skew: 0, arrive: REDUCED_SG ? 1 : 0, room: 0, time: 0, inView: false };
  let running = false;                                                 // the glide loop (declared early: ScrollTrigger may call wake() on creation)

  /* the title: one name at a time in the middle, letter by letter (GSAP SplitText).
     Changing room, the letters of the old name drop out downwards one after another, left to right, and the new
     name's letters drop in from above in the same wave, each with a small turn that straightens as it lands
     (scrolling back: everything the other way up). Every letter has its own mask, and a new letter only starts once
     the old letters in its column have left — so no two letters are ever in the same place at once, even when a
     change starts while the last one is still running (fast scrolling).
     Svetze's kerning survives the split: each letter is nudged back to where the unsplit word had it. */
  const OUT = 110;                                                     // yPercent that clears a letter's mask
  const WAVE = .00034;                                                 // s per design px across the title
  const D_OUT = .5, D_IN = 1.05, GAP = .03;
  const nos = tWords.map(w => w.querySelector('.sg-title__no'));
  const names = tWords.map(w => w.querySelector('[data-sg-tname]'));
  gsap.set(tWords, { xPercent: -50 });
  gsap.set(nos, { opacity: 0 });
  let letters = [];                                                    // per name: [{ el, x0, x1 }] (title coords, 0 = centre)
  const splits = [];
  const split = () => {
    const sk = title.style.transform; title.style.transform = '';      // measure upright
    splits.forEach(s => s.revert()); splits.length = 0;
    letters = names.map(name => {
      const tn = name.firstChild;
      const r0 = name.getBoundingClientRect();
      const ratio = name.offsetWidth / (r0.width || 1);                // screen px → design px
      const range = document.createRange();
      const kerned = [];
      for (let i = 0; i < tn.length; i++) { range.setStart(tn, i); range.setEnd(tn, i + 1); kerned.push((range.getBoundingClientRect().left - r0.left) * ratio); }
      if (typeof SplitText === 'undefined') return [{ el: name, x0: -name.offsetWidth / 2, x1: name.offsetWidth / 2 }];
      const st = SplitText.create(name, { type: 'chars', mask: 'chars', charsClass: 'sg-ch' });
      splits.push(st);
      const boxes = st.chars.map(c => (c.parentElement !== name ? c.parentElement : c));
      const base = name.getBoundingClientRect().left;
      const lefts = boxes.map(b => (b.getBoundingClientRect().left - base) * ratio);
      for (let i = 1; i < boxes.length; i++) {
        const m = (kerned[i] - kerned[i - 1]) - (lefts[i] - lefts[i - 1]);
        if (Math.abs(m) > .05) boxes[i].style.marginLeft = `calc(${m.toFixed(2)}px - .06em)`;
      }
      const w = name.offsetWidth;
      return st.chars.map((c, i) => ({ el: c, x0: boxes[i].offsetLeft - w / 2, x1: boxes[i].offsetLeft + boxes[i].offsetWidth - w / 2 }));
    });
    letters.flat().forEach(l => gsap.set(l.el, { yPercent: -OUT, rotation: 0 }));
    title.style.transform = sk;
  };
  split();
  title.classList.add('is-ready');

  let shown = -1, lastSwap = -9;
  const showTitle = (to, dir) => {
    const up = dir >= 0 ? 1 : -1;                                      // 1: out downwards, in from above
    if (REDUCED_SG) {
      letters.forEach((ls, i) => ls.forEach(l => { gsap.killTweensOf(l.el); l.outEnd = 0; gsap.set(l.el, { yPercent: i === to ? 0 : -OUT, rotation: 0 }); }));
      nos.forEach((n, i) => gsap.set(n, { opacity: i === to ? 1 : 0 }));
      shown = to; return;
    }
    // fast scrolling (changes coming close together): a quicker, flatter wave so the title keeps up with the rooms
    const now = gsap.ticker.time;
    const fast = now - lastSwap < .8;
    lastSwap = now;
    const wave = fast ? .00012 : WAVE, dOut = fast ? .32 : D_OUT, dIn = fast ? .7 : D_IN, turn = fast ? 0 : 1;
    const X0 = -760;                                                   // the wave starts at the left of the screen
    const gone = [];                                                   // when each outgoing letter has left its column (s from now)
    letters.forEach((ls, i) => {
      if (i === to) return;
      ls.forEach(l => {
        // already moving out: let it finish (restarting it is what made the old name hang on when scrolling fast)
        if (l.outTween && l.outTween.isActive()) { gone.push({ x0: l.x0, x1: l.x1, t: Math.max(0, l.outEnd - now) }); return; }
        const y = +gsap.getProperty(l.el, 'yPercent');
        gsap.killTweensOf(l.el);
        l.outTween = null;
        if (Math.abs(y) >= OUT - .5) { gsap.set(l.el, { yPercent: -OUT, rotation: 0 }); return; }
        const delay = Math.max(0, (l.x0 - X0) * wave);
        l.outEnd = now + delay + dOut;
        l.outTween = gsap.to(l.el, { yPercent: up * OUT, rotation: up * 5 * turn, duration: dOut, ease: 'power2.in', delay,
          onComplete: () => { l.outTween = null; gsap.set(l.el, { yPercent: -OUT, rotation: 0 }); } });
        gone.push({ x0: l.x0, x1: l.x1, t: delay + dOut });
      });
      gsap.to(nos[i], { opacity: 0, duration: .25, ease: 'power1.out', overwrite: true });
    });
    // the new name comes in as one even wave: every letter keeps the same stagger (so no letter shows up alone, e.g. a
    // long name's first letter beside a short old name), and the whole wave starts just late enough that no letter
    // enters a column an old letter is still leaving
    const incoming = letters[to].map(l => {
      const y = +gsap.getProperty(l.el, 'yPercent');
      gsap.killTweensOf(l.el);                                         // incl. a way out it had started: it comes back
      l.outTween = null;
      const base = Math.max(0, (l.x0 - X0) * wave);
      let need = 0;                                                    // when its column is clear
      for (const g of gone) if (g.x0 < l.x1 + 8 && g.x1 > l.x0 - 8) need = Math.max(need, g.t + GAP);
      return { l, inView: Math.abs(y) < OUT - .5, base, need };
    });
    const shift = Math.max(gone.length ? (fast ? .04 : .1) : 0, ...incoming.filter(o => !o.inView).map(o => o.need - o.base));
    incoming.forEach(({ l, inView, base }) => {
      if (!inView) gsap.set(l.el, { yPercent: -up * OUT, rotation: -up * 7 * turn });
      gsap.to(l.el, { yPercent: 0, rotation: 0, duration: dIn, ease: 'expo.out', delay: inView ? 0 : base + shift,
        onComplete: () => gsap.set(l.el, { clearProps: 'transform' }) });   // landed: plain text again, crisp
    });
    gsap.to(nos[to], { opacity: 1, duration: .6, ease: 'power2.out', delay: fast ? .2 : .45, overwrite: true });
    shown = to;
  };


  /* the hand-over: the gallery comes in from the right inside a dome, over the hero, whose wall stays where it is */
  const placeRun = panel => {
    sec.style.transform = `translate3d(${(panel * gs).toFixed(2)}px,0,0)`;
    const gone = introD - panel;                                       // design px the gallery has come in
    const h = introD ? clamp01(gone / introD) : 1;
    if (Math.abs(h - state.heroH) > .0005) {
      state.heroH = h;
      // the hero's wall stays put and fills the screen the whole time (no gap, no dark band — the user's call); what
      // hangs on it drifts left at half the gallery's speed, the text a touch faster and the frames a touch slower
      // (by depth), so it stays there behind the dome's curve until the dome has covered it
      const hs = parseFloat(document.documentElement.style.getPropertyValue('--hs')) || 1;
      const drift = -(gone * gs * .5) / hs;                            // in the hero's own design px
      if (heroText) gsap.set(heroText, { x: drift - h * 260 });
      heroFrames.forEach(f => gsap.set(f.el, { x: drift + h * 150 * f.d }));
      if (heroLight) gsap.set(heroLight, { x: drift + h * 150 * .55 });
      // the gallery's dome: a half circle at first, flattening as it covers the screen (scale 1 → 31; the inner layer
      // counter-scales so only the curve changes); the light on its edge fades as it flattens. Open = a plain box again.
      if (dome) {
        const open = h >= .999;
        dome.classList.toggle('is-open', open);
        if (!open) {
          const sc = 1 + 30 * h * h * h * h;
          dome.style.transform = `scale(${sc.toFixed(4)})`;
          domeIn.style.transform = `scale(${(1 / sc).toFixed(5)})`;
          if (rim) rim.style.opacity = (Math.min(1, h * 8) * (1 - clamp01((sc - 1.4) / 3.2))).toFixed(3);
        }
      }
      // covered: the hero is hidden (and its WebGL light stops drawing); uncovered again: it comes back
      const covered = h >= .999;
      if (covered !== state.heroCovered) {
        state.heroCovered = covered;
        hero.style.visibility = covered ? 'hidden' : '';
        if (!covered && window.poisedStudioLight) window.poisedStudioLight.wake();
      }
    }
    if (!state.arrived && panel < introD * .55) startArrival();
  };

  const render = () => {
    const D = state.cur, t = state.time;
    const panel = Math.max(0, x0 - D);                                 // how far (design px) the gallery still sits to the right
    const x = Math.max(D, x0);                                         // the wall itself starts moving once the gallery is in
    if (run) placeRun(panel);
    const tt = `translate3d(${(-x).toFixed(2)}px,0,0)`;
    tracks.forEach(tr => { tr.style.transform = tt; });
    const c = x + gw / 2, half = gw / 2;
    const sk = state.skew;
    // photos
    for (const it of items) {
      const d = c - words[it.room].center;
      const shift = it.back ? d * P.depthBack : -d * P.depthFront;
      const sl = it.left + shift - x + panel;                           // its left edge on screen (design px)
      if (sl > gw + 200 || sl + it.width < -200) continue;             // off screen: leave it
      const e = clamp01((gw - sl) / (gw * P.reveal));
      const a = clamp01((state.arrive - it.i * .07) / .55);
      const v = REDUCED_SG ? 1 : easeOut(Math.min(e, a));
      const mid = (sl + it.width / 2 - half) / half;                   // −1 (left edge) … 0 (middle) … 1 (right edge)
      const fs = 1 + P.focus * Math.max(0, 1 - mid * mid);
      const fy = P.float ? Math.sin(t * P.floatSpeed * Math.PI * 2 + it.phase) * P.float : 0;
      const tf = `translate3d(${shift.toFixed(2)}px,${fy.toFixed(2)}px,0) scale(${fs.toFixed(4)}) skewX(${(-sk).toFixed(3)}deg)`;
      if (tf !== it.tf) { it.el.style.transform = tf; it.tf = tf; }
      if (Math.abs(v - it.v) > .001) {
        const hide = ((1 - v) * 100).toFixed(2) + '%';
        it.el.style.clipPath = it.back ? `inset(0 0 ${hide} 0)` : `inset(${hide} 0 0 0)`;
        it.v = v;
      }
      // the picture inside: settles from the opening zoom, slides with the window effect (kept big enough to cover)
      const wx = -mid * half * P.window;
      const base = 1 + Math.min(.3, (Math.abs(half * P.window) * 2.2) / it.width);
      const inTf = `translate3d(${wx.toFixed(2)}px,0,0) scale(${((1 + .16 * (1 - v)) * base).toFixed(4)})`;
      if (inTf !== it.inTf) { it.inner.style.transform = inTf; it.inTf = inTf; }
    }
    // (the title doesn't lean with the speed: skewed, the serif letters looked wrong when scrolling fast)
    // the title follows the room nearest the middle
    let best = 0, bd = Infinity;
    words.forEach((w, i) => { const d = Math.abs(c - w.center); if (d < bd) { bd = d; best = i; } });
    if (best !== state.room) {
      const from = state.room;
      state.room = best;
      if (state.titled) showTitle(best, best - from);
    }
    if (!state.titled && state.arrive > .12) { state.titled = true; showTitle(state.room, 1); }
  };

  /* the pin: one screen-width of scroll per screen-width of wall */
  // in the run: the hero's screen first (the hand-over), then the rooms — one pixel of scroll per pixel of travel
  const span = () => introD + travel;
  ScrollTrigger.create({
    trigger: run || sec, start: 'top top', pin: run || pin, anticipatePin: 1, invalidateOnRefresh: true,
    end: () => '+=' + Math.max(1, Math.round(span() * gs)),
    onUpdate: self => { state.target = x0 - introD + self.progress * span(); if (!P.inertia) state.cur = state.target; wake(); },
    onRefresh: self => { state.target = x0 - introD + self.progress * span(); wake(); },
  });

  /* the loop: glide toward the scroll target, read the wall's speed for the lean; keeps running while the section is
     on screen if the photos float, otherwise only while something still moves */
  function tick(time, dt) {                                            // a declaration: the pin may wake() it on creation
    const ms = Math.min(dt, 50) || 16;
    state.time = time;
    const k = P.inertia ? 1 - Math.exp(-ms / P.inertia) : 1;
    state.cur += (state.target - state.cur) * k;
    if (Math.abs(state.target - state.cur) < .05) state.cur = state.target;
    const vel = (state.cur - state.prev) / ms;                         // design px per ms
    state.prev = state.cur;
    state.vel += (vel - state.vel) * (1 - Math.exp(-ms / 90));
    const want = P.skew ? clamp(state.vel * P.skewSens, P.skew) : 0;
    state.skew += (want - state.skew) * (1 - Math.exp(-ms / 160));
    if (Math.abs(state.skew) < .002) state.skew = 0;
    render();
    const settled = state.cur === state.target && !state.skew && (state.arrive >= 1 || state.arrive === 0);
    if (settled && !(P.float && state.inView)) { gsap.ticker.remove(tick); running = false; }
  }
  function wake() { if (!running) { running = true; gsap.ticker.add(tick); } }
  new IntersectionObserver(([en]) => { state.inView = en.isIntersecting; if (state.inView) wake(); }).observe(sec);

  /* arriving: the first room opens, the eyebrow / counter / line fade in */
  function startArrival() {
    if (state.arrived || REDUCED_SG) { state.arrived = true; return; }
    state.arrived = true;
    gsap.to(state, { arrive: 1, duration: 2.4, ease: 'none', onUpdate: wake, onComplete: wake });
    gsap.to(ui, { opacity: 1, y: 0, duration: 1.4, ease: 'power3.out', stagger: .1, delay: .5 });
  }
  if (!REDUCED_SG) {
    gsap.set(ui, { opacity: 0, y: 10 });
    // without the run, the gallery arrives as it scrolls up into view; in the run, when it's half in (placeRun)
    if (!run) ScrollTrigger.create({ trigger: sec, start: 'top 62%', once: true, onEnter: startArrival });
  }

  // ScrollTrigger refreshes itself on resize (and studio-page.js refreshes after its own fit); the stage refits first
  addEventListener('resize', () => { fit(); render(); });
  // the letters are measured for kerning once the real font is in: re-split then, and show the room again
  document.fonts.ready.then(() => { fit(); measure(); split(); if (shown >= 0) { const r = shown; shown = -1; showTitle(r, 1); } ScrollTrigger.refresh(); render(); });
  render();

  /* ---- ?tune=1 : a small panel to play with the knobs live ---- */
  if (!TUNE) return;
  const SPEC = [
    ['inertia', 'Inersia (ms)', 0, 400, 10],
    ['depthBack', 'Kedalaman · belakang', 0, .4, .01],
    ['depthFront', 'Kedalaman · depan', 0, .4, .01],
    ['reveal', 'Jarak buka foto', .15, .9, .01],
    ['skew', 'Skew maks (°)', 0, 12, .5],
    ['skewSens', 'Skew · kepekaan', 0, 5, .1],
    ['focus', 'Fokus tengah (skala)', 0, .2, .01],
    ['window', 'Parallax dalam bingkai', 0, .15, .005],
    ['float', 'Melayang (px)', 0, 20, 1],
    ['floatSpeed', 'Melayang · kecepatan', .05, 1, .01],
  ];
  const panel = document.createElement('div');
  panel.setAttribute('style', 'position:fixed;left:16px;bottom:16px;z-index:9999;width:280px;max-height:80vh;overflow:auto;padding:14px 16px 12px;border-radius:12px;background:rgba(26,16,14,.92);color:#FBF1EC;font:12px/1.35 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)');
  panel.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:13px">Galeri · tuning</b><span><button data-t="reset" style="all:unset;cursor:pointer;margin-right:12px;opacity:.75">Reset</button><button data-t="copy" style="all:unset;cursor:pointer;color:#FFB197">Copy</button></span></div>';
  const inputs = {};
  for (const [key, label, min, max, step] of SPEC) {
    const row = document.createElement('label');
    row.setAttribute('style', 'display:block;margin:0 0 9px');
    row.innerHTML = `<span style="display:flex;justify-content:space-between"><span>${label}</span><output style="opacity:.8"></output></span><input type="range" min="${min}" max="${max}" step="${step}" style="width:100%;accent-color:#C2551F">`;
    const inp = row.querySelector('input'), out = row.querySelector('output');
    const show = () => { out.textContent = (+P[key]).toString(); };
    inp.value = P[key]; show();
    inp.addEventListener('input', () => {
      P[key] = +inp.value; show();
      localStorage.setItem(LS, JSON.stringify(P));
      items.forEach(it => { it.v = -1; it.tf = ''; it.inTf = ''; });
      words.forEach(w => { w.v = -1; w.ls = -1; });
      wake(); render();
    });
    inputs[key] = { inp, show };
    panel.appendChild(row);
  }
  panel.querySelector('[data-t="reset"]').addEventListener('click', () => {
    Object.assign(P, DEFAULTS); localStorage.removeItem(LS);
    for (const k in inputs) { inputs[k].inp.value = P[k]; inputs[k].show(); }
    items.forEach(it => { it.v = -1; it.tf = ''; it.inTf = ''; });
    words.forEach(w => { w.v = -1; w.ls = -1; });
    wake(); render();
  });
  panel.querySelector('[data-t="copy"]').addEventListener('click', e => {
    const txt = JSON.stringify(P);
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(
      () => { e.target.textContent = 'Copied ✓'; setTimeout(() => { e.target.textContent = 'Copy'; }, 1400); },
      () => { prompt('Copy these values:', txt); });
  });
  // keep the wheel on the sliders from scrolling the page (Lenis listens on window)
  panel.addEventListener('wheel', e => e.stopPropagation(), { passive: true });
  panel.setAttribute('data-lenis-prevent', '');
  document.body.appendChild(panel);
})();
