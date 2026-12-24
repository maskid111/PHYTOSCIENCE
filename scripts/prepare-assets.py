"""One-off: turns the supplied artwork into clean transparent masters.

Usage: python3 scripts/prepare-assets.py <folder with originals>
Needs pillow, numpy, scipy. Expected files: apple.png emblem.png
double-stemcell.png snowphyll-forte.png iiq-plus.png
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

src, root = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
out = root / "src/assets"


def trim(im, pad=6):
    a = np.array(im)[..., 3] > 8
    ys, xs = np.where(a)
    return im.crop((max(xs.min() - pad, 0), max(ys.min() - pad, 0), xs.max() + pad, ys.max() + pad))


def cut_pack(name, sat_min, dark_max):
    """The pack is the big saturated or dark shape; the studio shadow is grey."""
    im = Image.open(src / f"{name}.png").convert("RGB")
    a = np.array(im).astype(int)
    sat = a.max(2) - a.min(2)
    mask = (sat > sat_min) | (a.max(2) < dark_max)
    mask = ndi.binary_closing(mask, iterations=4)
    lab, n = ndi.label(mask)
    mask = lab == 1 + np.argmax(ndi.sum(mask, lab, range(1, n + 1)))
    mask = ndi.binary_fill_holes(mask)
    mask = ndi.binary_opening(mask, iterations=6)
    mask = ndi.binary_erosion(mask, iterations=2)
    alpha = np.clip(ndi.gaussian_filter(mask.astype(float), 1.0) * 255, 0, 255).astype("uint8")
    im.putalpha(Image.fromarray(alpha))
    trim(im).save(out / f"packs/{name}.png", optimize=True)


cut_pack("double-stemcell", 40, 120)
cut_pack("iiq-plus", 30, 100)

# Snowphyll's front is white on white, so trace the carton outline instead.
im = Image.open(src / "snowphyll-forte.png").convert("RGB")
K = 4
m = Image.new("L", (im.width * K, im.height * K), 0)
box = [(39, 397), (64, 383), (1194, 383), (1213, 399), (1214, 883), (64, 886), (39, 876)]
ImageDraw.Draw(m).polygon([(x * K, y * K) for x, y in box], fill=255)
im.putalpha(m.resize(im.size, Image.LANCZOS))
trim(im).save(out / "packs/snowphyll-forte.png", optimize=True)

# Apple mark: drop the stray fringe specks left by background removal.
im = Image.open(src / "apple.png").convert("RGBA")
a = np.array(im)
solid = a[..., 3] > 200
lab, n = ndi.label(solid)
solid = lab == 1 + np.argmax(ndi.sum(solid, lab, range(1, n + 1)))
a[..., 3] = np.where(ndi.binary_dilation(solid, iterations=1), a[..., 3], 0)
apple = trim(Image.fromarray(a))
apple.save(out / "art/apple.png", optimize=True)

# Emblem: a true circle, so mask it with one.
im = Image.open(src / "emblem.png").convert("RGBA")
a = np.array(im)
ys, xs = np.where(a[..., 3] > 200)
x0, x1, y0, y1 = np.percentile(xs, 0.02), np.percentile(xs, 99.98), np.percentile(ys, 0.02), np.percentile(ys, 99.98)
S = 4
m = Image.new("L", (im.width * S, im.height * S), 0)
ImageDraw.Draw(m).ellipse([(x0 + 3) * S, (y0 + 3) * S, (x1 - 3) * S, (y1 - 3) * S], fill=255)
im.putalpha(Image.fromarray(np.minimum(np.array(m.resize(im.size, Image.LANCZOS)), 255)))
emblem = trim(im, 0)
emblem.save(out / "art/emblem.png", optimize=True)

# Favicons use the apple mark.
def square(size, bg=None, scale=1.0):
    c = Image.new("RGBA", (size, size), bg or (0, 0, 0, 0))
    k = size * scale / max(apple.size)
    r = apple.resize((round(apple.width * k), round(apple.height * k)), Image.LANCZOS)
    c.alpha_composite(r, ((size - r.width) // 2, (size - r.height) // 2))
    return c

pub = root / "public"
square(48).save(pub / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
square(96).save(pub / "favicon-96.png", optimize=True)
square(180, (255, 255, 255, 255), 0.78).convert("RGB").save(pub / "apple-touch-icon.png", optimize=True)
for s in (192, 512):
    square(s, (255, 255, 255, 255), 0.66).convert("RGB").save(pub / f"icon-{s}.png", optimize=True)
