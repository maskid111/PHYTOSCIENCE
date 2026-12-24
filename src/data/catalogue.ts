/**
 * The one catalogue. Every price, quantity, card, filter, cart total and
 * WhatsApp message on the site is built from this file.
 */

export type ProductCode = 'ds' | 'cc' | 'sf' | 'iiq' | 'h2o' | 'mie';
/** 'ask' = orders accepted, staff confirm stock on WhatsApp. 'out' = cannot be ordered. */
export type Stock = 'ask' | 'in' | 'out';

export interface Product {
  kind: 'product';
  id: string;
  code: ProductCode;
  name: string;
  /** What one sale unit is called: "2 packs", "1 box". */
  unit: [one: string, many: string];
  /** null = price on request, cannot be added to the cart. */
  price: number | null;
  stock: Stock;
  summary: string;
  /** Only facts printed on the pack or given in the brief. */
  facts: [label: string, value: string][];
  /** False while we show a drawing instead of a real photo. */
  photo: boolean;
  search: string;
}

export interface Package {
  kind: 'package';
  id: string;
  code: string;
  tier: TierId;
  name: string;
  price: number;
  stock: Stock;
  promo: boolean;
  /** Last day of the promo, e.g. '2027-01-31'. null = no date supplied yet. */
  promoEnds: string | null;
  contents: Partial<Record<ProductCode, number>>;
  summary: string;
}

export type TierId = 'bronze' | 'silver' | 'gold' | 'jnr-platinum' | 'platinum';
export type Item = Product | Package;

export const products: Product[] = [
  {
    kind: 'product', id: 'double-stemcell', code: 'ds', name: 'Double Stemcell',
    unit: ['pack', 'packs'], price: 60_000, stock: 'ask', photo: true,
    summary: 'A fruit blend featuring Swiss apple and Burgundy grape extracts.',
    facts: [['Pack size', '14 sachets of 1,200 mg'], ['Features', 'Swiss apple and Burgundy grape extracts'], ['Type', 'Nutrition']],
    search: 'double stem cell doublestemcell apple grape ds',
  },
  {
    kind: 'product', id: 'crystal-cell', code: 'cc', name: 'Crystal Cell',
    unit: ['pack', 'packs'], price: 60_000, stock: 'ask', photo: false,
    summary: 'A blend featuring tomato extract, packed in sachets inside a pouch.',
    facts: [['Features', 'Tomato extract'], ['Type', 'Nutrition']],
    search: 'crystalcell crystal cell tomato cc',
  },
  {
    kind: 'product', id: 'snowphyll-forte', code: 'sf', name: 'Snowphyll Forte',
    unit: ['pack', 'packs'], price: 60_000, stock: 'ask', photo: true,
    summary: 'A botanical drink mix with wheat grass, chlorophyll and snow algae.',
    facts: [['Pack size', '15 sachets of 3,000 mg'], ['Features', 'Wheat grass, chlorophyll and snow algae'], ['Type', 'Nutrition']],
    search: 'snowphyll snow phyll snowphyl chlorophyll algae sf',
  },
  {
    kind: 'product', id: 'iiq-plus', code: 'iiq', name: 'iiQ Plus',
    unit: ['box', 'boxes'], price: 100_000, stock: 'ask', photo: true,
    summary: 'A mixed fruit juice drink with lutein, zeaxanthin and goji berry.',
    facts: [['Features', 'Lutein, zeaxanthin and goji berry'], ['Type', 'Nutrition']],
    search: 'iiq iq plus iiqplus juice lutein goji',
  },
  {
    kind: 'product', id: 'triple-stemcell-h2o-moisturizer', code: 'h2o', name: 'H2O Moisturizer',
    unit: ['unit', 'units'], price: null, stock: 'ask', photo: false,
    summary: 'A moisturising gel in the Triple Stemcell skincare range.',
    facts: [['Range', 'Triple Stemcell'], ['Type', 'Skincare, for use on skin only']],
    search: 'h2o h20 triple stemcell stem cell moisturizer moisturiser gel skincare cream',
  },
  {
    kind: 'product', id: 'triple-stemcell-miracle-intense-essence', code: 'mie', name: 'Miracle Intense Essence',
    unit: ['unit', 'units'], price: 100_000, stock: 'ask', photo: false,
    summary: 'A topical skincare essence in the Triple Stemcell range.',
    facts: [['Range', 'Triple Stemcell'], ['Type', 'Skincare, for use on skin only']],
    search: 'mie triple stemcell stem cell miracle intense essence serum skincare',
  },
];

export const tiers: { id: TierId; name: string; heading: string; intro: string }[] = [
  { id: 'bronze', name: 'Bronze', heading: 'Two ways to buy Bronze', intro: 'Both include one pack of Snowphyll Forte. Choose the second product you want.' },
  { id: 'silver', name: 'Silver', heading: 'Two ways to buy Silver', intro: 'Both include four Crystal Cell packs. S1 adds Double Stemcell, S2 adds more Snowphyll Forte.' },
  { id: 'gold', name: 'Gold', heading: 'Three ways to buy Gold', intro: 'G1 is the standard mix. G2 and G3 are promo packages that add iiQ Plus.' },
  { id: 'jnr-platinum', name: 'Jnr. Platinum', heading: 'Which product do you want more of?', intro: 'J1 is mostly Crystal Cell. J2 reverses the counts and is mostly Double Stemcell.' },
  { id: 'platinum', name: 'Platinum', heading: 'Two ways to buy Platinum', intro: 'Both include 30 Double Stemcell packs. P2 costs ₦393,000 more and adds skincare.' },
];

const pkg = (
  tier: TierId, code: string, price: number, contents: Package['contents'], summary: string, promo = false,
): Package => ({
  kind: 'package', id: `${tier}-${code.toLowerCase()}`, code, tier, price, contents, summary, promo,
  promoEnds: null, stock: 'ask',
  name: `${tiers.find((t) => t.id === tier)!.name} ${code}`,
});

export const packages: Package[] = [
  pkg('bronze', 'B1', 159_850, { ds: 2, sf: 1 }, 'Two packs of Double Stemcell and one of Snowphyll Forte. Prefer Crystal Cell? Bronze B2 is the same price.'),
  pkg('bronze', 'B2', 159_850, { cc: 2, sf: 1 }, 'Two packs of Crystal Cell and one of Snowphyll Forte. Prefer Double Stemcell? Bronze B1 is the same price.'),
  pkg('silver', 'S1', 288_100, { ds: 1, cc: 4, sf: 1 }, 'Four packs of Crystal Cell, plus one each of Double Stemcell and Snowphyll Forte.'),
  pkg('silver', 'S2', 288_100, { cc: 4, sf: 2 }, 'Four packs of Crystal Cell and two of Snowphyll Forte.'),
  pkg('gold', 'G1', 1_387_600, { ds: 4, cc: 22, sf: 4 }, 'Choose this mix if you want Double Stemcell, Crystal Cell and Snowphyll Forte without iiQ Plus.'),
  pkg('gold', 'G2', 1_590_100, { cc: 26, sf: 6, iiq: 2 }, 'Mostly Crystal Cell, with Snowphyll Forte and iiQ Plus. No Double Stemcell in this one.', true),
  pkg('gold', 'G3', 1_590_100, { ds: 4, cc: 22, sf: 6, iiq: 2 }, 'The G2 mix with four Crystal Cell packs swapped for Double Stemcell.', true),
  pkg('jnr-platinum', 'J1', 2_124_100, { ds: 6, cc: 32, sf: 6, iiq: 2 }, 'Mostly Crystal Cell: 32 packs, against six of Double Stemcell. J2 reverses those counts.', true),
  pkg('jnr-platinum', 'J2', 2_124_100, { ds: 32, cc: 6, sf: 6, iiq: 2 }, 'Mostly Double Stemcell: 32 packs, against six of Crystal Cell. J1 reverses those counts.', true),
  pkg('platinum', 'P1', 3_621_100, { ds: 30, cc: 20, sf: 8, iiq: 4 }, 'Thirty packs of Double Stemcell and twenty of Crystal Cell, with Snowphyll Forte and iiQ Plus.', true),
  pkg('platinum', 'P2', 4_014_100, { ds: 30, cc: 32, sf: 12, iiq: 8, h2o: 1, mie: 3 }, 'All six products in one package, and the only one that includes the skincare range.', true),
];

export const codes = products.map((p) => p.code);
export const byCode = Object.fromEntries(products.map((p) => [p.code, p])) as Record<ProductCode, Product>;
const byId = new Map<string, Item>([...products, ...packages].map((i) => [i.id, i]));
export const findItem = (id: string) => byId.get(id);
export const findPackage = (code: string) => packages.find((p) => p.code.toLowerCase() === code.toLowerCase());

export const naira = (n: number) => '₦' + n.toLocaleString('en-NG').replace(/\u00a0/g, ',');
export const href = (i: Item) => (i.kind === 'product' ? `/products/${i.id}/` : `/packages/${i.id}/`);
export const count = (n: number, [one, many]: [string, string]) => `${n} ${n === 1 ? one : many}`;

/** Contents in catalogue order: [product, quantity] pairs. */
export const contentsOf = (p: Package): [Product, number][] =>
  products.filter((x) => p.contents[x.code]).map((x) => [x, p.contents[x.code]!]);
export const unitsIn = (p: Package) => contentsOf(p).reduce((n, [, q]) => n + q, 0);
export const contentsText = (p: Package) => contentsOf(p).map(([x, q]) => `${q} ${x.name}`).join(', ');

export const packagesWith = (want: ProductCode[], max = Infinity) =>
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
