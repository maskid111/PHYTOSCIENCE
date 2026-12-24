import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

const privatePages = ['/cart', '/checkout', '/order-sent', '/track-order', '/compare', '/admin'];
// Vercel supplies the address the site is really on: your domain once connected, *.vercel.app before that.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'phytostemcellhealth.com.ng';

export default defineConfig({
  site: `https://${host}`,
  integrations: [
    sitemap({ filter: (page) => !privatePages.some((p) => new URL(page).pathname.includes(p)) }),
  ],
  prefetch: { prefetchAll: true, defaultStrategy: 'tap' },
  build: { inlineStylesheets: 'auto' },
});
