import opentype, { type Font } from 'opentype.js';
import sharp, { type OverlayOptions } from 'sharp';
import serifUrl from '../fonts/share-serif.ttf?inline';
import sansUrl from '../fonts/share-sans.ttf?inline';
import { emblem, fileFor, widthsFor, type Picture } from './pictures';
import { SUPABASE_URL } from './supabase';
import type { Card } from './share';

// Letters are drawn as shapes, so the server needs no fonts installed.
const font = (data: string): Font => { const b = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64'); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer); };
const serif = font(serifUrl);
const sans = font(sansUrl);
const W = 1200; const H = 630; const GREEN = '#063e2e'; const LIME = '#c2ed83';

const put = (f: Font, text: string, x: number, y: number, size: number, fill: string) => `<path fill="${fill}" d="${f.getPath(text, x, y, size).toPathData(1)}"/>`;
/** Splits text into lines that fit. The last one ends in "…" if there is more. */
function wrap(f: Font, text: string, size: number, width: number, max: number): { lines: string[]; whole: boolean } {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (line && f.getAdvanceWidth(next, size) > width) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  const fits = lines.every((l) => f.getAdvanceWidth(l, size) <= width);
  if (lines.length <= max) return { lines, whole: fits };
  const kept = lines.slice(0, max);
  while (f.getAdvanceWidth(`${kept[max - 1]}…`, size) > width) kept[max - 1] = kept[max - 1].replace(/\s*\S+$/, '');
  kept[max - 1] = `${kept[max - 1].replace(/[\s.,;:]+$/, '')}…`;
  return { lines: kept, whole: false };
}

async function load(p: Picture, width: number, site: string) {
  const url = new URL(fileFor(p, widthsFor(p.w).find((w) => w >= width) ?? p.w), site).href;
  if (!url.startsWith(`${site}/pictures/`) && !url.startsWith(`${SUPABASE_URL}/`)) throw new Error('picture is not ours');
  const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(`picture answered ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

/** A 1200 x 630 picture for WhatsApp, Facebook, X and others. */
export async function draw(card: Card, site: string): Promise<Buffer> {
  const [logo, photo] = await Promise.all([load(emblem, 240, site), card.picture ? load(card.picture, 800, site) : null]);
  const layers: OverlayOptions[] = [{ input: await sharp(logo).resize(92, 92).png().toBuffer(), left: 64, top: 56 }];
  if (photo) {
    const { hasAlpha } = await sharp(photo).metadata();
    const clear = hasAlpha && !(await sharp(photo).stats()).isOpaque;
    const wide = card.picture!.w / card.picture!.h > 1.25;
    if (clear) layers.push({ input: await sharp(photo).resize(560, 520, { fit: 'contain', background: '#0000' }).png().toBuffer(), left: 608, top: 55 });
    else if (wide) {
      const w = 580; const h = Math.min(500, Math.round((w * card.picture!.h) / card.picture!.w));
      const round = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="28"/></svg>`);
      layers.push({ input: await sharp(photo).resize(w, h).composite([{ input: round, blend: 'dest-in' }]).png().toBuffer(), left: 580, top: Math.round((H - h) / 2) });
    } else layers.push({ input: await sharp(photo).resize(560, H, { fit: 'cover' }).png().toBuffer(), left: 640, top: 0 });
  }
  const room = photo ? 490 : 1070;
  const size = [68, 60, 52, 46].find((s) => wrap(serif, card.title, s, room, 3).whole) ?? 42;
  const title = wrap(serif, card.title, size, room, 4).lines;
  const text = wrap(sans, card.text, 25, room, title.length > 2 ? 2 : 3).lines;
  const step = Math.round(size * 1.12);
  const block = title.length * step + 12 + text.length * 36;
  let y = 172 + Math.max(0, (308 - block) / 2) + size * 0.8;
  let svg = put(serif, 'Phytoscience', 174, 100, 29, '#fff') + put(sans, 'Stem Cell Therapy', 174, 131, 20, '#c9dccf');
  for (const l of title) { svg += put(serif, l, 64, y, size, '#fff'); y += step; }
  y += 12 - size * 0.8 + 25;
  for (const l of text) { svg += put(sans, l, 64, y, 25, '#d9e8dd'); y += 36; }
  const tag = card.tag.startsWith('₦') ? 36 : 25;
  svg += `<rect x="64" y="504" width="${sans.getAdvanceWidth(card.tag, tag) + 48}" height="68" rx="34" fill="${LIME}"/>${put(sans, card.tag, 88, 538 + tag * 0.36, tag, GREEN)}`;
  layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${svg}</svg>`), left: 0, top: 0 });
  return sharp({ create: { width: W, height: H, channels: 3, background: GREEN } }).composite(layers).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}
