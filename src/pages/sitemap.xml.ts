import type { APIRoute } from 'astro';
import { content } from '../data/content';
import { href, packages, products, tiers } from '../data/catalogue';

export const GET: APIRoute = ({ site }) => {
  const fixed = ['/', '/shop/', '/packages/', '/how-to-use/', '/about/', '/help/', ...(content.reviews.length ? ['/testimonials/'] : []), '/contact/', '/delivery/', '/returns/', '/product-information/', '/privacy/', '/terms/'];
  const all = [...fixed, ...products.map(href), ...tiers.map((t) => `/packages/${t.id}/`), ...packages.map(href)];
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${all.map((p) => `<url><loc>${new URL(p, site)}</loc></url>`).join('')}</urlset>\n`, { headers: { 'content-type': 'application/xml' } });
};
