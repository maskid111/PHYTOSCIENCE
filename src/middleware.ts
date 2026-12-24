import { defineMiddleware } from 'astro:middleware';
import { to } from './lib/base.ts';

/** Page links are written as '/shop/'. This makes them work when the site sits in a folder. */
export const onRequest = defineMiddleware(async (_, next) => {
  const res = await next();
  if (import.meta.env.BASE_URL === '/' || !res.headers.get('content-type')?.includes('text/html')) return res;
  const html = (await res.text()).replace(/ (href|action)="(\/(?!\/)[^"]*)"/g, (_m, a, path) => ` ${a}="${to(path)}"`);
  return new Response(html, res);
});
