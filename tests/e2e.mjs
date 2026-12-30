// Whole-journey check against the built site. It starts the site itself, with a stand-in for the database.
// npm run build, then npm run test:e2e
// Needs Playwright. If it is installed globally, set PLAYWRIGHT_FROM=/
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fakeSupabase } from './fake-supabase.mjs';
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM ?? import.meta.url)('playwright');
const base = process.env.BASE ?? 'http://localhost:4331';
const fake = fakeSupabase(4598, { ready: false });
const site = process.env.BASE ? null : spawn('node', ['dist/server/entry.mjs'], { env: { ...process.env, PORT: '4331', HOST: 'localhost', SUPABASE_URL: 'http://localhost:4598' }, stdio: 'ignore' });
for (let i = 0; i < 50 && !(await fetch(base).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
// The site may sit in a folder, if BASE has one.
const { origin, pathname } = new URL(base);
const root = pathname.replace(/\/$/, '');
const b = await chromium.launch();
const phone = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const errors = [];
const wait = 8000;
async function open(opts = phone) {
  const c = await b.newContext(opts);
  await c.route('https://wa.me/**', (r) => r.fulfill({ body: 'whatsapp', contentType: 'text/html' }));
  const p = await c.newPage();
  p.setDefaultTimeout(wait);
  p.on('pageerror', (e) => errors.push(`${p.url()} ${e}`));
  return p;
}
const checks = {
  async 'slideshows play by themselves and stay where you put them'() {
    const desk = { viewport: { width: 1280, height: 900 } };
    const [p, calm, item] = await Promise.all([open(), open({ ...phone, reducedMotion: 'reduce' }), open(desk)]);
    await Promise.all([p.goto(base + '/'), calm.goto(base + '/shop/'), item.goto(base + '/products/iiq-plus/')]);
    const name = () => p.locator('.now .on b').textContent();
    const first = await name();
    await p.waitForFunction((n) => document.querySelector('.now .on b').textContent !== n, first, { timeout: 14000 }); // The first slide has the most to read.
    const second = await name();
    // The header wears the scene's colour, stays readable, and turns white further down.
    const look = () => p.evaluate(() => { const n = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number); const h = getComputedStyle(document.querySelector('.top')); const lum = (c) => { const [r, g, b] = n(c).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; const [x, y] = [lum(h.backgroundColor), lum(h.color)]; return { bg: h.backgroundColor, contrast: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }; });
    await p.waitForTimeout(900);
    const top = await look();
    assert.notEqual(top.bg, 'rgb(255, 255, 255)');
    assert.ok(top.contrast > 4.5, `header contrast ${top.contrast}`);
    // Hold to pause, as in WhatsApp Status.
    await p.mouse.move(200, 400);
    await p.mouse.down();
    await p.waitForTimeout(8000);
    assert.equal(await name(), second, 'holding pauses');
    await p.mouse.move(60, 400, { steps: 4 });
    await p.mouse.up();
    await p.waitForFunction((n) => document.querySelector('.now .on b').textContent !== n, second, { timeout: 2000 });
    assert.equal(new URL(p.url()).pathname, root + '/', 'a swipe does not open the product');
    assert.equal(await p.locator('[data-pause]').count(), 0);
    await p.evaluate(() => scrollTo(0, 1500));
    await p.waitForFunction(() => getComputedStyle(document.querySelector('.top')).backgroundColor === 'rgb(255, 255, 255)');
    await calm.waitForFunction(() => [...document.querySelectorAll('.card-slides .slides-track')].some((t) => t.scrollLeft > 100));
    // A passing touch must not switch a slideshow off.
    await calm.goto(base + '/products/double-stemcell/');
    await calm.locator('.slides-track').dispatchEvent('pointerdown');
    await calm.waitForFunction(() => document.querySelector('.slides-thumbs [aria-current]').dataset.to !== '0', null, { timeout: 12000 });
    const at = () => item.locator('.slides-thumbs [aria-current]').getAttribute('data-to');
    await item.click('[data-to="5"]');
    await item.waitForFunction(() => document.querySelector('.slides-thumbs [aria-current]').dataset.to === '5');
    await item.hover('.slides-frame');
    await item.click('.slides-frame .next');
    await item.waitForFunction(() => document.querySelector('.slides-thumbs [aria-current]').dataset.to === '6');
    await item.waitForTimeout(5000);
    assert.equal(await at(), '6', 'choosing a picture stops auto-play');
    // The home page rows: arrows on a computer, and nothing left of the old example order.
    const front = await open(desk);
    await front.goto(base + '/');
    assert.equal(await front.locator('.bubble').count(), 0);
    await front.hover('.row-p');
    assert.ok(await front.locator('.row-p .prev').isHidden());
    await front.click('.row-p .next');
    await front.waitForFunction(() => document.querySelector('.row-p .row-track').scrollLeft > 200 && document.querySelector('.row-p .next').hidden);
    const shop = await open(desk);
    await shop.goto(base + '/shop/');
    await shop.hover('.card-slides >> nth=0');
    await shop.click('.card-slides .next >> nth=0');
    await shop.waitForTimeout(700);
    assert.ok(shop.url().endsWith('/shop/'), 'arrows do not open the product');
    await shop.click('.card-slides .slide >> nth=1');
    await shop.waitForURL('**/products/double-stemcell/');
  },
  async 'order S1 + B2 reaches WhatsApp in full'() {
    const p = await open();
    await p.goto(base + '/packages/silver-s1/');
    await p.click('[data-main-buy] [data-add]');
    await p.click('#added [data-close]');
    await p.goto(base + '/packages/bronze-b2/');
    await p.click('[data-main-buy] [data-add]');
    await p.click('#added a');
    await p.waitForURL('**/cart/');
    await p.getByText('₦447,950').first().waitFor();
    await p.reload();
    await p.getByText('₦447,950').first().waitFor();
    await p.click('[aria-label="One more Bronze B2"]');
    await p.getByText('₦607,800').first().waitFor();
    await p.click('[aria-label="One less Bronze B2"]');
    await p.click('text=Continue to delivery details');
    await p.click('text=Send order on WhatsApp');
    assert.equal(await p.locator('[aria-invalid=true]').count(), 6, 'required fields flagged');
    for (const [k, v] of Object.entries({ name: 'Ada Obi', phone: '0803 123 4567', lga: 'Eti-Osa', town: 'Lekki', street: '4 Admiralty Way' })) await p.fill(`[name=${k}]`, v);
    await p.selectOption('[name=state]', 'Lagos');
    assert.equal(await p.isChecked('[name=offers]'), false, 'offers start unticked');
    const [w] = await Promise.all([p.context().waitForEvent('page'), p.click('text=Send order on WhatsApp')]);
    await w.waitForURL('https://wa.me/**');
    const u = new URL(w.url());
    const text = u.searchParams.get('text');
    assert.equal(u.pathname, '/2347064810563');
    for (const s of ['Silver S1* x 1: ₦288,100', 'Bronze B2* x 1: ₦159,850', '₦447,950', 'To pack: 1 Double Stemcell, 6 Crystal Cell, 2 Snowphyll Forte', 'Ada Obi', '+2348031234567', '4 Admiralty Way', 'Lekki, Eti-Osa LGA', 'Lagos']) assert.ok(text.includes(s), s);
    await p.waitForURL('**/order-sent/');
    assert.ok(text.includes(await p.textContent('#ref')), 'same order number shown');
    await p.click('text=Change this order');
    await p.getByText('₦447,950').first().waitFor();
  },
  async 'filters, compare and search'() {
    const p = await open();
    await p.goto(base + '/packages/?has=iiq-plus&max=2124100');
    assert.equal(await p.locator('[data-pack]:visible').count(), 4);
    await p.click('#reset');
    await p.waitForFunction(() => document.querySelectorAll('[data-pack]:not([hidden])').length === 11);
    await p.goto(base + '/compare/?codes=j1,j2');
    assert.match((await p.textContent('.ctable')).replace(/\s+/g, ' '), /Double Stemcell ?6 packs32 packs.*Crystal Cell ?32 packs6 packs/);
    for (const [q, want] of [['double stem cell', '/products/double-stemcell/'], ['IIQ', '/products/iiq-plus/'], ['snowphyll', '/products/snowphyll-forte/'], ['b1', '/packages/bronze-b1/']]) {
      await p.click('[data-open=search]');
      await p.fill('#q', q);
      assert.equal(await p.locator('#results a').first().getAttribute('href'), root + want, q);
      await p.click('#search [data-close]');
    }
  },
  async 'H2O cannot be added, even from a saved cart'() {
    const p = await open();
    await p.goto(base + '/products/triple-stemcell-h2o-moisturizer/');
    assert.equal(await p.locator('main [data-add]').count(), 0);
    await p.evaluate(() => localStorage.setItem('phyto-cart', '[{"id":"triple-stemcell-h2o-moisturizer","qty":1}]'));
    await p.goto(base + '/cart/');
    await p.getByText('Price on request').waitFor();
    assert.equal(await p.locator('a[href$="/checkout/"]').count(), 0);
  },
  async 'every page has its own title, description, preview picture and facts for Google'() {
    const paths = [...(await (await fetch(base + '/sitemap.xml')).text()).matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]);
    const seen = new Set();
    for (const path of paths) {
      const html = await (await fetch(base + path)).text();
      const get = (re) => html.match(re)?.[1].replace(/&amp;/g, '&');
      for (const [what, value, max] of [['title', get(/<title>([^<]+)/), 65], ['description', get(/name="description" content="([^"]+)/), 170], ['picture', get(/og:image" content="([^"]+)/), 200]]) {
        assert.ok(value && value.length <= max, `${path} ${what}: ${value}`);
        assert.ok(!seen.has(value), `${path} repeats a ${what}: ${value}`); seen.add(value);
      }
      const picture = new URL(get(/og:image" content="([^"]+)/));
      const r = await fetch(origin + picture.pathname + picture.search, { redirect: 'manual' });
      const size = (await r.arrayBuffer()).byteLength;
      assert.equal(r.headers.get('content-type'), 'image/jpeg', path); assert.ok(size > 20000 && size < 300000, `${path} preview is ${size} bytes`);
      assert.ok(JSON.parse(html.match(/ld\+json">(.*?)<\/script>/s)[1])['@graph'].length, path);
      assert.equal(new URL(get(/rel="canonical" href="([^"]+)/)).pathname, path);
    }
    assert.match(await (await fetch(base + '/shop')).text(), /rel="canonical" href="[^"]+\/shop\/"/);
  },
  async 'every page fits 320, 390, 768 and 1280 wide, and links resolve'() {
    const pages = [...(await (await fetch(base + '/sitemap.xml')).text()).matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]).concat('/cart/', '/checkout/', '/compare/', '/order-sent/', '/404/');
    assert.ok(pages.length > 35);
    const links = new Set();
    await Promise.all([320, 390, 768, 1280].map(async (width) => {
      const p = await open({ viewport: { width, height: 800 }, isMobile: width < 700, hasTouch: width < 700 });
      await p.goto(base + '/');
      await p.evaluate(() => localStorage.setItem('phyto-cart', '[{"id":"platinum-p2","qty":2},{"id":"iiq-plus","qty":1}]'));
      for (const path of pages) {
        await p.goto(base + (path === '/compare/' ? '/compare/?codes=p1,p2,j1' : path));
        const over = await p.evaluate(() => {
          const w = visualViewport.width;
          return [...document.querySelectorAll('main *, header *, footer *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.right > w + 1 && !e.closest('.slides-track,.row-track,.scroll,.view'); }).slice(0, 2).map((e) => e.outerHTML.slice(0, 90));
        });
        assert.ok(await p.evaluate(() => { scrollTo(50, 0); const x = scrollX; scrollTo(0, 0); return x === 0; }), `${path} scrolls sideways at ${width}`);
        assert.deepEqual(over, [], `${path} at ${width}`);
        assert.equal(await p.locator('h1:visible').count(), 1, `${path} has one h1`);
        for (const h of await p.$$eval('a[href^="/"]', (a) => a.map((x) => x.getAttribute('href').split('?')[0]))) links.add(h);
      }
    }));
    for (const l of links) assert.equal((await fetch(origin + l)).status, 200, l);
  },
};
const only = process.env.ONLY;
const run = Object.entries(checks).filter(([n]) => !only || n.includes(only));
const results = await Promise.allSettled(run.map(([, f]) => f()));
run.map(([n]) => n).forEach((n, i) => console.log(results[i].status === 'fulfilled' ? 'ok  ' : 'FAIL', n, results[i].reason?.stack ?? ''));
if (errors.length) console.log('Page errors:', errors);
await b.close();
site?.kill();
fake.server.close();
process.exit(errors.length || results.some((r) => r.status === 'rejected') ? 1 : 0);
