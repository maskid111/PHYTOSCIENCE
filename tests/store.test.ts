import test from 'node:test';
import assert from 'node:assert/strict';
import { packages, products, packagesWith, saving, problems, blocked, naira, contentsText, type Package } from '../src/data/catalogue.ts';
import { priceCart, pickList, orderMessage, waLink, nigerianPhone, orderRef } from '../src/lib/order.ts';
import { store } from '../src/config.ts';
import { states } from '../src/lib/states.ts';

const buyer = { name: 'Ada Obi', phone: '0803 123 4567', email: '', state: 'Lagos', lga: 'Eti-Osa', town: 'Lekki', street: '4 Admiralty Way', landmark: '', note: '', offers: false };

const items = (k: Package) => Object.values(k.contents).reduce((a, b) => a + b, 0);

// Prices, products and packages are edited in the admin panel, so tests check rules, never today's figures.
test('the saved catalogue has no mistakes', () => assert.deepEqual(problems(), []));

test('mistakes made in the admin panel are caught', () => {
  const b = packages[0];
  const bad = (k: Partial<Package>) => problems(products, [{ ...b, ...k }]).join(' ');
  assert.match(bad({ price: 0 }), /needs a price/);
  assert.match(bad({ contents: {} }), /is empty/);
  assert.match(bad({ contents: { gone: 1 } }), /not in the product list/);
  assert.match(bad({ tier: 'gone' }), /no longer exists/);
  assert.match(problems([...products, products[0]]).join(), /Two products/);
  assert.match(problems(products, [b, b]).join(), /Two packages/);
  assert.match(problems([{ ...products[0], id: 'Has Space' }]).join(), /web address/);
});

test('filters return exactly the packages that qualify', () => {
  for (const p of products) assert.deepEqual(packagesWith([p.id]), packages.filter((k) => k.contents[p.id] > 0));
  const cap = packages[0].price;
  assert.ok(packagesWith([], cap).length > 0 && packagesWith([], cap).every((k) => k.price <= cap));
});

test('savings compare with single prices and flag unpriced items', () => {
  for (const k of packages) {
    const inside = products.filter((p) => k.contents[p.id]);
    assert.equal(saving(k).amount, inside.reduce((n, p) => n + (p.price ?? 0) * k.contents[p.id], 0) - k.price);
    assert.equal(saving(k).partial, inside.some((p) => p.price === null));
  }
});

test('cart totals and the packing list add up', () => {
  const [a, b] = packages;
  const cart = priceCart([{ id: a.id, qty: 2 }, { id: b.id, qty: 1 }]);
  assert.equal(cart.subtotal, a.price * 2 + b.price);
  assert.equal(pickList(cart.ok).reduce((n, x) => n + x.qty, 0), items(a) * 2 + items(b));
});

test('unpriced, sold out, expired and unknown lines are never charged', () => {
  assert.equal(blocked({ ...products[0], price: null }), 'Price on request');
  const g2 = { ...packages[0], promoEnds: '2027-01-31' };
  assert.equal(blocked(g2, new Date('2027-01-31T20:00:00Z')), null);
  assert.equal(blocked(g2, new Date('2027-02-01T00:00:00Z')), 'Promo ended');
  assert.equal(blocked({ ...packages[0], stock: 'out' }), 'Out of stock');
  assert.equal(priceCart([{ id: 'nope', qty: 3 }]).subtotal, 0);
});

test('the WhatsApp message carries the whole order and survives encoding', () => {
  const k = packages[0];
  const p = products.find((x) => x.price)!;
  const text = orderMessage('PSC-1', [{ id: k.id, qty: 2 }, { id: p.id, qty: 1 }], { ...buyer, landmark: 'Near *the*\nmall' });
  for (const w of ['PSC-1', `*${k.name}* x 2: ${naira(k.price * 2)}`, contentsText(k), p.name, naira(k.price * 2 + p.price!), 'Ada Obi', '+2348031234567', '4 Admiralty Way', 'Lekki, Eti-Osa LGA', 'Lagos', 'Landmark: Near the mall', 'To pack: '])
    assert.ok(text.includes(w), w);
  const url = new URL(waLink(text));
  assert.equal(url.pathname, `/${store.whatsapp}`);
  assert.equal(url.searchParams.get('text'), text);
  assert.ok(!text.includes('send me offers'));
});

test('Nigerian phone numbers', () => {
  for (const n of ['08031234567', '+234 803 123 4567', '2348031234567', '8031234567', '+23408031234567']) assert.equal(nigerianPhone(n), '+2348031234567', n);
  for (const n of ['', '0803123456', '+447700900123', '01234567890']) assert.equal(nigerianPhone(n), null, n);
});

test('small things', () => {
  assert.equal(states.length, 37);
  assert.equal(naira(4014100), '₦4,014,100');
  assert.match(store.whatsapp, /^234\d{10}$/);
  assert.match(orderRef(new Date('2026-12-24T10:00:00Z')), /^PSC-261224-[A-Z0-9]{4}$/);
});
