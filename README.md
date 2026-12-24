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
products, packages and package levels, upload pictures, and change contact details.
Each save is stored in this repository and the site rebuilds itself in a few minutes.
If a save contains a mistake, such as a package with no products, the site stays as it was
and the Actions tab on GitHub says what to fix.

To sign in, each person needs a GitHub account that can write to this repository, and an
access token: GitHub > Settings > Developer settings > Fine-grained tokens, this repository
only, with Contents set to "Read and write". Treat the token like a password.

## Publishing on GitHub

In the repository: Settings > Pages > Source > "GitHub Actions". Then Actions > Publish site >
Run workflow. After that it publishes on every change to the default branch. The link is public.
A custom domain can be added on the same Pages screen.

## Where things live

| What | File |
| --- | --- |
| Products, packages, levels, contact details | `src/data/*.json` (edited by the admin panel) |
| Product pictures | `src/assets/packs/` |
| Boxes shown in the admin panel | `src/admin/config.ts` |
| Rules that stop a broken save | `problems()` in `src/data/catalogue.ts` |
| Wording of the order message | `src/lib/order.ts` |

"Let Google list the site" under Contact details is off until launch.
