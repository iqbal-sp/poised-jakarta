/* Poised — custom cursor (white)
   Two circles: a small solid dot and a larger ring (0.5px stroke, no fill). Rides along with the native cursor.
   - Follow: both chase the pointer with GSAP quickTo — the dot almost immediately, the ring with a longer,
     softer lag — so they trail each other and settle together.
   - Hover on anything interactive: the ring grows (×1.9). The dot stays a dot…
       data-cursor="arrow-right" | "arrow-left" | "arrow-down" | "chevron-right" | "chevron-left"
                                                               → …unless it's an icon target (drag area, link, side card): the dot gives way to that icon,
                                                                 centred in the ring
       data-cursor="blend"                                     → buttons: dot + ring take on the button's colour and
                                                                 fade out, as if the cursor melts into the button
       data-cursor="label" data-cursor-label="View|detail"     → the dot gives way to small white text, centred in the ring
                                                                 ("|" = line break)
   - When it shows an icon or a label, the whole cursor eases 12px up-right of the pointer so the native arrow
     doesn't cover it; a plain hover (dot only) stays on the pointer.
   - Press: the ring tightens slightly.
   Only on desktop pointers (hover + fine pointer, ≥1025px). */
(() => {
  const fine = matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1025px)');
  if (!fine.matches) return;
  if (typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const WHITE = '#FFFFFF';
  const HOVER_SCALE = 1.9;
  const RING = 40;                                   // ring diameter at rest (px)
  // the ring grows by changing its real size (not transform: scale), so its 0.5px stroke stays 0.5px at any size
  const size = f => ({ width: RING * f, height: RING * f });

  /* ---- icons the dot can turn into (16×16, white strokes) ---- */
  const path = d => `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    'arrow-right': path('<path d="M2.5 8h11M9.5 4l4 4-4 4"/>'),
    'arrow-left':  path('<path d="M13.5 8h-11M6.5 4l-4 4 4 4"/>'),
    'arrow-down':  path('<path d="M8 2.5v11M4 9.5l4 4 4-4"/>'),
    'chevron-right': path('<path d="M6 3.5 10.5 8 6 12.5"/>'),
    'chevron-left':  path('<path d="M10 3.5 5.5 8l4.5 4.5"/>'),
  };

  /* ---- DOM ---- */
  const root = document.createElement('div');
  root.className = 'cursor';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '<div class="cursor__ring"></div><div class="cursor__dot"><i class="cursor__fill"></i></div><div class="cursor__tag"><span class="cursor__icon"></span><span class="cursor__label"></span></div>';
  document.body.appendChild(root);
  const ring = root.querySelector('.cursor__ring');
  const dot = root.querySelector('.cursor__dot');
  const fill = root.querySelector('.cursor__fill');
  const icon = root.querySelector('.cursor__icon');
  const tag = root.querySelector('.cursor__tag');   // icon + label; follows exactly like the ring → always centred in it
  const label = root.querySelector('.cursor__label');

  gsap.set([ring, dot, tag], { xPercent: -50, yPercent: -50, x: innerWidth / 2, y: innerHeight / 2 });
  gsap.set(root, { autoAlpha: 0 });
  gsap.set(icon, { autoAlpha: 0, scale: .4 });
  gsap.set(label, { scale: .7 });
  gsap.set(label, { autoAlpha: 0 });

  /* ---- follow: the dot leads, the ring chases ---- */
  const q = (el, prop, d) => gsap.quickTo(el, prop, { duration: REDUCED ? 0.01 : d, ease: 'power3.out' });
  const dotX = q(dot, 'x', .12), dotY = q(dot, 'y', .12);
  const ringX = q(ring, 'x', .55), ringY = q(ring, 'y', .55);
  const tagX = q(tag, 'x', .55), tagY = q(tag, 'y', .55);

  // on hover the whole custom cursor eases a little up-right of the pointer, so the native arrow
  // doesn't sit on top of its icon / label
  const HOVER_OFFSET = { x: 12, y: -12 };
  let px = innerWidth / 2, py = innerHeight / 2, ox = 0, oy = 0;
  function follow() {
    dotX(px + ox); dotY(py + oy);
    ringX(px + ox); ringY(py + oy);
    tagX(px + ox); tagY(py + oy);
  }

  let shown = false;
  addEventListener('pointermove', e => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    px = e.clientX; py = e.clientY;
    follow();
    if (!shown) {                                         // first move: appear where the pointer is
      shown = true;
      gsap.set([ring, dot, tag], { x: px + ox, y: py + oy });
      gsap.to(root, { autoAlpha: 1, duration: .4 });
    }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { shown = false; gsap.to(root, { autoAlpha: 0, duration: .3 }); });

  /* ---- hover states ---- */
  const TARGETS = '[data-cursor], [data-cursor-hover], a[href], button';
  const ease = 'power3.out';
  let current = null, currentIcon = null;

  const ringScale = () => (current && current.getAttribute('data-cursor') !== 'blend' ? HOVER_SCALE : 1);

  function setState(el) {
    if (el === current) return;
    current = el;
    const name = el && el.getAttribute('data-cursor');

    // shift up-right only when the cursor shows an icon or a label (so the native arrow doesn't cover it);
    // a plain hover keeps the small dot right on the pointer
    const shift = !!el && (name === 'label' || !!ICONS[name]);
    ox = shift ? HOVER_OFFSET.x : 0; oy = shift ? HOVER_OFFSET.y : 0;
    follow();

    // ---- buttons: melt into the button ----
    if (name === 'blend') {
      const tint = getComputedStyle(el).backgroundColor;
      gsap.to(fill, { backgroundColor: tint, scale: 1.6, duration: .35, ease, overwrite: 'auto' });
      gsap.to(ring, { borderColor: tint, ...size(.6), duration: .4, ease, overwrite: 'auto' });
      gsap.to([ring, dot], { opacity: 0, duration: .35, delay: .08, ease: 'power2.out', overwrite: 'auto' });
      gsap.to(icon, { autoAlpha: 0, scale: .4, duration: .2, overwrite: 'auto' });
      return;
    }

    // ---- everything else: white, visible ----
    gsap.to([ring, dot], { opacity: 1, duration: .3, ease, overwrite: 'auto' });
    gsap.to(ring, { borderColor: 'rgba(255,255,255,.9)', ...size(el ? HOVER_SCALE : 1), duration: .5, ease, overwrite: 'auto' });

    // ---- label: the dot gives way to a small line of text ----
    if (name === 'label') {
      label.innerHTML = (el.getAttribute('data-cursor-label') || '').split('|').map(t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])).join('<br>');
      gsap.to(icon, { autoAlpha: 0, scale: .4, duration: .2, overwrite: 'auto' });
      gsap.to(fill, { scale: 0, backgroundColor: WHITE, duration: .2, ease: 'power2.in', overwrite: 'auto' });
      gsap.to(label, { autoAlpha: 1, scale: 1, duration: .45, delay: .1, ease, overwrite: 'auto' });
      return;
    }
    gsap.to(label, { autoAlpha: 0, scale: .7, duration: .2, ease: 'power2.in', overwrite: 'auto' });

    if (name && ICONS[name]) {
      if (currentIcon !== name) { icon.innerHTML = ICONS[name]; currentIcon = name; }
      gsap.to(fill, { scale: 0, backgroundColor: WHITE, duration: .2, ease: 'power2.in', overwrite: 'auto' });
      gsap.to(icon, { autoAlpha: 1, scale: 1, duration: .35, delay: .05, ease, overwrite: 'auto' });
    } else {
      gsap.to(icon, { autoAlpha: 0, scale: .4, duration: .2, ease: 'power2.in', overwrite: 'auto' });
      gsap.to(fill, { scale: 1, backgroundColor: WHITE, duration: .3, delay: .05, ease, overwrite: 'auto' });
    }
  }

  document.addEventListener('pointerover', e => {
    let el = e.target.closest && e.target.closest(TARGETS);
    if (el && (el.disabled || el.getAttribute('aria-disabled') === 'true')) el = null;
    setState(el);
  });
  document.addEventListener('pointerout', e => { if (!e.relatedTarget) setState(null); });
  // a target can change its data-cursor while hovered (Classes: the chevron flips side) → re-read it
  document.addEventListener('cursor:refresh', () => { const el = current; current = null; setState(el); });
  // a button that becomes disabled under the pointer (slider ends) drops its hover state
  document.addEventListener('click', () => requestAnimationFrame(() => { if (current && current.disabled) setState(null); }));

  /* ---- press ---- */
  addEventListener('pointerdown', () => gsap.to(ring, { ...size(ringScale() * .82), duration: .25, ease: 'power2.out', overwrite: 'auto' }));
  addEventListener('pointerup', () => gsap.to(ring, { ...size(ringScale()), duration: .45, ease, overwrite: 'auto' }));

  // leaving desktop size (the mobile/tablet notice) → hide the custom cursor
  fine.addEventListener('change', ev => { root.style.display = ev.matches ? '' : 'none'; });
})();
