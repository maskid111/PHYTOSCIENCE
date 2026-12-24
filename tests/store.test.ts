import test from 'node:test';
import assert from 'node:assert/strict';
import { packages, products, findPackage, packagesWith, saving, blocked, unitsIn, naira, contentsText } from '../src/data/catalogue.ts';
import { priceCart, pickList, orderMessage, waLink, nigerianPhone, orderRef } from '../src/lib/order.ts';
import { states } from '../src/lib/states.ts';

const P = (c: string) => findPackage(c)!;
const buyer = { name: 'Ada Obi', phone: '0803 123 4567', email: '', state: 'Lagos', lga: 'Eti-Osa', town: 'Lekki', street: '4 Admiralty Way', landmark: '', note: '', offers: false };

test('catalogue matches the price register in the brief', () => {
  const register: [string, number, string][] = [
    ['B1', 159850, '2,0,1,0,0,0'], ['B2', 159850, '0,2,1,0,0,0'], ['S1', 288100, '1,4,1,0,0,0'], ['S2', 288100, '0,4,2,0,0,0'],
    ['G1', 1387600, '4,22,4,0,0,0'], ['G2', 1590100, '0,26,6,2,0,0'], ['G3', 1590100, '4,22,6,2,0,0'],
    ['J1', 2124100, '6,32,6,2,0,0'], ['J2', 2124100, '32,6,6,2,0,0'], ['P1', 3621100, '30,20,8,4,0,0'], ['P2', 4014100, '30,32,12,8,1,3'],
  ];
  assert.equal(packages.length, register.length);
  for (const [code, price, mix] of register) {
    assert.equal(P(code).price, price, code);
    assert.equal(products.map((p) => P(code).contents[p.code] ?? 0).join(), mix, code);
  }
});

test('product filters give the counts stated in the brief', () => {
  assert.deepEqual(['ds', 'cc', 'sf', 'iiq', 'h2o', 'mie'].map((c) => packagesWith([c as 'ds']).length), [8, 10, 11, 6, 1, 1]);
  assert.deepEqual(packagesWith([], 300000).map((p) => p.code), ['B1', 'B2', 'S1', 'S2']);
});

test('every package costs less than its items bought singly', () => {
  for (const p of packages) assert.ok(saving(p).amount > 0, p.code);
  assert.deepEqual(saving(P('B1')), { amount: 20150, partial: false });
  assert.equal(saving(P('P2')).partial, true);
});

test('S1 plus B2 totals 447,950 and packs nine', () => {
  const cart = priceCart([{ id: 'silver-s1', qty: 1 }, { id: 'bronze-b2', qty: 1 }]);
  assert.equal(cart.subtotal, 447950);
  assert.deepEqual(pickList(cart.ok).map((x) => [x.product.code, x.qty]), [['ds', 1], ['cc', 6], ['sf', 2]]);
});

test('one of each priced product totals 380,000', () => {
  assert.equal(priceCart(products.map((p) => ({ id: p.id, qty: 1 }))).subtotal, 380000);
});

test('unpriced, sold out, expired and unknown lines are never charged', () => {
  assert.equal(blocked(products.find((p) => p.code === 'h2o')!), 'Price on request');
  const g2 = { ...P('G2'), promoEnds: '2027-01-31' };
  assert.equal(blocked(g2, new Date('2027-01-31T20:00:00Z')), null);
  assert.equal(blocked(g2, new Date('2027-02-01T00:00:00Z')), 'Promo ended');
  assert.equal(blocked({ ...P('B1'), stock: 'out' }), 'Out of stock');
  assert.equal(priceCart([{ id: 'nope', qty: 3 }]).subtotal, 0);
});

test('the WhatsApp message carries the whole order and survives encoding', () => {
  const text = orderMessage('PSC-1', [{ id: 'silver-s1', qty: 2 }, { id: 'iiq-plus', qty: 1 }], { ...buyer, landmark: 'Near *the*\nmall' });
  for (const s of ['PSC-1', '*Silver S1* x 2: ₦576,200', contentsText(P('S1')), 'iiQ Plus', '₦676,200', 'Ada Obi', '+2348031234567', '4 Admiralty Way', 'Lekki, Eti-Osa LGA', 'Lagos', 'Landmark: Near the mall', '2 Double Stemcell, 8 Crystal Cell, 2 Snowphyll Forte, 1 iiQ Plus'])
    assert.ok(text.includes(s), s);
  const url = new URL(waLink(text));
  assert.equal(url.pathname, '/2347064810563');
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
  assert.equal(unitsIn(P('P2')), 86);
  assert.match(orderRef(new Date('2026-12-24T10:00:00Z')), /^PSC-261224-[A-Z0-9]{4}$/);
});
