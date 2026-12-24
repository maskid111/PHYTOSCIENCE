import type { APIRoute } from 'astro';
import { store } from '../config';
export const GET: APIRoute = ({ site }) => new Response(store.launched ? `User-agent: *\nAllow: /\nSitemap: ${new URL('sitemap-index.xml', site)}\n` : 'User-agent: *\nAllow: /\n');
