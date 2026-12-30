import { defineMiddleware } from 'astro:middleware';
import { refresh } from './data/content';

export const onRequest = defineMiddleware(async ({ isPrerendered }, next) => {
  if (isPrerendered) return next();
  const fresh = await refresh();
  const page = await next();
  // Vercel keeps each page and answers from its copy at once, fetching a new one in the background after 2 seconds.
  if (page.status === 200 && !page.headers.has('Vercel-CDN-Cache-Control')) page.headers.set('Vercel-CDN-Cache-Control', fresh ? 'max-age=2, stale-while-revalidate=600' : 'no-store');
  if (!page.headers.has('Cache-Control')) page.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  return page;
});
