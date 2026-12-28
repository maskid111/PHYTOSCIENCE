import data from './testimonials.json' with { type: 'json' };
import { products, type Product } from './catalogue';
import { find } from '../lib/images';

interface Raw { name: string; place?: string | null; text: string; product?: string | null; photo?: string | null }
export interface Testimonial { name: string; place: string; text: string; product?: Product; photo?: ReturnType<typeof find> }

/** Customers' own words, added in the admin panel. The home page section appears with the first one. */
export const testimonials: Testimonial[] = ((data.testimonials ?? []) as Raw[]).filter((t) => t.name?.trim() && t.text?.trim()).map((t) => ({
  name: t.name.trim(),
  place: t.place?.trim() ?? '',
  text: t.text.trim(),
  product: products.find((p) => p.id === t.product),
  photo: t.photo ? find(t.photo) : undefined,
}));

export const reviewMessage = `Hello, I'd like to leave a review.

Name:
Town:
Product:
How was the ordering, delivery and product?

Can you show this on your website? Yes / No`;
