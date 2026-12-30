import type { Package, Product } from '../data/catalogue.ts';
import { emblem } from './pictures.ts';

/** The product's main picture, or the emblem until there is one. */
export const packImage = (p: Product) => p.image ?? p.gallery[0] ?? emblem;
export const packagePhoto = (p: Package) => p.image;
export const gallery = (p: Product) => p.gallery;
