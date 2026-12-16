/* Poised — You wheel with more than 12 photos (menu Konten › You).
   The wheel always has 12 slices. When the admin saved more photos, the site Worker writes the whole list into
   <script type="application/json" data-yw-more> right after the wheel; this script swaps the next photo into each
   slice as it passes the wheel's hidden side (data-yw-back: the angle that is off screen — 0 = 9 o'clock,
   clockwise, so 180 = 3 o'clock on desktop, 270 = 6 o'clock on phones). A photo already on the wheel is skipped,
   so the same one is never on screen twice, and over a few turns every photo comes round.
   Works with either way of turning (you.js on desktop, the CSS animation on phones); a still wheel never swaps. */
(() => {
  const turnOf = el => {
    const t = el ? getComputedStyle(el).transform : 'none';
    if (!t || t === 'none') return 0;
    const m = t.match(/matrix\(([^)]+)\)/); if (!m) return 0;
    const [a, b] = m[1].split(',').map(Number);
    return Math.atan2(b, a) * 180 / Math.PI;
  };
  const norm = d => ((d % 360) + 360) % 360;

  for (const data of document.querySelectorAll('script[data-yw-more]')) {
    const wheel = data.previousElementSibling;
    if (!wheel || !wheel.matches('[data-yw-wheel]')) continue;
    let photos; try { photos = JSON.parse(data.textContent); } catch { continue; }
    const wedges = [...wheel.querySelectorAll('.yw__wedge')];
    if (!Array.isArray(photos) || photos.length <= wedges.length) continue;
    const spin = wheel.closest('.yw__spin');
    const back = +(wheel.dataset.ywBack || 180);
    const ks = wedges.map(w => +getComputedStyle(w).getPropertyValue('--k') || 0);
    const shown = wedges.map((_, i) => i);                   // the Worker put photo i in slice i
    let next = wedges.length;

    const put = (w, i) => {
      const p = photos[i], a = w.querySelector('a'), img = w.querySelector('.yw__img');
      let cap = w.querySelector('.yw__cap');
      img.loading = 'eager';                                 // it is off screen: load it before it comes round
      img.src = p.src; img.alt = p.alt || '';
      a.href = p.link;
      if (p.cap) {
        if (!cap) { cap = document.createElement('span'); cap.className = 'yw__cap'; a.append(cap); }
        cap.textContent = p.cap;
      } else if (cap) cap.remove();
    };

    const angleOf = () => turnOf(spin) + turnOf(wheel);
    let last = wedges.map((_, i) => norm(ks[i] * 30 + angleOf()));
    setInterval(() => {
      const turn = angleOf();
      wedges.forEach((w, i) => {
        const now = norm(ks[i] * 30 + turn), was = last[i];
        last[i] = now;
        let step = now - was; if (step > 180) step -= 360; if (step <= -180) step += 360;
        if (!step) return;
        // did the slice pass the hidden point between the two looks (in whichever way it turns)?
        const toBack = step > 0 ? norm(back - was) : -norm(was - back);
        const passed = step > 0 ? toBack > 0 && toBack <= step : toBack < 0 && toBack >= step;
        if (!passed) return;
        let pick = next, tries = 0;
        while (shown.includes(pick) && tries++ < photos.length) pick = (pick + 1) % photos.length;
        shown[i] = pick; next = (pick + 1) % photos.length;
        put(w, pick);
      });
    }, 400);
  }
})();
