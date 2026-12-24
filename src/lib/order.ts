import { type Item, blocked, contentsOf, contentsText, codes, byCode, findItem, naira, type ProductCode } from '../data/catalogue.ts';
import { store } from '../config.ts';

export interface Line { id: string; qty: number }
export interface Customer {
  name: string; phone: string; email: string; state: string; lga: string;
  town: string; street: string; landmark: string; note: string; offers: boolean;
}

export const MAX_QTY = 99;

/** Joins saved lines to the live catalogue. Prices never come from storage. */
export function priceCart(lines: Line[], now = new Date()) {
  const rows = lines.flatMap(({ id, qty }) => {
    const item = findItem(id);
    return item ? [{ item, qty, problem: blocked(item, now), total: (item.price ?? 0) * qty }] : [];
  });
  const ok = rows.filter((r) => !r.problem);
  return { rows, ok, subtotal: ok.reduce((n, r) => n + r.total, 0), units: ok.reduce((n, r) => n + r.qty, 0) };
}

/** Everything the packer needs, with packages broken down into single items. */
export function pickList(lines: { item: Item; qty: number }[]) {
  const pick: Partial<Record<ProductCode, number>> = {};
  const add = (c: ProductCode, n: number) => (pick[c] = (pick[c] ?? 0) + n);
  for (const { item, qty } of lines) {
    if (item.kind === 'product') add(item.code, qty);
    else for (const [p, n] of contentsOf(item)) add(p.code, n * qty);
  }
  return codes.filter((c) => pick[c]).map((c) => ({ product: byCode[c], qty: pick[c]! }));
}

/** 0803..., 234803... and +234 803... all become +234803... Null if not a Nigerian mobile. */
export function nigerianPhone(raw: string) {
  const m = raw.replace(/[\s().-]/g, '').match(/^(?:\+?234|0)?0?([789][01]\d{8})$/);
  return m ? `+234${m[1]}` : null;
}

export function orderRef(now = new Date(), random = Math.random) {
  const d = now.toISOString().slice(2, 10).replace(/-/g, '');
  const abc = 'ACDEFGHJKLMNPQRTUVWXY34679';
  return `PSC-${d}-${Array.from({ length: 4 }, () => abc[Math.floor(random() * abc.length)]).join('')}`;
}

/** One line, no WhatsApp formatting marks, so a field can't break the layout. */
const clean = (s: string) => s.replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim();

export function orderMessage(ref: string, lines: Line[], c: Customer, now = new Date()) {
  const { ok, subtotal } = priceCart(lines, now);
  const f = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'string' ? clean(v) : v])) as unknown as Customer;
  const out = [`*New order ${ref}*`, ''];
  ok.forEach(({ item, qty, total }, i) => {
    out.push(`${i + 1}. *${item.name}* x ${qty}: ${naira(total)}`);
    if (item.kind === 'package') out.push(`    ${contentsText(item)}${qty > 1 ? ' (each)' : ''}`);
  });
  out.push('', `*Items total: ${naira(subtotal)}*`, 'Delivery: please confirm the fee', '');
  out.push(`To pack: ${pickList(ok).map((p) => `${p.qty} ${p.product.name}`).join(', ')}`, '');
  out.push('*Deliver to*', f.name, nigerianPhone(f.phone) ?? f.phone);
  if (f.email) out.push(f.email);
  out.push(f.street, `${f.town}, ${f.lga} LGA`, f.state);
  if (f.landmark) out.push(`Landmark: ${f.landmark}`);
  if (f.note) out.push('', `Note: ${f.note}`);
  if (f.offers) out.push('', 'Yes, send me offers on WhatsApp.');
  out.push('', 'Please confirm stock, the delivery fee and how to pay.');
  return out.join('\n');
}

export const waLink = (text: string) => `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(text)}`;

export const askAbout = (i: Item) =>
  i.price === null
    ? `Hello, what is the price of ${i.name}, and do you have it in stock?`
    : `Hello, I'm asking about ${i.name} (${naira(i.price)}). Is it available, and what is the delivery fee to my area?`;
