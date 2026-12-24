import type { ImageMetadata } from 'astro';
import type { Product } from '../data/catalogue';
import emblem from '../assets/art/emblem.png';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/packs/*.{png,jpg,jpeg,webp,avif,PNG,JPG,JPEG,WEBP}', { eager: true });
const byName = new Map(Object.entries(files).map(([path, m]) => [path.split('/').pop()!, m.default]));

/** The picture uploaded for a product, or the emblem until there is one. */
export const packImage = (p: Product) => byName.get(decodeURIComponent(p.image.split('/').pop() ?? '')) ?? emblem;
