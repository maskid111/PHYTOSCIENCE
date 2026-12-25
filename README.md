# Phytoscience Stem Cell Therapy store

A fast static shop with an admin panel, mobile first. Customers fill a cart, enter delivery details,
and the full order opens ready to send in WhatsApp. No online payment, no server.

## Run it

    npm install
    npm run dev        # local site
    npm run build      # type-checks, then writes the finished site to dist/
    npm test           # prices, totals, filters, WhatsApp message
    npm run preview    # serve dist/, then in another terminal:
    npm run test:e2e   # full order journey on a phone-sized browser (needs Playwright)

`dist/` is plain files and can go on any host.

## Admin panel

Open `/admin/` on the site, on a phone or computer. Add, edit, reorder or remove
products, packages and package levels, upload pictures (including each product's slideshow), and change the home page words and contact details.
Each save is stored in this repository and the site rebuilds itself in a few minutes.
If a save contains a mistake, such as a package with no products, the site stays as it was
and the failed deployment's log on Vercel says what to fix.

To sign in, each person needs a GitHub account that can write to this repository, and an
access token: GitHub > Settings > Developer settings > Fine-grained tokens, this repository
only, with Contents set to "Read and write". Treat the token like a password.

## Publishing on Vercel

Import this repository at vercel.com/new and keep the suggested settings (Astro, `npm run build`,
`dist`). Vercel then republishes on every push, including saves from the admin panel. Connect the
domain under Settings > Domains, then redeploy once so share links use it.

## Adding a database later

The admin panel already stores everything customers see about the shop in `src/data/*.json`, with
pictures beside it, so a database is not needed to edit the site. If you add one, for example for
customer accounts or order history:

- Each product, package and level has a permanent `id` or `code`. Use it as the primary key.
- `products[].image` and `products[].gallery` hold picture paths, in slideshow order.
- `packages[].contents` links to products by `id`, with a quantity.
- All pages read products, packages and levels through `src/data/catalogue.ts`, and contact details
  through `src/config.ts`. Load from the database there and the pages stay as they are.

## Where things live

| What | File |
| --- | --- |
| Products and how to use them, packages, levels, home page words and slideshow order, contact details | `src/data/*.json` (edited by the admin panel) |
| Product and package pictures | `src/assets/packs/` |
| Home page pictures (fruit photos are from Unsplash, free to use commercially) | `src/assets/home/` |
| Boxes shown in the admin panel | `src/admin/config.ts` |
| Rules that stop a broken save | `problems()` in `src/data/catalogue.ts` |
| Wording of the order message | `src/lib/order.ts` |

"Let Google list the site" under Contact details is off until launch.
