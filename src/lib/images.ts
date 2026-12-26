import type { ImageMetadata } from 'astro';
import type { Package, Product } from '../data/catalogue';
import emblem from '../assets/art/emblem.png';

const files = import.meta.glob<{ default: ImageMetadata }>('../assets/packs/*.{png,jpg,jpeg,webp,avif,PNG,JPG,JPEG,WEBP}', { eager: true });
const byName = new Map(Object.entries(files).map(([path, m]) => [path.split('/').pop()!, m.default]));

export const find = (path: string) => byName.get(decodeURIComponent(path.split('/').pop() ?? ''));

/** The picture uploaded for a product, or the emblem until there is one. */
export const packImage = (p: Product) => find(p.image) ?? emblem;

/** The photo uploaded for a package, if there is one. */
export const packagePhoto = (p: Package) => find(p.image);

/** Slideshow photos that exist. Empty until some are uploaded. */
export const gallery = (p: Product) => p.gallery.flatMap((g) => find(g) ?? []);
