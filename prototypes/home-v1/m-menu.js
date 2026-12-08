/* Poised — the phone / tablet menu (m.html and m-contact.html), opening and closing like the desktop panel (main.js):
   - open   a mask opens from the Menu button's spot: it starts as a hairline 2px tall across the button, at its top,
            and grows into the whole screen (slow in, slow out), fading in on the way; then the rows (Close, the groups,
            the links, the rule, Book a Class) float up one after another.
   - close  the same, backwards and quicker: the rows fade, the mask folds back into the button's spot, and the Menu
            button fades back in. A link inside the menu waits for the close, then glides to its section.
   Web Animations (no GSAP: the contact page doesn't load it). Reduced motion: it simply appears / disappears.
   While open the page doesn't scroll (html.m-lock) and the header steps aside (.m-header.is-hidden). */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const menu = $('[data-m-menu]'), openBtn = $('[data-m-menu-open]'), header = $('[data-m-header]');
  if (!menu || !openBtn) return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ANIM = !REDUCED && typeof menu.animate === 'function';
  const rows = $$('.m-menu__close, .m-menu__group, .m-menu__link, .m-menu__rule, .m-menu__cta', menu);
  const IN_OUT = 'cubic-bezier(.65,0,.35,1)', OUT = 'cubic-bezier(.22,1,.36,1)', IN = 'cubic-bezier(.55,0,1,.45)';
  let isOpen = false, running = [];

  // the hairline the mask starts from / folds back into: the Menu button's width, 2px tall, at its top
  const spot = () => {
    const r = openBtn.getBoundingClientRect();
    return `inset(${r.top.toFixed(1)}px ${(innerWidth - r.right).toFixed(1)}px ${(innerHeight - r.top - 2).toFixed(1)}px ${r.left.toFixed(1)}px)`;
  };
  const FULL = 'inset(0px 0px 0px 0px)';
  const stop = () => { running.forEach(a => a.cancel()); running = []; };

  function open() {
    if (isOpen) return;
    isOpen = true;
    stop();
    menu.hidden = false;
    openBtn.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('m-lock');
    header && header.classList.add('is-hidden');
    $('.m-menu__close', menu).focus({ preventScroll: true });
    if (!ANIM) return;
    running.push(menu.animate([{ clipPath: spot(), opacity: 0 }, { opacity: 1, offset: .25 }, { clipPath: FULL, opacity: 1 }],
      { duration: 1000, easing: IN_OUT, fill: 'backwards' }));
    rows.forEach((el, i) => running.push(el.animate(
      [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
      { duration: 550, delay: 400 + i * 40, easing: OUT, fill: 'backwards' })));
  }

  function close(then) {
    if (!isOpen) return;
    isOpen = false;
    stop();
    openBtn.setAttribute('aria-expanded', 'false');
    header && header.classList.remove('is-hidden');            // the Menu button fades back while the panel folds
    const done = () => {
      stop();
      menu.hidden = true;
      document.documentElement.classList.remove('m-lock');
      openBtn.focus({ preventScroll: true });
      then && then();
    };
    if (!ANIM) return done();
    rows.forEach(el => running.push(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: IN, fill: 'forwards' })));
    const fold = menu.animate([{ clipPath: FULL, opacity: 1 }, { opacity: 1, offset: .75 }, { clipPath: spot(), opacity: 0 }],
      { duration: 650, delay: 80, easing: IN_OUT, fill: 'forwards' });
    running.push(fold);
    fold.onfinish = done;
  }

  openBtn.addEventListener('click', open);
  $$('[data-m-menu-close]', menu).forEach(el => el.addEventListener('click', e => {
    const href = el.getAttribute('href');
    if (href && href.startsWith('#') && href.length > 1) {      // a section on this page: close first, then glide there
      e.preventDefault();
      close(() => { const t = document.querySelector(href); t && t.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth' }); });
    } else close();                                             // the Close button, or Book a Class (opens WhatsApp)
  }));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen) close(); });
})();
