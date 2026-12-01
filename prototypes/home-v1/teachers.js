/* Poised — Ch5 · Inspiring Teachers (Figma 1232:2700, "Arc carousel (refined)")
   Ten teachers stand on one big circle, the card track (centre 720,1930 · r 1360 in design px), 9° apart.
   The active one stands upright at the top, inside the halo; the others lean away along the arc, shrink to 168px
   and fade (1 · .92 · .78 · .60 · .42). The wheel is endless: a card leaving one end comes back at the other,
   unseen (offset ±5 is fully faded).

   Copy: names and the classes each teacher leads come from "Poised Classes and Teachers.docx" ("Find … on …");
   Windy's line is the one written in Figma. Photos are the Figma placeholder until real portraits arrive.

   Motion
   - arriving: scrolls in normally after Ch4. Once it is mostly up, the title lines slide up out of their masks, the orbits
     turn into place, the cards fan out from the top of the arc, the halo + crown star settle, name and CTA follow.
   - turning (arrows · a card · drag · ← → keys · horizontal trackpad swipe): the whole wheel glides, the orbit rings
     turn with it at a slower pace (depth), their stars ride along; the halo breathes, the crown star turns 45°,
     name / classes / counter roll in the direction of travel, the progress line grows.
   - hover: a side card lifts outward along its radius and brightens (cursor shows which way it will turn);
     the active card's photo zooms gently. The sky + sunlight drift a little with the mouse, the leaf shadow too
     (main.js), and the small stars twinkle. */
(() => {
  const sec = document.querySelector('.sec--ch5');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = s => sec.querySelector(s);

  /* ---------------- data ---------------- */
  const TEACHERS = [
    ['Windy', 'Barre · Barreless · Toning by Poised'],
    ['Miyane', 'Barreless · Barre-belles'],
    ['Amanda', 'Mat Pilates · Reformer Pilates'],
    ['Natalia', 'Mat Pilates · Reformer Pilates'],
    ['Tari', 'Mindful Vinyasa'],
    ['Nu', 'Gentle Flow Yoga'],
    ['Anne', 'Yin Yoga'],
    ['Stephanie', 'Yoga After Hours · Sunday Vinyasa Flow'],
    ['Nadiah', 'Toning by Poised'],
    ['Uul', 'Raks Sharki'],
  ];
  // real photos (Figma cards 1232:2776 …), cropped to the Figma framing with the card's soft-light tone baked in;
  // teachers without a photo yet keep the placeholder
  const PHOTOS = { Miyane: 'miyane', Natalia: 'natalia', Stephanie: 'stephanie' };
  const PLACEHOLDER = 'assets/teachers/teacher-placeholder-toned.jpg';
  const photoOf = name => PHOTOS[name] ? `assets/teachers/${PHOTOS[name]}.jpg?v=1` : PLACEHOLDER;
  const N = TEACHERS.length;

  /* ---------------- geometry (design px) ---------------- */
  const CX = 720, CY = 1930;           // centre of the card track / orbits
  const R = 1360;                      // card centres
  const TAG_R = 1226;                  // name tags, just below each card
  const STEP = 9;                      // degrees between two teachers
  const GAP = 1.6;                     // extra room either side of the active card (B · Rose: 10.6° · 19.6° · 28.6° · 37.6°)
  const angleOf = o => o * STEP + GAP * Math.max(-1, Math.min(1, o));
  const RAD = Math.PI / 180;
  const ARC_PX = R * STEP * RAD;       // ≈ 214px of arc per teacher (drag distance for one step)
  const SMALL = 168 / 220;             // side cards are 168×224, the active one 220×292
  const OPA = [1, .92, .78, .6, .42, 0];
  const RING_TURN = .35, OUTER_TURN = .18;   // the orbits turn slower than the cards → depth

  const wrap = o => (((o + N / 2) % N) + N) % N - N / 2;   // any offset → [-5, 5)
  const mod = i => ((i % N) + N) % N;
  const opaAt = a => (a >= 5 ? 0 : OPA[Math.floor(a)] + (OPA[Math.floor(a) + 1] - OPA[Math.floor(a)]) * (a % 1));
  const easeOut = t => 1 - (1 - t) * (1 - t);
  const pad = n => String(n).padStart(2, '0');

  /* ---------------- DOM ---------------- */
  const arc = $('[data-ch5-arc]'), dragEl = $('[data-ch5-drag]');
  const halo = $('[data-ch5-halo]'), crown = $('[data-ch5-crown]');
  const ring = $('[data-ch5-ring]'), outer = $('[data-ch5-outer]'), track = $('[data-ch5-track]');
  const sky = $('[data-ch5-sky]'), sun = $('[data-ch5-sun]'), haze = $('[data-ch5-haze]'), roses = $('[data-ch5-roses]');
  const nameEl = $('[data-ch5-name]'), classesEl = $('[data-ch5-classes]'), curEl = $('[data-ch5-current]');
  const bar = $('[data-ch5-bar]'), cta = $('[data-ch5-cta]');
  const prevBtn = $('[data-ch5-prev]'), nextBtn = $('[data-ch5-next]');
  const stars = [...sec.querySelectorAll('[data-ch5-star]')];
  const lines = [...sec.querySelectorAll('[data-ch5-line]')];
  const lede = $('[data-ch5-lede]');
  const info = [...$('[data-ch5-info]').children];
  const controls = [...$('[data-ch5-controls]').children];

  const cards = TEACHERS.map(([name, classes], i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'ch5__card';
    el.setAttribute('aria-label', `${name} — ${classes}`);
    el.innerHTML = `<img src="${photoOf(name)}" alt="" draggable="false" decoding="async"><span class="ch5__veil" aria-hidden="true"></span><span class="ch5__tone" aria-hidden="true"></span>`;
    const tag = document.createElement('span');
    tag.className = 'ch5__tag';
    tag.setAttribute('aria-hidden', 'true');
    tag.textContent = name;
    arc.append(el, tag);
    return { i, el, tag, veil: el.querySelector('.ch5__veil'), lift: 0, glow: 0, cursor: '' };
  });

  /* ---------------- layout: everything on the arc follows one number, state.pos ---------------- */
  const state = { pos: 0, spread: 1, show: 1, turn: 0 };
  const setRing = gsap.quickSetter(ring, 'rotation', 'deg');
  const setOuter = gsap.quickSetter(outer, 'rotation', 'deg');
  let dirty = true, activeIdx = -1, lastRound = 0;

  function layout() {
    cards.forEach(c => {
      const real = wrap(c.i - state.pos);            // where this card sits, in steps from the top
      const o = real * state.spread;                 // (arrival: the fan opens from a tighter arc)
      const a = Math.abs(real);
      const deg = angleOf(o);
      const th = deg * RAD;
      const sin = Math.sin(th), cos = Math.cos(th);
      const near = Math.min(a, 1);
      const scale = 1 + (SMALL - 1) * easeOut(near);
      const op = Math.min(1, opaAt(a) + c.glow) * state.show;
      const r = R + c.lift;
      c.el.style.transform = `translate(${(CX + r * sin).toFixed(2)}px,${(CY - r * cos).toFixed(2)}px) rotate(${deg.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
      c.el.style.opacity = op.toFixed(3);
      c.el.style.zIndex = 20 - Math.round(a * 2);
      c.el.style.visibility = op < .005 ? 'hidden' : 'visible';
      c.veil.style.opacity = (1 - near).toFixed(3);
      const tr = TAG_R + c.lift;
      c.tag.style.transform = `translate(${(CX + tr * sin).toFixed(2)}px,${(CY - tr * cos).toFixed(2)}px) rotate(${deg.toFixed(3)}deg) translate(-50%,-50%)`;
      c.tag.style.opacity = (op * near).toFixed(3);
      // the custom cursor says what a click will do: read (active) or turn left / right
      const want = a < .5 ? 'label' : real < 0 ? 'arrow-left' : 'arrow-right';
      if (want !== c.cursor) {
        c.cursor = want;
        c.el.setAttribute('data-cursor', want);
        if (want === 'label') c.el.setAttribute('data-cursor-label', 'Read|story'); else c.el.removeAttribute('data-cursor-label');
      }
    });
    setRing(-state.pos * STEP * RING_TURN + state.turn);
    setOuter(-state.pos * STEP * OUTER_TURN + state.turn * .6);

    const rounded = Math.round(state.pos);
    if (mod(rounded) !== activeIdx) setActive(mod(rounded), Math.sign(rounded - lastRound) || 1);
    lastRound = rounded;
  }
  gsap.ticker.add(() => { if (dirty) { dirty = false; layout(); } });
  const touch = () => { dirty = true; };

  /* ---------------- the active teacher ---------------- */
  // text leaves in the direction of travel and the new text comes in behind it
  function roll(el, text, dir) {
    if (REDUCED || activeIdx === -1) { el.textContent = text; return; }
    gsap.to(el, { yPercent: -100 * dir, autoAlpha: 0, duration: .26, ease: 'power2.in', overwrite: true,
      onComplete: () => {
        el.textContent = text;
        gsap.fromTo(el, { yPercent: 100 * dir, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: .6, ease: 'power3.out' });
      } });
  }

  function setActive(idx, dir) {
    const first = activeIdx === -1;
    const [name, classes] = TEACHERS[idx];
    roll(nameEl, name, dir);
    roll(classesEl, classes, dir);
    roll(curEl, pad(idx + 1), dir);
    cards.forEach(c => {
      c.el.classList.toggle('is-active', c.i === idx);
      c.el.toggleAttribute('aria-current', c.i === idx);
    });
    cta.setAttribute('aria-label', `Read ${name}'s story`);
    gsap.to(bar, { scaleX: (idx + 1) / N, duration: first ? 0 : .8, ease: 'power3.out', overwrite: 'auto' });
    if (!first && !REDUCED) {
      // the halo breathes out and back in around the newcomer; the crown star turns an eighth
      gsap.timeline({ overwrite: 'auto' })
        .to(halo, { scale: .965, opacity: .4, duration: .22, ease: 'power2.out' })
        .to(halo, { scale: 1, opacity: 1, duration: .8, ease: 'power3.out' });
      gsap.to(crown, { rotation: `+=${45 * dir}`, duration: .9, ease: 'power3.out' });
      // the rose haze behind the halo dims for a beat and glows back up behind the newcomer
      if (gsap.getProperty(haze, 'opacity') > .5) gsap.fromTo(haze, { opacity: .55 }, { opacity: 1, duration: 1.2, ease: 'power2.out', overwrite: 'auto' });
    }
    activeIdx = idx;
  }

  /* ---------------- turning the wheel ---------------- */
  function go(target) {
    gsap.to(state, { pos: target, duration: REDUCED ? 0 : 1.05, ease: 'power3.out', overwrite: 'auto', onUpdate: touch });
    if (REDUCED) touch();
  }
  const goBy = d => go(Math.round(state.pos) + d);
  prevBtn.addEventListener('click', () => goBy(-1));
  nextBtn.addEventListener('click', () => goBy(1));

  // keyboard: ← → anywhere inside the section
  sec.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); goBy(-1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); goBy(1); }
  });

  // horizontal trackpad swipe over the arc (vertical scrolling is left alone)
  let wheelAcc = 0, wheelLock = 0;
  const onWheel = e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    const now = performance.now();
    if (now < wheelLock) return;
    wheelAcc += e.deltaX;
    if (Math.abs(wheelAcc) > 40) { goBy(Math.sign(wheelAcc)); wheelAcc = 0; wheelLock = now + 420; }
  };
  dragEl.addEventListener('wheel', onWheel, { passive: false });
  arc.addEventListener('wheel', onWheel, { passive: false });

  // click a side card → it turns to the top (shortest way round); the active card / CTA open the story (not built yet)
  cards.forEach(c => {
    c.el.addEventListener('click', () => {
      if (dragged) return;
      const base = Math.round(state.pos);
      const off = Math.round(wrap(c.i - base));
      if (off !== 0) go(base + off);
    });
    if (REDUCED) return;
    // hover: a side card lifts outward along its radius and brightens; the active one's photo zooms (CSS)
    c.el.addEventListener('pointerenter', () => {
      if (drag && drag.moved) return;
      const isActive = c.el.classList.contains('is-active');
      gsap.to(c, { lift: isActive ? 0 : 16, glow: isActive ? 0 : .16, duration: .6, ease: 'power3.out', overwrite: 'auto', onUpdate: touch });
      if (isActive) gsap.to(halo, { scale: 1.025, duration: .7, ease: 'power3.out', overwrite: 'auto' });
    });
    c.el.addEventListener('pointerleave', () => {
      gsap.to(c, { lift: 0, glow: 0, duration: .7, ease: 'power3.out', overwrite: 'auto', onUpdate: touch });
      gsap.to(halo, { scale: 1, duration: .7, ease: 'power3.out', overwrite: 'auto' });
    });
  });
  cta.addEventListener('click', e => e.preventDefault());            // teacher story popup: next step

  // drag: the wheel follows the pointer along the arc, then settles on the nearest teacher (a flick carries on)
  const designScale = () => parseFloat(document.documentElement.style.getPropertyValue('--c5s')) || 1;
  let drag = null, dragged = false;
  const down = e => {
    if (e.button !== 0) return;
    dragged = false;
    drag = { x0: e.clientX, p0: state.pos, id: e.pointerId, el: e.currentTarget, moved: false, lx: e.clientX, lt: performance.now(), v: 0 };
  };
  dragEl.addEventListener('pointerdown', down);
  arc.addEventListener('pointerdown', down);
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = (e.clientX - drag.x0) / designScale();
    if (!drag.moved) {
      if (Math.abs(dx) < 4) return;                                  // a plain click stays a click
      drag.moved = true;
      drag.el.setPointerCapture?.(drag.id);
      dragEl.classList.add('is-dragging'); arc.classList.add('is-dragging');
      gsap.killTweensOf(state, 'pos');
      cards.forEach(c => gsap.to(c, { lift: 0, glow: 0, duration: .4, overwrite: 'auto', onUpdate: touch }));
    }
    state.pos = drag.p0 - dx / ARC_PX;
    const now = performance.now(), dt = Math.max(1, now - drag.lt);
    drag.v = drag.v * .6 + ((e.clientX - drag.lx) / designScale() / ARC_PX / dt) * .4;   // steps per ms, smoothed
    drag.lx = e.clientX; drag.lt = now;
    touch();
  }, { passive: true });
  const up = () => {
    if (!drag) return;
    dragged = drag.moved;
    if (drag.moved) {
      dragEl.classList.remove('is-dragging'); arc.classList.remove('is-dragging');
      const fling = gsap.utils.clamp(-2, 2, -drag.v * 220);         // a quick flick turns up to two more teachers
      go(Math.round(state.pos + fling));
    }
    drag = null;
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  arc.addEventListener('click', e => { if (dragged) { e.preventDefault(); e.stopPropagation(); dragged = false; } }, true);

  layout();

  if (REDUCED) return;

  /* ---------------- ambient ---------------- */
  const ambient = [
    ...stars.map((s, i) => gsap.fromTo(s, { scale: .7, opacity: .45 },
      { scale: 1.15, opacity: 1, duration: 2.4 + i * .7, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * .5 })),
    gsap.to(sun, { scale: 1.05, duration: 7, ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: '50% 20%' }),
    gsap.to(haze, { scale: 1.06, duration: 6, ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: '50% 40%' }),
  ];
  // breathe only while Teachers is on screen (off screen they'd keep the compositor busy for nothing)
  new IntersectionObserver(([e]) => ambient.forEach(tw => e.isIntersecting ? tw.resume() : tw.pause())).observe(sec);

  // the sky and the sunlight drift a little with the mouse, in opposite directions (the leaf shadow: main.js)
  const skyX = gsap.quickTo(sky, 'x', { duration: 2.2, ease: 'power3.out' }), skyY = gsap.quickTo(sky, 'y', { duration: 2.2, ease: 'power3.out' });
  const sunX = gsap.quickTo(sun, 'x', { duration: 3, ease: 'power3.out' }), sunY = gsap.quickTo(sun, 'y', { duration: 3, ease: 'power3.out' });
  // the blurred roses behind everything drift the other way, slowest of all (deepest layer)
  const rosesX = gsap.quickTo(roses, 'x', { duration: 3.6, ease: 'power3.out' }), rosesY = gsap.quickTo(roses, 'y', { duration: 3.6, ease: 'power3.out' });
  addEventListener('pointermove', e => {
    const nx = (e.clientX / innerWidth) * 2 - 1, ny = (e.clientY / innerHeight) * 2 - 1;
    skyX(nx * 12); skyY(ny * 6); sunX(-nx * 24); sunY(-ny * 12); rosesX(-nx * 22); rosesY(-ny * 14);
  }, { passive: true });

  /* ---------------- arrival ---------------- */
  const orbits = [sky, track];
  gsap.set(lines, { yPercent: 115 });
  gsap.set(lede, { autoAlpha: 0, y: 14 });
  gsap.set(controls, { autoAlpha: 0, y: 10 });
  gsap.set(orbits, { autoAlpha: 0 });
  gsap.set([sun, haze], { autoAlpha: 0 });
  gsap.set(halo, { autoAlpha: 0, scale: .86 });
  gsap.set(crown, { autoAlpha: 0, scale: 0 });
  gsap.set(info, { autoAlpha: 0, y: 16 });
  Object.assign(state, { spread: .3, show: 0, turn: 7 });
  touch();

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(sun, { autoAlpha: 1, duration: 2, ease: 'power1.inOut' }, 0)
    .to(haze, { autoAlpha: 1, duration: 1.8, ease: 'power1.inOut' }, .6)
    .to(lines, { yPercent: 0, duration: 1.1, stagger: .14 }, .1)
    .to(lede, { autoAlpha: 1, y: 0, duration: .9 }, .45)
    .to(orbits, { autoAlpha: 1, duration: 1.6, ease: 'power1.inOut' }, .15)
    .to(state, { turn: 0, duration: 2.2, ease: 'expo.out', onUpdate: touch }, .15)
    .to(state, { spread: 1, duration: 1.8, ease: 'expo.out', onUpdate: touch }, .35)
    .to(state, { show: 1, duration: 1.1, ease: 'power2.out', onUpdate: touch }, .35)
    .to(halo, { autoAlpha: 1, scale: 1, duration: 1.2, ease: 'expo.out' }, .85)
    .fromTo(crown, { rotation: -135 }, { autoAlpha: 1, scale: 1, rotation: 0, duration: 1.3, ease: 'expo.out' }, .95)
    .to(info, { autoAlpha: 1, y: 0, duration: .9, stagger: .1 }, 1.05)
    .to(controls, { autoAlpha: 1, y: 0, duration: .7, stagger: .05 }, .6);

  gsap.matchMedia().add('(min-width: 1025px)', () => {
    // (no scroll weight here: the dwell below is what holds the reader — weight + dwell + pin felt sluggish)

    // ---- hand-off to Studio ----
    // 1. dwell: Teachers settles full-screen and stays there. The reader can scroll into it, but the page eases to
    //    a stop at a soft wall until they have been with the teachers for DWELL seconds (scrolling back up is
    //    always free). Then the wall is gone and the rest is driven by the scroll.
    // 2. hand-off (scrubbed): the camera pushes in toward the crown star, the heading lifts away, Teachers dims, and
    //    Studio rises from below inside a dome — a circle that shares the orbit's curve, arched at first and
    //    flattening as it grows until it covers the screen — with a soft glowing ring riding its edge.
    const studio = document.querySelector('.sec--studio');
    const stage = $('.ch5__stage'), head = $('.ch5__head'), dim = $('[data-ch5-dim]');
    const LENIS = typeof lenis !== 'undefined' ? lenis : null;      // main.js
    if (studio && stage) {
      const DWELL = 2;                    // seconds with the teachers before the hand-off can start
      const HOLD = .35, HAND = 1;         // pinned scroll, in screens: still → hand-off
      const hasCE = typeof CustomEase !== 'undefined';
      if (hasCE) gsap.registerPlugin(CustomEase);
      // a slow start, a long confident middle and a gentle landing — the camera never jerks into motion
      const PUSH = hasCE ? CustomEase.create('poisedPush', 'M0,0 C0.26,0 0.32,0.18 0.46,0.42 0.6,0.66 0.74,1 1,1') : 'sine.inOut';
      const LIFT = hasCE ? CustomEase.create('poisedLift', 'M0,0 C0.4,0 0.3,1 1,1') : 'power2.inOut';

      gsap.set(stage, { transformOrigin: '720px 395px' });          // the crown star above the halo
      // Studio's dome: the circle tangent to Studio's top edge, radius R = W × (.5 + 19.5p³) — arched → nearly flat.
      // Drawn as a scaled box with half-width top corners (s = R / (W/2)) whose content counter-scales, so the GPU only
      // re-composites it: no clip-path, no repaint, no layout per frame
      const dome = studio.querySelector('[data-studio-dome]'), domeIn = studio.querySelector('[data-studio-dome-in]');
      const rim = studio.querySelector('[data-studio-rim]');
      const sizeDome = () => studio.style.setProperty('--dome', `${studio.offsetWidth / 2}px`);
      sizeDome();
      let isOpen = null;
      const handoff = p => {
        const open = p >= 1;
        if (open !== isOpen) { isOpen = open; dome.classList.toggle('is-open', open); }
        if (open) return;
        const s = 1 + 39 * p * p * p;
        dome.style.transform = `scale(${s.toFixed(4)})`;
        domeIn.style.transform = `scale(${(1 / s).toFixed(5)})`;
        rim.style.opacity = (Math.min(1, p * 8) * (1 - gsap.utils.clamp(0, 1, (s - 1.4) / 2.6))).toFixed(3);   // the glow fades as the edge flattens
      };

      // the dome follows the page itself (Studio really scrolls up underneath), so it reads the hand-off's
      // progress straight from the scroll position; the camera rides the same span on its own eases
      const T = HOLD + HAND;
      const camera = gsap.timeline({ defaults: { duration: HAND } })
        .to({}, { duration: HOLD }, 0)                                                 // the still part
        .to(stage, { scale: 1.14, ease: PUSH }, HOLD)
        .to(head, { yPercent: -18, autoAlpha: 0, ease: LIFT, duration: HAND * .55 }, HOLD)
        .to(dim, { opacity: .35, ease: 'power1.in' }, HOLD);
      const handP = p => gsap.utils.clamp(0, 1, (p * T - HOLD) / HAND);
      let pin = null, since = 0, open = false, easing = false;
      const wall = () => (pin ? pin.start : 0) + HOLD * innerHeight * .4;   // a little way into the still part
      const ready = () => open || (since && performance.now() - since >= DWELL * 1000 && (open = true));
      pin = ScrollTrigger.create({
        trigger: sec, pin: true, start: 'top top', end: () => `+=${T * innerHeight}`,
        scrub: LENIS ? true : 1, animation: camera, invalidateOnRefresh: true,   // Lenis already smooths the scroll: no second lag on top
        onUpdate: self => { handoff(handP(self.progress)); guard(); },
        onRefresh: self => { sizeDome(); handoff(handP(self.progress)); if (pin && !since && self.scroll() > wall() + 2) open = true; },   // (re)loaded further down
        onLeave: () => handoff(1), onLeaveBack: () => handoff(0),
      });

      // ---- the dwell ----
      ScrollTrigger.create({
        trigger: sec, start: 'top 15%',                                // the teachers fill the screen: start the clock
        onEnter: () => { if (!since) since = performance.now(); },
      });
      ScrollTrigger.create({
        trigger: sec, start: 'top bottom',                             // left back up past Teachers: next visit dwells again
        onLeaveBack: () => { since = 0; open = false; },
      });
      if (LENIS) {
        // wheel / trackpad: let the scroll glide up to the wall and settle there (never past it) until it opens
        LENIS.options.virtualScroll = data => {
          if (data.deltaY <= 0 || ready()) return true;
          const room = wall() - LENIS.targetScroll;
          if (room > .5) { data.deltaY = Math.min(data.deltaY, room); return true; }
          if (data.event.cancelable) data.event.preventDefault();
          return false;
        };
      }
      // jumping by the menu / an anchor isn't browsing past the teachers: let it through
      document.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) open = true; }, true);
      // keyboard / scrollbar drags skip the wheel path: ease them back to the wall
      function guard() {
        if (!pin || easing || ready()) return;
        const y = LENIS ? LENIS.scroll : scrollY;
        if (y <= wall() + 2) return;
        if (y >= pin.end - 2) { open = true; return; }                 // jumped well past Teachers (End key, scrollbar): don't drag them back
        easing = true;
        const done = () => { easing = false; };
        LENIS ? LENIS.scrollTo(wall(), { duration: .8, onComplete: done, force: true }) : (scrollTo({ top: wall(), behavior: 'smooth' }), setTimeout(done, 800));
      }
    }
    // the section simply scrolls in after Ch4 (no overlap); its content plays in once most of it is up
    ScrollTrigger.create({
      trigger: sec, start: 'top 40%',
      onEnter: () => arrive.play(),
      onLeaveBack: () => arrive.reverse(),
    });
  });
})();
