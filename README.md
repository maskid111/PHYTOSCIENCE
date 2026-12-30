# Phytoscience Stem Cell Therapy store

A fast shop with an admin panel, mobile first. Customers fill a cart, enter delivery details,
and the full order opens ready to send in WhatsApp. No online payment.

## Run it

    npm install
    npm run dev        # local site
    npm run build      # type-checks, then builds the site into dist/
    npm test           # prices, totals, filters, WhatsApp message
    npm run preview    # run the built site
    npm run test:e2e   # full order journey on a phone-sized browser (needs Playwright)

`npm run test:e2e` and `npm run test:admin` check the built site and the admin panel in a browser. They
use a stand-in for the database, never the real one.

## How it works

- **Database, pictures and login:** Supabase. `src/lib/supabase.ts` holds the project address and its
  publishable key, which are public by design. `supabase/setup.sql` creates the table, the picture
  storage and the rules on who may change what. Run it once, after creating the admin login.
- **Site:** Vercel builds each page from the database when it is asked for and keeps a copy for a moment,
  so saved changes show within seconds and no redeploy is needed.
- **If the database is empty or down:** the site shows the last content it loaded, or `src/data/defaults.json`.

## Admin panel

Open `/admin/` on a phone or computer and log in. Products, packages, levels, reviews, questions, page
text, the home page and contact details can all be edited. The first login copies `defaults.json`
into the database.

- **Another admin:** add the user in Supabase, then run
  `insert into public.admins select id from auth.users where email = 'them@example.com';`
- **Forgotten password:** in Supabase, open Authentication > Users and set a new one.

## Publishing on Vercel

Every push is published. No environment variables are needed. Connect the domain under
Settings > Domains, then redeploy once so share links use it.

## Where things live

| What | File |
| --- | --- |
| Loading content from the database | `src/data/content.ts` |
| Products, packages, prices and savings | `src/data/catalogue.ts` |
| What can be edited in the panel | `src/admin/schema.ts` |
| Order message | `src/lib/order.ts` |
| Titles and facts for Google | `src/lib/seo.ts` |
| Link preview pictures, drawn for each page | `src/lib/share.ts`, `src/lib/share-draw.ts` |
| Picture sizes | `src/lib/pictures.ts` |

"Let Google list the site" under Contact details is off until launch.
