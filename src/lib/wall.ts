import { type Package, contentsOf, contentsText } from '../data/catalogue.ts';

const tall = new Set(['cc', 'iiq', 'h2o', 'mie']);

/** One small pack picture per pack in the package, so size differences are visible. */
export function wallHtml(p: Package) {
  const items = contentsOf(p).sort(([a], [b]) => Number(tall.has(b.code)) - Number(tall.has(a.code)));
  const n = items.reduce((s, [, q]) => s + q, 0);
  const small = n <= 8;
  const talls = items.filter(([x]) => tall.has(x.code)).reduce((s, [, q]) => s + q, 0);
  const cols = small ? talls * 3 + Math.ceil((n - talls) / 2) * 4 : 0;
  let i = 0;
  const cells = items.map(([x, q]) =>
    Array.from({ length: q }, () => `<i class="t t-${x.code}" style="--i:${i++}"></i>`).join('')).join('');
  return `<div class="wall ${small ? 'wall-s' : n <= 36 ? 'wall-m' : 'wall-l'}"${cols ? ` style="--cols:${cols}"` : ''} role="img" aria-label="${n} items: ${contentsText(p)}">${cells}</div>`;
}
