/* Poised — Contact page (contact.html)
   main.js is written for the Home page (it needs the hero + manifesto), so this file carries the shared pieces the
   page needs — smooth scroll, the canvas fit, the sticky Menu's tone, the menu panel, the glazed pill's sheen — plus
   the Contact section itself:
   - arriving: the title rises out of its mask, the crumbs / intro / opening month, the rows and the card come up one
     after another and the hairlines draw across (soft and slow, like the footer).
   - topic: an oxblood glaze tile glides to the chosen topic (as the Schedule's day picker).
   - send: no backend — checks name + message, then opens WhatsApp (wa.me) with the message prefilled. */
gsap.registerPlugin(ScrollTrigger);

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
const WA = (window.PoisedSettings && window.PoisedSettings.wa) || '628138854545';   // linktr.ee/poisedjakarta; admin › Pengaturan can change it (window.PoisedSettings)

/* ---- smooth scroll: Lenis on GSAP's ticker (as main.js); visit.js and footer.js pick it up ---- */
const lenis = (REDUCED || typeof Lenis === 'undefined') ? null : new Lenis({ lerp: 0.06, wheelMultiplier: 0.9 });
window.poisedLenis = lenis;
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(time => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ---- fit the 1440 design canvases to the viewport (--s), the header + menu panel like the hero (--hs, --ms) ---- */
const ct = document.querySelector('[data-ct]');
const vwLabel = document.querySelector('[data-vw]');
let lastW = 0, lastH = 0, refreshTimer;
function fit(force) {
  const w = root.clientWidth, h = innerHeight;
  if (vwLabel) vwLabel.textContent = w;
  if (!force && w === lastW && h === lastH) return;
  lastW = w; lastH = h;
  const hs = Math.min(w / 1440, h / 847);
  root.style.setProperty('--s', (w / 1440).toFixed(5));
  root.style.setProperty('--hs', hs.toFixed(5));
  const mh = parseFloat(root.style.getPropertyValue('--mh')) || 735;
  root.style.setProperty('--ms', Math.min(hs, (h - 80 * hs) / mh).toFixed(5));
  measure();
  clearTimeout(refreshTimer);
  refreshTimer = setTimeout(() => { ScrollTrigger.refresh(); lenis && lenis.resize(); }, 150);
}
// the contact canvas has no fixed height: the section takes its content's height (design px × --s)
function measure() { if (ct) root.style.setProperty('--ct-h', ct.offsetHeight + 'px'); }
fit();
new ResizeObserver(() => fit()).observe(root);
if (ct) new ResizeObserver(measure).observe(ct);          // an error line appearing / the textarea growing
addEventListener('resize', () => fit());
document.fonts.ready.then(() => fit(true));

/* ---- sticky Menu: ink on light sections, light over data-nav-tone="dark" (the footer slab) — as main.js ---- */
(() => {
  const head = document.querySelector('.header');
  const btn = head && head.querySelector('.menu');
  if (!btn) return;
  let light = null, queued = false;
  const check = () => {
    queued = false;
    const r = btn.getBoundingClientRect();
    let sec = null;
    for (const el of document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)) {
      if (head.contains(el)) continue;
      sec = el.closest('[data-nav-tone], .sec');
      if (sec) break;
    }
    const l = !!sec && sec.dataset.navTone === 'dark';
    if (l !== light) { light = l; head.classList.toggle('is-light', l); }
  };
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(check); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  check();
})();

/* ---- menu panel (Figma 1220:2259) — the same open / close as main.js 4; its links lead back to the Home ---- */
(() => {
  const panel = document.querySelector('[data-menu]');
  const openBtn = document.querySelector('[data-menu-open]');
  if (!panel || !openBtn) return;
  const card = panel.querySelector('[data-menu-card]');
  const items = panel.querySelectorAll('[data-menu-item]');
  let isOpen = false, tl = null;
  gsap.set(items, { autoAlpha: 0, y: 14 });

  function buildTimeline() {
    const k = parseFloat(root.style.getPropertyValue('--hs')) || 1;
    const mh = card.querySelector('.menu-panel__inner').offsetHeight;
    root.style.setProperty('--mh', mh + 'px');
    root.style.setProperty('--ms', Math.min(k, (innerHeight - 80 * k) / mh).toFixed(5));
    const w = card.offsetWidth, h = card.offsetHeight;
    const bw = Math.min(w, 104 * k), bh = 2;
    const r = 12 * (parseFloat(root.style.getPropertyValue('--ms')) || 1);
    const from = `inset(0px 0px ${(h - bh).toFixed(1)}px ${(w - bw).toFixed(1)}px round 0px)`;
    const to = `inset(0px 0px 0px 0px round ${r.toFixed(2)}px)`;
    if (tl) tl.kill();
    tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
      .fromTo(card, { clipPath: from }, { clipPath: to, duration: REDUCED ? .01 : 1.3, ease: 'power3.inOut' }, 0)
      .fromTo(card, { opacity: 0 }, { opacity: 1, duration: REDUCED ? .01 : .35, ease: 'power1.out' }, 0)
      .fromTo(items, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: REDUCED ? .01 : .6, stagger: REDUCED ? 0 : .035 }, REDUCED ? 0 : .55)
      .fromTo(openBtn, { autoAlpha: 1 }, { autoAlpha: 0, duration: .3, ease: 'power1.out' }, 0);
  }
  function open() {
    if (isOpen) return;
    isOpen = true;
    panel.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    lenis && lenis.stop();
    buildTimeline();
    tl.timeScale(1).play();
    panel.querySelector('.menu-close').focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    openBtn.setAttribute('aria-expanded', 'false');
    tl.timeScale(1.6).reverse();
    tl.eventCallback('onReverseComplete', () => {
      panel.hidden = true;
      lenis && lenis.start();
      openBtn.focus({ preventScroll: true });
      tl.eventCallback('onReverseComplete', null);
    });
  }
  openBtn.addEventListener('click', open);
  panel.querySelectorAll('[data-menu-close]').forEach(el => el.addEventListener('click', close));
  // "Contact" is this page: just close the panel
  panel.querySelectorAll('[aria-current="page"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); close(); }));
  addEventListener('keydown', e => {
    if (!isOpen) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {
      const f = [...card.querySelectorAll('a[href], button')];
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
})();

/* ---- glazed pill: a soft reflection glides after the cursor (main.js 1d) ---- */
document.querySelectorAll('.cta--glaze').forEach(cta => {
  const W = () => cta.offsetWidth, H = () => cta.offsetHeight;
  const cur = { x: W() * .5, y: H() * .3 }, tgt = { ...cur };
  let raf = 0, last = 0;
  const apply = () => { cta.style.setProperty('--gx', cur.x.toFixed(2) + 'px'); cta.style.setProperty('--gy', cur.y.toFixed(2) + 'px'); };
  const tick = now => {
    const dt = Math.min(.05, (now - (last || now)) / 1000 || .016); last = now;
    const a = REDUCED ? 1 : 1 - Math.exp(-dt / .22);
    cur.x += (tgt.x - cur.x) * a; cur.y += (tgt.y - cur.y) * a;
    apply();
    raf = Math.abs(tgt.x - cur.x) + Math.abs(tgt.y - cur.y) > .1 ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  };
  const aim = e => {
    const r = cta.getBoundingClientRect(), k = r.width / W() || 1;
    const x = (e.clientX - r.left) / k, y = (e.clientY - r.top) / k;
    tgt.x = Math.max(14, Math.min(W() - 14, x));
    tgt.y = H() * .28 + (y - H() * .5) * .25;
    if (!raf) raf = requestAnimationFrame(tick);
  };
  cta.addEventListener('pointerenter', e => { aim(e); cur.x = tgt.x; cur.y = tgt.y; apply(); });
  cta.addEventListener('pointermove', aim);
  apply();
});

/* ---- Contact section ---- */
(() => {
  if (!ct) return;
  const $ = s => ct.querySelector(s), $$ = s => [...ct.querySelectorAll(s)];

  /* arriving */
  if (!REDUCED) {
    const title = $('.ct__line > span');
    const parts = $$('[data-ct-in]');
    const rules = $$('.ct__rule');
    gsap.set(title, { yPercent: 108 });
    gsap.set(parts, { y: 26, opacity: 0 });
    gsap.set(rules, { scaleX: 0 });
    document.fonts.ready.then(() => {
      gsap.timeline({ delay: .15 })
        .to(title, { yPercent: 0, duration: 1.5, ease: 'expo.out' }, 0)
        .to(parts, { y: 0, opacity: 1, duration: 1.3, ease: 'power3.out', stagger: .08 }, .2)
        .to(rules, { scaleX: 1, duration: 1.5, ease: 'power3.inOut', stagger: .08 }, .35);
    });
  }

  /* topic: the glaze tile glides to the chosen chip (and follows it when the row wraps) */
  const seg = $('[data-ct-seg]'), ind = $('[data-ct-seg-ind]');
  const chips = $$('.ct__chip');
  const place = (chip, animate) => {
    const v = { x: chip.offsetLeft, y: chip.offsetTop, width: chip.offsetWidth, height: chip.offsetHeight };
    if (animate && !REDUCED) gsap.to(ind, { ...v, duration: .6, ease: 'expo.out', overwrite: true });
    else gsap.set(ind, v);
  };
  const active = () => chips.find(c => c.querySelector('input').checked) || chips[0];
  chips.forEach(chip => chip.querySelector('input').addEventListener('change', () => {
    chips.forEach(c => c.classList.toggle('is-active', c === chip));
    place(chip, true);
  }));
  place(active(), false);
  document.fonts.ready.then(() => place(active(), false));
  new ResizeObserver(() => place(active(), false)).observe(seg);

  /* send: check, then open WhatsApp with the message ready */
  const form = $('[data-ct-form]');
  const fields = {
    name: { el: form.elements.name, msg: 'Please add your name.' },
    message: { el: form.elements.message, msg: 'Please write your message.' },
  };
  const setError = (f, on) => {
    const box = f.el.closest('.ct__field'), err = box.querySelector('.ct__err');
    box.classList.toggle('is-error', on);
    f.el.setAttribute('aria-invalid', on ? 'true' : 'false');
    err.textContent = on ? f.msg : '';
  };
  Object.values(fields).forEach(f => f.el.addEventListener('input', () => { if (f.el.value.trim()) setError(f, false); }));

  form.addEventListener('submit', e => {
    e.preventDefault();
    let firstBad = null;
    for (const f of Object.values(fields)) {
      const bad = !f.el.value.trim();
      setError(f, bad);
      if (bad && !firstBad) firstBad = f.el;
    }
    if (firstBad) { firstBad.focus(); return; }
    const name = fields.name.el.value.trim();
    const topic = form.elements.topic.value;
    const text = `Hi Poised! I'm ${name}.\nTopic: ${topic}\n\n${fields.message.el.value.trim()}`;
    window.open(`https://wa.me/${WA}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  });
})();
