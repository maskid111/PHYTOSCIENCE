/** '/' on the shop's own domain, '/PHYTOSCIENCE/' on the GitHub link. Set by BASE_PATH at build time. */
const base = (import.meta.env?.BASE_URL ?? '/').replace(/\/?$/, '/');

/** Turns '/cart/' into a link that works on either address. Safe to call twice. */
export const to = (path: string) => (base === '/' || path.startsWith(base) ? path : base + path.slice(1));
