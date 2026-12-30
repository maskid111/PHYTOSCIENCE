import { store } from '../config';
import { href, naira, type Item, type Product } from '../data/catalogue';
import { packagePhoto } from './images';
import { fileFor } from './pictures';

/** Words for Google and link previews, when the owner wrote their own in the panel. */
export interface Seo { title?: string | null; description?: string | null }
/** Shortens at a word, to what Google shows. */
export const clip = (s: string, max = 158) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/\s+\S*$/, '').replace(/[\s.,;:]+$/, '')}…`;
};
const abs = (path: string, site: URL) => new URL(path, site).href;

export const shopLd = (site: URL) => [
  { '@type': 'OnlineStore', '@id': abs('/#store', site), name: store.name, alternateName: store.shortName, url: abs('/', site), logo: abs('/icon-512.png', site), image: abs('/share.jpg', site), email: store.email, telephone: store.phone, areaServed: { '@type': 'Country', name: 'Nigeria' }, contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: store.phone, email: store.email, areaServed: 'NG', availableLanguage: 'en' } },
  { '@type': 'WebSite', '@id': abs('/#site', site), name: store.name, alternateName: store.shortName, url: abs('/', site), inLanguage: 'en-NG', publisher: { '@id': abs('/#store', site) } },
];
export const trail = (site: URL, ...steps: [string, string][]) => ({ '@type': 'BreadcrumbList', itemListElement: [['Home', '/'], ...steps].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path, site) })) });

/** Google needs a price, so items without one are left out. */
export function itemLd(site: URL, i: Item, description: string) {
  if (i.price === null) return [];
  const pictures = i.kind === 'product' ? (i as Product).gallery.slice(0, 4) : [packagePhoto(i)].flatMap((p) => p ?? []);
  if (i.kind === 'product' && !pictures.length && i.image) pictures.push(i.image);
  return [{ '@type': 'Product', name: i.kind === 'package' ? `Phytoscience ${i.name} package` : `Phytoscience ${i.name}`, description, sku: i.id, category: i.kind === 'package' ? 'Package' : i.group, url: abs(href(i), site), image: pictures.map((p) => abs(fileFor(p, p.w), site)), brand: { '@type': 'Brand', name: 'Phytoscience' },
    offers: { '@type': 'Offer', url: abs(href(i), site), price: i.price, priceCurrency: 'NGN', itemCondition: 'https://schema.org/NewCondition', ...(i.stock !== 'ask' && { availability: `https://schema.org/${i.stock === 'in' ? 'InStock' : 'OutOfStock'}` }), seller: { '@id': abs('/#store', site) } } }];
}
export const priceText = (i: Item) => (i.price === null ? '' : naira(i.price));
