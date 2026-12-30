/**
 * The one catalogue. Every price, quantity, card, filter, cart total and
 * WhatsApp message on the site is built from here. The content comes from the
 * database the admin panel edits: content.ts loads it on the server, and each
 * page carries a small copy for the browser (see `forBrowser`). Nothing here
 * may assume how many products, levels or packages there are.
 */
import type { Picture } from '../lib/pictures.ts';

/** 'ask' = orders accepted, staff confirm stock on WhatsApp. 'out' = cannot be ordered. */
export type Stock = 'ask' | 'in' | 'out';
export type Shape = 'tall' | 'square' | 'wide';

export interface Product {
  kind: 'product';
  /** Also the web address: /products/<id>/ */
  id: string;
  name: string;
  /** Not listed or sold on its own, but still named inside packages. */
  hidden: boolean;
  /** Section of the shop, e.g. Nutrition. */
  group: string;
  image: Picture | null;
  /** Photos for the slideshows. The first one also represents the product on the home page. */
  gallery: Picture[];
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
  about: About;
  seo: Seo;
  search: string;
}

/** Words for Google and link previews, if the owner wrote their own. */
export type Seo = { title?: string | null; description?: string | null } | null | undefined;
/** The long description. Each section opens with a tap. */
export interface About { intro: string; sections: { heading: string; text: string }[] }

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
  image: Picture | null;
  summary: string;
  about: About;
  seo: Seo;
}

export interface Tier { id: string; name: string; heading: string; intro: string; seo?: Seo }
export type Item = Product | Package;

/** What the admin panel may save: optional boxes can be missing, empty or null. */
type Maybe<T> = T | null | undefined;
interface RawAbout { intro?: Maybe<string>; sections?: Maybe<{ heading?: Maybe<string>; text?: Maybe<string> }[]> }
export interface RawProduct {
  hidden?: Maybe<boolean>;
  name: string; id: string; group?: Maybe<string>; image?: Maybe<Picture>; gallery?: Maybe<Picture[]>; photo?: Maybe<boolean>; background?: Maybe<string>; shape?: Maybe<string>;
  price?: Maybe<number | string>; stock?: Maybe<string>; summary?: Maybe<string>; facts?: Maybe<{ label: string; value: string }[]>;
  unit?: Maybe<{ one?: Maybe<string>; many?: Maybe<string> }>; search?: Maybe<string>;
  howTo?: Maybe<{ intro?: Maybe<string>; steps?: Maybe<string[]>; amountTitle?: Maybe<string>; careTitle?: Maybe<string>; amount?: Maybe<string>; care?: Maybe<string> }>;
  slide?: Maybe<{ heading?: Maybe<string>; text?: Maybe<string> }>;
  about?: Maybe<RawAbout>;
  seo?: Seo;
}
export interface RawPackage {
  id: string; code: string; tier: string; price: number | string; stock?: Maybe<string>; promo?: Maybe<boolean>; promoEnds?: Maybe<string>;
  image?: Maybe<Picture>; summary?: Maybe<string>; about?: Maybe<RawAbout>; seo?: Seo; contents?: Maybe<{ product: string; qty: number | string }[]>;
}

const text = (s: Maybe<string>) => (s ?? '').replace(/[<>"]/g, '').trim();
const about = (a: Maybe<RawAbout>): About => ({ intro: a?.intro?.trim() ?? '', sections: (a?.sections ?? []).filter((s) => s?.heading?.trim() && s?.text?.trim()).map((s) => ({ heading: s.heading!.trim(), text: s.text! })) });
const stock = (s: Maybe<string>): Stock => (s === 'in' || s === 'out' ? s : 'ask');
const amount = (n: Maybe<number | string>) => (Number(n) > 0 ? Number(n) : null);

const slug = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s);

const toProduct = (p: RawProduct): Product => ({
  kind: 'product',
  id: p.id,
  name: text(p.name) || p.id,
  hidden: p.hidden ?? false,
  group: text(p.group) || 'More products',
  image: p.image ?? null,
  gallery: p.gallery ?? [],
  photo: p.photo ?? true,
  background: /^#[0-9a-f]{6}$/i.test(p.background ?? '') ? p.background! : '#eff6ea',
  shape: p.shape === 'wide' || p.shape === 'square' ? p.shape : 'tall',
  unit: [text(p.unit?.one) || 'pack', text(p.unit?.many) || 'packs'],
  price: amount(p.price),
  stock: stock(p.stock),
  summary: text(p.summary),
  facts: (p.facts ?? []).filter((f) => f?.label && f?.value).map((f): [string, string] => [f.label, f.value]),
  howTo: { intro: text(p.howTo?.intro), amountTitle: text(p.howTo?.amountTitle) || 'How much, and when', careTitle: text(p.howTo?.careTitle) || 'Before you use it', steps: (p.howTo?.steps ?? []).map(text).filter(Boolean), amount: text(p.howTo?.amount), care: text(p.howTo?.care) },
  slide: { heading: text(p.slide?.heading) || text(p.name), text: text(p.slide?.text) || text(p.summary) },
  about: about(p.about),
  seo: p.seo,
  search: `${p.name} ${p.search ?? ''}`.toLowerCase(),
});

const toPackage = (p: RawPackage, levels: Tier[]): Package => {
  const contents: Record<string, number> = {};
  for (const c of p.contents ?? []) if (Number(c.qty) > 0) contents[c.product] = (contents[c.product] ?? 0) + Number(c.qty);
  const code = text(p.code);
  return {
    kind: 'package',
    id: p.id,
    code,
    tier: p.tier,
    name: `${levels.find((t) => t.id === p.tier)?.name ?? ''} ${code}`.trim(),
    price: Number(p.price),
    stock: stock(p.stock),
    promo: p.promo ?? false,
    promoEnds: p.promoEnds || null,
    contents,
    image: p.image ?? null,
    summary: text(p.summary),
    about: about(p.about),
  seo: p.seo,
  };
};

export interface RawCatalogue { products: RawProduct[]; packages: RawPackage[]; levels: Tier[] }

/** Hidden ones included. Only for what is inside a package. */
let everyProduct: Product[] = [];
export let products: Product[] = [];
/** Shop sections in the order their first product appears. */
export let groups: { name: string; id: string; items: Product[] }[] = [];
/** Cheapest first; packages at the same price keep the order they were added in. */
export let packages: Package[] = [];
/** Levels that have at least one package. */
export let tiers: Tier[] = [];
let byId = new Map<string, Item>();

/** Puts new content everywhere at once. Anything half-finished is left out, so it can never break a page. */
export function setCatalogue(raw: RawCatalogue) {
  const levels = raw.levels.filter((t) => slug(t.id)).map((t) => ({ id: t.id, name: text(t.name), heading: text(t.heading) || text(t.name), intro: text(t.intro), seo: t.seo }));
  everyProduct = raw.products.filter((p) => slug(p.id)).map(toProduct);
  products = everyProduct.filter((p) => !p.hidden);
  groups = [...new Set(products.map((p) => p.group))].map((name) => ({ name, id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), items: products.filter((p) => p.group === name) }));
  packages = raw.packages.filter((p) => slug(p.id) && slug(p.code?.toLowerCase())).map((p) => toPackage(p, levels))
    .filter((p) => p.price > 0 && levels.some((t) => t.id === p.tier) && contentsOf(p).length > 0)
    .sort((a, b) => a.price - b.price);
  tiers = levels.filter((t) => packages.some((p) => p.tier === t.id));
  byId = new Map<string, Item>([...products, ...packages].map((i) => [i.id, i]));
}

/** The part of the catalogue the cart, search and filters need. */
export const forBrowser = (raw: RawCatalogue): RawCatalogue => ({
  products: raw.products.map(({ id, name, hidden, price, stock, summary, unit, search, shape }) => ({ id, name, hidden, price, stock, summary, unit, search, shape })),
  packages: raw.packages.map(({ image, summary, about, seo, ...p }) => p),
  levels: raw.levels.map(({ seo, ...t }) => t),
});

export const findItem = (id: string) => byId.get(id);
export const findPackage = (code: string) => packages.find((p) => p.code.toLowerCase() === code.toLowerCase());

export const naira = (n: number) => '₦' + n.toLocaleString('en-NG').replace(/\u00a0/g, ',');
export const href = (i: Item) => (i.kind === 'package' ? `/packages/${i.id}/` : i.hidden ? '/shop/' : `/products/${i.id}/`);
export const count = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`;

/** Contents in catalogue order: [product, quantity] pairs. */
export const contentsOf = (p: Package): [Product, number][] =>
  everyProduct.filter((x) => p.contents[x.id]).map((x) => [x, p.contents[x.id]!]);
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

// In the browser, start from the copy the page carries.
const carried = typeof document === 'undefined' ? null : document.getElementById('shop-data');
if (carried) setCatalogue(JSON.parse(carried.textContent!).catalogue);
