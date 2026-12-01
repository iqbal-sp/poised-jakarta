/* Poised — Ch4 · The Practice (Figma 1197:1909)
   Category tabs → a capsule carousel of that category's classes (arrows + up to 3 thumbnails) → one-line description.

   Copy: class names and facts come from "Poised Classes and Teachers.docx"; each description is condensed to at most
   two lines at the caption width (457px · 14px), nothing added beyond the doc (Gentle Flow borrows from Nu's bio,
   who teaches it). Yin Yoga has no copy in the doc yet.
   Images: Figma "Ch4 · Class imagery" (1209:1238). Express reuses: Mon Upper Edit · Tue Barre on the Ball ·
   Wed & Fri Gentle Flow · Thu Lower Edit (as noted on that sheet).

   Motion
   - arriving: the section rises over Ch3 (main.js). The photo panel settles from a gentle zoom while it rises;
     the scroll carries extra weight while it's on screen (Lenis, main.js · data-scroll-weight), so it isn't skipped;
     the content arrives in three grouped beats (~1.2s): headings together → capsule + ornaments → label, nav, description.
   - tab change: title / label / description slide out and back in, the capsule cross-fades to the new class,
     thumbnails fade in with a 60ms stagger, the tab underline glides to the new tab.
   - class change (arrows / thumbnails): the next photo is revealed from the side it comes from. */
(() => {
  const sec = document.querySelector('.sec--ch4');
  if (!sec || typeof gsap === 'undefined') return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = REDUCED ? 0 : 1;                                   // duration multiplier

  /* ---------------- data ---------------- */
  const EXPRESS = 'Short on time? 45-minute lunchtime classes, Monday through Friday, to help you move, reset and get back to your day energized.';
  const CATS = [
    { tab: 'Barre · 8', title: 'Barre', items: [
      ['Poised Barre', 'poised-barre', 'A low-impact blend of ballet, Pilates, yoga and strength training that builds posture, balance and flexibility — open to all fitness levels.'],
      ['Poised Barre Resistance', 'poised-barre-resistance', 'A barre class with resistance bands woven into the practice to bring an extra challenge to your legs, hips and core.'],
      ['Poised Barre on the Ball', 'poised-barre-on-the-ball', 'A barre class that uses a small Pilates ball to bring a playful challenge to your workout, from the legs and hips to the core.'],
      ['Poised the Upper Edit', 'poised-the-upper-edit', 'A barre or barreless class focusing on strengthening the upper body, with movements adapted to different fitness levels.'],
      ['Poised the Lower Edit', 'poised-the-lower-edit', 'A barre or barreless class focusing on strengthening the lower body — legs and hips — adapted to different fitness levels.'],
      ['Poised Barre Unwind', 'poised-barre-unwind', 'A softer barre session of graceful movement and gentle stretches — move, lengthen and release without the intensity of a barre burn.'],
      ['Barreless', 'barreless', 'Barre precision on the centre floor, using light weights and slow, deliberate tension to build core stability, mobility and alignment.'],
      ['Barre-belles', 'barre-belles', 'Barre mechanics meet heavier dumbbells and kettlebells, building functional strength, power and lasting joint resilience.'],
    ]},
    { tab: 'Pilates · 2', title: 'Pilates', items: [
      ['Poised Mat Pilates', 'poised-mat-pilates', 'A floor-based practice using your body weight, with controlled, joint-friendly movements for core strength, flexibility and balance.'],
      ['Poised Reformer Pilates', 'poised-reformer-pilates', 'Full-body strength, stability and flexibility on Merrithew reformers — private or small-group sessions of up to three people.'],
    ]},
    { tab: 'Yoga · 7', title: 'Yoga', items: [
      ['Hatha Yoga', 'hatha-yoga', 'A slower-paced practice that holds each posture for several slow breaths, focusing on alignment and a calm body and mind.'],
      ['Vinyasa Flow', 'vinyasa-flow', 'A dynamic, flowing style that links postures together with rhythmic breathing, moving smoothly from one pose to the next.'],
      ['Gentle Flow', 'gentle-flow', 'A gentle, graceful flow of yoga poses focused on flexibility and body awareness, bringing a little balance to busy days in Jakarta.'],
      ['Mindful Vinyasa', 'mindful-vinyasa', 'An accessible, alignment-focused vinyasa with detailed cues and hands-on support, meeting you exactly where you are.'],
      ['Sunday Vinyasa Flow', 'sunday-vinyasa-flow', 'A gently paced class blending movement, breath and energy with a refreshing playlist, leaving you feeling refreshed.'],
      ['Yoga After Hours', 'yoga-after-hours', 'An evening practice moving from energizing vinyasa into calming yin — build warmth and strength, then unwind at the end of the day.'],
      ['Yin Yoga', 'yin-yoga', 'Description coming soon.'],                                  // TBD: no copy in the client doc yet
    ]},
    { tab: 'Movements · 3', title: 'Movements', items: [
      ['Toning by Poised', 'toning-by-poised', 'A Poised signature full-body conditioning class combining bodyweight strength, dynamic cardio and rhythmic, functional movement.'],
      ['Raks Sharki (Belly Dance)', 'raks-sharki', 'Traditional Middle Eastern dance as feminine fitness, isolating the hips, pelvis, chest and arms for core stability and rhythm.'],
      ['Ballet Fitness', 'ballet-fitness', 'A low-impact class combining classical ballet foundations with strength and flexibility. No prior dance experience needed.'],
    ]},
    { tab: 'Express Class', title: 'Express Class', items: [
      ['Express Barre the Upper Edit', 'poised-the-upper-edit', EXPRESS, 'Monday'],
      ['Express Barre on the Ball', 'poised-barre-on-the-ball', EXPRESS, 'Tuesday'],
      ['Express Gentle Flow Yoga', 'gentle-flow', EXPRESS, 'Wednesday'],
      ['Express Barre the Lower Edit', 'poised-the-lower-edit', EXPRESS, 'Thursday'],
      ['Express Gentle Flow Yoga', 'gentle-flow', EXPRESS, 'Friday'],
    ]},
    { tab: 'Private Class', title: 'Private Class', items: [
      ['Private Class', 'private-class', 'Make any Poised class your own, for yourself or a group — from gentle movement after an injury to a wellness class or celebration.'],
    ]},
  ].map(c => ({ ...c, items: c.items.map(([name, img, desc, day]) => ({ name, img: `assets/ch4/${img}.jpg`, desc, day: day || '' })) }));

  /* ---------------- DOM ---------------- */
  const $ = s => sec.querySelector(s);
  const tabsEl = $('[data-ch4-tabs]'), tabLine = $('[data-ch4-tabline]');
  const catEl = $('[data-ch4-cat]'), capsule = $('[data-ch4-capsule]'), shots = $('[data-ch4-shots]');
  const labelEl = $('[data-ch4-label]'), dayEl = $('[data-ch4-day]'), nameEl = $('[data-ch4-name]');
  const navEl = $('[data-ch4-nav]'), thumbsEl = $('[data-ch4-thumbs]');
  const prevBtn = $('[data-ch4-prev]'), nextBtn = $('[data-ch4-next]');
  const descEl = $('[data-ch4-desc]');
  const panelImg = $('[data-ch4-panelimg]'), intro = $('[data-ch4-intro]');
  const orns = [...sec.querySelectorAll('[data-ch4-orn]')];

  let cat = 0, item = 0, busy = null;
  const preload = c => c.items.forEach(it => { const im = new Image(); im.src = it.img; });

  // tabs
  const tabs = CATS.map((c, i) => {
    const b = document.createElement('button');
    b.className = 'ch4__tab'; b.type = 'button'; b.textContent = c.tab;
    b.setAttribute('role', 'tab'); b.id = `ch4-tab-${i}`;
    b.addEventListener('click', () => setCategory(i));
    tabsEl.insertBefore(b, tabLine);
    return b;
  });
  tabsEl.addEventListener('keydown', e => {                      // ←/→ between tabs
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const n = (cat + (e.key === 'ArrowRight' ? 1 : -1) + CATS.length) % CATS.length;
    setCategory(n); tabs[n].focus();
  });
  function syncTabs(instant) {
    tabs.forEach((t, i) => { t.setAttribute('aria-selected', i === cat); t.tabIndex = i === cat ? 0 : -1; });
    $('[data-ch4-col]').setAttribute('aria-labelledby', tabs[cat].id);
    const t = tabs[cat];
    gsap.to(tabLine, { x: t.offsetLeft, scaleX: t.offsetWidth / 100, duration: instant ? 0 : .6 * D, ease: 'power3.inOut', overwrite: 'auto' });   // 'auto': don't kill its arrival fade
  }

  // thumbnails: a window of up to 3 around the current class
  function windowStart(n) { return Math.max(0, Math.min(item - 1, n - 3)); }
  function renderThumbs(stagger) {
    const items = CATS[cat].items, start = windowStart(items.length);
    thumbsEl.innerHTML = '';
    const made = items.slice(start, start + 3).map((it, k) => {
      const i = start + k;
      const b = document.createElement('button');
      b.className = 'ch4__thumb'; b.type = 'button';
      b.setAttribute('aria-label', it.day ? `${it.day} — ${it.name}` : it.name);
      if (i === item) b.setAttribute('aria-current', 'true');
      b.innerHTML = `<img src="${it.img}" alt="">`;
      b.addEventListener('click', () => setItem(i));
      thumbsEl.appendChild(b);
      return b;
    });
    if (stagger) gsap.fromTo(made, { autoAlpha: 0, y: 6 }, { autoAlpha: 1, y: 0, duration: .45 * D, stagger: .06, ease: 'power2.out' });
    navEl.hidden = items.length < 2;
    prevBtn.disabled = item === 0;
    nextBtn.disabled = item === items.length - 1;
  }

  // capsule photo: the new one is revealed over the old one
  function showShot(src, dir, instant) {
    const img = document.createElement('img');
    img.className = 'ch4__shot'; img.src = src; img.alt = ''; img.draggable = false;
    shots.appendChild(img);
    const olds = [...shots.children].slice(0, -1);
    const done = () => olds.forEach(o => o.remove());
    if (instant || REDUCED) { done(); return; }
    if (dir === 0) {                                          // category change: soft cross-fade
      gsap.fromTo(img, { opacity: 0, scale: 1.08 }, { opacity: 1, scale: 1, duration: .9, ease: 'power3.out', onComplete: done });
    } else {                                                  // next / previous: wipe in from that side
      const from = dir > 0 ? 'inset(0% 0% 0% 100%)' : 'inset(0% 100% 0% 0%)';
      gsap.fromTo(img, { clipPath: from, scale: 1.12, xPercent: dir * 6 }, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, xPercent: 0, duration: .9, ease: 'power3.inOut', onComplete: done });
      gsap.to(olds, { xPercent: -dir * 8, scale: 1.04, duration: .9, ease: 'power3.inOut' });
    }
  }

  // label + description swap (out → change → in)
  function swapText(apply, instant) {
    if (instant || REDUCED) { apply(); return; }
    gsap.to([labelEl, descEl], { autoAlpha: 0, y: -8, duration: .22, ease: 'power2.in', overwrite: true, onComplete: () => {
      apply();
      gsap.fromTo([labelEl, descEl], { autoAlpha: 0, y: 10 }, { autoAlpha: 1, y: 0, duration: .5, ease: 'power3.out', stagger: .06 });
    } });
  }
  function applyItemText() {
    const it = CATS[cat].items[item];
    dayEl.textContent = it.day; nameEl.textContent = it.name; descEl.textContent = it.desc;
  }

  function setItem(i, instant) {
    const items = CATS[cat].items;
    i = Math.max(0, Math.min(items.length - 1, i));
    if (i === item && !instant) return;
    const dir = Math.sign(i - item) || 1;
    const prevStart = windowStart(items.length);
    item = i;
    showShot(items[item].img, dir, instant);
    swapText(applyItemText, instant);
    renderThumbs(!instant && windowStart(items.length) !== prevStart);
  }

  function setCategory(ci, instant) {
    if (ci === cat && !instant) return;
    cat = ci; item = 0;
    preload(CATS[cat]);
    syncTabs(instant);
    const c = CATS[cat];
    if (instant || REDUCED) {
      catEl.textContent = c.title; applyItemText(); renderThumbs(false); showShot(c.items[0].img, 0, true);
      return;
    }
    if (busy) busy.kill();
    busy = gsap.timeline()
      .to(catEl, { yPercent: -35, autoAlpha: 0, duration: .25, ease: 'power2.in' })
      .add(() => { catEl.textContent = c.title; }, '>')
      .fromTo(catEl, { yPercent: 35, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: .6, ease: 'power3.out' }, '>');
    showShot(c.items[0].img, 0);
    swapText(applyItemText);
    gsap.to(thumbsEl.children, { autoAlpha: 0, y: -6, duration: .2, stagger: .03, ease: 'power2.in', onComplete: () => renderThumbs(true) });
  }

  prevBtn.addEventListener('click', () => setItem(item - 1));
  nextBtn.addEventListener('click', () => setItem(item + 1));

  // first paint
  setCategory(0, true);
  document.fonts.ready.then(() => syncTabs(true));                 // underline needs the real tab widths
  setTimeout(() => CATS.forEach(preload), 2500);                   // warm the rest quietly

  /* ---------------- arrival ---------------- */
  if (REDUCED) return;
  // animate the containers, not the tabs / arrows themselves: those carry a CSS opacity transition (hover) that
  // would lag behind GSAP and make them arrive late
  const tabEls = [sec.querySelector('[data-ch4-tabs]')];
  const navKids = [sec.querySelector('[data-ch4-nav]')];
  gsap.set(tabEls, { autoAlpha: 0, y: -10 });
  gsap.set(catEl, { yPercent: 40, autoAlpha: 0 });
  gsap.set(capsule, { clipPath: 'inset(100% 0% 0% 0% round 1000px)', y: 24 });
  gsap.set(shots, { scale: 1.18 });
  gsap.set(labelEl, { autoAlpha: 0 });
  gsap.set(navKids, { opacity: 0, y: 8 });   // opacity only: the nav row hides itself (visibility) for one-class tabs
  gsap.set(descEl, { autoAlpha: 0, y: 10 });
  gsap.set(intro.children, { autoAlpha: 0, y: 24 });
  gsap.set(orns, { autoAlpha: 0, scale: .6, rotation: -30 });
  gsap.set(panelImg, { scale: 1.12, yPercent: 6 });

  // three beats, each group arriving together (no one-by-one staggering):
  //   1 · the headings — tabs, category title and the photo panel's intro
  //      + the capsule, revealed in one straight sweep from bottom to top on the very same timing
  //   2 · the ornaments bloom
  //   3 · everything under it — class label, arrows + thumbnails, description
  const arrive = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } })
    .to([...tabEls, catEl, ...intro.children], { autoAlpha: 1, y: 0, yPercent: 0, duration: .7 }, 0)
    .to(capsule, { clipPath: 'inset(0% 0% 0% 0% round 1000px)', y: 0, duration: .7 }, 0)
    .to(shots, { scale: 1, duration: .9, ease: 'power2.out' }, 0)
    .to(orns, { autoAlpha: 1, scale: 1, rotation: 0, duration: 1, ease: 'power2.out' }, .15)
    .to([labelEl, descEl], { autoAlpha: 1, y: 0, duration: .6 }, .55)
    .to(navKids, { opacity: 1, y: 0, duration: .6 }, .55);

  // ornaments keep a very slow, calm turn once they're in
  orns.forEach((o, i) => gsap.to(o, { rotation: i ? -10 : 10, duration: 9 + i * 2, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 2 }));

  gsap.matchMedia().add('(min-width: 1025px)', () => {
    // the photo panel settles while the section rises over Ch3
    gsap.to(panelImg, { scale: 1, yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top top', scrub: true, invalidateOnRefresh: true } });
    // content plays in once most of the section is up
    ScrollTrigger.create({
      trigger: sec, start: 'top 65%',          // starts while the section is still coming up
      onEnter: () => arrive.play(),
      onLeaveBack: () => arrive.reverse(),
    });
  });
})();
