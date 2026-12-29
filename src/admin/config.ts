import type { CmsConfig, Field } from '@sveltia/cms';

const stock: Field = {
  name: 'stock', label: 'Stock', widget: 'select', default: 'ask',
  options: [
    { value: 'ask', label: 'We confirm on WhatsApp' },
    { value: 'in', label: 'In stock' },
    { value: 'out', label: 'Out of stock (cannot be ordered)' },
  ],
};
const address: Field = {
  name: 'id', label: 'Web address', widget: 'string',
  pattern: ['^[a-z0-9]+(-[a-z0-9]+)*$', 'Use small letters, numbers and dashes only, like crystal-cell'],
  hint: 'Small letters and dashes, like crystal-cell. Do not change it later: packages and shared links use it.',
};

/** The boxes shown at /admin/. Each file saves to src/data, then the site rebuilds itself. */
export const config = (logo: string): CmsConfig => ({
  load_config_file: false,
  // No branch named, so it always saves to the repository's main (default) branch.
  // api_root is this site: api/admin.js checks the login and passes requests on to GitHub.
  backend: { name: 'github', repo: 'maskid111/PHYTOSCIENCE', api_root: location.origin, auth_methods: ['token'] },
  app_title: 'Phytoscience admin',
  logo: { src: logo },
  media_folder: '/src/assets/packs',
  public_folder: '/src/assets/packs',
  // Vercel refuses a save over 4.5 MB, and phone photos are often bigger, so they are shrunk first.
  media_libraries: { default: { config: { max_file_size: 30_000_000, transformations: { raster_image: { format: 'webp', quality: 88, width: 1800, height: 1800 } } } } },
  collections: [
    {
      name: 'shop', label: 'Shop', icon: 'storefront',
      files: [
        {
          name: 'products', label: 'Products', icon: 'inventory_2', file: 'src/data/products.json',
          fields: [{
            name: 'products', label: 'Products', label_singular: 'Product', widget: 'list', collapsed: true, summary: '{{fields.name}}',
            hint: 'The site shows them in this order.',
            fields: [
              { name: 'name', label: 'Name', widget: 'string' },
              address,
              { name: 'group', label: 'Section of the shop', widget: 'select', options: ['Nutrition', 'Skincare', 'More products'], default: 'Nutrition' },
              { name: 'image', label: 'Main picture', widget: 'image', required: false, hint: 'A clear front view, used for small pictures and packages. A PNG with no background looks best.' },
              { name: 'gallery', label: 'Slideshow photos', widget: 'image', multiple: true, required: false, hint: 'Square photos work best. The first one is the home page slide. The second and fourth appear further down it.' },
              { name: 'photo', label: 'This is a real photo', widget: 'boolean', default: true, required: false, hint: 'Turn off for a drawing. Customers are then told it is one.' },
              { name: 'shape', label: 'Pack shape', widget: 'select', default: 'tall', options: [{ value: 'tall', label: 'Tall' }, { value: 'square', label: 'Square' }, { value: 'wide', label: 'Wide' }] },
              { name: 'background', label: 'Colour behind the picture', widget: 'color', default: '#eff6ea', required: false },
              { name: 'price', label: 'Price (₦)', widget: 'number', value_type: 'int', min: 0, required: false, hint: 'Numbers only. Leave empty to show "Price on request".' },
              stock,
              { name: 'summary', label: 'Short description', widget: 'text' },
              {
                name: 'facts', label: 'Details', label_singular: 'Detail', widget: 'list', required: false, collapsed: true, summary: '{{fields.label}}: {{fields.value}}',
                hint: 'Anything printed on the pack: pack size, ingredients, how to use, NAFDAC number.',
                fields: [{ name: 'label', label: 'Title', widget: 'string' }, { name: 'value', label: 'Text', widget: 'text' }],
              },
              {
                name: 'slide', label: 'Words on the home page slide', widget: 'object', required: false, collapsed: true,
                fields: [
                  { name: 'heading', label: 'Heading', widget: 'string', required: false, hint: 'Up to seven words looks best.' },
                  { name: 'text', label: 'Text under it', widget: 'text', required: false, hint: 'One or two short sentences. The slide stays longer when there is more to read.' },
                ],
              },
              {
                name: 'howTo', label: 'How to use', widget: 'object', required: false, collapsed: true,
                fields: [
                  { name: 'intro', label: 'Introduction', widget: 'text', required: false },
                  { name: 'steps', label: 'Steps', label_singular: 'Step', widget: 'list', required: false, field: { name: 'step', label: 'Step', widget: 'string' }, hint: 'One short step each. Start with a title and a colon to make it bold, like "Drink water: have a full glass."' },
                  { name: 'amountTitle', label: 'Heading for the amount', widget: 'string', required: false },
                  { name: 'amount', label: 'How much, and when', widget: 'text', required: false, hint: 'One point per line. While it is empty, customers are told to follow the pack.' },
                  { name: 'careTitle', label: 'Heading for the precautions', widget: 'string', required: false },
                  { name: 'care', label: 'Before you use it', widget: 'text', required: false, hint: 'Allergies, medicines and storage. One point per line.' },
                ],
              },
              { name: 'unit', label: 'Sold as', widget: 'object', fields: [{ name: 'one', label: 'One', widget: 'string', default: 'pack' }, { name: 'many', label: 'More than one', widget: 'string', default: 'packs' }] },
              { name: 'search', label: 'Other search words', widget: 'string', required: false, hint: 'Other spellings customers may type.' },
            ],
          }],
        },
        {
          name: 'packages', label: 'Packages', icon: 'package_2', file: 'src/data/packages.json',
          fields: [{
            name: 'packages', label: 'Packages', label_singular: 'Package', widget: 'list', collapsed: true, summary: '{{fields.code}}: ₦{{fields.price}}',
            hint: 'The site shows the cheapest first.',
            fields: [
              { name: 'code', label: 'Code', widget: 'string', pattern: ['^[A-Za-z0-9-]+$', 'Letters, numbers and dashes only, like B1'], hint: 'Like B1. Each package needs its own.' },
              { name: 'tier', label: 'Level', widget: 'relation', collection: 'shop', file: 'levels', value_field: 'levels.*.id', display_fields: ['levels.*.name'], search_fields: ['levels.*.name'] },
              { name: 'image', label: 'Picture', widget: 'image', required: false, hint: 'A wide photo of the products inside. Leave out prices, so it stays right when they change. Leave empty to show a drawing.' },
              { name: 'price', label: 'Price (₦)', widget: 'number', value_type: 'int', min: 1, hint: 'Numbers only.' },
              stock,
              { name: 'promo', label: 'Show a Promo label', widget: 'boolean', default: false, required: false },
              { name: 'promoEnds', label: 'Last day of the promo', widget: 'datetime', type: 'date', format: 'YYYY-MM-DD', required: false, hint: 'Ordering stops at the end of this day. Leave empty for no end date.' },
              { name: 'summary', label: 'Short description', widget: 'text', required: false },
              {
                name: 'contents', label: 'What is inside', label_singular: 'Item', widget: 'list', min: 1, summary: '{{fields.qty}} x {{fields.product}}',
                fields: [
                  { name: 'product', label: 'Product', widget: 'relation', collection: 'shop', file: 'products', value_field: 'products.*.id', display_fields: ['products.*.name'], search_fields: ['products.*.name'] },
                  { name: 'qty', label: 'How many', widget: 'number', value_type: 'int', min: 1, default: 1 },
                ],
              },
            ],
          }],
        },
        {
          name: 'levels', label: 'Package levels', icon: 'stairs', file: 'src/data/levels.json',
          fields: [{
            name: 'levels', label: 'Levels', label_singular: 'Level', widget: 'list', collapsed: true, summary: '{{fields.name}}',
            hint: 'A level appears on the site once it has a package.',
            fields: [
              { name: 'name', label: 'Name', widget: 'string' },
              address,
              { name: 'heading', label: 'Page heading', widget: 'string' },
              { name: 'intro', label: 'Short introduction', widget: 'text' },
            ],
          }],
        },
        {
          name: 'home', label: 'Home page', icon: 'home', file: 'src/data/home.json',
          fields: [
            {
              name: 'welcome', label: 'First slide', widget: 'object', collapsed: false, required: false,
              fields: [
                { name: 'image', label: 'Picture of all the products', widget: 'image', required: false, hint: 'A wide picture. One with no background sits on the brand green. Remove it to open with a product instead.' },
                { name: 'heading', label: 'Heading', widget: 'string', required: false, hint: 'Up to seven words looks best.' },
                { name: 'text', label: 'Text under it', widget: 'text', required: false, hint: 'One or two short sentences.' },
              ],
            },
            { name: 'slider', label: 'Order of the slides after it', widget: 'relation', multiple: true, required: false, collection: 'shop', file: 'products', value_field: 'products.*.id', display_fields: ['products.*.name'], search_fields: ['products.*.name'], hint: 'Up to six products. To change the words on a slide, open that product.' },
            { name: 'aboutHeading', label: 'Heading under the slideshow', widget: 'string', hint: 'Next to the three photos further down.' },
            { name: 'aboutText', label: 'Text under that heading', widget: 'text' },
          ],
        },
        {
          name: 'testimonials', label: 'Testimonials', icon: 'reviews', file: 'src/data/testimonials.json',
          fields: [{
            name: 'testimonials', label: 'Testimonials', label_singular: 'Testimonial', widget: 'list', collapsed: true, required: false, summary: '{{fields.name}}',
            hint: 'Real customers only, with their permission. Good topics: ordering, delivery, packaging, taste, how skincare feels. Leave out anything about treating or curing an illness.',
            fields: [
              { name: 'name', label: 'Name', widget: 'string', hint: 'As the customer wants it shown, like Amina T.' },
              { name: 'place', label: 'Town', widget: 'string', required: false },
              { name: 'text', label: 'Their words', widget: 'text' },
              { name: 'product', label: 'Product they bought', widget: 'relation', required: false, collection: 'shop', file: 'products', value_field: 'products.*.id', display_fields: ['products.*.name'], search_fields: ['products.*.name'] },
              { name: 'photo', label: 'Photo of the customer', widget: 'image', required: false, hint: 'Only their own photo, with permission. Leave empty to show their initial.' },
            ],
          }],
        },
        {
          name: 'store', label: 'Contact details', icon: 'call', file: 'src/data/store.json',
          fields: [
            { name: 'whatsapp', label: 'WhatsApp number for orders', widget: 'string', pattern: ['^[+0-9 ]{11,18}$', 'Enter a full phone number'] },
            { name: 'phone', label: 'Phone number for calls', widget: 'string', pattern: ['^[+0-9 ]{11,18}$', 'Enter a full phone number'] },
            { name: 'email', label: 'Email', widget: 'string', type: 'email' },
            { name: 'launched', label: 'Let Google list the site', widget: 'boolean', default: false, required: false, hint: 'Turn on when everything is final.' },
          ],
        },
      ],
    },
  ],
});
