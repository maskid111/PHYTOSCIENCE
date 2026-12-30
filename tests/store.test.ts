import test from 'node:test';
import assert from 'node:assert/strict';
import { packages, products, packagesWith, saving, blocked, naira, contentsText, findItem, forBrowser, setCatalogue, type Package } from '../src/data/catalogue.ts';
import { apply, defaults, fromRows, type Row } from '../src/data/content.ts';
import { words, line, described } from '../src/lib/words.ts';
import { srcFor, srcset } from '../src/lib/pictures.ts';
import { priceCart, pickList, orderMessage, waLink, nigerianPhone, orderRef } from '../src/lib/order.ts';
import { store } from '../src/config.ts';
import { states } from '../src/lib/states.ts';

const buyer = { name: 'Ada Obi', phone: '0803 123 4567', email: '', state: 'Lagos', lga: 'Eti-Osa', town: 'Lekki', street: '4 Admiralty Way', landmark: '', note: '', offers: false };

const items = (k: Package) => Object.values(k.contents).reduce((a, b) => a + b, 0);

// Prices, products and packages are edited in the admin panel, so tests check rules, never today's figures.
const asRows = (): Row[] => [
  ...(['products', 'packages', 'levels', 'faqs'] as const).flatMap((collection) => (defaults[collection] as { id: string }[]).map((data) => ({ collection, id: data.id, visible: true, data }))),
  ...Object.entries(defaults.pages).map(([id, data]) => ({ collection: 'pages', id, visible: true, data })),
  { collection: 'settings', id: 'home', visible: true, data: defaults.home }, { collection: 'settings', id: 'store', visible: true, data: defaults.store },
];

test('the starting content is complete', () => {
  assert.equal(products.length, defaults.products.length);
  assert.equal(packages.length, defaults.packages.length);
  for (const p of products) assert.ok(p.image && p.gallery.length, p.id);
});

test('content from the database shows exactly the same shop', () => {
  const before = JSON.stringify([products, packages]);
  apply(fromRows(asRows()));
  assert.equal(JSON.stringify([products, packages]), before);
  assert.equal(fromRows([]), defaults, 'an empty database shows the starting content');
  setCatalogue(forBrowser(defaults));
  assert.deepEqual(packages.map((p) => [p.name, p.price, contentsText(p)]), JSON.parse(before)[1].map((p: Package) => [p.name, p.price, contentsText(p)]), 'the browser copy has the same prices');
  apply(defaults);
});

test('half-finished or broken entries never reach the shop', () => {
  const rows = asRows();
  const edit = (id: string, change: object) => rows.map((r) => (r.id === id ? { ...r, data: { ...r.data, ...change } } : r));
  const k = packages[0];
  for (const bad of [{ price: 0 }, { price: null }, { contents: [] }, { contents: null }, { tier: 'gone' }, { code: null }]) {
    apply(fromRows(edit(k.id, bad)));
    assert.equal(findItem(k.id), undefined, JSON.stringify(bad));
  }
  apply(fromRows([...rows, { collection: 'products', id: 'new-one', visible: true, data: { name: '<b>New"' } }]));
  assert.equal(findItem('new-one')?.name, 'bNew');
  assert.equal(blocked(findItem('new-one')!), 'Price on request');
  apply(fromRows([{ collection: 'products', id: 'only', visible: true, data: { name: 'Only' } }]));
  assert.equal(packages.length, 0);
  apply(defaults);
});

test('a hidden product cannot be bought alone but packages still list it', () => {
  const p = products[0];
  const k = packages.find((x) => x.contents[p.id])!;
  const listed = contentsText(k);
  apply(fromRows(asRows().map((r) => (r.id === p.id ? { ...r, visible: false } : r))));
  assert.equal(findItem(p.id), undefined);
  assert.equal(contentsText(findItem(k.id) as Package), listed);
  assert.match(orderMessage('X', [{ id: k.id, qty: 1 }], buyer), new RegExp(`To pack:.*${p.name}`));
  apply(defaults);
});

test('typed text is safe to show', () => {
  assert.equal(words('Hi <script>\n\n- one\n- two'), '<p>Hi &lt;script&gt;</p><ul><li>one</li><li>two</li></ul>');
  assert.equal(line('See [help](/help/)'), 'See <a href="/help/">help</a>');
  for (const bad of ['[x](javascript:alert(1))', '[x](//evil.example)', '[x](/a"onclick=1)']) assert.ok(!/<a [^>]*(javascript|"\/\/|" ?onclick)/.test(line(bad)), bad);
});

test('pictures use only sizes that exist', () => {
  const p = { url: '/x', ext: 'webp', w: 600, h: 300, a: '#000000', b: '#000000' } as const;
  assert.equal(srcset(p), '/x-240.webp 240w, /x-480.webp 480w, /x-600.webp 600w');
  assert.equal(srcFor(p, 2000), '/x-600.webp');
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

test('every product and package has its long description, also when saved before those existed', () => {
  const old = asRows().map((r) => { const { about, ...data } = r.data; return { ...r, data }; });
  apply(fromRows(old));
  for (const i of [...products, ...packages]) { assert.ok(i.about.intro.length > 60, i.id); assert.ok(i.about.sections.length >= 3, i.id); }
  apply(fromRows(old.map((r) => (r.id === 'iiq-plus' ? { ...r, data: { ...r.data, about: { intro: '', sections: [] } } } : r))));
  assert.equal(products.find((p) => p.id === 'iiq-plus')!.about.intro, '', 'emptied in the panel stays empty');
  assert.equal(described('Key parts:\n\n- Apple: <b>good</b>\n- plain'), '<h3>Key parts</h3><ul><li><b>Apple:</b> &lt;b&gt;good&lt;/b&gt;</li><li>plain</li></ul>');
  apply(defaults);
});
