/* Poised — Contact, PHONE + TABLET (m-contact.html). The m.html pieces this page shares — no hover on touch, the
   header + full-screen menu, the floating "Back to top", the Visit map window — are copied from m.js (which is written
   for the Home and expects its sections); the message card works as on desktop (contact.js): the oxblood tile glides
   to the chosen topic, and Send checks name + message, then opens WhatsApp with the message prefilled. */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const WA = '628138854545';

  /* no hover effects on touch screens (m.js) */
  /* no hover effects on the phone (they also stick after a tap): every :hover selector in the stylesheets is dropped
     here — rules that only hover are removed, shared rules (":hover, :focus-visible") keep their other selectors.
     style.css stays untouched for desktop; scroll-driven motion (manifesto, schedule arrival) is JS and keeps running. */
  (function noHover() {
    const split = sel => {                                       // a selector list split at top-level commas only
      const out = []; let depth = 0, cur = '';
      for (const ch of sel) {
        if (ch === '(') depth++; else if (ch === ')') depth--;
        if (ch === ',' && !depth) { out.push(cur); cur = ''; } else cur += ch;
      }
      return out.concat(cur).map(x => x.trim()).filter(Boolean);
    };
    const walk = list => {
      for (let i = list.cssRules.length - 1; i >= 0; i--) {
        const r = list.cssRules[i];
        if (r.cssRules && !r.selectorText) { walk(r); continue; }   // @media, @supports …
        if (!r.selectorText || !r.selectorText.includes(':hover')) continue;
        const keep = split(r.selectorText).filter(x => !x.includes(':hover'));
        if (keep.length) r.selectorText = keep.join(', '); else list.deleteRule(i);
      }
    };
    for (const sh of document.styleSheets) { try { walk(sh); } catch (e) { /* a sheet from another origin */ } }
  })();


  // wider than a tablet → the desktop Contact page
  matchMedia('(min-width: 1025px)').addEventListener('change', e => { if (e.matches) location.replace('contact.html' + location.search + location.hash); });

  const cssNum = (el, name, fb) => { const v = parseFloat(getComputedStyle(el).getPropertyValue(name)); return isNaN(v) ? fb : v; };
  const onResize = fn => { let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fn, 120); }); };

  /* ---------------- header: light over dark sections, menu ---------------- */
  const header = $('[data-m-header]');
  const darks = $$('[data-tone="dark"]');
  const tone = () => {
    const y = 34;
    header.classList.toggle('is-light', darks.some(s => { const r = s.getBoundingClientRect(); return r.top <= y && r.bottom >= y; }));
  };

  const menu = $('[data-m-menu]'), openBtn = $('[data-m-menu-open]');
  const setMenu = open => {
    menu.hidden = !open;
    openBtn.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('m-lock', open);
    header.classList.toggle('is-hidden', open);
    if (open) $('.m-menu__close', menu).focus(); else openBtn.focus({ preventScroll: true });
  };
  openBtn.addEventListener('click', () => setMenu(true));
  $$('[data-m-menu-close]', menu).forEach(b => b.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });
  $$('[data-m-top]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); scrollTo({ top: 0, behavior: REDUCED ? 'auto' : 'smooth' }); }));
  // the floating "Back to top": only when the reader scrolls back UP from 1.5 screens down (reading down, it stays out
  // of the way), and never while the footer's own link is in view
  {
    const fab = $('[data-m-totop]'), ownLink = $('.m-ft__meta [data-m-top]');
    let footIn = false, ticking = false, lastY = scrollY, up = false;
    const sync = () => {
      ticking = false;
      const y = scrollY;
      if (Math.abs(y - lastY) > 6) { up = y < lastY; lastY = y; }      // ignore tiny jitters
      const on = up && y > innerHeight * 1.5 && !footIn;
      // over a wine section (Classes, Teachers, Pricing…) it turns cream, so it neither vanishes nor shouts
      const fy = innerHeight - 36;
      fab.classList.toggle('is-light', darks.some(s => { const r = s.getBoundingClientRect(); return r.top <= fy && r.bottom >= fy; }));
      if (on === fab.classList.contains('is-on')) return;
      fab.classList.toggle('is-on', on);
      fab.tabIndex = on ? 0 : -1;
    };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(sync); } }, { passive: true });
    if (ownLink) new IntersectionObserver(([e]) => { footIn = e.isIntersecting; sync(); }).observe(ownLink);
    sync();
  }

  /* ---------------- M10 · visit: the map window, pins, routes ---------------- */
  {
    const win = $('.m-vs__size');
    const S = cssNum(win, '--map-s', .8);                           // the map's scale in the window (phone .8, tablet 1)
    // open on the walk from the MRT to the tower (map point 790 / 372)
    const centre = () => { win.scrollLeft = 790 * S - win.clientWidth / 2; win.scrollTop = 372 * S - win.clientHeight / 2; };
    centre();
    const cardsBy = Object.fromEntries($$('[data-vs-card]').map(c => [c.dataset.vsCard, c]));
    $$('[data-vs-pin]').forEach(p => $('.vs-pin__badge', p).addEventListener('click', e => {
      e.preventDefault();
      const c = cardsBy[p.dataset.vsPin], on = !c.classList.contains('is-on');
      Object.values(cardsBy).forEach(x => x.classList.remove('is-on'));
      c.classList.toggle('is-on', on);
      if (!on) return;
      // bring the opened card into the window (the cards sit beside their pins, often off to one side)
      const w = win.getBoundingClientRect(), r = c.getBoundingClientRect();
      const dx = r.left < w.left + 12 ? r.left - w.left - 12 : r.right > w.right - 12 ? r.right - w.right + 12 : 0;
      const dy = r.top < w.top + 12 ? r.top - w.top - 12 : r.bottom > w.bottom - 12 ? r.bottom - w.bottom + 12 : 0;
      if (dx || dy) win.scrollBy({ left: dx, top: dy, behavior: REDUCED ? 'auto' : 'smooth' });
    }));
    $('.m-vs__map').addEventListener('click', e => {             // tap the map elsewhere → close the card
      if (!e.target.closest('.vs-pin,.vs-card')) Object.values(cardsBy).forEach(x => x.classList.remove('is-on'));
    });
    const chips = $$('[data-vs-chip]'), ind = $('[data-vs-seg-ind]');
    chips.forEach(ch => ch.addEventListener('click', () => {
      const r = ch.dataset.vsChip;
      chips.forEach(x => { x.classList.toggle('is-active', x === ch); x.setAttribute('aria-pressed', String(x === ch)); });
      ind.style.transform = r === 'car' ? 'translateX(100%)' : '';
      $$('[data-vs-route]').forEach(g => g.classList.toggle('is-active', g.dataset.vsRoute === r));
      $$('[data-vs-how]').forEach(l => l.classList.toggle('is-on', l.dataset.vsHow === r));
    }));
    ind.style.transition = 'transform .5s cubic-bezier(.16,1,.3,1)';
  }

  /* ---------------- the message card ---------------- */
  {
    const form = $('[data-ct-form]');
    const seg = $('[data-ct-seg]'), ind = $('[data-ct-seg-ind]'), chips = $$('.ct__chip', seg);
    const place = animate => {
      const c = chips.find(x => $('input', x).checked) || chips[0];
      ind.style.transition = animate && !REDUCED ? 'transform .6s cubic-bezier(.16,1,.3,1), width .6s cubic-bezier(.16,1,.3,1)' : 'none';
      ind.style.width = c.offsetWidth + 'px';
      ind.style.height = c.offsetHeight + 'px';
      ind.style.transform = `translate(${c.offsetLeft}px, ${c.offsetTop}px)`;
    };
    chips.forEach(c => $('input', c).addEventListener('change', () => {
      chips.forEach(x => x.classList.toggle('is-active', x === c));
      place(true);
    }));
    place(false);
    document.fonts.ready.then(() => place(false));
    new ResizeObserver(() => place(false)).observe(seg);

    const fields = [
      { el: form.elements.name, msg: 'Please add your name.' },
      { el: form.elements.message, msg: 'Please write your message.' },
    ];
    const setError = (f, on) => {
      const box = f.el.closest('.ct__field');
      box.classList.toggle('is-error', on);
      f.el.setAttribute('aria-invalid', on ? 'true' : 'false');
      $('.ct__err', box).textContent = on ? f.msg : '';
    };
    fields.forEach(f => f.el.addEventListener('input', () => { if (f.el.value.trim()) setError(f, false); }));
    form.addEventListener('submit', e => {
      e.preventDefault();
      let bad = null;
      fields.forEach(f => { const b = !f.el.value.trim(); setError(f, b); if (b && !bad) bad = f.el; });
      if (bad) { bad.focus(); return; }
      const text = `Hi Poised! I'm ${form.elements.name.value.trim()}.\nTopic: ${form.elements.topic.value}\n\n${form.elements.message.value.trim()}`;
      window.open(`https://wa.me/${WA}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    });
  }

  /* ---------------- scroll: the Menu's tone ---------------- */
  let tick = false;
  const onScroll = () => { if (tick) return; tick = true; requestAnimationFrame(() => { tick = false; tone(); }); };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  tone();
})();
