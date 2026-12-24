import { products, packages, findItem, blocked, naira, href, contentsText, type Item } from '../data/catalogue.ts';
import { priceCart, MAX_QTY } from '../lib/order.ts';
import './slides.ts';
import { addToCart, getCart, cartUnits } from './cart.ts';

const $ = <T extends HTMLElement>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
document.documentElement.classList.add('js');

// Cart count
const badge = () => {
  const n = cartUnits();
  $$('[data-cart-count]').forEach((el) => { el.textContent = String(n); el.hidden = n === 0; });
  $$('[data-cart-label]').forEach((el) => el.setAttribute('aria-label', n ? `Cart, ${n} item${n === 1 ? '' : 's'}` : 'Cart, empty'));
};
badge();
document.addEventListener('cart', badge);
addEventListener('storage', () => document.dispatchEvent(new CustomEvent('cart')));
addEventListener('pageshow', (e) => e.persisted && document.dispatchEvent(new CustomEvent('cart')));

// A promo can end after the site was built, so check again here.
$$<HTMLButtonElement>('[data-add]').forEach((b) => {
  const item = findItem(b.dataset.add!);
  const why = item && blocked(item);
  if (why) { b.disabled = true; b.textContent = why; }
});

// Dialogs
document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  const open = t.closest<HTMLElement>('[data-open]');
  if (open) { const d = $<HTMLDialogElement>('#' + open.dataset.open); d?.showModal(); }
  const dlg = t.closest('dialog');
  if (dlg && (t === dlg || t.closest('[data-close]'))) dlg.close();

  const step = t.closest<HTMLElement>('[data-step]');
  if (step) {
    const input = $<HTMLInputElement>('input', step.parentElement!)!;
    input.value = String(Math.min(MAX_QTY, Math.max(Number(input.min || 1), (parseInt(input.value) || 0) + Number(step.dataset.step))));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }

  const add = t.closest<HTMLButtonElement>('[data-add]');
  if (add) {
    const item = findItem(add.dataset.add!);
    if (!item || blocked(item)) return;
    const field = add.dataset.qty ? $<HTMLInputElement>(add.dataset.qty) : null;
    const qty = Math.min(MAX_QTY, Math.max(1, parseInt(field?.value ?? '1') || 1));
    addToCart(item.id, qty);
    showAdded(item, qty);
  }
});

function showAdded(item: Item, qty: number) {
  const d = $<HTMLDialogElement>('#added')!;
  const cart = priceCart(getCart());
  $('[data-added-name]', d)!.textContent = `${item.name}${qty > 1 ? ` x ${qty}` : ''} added`;
  $('[data-added-info]', d)!.textContent = item.kind === 'package' ? contentsText(item) : naira(item.price! * qty);
  $('[data-added-total]', d)!.textContent = naira(cart.subtotal);
  $('[data-added-count]', d)!.textContent = `Cart total, ${cart.units} item${cart.units === 1 ? '' : 's'}`;
  d.showModal();
}

// Search
const box = $<HTMLInputElement>('#q');
const list = $('#results');
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const index: [string, Item][] = [
  ...products.map((p) => [norm(p.name + p.search), p] as [string, Item]),
  ...packages.map((p) => [norm(`${p.code} ${p.name} ${p.tier} ${p.tier === 'jnr-platinum' ? 'junior' : ''} package`), p] as [string, Item]),
];
function search() {
  if (!box || !list) return;
  const words = box.value.split(/\s+/).map(norm).filter(Boolean);
  const all = norm(box.value);
  const hits = index.filter(([k]) => !all || k.includes(all) || words.every((w) => k.includes(w))).map(([, i]) => i).slice(0, all ? 12 : 6);
  list.innerHTML = hits.map((i) => `<li><a href="${href(i)}"><i class="t ${i.kind === 'product' ? 't-' + i.id : 'code'}">${i.kind === 'package' ? i.code : ''}</i><span><b>${i.name}</b><small>${i.kind === 'package' ? contentsText(i) : i.summary}</small></span><span class="num">${i.price === null ? 'Ask' : naira(i.price)}</span></a></li>`).join('');
  $('#noresults')!.hidden = hits.length > 0;
}
box?.addEventListener('input', search);
$('#search form')?.addEventListener('submit', (e) => { e.preventDefault(); $<HTMLAnchorElement>('a', list!)?.click(); });
search();

// Sticky buy bar appears once the main button has scrolled away.
const main = $('[data-main-buy]');
const bar = $('[data-buybar]');
if (main && bar) {
  new IntersectionObserver(([e]) => {
    const show = !e.isIntersecting && e.boundingClientRect.top < 0;
    bar.classList.toggle('on', show);
    bar.toggleAttribute('inert', !show);
    document.body.classList.toggle('docked', show);
  }).observe(main);
}
