import { MAX_WIDTH, widthsFor, type Picture } from '../lib/pictures.ts';
import { SUPABASE_URL } from '../lib/supabase.ts';
import { Problem, uploadFile } from './db.ts';

const canvasOf = (src: CanvasImageSource, w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: w <= 100 })!;
  x.imageSmoothingQuality = 'high';
  x.drawImage(src, 0, 0, w, h);
  return c;
};
const encode = (c: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob>((done, fail) => c.toBlob((b) => (b ? done(b) : fail(new Problem('This picture could not be prepared. Try another one.'))), type, quality));

/** The colour along the top or bottom corners. See-through parts stand on the brand green. */
function edgeColours(c: HTMLCanvasElement) {
  const small = canvasOf(c, 50, 50);
  const { data } = small.getContext('2d')!.getImageData(0, 0, 50, 50);
  let clear = false;
  for (let i = 3; i < data.length; i += 4) if (data[i] < 250) { clear = true; break; }
  const mean = (rows: number[]) => {
    const sum = [0, 0, 0]; let n = 0;
    for (const y of rows) for (let x = 0; x < 50; x++) {
      if (x > 5 && x < 44) continue;
      const i = (y * 50 + x) * 4; const o = data[i + 3] / 255; n++;
      [6, 62, 46].forEach((g, k) => { sum[k] += data[i + k] * o + g * (1 - o); });
    }
    return '#' + sum.map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('');
  };
  return { a: mean([0, 1, 2]), b: mean([47, 48, 49]), clear };
}

/** Shrinks a photo on this device, uploads it in every width the site uses, and returns what to save. */
export async function uploadPicture(file: File): Promise<Picture> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => null);
  if (!image) throw new Problem(`"${file.name}" cannot be opened. Use a JPG or PNG picture.`);
  const w = Math.min(MAX_WIDTH, image.width);
  const h = Math.max(1, Math.round((image.height * w) / image.width));
  // Halving in steps keeps small text on packs sharp.
  let big: CanvasImageSource = image; let bw = image.width; let bh = image.height;
  while (bw / 2 > w) { bw = Math.round(bw / 2); bh = Math.round(bh / 2); big = canvasOf(big, bw, bh); }
  const full = canvasOf(big, w, h);
  image.close();
  const { a, b, clear } = edgeColours(full);
  // iPhones cannot write WebP.
  const test = await encode(canvasOf(full, 8, 8), 'image/webp', 0.8);
  const ext = test.type === 'image/webp' ? 'webp' : clear ? 'png' : 'jpg';
  const type = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
  const base = file.name.replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'picture';
  const name = `${base}-${crypto.randomUUID().slice(0, 8)}`;
  let from: HTMLCanvasElement = full;
  const files: [string, Blob][] = [];
  for (const width of widthsFor(w).reverse()) {
    if (width !== w) from = canvasOf(from, width, Math.max(1, Math.round((h * width) / w)));
    files.push([`${name}-${width}.${ext}`, await encode(from, type, 0.82)]);
  }
  await Promise.all(files.map(([n, blob]) => uploadFile(n, blob)));
  return { url: `${SUPABASE_URL}/storage/v1/object/public/pictures/${name}`, ext, w, h, a, b };
}
