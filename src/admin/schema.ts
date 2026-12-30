import { naira } from '../data/catalogue.ts';
import type { Picture } from '../lib/pictures.ts';
import type { Row } from './db.ts';

/** What the panel shows for each thing that can be edited. Add a field here and it appears in the panel. */
export interface Field {
  /** Where the value lives. Dots go deeper: "howTo.intro". */
  key: string; label: string; hint?: string; need?: boolean;
  type: 'text' | 'long' | 'money' | 'number' | 'pick' | 'switch' | 'picture' | 'pictures' | 'list' | 'lines' | 'contents' | 'products' | 'order' | 'colour' | 'date' | 'email' | 'phone';
  options?: [value: string, label: string][] | ((all: Rows) => [string, string][]);
  /** For 'list'. */
  fields?: Field[]; one?: string; name?: (x: any) => string; fixed?: boolean;
  only?: (x: any) => boolean;
  /** A switch that is on until someone turns it off. */
  on?: boolean;
}
export interface Group { title: string; hint?: string; fields: Field[]; open?: boolean }
export type Rows = Record<string, Row[]>;
export interface Kind {
  id: string; label: string; one: string; icon: string; intro: string;
  /** Can be put in order by hand. */
  sort?: boolean; hide?: boolean; add?: boolean;
  title: (d: any, all: Rows) => string; note?: (d: any, all: Rows) => string; picture?: (d: any) => Picture | null | undefined;
  tags?: (d: any) => string[];
  groups: Group[];
  fresh?: () => any; newId?: (d: any) => string;
  /** A reason it cannot be saved, or nothing. */
  check?: (d: any, all: Rows, id: string) => string | undefined;
  /** A reason it cannot be deleted, or nothing. */
  keep?: (id: string, all: Rows) => string | undefined;
  page?: (id: string) => string;
  /** Pages to refresh after a save. */
  pages: string[];
}

export const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-$/, '');
const unique = (word: string) => () => `${word}-${Date.now().toString(36)}`;
const stock: [string, string][] = [['ask', 'We confirm on WhatsApp'], ['in', 'In stock'], ['out', 'Out of stock (cannot be ordered)']];
const levelName = (id: string, all: Rows) => all.levels?.find((l) => l.id === id)?.data.name ?? '';
const packageName = (r: Row, all: Rows) => `${levelName(r.data.tier, all)} ${r.data.code}`.trim();
const LINK = 'To add a link, type [the words](/packages/).';

/** The site writes good words by itself. These replace them. */
const google: Group = { title: 'Google and link preview', hint: 'Optional. The site writes these by itself. Fill them in only to use your own words. The preview picture is made from the photo, name and price.', fields: [
  { key: 'seo.title', label: 'Title on Google', type: 'text', hint: 'Best under 60 letters.' }, { key: 'seo.description', label: 'Text under the title', type: 'long', hint: 'Best under 155 letters.' },
] };

export const kinds: Kind[] = [
  {
    id: 'products', label: 'Products', one: 'product', icon: 'products', intro: 'Tap a product to change anything about it. The site shows them in this order.',
    sort: true, hide: true, add: true,
    title: (d) => d.name || 'New product', note: (d) => (d.price > 0 ? naira(Number(d.price)) : 'Price on request'), picture: (d) => d.image ?? d.gallery?.[0],
    tags: (d) => (d.stock === 'out' ? ['Out of stock'] : []),
    groups: [
      { title: 'Main details', open: true, fields: [
        { key: 'name', label: 'Product name', type: 'text', need: true },
        { key: 'price', label: 'Price', type: 'money', hint: 'Leave empty to show "Price on request".' },
        { key: 'stock', label: 'Stock', type: 'pick', options: stock },
        { key: 'summary', label: 'Short description', type: 'long', hint: 'One or two sentences.' },
        { key: 'group', label: 'Section of the shop', type: 'pick', options: (all) => [...new Set(['Nutrition', 'Skincare', 'More products', ...(all.products ?? []).map((p) => p.data.group).filter(Boolean)])].map((g) => [g, g]) },
      ] },
      { title: 'Pictures', open: true, fields: [
        { key: 'image', label: 'Main picture', type: 'picture', hint: 'Used for small pictures and packages. A clear front view with no background looks best.' },
        { key: 'gallery', label: 'Slideshow photos', type: 'pictures', hint: 'Square photos work best. The first one is used most, and on the home page slides.' },
      ] },
      { title: 'Full description', hint: 'Customers tap a section to open it. The first one is already open.', fields: [
        { key: 'about.intro', label: 'Opening paragraph', type: 'long' },
        { key: 'about.sections', label: 'Sections', type: 'list', one: 'section', name: (x) => x.heading, fields: [{ key: 'heading', label: 'Heading', type: 'text' }, { key: 'text', label: 'Text', type: 'long', hint: 'Start a line with "- " for a list. Words before the first ":" on a line are made bold.' }] },
      ] },
      { title: 'Details', hint: 'Anything printed on the pack: pack size, ingredients, NAFDAC number.', fields: [
        { key: 'facts', label: 'Details', type: 'list', one: 'detail', name: (x) => x.label, fields: [{ key: 'label', label: 'Title', type: 'text' }, { key: 'value', label: 'Text', type: 'long' }] },
      ] },
      { title: 'How to use', hint: 'For a bold title, start a line like "Storage: Keep it dry."', fields: [
        { key: 'howTo.intro', label: 'Introduction', type: 'long' },
        { key: 'howTo.steps', label: 'Steps', type: 'lines', one: 'step' },
        { key: 'howTo.amountTitle', label: 'Heading for the amount', type: 'text' },
        { key: 'howTo.amount', label: 'Amount', type: 'long', hint: 'One point per line. If empty, customers are told to follow the pack.' },
        { key: 'howTo.careTitle', label: 'Heading for the precautions', type: 'text' },
        { key: 'howTo.care', label: 'Precautions', type: 'long', hint: 'One point per line.' },
      ] },
      { title: 'Words on the home page slide', fields: [
        { key: 'slide.heading', label: 'Heading', type: 'text', hint: 'If empty, the product name is used.' }, { key: 'slide.text', label: 'Text', type: 'long' },
      ] },
      { title: 'Extra settings', fields: [
        { key: 'unit.one', label: 'Sold as (one)', type: 'text', hint: 'Such as pack, box or bottle.' }, { key: 'unit.many', label: 'Sold as (many)', type: 'text', hint: 'Such as packs, boxes or bottles.' },
        { key: 'search', label: 'Other search words', type: 'text', hint: 'Other names or spellings customers may type.' },
        { key: 'shape', label: 'Pack shape', type: 'pick', options: [['tall', 'Tall'], ['square', 'Square'], ['wide', 'Wide']] },
        { key: 'background', label: 'Colour behind the main picture', type: 'colour' },
        { key: 'photo', label: 'The main picture is a real photo', type: 'switch', hint: 'Turn off for a drawing. Customers are then told it is one.' },
      ] },
      google,
    ],
    fresh: () => ({ name: '', price: null, stock: 'ask', summary: '', group: 'Nutrition', image: null, gallery: [], facts: [], about: { intro: '', sections: [] }, howTo: { intro: '', steps: [], amountTitle: '', amount: '', careTitle: '', care: '' }, slide: { heading: '', text: '' }, unit: { one: 'pack', many: 'packs' }, search: '', shape: 'tall', background: '#eff6ea', photo: true }),
    newId: (d) => slug(d.name),
    keep: (id, all) => {
      const inside = (all.packages ?? []).filter((p) => p.data.contents?.some((c: any) => c.product === id)).map((p) => packageName(p, all));
      return inside.length ? `It is inside ${new Intl.ListFormat('en').format(inside)}. Take it out of ${inside.length > 1 ? 'those packages' : 'that package'} first, or switch off "Show on the site" instead.` : undefined;
    },
    page: (id) => `/products/${id}/`, pages: ['/', '/shop/', '/how-to-use/', '/packages/'],
  },
  {
    id: 'packages', label: 'Packages', one: 'package', icon: 'packages', intro: 'Tap a package to change it. The site shows the cheapest first.',
    hide: true, add: true,
    title: (d, all) => `${levelName(d.tier, all)} ${d.code ?? ''}`.trim() || 'New package', note: (d) => (d.price > 0 ? naira(Number(d.price)) : 'No price yet'), picture: (d) => d.image,
    tags: (d) => [...(d.promo ? ['Promo'] : []), ...(d.stock === 'out' ? ['Out of stock'] : [])],
    groups: [
      { title: 'Main details', open: true, fields: [
        { key: 'tier', label: 'Level', type: 'pick', need: true, options: (all) => (all.levels ?? []).map((l) => [l.id, l.data.name]) },
        { key: 'code', label: 'Package code', type: 'text', need: true, hint: 'Short, like B1 or G3.' },
        { key: 'price', label: 'Price', type: 'money', need: true },
        { key: 'stock', label: 'Stock', type: 'pick', options: stock },
        { key: 'image', label: 'Picture', type: 'picture', hint: 'If empty, the site draws one from the product pictures.' },
      ] },
      { title: "What's inside", open: true, fields: [{ key: 'contents', label: 'Products and how many of each', type: 'contents', need: true }] },
      { title: 'Full description', hint: 'If you change what is inside the package, update this too.', fields: [
        { key: 'about.intro', label: 'Opening paragraph', type: 'long' },
        { key: 'about.sections', label: 'Sections', type: 'list', one: 'section', name: (x) => x.heading, fields: [{ key: 'heading', label: 'Heading', type: 'text' }, { key: 'text', label: 'Text', type: 'long', hint: 'Start a line with "- " for a list. Words before the first ":" on a line are made bold.' }] },
      ] },
      { title: 'Promo and short description', fields: [
        { key: 'promo', label: 'This is a promo package', type: 'switch' },
        { key: 'promoEnds', label: 'Last day of the promo', type: 'date', hint: 'After this day it can no longer be ordered. Leave empty for no end date.', only: (d) => d.promo },
        { key: 'summary', label: 'Short description', type: 'long', hint: 'If empty, the site lists what is inside.' },
      ] },
      google,
    ],
    fresh: () => ({ tier: '', code: '', price: null, stock: 'ask', promo: false, promoEnds: null, image: null, summary: '', about: { intro: '', sections: [] }, contents: [] }),
    newId: (d) => slug(`${d.tier}-${d.code}`),
    check: (d, all, id) => {
      if (!slug(d.code ?? '') || slug(d.code) !== d.code.toLowerCase()) return 'The package code can only use letters, numbers and dashes, like B1.';
      if (all.packages.some((p) => p.id !== id && p.data.code.toLowerCase() === d.code.toLowerCase())) return `Another package already uses the code ${d.code}.`;
      if (!(Number(d.price) > 0)) return 'Enter a price for this package.';
      if (!d.contents?.length) return 'Add at least one product to this package.';
    },
    page: (id) => `/packages/${id}/`, pages: ['/', '/packages/', '/compare/'],
  },
  {
    id: 'levels', label: 'Package levels', one: 'level', icon: 'levels', intro: 'Bronze, Silver and so on. A level shows on the site once it has a package.',
    sort: true, add: true, title: (d) => d.name || 'New level', note: (d) => d.heading,
    groups: [{ title: 'Level', open: true, fields: [
      { key: 'name', label: 'Name', type: 'text', need: true }, { key: 'heading', label: 'Heading on its page', type: 'text' }, { key: 'intro', label: 'Text under the heading', type: 'long' },
    ] }, google],
    fresh: () => ({ name: '', heading: '', intro: '' }), newId: (d) => slug(d.name),
    keep: (id, all) => { const n = (all.packages ?? []).filter((p) => p.data.tier === id).length; return n ? `${n} package${n > 1 ? 's are' : ' is'} still in this level. Move or delete ${n > 1 ? 'them' : 'it'} first.` : undefined; },
    page: (id) => `/packages/${id}/`, pages: ['/', '/packages/'],
  },
  {
    id: 'reviews', label: 'Reviews', one: 'review', icon: 'reviews', intro: 'What customers say. They all show on the Reviews page, and on the home page if you choose.',
    sort: true, hide: true, add: true, title: (d) => d.name || 'New review', note: (d) => d.text || 'Picture only', picture: (d) => d.photo ?? d.shots?.[0],
    tags: (d) => (d.home === false ? ['Not on the home page'] : []),
    groups: [{ title: 'Review', open: true, hint: 'Real customers only, with their permission. Good topics are ordering, delivery, packaging, taste and how skincare feels. Leave out anything about treating or curing an illness.', fields: [
      { key: 'name', label: 'Customer name', type: 'text', need: true, hint: 'As they want it shown, like Amina T.' },
      { key: 'home', label: 'Show on the home page', type: 'switch', on: true, hint: 'Recommended. If off, it only shows on the Reviews page.' },
      { key: 'text', label: 'Their words', type: 'long', hint: 'Long reviews are shortened, with a button to read the rest. You can leave this empty if you add a picture.' },
      { key: 'shots', label: 'Pictures', type: 'pictures', hint: 'WhatsApp chats, product photos and so on. Customers tap to see them in full. First crop or cover names, phone numbers, hospital details and anything private.' },
      { key: 'place', label: 'Town', type: 'text' },
      { key: 'product', label: 'Products they bought', type: 'products', hint: 'Tick all that apply, or leave empty.' },
      { key: 'photo', label: 'Photo of the customer', type: 'picture', hint: 'Only their own photo, with permission. If empty, their first letter is shown.' },
    ] }],
    fresh: () => ({ name: '', text: '', place: '', product: '', photo: null, shots: [], home: true }), newId: unique('review'),
    check: (d) => (d.text?.trim() || d.shots?.length ? undefined : 'Type their words or add a picture.'),
    pages: ['/', '/testimonials/'],
  },
  {
    id: 'faqs', label: 'Questions and answers', one: 'question', icon: 'faqs', intro: 'Shown on the Help page, in this order.',
    sort: true, hide: true, add: true, title: (d) => d.question || 'New question', note: (d) => d.answer,
    groups: [{ title: 'Question', open: true, fields: [{ key: 'question', label: 'Question', type: 'text', need: true }, { key: 'answer', label: 'Answer', type: 'long', need: true, hint: LINK }] }],
    fresh: () => ({ question: '', answer: '' }), newId: unique('question'), pages: ['/help/'],
  },
  {
    id: 'pages', label: 'Page text', one: 'page', icon: 'pages', intro: 'The words on each page of the site.',
    title: (d) => d.title, note: (d) => d.intro,
    groups: [{ title: 'Page', open: true, fields: [
      { key: 'title', label: 'Heading', type: 'text', need: true }, { key: 'intro', label: 'First line', type: 'long', hint: LINK },
      { key: 'sections', label: 'Sections', type: 'list', one: 'section', name: (x) => x.heading || x.text?.slice(0, 40), fields: [{ key: 'heading', label: 'Heading', type: 'text' }, { key: 'text', label: 'Text', type: 'long', hint: `Leave an empty line between paragraphs. Start lines with "- " for a list. ${LINK}` }] },
    ] }, google],
    page: (id) => `/${id}/`, pages: [],
  },
];

const withText = ['chooser', 'about', 'steps', 'ask'];
const sectionNames: Record<string, string> = { products: 'Products', packages: 'Packages', chooser: 'Package chooser', 'how-to-use': 'How to use', about: 'About the shop', reviews: 'Reviews', steps: 'How to order', ask: 'Delivery and help forms' };
/** Pages with one form instead of a list. */
export const singles: Kind[] = [
  {
    id: 'home', label: 'Home page', one: 'home page', icon: 'home', intro: '', title: () => 'Home page',
    groups: [
      { title: 'First slide', open: true, fields: [
        { key: 'welcome.show', label: 'Show this slide', type: 'switch' }, { key: 'welcome.image', label: 'Picture', type: 'picture', hint: 'A wide picture with no background looks best.' },
        { key: 'welcome.heading', label: 'Heading', type: 'text' }, { key: 'welcome.text', label: 'Text', type: 'long' },
      ] },
      { title: 'Order of the product slides', hint: 'Each slide uses the product\'s first slideshow photo. Its words are under Products.', fields: [{ key: 'slider', label: 'Product slides', type: 'order' }] },
      { title: 'Sections of the page', open: true, hint: 'Move them up or down, or switch one off.', fields: [
        { key: 'sections', label: 'Sections', type: 'list', fixed: true, one: 'section', name: (x) => `${sectionNames[x.id] ?? x.id}${x.show ? '' : ' (off)'}`, fields: [
          { key: 'show', label: 'Show this section', type: 'switch' }, { key: 'heading', label: 'Heading', type: 'text' },
          { key: 'text', label: 'Text', type: 'long', only: (x) => withText.includes(x.id), hint: LINK },
          { key: 'steps', label: 'Steps', type: 'list', one: 'step', name: (x) => x.title, only: (x) => x.id === 'steps', fields: [{ key: 'title', label: 'Title', type: 'text' }, { key: 'text', label: 'Text', type: 'long' }] },
        ] },
      ] },
      google,
    ],
    page: () => '/', pages: ['/'],
  },
  {
    id: 'store', label: 'Contact details', one: 'contact details', icon: 'store', intro: '', title: () => 'Contact details',
    groups: [
      { title: 'How customers reach you', open: true, fields: [
        { key: 'whatsapp', label: 'WhatsApp number for orders', type: 'phone', need: true, hint: 'Every order and question goes to this number.' },
        { key: 'phone', label: 'Phone number for calls', type: 'phone', need: true }, { key: 'email', label: 'Email', type: 'email', need: true },
      ] },
      { title: 'Consultation and footer', open: true, fields: [
        { key: 'consult', label: 'Text above the consultation button', type: 'long', hint: 'Shown at the end of every "How to use".' }, { key: 'consultButton', label: 'Words on the button', type: 'text' },
        { key: 'footer', label: 'Text at the bottom of every page', type: 'long' },
      ] },
      { title: 'Google', fields: [{ key: 'launched', label: 'Let Google list the site', type: 'switch', hint: 'Turn on when everything is final.' }] },
    ],
    check: (d) => { for (const k of ['whatsapp', 'phone']) if (!/^(?:\+?234|0)[789][01]\d{8}$/.test(String(d[k]).replace(/[\s()-]/g, ''))) return `Enter a full Nigerian mobile number, like 0803 123 4567. Check the ${k === 'phone' ? 'phone' : 'WhatsApp'} number.`; },
    page: () => '/contact/', pages: ['/', '/contact/'],
  },
];
