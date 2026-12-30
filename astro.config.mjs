import { defineConfig, passthroughImageService } from 'astro/config';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';

// Vercel supplies the address the site is really on: your domain once connected, *.vercel.app before that.
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL || 'phytostemcellhealth.com.ng';

export default defineConfig({
  site: `https://${host}`,
  output: 'server',
  // On your own computer, "npm run preview" runs the same site with Node.
  adapter: process.env.VERCEL ? vercel() : node({ mode: 'standalone' }),
  // Pictures are already in the right sizes. See src/lib/pictures.ts.
  image: { service: passthroughImageService() },
  prefetch: { prefetchAll: true, defaultStrategy: 'tap' },
  build: { inlineStylesheets: 'auto' },
});
