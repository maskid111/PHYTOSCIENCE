import { type Package, type Product, contentsOf, contentsText } from '../data/catalogue.ts';

const high = (p: Product) => p.shape !== 'wide';

/** One small pack picture per pack in the package, so size differences are visible. */
export function wallHtml(p: Package) {
  const items = contentsOf(p).sort(([a], [b]) => Number(high(b)) - Number(high(a)));
  const n = items.reduce((s, [, q]) => s + q, 0);
  const small = n <= 8;
  const talls = items.filter(([x]) => high(x)).reduce((s, [, q]) => s + q, 0);
  const cols = small ? talls * 3 + Math.ceil((n - talls) / 2) * 4 : 0;
  let i = 0;
  const cells = items.map(([x, q]) =>
    Array.from({ length: q }, () => `<i class="t t-${x.id} ${x.shape}" style="--i:${i++}"></i>`).join('')).join('');
  return `<div class="wall ${small ? 'wall-s' : n <= 36 ? 'wall-m' : 'wall-l'}"${cols ? ` style="--cols:${cols}"` : ''} role="img" aria-label="${n} items: ${contentsText(p)}">${cells}</div>`;
}
