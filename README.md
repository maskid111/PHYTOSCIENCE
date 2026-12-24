# Phytoscience Stem Cell Therapy store

A fast static shop, mobile first. Customers fill a cart, enter delivery details,
and the full order opens ready to send in WhatsApp. No online payment, no server.

## Run it

    npm install
    npm run dev        # local site
    npm run build      # type-checks, then writes the finished site to dist/
    npm test           # prices, totals, filters, WhatsApp message
    npm run preview    # serve dist/, then in another terminal:
    npm run test:e2e   # full order journey on a phone-sized browser (needs Playwright)

`dist/` is plain files and can go on any host.

## Where to change things

| What | File |
| --- | --- |
| Prices, stock, package contents, promo end dates | `src/data/catalogue.ts` |
| WhatsApp number, phone, email, launch switch | `src/config.ts` |
| Wording of the order message | `src/lib/order.ts` |
| Product pictures | `src/assets/packs/` (transparent PNG, same file name) |

- Sold out: set `stock: 'out'`. The buy button is replaced everywhere, including saved carts.
- Promo dates: set `promoEnds` on the package. It stops being orderable at the end of that day, Lagos time.
- Real photo added: replace the PNG and set `photo: true` on the product.

After any change, rebuild and upload `dist/` again. If a price changes, update the figures in `tests/store.test.ts` too.

## Before launch

`launched` in `src/config.ts` is `false`, which asks Google not to list the site.
Set it to `true` once `docs/questions-for-founder.md` is answered.
