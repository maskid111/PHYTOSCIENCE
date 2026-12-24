import { store } from '../config';
export const GET = () => new Response(store.launched ? 'User-agent: *\nAllow: /\nSitemap: https://phytostemcellhealth.com.ng/sitemap-index.xml\n' : 'User-agent: *\nAllow: /\n');
