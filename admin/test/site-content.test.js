// The Konten defaults must be the site's own text: if a page's copy changes in prototypes/home-v1, this test fails until
// admin/src/site-content.js is updated to match (otherwise the dashboard would show stale text as "current").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SECTIONS, FIELDS, PAGE_FILES, pageOf, cleanValue, rulesFor } from '../src/site-content.js';

const SITE = new URL('../../prototypes/home-v1/', import.meta.url);
const text = file => readFileSync(new URL(file, SITE), 'utf8')
  .replace(/<span class="nb">([^<]*)<\/span>/g, '$1').replace(/<a class="reg-link"[^>]*>([^<]*)<\/a>/g, '$1').replace(/<br>/g, ' ').replace(/&amp;/g, '&');

test('every default is on the pages it is used on', () => {
  for (const s of SECTIONS) for (const [page, , , keys] of s.targets) {
    const html = text(PAGE_FILES[page]);
    for (const k of keys) {
      const def = FIELDS[k].def;
      if (FIELDS[k].type === 'packages') {                  // the tickets: every word of them is in pricing-data.js
        const js = readFileSync(new URL('pricing-data.js', SITE), 'utf8').replace(/\\'/g, "'");
        for (const t of def.tabs) for (const p of [t.note, ...t.items.flatMap(c => [c.kind, c.name, c.price, c.valid, ...c.items, c.cta, c.msg])])
          assert.ok(js.includes(p), `${k} → "${p}" not found in pricing-data.js`);
        continue;
      }
      const parts = FIELDS[k].type === 'gallery' ? def.flatMap(p => [p.src.replace(/^\//, ''), p.link, p.cap, p.alt].filter(Boolean))
        : Array.isArray(def) ? def.flatMap(it => [it.q, ...it.a.split(/\n\s*\n/)]) : [def.replace(/^\//, '')];
      for (const p of parts) assert.ok(html.includes(p), `${k} → "${p.slice(0, 50)}" not found in ${PAGE_FILES[page]}`);
    }
  }
});

test('page paths', () => {
  assert.equal(pageOf('/'), 'index');
  assert.equal(pageOf('/index.html'), 'index');
  assert.equal(pageOf('/m.html'), 'm');
  assert.equal(pageOf('/schedule'), 'schedule');
  assert.equal(pageOf('/m-contact.html'), 'm-contact');
  assert.equal(pageOf('/assets/x.webp'), null);
});

test('values are cleaned and checked', () => {
  assert.equal(cleanValue('hero.tagline', '  Move   well \n'), 'Move well');
  assert.throws(() => cleanValue('hero.tagline', ''), /wajib/);
  assert.throws(() => cleanValue('hero.cta', 'x'.repeat(25)), /terlalu panjang/);
  assert.throws(() => cleanValue('nope', 'x'), /tidak dikenal/);
  assert.equal(cleanValue('hero.photo.yoga', '/api/media/0123456789abcdef0123456789abcdef.webp'), '/api/media/0123456789abcdef0123456789abcdef.webp');
  assert.throws(() => cleanValue('hero.photo.yoga', 'https://evil.example/x.jpg'), /tidak valid/);
  assert.deepEqual(cleanValue('faq.items', [{ q: ' Q? ', a: 'A\n\n\n\nB' }]), [{ q: 'Q?', a: 'A\n\nB' }]);
  assert.throws(() => cleanValue('faq.items', []), /minimal/);
  assert.throws(() => cleanValue('faq.items', [{ q: 'Q', a: '' }]), /jawabannya/);
});

test('the button link and the pricing tickets', () => {
  assert.equal(cleanValue('you.link', 'tiktok.com/@poisedjakarta'), 'https://tiktok.com/@poisedjakarta');
  assert.equal(cleanValue('you.link', ''), FIELDS['you.link'].def);
  assert.throws(() => cleanValue('you.link', 'javascript:alert(1)'), /tidak valid/);
  const p = JSON.parse(JSON.stringify(FIELDS['pricing.packages'].def));
  const tab = id => p.tabs.find(t => t.id === id);
  tab('regular').items[0].price = 'Rp 325000';
  tab('regular').items[0].name = '<b>1 class</b>';
  const v = cleanValue('pricing.packages', p);
  assert.equal(v.tabs[0].items[0].price, '325.000');
  assert.equal(v.tabs[0].items[0].name, 'b1 class/b');
  assert.equal(v.tabs.find(t => t.id === 'scbd').items[0].price, '10% off');
  assert.deepEqual(cleanValue('pricing.packages', FIELDS['pricing.packages'].def), FIELDS['pricing.packages'].def);
  // a new category, and a value saved before categories could change
  const more = { tabs: [...v.tabs, { id: 'private', label: 'Private', note: 'One to one.', items: [v.tabs[0].items[0]] }] };
  assert.equal(cleanValue('pricing.packages', more).tabs.length, 5);
  assert.throws(() => cleanValue('pricing.packages', { tabs: [...more.tabs, { ...more.tabs[4], id: 'private-2' }] }), /dua kategori/);
  const keyed = Object.fromEntries(v.tabs.map(({ id, label, ...t }) => [id, t]));
  assert.deepEqual(cleanValue('pricing.packages', keyed), v);
  tab('express').items = [];
  assert.throws(() => cleanValue('pricing.packages', p), /minimal satu paket/);
  // You: photos
  const ph = FIELDS['you.photos'].def;
  assert.deepEqual(cleanValue('you.photos', ph), ph);
  assert.throws(() => cleanValue('you.photos', []), /minimal satu/);
  assert.throws(() => cleanValue('you.photos', [{ src: 'https://evil.example/x.jpg' }]), /tidak valid/);
  assert.equal(cleanValue('you.photos', [{ src: '/api/media/0123456789abcdef0123456789abcdef.webp', link: 'instagram.com/p/x' }])[0].link, 'https://instagram.com/p/x');
  const many = Array.from({ length: 30 }, (_, i) => ({ src: `/api/media/${String(i).padStart(32, '0')}.webp` }));
  assert.equal(cleanValue('you.photos', many).length, 30);         // more than the 12 slices: they take turns
  assert.equal(rulesFor('m', { 'pricing.packages': v }).length, 1);
});

test('only pages with a changed value get rules', () => {
  assert.equal(rulesFor('index', {}).length, 0);
  assert.equal(rulesFor('index', { 'hero.tagline': 'X' }).length, 1);
  assert.equal(rulesFor('m', { 'studio.title1': 'X' }).length, 1);          // phone title = both lines joined
  assert.equal(rulesFor('contact', { 'hero.tagline': 'X' }).length, 0);
});

test('wheel label stays short', async () => {
  const { wheelLabel } = await import('../src/catalog.js');
  const B = n => ({ name: n, category: 'Barre' }), M = n => ({ name: n, category: 'Movements' });
  assert.equal(wheelLabel([B('Poised Barre'), B('Barreless'), B('Sculpt'), M('Toning by Poised')]), 'Barre · Toning by Poised');
  assert.equal(wheelLabel([B('Barreless'), B('Barre-bells')]), 'Barreless · Barre-bells');
  assert.equal(wheelLabel([]), '');
});

test('settings are cleaned and the site defaults are on the pages', async () => {
  const { cleanSetting, cleanAdmins, waDisplay, changedSettings, settingsRules, SITE_WA, SITE_IG, SITE_MAPS, SETTING } = await import('../src/site-settings.js');
  assert.equal(cleanSetting('whatsapp', '+62 813 8854 545'), '628138854545');
  assert.equal(cleanSetting('whatsapp', '0813-1234-5678'), '6281312345678');
  assert.throws(() => cleanSetting('whatsapp', '12'), /tidak valid/);
  assert.equal(waDisplay('628138854545'), '+62 813 8854 545');
  assert.equal(cleanSetting('instagram', '@Poised.Jkt'), 'Poised.Jkt');
  assert.equal(cleanSetting('instagram', 'https://www.instagram.com/poisedjakarta/'), 'poisedjakarta');
  assert.equal(cleanSetting('email', ''), '');
  assert.throws(() => cleanSetting('email', 'nope'), /tidak valid/);
  assert.throws(() => cleanSetting('maps_url', 'http://x'), /https/);
  assert.equal(cleanSetting('address', ' A  1 \n\n B '), 'A 1\nB');
  assert.throws(() => cleanSetting('announcement', { on: true, text: ' ' }), /isi pengumuman/);
  assert.deepEqual(cleanAdmins(['A@x.com', 'a@x.com'], 'a@x.com'), ['a@x.com']);
  assert.throws(() => cleanAdmins(['b@y.co'], 'a@x.com'), /sedang kamu pakai/);
  assert.deepEqual(changedSettings({ whatsapp: SITE_WA, instagram: SITE_IG, address: SETTING.address.def, admin_emails: ['x'] }), {});
  assert.equal(settingsRules({}).rules.length, 0);
  const home = text('index.html'), contact = text('contact.html');
  assert.ok(home.includes(`wa.me/${SITE_WA}`) && home.includes(`instagram.com/${SITE_IG}/`) && home.includes(SITE_MAPS));
  assert.ok(home.includes(SETTING.address.def.split('\n').join(' ')), 'footer address');
  assert.ok(contact.includes(waDisplay(SITE_WA)) && home.includes('Opening hours — check WhatsApp for updates'));
});

test('paket: what is left, until when, and what it can pay for', async () => {
  const { waKey, shape, cannotUse } = await import('../src/packages.js');
  assert.equal(waKey('0812-3456-789'), '628123456789');
  assert.equal(waKey('+62 812 3456 789'), '628123456789');
  assert.equal(waKey('8123456789'), '628123456789');
  const row = { id: 1, credits: 5, valid_days: 35, status: 'active', expires_on: null, cleared_used: 0, cleared_first: null, kind: 'regular' };
  const use = (date, o = {}) => ({ date, status: 'lunas', credit_back: 0, ...o });
  const fresh = shape(row, [], '2026-12-15');
  assert.equal(fresh.state, 'belum'); assert.equal(fresh.expires, null); assert.equal(fresh.left, 5);
  const p = shape(row, [use('2026-12-16'), use('2026-12-18', { attended: 'tidak' }), use('2026-12-20', { credit_back: 1 }), use('2026-12-21', { status: 'batal' })], '2026-12-15');
  assert.equal(p.used, 2);                                    // the no-show counts, the returned credit and Batal do not
  assert.equal(p.first, '2026-12-16'); assert.equal(p.expires, '2027-01-19'); assert.equal(p.state, 'aktif');
  assert.equal(cannotUse(p, { date: '2027-01-19', category: 'Barre' }), null);
  assert.match(cannotUse(p, { date: '2027-01-20', category: 'Barre' }), /lewat masa berlaku/);
  assert.match(cannotUse({ ...p, kind: 'express' }, { date: '2026-12-22', category: 'Barre' }), /Express/);
  assert.equal(cannotUse({ ...p, kind: 'express' }, { date: '2026-12-22', category: 'Express' }), null);
  const full = shape({ ...row, credits: 2 }, [use('2026-12-16'), use('2026-12-17')], '2026-12-15');
  assert.equal(full.state, 'habis'); assert.match(cannotUse(full, { date: '2026-12-18', category: 'Barre' }), /habis/);
  assert.equal(shape(row, [use('2026-10-01')], '2026-12-15').state, 'kedaluwarsa');
  assert.equal(shape({ ...row, cleared_used: 3, cleared_first: '2026-12-01' }, [use('2026-12-16')], '2026-12-15').used, 4);
});
