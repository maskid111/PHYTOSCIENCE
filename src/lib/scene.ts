import sharp from 'sharp';
import { join } from 'node:path';
import type { Product } from '../data/catalogue';

/** The colours along the top and bottom edge of a photo, so the page can carry on from where it ends. */
export async function edges(p: Product) {
  const file = sharp(join(process.cwd(), decodeURIComponent(p.gallery[0])));
  const { width = 1, height = 1 } = await file.metadata();
  const strip = Math.max(1, Math.round(height * 0.05));
  const mean = async (top: number) => {
    const { channels } = await sharp(await file.clone().extract({ left: 0, top, width, height: strip }).toBuffer()).stats();
    return channels.slice(0, 3).map((c) => Math.round(c.mean));
  };
  const [a, b] = [await mean(0), await mean(height - strip)];
  const light = (a[0] * 0.299 + a[1] * 0.587 + a[2] * 0.114) > 125;
  const hex = (c: number[]) => `#${c.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  return { a: hex(a), b: hex(b), light };
}
