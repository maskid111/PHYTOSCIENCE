import { content } from '../data/content';
import { contentsText, findItem, naira, tiers } from '../data/catalogue';
import type { Picture } from './pictures';

/** What the link preview of one page shows. */
export interface Card { title: string; text: string; tag: string; picture: Picture | null; alt: string; key: string }
const DRAWING = 'v1';

/** The preview for an address such as /products/iiq-plus/. Null: the page has none of its own. */
export function cardFor(path: string): Card | null {
  const [, part, id] = path.replace(/\/$/, '').split('/');
  const together = content.home.welcome.image;
  const make = (title: string, text: string, tag: string, picture: Picture | null, alt: string): Card => {
    const key = [...JSON.stringify([DRAWING, title, text, tag, picture?.url])].reduce((h, c) => (Math.imul(h, 31) + c.codePointAt(0)!) >>> 0, 7).toString(36);
    return { title, text, tag, picture, alt, key };
  };
  if (!part) return make(content.home.welcome.heading, content.home.welcome.text, 'Order on WhatsApp', together, 'All Phytoscience products');
  const item = id ? findItem(id) : undefined;
  if (part === 'products' && item?.kind === 'product') return make(item.name, item.summary, item.price ? naira(item.price) : 'Ask for price', item.gallery[0] ?? item.image, item.name);
  if (part === 'packages' && item?.kind === 'package') return make(item.name, contentsText(item), naira(item.price), item.image ?? together, `What is inside ${item.name}`);
  const level = part === 'packages' && tiers.find((t) => t.id === id);
  if (level) {
    const own = content.packages.find((p) => p.tier === level.id && p.image)?.image;
    return make(`${level.name} packages`, level.intro, 'Compare packages', own ?? together, `${level.name} package`);
  }
  const page = id ? undefined : content.pages[part];
  return page ? make(page.title, page.intro.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1'), 'phytostemcellhealth.com.ng', together, 'All Phytoscience products') : null;
}
export const cardUrl = (path: string, card: Card) => `/share/${path.replace(/^\/|\/$/g, '') || 'home'}.jpg?v=${card.key}`;
