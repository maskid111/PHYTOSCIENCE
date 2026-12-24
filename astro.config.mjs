import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const privatePages = ['/cart', '/checkout', '/order-sent', '/track-order', '/compare', '/admin'];
// The GitHub publishing job sets both. Without them the site is built for its own domain.
const { SITE_URL, BASE_PATH } = process.env;

export default defineConfig({
  site: SITE_URL || 'https://phytostemcellhealth.com.ng',
  base: BASE_PATH || '/',
  integrations: [
    sitemap({ filter: (page) => !privatePages.some((p) => new URL(page).pathname.includes(p)) }),
  ],
  prefetch: { prefetchAll: true, defaultStrategy: 'tap' },
  build: { inlineStylesheets: 'auto' },
});
