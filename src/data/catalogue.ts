/**
 * The one catalogue. Every price, quantity, card, filter, cart total and
 * WhatsApp message on the site is built from the JSON files beside this one.
 * The admin panel at /admin/ edits those files, so nothing here may assume how
 * many products, levels or packages there are.
 */
import productData from './products.json' with { type: 'json' };
import levelData from './levels.json' with { type: 'json' };
import packageData from './packages.json' with { type: 'json' };

/** 'ask' = orders accepted, staff confirm stock on WhatsApp. 'out' = cannot be ordered. */
export type Stock = 'ask' | 'in' | 'out';
export type Shape = 'tall' | 'square' | 'wide';

export interface Product {
  kind: 'product';
  /** Also the web address: /products/<id>/ */
  id: string;
  name: string;
  /** Section of the shop, e.g. Nutrition. */
  group: string;
  image: string;
  /** Photos for the slideshows. The first one also represents the product on the home page. */
  gallery: string[];
  /** False while we show a drawing instead of a real photo. */
  photo: boolean;
  background: string;
  shape: Shape;
  /** What one sale unit is called: "2 packs", "1 box". */
  unit: [one: string, many: string];
  /** null = price on request, cannot be added to the cart. */
  price: number | null;
  stock: Stock;
  summary: string;
  /** Only facts printed on the pack or supplied by the business. */
  facts: [label: string, value: string][];
  /** `amount` and `care` hold one point per line. Leave `amount` empty until the business supplies it. Never guess it. */
  howTo: { intro: string; steps: string[]; amountTitle: string; amount: string; careTitle: string; care: string };
  /** Words beside the product in the home page opening. */
  slide: { heading: string; text: string };
  search: string;
}

export interface Package {
  kind: 'package';
  id: string;
  code: string;
  tier: string;
  name: string;
  price: number;
  stock: Stock;
  promo: boolean;
  /** Last day of the promo, e.g. '2027-01-31'. null = no date supplied yet. */
  promoEnds: string | null;
  /** Product id to quantity. */
  contents: Record<string, number>;
  /** Photo of what is inside. Empty = a drawing made from the product pictures. */
  image: string;
  summary: string;
}

export interface Tier { id: string; name: string; heading: string; intro: string }
export type Item = Product | Package;

/** What the admin panel may save: optional boxes can be missing, empty or null. */
type Maybe<T> = T | null | undefined;
interface RawProduct {
  name: string; id: string; group?: Maybe<string>; image?: Maybe<string>; gallery?: Maybe<string[]>; photo?: Maybe<boolean>; background?: Maybe<string>; shape?: Maybe<string>;
  price?: Maybe<number | string>; stock?: Maybe<string>; summary?: Maybe<string>; facts?: Maybe<{ label: string; value: string }[]>;
  unit?: Maybe<{ one?: Maybe<string>; many?: Maybe<string> }>; search?: Maybe<string>;
  howTo?: Maybe<{ intro?: Maybe<string>; steps?: Maybe<string[]>; amountTitle?: Maybe<string>; careTitle?: Maybe<string>; amount?: Maybe<string>; care?: Maybe<string> }>;
  slide?: Maybe<{ heading?: Maybe<string>; text?: Maybe<string> }>;
}
interface RawPackage {
  code: string; tier: string; price: number | string; stock?: Maybe<string>; promo?: Maybe<boolean>; promoEnds?: Maybe<string>;
  image?: Maybe<string>; summary?: Maybe<string>; contents: { product: string; qty: number | string }[];
}

const text = (s: Maybe<string>) => (s ?? '').replace(/[<>"]/g, '').trim();
const stock = (s: Maybe<string>): Stock => (s === 'in' || s === 'out' ? s : 'ask');
const amount = (n: Maybe<number | string>) => (Number(n) > 0 ? Number(n) : null);

export const products: Product[] = (productData.products as RawProduct[]).map((p) => ({
  kind: 'product',
  id: p.id,
  name: text(p.name),
  group: text(p.group) || 'More products',
  image: p.image ?? '',
  gallery: p.gallery ?? [],
  photo: p.photo ?? true,
  background: p.background || '#eff6ea',
  shape: p.shape === 'wide' || p.shape === 'square' ? p.shape : 'tall',
  unit: [p.unit?.one || 'pack', p.unit?.many || 'packs'],
  price: amount(p.price),
  stock: stock(p.stock),
  summary: text(p.summary),
  facts: (p.facts ?? []).map((f): [string, string] => [f.label, f.value]),
  howTo: { intro: text(p.howTo?.intro), amountTitle: text(p.howTo?.amountTitle) || 'How much, and when', careTitle: text(p.howTo?.careTitle) || 'Before you use it', steps: (p.howTo?.steps ?? []).map(text).filter(Boolean), amount: text(p.howTo?.amount), care: text(p.howTo?.care) },
  slide: { heading: text(p.slide?.heading) || text(p.name), text: text(p.slide?.text) || text(p.summary) },
  search: `${p.name} ${p.search ?? ''}`.toLowerCase(),
}));

/** Shop sections in the order their first product appears. */
export const groups = [...new Set(products.map((p) => p.group))].map((name) => ({
  name, id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), items: products.filter((p) => p.group === name),
}));

const levels = levelData.levels as Tier[];

/** Cheapest first; packages at the same price keep the order set in the admin panel. */
export const packages: Package[] = (packageData.packages as RawPackage[]).map((p): Package => {
  const contents: Record<string, number> = {};
  for (const c of p.contents) contents[c.product] = (contents[c.product] ?? 0) + Number(c.qty);
  return {
    kind: 'package',
    id: `${p.tier}-${p.code.toLowerCase()}`,
    code: p.code,
    tier: p.tier,
    name: `${levels.find((t) => t.id === p.tier)?.name ?? ''} ${p.code}`.trim(),
    price: Number(p.price),
    stock: stock(p.stock),
    promo: p.promo ?? false,
    promoEnds: p.promoEnds || null,
    contents,
    image: p.image ?? '',
    summary: text(p.summary),
  };
}).sort((a, b) => a.price - b.price);

/** Levels that have at least one package. */
export const tiers = levels.filter((t) => packages.some((p) => p.tier === t.id));

/** Plain-language list of mistakes that would break the shop. The build stops on any of these. */
export function problems(ps = products, ks = packages, ts = levels) {
  const out: string[] = [];
  const twice = (xs: string[]) => [...new Set(xs.filter((x, i) => xs.indexOf(x) !== i))];
  const slug = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  for (const x of [...ps, ...ts]) if (!slug.test(x.id ?? '')) out.push(`"${x.name}" needs a web address using only small letters, numbers and dashes.`);
  for (const x of twice(ps.map((p) => p.id))) out.push(`Two products use the web address "${x}".`);
  for (const x of twice(ts.map((t) => t.id))) out.push(`Two levels use the web address "${x}".`);
  for (const x of twice(ks.map((k) => k.code.toLowerCase()))) out.push(`Two packages use the code "${x.toUpperCase()}".`);
  if (!ps.length) out.push('Add at least one product.');
  if (!ks.length) out.push('Add at least one package.');
  for (const k of ks) {
    if (!slug.test(k.code.toLowerCase())) out.push(`Package code "${k.code}" can only use letters, numbers and dashes.`);
    if (!ts.some((t) => t.id === k.tier)) out.push(`Package ${k.code} is in a level that no longer exists.`);
    if (!(k.price > 0)) out.push(`Package ${k.code} needs a price.`);
    if (!Object.keys(k.contents).length) out.push(`Package ${k.code} is empty.`);
    for (const [id, q] of Object.entries(k.contents)) {
      if (!ps.some((p) => p.id === id)) out.push(`Package ${k.code} includes "${id}", which is not in the product list.`);
      if (!(Number.isInteger(q) && q > 0)) out.push(`Package ${k.code} needs a whole number of "${id}".`);
    }
  }
  return out;
}

const byId = new Map<string, Item>([...products, ...packages].map((i) => [i.id, i]));
export const findItem = (id: string) => byId.get(id);
export const findPackage = (code: string) => packages.find((p) => p.code.toLowerCase() === code.toLowerCase());

export const naira = (n: number) => '₦' + n.toLocaleString('en-NG').replace(/\u00a0/g, ',');
export const href = (i: Item) => (i.kind === 'product' ? `/products/${i.id}/` : `/packages/${i.id}/`);
export const count = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`;

/** Contents in catalogue order: [product, quantity] pairs. */
export const contentsOf = (p: Package): [Product, number][] =>
  products.filter((x) => p.contents[x.id]).map((x) => [x, p.contents[x.id]!]);
export const unitsIn = (p: Package) => contentsOf(p).reduce((n, [, q]) => n + q, 0);
export const contentsText = (p: Package) => contentsOf(p).map(([x, q]) => `${q} ${x.name}`).join(', ');

export const packagesWith = (want: string[], max = Infinity) =>
  packages.filter((p) => p.price <= max && want.every((c) => p.contents[c]));

/**
 * What the same items cost bought singly, less the package price.
 * Items without a retail price are left out, which `partial` reports.
 */
export function saving(p: Package) {
  let singles = 0;
  let partial = false;
  for (const [x, q] of contentsOf(p)) x.price === null ? (partial = true) : (singles += x.price * q);
  return { amount: singles - p.price, partial };
}

export const savingText = (p: Package) => {
  const s = saving(p);
  if (s.amount <= 0) return '';
  return `${s.partial ? 'At least ' : ''}${naira(s.amount)} less than buying singly`;
};

export function promoEnded(i: Item, now = new Date()) {
  if (i.kind !== 'package' || !i.promoEnds) return false;
  // Promos run to the end of the day in Lagos (UTC+1).
  return now > new Date(`${i.promoEnds}T23:59:59+01:00`);
}

/** null when it can be ordered, otherwise the reason shown to the customer. */
export function blocked(i: Item, now = new Date()): string | null {
  if (i.price === null) return 'Price on request';
  if (i.stock === 'out') return 'Out of stock';
  if (promoEnded(i, now)) return 'Promo ended';
  return null;
}

export const stockText = (i: Item) =>
  ({ ask: 'We confirm stock on WhatsApp', in: 'In stock', out: 'Out of stock' })[i.stock];
