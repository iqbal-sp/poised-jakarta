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
  const PHOTO = 'assets/teachers/teacher-placeholder.jpg';
  const N = TEACHERS.length;

  /* ---------------- geometry (design px) ---------------- */
  const CX = 720, CY = 1930;           // centre of the card track / orbits
  const R = 1360;                      // card centres
  const TAG_R = 1226;                  // name tags, just below each card
  const STEP = 9;                      // degrees between two teachers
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
  const sky = $('[data-ch5-sky]'), sun = $('[data-ch5-sun]');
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
    el.innerHTML = `<img src="${PHOTO}" alt="" draggable="false" decoding="async"><span class="ch5__veil" aria-hidden="true"></span>`;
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
      const th = o * STEP * RAD;
      const sin = Math.sin(th), cos = Math.cos(th);
      const near = Math.min(a, 1);
      const scale = 1 + (SMALL - 1) * easeOut(near);
      const op = Math.min(1, opaAt(a) + c.glow) * state.show;
      const r = R + c.lift;
      c.el.style.transform = `translate(${(CX + r * sin).toFixed(2)}px,${(CY - r * cos).toFixed(2)}px) rotate(${(o * STEP).toFixed(3)}deg) scale(${scale.toFixed(4)})`;
      c.el.style.opacity = op.toFixed(3);
      c.el.style.zIndex = 20 - Math.round(a * 2);
      c.el.style.visibility = op < .005 ? 'hidden' : 'visible';
      c.veil.style.opacity = (1 - near).toFixed(3);
      const tr = TAG_R + c.lift;
      c.tag.style.transform = `translate(${(CX + tr * sin).toFixed(2)}px,${(CY - tr * cos).toFixed(2)}px) rotate(${(o * STEP).toFixed(3)}deg) translate(-50%,-50%)`;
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
  stars.forEach((s, i) => gsap.fromTo(s, { scale: .7, opacity: .45 },
    { scale: 1.15, opacity: 1, duration: 2.4 + i * .7, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: i * .5 }));
  gsap.to(sun, { scale: 1.05, duration: 7, ease: 'sine.inOut', yoyo: true, repeat: -1, transformOrigin: '50% 20%' });

  // the sky and the sunlight drift a little with the mouse, in opposite directions (the leaf shadow: main.js)
  const skyX = gsap.quickTo(sky, 'x', { duration: 2.2, ease: 'power3.out' }), skyY = gsap.quickTo(sky, 'y', { duration: 2.2, ease: 'power3.out' });
  const sunX = gsap.quickTo(sun, 'x', { duration: 3, ease: 'power3.out' }), sunY = gsap.quickTo(sun, 'y', { duration: 3, ease: 'power3.out' });
  addEventListener('pointermove', e => {
    const nx = (e.clientX / innerWidth) * 2 - 1, ny = (e.clientY / innerHeight) * 2 - 1;
    skyX(nx * 12); skyY(ny * 6); sunX(-nx * 24); sunY(-ny * 12);
  }, { passive: true });

  /* ---------------- arrival ---------------- */
  const orbits = [sky, track];
  gsap.set(lines, { yPercent: 115 });
  gsap.set(lede, { autoAlpha: 0, y: 14 });
  gsap.set(controls, { autoAlpha: 0, y: 10 });
  gsap.set(orbits, { autoAlpha: 0 });
  gsap.set(sun, { autoAlpha: 0 });
  gsap.set(halo, { autoAlpha: 0, scale: .86 });
  gsap.set(crown, { autoAlpha: 0, scale: 0 });
  gsap.set(info, { autoAlpha: 0, y: 16 });
  Object.assign(state, { spread: .3, show: 0, turn: 7 });
  touch();

  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to(sun, { autoAlpha: 1, duration: 2, ease: 'power1.inOut' }, 0)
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
    // the section simply scrolls in after Ch4 (no overlap); its content plays in once most of it is up
    ScrollTrigger.create({
      trigger: sec, start: 'top 40%',
      onEnter: () => arrive.play(),
      onLeaveBack: () => arrive.reverse(),
    });
  });
})();
