// The admin panel from log in to a changed site, on a phone and a computer, with a stand-in for the database.
// npm run build, then npm run test:admin
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fakeSupabase, LOGIN } from './fake-supabase.mjs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright');
const base = 'http://localhost:4332';
const { db, server } = fakeSupabase(4597, { ready: false });
const site = spawn('node', ['dist/server/entry.mjs'], { env: { ...process.env, PORT: '4332', HOST: 'localhost', SUPABASE_URL: 'http://localhost:4597' }, stdio: 'ignore' });
for (let i = 0; i < 50 && !(await fetch(base).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const b = await chromium.launch();
const errors = [];
const shots = process.env.SHOTS;
async function open(width, height) {
  const c = await b.newContext({ viewport: { width, height }, hasTouch: width < 700, isMobile: width < 700, permissions: ['clipboard-write', 'clipboard-read'] });
  await c.route('https://*.supabase.co/**', async (r) => {
    const q = r.request(); const u = new URL(q.url());
    const answer = await fetch(`http://localhost:4597${u.pathname}${u.search}`, { method: q.method(), headers: await q.allHeaders().then((h) => Object.fromEntries(Object.entries(h).filter(([k]) => !k.startsWith(':') && !['host', 'content-length', 'connection', 'accept-encoding'].includes(k)))), body: ['GET', 'HEAD'].includes(q.method()) ? undefined : q.postDataBuffer() ?? undefined });
    await r.fulfill({ status: answer.status, headers: Object.fromEntries(answer.headers), body: Buffer.from(await answer.arrayBuffer()) });
  });
  const p = await c.newPage();
  p.setDefaultTimeout(6000);
  p.on('pageerror', (e) => errors.push(`${p.url()} ${e}`));
  return p;
}
const snap = (p, name) => shots && p.screenshot({ path: `${shots}/${name}.png` });
const text = async (path) => { await new Promise((r) => setTimeout(r, 2100)); return (await fetch(base + path)).text(); };
const box = (p, key) => p.locator(`[data-key="${key}"]`);
const visible = (html) => html.replace(/<script[\s\S]*?<\/script>/g, '');
const before = Object.fromEntries(await Promise.all(['/', '/shop/', '/packages/', '/how-to-use/', '/help/', '/terms/'].map(async (path) => [path, visible(await (await fetch(base + path)).text())])));
const save = async (p) => { await p.locator('.savebar .btn').click(); await p.locator('.toast:not(.bad)').waitFor(); await p.waitForFunction(() => !document.querySelector('.dirty')); };
let failed = false;
try {
  const p = await open(390, 844);
  await p.goto(base + '/admin/');
  await snap(p, 'a1-login');
  await p.fill('#email', LOGIN.email); await p.fill('#password', 'wrong'); await p.click('form .btn');
  await p.getByText('That email or password is not right.').waitFor();
  await p.fill('#password', LOGIN.password); await p.click('form .btn');
  // Before the script has been run, the panel explains what to do.
  await p.getByText('One last step').waitFor(); await snap(p, 'a2-setup');
  await p.getByText('Copy the setup code').click(); await p.getByText('Copied').waitFor();
  assert.equal(await p.evaluate(() => navigator.clipboard.readText()), readFileSync('supabase/setup.sql', 'utf8'));
  db.ready = true;
  await p.getByText('I have done it, continue').click();
  await p.getByRole('heading', { name: 'Products' }).waitFor();
  console.log('ok   log in and first set-up');

  // Everything that was on the site is now in the database, and the site looks the same.
  assert.equal(await p.locator('.cards li').count(), 6);
  for (const path of Object.keys(before)) assert.equal(visible(await text(path)), before[path], path);
  await snap(p, 'a3-products');
  await p.reload(); await p.locator('.cards li').first().waitFor();
  console.log('ok   existing content moved in, site unchanged, login kept after reload');

  await p.getByText('Double Stemcell').click();
  await box(p, 'name').fill('Double Stemcell Plus'); await box(p, 'price').fill('65000');
  assert.equal(await box(p, 'price').inputValue(), '65,000');
  await snap(p, 'a4-edit');
  // Leaving with unsaved changes asks first.
  await p.click('.back'); await p.getByText('Save your changes?').waitFor(); await snap(p, 'a5-ask'); await p.getByRole('button', { name: 'Keep editing' }).click();
  await p.locator('[data-key=gallery] input[type=file]').setInputFiles(['public/apple-touch-icon.png', 'public/share.jpg']);
  await p.waitForFunction(() => document.querySelectorAll('[data-key=gallery] li').length === 9 && !document.querySelector('.busy'), null, { timeout: 15000 });
  const n = await p.locator('[data-key=gallery] li').count();
  for (let i = n; i > 1; i--) await p.getByRole('button', { name: `Move photo ${i} earlier` }).click();
  await p.locator('[data-key=gallery]').scrollIntoViewIfNeeded(); await snap(p, 'a6-photos');
  await p.getByText('Full description', { exact: true }).click(); await box(p, 'about.intro').fill('A brand new opening line.'); assert.equal(await p.locator('[data-key="about.sections"] .item').count(), 3);
  await p.getByText('How to use', { exact: true }).click(); await p.getByRole('button', { name: 'Add a step' }).click(); await p.keyboard.type('Enjoy: Tell a friend.');
  await save(p);
  const page = await text('/products/double-stemcell/');
  for (const w of ['Double Stemcell Plus', '₦65,000', 'Tell a friend.', 'A brand new opening line.', 'Acai Berry Extract:', '/pictures/share-']) assert.ok(page.includes(w), w);
  assert.ok((await text('/')).includes('/pictures/share-'), 'the new first photo is on the home page');
  const file = [...db.files].find(([k]) => k.startsWith('share-') && k.endsWith('.webp'))[1];
  assert.equal(file.body.subarray(8, 12).toString(), 'WEBP', 'a real picture was stored');
  console.log('ok   edit an existing product: name, price, photos, directions');

  await p.click('.back'); await p.getByRole('link', { name: 'Add product' }).click();
  await p.locator('.savebar .btn').click(); await p.getByText('Fill in "Product name" first.').waitFor();
  await box(p, 'name').fill('Berry <Glow>'); await box(p, 'price').fill('12500'); await box(p, 'summary').fill('A new drink.');
  await p.locator('[data-key=image] input[type=file]').setInputFiles('public/icon-512.png'); await p.locator('[data-key=image] .shot').waitFor();
  await save(p);
  assert.ok((await text('/shop/')).includes('/products/berry-glow/')); assert.ok((await text('/products/berry-glow/')).includes('₦12,500'));
  const seen = await text('/products/berry-glow/'); const own = new URL(seen.match(/og:image" content="([^"]+)/)[1]); assert.ok(own.pathname === '/share/products/berry-glow.jpg');
  console.log('ok   add a new product');

  await p.goto(base + '/admin/#/packages/+new'); await p.reload();
  await box(p, 'tier').selectOption('gold'); await box(p, 'code').fill('g1'); await box(p, 'price').fill('99000');
  await p.locator('.savebar .btn').click(); await p.getByText('Fill in "Products and how many of each" first.').waitFor();
  await p.locator('[data-count=berry-glow]').fill('3'); await p.getByRole('button', { name: 'One more Crystal Cell' }).click(); await snap(p, 'a7-package');
  await p.locator('.savebar .btn').click(); await p.getByText('Another package already uses the code g1.').waitFor();
  await box(p, 'code').fill('G4'); await save(p);
  const pack = await text('/packages/gold-g4/');
  assert.match(pack, /3 packs in|3 packs/); assert.ok(pack.includes('₦99,000') && pack.includes('4 items inside'));
  // A product inside a package cannot be deleted by accident.
  await p.goto(base + '/admin/#/products/berry-glow'); await p.getByRole('button', { name: 'Delete this product' }).click(); await p.getByText('It is inside Gold G4.', { exact: false }).waitFor(); await p.getByRole('button', { name: 'OK' }).click();
  await p.goto(base + '/admin/#/packages/gold-g4'); await p.getByRole('button', { name: 'Delete this package' }).click(); await p.getByRole('button', { name: 'Delete', exact: true }).click(); await p.getByText('Gold G4 is deleted.').waitFor();
  assert.equal((await fetch(base + '/packages/gold-g4/')).status, 200, 'cached for a moment'); await text('/'); assert.equal((await fetch(base + '/packages/gold-g4/')).status, 404);
  await p.goto(base + '/admin/#/products/berry-glow'); await p.locator('.panel [role=switch]').click(); await save(p); assert.ok(!visible(await text('/shop/')).includes('berry-glow'));
  console.log('ok   packages: add, checks, delete; hide a product');

  // On a computer.
  const d = await open(1280, 860);
  await d.goto(base + '/admin/'); await d.fill('#email', LOGIN.email); await d.fill('#password', LOGIN.password); await d.click('form .btn');
  await d.locator('.cards li').first().waitFor(); await snap(d, 'b1-products');
  await d.getByRole('button', { name: 'Move Crystal Cell up' }).click(); await d.waitForTimeout(400);
  const shop = await text('/shop/'); assert.ok(shop.indexOf('/products/crystal-cell/') < shop.indexOf('/products/double-stemcell/'));
  await d.goto(base + '/admin/#/reviews/+new'); await box(d, 'name').fill('Test Person'); await box(d, 'text').fill('It arrived in two days.'); await box(d, 'product').getByLabel('iiQ Plus').check(); await box(d, 'product').getByLabel('Crystal Cell').check(); await box(d, 'product').getByLabel('Snowphyll Forte').check(); await box(d, 'product').getByLabel('Snowphyll Forte').uncheck(); await box(d, 'product').scrollIntoViewIfNeeded(); await snap(d, 'b2-review'); await save(d);
  { const key = [...db.rows.keys()].find((k) => k.startsWith('reviews/')); const row = db.rows.get(key); assert.deepEqual(row.data.product, ['crystal-cell', 'iiq-plus']);
    const words = (await text('/testimonials/')).replace(/<[^>]+>/g, ''); assert.match(words, /Bought Crystal Cell and iiQ Plus/);
    // Reviews saved when only one product could be chosen still work.
    row.data.product = 'iiq-plus'; assert.match((await text('/testimonials/')).replace(/<[^>]+>/g, ''), /Bought iiQ Plus/);
    await d.reload(); await box(d, 'product').getByLabel('iiQ Plus').waitFor(); assert.ok(await box(d, 'product').getByLabel('iiQ Plus').isChecked()); }
  assert.ok((await text('/')).includes('It arrived in two days.')); assert.ok((await text('/testimonials/')).includes('Test Person'));
  // A long review with a screenshot: shortened on the home page, opened by a tap.
  const long = 'Ordering was easy and the packs came well wrapped. '.repeat(12) + 'The very last words.';
  await d.goto(base + '/admin/#/reviews/+new'); await box(d, 'name').fill('Long Writer');
  await d.locator('.savebar .btn').click(); await d.getByText('Type their words or add a picture.').waitFor();
  assert.ok(await box(d, 'home').isChecked(), 'on the home page unless switched off');
  await box(d, 'text').fill(long); await d.locator('[data-key=shots] input[type=file]').setInputFiles([process.env.CHAT ?? 'public/share.jpg', 'public/share.jpg', 'public/share.jpg']); await d.waitForFunction(() => document.querySelectorAll('[data-key=shots] li').length === 3 && !document.querySelector('.busy')); await snap(d, 'b4-review'); await save(d);
  await text('/'); const h = await open(390, 844); await h.goto(base + '/'); const card = h.locator('.tcard', { hasText: 'Long Writer' }); await card.scrollIntoViewIfNeeded();
  assert.ok(await card.locator('.tstart').evaluate((p) => p.scrollHeight > p.clientHeight + 20), 'long review is shortened'); await h.waitForTimeout(300); await snap(h, 'c1-home');
  await card.getByRole('button').click(); await h.locator('.viewer').getByText('The very last words.').waitFor(); await h.waitForTimeout(500); await snap(h, 'c2-open'); await h.locator('.viewer [data-close]').click(); await h.locator('.viewer').waitFor({ state: 'hidden' });
  const sizes = await h.$$eval('.row-t .tcard', (c) => c.map((x) => x.offsetHeight)); assert.ok(sizes.length > 1 && new Set(sizes).size === 1 && sizes[0] < 480, `review cards ${sizes}`);
  assert.ok(await h.getByText('Tap to see pictures').isVisible());
  await card.locator('.tshots a').first().click(); assert.equal(await h.locator('.viewer-in img').count(), 3); await h.waitForTimeout(500); await snap(h, 'c3-chat'); await h.locator('.viewer [data-close]').click(); await h.locator('.viewer').waitFor({ state: 'hidden' });
  await h.goto(base + '/'); await h.click('.burger'); await h.locator('#menu').getByRole('link', { name: 'Reviews' }).click(); await h.waitForURL('**/testimonials/'); assert.ok(await h.locator('.tcard', { hasText: 'Long Writer' }).isVisible()); assert.ok(await h.evaluate(() => document.documentElement.scrollWidth <= 390)); await h.setViewportSize({ width: 1280, height: 860 }); await h.goto(base + '/'); await h.locator('.tcard').first().scrollIntoViewIfNeeded(); await h.waitForTimeout(300); await snap(h, 'c4-wide');
  await box(d, 'home').click(); await save(d); assert.ok(!(await text('/')).includes('Long Writer')); assert.ok((await text('/testimonials/')).includes('Long Writer'));
  await d.goto(base + '/admin/#/reviews'); await d.getByText('Not on the home page').waitFor();
  console.log('ok   long review, screenshots, home page switch');
  await d.click('.side [data-nav=home]'); await d.getByText('Package chooser').click(); await snap(d, 'b3-home');
  await d.locator('.item[open] [role=switch]').click(); await d.getByRole('button', { name: 'Move Reviews up' }).click(); await box(d, 'welcome.heading').fill('Brand new heading'); await save(d);
  const home = await text('/'); assert.ok(home.includes('Brand new heading') && !home.includes('Not sure which package')); assert.ok(home.indexOf('It arrived in two days.') < home.indexOf('More about us'));
  await d.click('.side [data-nav=store]'); await box(d, 'whatsapp').fill('12345'); await d.locator('.savebar .btn').click(); await d.getByText('Enter a full Nigerian mobile number', { exact: false }).waitFor();
  await box(d, 'whatsapp').fill('0803 123 4567'); await save(d); assert.ok((await text('/contact/')).includes('wa.me/2348031234567'));
  await d.goto(base + '/admin/#/faqs/question-1'); await box(d, 'answer').fill('Yes. See [the shop](/shop/).'); await save(d); assert.ok((await text('/help/')).includes('<a href="/shop/">the shop</a>'));
  await d.goto(base + '/admin/#/pages/about'); await box(d, 'title').fill('Who we are'); await d.getByText('Google and link preview').click(); await box(d, 'seo.title').fill('My own Google title'); await save(d); { const a = await text('/about/'); assert.ok(a.includes('Who we are') && a.includes('<title>My own Google title | Phytoscience Nigeria</title>')); }
  console.log('ok   order, reviews, home page, contact details, questions, page text');

  // The changed site still works in a browser, with nothing broken.
  const v = await open(390, 844); await v.goto(base + '/'); await v.goto(base + '/products/double-stemcell/'); await v.click('[data-main-buy] [data-add]'); await v.getByText('₦65,000').last().waitFor();
  // No screen is wider than the phone, and every control has a name.
  for (const path of ['products', 'products/iiq-plus', 'packages', 'packages/gold-g3', 'levels', 'reviews', 'faqs', 'pages', 'pages/privacy', 'home', 'store', 'more', 'account']) {
    for (const [q, w] of [[p, 390], [d, 1280]]) {
      await q.goto(`${base}/admin/#/${path}`); await q.waitForTimeout(150);
      await q.evaluate(() => document.querySelectorAll('details').forEach((x) => { x.open = true; })); await q.waitForTimeout(100);
      assert.ok(await q.evaluate((w) => document.documentElement.scrollWidth <= w, w), `${path} is too wide at ${w}`);
      assert.deepEqual(await q.evaluate(() => [...document.querySelectorAll('input,select,textarea,button')].filter((e) => !(e.labels?.length || e.getAttribute('aria-label') || e.textContent.trim())).map((e) => e.outerHTML.slice(0, 80))), [], path);
    }
  }
  await snap(p, 'a8-account'); await p.goto(base + '/admin/#/home'); await p.waitForTimeout(200); await snap(p, 'a9-home'); await p.goto(base + '/admin/#/more'); await p.waitForTimeout(200); await snap(p, 'a10-more');
  // Losing the connection keeps what was typed.
  await d.goto(base + '/admin/#/levels/gold'); await box(d, 'name').fill('Golden'); await d.context().setOffline(true); await d.context().unrouteAll(); await d.locator('.savebar .btn').click(); await d.getByText('No connection.', { exact: false }).waitFor({ timeout: 15000 }); assert.equal(await box(d, 'name').inputValue(), 'Golden');
  db.admin = false; await p.reload(); await p.getByText('This login is not allowed to edit the site.').waitFor();
  console.log('ok   fits every screen, survives no connection, refuses a login that is not an admin');
} catch (e) { failed = true; console.log('FAIL', e.stack?.slice(0, 1500)); for (const c of b.contexts()) for (const q of c.pages()) await q.screenshot({ path: `${shots ?? '.'}/fail-${c.pages().indexOf(q)}-${q.viewportSize().width}.png` }).catch(() => {}); }
if (errors.length) console.log('Page errors:', errors);
await b.close(); site.kill(); server.close();
process.exit(failed || errors.length ? 1 : 0);
