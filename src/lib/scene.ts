import sharp from 'sharp';
import { join } from 'node:path';

/** The colours in the top and bottom corners of a photo, clear of the product, so the page can carry on from where it ends. */
export async function edges(photo: string) {
  // A cut-out picture stands on the brand green.
  const file = sharp(join(process.cwd(), decodeURIComponent(photo))).flatten({ background: '#063e2e' });
  const { width = 1, height = 1 } = await file.metadata();
  const strip = Math.max(1, Math.round(height * 0.05));
  const mean = async (top: number) => {
    const side = Math.max(1, Math.round(width * 0.12));
    const corners = await Promise.all([0, width - side].map(async (left) => (await sharp(await file.clone().extract({ left, top, width: side, height: strip }).toBuffer()).stats()).channels));
    return [0, 1, 2].map((c) => Math.round((corners[0][c].mean + corners[1][c].mean) / 2));
  };
  const [a, b] = [await mean(0), await mean(height - strip)];
  const light = (a[0] * 0.299 + a[1] * 0.587 + a[2] * 0.114) > 125;
  const hex = (c: number[]) => `#${c.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
  return { a: hex(a), b: hex(b), light };
}
