// What the admin can change on the website (menu Konten), and where each value lands on the site's pages.
//
// The site's HTML files stay exactly as they are: they are the defaults. A value only goes into D1 (table `content`)
// once an admin changes it, and the site Worker (cloudflare/site/worker.js) then swaps it into the page as it is
// served, with HTMLRewriter, using the CSS selectors below. Delete the row and the page shows its original text again.
//
// Used by the admin Worker (schema, defaults, validation) and the site Worker (applyContent). Defaults are copied
// verbatim from prototypes/home-v1; test/site-content.test.js checks that every default is still on its pages.

// served path (without .html) → page id
export const PAGE_OF_PATH = {
  '/': 'index', '/index': 'index', '/m': 'm',
  '/schedule': 'schedule', '/m-schedule': 'm-schedule',
  '/studio': 'studio', '/m-studio': 'm-studio',
  '/contact': 'contact', '/m-contact': 'm-contact',
};
export const PAGE_FILES = Object.fromEntries(Object.values(PAGE_OF_PATH).map(p => [p, `${p}.html`]));

export function pageOf(pathname) {
  let p = pathname.replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  if (p === '/index') p = '/';
  return PAGE_OF_PATH[p] || null;
}

const FAQ = [
  ['How do I book a class?', 'Check which sessions still have spots on our schedule, then tap “Book via WhatsApp” — your message is prefilled with the class, date and time. Your spot is confirmed once payment is received.\n\nNew to Poised? Please fill in our registration form first.'],
  ['When is my spot confirmed?', 'A booking is only confirmed once successfully completed through our booking system via WhatsApp — your spot is confirmed once payment is received. Class bookings are confirmed on a first-come, first-served basis and are subject to availability.'],
  ['What happens when a class is full?', 'Join the waiting list via WhatsApp and we’ll let you know.'],
  ['Do I need grip socks?', 'Yes for Pilates — grip socks are required in all Poised Pilates classes.'],
  ['I’m a complete beginner — which class should I take?', 'Poised Barre is low-impact and suitable for all levels.'],
  ['What is the cancellation policy?', 'Cancellations or booking changes must be made at least 12 hours before the scheduled class. Late cancellations and no-shows will result in the class credit being forfeited.'],
  ['Can I book a private session or event?', 'Any Poised class can be made private, for individuals or groups, and tailored to your goal — post-injury rehabilitation, company wellness, a bridal shower or a birthday. Reformer Pilates is available as a private class. Ask us on WhatsApp.'],
  ['When do my credits start?', 'Each class credit comes with its own validity period, as stated in our price list. Your credit is automatically activated on the date of the first booking you mention when purchasing your credits. For example, if you buy class credits on Dec 1st to book your first class on Dec 5th, your credits will be activated on Dec 5th.'],
  ['Can I share my credits or get a refund?', 'Our class credits and packages are intended for individual use and cannot be shared or transferred to another person, unless otherwise specified. All class packages and purchases are non-refundable.'],
].map(([q, a]) => ({ q, a }));

// Pricing tickets, per tab on the site (Regular, Express, First Timer, SCBD Perks). Copied from
// prototypes/home-v1/pricing-data.js, which stays the site's own copy; a saved value replaces it through
// window.PoisedPricing. cta / msg left empty = "Buy via WhatsApp" and the usual prefilled message.
// credits / days (not shown on the site): how many sessions a ticket gives and for how many days from the first booked
// session — menu Paket counts with them. 0 = not a package (SCBD).
export const PRICING_TABS = [['regular', 'Regular'], ['express', 'Express'], ['first', 'First Timer'], ['scbd', 'SCBD Perks']];
const pk = (kind, name, price, valid, items, [credits, days], cta = '', msg = '') => ({ kind, name, price, valid, items, cta, msg, credits, days });
const PRICING_KEYED = {
  regular: { note: 'Valid for use across all Regular and Express Classes.', items: [
    pk('Regular Class Credits', '1 class', '300.000', 'Valid once used, or within 8 days', ['All Regular and Express Classes', 'Book via WhatsApp'], [1, 8]),
    pk('Regular Class Credits', '3 classes', '850.000', 'Valid for 3 weeks', ['All Regular and Express Classes', 'Book via WhatsApp'], [3, 21]),
    pk('Regular Class Credits', '5 classes', '1.325.000', 'Valid for 5 weeks', ['All Regular and Express Classes', 'Book via WhatsApp'], [5, 35]),
    pk('Regular Class Credits', '10 classes', '2.500.000', 'Valid for 8 weeks', ['All Regular and Express Classes', 'Book via WhatsApp'], [10, 56]),
  ] },
  express: { note: 'Valid for Express Classes only.', items: [
    pk('Express Classes Credits', '5 classes', '1.250.000', 'Valid for 3 weeks', ['Express Classes only', 'Book via WhatsApp'], [5, 21]),
    pk('Express Classes Credits', '10 classes', '2.300.000', 'Valid for 5 weeks', ['Express Classes only', 'Book via WhatsApp'], [10, 35]),
  ] },
  first: { note: 'We all start somewhere. At the Barre, at Pilates, at Yoga… Come and move with us.', items: [
    pk('First-timer package', '3 classes', '575.000', 'Valid for 2 weeks', ['First-time clients only', 'One-time purchase per person'], [3, 14]),
  ] },
  scbd: { note: 'Good things happen close to home. A little perk for our SCBD community. Move well. Feel good. Stay close.', items: [
    pk('SCBD community', 'SCBD Perks', '10% off', 'Regular Class Credits',
      ['SCBD residents and employees only', 'Proof of residence or employment', 'Valid for Regular Class Credits'], [0, 0],
      'Ask via WhatsApp', "Hi Poised! I'd like to use the SCBD perk (10% off Regular Class Credits)."),
  ] },
};
// Pricing is a list of tabs (categories) the admin can add, rename and remove: { tabs: [{ id, label, note, items }] }.
// A value saved before tabs could change ({ regular: {…}, express: {…} … }) is read as the same four tabs.
export function toTabs(v) {
  if (v && Array.isArray(v.tabs)) return v;
  return { tabs: PRICING_TABS.filter(([id]) => v?.[id]).map(([id, label]) => ({ id, label, ...v[id] })) };
}
const PRICING = toTabs(PRICING_KEYED);
export const PRICING_MAX_TABS = 6;

// The tickets menu Paket sells: Regular and Express ones that give more than one session (First Timer and SCBD stay
// written down by hand, one class at a time). saved = the stored pricing.packages value, if any.
export function packageTypes(saved) {
  const v = toTabs(saved || PRICING), out = [];
  for (const kind of ['regular', 'express']) {
    (v.tabs.find(t => t.id === kind)?.items || []).forEach((c, i) => {
      if (c.credits > 1 && c.days > 0) out.push({ id: `${kind}:${i}`, kind, label: `${c.kind} · ${c.name}`, price: c.price, credits: c.credits, days: c.days });
    });
  }
  return out;
}

// a price written as a number (300000, 300.000, Rp 300.000) is shown with IDR in front; anything else (10% off) as typed
export const isAmount = p => /^\d{1,3}(\.\d{3})*$/.test(p);

// the Instagram wheel in You, as on the pages (link '' = the studio's Instagram)
const IG = 'https://www.instagram.com/poisedjakarta/';
const YOU_PHOTOS = [
  { src: '/assets/you/wheel-07.webp?v=1207', link: 'https://www.instagram.com/poisedjakarta/p/DgThtUwTEqM/', cap: 'The beauty of controlled movement', alt: 'A woman stretching a resistance band overhead against a plaster wall' },
  { src: '/assets/you/walk.webp?v=1208', link: 'https://www.instagram.com/poisedjakarta/p/DgKu7xrTHMv/', cap: 'New beginnings', alt: 'A woman walking through the bright studio' },
  { src: '/assets/you/group-window.webp?v=1208', link: '', cap: '', alt: 'A class standing together by the studio windows' },
  { src: '/assets/you/three-friends.webp?v=1208', link: '', cap: '', alt: 'Three friends under the glowing Poised sign' },
  { src: '/assets/you/notebook.webp?v=1208', link: '', cap: '', alt: 'Reaching for a Poised notebook on a wooden shelf' },
  { src: '/assets/you/group-hearts.webp?v=1208', link: '', cap: '', alt: 'A class making hearts on their mats' },
];

// Field types: text (one line) · textarea (one paragraph) · photo (an image URL) · faq (list of {q, a}).
// half: sits next to the following half field. Targets: [page, selector, how, keys?] — how is
//   text   the element's text            roll   a site button label (text + its data-text)
//   img    an <img> src (srcset dropped)  br/space  several keys joined with <br> or a space
//   faq-d / faq-m  the desktop / phone FAQ list
const T = (key, label, def, o = {}) => ({ key, label, type: 'text', def, max: 80, ...o });
const P = (key, label, def) => ({ key, label, type: 'photo', def });

export const SECTIONS = [
  {
    id: 'hero', group: 'home', label: 'Hero', anchor: '',
    trays: [{ fields: [
      T('hero.tagline', 'Tagline', 'Movement with intention', { half: true, max: 60 }),
      T('hero.cta', 'Label tombol', 'Book a Class', { half: true, max: 24 }),
      { key: 'hero.photos', label: 'Foto di lengkungan', type: 'photos', hint: 'JPG/PNG · maks 5 MB', crop: 'circle', px: 640, items: [
        P('hero.photo.yoga', 'Yoga', '/assets/hero-arc/yoga.webp'),
        P('hero.photo.movements', 'Movements', '/assets/hero-arc/movements.webp'),
        P('hero.photo.you', 'You', '/assets/hero-arc/you.webp'),
        P('hero.photo.barre', 'Barre', '/assets/hero-arc/barre.webp'),
        P('hero.photo.pilates', 'Pilates', '/assets/hero-arc/pilates.webp'),
      ] },
    ] }],
    targets: [
      ['index', '.ha-tag', 'text', ['hero.tagline']], ['m', '.m-hero__tag', 'text', ['hero.tagline']],
      ['index', '.ha-foot .roll', 'roll', ['hero.cta']], ['m', '.m-hero__cta .roll', 'roll', ['hero.cta']],
      ...['yoga', 'movements', 'you', 'barre', 'pilates'].flatMap((k, i) => [
        ['index', `.ha-photos > li:nth-child(${i + 1}) img`, 'img', [`hero.photo.${k}`]],
        ['m', `.m-hero__photos > li:nth-child(${i + 1}) img`, 'img', [`hero.photo.${k}`]],
      ]),
    ],
  },
  {
    id: 'manifesto', group: 'home', label: 'Manifesto', anchor: '#manifesto',
    trays: [
      { title: 'Lima baris', note: 'Muncul satu per satu saat halaman digulir.', fields: [
        T('manifesto.line1', 'Baris 1', 'The city asks you to rush.'),
        T('manifesto.line2', 'Baris 2', 'Here, we ask you to slow down.'),
        T('manifesto.line3', 'Baris 3', 'To find strength, mobility and good posture.'),
        T('manifesto.line4', 'Baris 4', 'To know your body a little better each day.'),
        T('manifesto.line5', 'Baris 5', 'And to feel at peace within yourself.'),
      ] },
      { title: 'Penutup', fields: [
        T('manifesto.title', 'Judul', 'A STUDIO FOR INTENTIONAL MOVEMENT', { max: 60 }),
        T('manifesto.body', 'Teks', 'Movement here isn’t a punishment. It’s how we look after ourselves together as a Poised community.', { type: 'textarea', max: 240 }),
      ] },
    ],
    targets: [
      ...[1, 2, 3, 4, 5].flatMap(n => [
        ['index', `.lines > .line:nth-child(${n})`, 'text', [`manifesto.line${n}`]],
        ['m', `.m-man__lines > .m-man__line:nth-child(${n})`, 'text', [`manifesto.line${n}`]],
      ]),
      ['index', '.closing h2', 'text', ['manifesto.title']], ['m', '.m-man__eyebrow', 'text', ['manifesto.title']],
      ['index', '.closing p', 'text', ['manifesto.body']], ['m', '.m-man__body', 'text', ['manifesto.body']],
    ],
  },
  {
    id: 'studio', group: 'home', label: 'Studio', anchor: '#studio',
    trays: [{ fields: [
      T('studio.title1', 'Judul baris 1', 'A space to', { half: true, max: 24 }),
      T('studio.title2', 'Judul baris 2', 'come home to', { half: true, max: 24 }),
      T('studio.intro', 'Teks', 'Our approach is to create space for our Poised healthy community to find strength, mobility, good posture, body awareness, but ultimately peace and good feeling within yourself, rather than treat it as punishment in modern exercise culture.', { type: 'textarea', max: 400 }),
    ] }],
    targets: [
      ['index', '.studio__title > .studio__line:nth-child(1) > span', 'text', ['studio.title1']],
      ['index', '.studio__title > .studio__line:nth-child(2) > span', 'text', ['studio.title2']],
      ['m', '.m-st__title', 'br', ['studio.title1', 'studio.title2']],
      ['index', '.studio__body', 'text', ['studio.intro']], ['m', '.m-st__body', 'text', ['studio.intro']],
    ],
  },
  {
    id: 'schedule', group: 'home', label: 'Schedule', anchor: '#schedule',
    trays: [
      { fields: [
        T('schedule.title', 'Judul', 'Make time for yourself', { max: 40 }),
        T('schedule.intro', 'Teks', 'Choose a class and book with us on WhatsApp. Short on time? Join a 45-minute Express class at lunchtime, Monday to Friday.', { type: 'textarea', max: 300 }),
      ] },
      { info: 'Sesi, kuota dan waitlist diambil dari menu Jadwal.' },
    ],
    targets: [
      ['index', '.sched__title [data-sc-line]', 'text', ['schedule.title']], ['m', '.sched__title [data-sc-line]', 'text', ['schedule.title']],
      ['index', '.sched__sub', 'text', ['schedule.intro']], ['m', '.sched__sub', 'text', ['schedule.intro']],
    ],
  },
  {
    id: 'pricing', group: 'home', label: 'Pricing', anchor: '#pricing',
    trays: [
      { fields: [
        T('pricing.eyebrow', 'Teks kecil di atas judul', 'Class credits & packages', { max: 40 }),
        T('pricing.title1', 'Judul baris 1', 'Find your', { half: true, max: 24 }),
        T('pricing.title2', 'Judul baris 2', 'rhythm', { half: true, max: 24 }),
      ] },
      { packages: { key: 'pricing.packages', label: 'Paket & harga', type: 'packages', def: PRICING, max: 4, maxItems: 4 } },
    ],
    targets: [
      ['index', '.pr__eyebrow', 'text', ['pricing.eyebrow']], ['m', '.m-pr__eyebrow', 'text', ['pricing.eyebrow']],
      ['index', '.pr__title > .pr__line:nth-child(1) > span', 'text', ['pricing.title1']],
      ['index', '.pr__title > .pr__line:nth-child(2) > span', 'text', ['pricing.title2']],
      ['m', '.m-pr__title', 'space', ['pricing.title1', 'pricing.title2']],
      ['index', 'head', 'pricing', ['pricing.packages']], ['m', 'head', 'pricing', ['pricing.packages']],
    ],
  },
  {
    id: 'faq', group: 'home', label: 'FAQ', anchor: '#faq',
    trays: [
      { fields: [
        T('faq.eyebrow', 'Teks kecil di atas judul', 'Good to know', { max: 40 }),
        T('faq.title1', 'Judul baris 1', 'Before your', { half: true, max: 24 }),
        T('faq.title2', 'Judul baris 2', 'first class', { half: true, max: 24 }),
        T('faq.sub', 'Teks di bawah judul', 'Everything you need to arrive calm and ready.', { max: 120 }),
        T('faq.card_title', 'Kartu WhatsApp · judul', 'Still curious?', { half: true, max: 40 }),
        T('faq.card_sub', 'Kartu WhatsApp · teks', 'Chat with us on WhatsApp.', { half: true, max: 60 }),
      ] },
      { list: { key: 'faq.items', label: 'Pertanyaan', type: 'faq', def: FAQ, min: 1, max: 20 } },
    ],
    targets: [
      ['index', '.faq__eyebrow', 'text', ['faq.eyebrow']], ['m', '.m-faq__eyebrow', 'text', ['faq.eyebrow']],
      ['index', '.faq__title > .faq__line:nth-child(1) > span', 'text', ['faq.title1']],
      ['index', '.faq__title > .faq__line:nth-child(2) > span', 'text', ['faq.title2']],
      ['m', '.m-faq__title', 'br', ['faq.title1', 'faq.title2']],
      ['index', '.faq__sub', 'text', ['faq.sub']], ['m', '.m-faq__sub', 'text', ['faq.sub']],
      ['index', '.faq__card-title', 'text', ['faq.card_title']], ['m', '.m-faq__card-title', 'text', ['faq.card_title']],
      ['index', '.faq__card-sub', 'text', ['faq.card_sub']], ['m', '.m-faq__card-sub', 'text', ['faq.card_sub']],
      ['index', '.faq__list', 'faq-d', ['faq.items']], ['m', '.m-faq__list', 'faq-m', ['faq.items']],
    ],
  },
  {
    id: 'you', group: 'home', label: 'You', anchor: '#you',
    trays: [
      { fields: [
        T('you.text', 'Kutipan', 'At Poised, we value the collective energy of you — who are working on the greatest project you will ever work on:', { type: 'textarea', max: 240 }),
        T('you.self', 'Kata penutup', 'yourself.', { half: true, max: 24 }),
        T('you.cta', 'Label tombol', 'Follow us on Instagram', { half: true, max: 32 }),
        { key: 'you.photos', label: 'Foto di roda Instagram', type: 'gallery', def: YOU_PHOTOS, min: 1, max: 500, px: 900 },
        { key: 'you.link', label: 'Link tombol', type: 'url', def: 'https://www.instagram.com/poisedjakarta/', max: 300,
          hint: 'Ke mana tombol ini membuka, mis. akun Instagram atau TikTok. Kosongkan untuk kembali ke akun Instagram di Pengaturan.' },
      ] },
    ],
    targets: [
      ['index', '.yw__text', 'text', ['you.text']], ['m', '.m-you__text', 'text', ['you.text']],
      ['index', '.yw__self-word', 'text', ['you.self']], ['m', '.m-you__self', 'text', ['you.self']],
      ['index', '.yw__cta .roll', 'roll', ['you.cta']], ['m', '.m-you__cta .roll', 'roll', ['you.cta']],
      ['index', 'a.yw__cta', 'href', ['you.link']], ['m', 'a.m-you__cta', 'href', ['you.link']],
      ['index', '[data-yw-wheel]', 'wheel', ['you.photos']], ['m', '[data-yw-wheel]', 'wheel', ['you.photos']],
    ],
  },
  {
    id: 'page-schedule', group: 'pages', label: 'Schedule', path: '/schedule',
    trays: [{ fields: [
      T('page_schedule.title', 'Judul', 'Class schedule', { max: 40 }),
      T('page_schedule.intro', 'Teks', 'Choose a class and book with us on WhatsApp. Short on time? Join a 45-minute Express class at lunchtime, Monday to Friday. All times in WIB.', { type: 'textarea', max: 300 }),
    ] }],
    targets: [
      ['schedule', '.sp__title .sp__line > span', 'text', ['page_schedule.title']], ['m-schedule', '.m-sp__title', 'text', ['page_schedule.title']],
      ['schedule', '.sp__sub', 'text', ['page_schedule.intro']], ['m-schedule', '.m-sp__sub', 'text', ['page_schedule.intro']],
    ],
  },
  {
    id: 'page-studio', group: 'pages', label: 'Studio', path: '/studio',
    trays: [
      { fields: [
        T('page_studio.title1', 'Judul baris 1', 'The', { half: true, max: 16 }),
        T('page_studio.title2', 'Judul baris 2', 'Studio', { half: true, max: 16 }),
      ] },
      { info: 'Foto dan nama tiap ruangan menyusul di sini.' },
    ],
    targets: [
      ['studio', '.sh-title > .sh-line:nth-child(1) > span', 'text', ['page_studio.title1']],
      ['studio', '.sh-title > .sh-line:nth-child(2) > span', 'text', ['page_studio.title2']],
      ['m-studio', '.ms-title-h > .ms-line:nth-child(1) > span', 'text', ['page_studio.title1']],
      ['m-studio', '.ms-title-h > .ms-line:nth-child(2) > span', 'text', ['page_studio.title2']],
    ],
  },
  {
    id: 'page-contact', group: 'pages', label: 'Contact', path: '/contact',
    trays: [{ fields: [
      T('page_contact.title', 'Judul', 'Get in touch.', { max: 40 }),
      T('page_contact.intro', 'Teks', 'Questions, private sessions or company events — we usually reply on WhatsApp.', { type: 'textarea', max: 240 }),
    ] }],
    targets: [
      ['contact', '.ct__title .ct__line > span', 'text', ['page_contact.title']], ['m-contact', '.m-ct__title', 'text', ['page_contact.title']],
      ['contact', '.ct__sub', 'text', ['page_contact.intro']], ['m-contact', '.m-ct__sub', 'text', ['page_contact.intro']],
    ],
  },
];

// every editable field by key (photos inside a photo row and the FAQ list included)
export const FIELDS = {};
for (const s of SECTIONS) for (const t of s.trays) {
  for (const f of t.fields || []) {
    if (f.type === 'photos') f.items.forEach(p => { FIELDS[p.key] = p; });
    else FIELDS[f.key] = f;
  }
  if (t.list) FIELDS[t.list.key] = t.list;
  if (t.packages) FIELDS[t.packages.key] = t.packages;
}

// The schema the dashboard draws its forms from (no selectors).
export function publicSchema() {
  return SECTIONS.map(({ targets, ...s }) => s);
}

// ---- validation (admin Worker). Returns the cleaned value, or throws { message }.
export const MEDIA_URL = /^\/api\/media\/[a-f0-9]{32}\.(webp|jpg|png)$/;
const oneLine = s => s.replace(/\s+/g, ' ').trim();

export function cleanValue(key, value) {
  const f = FIELDS[key];
  if (!f) throw new Error(`Kolom "${key}" tidak dikenal.`);
  if (f.type === 'text' || f.type === 'textarea') {
    if (typeof value !== 'string') throw new Error(`${f.label} harus berupa teks.`);
    const v = oneLine(value);
    if (!v) throw new Error(`${f.label} wajib diisi.`);
    if (v.length > f.max) throw new Error(`${f.label} terlalu panjang (maks ${f.max} karakter).`);
    return v;
  }
  if (f.type === 'photo') {
    if (typeof value !== 'string' || !(value === f.def || MEDIA_URL.test(value))) throw new Error(`Foto ${f.label} tidak valid.`);
    return value;
  }
  if (f.type === 'faq') {
    if (!Array.isArray(value)) throw new Error('Daftar pertanyaan tidak valid.');
    if (value.length < f.min) throw new Error('Sisakan minimal satu pertanyaan.');
    if (value.length > f.max) throw new Error(`Maksimal ${f.max} pertanyaan.`);
    return value.map((it, i) => {
      const q = typeof it?.q === 'string' ? oneLine(it.q) : '';
      const a = typeof it?.a === 'string' ? it.a.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() : '';
      if (!q) throw new Error(`Pertanyaan ${i + 1}: pertanyaannya wajib diisi.`);
      if (!a) throw new Error(`Pertanyaan ${i + 1}: jawabannya wajib diisi.`);
      if (q.length > 160) throw new Error(`Pertanyaan ${i + 1} terlalu panjang (maks 160 karakter).`);
      if (a.length > 1200) throw new Error(`Jawaban ${i + 1} terlalu panjang (maks 1200 karakter).`);
      return { q, a };
    });
  }
  if (f.type === 'url') {
    if (typeof value !== 'string') throw new Error(`${f.label} tidak valid.`);
    let v = value.trim();
    if (!v) return f.def;                                   // empty: back to the site's own link
    if (!/^https?:\/\//i.test(v)) v = `https://${v}`;
    let u;
    try { u = new URL(v); } catch { throw new Error(`${f.label} tidak valid. Contoh: https://www.instagram.com/poisedjakarta/`); }
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) throw new Error(`${f.label} tidak valid. Contoh: https://www.instagram.com/poisedjakarta/`);
    if (u.href.length > f.max) throw new Error(`${f.label} terlalu panjang.`);
    return u.href;
  }
  if (f.type === 'packages') return cleanPackages(f, value);
  if (f.type === 'gallery') return cleanGallery(f, value);
  throw new Error(`Kolom "${key}" tidak bisa diubah.`);
}

function cleanPackages(f, raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Daftar paket tidak valid.');
  const value = toTabs(raw);
  if (!value.tabs.length) throw new Error('Sisakan minimal satu kategori.');
  if (value.tabs.length > PRICING_MAX_TABS) throw new Error(`Maksimal ${PRICING_MAX_TABS} kategori.`);
  const line = (v, label, max, { need = true } = {}) => {
    const s = typeof v === 'string' ? oneLine(v).replace(/[<>]/g, '') : '';
    if (need && !s) throw new Error(`${label} wajib diisi.`);
    if (s.length > max) throw new Error(`${label} terlalu panjang (maks ${max} karakter).`);
    return s;
  };
  const count = (v, label, max) => {
    const n = v === undefined || v === null || v === '' ? 0 : Number(v);
    if (!Number.isInteger(n) || n < 0 || n > max) throw new Error(`${label} harus angka 0–${max}.`);
    return n;
  };
  const out = { tabs: [] }, seenId = new Set(), seenLabel = new Set();
  for (const t of value.tabs) {
    const tab = line(t?.label, 'Nama kategori', 20);
    const id = String(t?.id || '');
    if (!/^[a-z0-9-]{1,40}$/.test(id) || seenId.has(id)) throw new Error(`Kategori ${tab} tidak valid.`);
    if (seenLabel.has(tab.toLowerCase())) throw new Error(`Ada dua kategori bernama “${tab}”.`);
    seenId.add(id); seenLabel.add(tab.toLowerCase());
    if (!Array.isArray(t.items)) throw new Error(`Paket ${tab} tidak valid.`);
    if (!t.items.length) throw new Error(`${tab}: sisakan minimal satu paket.`);
    if (t.items.length > f.max) throw new Error(`${tab}: maksimal ${f.max} paket.`);
    out.tabs.push({
      id, label: tab,
      note: line(t.note, `${tab} · catatan di bawah tiket`, 200),
      items: t.items.map((c, i) => {
        const at = `${tab} · paket ${i + 1}`;
        let price = line(c?.price, `${at}: harga`, 20);
        const digits = price.replace(/^(rp|idr)\s*/i, '');
        if (/^[\d.,\s]+$/.test(digits)) {                    // a number: written out the site's way, 300.000
          const n = digits.replace(/[^\d]/g, '');
          if (!n || n.length > 10) throw new Error(`${at}: harga tidak valid.`);
          price = String(Number(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
        }
        const items = (Array.isArray(c?.items) ? c.items : []).map(x => line(x, `${at}: isi paket`, 60, { need: false })).filter(Boolean);
        if (!items.length) throw new Error(`${at}: isi paket wajib diisi.`);
        if (items.length > f.maxItems) throw new Error(`${at}: maksimal ${f.maxItems} poin isi paket.`);
        return {
          kind: line(c?.kind, `${at}: label kecil`, 30),
          name: line(c?.name, `${at}: nama paket`, 24),
          price,
          valid: line(c?.valid, `${at}: masa berlaku`, 50),
          items,
          cta: line(c?.cta, `${at}: label tombol`, 24, { need: false }),
          msg: line(c?.msg, `${at}: pesan WhatsApp`, 300, { need: false }),
          credits: count(c?.credits, `${at}: jumlah sesi`, 100),
          days: count(c?.days, `${at}: masa berlaku (hari)`, 365),
        };
      }),
    });
  }
  return out;
}

// You: the photos of the Instagram wheel (1 or more; the wheel always has 12 slices — fewer photos repeat to fill
// it, more take turns: you-more.js swaps them in on the hidden side of the wheel). 500 is only a safety cap.
function cleanGallery(f, value) {
  if (!Array.isArray(value)) throw new Error('Daftar foto tidak valid.');
  if (value.length < f.min) throw new Error('Sisakan minimal satu foto.');
  if (value.length > f.max) throw new Error(`Maksimal ${f.max} foto.`);
  const own = new Set(f.def.map(p => p.src));
  return value.map((p, i) => {
    const at = `Foto ${i + 1}`;
    const src = typeof p?.src === 'string' ? p.src : '';
    if (!(own.has(src) || MEDIA_URL.test(src))) throw new Error(`${at}: foto tidak valid.`);
    const cap = typeof p?.cap === 'string' ? oneLine(p.cap).replace(/[<>]/g, '') : '';
    if (cap.length > 60) throw new Error(`${at}: keterangan terlalu panjang (maks 60 karakter).`);
    let link = typeof p?.link === 'string' ? p.link.trim() : '';
    if (link) {
      if (!/^https?:\/\//i.test(link)) link = `https://${link}`;
      let u; try { u = new URL(link); } catch { throw new Error(`${at}: link tidak valid.`); }
      if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || u.href.length > 300) throw new Error(`${at}: link tidak valid.`);
      link = u.href;
    }
    const alt = typeof p?.alt === 'string' ? oneLine(p.alt).replace(/[<>]/g, '').slice(0, 120) : '';
    return { src, link, cap, alt };
  });
}

export const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- the site Worker: swap the saved values into a page as it streams out
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// the new-member registration form (Google Form): the words "registration form" in an FAQ answer link to it
export const REG_FORM = 'https://forms.gle/7Jee6quN4zXheSEr9';
const regLink = h => h.replace(/registration form/i, m => `<a class="reg-link" href="${REG_FORM}" target="_blank" rel="noopener">${m}</a>`);
const paras = a => a.split(/\n\s*\n/).map(p => `<p>${regLink(esc(p.replace(/\s*\n\s*/g, ' ')))}</p>`).join('');
const no = i => String(i + 1).padStart(2, '0');

function faqDesktop(items) {
  return '<span class="faq__rule faq__rule--top" aria-hidden="true"></span>' + items.map((it, i) => {
    const open = i === 0;
    return `<div class="faq__item${open ? ' is-open' : ''}" data-fq-item>`
      + `<h3 class="faq__h"><button class="faq__q" type="button" id="faq-q${i + 1}" aria-expanded="${open}" aria-controls="faq-a${i + 1}" data-cursor-hover>`
      + `<span class="faq__no">${no(i)}</span><span class="faq__text">${esc(it.q)}</span>`
      + '<span class="faq__toggle" aria-hidden="true"><span class="faq__toggle-fill"></span><i></i><i></i></span></button></h3>'
      + `<div class="faq__a" id="faq-a${i + 1}" role="region" aria-labelledby="faq-q${i + 1}"${open ? '' : ' hidden'}>${paras(it.a)}</div>`
      + '<span class="faq__rule" aria-hidden="true"></span></div>';
  }).join('')
    + '<p class="faq__policy"><button type="button" class="policy-link" data-pd-policy aria-haspopup="dialog">Read all booking policies</button></p>';
}

function faqPhone(items) {
  return items.map((it, i) => {
    const open = i === 0;
    return `<div class="m-faq__item${open ? ' is-open' : ''}">`
      + `<h3><button class="m-faq__q" type="button" aria-expanded="${open}" aria-controls="mfa${i + 1}" id="mfq${i + 1}">`
      + `<span class="m-faq__no">${no(i)}</span><span class="m-faq__text">${esc(it.q)}</span><span class="m-faq__toggle" aria-hidden="true"><i></i><i></i></span></button></h3>`
      + `<div class="m-faq__a" id="mfa${i + 1}" role="region" aria-labelledby="mfq${i + 1}"${open ? '' : ' hidden'}>${paras(it.a)}</div></div>`;
  }).join('');
}

function handler(how, vals, { mediaOrigin = '' } = {}) {
  const [v] = vals;
  switch (how) {
    case 'text': return { element(el) { el.setInnerContent(v); } };
    case 'roll': return { element(el) { el.setAttribute('data-text', v); el.setInnerContent(v); } };
    case 'img': {
      const src = v.startsWith('/api/') ? mediaOrigin + v : v;
      return { element(el) { el.setAttribute('src', src); el.removeAttribute('srcset'); el.removeAttribute('sizes'); } };
    }
    case 'br': return { element(el) { el.setInnerContent(vals.map(esc).join('<br>'), { html: true }); } };
    case 'space': return { element(el) { el.setInnerContent(vals.join(' ')); } };
    case 'faq-d': return { element(el) { el.setInnerContent(faqDesktop(v), { html: true }); } };
    case 'faq-m': return { element(el) { el.setInnerContent(faqPhone(v), { html: true }); } };
    case 'href': return { element(el) { el.setAttribute('href', v); } };
    case 'wheel': {
      // 12 slices: the first photos in order, repeated to fill the wheel if fewer; the repeats are hidden from screen readers
      const ph = v, li = [];
      for (let k = 0; k < 12; k++) {
        const p = ph[k % ph.length], dup = k >= ph.length;
        const src = p.src.startsWith('/api/') ? mediaOrigin + p.src : p.src;
        li.push(`<li class="yw__wedge" style="--k:${k}"${dup ? ' aria-hidden="true"' : ''}><a href="${esc(p.link || IG)}" target="_blank" rel="noopener" data-cursor="label" data-cursor-label="View"${dup ? ' tabindex="-1"' : ''}>`
          + `<img class="yw__img" src="${esc(src)}" alt="${dup ? '' : esc(p.alt || p.cap || 'A moment at Poised')}" loading="lazy" decoding="async"><span class="yw__scrim" aria-hidden="true"></span>${p.cap ? `<span class="yw__cap">${esc(p.cap)}</span>` : ''}</a></li>`);
      }
      // more than 12: the whole list for you-more.js, which swaps photos in on the hidden side as the wheel turns
      const more = ph.length > 12 ? `<script type="application/json" data-yw-more>${JSON.stringify(ph.map(p => ({
        src: p.src.startsWith('/api/') ? mediaOrigin + p.src : p.src, link: p.link || IG, cap: p.cap, alt: p.alt || p.cap || 'A moment at Poised',
      }))).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}</script>` : '';
      return { element(el) { el.setInnerContent(li.join(''), { html: true }); if (more) el.after(more, { html: true }); } };
    }
    case 'pricing': {
      // read by pricing-data.js, which loads at the end of <body>
      const tag = `<script>window.PoisedPricing=${JSON.stringify(toTabs(v)).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')};</script>`;
      return { element(el) { el.append(tag, { html: true }); } };
    }
    default: return null;
  }
}

// The rules for one page given the saved values: only targets with at least one changed key.
export function rulesFor(page, saved, opts) {
  const rules = [];
  for (const s of SECTIONS) for (const [p, sel, how, keys] of s.targets) {
    if (p !== page || !keys.some(k => k in saved)) continue;
    const vals = keys.map(k => (k in saved ? saved[k] : FIELDS[k].def));
    const h = handler(how, vals, opts);
    if (h) rules.push([sel, h]);
  }
  return rules;
}

// response: the page as served from static assets. Returns it untouched when nothing on this page was changed.
export function applyContent(response, page, saved, opts) {
  const rules = rulesFor(page, saved, opts);
  if (!rules.length) return response;
  const rw = new HTMLRewriter();
  for (const [sel, h] of rules) rw.on(sel, h);
  return rw.transform(response);
}
