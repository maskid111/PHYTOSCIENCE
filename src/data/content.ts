/**
 * Everything the admin panel edits, loaded from the database. Runs on the server only.
 * defaults.json is what the site started with. It fills any gaps, and stands in while the
 * database is empty or cannot be reached.
 */
import saved from './defaults.json' with { type: 'json' };
import { setCatalogue, type RawCatalogue } from './catalogue.ts';
import { setStore, type RawStore } from '../config.ts';
import type { Picture } from '../lib/pictures.ts';
import { SUPABASE_URL, SUPABASE_KEY } from '../lib/supabase.ts';

type Seo = { title?: string | null; description?: string | null } | null;
export interface Page { seo?: Seo; title: string; intro: string; sections: { heading: string; text: string }[] }
export interface Review { id: string; name: string; place?: string | null; text?: string; product?: string | string[] | null; photo?: Picture | null;
  /** Screenshots of the chat with the customer. */
  shots?: Picture[] | null;
  /** Shown on the home page unless switched off. */
  home?: boolean }
export interface Faq { id: string; question: string; answer: string }
export interface HomeSection { id: string; show: boolean; heading: string; text: string; steps?: { title: string; text: string }[] }
export interface Home { seo?: Seo; welcome: { show: boolean; image: Picture | null; heading: string; text: string }; slider: string[]; sections: HomeSection[] }
export interface Content extends RawCatalogue { reviews: Review[]; faqs: Faq[]; pages: Record<string, Page>; home: Home; store: RawStore }
export interface Row { collection: string; id: string; visible: boolean; data: any }

export const defaults = saved as unknown as Content;
export let content = defaults;

export function apply(next: Content) {
  content = next;
  setCatalogue(next);
  setStore(next.store);
}

/** Items saved before long descriptions existed get the supplied one, until they are saved in the panel. */
export function withAbout<T extends { collection: string; id: string; data: any }>(row: T): T {
  if ((row.collection !== 'products' && row.collection !== 'packages') || row.data?.about !== undefined) return row;
  const about = defaults[row.collection].find((x) => x.id === row.id)?.about;
  return about ? { ...row, data: { ...row.data, about } } : row;
}

/** Database rows, already in display order, as content. No rows at all means the panel has not been opened yet. */
export function fromRows(rows: Row[]): Content {
  if (!rows.length) return defaults;
  const list = (name: string) => rows.filter((r) => r.collection === name).map((r) => ({ ...withAbout(r).data, id: r.id, hidden: !r.visible }));
  const shown = (name: string) => list(name).filter((x) => !x.hidden);
  const setting = (id: string) => rows.find((r) => r.collection === 'settings' && r.id === id)?.data;
  const home = { ...defaults.home, ...setting('home') };
  const pages = Object.fromEntries(Object.entries(defaults.pages).map(([id, page]) => [id, { ...page, ...rows.find((r) => r.collection === 'pages' && r.id === id)?.data }]));
  return {
    products: list('products'),
    packages: shown('packages'),
    levels: list('levels'),
    reviews: shown('reviews').filter((r) => r.name?.trim() && (r.text?.trim() || r.shots?.length)),
    faqs: shown('faqs').filter((f) => f.question?.trim() && f.answer?.trim()),
    pages,
    // A section added to the site later still appears, at the end.
    home: { ...home, sections: [...home.sections, ...defaults.home.sections.filter((s) => !home.sections.some((h: HomeSection) => h.id === s.id))] },
    store: { ...defaults.store, ...setting('store') },
  };
}

const FRESH_MS = 2000;
let loadedAt = 0;
let loading: Promise<boolean> | undefined;

async function load() {
  try {
    const url = process.env.SUPABASE_URL ?? SUPABASE_URL;
    const answer = await fetch(`${url}/rest/v1/entries?select=collection,id,visible,data&order=position,id&limit=1000`, { headers: { apikey: SUPABASE_KEY }, signal: AbortSignal.timeout(4000) });
    // 404: the tables are not set up yet.
    if (!answer.ok && answer.status !== 404) throw new Error(`database answered ${answer.status}`);
    apply(fromRows(answer.ok ? await answer.json() : []));
    loadedAt = Date.now();
    return true;
  } catch (e) {
    console.error('Showing the last content we have:', e);
    return false;
  }
}

/** Loads the newest content unless we just did. False means what we have may be old. */
export const refresh = () => {
  if (Date.now() - loadedAt < FRESH_MS) return Promise.resolve(true);
  return (loading ??= load().finally(() => { loading = undefined; }));
};

apply(defaults);
