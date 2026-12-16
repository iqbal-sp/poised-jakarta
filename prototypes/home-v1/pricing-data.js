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
// { tabs: [{ id, label, note, items }] } — the admin can add, rename and remove categories, so the tab buttons of the
// page (desktop and phone) are made again from it before pricing.js / m.js read them.
if (window.PoisedPricing) {
  const P = window.POISED_PRICING, D = window.PoisedPricing;
  const amount = p => /^\d{1,3}(\.\d{3})*$/.test(p);
  const tabs = Array.isArray(D.tabs) ? D.tabs.filter(t => t && t.id && Array.isArray(t.items) && t.items.length) : [];
  if (tabs.length) {
    P.order = tabs.map(t => t.id);
    P.tabs = Object.fromEntries(tabs.map(t => [t.id, t.label]));
    P.notes = Object.fromEntries(tabs.map(t => [t.id, t.note || '']));
    P.sets = Object.fromEntries(tabs.map(t => [t.id, t.items.slice(0, 4).map(c => ({ ...c, cur: amount(c.price) ? 'IDR' : '', items: c.items || [] }))]));
    document.querySelectorAll('[data-pr-tab]').forEach((b, i, all) => {
      if (i) return;
      const box = b.parentElement, cls = b.className;
      all.forEach(x => x.remove());
      P.order.forEach((id, k) => {
        const t = document.createElement('button');
        t.className = cls; t.type = 'button'; t.setAttribute('role', 'tab');
        t.setAttribute('aria-selected', String(k === 0)); t.dataset.prTab = id; t.textContent = P.tabs[id];
        box.append(t);
      });
      // more tabs than fit (phones): the row scrolls, its edge fades, and a chosen tab comes into view
      if (box.scrollWidth > box.clientWidth + 1) box.classList.add('is-scroll');
      const edge = () => box.classList.toggle('is-end', box.scrollLeft + box.clientWidth >= box.scrollWidth - 2);
      box.addEventListener('scroll', edge, { passive: true });
      box.addEventListener('click', e => { const t = e.target.closest('[data-pr-tab]'); if (t && box.classList.contains('is-scroll')) t.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
    });
  }
}
// helpers both pages use
window.POISED_PRICING.esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
window.POISED_PRICING.no = i => `No. ${String(i + 1).padStart(2, '0')}`;
window.POISED_PRICING.wa = c => `https://wa.me/${(window.PoisedSettings && window.PoisedSettings.wa) || '628138854545'}?text=${encodeURIComponent(c.msg || `Hi Poised! I'd like to buy: ${c.kind} · ${c.name}.`)}`;
