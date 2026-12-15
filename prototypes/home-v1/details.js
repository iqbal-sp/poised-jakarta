/* Poised — Class guide + Teacher profiles (the popups behind the Classes cards and the Teachers wheel).
   Shared by index.html (desktop) and m.html (phones + tablets). Wireframes: Figma 01b "Teacher Popup" (1130:550) and
   01c/01d "Class Drawer" (1142:962, 1142:1028), reworked for the Home sections as they are now (four category cards).

   COPY: the studio's "Poised Classes and Teachers 261126.pdf", updated from "Poised Classes and Teachers 131226.docx"
   (Poised Kettlebell Workout, Miyane's classes, Karina's bio, the Express days), word for word — grammar tidied only.
   Not in those documents:
   - Yin Yoga has no class description there. Its entry carries the line about Yin Yoga from Anne's own bio.
   - Poised Kettlebell Workout has no photo yet: it shows the Movements card.
   - No teacher is named for Hatha Yoga, Vinyasa Flow or Ballet Fitness → those entries show none.

   CLASSES → the class guide: a drawer from the right (desktop) or a sheet from the bottom (m.html), one tab per group
   of the document (Barre · Pilates · Yoga · Movements · Express · Private). Each class: photo, text, notes (grip
   socks…), its teachers (→ their profile) and, if it has one, its Express day (→ the Express tab).
   TEACHERS → the profile: a centred popup (desktop) or a sheet (m.html): the portrait filling its panel, the bio, and "Find … on" chips (→ the class guide, scrolled to that class).

   BOOKING POLICIES → a third drawer (same look as the guide), the studio's seven policies word for word. Opened by any
   [data-pd-policy] button (under Pricing, under Schedule, at the end of the FAQ).

   API:   PoisedDetails.openClass('barre' | a class id like 'barreless', opener)
          PoisedDetails.openTeacher('Windy', opener)
          PoisedDetails.openPolicy(opener)
   Close: ×, Esc, a click on the dimmed page, or (sheets) dragging the handle down. While open the page doesn't scroll
   (Lenis stopped on desktop) and focus stays inside. The profile can open over the guide (a teacher in a class
   entry); a class chip in the profile swaps it for the guide.
   Motion: drawer glides in from the right (sheets rise), the scrim fades, the content settles in a short stagger;
   the profile grows in softly and its portrait settles. Reduced motion: no movement. */
(() => {
  if (window.PoisedDetails) return;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const G = typeof gsap !== 'undefined' ? gsap : null;
  const sheet = () => matchMedia('(max-width: 1024px)').matches;       // m.html: both popups rise as sheets
  const WA_NUMBER = (window.PoisedSettings && window.PoisedSettings.wa) || '628138854545';   // the studio's WhatsApp +62 813 8854 545; admin › Pengaturan can change it (window.PoisedSettings)
  const wa = msg => WA_NUMBER ? `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}` : '#';
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // Windy's bio ends with "<3": drawn as a small heart
  const HEART = '<svg class="pd-heart" viewBox="0 0 16 14" role="img" aria-label="heart"><path d="M8 13.4 1.8 7.6a3.8 3.8 0 0 1 5.4-5.4L8 3l.8-.8a3.8 3.8 0 0 1 5.4 5.4Z"/></svg>';
  const rich = t => esc(t).replace(/&lt;3/g, HEART);

  /* ---------------- classes (the document's order) ---------------- */
  // each class photo exists twice: <name>.webp (720w, the schedule's class sheet) and <name>-sm.webp (360w, the guide's
  // square thumbnails)
  const C = (id, name, img, text, more = {}) => {
    const b = `assets/ch4/${img.replace(/\.(jpe?g|webp)$/, '')}`;
    return { id, name, img: `${b}.webp?v=2`, thumb: `${b}-sm.webp?v=2`, text, ...more };
  };
  // the class cards (1600w) have an 800w copy (-md): small slots get that, the drawer's large photo picks by width
  const cardImg = (src, sizes) => {
    const m = src.match(/^(assets\/classes\/card-(?:barre|pilates|yoga))\.webp/);
    return m ? `src="${m[1]}-md.webp?v=3" srcset="${m[1]}-md.webp?v=3 800w, ${m[1]}.webp?v=2 1600w" sizes="${sizes}"` : `src="${src}"`;
  };
  const GRIP = 'Please wear grip socks when you join our Pilates class.';
  const CATS = [
    { id: 'barre', tab: 'Barre', title: 'Poised Barre', img: 'assets/classes/card-barre.webp?v=2', pos: '50% 40%',
      lead: 'Ballet feels, gentle on the body, and super strong.', classes: [
        C('poised-barre', 'Poised Barre', 'poised-barre.webp', ['Barre is a low-impact workout that blends ballet-inspired movements with elements of Pilates, yoga and strength training. Using a ballet barre, it is designed to work through small, controlled movements, pulses and stretches, often alongside body-weight exercises on a mat. Classes commonly focus on posture, balance, flexibility and muscular endurance, especially in the legs, hips and core. The style can be adapted for different fitness levels and intensity, and is open to participants of all levels.']),
        C('poised-barre-resistance', 'Poised Barre Resistance', 'poised-barre-resistance.jpg', ['A barre class with resistance bands woven into the practice to bring an extra challenge to your workout.']),
        C('poised-barre-on-the-ball', 'Poised Barre on the Ball', 'poised-barre-on-the-ball.jpg', ['A barre class that uses a small Pilates ball to bring a playful challenge to your workout.'], { express: 'Tuesday' }),
        C('poised-the-upper-edit', 'Poised the Upper Edit', 'poised-the-upper-edit.jpg', ['A barre or barreless class focusing on strengthening the upper body.'], { express: 'Monday' }),
        C('poised-the-lower-edit', 'Poised the Lower Edit', 'poised-the-lower-edit.jpg', ['A barre or barreless class focusing on strengthening the lower body.'], { express: 'Thursday' }),
        C('poised-barre-unwind', 'Poised Barre Unwind', 'poised-barre-unwind.jpg', ['A softer barre session combining graceful, continuous movement with the gentle stretches your body deserves. Move, lengthen and release without the intensity of a traditional barre burn.']),
        C('barreless', 'Barreless', 'barreless.jpg', ['Take barre precision onto the centre floor. Using light weights, balance, and slow, deliberate tension, this class builds deep core stability, mobility, and clean alignment from the ground up.']),
        C('barre-belles', 'Barre-bells', 'barre-belles.jpg', ['Barre mechanics meet heavier dumbbells and kettlebells. Pairing pliés and relevés with real external load, this class builds functional strength, power, and lasting joint resilience alongside intentional muscular control.']),
      ] },
    { id: 'pilates', tab: 'Pilates', title: 'Poised Pilates', img: 'assets/classes/card-pilates.webp?v=2', pos: '50% 50%',
      lead: 'Focus on control, core, and breath—whether on the mat or reformer.', classes: [
        C('poised-mat-pilates', 'Poised Mat Pilates', 'poised-mat-pilates.jpg', ['A floor-based practice using your body weight for resistance. Through controlled, joint-friendly movements, build core strength, flexibility, balance, and body awareness. Exercises can be adapted to suit different fitness levels.'], { notes: [GRIP] }),
        C('poised-reformer-pilates', 'Poised Reformer Pilates', 'poised-reformer-pilates.webp', ['A dynamic, low-impact exercise method performed on a specialized bed-like machine called a reformer that uses springs, pulleys, and a sliding carriage to provide adjustable resistance. Developed by Joseph Pilates, this apparatus builds full-body strength, stability, flexibility, and muscular endurance.', 'At Poised, we use high-quality Merrithew reformers for private and small-group sessions of up to three people.'], { notes: [GRIP, 'Reformer Pilates is available to book as a private class.'] }),
      ] },
    { id: 'yoga', tab: 'Yoga', title: 'Poised Yoga', img: 'assets/classes/card-yoga.webp?v=2', pos: '50% 40%',
      lead: 'From laid-back Hatha to a chill evening flow into yin.', classes: [
        C('hatha-yoga', 'Hatha Yoga', 'hatha-yoga.jpg', ['A foundational, slower-paced branch of yoga that focuses on holding physical postures and practicing breathing exercises to align and calm the body and mind. Unlike flowing vinyasa classes, hatha encourages you to hold each posture for several slow breaths so you can focus on proper alignment and form.']),
        C('vinyasa-flow', 'Vinyasa Flow', 'vinyasa-flow.jpg', ['Vinyasa yoga is a dynamic, flowing style of yoga that links physical postures together seamlessly using rhythmic breathing. Often called “flow yoga,” it emphasizes smooth, continuous movement from one pose to the next rather than holding static positions for long periods.']),
        C('gentle-flow', 'Gentle Flow', 'gentle-flow.jpg', ['A gentle flow of yoga poses to bring a little balance to busy days in Jakarta.']),
        C('mindful-vinyasa', 'Mindful Vinyasa', 'mindful-vinyasa.webp', ['Mindful Vinyasa is an accessible, alignment-focused Vinyasa. Despite being a flowy class, our teacher will take time to break down the poses with detailed cues and hands-on support to show how your body works in them. The flow is designed to meet you exactly where you are—whether you’re brand new or have been practicing yoga for years.']),
        C('sunday-vinyasa-flow', 'Sunday Vinyasa Flow', 'sunday-vinyasa-flow.jpg', ['A gently paced class that blends movement, breath, and energy, accompanied by a refreshing playlist. This class is designed to awaken your body and leave you feeling refreshed.']),
        C('yoga-after-hours', 'Yoga After Hours', 'yoga-after-hours.jpg', ['An evening practice that moves from energizing vinyasa into calming yin. Build warmth and strength through a dynamic flow, then slow down with restful poses to unwind at the end of the day.']),
        // not in the document's class list — only in Anne's part ("Find Anne on Yin Yoga class"); text from her bio
        C('yin-yoga', 'Yin Yoga', 'yin-yoga.jpg', ['For Anne, Yin Yoga is more than relaxation. It is an opportunity to pause, turn inward, and cultivate a kinder relationship with oneself.']),
      ] },
    { id: 'movements', tab: 'Movements', title: 'Poised Movements', img: 'assets/classes/card-movements.webp', pos: '50% 40%',
      lead: 'Toning, belly dance, and ballet—movement that brings pure joy.', classes: [
        C('toning-by-poised', 'Toning by Poised', 'toning-by-poised.jpg', ['A Poised signature class designed as a full-body conditioning class combining bodyweight strength, dynamic cardio, rhythmic movement and functional exercises. Expect an energetic and engaging workout to get your body moving.', 'Suitable for different fitness levels, with movements and intensity that can be adapted to individual abilities.']),
        { ...C('poised-kettlebell-workout', 'Poised Kettlebell Workout', 'barre-belles.jpg', ['Swing smart, lift safe, and enjoy the process. Pairing precise kettlebell technique with a fun, supportive energy, this class builds strength for life, stamina, and resilient joints.'], { express: 'Wednesday' }),
          img: 'assets/classes/card-movements.webp', thumb: 'assets/classes/card-movements.webp' },   // no photo of its own yet
        C('raks-sharki', 'Raks Sharki', 'raks-sharki.webp', ['A structured feminine fitness class provided through traditional Middle Eastern dance movements. It teaches the expressive, torso-driven movements and focuses on isolating muscles in the hips, pelvis, chest, and arms to build core stability, coordination, and rhythm.'], { alt: 'Belly Dance' }),
        C('ballet-fitness', 'Ballet Fitness', 'ballet-fitness.jpg', ['Our adult ballet fitness class is a low-impact exercise session that combines foundational classical ballet movements with strength and flexibility, taught by a professional ballerina who has an extensive ballet repertoire; nevertheless, this class doesn’t require prior dance experience.'], { notes: ['Please wear socks or indoor ballet soft shoes when you join our ballet class.'] }),
      ] },
    { id: 'express', tab: 'Express', title: 'Express Class', img: 'assets/ch4/poised-the-upper-edit.webp?v=2', pos: '50% 30%',
      text: ['Short on time? Our 45-minute express classes make it easy to fit movement into your day. Join us Monday through Friday for a refreshing lunchtime session designed to help you move, reset, and get back to your day feeling energized.'],
      week: [
        ['Monday', 'Express Barre the Upper Edit', 'Windy', 'poised-the-upper-edit'],
        ['Tuesday', 'Express Barre on the Ball', 'Windy', 'poised-barre-on-the-ball'],
        ['Wednesday', 'Express Poised Kettlebell Workout', 'Miyane', 'poised-kettlebell-workout'],
        ['Thursday', 'Express Barre the Lower Edit', 'Windy', 'poised-the-lower-edit'],
      ] },
    { id: 'private', tab: 'Private', title: 'Private Class', img: 'assets/ch4/private-class.webp?v=2', pos: '50% 50%',
      text: ['Make any Poised class your own. Book a private session for yourself or a group, and let us know what you need. We can tailor the class around your goals, including gentle, rehabilitative movement after an injury, or create a fun experience for a special gathering—such as a company wellness class, bridal shower, or birthday celebration.'] },
  ];
  const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
  const CLASS = {};
  CATS.forEach(cat => (cat.classes || []).forEach(c => { c.teachers = []; CLASS[c.id] = { cat, c }; }));

  /* ---------------- teachers (the wheel's order) ---------------- */
  const TEACHERS = [
    { name: 'Windy', pos: '75% 25%', bio: [                         // pos: she sits right of centre in her photo
        'Movement has always been her way of finding focus and a sense of calm—a kind of meditation for her. She began seriously learning salsa and belly dance in her early twenties, in 2008. She then explored yoga before falling in love with barre and Pilates. Since 2016, she has been teaching movement, mainly barre, outside her office hours. Up until now, she continues to grow through trainings, workshops, strength exercises and, of course, more dance classes.',
        'Windy got her fitness education from various barre schools, and she is still learning and will continue to learn. She feels so lucky that her path gave her the opportunity to open up a space for something she is passionate about, and wishes to meet people who’d like to move with intention and know their bodies a little bit better each day.',
        'She hopes you can find a home and your happy place on the mat at Poised <3'],
      classes: [['Poised Barre', 'poised-barre'], ['Poised Barre Resistance', 'poised-barre-resistance'], ['Poised Barre on the Ball', 'poised-barre-on-the-ball'],
        ['Poised the Upper Edit', 'poised-the-upper-edit'], ['Poised the Lower Edit', 'poised-the-lower-edit'], ['Poised Barre Unwind', 'poised-barre-unwind'],
        ['Barreless', 'barreless'], ['Toning by Poised', 'toning-by-poised']] },
    { name: 'Miyane', bio: [
        'Teaching movement since 2016, Miyane draws from her background in barre, aerial arts, and certified kettlebell training across her classes, including Barreless and Barre-bells. Focusing on clean alignment, slow muscular tension, and joint resilience, she helps you build strong, balanced movement from the ground up.'],
      classes: [['Barreless', 'barreless'], ['Barre-bells', 'barre-belles'], ['Poised Kettlebell Workout', 'poised-kettlebell-workout']] },
    { name: 'Amanda', bio: [
        'Amanda discovered Pilates back in 2016 at a time when exercise did not come naturally to her. Pilates was the first form of movement she genuinely enjoyed, and it became the gateway to a more active and balanced lifestyle. After experiencing the benefits of her own practice, she decided to pursue a Pilates education to deepen her understanding and support others in their movement journey.',
        'Amanda’s goal is to create a positive and nurturing environment where clients can comfortably explore movement and cultivate confidence in their bodies. She firmly believes that everyone’s journey begins somewhere and that Pilates is accessible to all—irrespective of strength, skill, or flexibility—and should be practiced alongside other forms of movement as part of a balanced lifestyle.'],
      classes: [['Mat Pilates', 'poised-mat-pilates'], ['Reformer Pilates (private sessions)', 'poised-reformer-pilates']] },
    { name: 'Natalia', call: 'Nat', bio: [
        'Nat is committed to providing high-quality teaching while continuing to refine her skills under master practitioners. Besides teaching Pilates classes, Nat has over 10 years of career experience in hotel and program management.'],
      classes: [['Mat Pilates', 'poised-mat-pilates'], ['Reformer Pilates (private sessions)', 'poised-reformer-pilates']] },
    { name: 'Tari', bio: [
        'Tari is a marketing communication professional with 15+ years of experience in both offline and online marketing. In 2012 she decided to focus on a different path: teaching yoga. Her first encounter with Hatha yoga was in 2005; it simply touched her heart, and she continues practicing yoga in her daily life. She enjoys teaching because it gives her a new perspective, as she also learns new things from her students.'],
      classes: [['Mindful Vinyasa', 'mindful-vinyasa']] },
    { name: 'Nu', bio: [
        'Nu is a certified YTT 200-hour Yoga Teacher, 200-hour Yin, 85-hour Prenatal & Postnatal, and also a Certified Children’s Yoga Teacher (including for children with special needs).',
        'She offers beginner-friendly Hatha, Vinyasa, and Yin classes with a gentle, graceful flow focused on improving flexibility and body awareness. She’s also capable of teaching yoga for seniors and pregnant women.',
        'Drawing from her background in ballet and gymnastics, her teaching style combines mindful movement with fluid transitions. Fluent in both English and Bahasa Indonesia, she creates an inclusive and supportive space for students of all levels.'],
      classes: [['Gentle Flow Yoga', 'gentle-flow']] },
    { name: 'Anne', bio: [
        'Anne’s journey into teaching began with a personal need to slow down and a deeper exploration of what it means to care for oneself. Through years of mindfulness and self-compassion practice, she discovered Yin Yoga and the power of stillness, as well as the practice of being with discomfort.',
        'Certified in Yin Yoga, Yoga Nidra, and trauma-aware facilitation, Anne brings a gentle and mindful approach to her classes, encouraging students to slow down, listen to their bodies, and find their own sense of comfort and steadiness, without the pressure to push or perform.',
        'For Anne, Yin Yoga is more than relaxation. It is an opportunity to pause, turn inward, and cultivate a kinder relationship with oneself.'],
      classes: [['Yin Yoga', 'yin-yoga']] },
    { name: 'Stephanie', bio: [
        'Stephanie’s path began with meditation in Sikkim, India (2015) and grew into a dedicated yoga practice in Jakarta (2020). As a full-time Certified Yoga Teacher (CYT-200) with Continuing Education in Somatic and Trauma-Informed Yoga (YACEP), she views yoga as more than physical movement. It is a pathway to a calm body and a resilient heart. Grounded in her own lived experience, her classes weave fluid movement, strength, breathwork, and energy flow with meditation and radical acceptance, creating a safe space to feel at home in your body and in the practice.'],
      classes: [['Yoga After Hours', 'yoga-after-hours'], ['Sunday Vinyasa Flow', 'sunday-vinyasa-flow']] },
    { name: 'Nadiah', bio: [
        'Nadiah is a licensed NASM personal trainer and PrimaFit Fitness instructor. She has taught gym classes and studio classes over the years and is ready to help you improve your strength and endurance at Poised.'],
      classes: [['Toning by Poised', 'toning-by-poised']] },
    { name: 'Uul', bio: [
        'Uul is a well-known professional belly dance performer, teacher and choreographer. Belly dance has been her passion for almost all of her life; it led her to learn from and explore with many international belly dance teachers and Middle Eastern musicians. Her choreography style is feminine and expressive, yet it can give your muscles a real challenge.'],
      classes: [['Raks Sharki', 'raks-sharki']] },
    { name: 'Karina', bio: [
        'Karina is a Pilates instructor with a background in matwork, reformer, tower and chair Pilates, supported by training in contemporary Pilates education and movement conditioning.',
        'She has completed STOTT Pilates Intensive Reformer and Intensive Mat Plus training, alongside practical and theoretical examinations through Japan Conditioning Academy (JCA) in Basic and Advanced Mat & Reformer. Her additional education includes tower & cadillac training with Svarga, chair Pilates with Progressive Pilates System, and specialist workshops in postural analysis, scoliosis, body conditioning, strength, endurance and mobility.'],
      classes: [['Mat Pilates', 'poised-mat-pilates'], ['Reformer Pilates (private sessions)', 'poised-reformer-pilates']] },
  ];
  TEACHERS.forEach(t => { t.id = t.name.toLowerCase(); });                 // as in the admin database (and the photo files)

  /* ---------------- edits from the admin dashboard (menu Kelas & Pengajar) ----------------
     The site Worker puts window.PoisedCatalog in <head> once an admin has changed a class or teacher; the lists above
     stay the defaults. Classes and teachers are matched by id; new ones are added, hidden ones taken out. A teacher's
     class labels are only rebuilt when the admin changed which classes they teach (relabel). */
  (function applyCatalog(K) {
    if (!K || !Array.isArray(K.classes) || !Array.isArray(K.teachers)) return;
    const CAT_OF = { Barre: 'barre', Pilates: 'pilates', Yoga: 'yoga', Movements: 'movements' };
    const byId = {};
    CATS.forEach(cat => (cat.classes || []).forEach(c => { byId[c.id] = c; }));
    K.classes.forEach(k => {
      let c = byId[k.id];
      if (!c) {
        const cat = CAT[CAT_OF[k.category]];
        if (!cat || !cat.classes) return;
        c = byId[k.id] = { id: k.id, img: cat.img, thumb: cat.img };
        cat.classes.push(c);
      }
      c.name = k.name;
      c.text = k.text || [];
      c.notes = k.notes && k.notes.length ? k.notes : undefined;
      if (k.img) { c.img = k.img; c.thumb = k.img; }
      c.hidden = !k.visible;
    });
    CATS.forEach(cat => { if (cat.classes) cat.classes = cat.classes.filter(c => !c.hidden); });
    Object.keys(CLASS).forEach(id => { delete CLASS[id]; });
    CATS.forEach(cat => (cat.classes || []).forEach(c => { c.teachers = []; CLASS[c.id] = { cat, c }; }));
    const shown = id => byId[id] && !byId[id].hidden;

    const renamed = {};
    K.teachers.forEach(k => {
      let t = TEACHERS.find(x => x.id === k.id);
      if (!t) { if (!k.visible) return; t = { id: k.id, name: k.name, bio: [], classes: [] }; TEACHERS.push(t); }
      if (t.name !== k.name) { renamed[t.name] = k.name; t.name = k.name; }
      if (k.call) t.call = k.call;
      t.bio = k.bio || [];
      if (k.photo) t.photo = k.photo;
      t.hidden = !k.visible;
      if (k.relabel) t.classes = (k.classes || []).filter(shown).map(id => [byId[id].name, id]);
      t.classes = t.classes.filter(([, id]) => shown(id));
    });
    for (let i = TEACHERS.length - 1; i >= 0; i--) if (TEACHERS[i].hidden) TEACHERS.splice(i, 1);
    if (CAT.express) CAT.express.week.forEach(w => { if (renamed[w[2]]) w[2] = renamed[w[2]]; });
  })(window.PoisedCatalog);

  const TEACHER = Object.fromEntries(TEACHERS.map(t => [t.name, t]));
  TEACHERS.forEach(t => t.classes.forEach(([, id]) => CLASS[id] && CLASS[id].c.teachers.push(t.name)));   // each class lists its teachers
  // a class as the schedule names it (schedule.js: "Poised Barreless", "Gentle Flow Yoga", "Express Barre the Upper
  // Edit"…) → its photo and the document's text. An Express session leads with the Express text. Used by the phone's
  // "View detail" sheet (m.js).
  const ALIAS = { 'Poised Barreless': 'barreless', 'Poised Barre-bells': 'barre-belles', 'Gentle Flow Yoga': 'gentle-flow',
    'Mindful Vinyasa Flow': 'mindful-vinyasa', 'Mat Pilates': 'poised-mat-pilates', 'Reformer Pilates': 'poised-reformer-pilates',
    'Raks Sharki (Belly Dance)': 'raks-sharki', 'Barre the Upper Edit': 'poised-the-upper-edit', 'Barre the Lower Edit': 'poised-the-lower-edit',
    'Barre on the Ball': 'poised-barre-on-the-ball', 'Mindful Vinyasa Yoga': 'mindful-vinyasa' };
  const BY_NAME = Object.fromEntries(Object.values(CLASS).map(({ c }) => [c.name.toLowerCase(), c.id]));
  function classFor(name) {
    const n = String(name).trim(), express = /^express\s+/i.test(n), base = n.replace(/^express\s+/i, '');
    const id = ALIAS[base] || BY_NAME[base.toLowerCase()] || BY_NAME[('Poised ' + base).toLowerCase()] || BY_NAME[base.replace(/^poised\s+/i, '').toLowerCase()];
    if (!id) return express ? { id: null, name: n, img: CAT.express.img, text: CAT.express.text.slice(), notes: [], cat: 'Express' } : null;
    const { cat, c } = CLASS[id];
    return { id, name: c.name, img: c.img, text: express ? [...CAT.express.text, ...c.text] : c.text.slice(), notes: (c.notes || []).slice(),
      cat: express ? 'Express' : cat.tab };
  }
  /* ---------------- booking policies (the studio's "Booking Policies" cards, 2026-12-08; wording kept, grammar tidied) ---------------- */
  const POLICY_INTRO = 'To ensure a smooth and fair booking experience for everyone, please take note of the following:';
  const POLICIES = [
    ['Class reservations', 'A booking is only confirmed once successfully completed through our booking system via WhatsApp.'],
    ['First come, first served', 'Class bookings are confirmed on a first-come, first-served basis and are subject to availability.'],
    ['12-hour cancellation policy', 'Cancellations or booking changes must be made at least 12 hours before the scheduled class. Late cancellations and no-shows will result in the class credit being forfeited.'],
    ['Non-refundable purchases', 'All class packages and purchases are non-refundable and non-transferable.'],
    ['Package validity', 'Each class credit comes with its own validity period, as stated in our price list. Your credit is automatically activated on the date of the first booking you mention when purchasing your credits. For example, if you buy class credits on Dec 1st to book your first class on Dec 5th, your credits will be activated on Dec 5th.'],
    ['Sharing & transferring credits', 'Our class credits and packages are intended for individual use and cannot be shared or transferred to another person, unless otherwise specified.'],
    ['Schedule & studio updates', 'From time to time, adjustments to class schedules, teachers or pricing may be necessary. Poised reserves the right to make these changes to keep the studio operating. We will do our best to communicate any updates in advance.'],
  ];

  // portraits as on the wheel (teachers.js)
  // (a photo uploaded in the dashboard is one file for both)
  const photoBase = n => `assets/teachers/${(TEACHER[n] ? TEACHER[n].id : n.toLowerCase())}`;
  const photoOf = n => (TEACHER[n] && TEACHER[n].photo) || `${photoBase(n)}.webp?v=7`;          // the profile's portrait (990w)
  const photoSm = n => (TEACHER[n] && TEACHER[n].photo) || `${photoBase(n)}-sm.webp?v=7`;       // the small round faces (560w)

  /* ---------------- markup ---------------- */
  const roll = t => `<span class="roll" data-text="${esc(t)}">${esc(t)}</span>`;
  const glazeBtn = (label, href, attrs = '') => `<a class="cta cta--glaze pd-cta" href="${href}" data-cursor="blend"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''} ${attrs}>
      <span class="cta__sheen" aria-hidden="true"></span><span class="cta__inner"><span class="cta__label">${roll(label)}</span></span></a>`;
  const lineBtn = label => `<a class="pd-btn pd-btn--line" href="#schedule" data-pd-schedule><span class="pd-btn__label">${roll(label)}</span></a>`;
  const person = n => `<button type="button" class="pd-person" data-pd-teacher="${esc(n)}" aria-haspopup="dialog" aria-label="${esc(n)}, teacher profile">
      <img src="${photoSm(n)}" alt="" loading="lazy" decoding="async" draggable="false"><span>${esc(n)}</span></button>`;
  const closeBtn = '<button type="button" class="pd-close" aria-label="Close" data-pd-close><i></i><i></i></button>';

  function classHTML(c) {
    const meta = [
      c.teachers.length ? `<div class="pd-people"><span class="pd-people__label">With</span>${c.teachers.map(person).join('')}</div>` : '',
      c.express ? `<button type="button" class="pd-express" data-pd-tab="express">Express · ${esc(c.express)}</button>` : '',
    ].join('');
    return `<article class="pd-class" id="pd-${c.id}" data-pd-in>
      <figure class="pd-class__photo"><img src="${c.thumb}" alt="" loading="lazy" decoding="async" draggable="false"></figure>
      <div class="pd-class__body">
        <h3 class="pd-class__name">${esc(c.name)}${c.alt ? ` <span class="pd-class__alt">(${esc(c.alt)})</span>` : ''}</h3>
        <div class="pd-class__text">${c.text.map(p => `<p>${esc(p)}</p>`).join('')}</div>
        ${c.notes ? `<ul class="pd-notes">${c.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
        ${meta ? `<div class="pd-class__meta">${meta}</div>` : ''}
      </div>
    </article>`;
  }

  function catHTML(cat) {
    const n = cat.classes ? cat.classes.length : 0;
    const eyebrow = n ? `${n} ${n > 1 ? 'classes' : 'class'}` : cat.id === 'express' ? 'Monday – Friday · 45 minutes' : 'For yourself or a group';
    // intro, stacked: the copy (label, title, lead / text), then a large photo, then the small class tags
    let html = `<div class="pd-intro">
        <p class="pd-eyebrow" data-pd-in>${esc(eyebrow)}</p>
        <h2 class="pd-title" id="pd-class-title" data-pd-in>${esc(cat.title)}</h2>
        ${cat.lead ? `<p class="pd-lead" data-pd-in>${esc(cat.lead)}</p>` : ''}
        ${(cat.text || []).map(p => `<p class="pd-text" data-pd-in>${esc(p)}</p>`).join('')}
        <figure class="pd-intro__photo" data-pd-in><img ${cardImg(cat.img, '(max-width: 1024px) 100vw, 600px')} alt="" decoding="async" draggable="false" style="object-position:${cat.pos}"></figure>
        ${cat.classes ? `<nav class="pd-index" aria-label="Classes in ${esc(cat.title)}" data-pd-in>${cat.classes.map(c =>
          `<button type="button" class="pd-chip" data-pd-jump="${c.id}">${esc(c.name)}</button>`).join('')}</nav>` : ''}
      </div>`;
    if (cat.classes) html += `<div class="pd-list">${cat.classes.map(classHTML).join('')}</div>`;
    if (cat.week) {
      html += `<div class="pd-week" data-pd-in>
          <h3 class="pd-eyebrow">Express class schedule</h3>
          <ol class="pd-week__list">${cat.week.map(([day, name, who, id]) => `<li class="pd-week__row">
            <span class="pd-week__day">${esc(day)}</span>
            <button type="button" class="pd-week__class" data-pd-go="${id}">${esc(name)}</button>
            ${person(who)}</li>`).join('')}</ol>
        </div>`;
    }
    if (cat.id === 'private') {
      html += `<ul class="pd-notes pd-notes--wide" data-pd-in><li><button type="button" class="pd-link" data-pd-go="poised-reformer-pilates">Reformer Pilates</button> is available to book as a private class.</li></ul>
        <div class="pd-more" data-pd-in>
          <h3 class="pd-eyebrow">Our classes</h3>
          <div class="pd-tiles">${CATS.filter(c => c.classes).map(c => `<button type="button" class="pd-tile" data-pd-tab="${c.id}">
            <span class="pd-tile__photo"><img ${cardImg(c.img, '(max-width: 1024px) 50vw, 160px')} alt="" loading="lazy" decoding="async" draggable="false" style="object-position:${c.pos}"></span>
            <span class="pd-tile__name">${esc(c.tab)}</span><span class="pd-tile__count">${c.classes.length} classes</span></button>`).join('')}</div>
        </div>`;
    }
    return html;
  }
  function catFoot(cat) {
    if (cat.id === 'private') return glazeBtn('Book a private class', wa('Hi Poised! I’d like to book a private class.'));
    const what = cat.id === 'express' ? 'an Express class' : `a ${cat.tab} class`;
    return lineBtn('See the schedule') + glazeBtn('Book via WhatsApp', wa(`Hi Poised! I’d like to book ${what}.`));
  }

  function teacherHTML(t) {
    const call = t.call || t.name;
    const bio = t.bio.length ? t.bio.map(p => `<p>${rich(p)}</p>`).join('') : '<p class="pd-soon">Bio coming soon.</p>';
    return {
      side: `<img class="pd-portrait" src="${photoOf(t.name)}" alt="${esc(t.name)}" decoding="async" draggable="false"${t.pos ? ` style="object-position:${t.pos}"` : ''}>`,   // fills the panel
      main: `<p class="pd-eyebrow" data-pd-in>Teacher</p>
        <h2 class="pd-name" id="pd-teacher-name" data-pd-in>${esc(t.name)}</h2>
        <div class="pd-bio" data-pd-in>${bio}</div>
        <h3 class="pd-eyebrow pd-find" data-pd-in>Find ${esc(call)} on ${t.classes.length > 1 ? 'these classes' : 'this class'}</h3>
        <ul class="pd-chips" data-pd-in>${t.classes.map(([label, id]) =>
          `<li><button type="button" class="pd-chip" data-pd-go="${id}">${esc(label)}</button></li>`).join('')}</ul>
        <div class="pd-modal__foot">${glazeBtn('See the schedule', '#schedule', 'data-pd-schedule')}
          <button type="button" class="pd-btn pd-btn--text" data-pd-close><span class="pd-btn__label">${roll('Close')}</span></button></div>`,
    };
  }

  /* ---------------- the two layers ---------------- */
  const make = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const classRoot = make(`<div class="pd pd--class" role="dialog" aria-modal="true" aria-labelledby="pd-class-title" hidden>
      <div class="pd__scrim" data-pd-close></div>
      <div class="pd-drawer" data-pd-panel>
        <div class="pd-grab" aria-hidden="true" data-pd-grab><i></i></div>
        <div class="pd-drawer__bar">
          <div class="pd-tabs" role="tablist" aria-label="Classes">${CATS.map(c =>
            `<button type="button" class="pd-tab" role="tab" id="pd-tab-${c.id}" aria-controls="pd-class-body" aria-selected="false" tabindex="-1" data-pd-tab="${c.id}">${esc(c.tab)}</button>`).join('')}</div>
          ${closeBtn}
        </div>
        <div class="pd-drawer__scroll" data-pd-scroll data-lenis-prevent>
          <div class="pd-drawer__body" id="pd-class-body" role="tabpanel" data-pd-body></div>
        </div>
        <div class="pd-drawer__foot" data-pd-foot></div>
      </div>
    </div>`);
  const teacherRoot = make(`<div class="pd pd--teacher" role="dialog" aria-modal="true" aria-labelledby="pd-teacher-name" hidden>
      <div class="pd__scrim" data-pd-close></div>
      <article class="pd-modal" data-pd-panel>
        <div class="pd-grab" aria-hidden="true" data-pd-grab><i></i></div>
        ${closeBtn}
        <div class="pd-modal__scroll" data-pd-scroll data-lenis-prevent>
          <div class="pd-modal__side" data-pd-side></div>
          <div class="pd-modal__main" data-pd-body></div>
        </div>
      </article>
    </div>`);
  // booking policies: a drawer like the class guide, its title in the bar instead of tabs
  const policyRoot = make(`<div class="pd pd--policy" role="dialog" aria-modal="true" aria-labelledby="pd-policy-title" hidden>
      <div class="pd__scrim" data-pd-close></div>
      <div class="pd-drawer" data-pd-panel>
        <div class="pd-grab" aria-hidden="true" data-pd-grab><i></i></div>
        <div class="pd-drawer__bar">
          <p class="pd-policy__bar">Good to know</p>
          ${closeBtn}
        </div>
        <div class="pd-drawer__scroll" data-pd-scroll data-lenis-prevent>
          <div class="pd-drawer__body" data-pd-body>
            <h2 class="pd-title" id="pd-policy-title" data-pd-in>Booking policies</h2>
            <p class="pd-lead" data-pd-in>${esc(POLICY_INTRO)}</p>
            <ol class="pd-policy">${POLICIES.map(([h, t], i) => `<li class="pd-policy__item" data-pd-in>
              <span class="pd-policy__no">${String(i + 1).padStart(2, '0')}</span>
              <div><h3 class="pd-policy__h">${esc(h)}</h3><p class="pd-policy__p">${esc(t)}</p></div></li>`).join('')}</ol>
          </div>
        </div>
        <div class="pd-drawer__foot">
          <button type="button" class="pd-btn pd-btn--text" data-pd-close><span class="pd-btn__label">${roll('Close')}</span></button>
          ${glazeBtn('Ask us on WhatsApp', wa('Hi Poised! I have a question about the booking policies.'))}
        </div>
      </div>
    </div>`);
  document.body.append(classRoot, teacherRoot, policyRoot);

  const layer = root => ({ root, open: false, opener: null, tl: null,
    scrim: root.querySelector('.pd__scrim'), panel: root.querySelector('[data-pd-panel]'),
    scroll: root.querySelector('[data-pd-scroll]'), body: root.querySelector('[data-pd-body]') });
  const L = { class: layer(classRoot), teacher: layer(teacherRoot), policy: layer(policyRoot) };
  const anyOpen = () => Object.values(L).some(l => l.open);
  const foot = classRoot.querySelector('[data-pd-foot]'), side = teacherRoot.querySelector('[data-pd-side]');
  const tabs = [...classRoot.querySelectorAll('.pd-tab')];
  let tab = null, who = null;

  // wheel / touch inside a panel scroll it natively and never reach Lenis (main.js), nor the pauses on Classes and
  // Teachers that ride on Lenis' virtualScroll
  Object.values(L).forEach(l => ['wheel', 'touchstart', 'touchmove'].forEach(t => l.panel.addEventListener(t, e => e.stopPropagation(), { passive: true })));

  /* ---------------- rendering ---------------- */
  function renderTab(id) {
    const cat = CAT[id] || CATS[0];
    tab = cat.id;
    tabs.forEach(b => { const on = b.dataset.pdTab === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    L.class.body.setAttribute('aria-labelledby', `pd-tab-${tab}`);
    L.class.body.innerHTML = catHTML(cat);
    foot.innerHTML = catFoot(cat);
    L.class.scroll.scrollTop = 0;
    revealTab();
  }
  // the tab row scrolls sideways on a phone: keep the current tab in view (scrollLeft only — never the page)
  const tabRow = classRoot.querySelector('.pd-tabs');
  function revealTab() {
    const on = tabs.find(b => b.dataset.pdTab === tab);
    if (!on || tabRow.scrollWidth <= tabRow.clientWidth) return;
    const pad = 24, l = on.offsetLeft, r = l + on.offsetWidth;              // .pd-tabs is the tabs' offsetParent
    if (l - pad < tabRow.scrollLeft) tabRow.scrollLeft = l - pad;
    else if (r + pad * 2 > tabRow.scrollLeft + tabRow.clientWidth) tabRow.scrollLeft = r + pad * 2 - tabRow.clientWidth;
  }
  function renderTeacher(name) {
    const t = TEACHER[name] || TEACHERS[0];
    who = t.name;
    const h = teacherHTML(t);
    side.innerHTML = h.side;
    L.teacher.body.innerHTML = h.main;
    L.teacher.scroll.scrollTop = 0;
  }
  const ins = el => [...el.querySelectorAll('[data-pd-in]')].slice(0, 9);   // what settles in on arrival (the first screen)

  /* ---------------- open / close ---------------- */
  let locked = false;
  function lock(on) {
    if (on === locked) return;
    locked = on;
    const lenis = window.poisedLenis;
    if (lenis) on ? lenis.stop() : lenis.start();
    document.documentElement.classList.toggle('pd-lock', on);
    const mh = document.querySelector('[data-m-header]');               // the phone's Menu button steps aside
    if (mh) mh.classList.toggle('is-hidden', on);
  }
  const focusClose = l => { const b = l.panel.querySelector('.pd-close'); b && b.focus({ preventScroll: true }); };

  function show(key, opener) {
    const l = L[key];
    if (l.tl) l.tl.kill();
    l.open = true;
    l.opener = opener || (document.activeElement !== document.body ? document.activeElement : null);
    lock(true);
    l.root.hidden = false;
    focusClose(l);
    if (!G || REDUCED) { if (G) G.set([l.scrim, l.panel], { clearProps: 'all' }); return; }
    const S = sheet();
    const tl = l.tl = G.timeline({ defaults: { ease: 'expo.out' } });
    tl.fromTo(l.scrim, { autoAlpha: 0 }, { autoAlpha: 1, duration: .5, ease: 'power2.out' }, 0);
    if (S) tl.fromTo(l.panel, { yPercent: 100, y: 0, autoAlpha: 1 }, { yPercent: 0, duration: .8 }, 0);
    else if (key !== 'teacher') tl.fromTo(l.panel, { xPercent: 104, autoAlpha: 1 }, { xPercent: 0, duration: 1.05 }, 0);
    else tl.fromTo(l.panel, { y: 26, scale: .965, autoAlpha: 0 }, { y: 0, scale: 1, autoAlpha: 1, duration: .9 }, 0);
    settle(key, S ? .16 : key !== 'teacher' ? .22 : .12);
  }
  // the content's arrival (also used when the content changes inside an open layer)
  function settle(key, at = 0) {
    if (!G || REDUCED) return;
    const l = L[key];
    G.fromTo(ins(l.body), { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .8, ease: 'expo.out', stagger: .05, delay: at, overwrite: 'auto' });
    if (key === 'class') {
      const img = l.body.querySelector('.pd-intro__photo img');
      img && G.fromTo(img, { scale: 1.12 }, { scale: 1, duration: 1.4, ease: 'expo.out', delay: at });
    } else if (key === 'teacher') {
      G.fromTo(side.querySelector('.pd-portrait'), { scale: 1.1 }, { scale: 1, duration: 1.5, ease: 'expo.out', delay: at });
    }
  }

  function hide(key, { then, returnFocus = true } = {}) {
    const l = L[key];
    if (!l.open) return;
    l.open = false;
    if (l.tl) l.tl.kill();
    const done = () => {
      l.root.hidden = true;
      if (G) G.set([l.scrim, l.panel], { clearProps: 'all' });
      if (!anyOpen()) lock(false);
      const back = l.opener;
      l.opener = null;
      if (returnFocus) {
        if (back && back.isConnected && back.offsetParent !== null) back.focus({ preventScroll: true });
        else if (L.class.open) focusClose(L.class);
      }
      then && then();
    };
    if (!G || REDUCED) return done();
    const S = sheet();
    const tl = l.tl = G.timeline({ onComplete: done });
    tl.to(l.scrim, { autoAlpha: 0, duration: .45, ease: 'power2.inOut' }, 0);
    if (S) tl.to(l.panel, { yPercent: 100, duration: .45, ease: 'power3.in' }, 0);
    else if (key !== 'teacher') tl.to(l.panel, { xPercent: 104, duration: .6, ease: 'power3.in' }, 0);
    else tl.to(l.panel, { y: 14, scale: .975, autoAlpha: 0, duration: .32, ease: 'power2.in' }, 0);
  }

  // scroll the guide to a class and warm it for a moment
  function jump(id, smooth = true) {
    const el = L.class.body.querySelector(`#pd-${id}`);
    if (!el) return;
    const sc = L.class.scroll;
    const top = el.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop - (sheet() ? 8 : 20);
    sc.scrollTo({ top, behavior: smooth && !REDUCED ? 'smooth' : 'auto' });
    el.classList.remove('is-flash'); void el.offsetWidth; el.classList.add('is-flash');
  }

  // a different tab inside the open guide: the old content lifts out, the new one settles in
  function switchTab(id, focusId) {
    if (id === tab) { if (focusId) jump(focusId); return; }
    const swap = () => { renderTab(id); if (focusId) jump(focusId, false); };
    if (!G || REDUCED) return swap();
    G.to([L.class.body, foot], { autoAlpha: 0, y: -8, duration: .2, ease: 'power2.in', overwrite: true, onComplete: () => {
      swap();
      G.set([L.class.body, foot], { autoAlpha: 1, y: 0 });
      settle('class');
      G.fromTo(foot, { autoAlpha: 0 }, { autoAlpha: 1, duration: .5, ease: 'power2.out' });
    } });
  }

  /* ---------------- API ---------------- */
  function openClass(target, opener) {
    const hit = CLASS[target];
    const id = hit ? hit.cat.id : CAT[target] ? target : 'barre';
    const focusId = hit ? target : null;
    if (L.teacher.open) {                                              // from a profile's class chip: the guide takes its place
      opener = L.teacher.opener || opener;
      hide('teacher', { returnFocus: false });
    }
    if (L.class.open) { switchTab(id, focusId); focusClose(L.class); return; }   // (the chip that was clicked is gone)
    renderTab(id);
    show('class', opener);
    requestAnimationFrame(() => { revealTab(); if (focusId) jump(focusId, false); });
  }
  function openTeacher(name, opener) {
    if (L.teacher.open) {
      if (name === who) return;
      const swap = () => renderTeacher(name);
      if (!G || REDUCED) return swap();
      G.to([side, L.teacher.body], { autoAlpha: 0, duration: .18, ease: 'power2.in', onComplete: () => {
        swap(); G.set([side, L.teacher.body], { autoAlpha: 1 }); settle('teacher');
      } });
      return;
    }
    renderTeacher(name);
    show('teacher', opener);
  }
  // the booking policies: opened from any [data-pd-policy] link (Pricing, Schedule, FAQ)
  function openPolicy(opener) {
    if (L.policy.open) return;
    L.policy.scroll.scrollTop = 0;
    show('policy', opener);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-pd-policy]');
    if (!a) return;
    e.preventDefault();
    openPolicy(a);
  });
  const top = () => L.policy.open ? 'policy' : L.teacher.open ? 'teacher' : L.class.open ? 'class' : null;

  /* ---------------- input ---------------- */
  // "See the schedule": close everything, then glide to the section (anchors also open the pauses on Classes and
  // Teachers: classes.js / teachers.js listen for in-page links)
  function toSchedule() {
    const el = document.getElementById('schedule');
    const go = () => {
      if (!el) return;
      const y = el.getBoundingClientRect().top + scrollY;
      const lenis = window.poisedLenis;
      if (lenis) lenis.scrollTo(y, { duration: 2, easing: t => 1 - Math.pow(2, -10 * t) });
      else window.scrollTo({ top: y, behavior: REDUCED ? 'auto' : 'smooth' });
    };
    const k = top();
    if (!k) return go();
    if (L.teacher.open && L.class.open) hide('teacher', { returnFocus: false });
    hide(L.class.open ? 'class' : 'teacher', { then: go, returnFocus: false });
  }

  Object.entries(L).forEach(([key, l]) => {
    l.root.addEventListener('click', e => {
      const t = e.target.closest('[data-pd-close],[data-pd-tab],[data-pd-jump],[data-pd-go],[data-pd-teacher],[data-pd-schedule],a[href="#"]');
      if (!t) return;
      if (t.matches('a[href="#"]')) { e.preventDefault(); return; }    // WhatsApp, until the studio number is set
      if (t.hasAttribute('data-pd-close')) hide(key);
      else if (t.hasAttribute('data-pd-tab')) switchTab(t.dataset.pdTab);
      else if (t.hasAttribute('data-pd-jump')) jump(t.dataset.pdJump);
      else if (t.hasAttribute('data-pd-go')) openClass(t.dataset.pdGo, t);
      else if (t.hasAttribute('data-pd-teacher')) openTeacher(t.dataset.pdTeacher, t);
      else if (t.hasAttribute('data-pd-schedule')) { e.preventDefault(); toSchedule(); }
    });
    // the glazed pills' reflection follows the cursor (main.js does this for the ones on the page)
    l.root.addEventListener('pointermove', e => {
      const b = e.target.closest && e.target.closest('.cta--glaze');
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.style.setProperty('--gx', Math.max(14, Math.min(r.width - 14, e.clientX - r.left)).toFixed(1) + 'px');
      b.style.setProperty('--gy', (r.height * .28 + (e.clientY - r.top - r.height / 2) * .25).toFixed(1) + 'px');
    });
    // sheets: drag the handle down to close
    const grab = l.root.querySelector('[data-pd-grab]');
    let y0 = null, dy = 0;
    grab.addEventListener('pointerdown', e => { if (!sheet()) return; y0 = e.clientY; dy = 0; grab.setPointerCapture(e.pointerId); if (l.tl) l.tl.progress(1); });
    grab.addEventListener('pointermove', e => {
      if (y0 == null) return;
      dy = Math.max(0, e.clientY - y0);
      if (G) G.set(l.panel, { y: dy }); else l.panel.style.transform = `translateY(${dy}px)`;
    });
    const drop = () => {
      if (y0 == null) return;
      y0 = null;
      if (dy > 90) hide(key);
      else if (G) G.to(l.panel, { y: 0, duration: .45, ease: 'expo.out' }); else l.panel.style.transform = '';
    };
    grab.addEventListener('pointerup', drop);
    grab.addEventListener('pointercancel', drop);
  });

  // tabs: ← → move between them (the ARIA tab pattern)
  classRoot.querySelector('.pd-tabs').addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const i = tabs.findIndex(b => b.dataset.pdTab === tab), n = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    switchTab(n.dataset.pdTab);
    n.focus();
  });

  // Esc closes the top layer; Tab stays inside it
  document.addEventListener('keydown', e => {
    const k = top();
    if (!k) return;
    if (e.key === 'Escape') { e.preventDefault(); hide(k); return; }
    if (e.key !== 'Tab') return;
    const f = [...L[k].panel.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"]')].filter(el => el.offsetParent !== null && el.tabIndex !== -1);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (!L[k].panel.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  window.PoisedDetails = { openClass, openTeacher, openPolicy, classFor, close: () => { hide('policy'); hide('teacher'); hide('class'); } };
})();
