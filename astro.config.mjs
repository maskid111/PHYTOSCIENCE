import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const privatePages = ['/cart', '/checkout', '/order-sent', '/track-order', '/compare'];

export default defineConfig({
  site: 'https://phytostemcellhealth.com.ng',
  integrations: [
    sitemap({ filter: (page) => !privatePages.some((p) => new URL(page).pathname.startsWith(p)) }),
  ],
  prefetch: { prefetchAll: true, defaultStrategy: 'tap' },
  build: { inlineStylesheets: 'auto' },
});
