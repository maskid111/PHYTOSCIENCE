import { MAX_QTY, priceCart, type Line } from '../lib/order.ts';

const KEY = 'phyto-cart';
/** Used when the browser blocks storage (private mode), so the page still works. */
let memory: Line[] = [];

export function getCart(): Line[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(v)) {
      return v.filter((l) => typeof l?.id === 'string' && Number.isInteger(l?.qty) && l.qty > 0)
        .map((l) => ({ id: l.id, qty: Math.min(l.qty, MAX_QTY) }));
    }
  } catch {}
  return memory;
}
export function setCart(lines: Line[]) {
  memory = lines;
  try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch {}
  document.dispatchEvent(new CustomEvent('cart'));
}
export function addToCart(id: string, qty = 1) {
  const cart = getCart();
  const line = cart.find((l) => l.id === id);
  if (line) line.qty = Math.min(line.qty + qty, MAX_QTY);
  else cart.push({ id, qty });
  setCart(cart);
}
export function setQty(id: string, qty: number) {
  setCart(getCart().flatMap((l) => (l.id !== id ? [l] : qty > 0 ? [{ id, qty: Math.min(qty, MAX_QTY) }] : [])));
}
export const cartUnits = () => priceCart(getCart()).units;

export function read<T>(store: 'localStorage' | 'sessionStorage', key: string): T | null {
  try { return JSON.parse(window[store].getItem(key) ?? 'null'); } catch { return null; }
}
export function write(store: 'localStorage' | 'sessionStorage', key: string, value: unknown) {
  try { window[store].setItem(key, JSON.stringify(value)); } catch {}
}
