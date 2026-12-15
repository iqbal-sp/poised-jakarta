/* Poised — pricing data, shared by the desktop (pricing.js) and the phone/tablet page (m.js).
   Source: the studio's own price cards (2026-12-08): "Your first move at Poised", "Regular Class Credits",
   "Express Classes Credits" and the SCBD perk. Wording kept to those cards; prices written out in IDR
   (300k -> 300.000, 1.325k -> 1.325.000). Later: edited from the admin dashboard.
   Each ticket: kind (small label), name, cur ('IDR' or '' for a non-price ticket), price, valid, items,
   and optionally cta (button label) and msg (the prefilled WhatsApp message). */
window.POISED_PRICING = {
  order: ['regular', 'express', 'first', 'scbd'],
  tabs: { regular: 'Regular', express: 'Express', first: 'First Timer', scbd: 'SCBD Perks' },
  notes: {
    regular: 'Valid for use across all Regular and Express Classes.',
    express: 'Valid for Express Classes only.',
    first: 'We all start somewhere. At the Barre, at Pilates, at Yoga… Come and move with us.',
    scbd: 'Good things happen close to home. A little perk for our SCBD community. Move well. Feel good. Stay close.',
  },
  sets: {
    regular: [
      { kind: 'Regular Class Credits', name: '1 class', cur: 'IDR', price: '300.000', valid: 'Valid once used, or within 8 days', items: ['All Regular and Express Classes', 'Book via WhatsApp'] },
      { kind: 'Regular Class Credits', name: '3 classes', cur: 'IDR', price: '850.000', valid: 'Valid for 3 weeks', items: ['All Regular and Express Classes', 'Book via WhatsApp'] },
      { kind: 'Regular Class Credits', name: '5 classes', cur: 'IDR', price: '1.325.000', valid: 'Valid for 5 weeks', items: ['All Regular and Express Classes', 'Book via WhatsApp'] },
      { kind: 'Regular Class Credits', name: '10 classes', cur: 'IDR', price: '2.500.000', valid: 'Valid for 8 weeks', items: ['All Regular and Express Classes', 'Book via WhatsApp'] },
    ],
    express: [
      { kind: 'Express Classes Credits', name: '5 classes', cur: 'IDR', price: '1.250.000', valid: 'Valid for 3 weeks', items: ['Express Classes only', 'Book via WhatsApp'] },
      { kind: 'Express Classes Credits', name: '10 classes', cur: 'IDR', price: '2.300.000', valid: 'Valid for 5 weeks', items: ['Express Classes only', 'Book via WhatsApp'] },
    ],
    first: [
      { kind: 'First-timer package', name: '3 classes', cur: 'IDR', price: '575.000', valid: 'Valid for 2 weeks', items: ['First-time clients only', 'One-time purchase per person'] },
    ],
    scbd: [
      { kind: 'SCBD community', name: 'SCBD Perks', cur: '', price: '10% off', valid: 'Regular Class Credits',
        items: ['SCBD residents and employees only', 'Proof of residence or employment', 'Valid for Regular Class Credits'],
        cta: 'Ask via WhatsApp', msg: "Hi Poised! I'd like to use the SCBD perk (10% off Regular Class Credits)." },
    ],
  },
};
// menu Konten › Pricing in the dashboard: the site Worker puts the saved tickets in window.PoisedPricing (<head>)
if (window.PoisedPricing) {
  const P = window.POISED_PRICING, D = window.PoisedPricing;
  const amount = p => /^\d{1,3}(\.\d{3})*$/.test(p);
  P.order.forEach(id => {
    const t = D[id];
    if (!t || !Array.isArray(t.items) || !t.items.length) return;
    P.notes[id] = t.note || P.notes[id];
    P.sets[id] = t.items.slice(0, 4).map(c => ({ ...c, cur: amount(c.price) ? 'IDR' : '', items: c.items || [] }));
  });
}
// helpers both pages use
window.POISED_PRICING.esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
window.POISED_PRICING.no = i => `No. ${String(i + 1).padStart(2, '0')}`;
window.POISED_PRICING.wa = c => `https://wa.me/${(window.PoisedSettings && window.PoisedSettings.wa) || '628138854545'}?text=${encodeURIComponent(c.msg || `Hi Poised! I'd like to buy: ${c.kind} · ${c.name}.`)}`;
