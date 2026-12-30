/**
 * Every picture on the site, whether it came with the site or was uploaded in the admin panel.
 * Each is stored in a few widths as <url>-<width>.<ext>, so phones download small ones.
 */
export interface Picture {
  /** Address without the width and ending. */
  url: string;
  ext: 'webp' | 'jpg' | 'png';
  /** Size of the largest copy. */
  w: number; h: number;
  /** Colours along the top and bottom edge, so a page can carry on from where the picture ends. */
  a: string; b: string;
}

const WIDTHS = [240, 480, 800, 1280];
export const MAX_WIDTH = WIDTHS.at(-1)!;
export const widthsFor = (w: number) => [...WIDTHS.filter((x) => x < w), w];
export const fileFor = (p: Picture, width: number) => `${p.url}-${width}.${p.ext}`;
/** The smallest copy that is at least this wide. */
export const srcFor = (p: Picture, width: number) => fileFor(p, widthsFor(p.w).find((x) => x >= width) ?? p.w);
export const srcset = (p: Picture) => widthsFor(p.w).map((x) => `${fileFor(p, x)} ${x}w`).join(', ');

/** True for a dark-on-light picture, which needs dark words over it. */
export const isLight = (p: Picture) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(p.a.slice(i, i + 2), 16));
  return r * 0.299 + g * 0.587 + b * 0.114 > 125;
};

export const emblem: Picture = { url: '/pictures/emblem', ext: 'webp', w: 1155, h: 1167, a: '#063e2e', b: '#063e2e' };
