import type { APIRoute } from 'astro';
import { cardFor } from '../../lib/share';

/** The preview picture of a page. New products get one by themselves. */
export const GET: APIRoute = async ({ params, url, site }) => {
  const path = params.path === 'home' ? '/' : `/${params.path}/`;
  const card = cardFor(path);
  if (!card) return new Response('Not found', { status: 404 });
  try {
    const { draw } = await import('../../lib/share-draw');
    const picture = await draw(card, process.env.VERCEL ? site!.origin : url.origin);
    // The address changes with the name, price or photo, so a finished picture can be kept for long.
    const keep = url.searchParams.get('v') === card.key;
    return new Response(new Uint8Array(picture), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'Vercel-CDN-Cache-Control': keep ? 'max-age=31536000' : 'max-age=60' } });
  } catch (e) {
    console.error('Preview picture failed:', e);
    return new Response(null, { status: 302, headers: { Location: '/share.jpg', 'Cache-Control': 'no-store' } });
  }
};
