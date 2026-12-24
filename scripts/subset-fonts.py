"""One-off: trims the fonts to the characters this site uses (needs fonttools, brotli).

Young Serif's default digits are old style, which makes "B1" read like "BI",
so the lining digits are mapped in as the defaults.
"""
from pathlib import Path
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent.parent
nm, out = root / "node_modules", root / "src/fonts"
latin = [*range(0x20, 0x7F), 0xA0, 0xA9, 0xD7, 0xE9, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2122]
inter = nm / "@fontsource-variable/inter/files"


def make(src, dst, chars, features, lining=False):
    f = TTFont(src)
    if lining:
        for table in f["cmap"].tables:
            for i, n in enumerate("zero one two three four five six seven eight nine".split()):
                if 0x30 + i in table.cmap:
                    table.cmap[0x30 + i] = f"{n}.lf"
    o = Options(flavor="woff2", layout_features=features)
    s = Subsetter(o)
    s.populate(unicodes=chars)
    s.subset(f)
    f.flavor = "woff2"
    f.save(out / dst)


make(inter / "inter-latin-wght-normal.woff2", "inter.woff2", latin, ["kern", "calt", "tnum", "ccmp"])
make(inter / "inter-latin-ext-wght-normal.woff2", "inter-naira.woff2", [0x20A6], ["tnum"])
make(nm / "@fontsource/young-serif/files/young-serif-latin-400-normal.woff2", "young-serif.woff2", latin, ["kern", "liga"], True)
