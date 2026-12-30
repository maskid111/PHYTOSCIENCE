import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../lib/supabase.ts';
import { withAbout } from '../data/content.ts';
import saved from '../data/defaults.json' with { type: 'json' };

const db = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { storageKey: 'phyto-admin', detectSessionInUrl: false } });
export interface Row { collection: string; id: string; position: number; visible: boolean; data: any }

/** A message for the person using the panel, in plain words. */
export class Problem extends Error {}
const explain = (e: { message?: string; code?: string; status?: number | string; name?: string }) => {
  const m = e.message ?? '';
  if (/fetch|network|load failed/i.test(m)) return 'No connection. Check your internet and try again. Nothing you typed is lost.';
  if (/jwt|token.*expired|not authenticated/i.test(m) || e.status === 401) return 'You have been logged out. Open the panel in a new tab, log in, then come back and save again.';
  if (e.code === '42501' || /row-level security|unauthorized/i.test(m)) return 'This login is not allowed to make changes.';
  if (e.code === '23505') return 'Something with this name already exists. Change the name and try again.';
  return `That did not work: ${m || 'unknown problem'}`;
};
const must = <T>({ data, error }: { data: T; error: any }) => { if (error) throw new Problem(explain(error)); return data; };

export const signedIn = async () => (await db.auth.getSession()).data.session?.user.email ?? null;
export async function signIn(email: string, password: string) {
  const { error } = await db.auth.signInWithPassword({ email: email.trim(), password });
  if (!error) return;
  if (error.code === 'invalid_credentials') throw new Problem('That email or password is not right.');
  if (error.status === 429) throw new Problem('Too many tries. Wait a few minutes, then try again.');
  if (error.code === 'email_not_confirmed') throw new Problem('This login is not confirmed yet. In Supabase, open Authentication > Users and confirm it.');
  throw new Problem(explain(error));
}
export const signOut = () => db.auth.signOut({ scope: 'local' });
export async function changePassword(password: string) {
  const { error } = await db.auth.updateUser({ password });
  if (error?.code === 'same_password') throw new Problem('That is already your password. Choose a new one.');
  must({ data: null, error });
}

/** 'setup' = the database script has not been run. 'denied' = a login that is not an admin. */
export async function access(): Promise<'ok' | 'setup' | 'denied'> {
  const { data, error } = await db.rpc('is_admin');
  if (error?.code === 'PGRST202') return 'setup';
  return must({ data, error }) ? 'ok' : 'denied';
}

export async function loadRows(): Promise<Row[]> {
  const read = async () => must(await db.from('entries').select('collection,id,position,visible,data').order('position').order('id').limit(1000)) as Row[];
  const rows = await read();
  if (rows.length) return rows.map(withAbout);
  // First time: put everything already on the site into the database, all or nothing.
  const { pages, home, store, ...lists } = saved;
  const all: Row[] = Object.entries(lists).flatMap(([collection, items]) => (items as { id: string }[]).map(({ id, ...data }, position) => ({ collection, id, position, visible: true, data })));
  Object.entries(pages).forEach(([id, data], position) => all.push({ collection: 'pages', id, position, visible: true, data }));
  all.push({ collection: 'settings', id: 'home', position: 0, visible: true, data: home }, { collection: 'settings', id: 'store', position: 1, visible: true, data: store });
  must(await db.from('entries').insert(all));
  return read();
}

const stamp = () => ({ updated_at: new Date().toISOString() });
export const addRow = async (row: Row) => { must(await db.from('entries').insert({ ...row, ...stamp() })); };
export const saveRow = async (row: Row) => { must(await db.from('entries').upsert({ ...row, ...stamp() })); };
export const patchRow = async (row: Row, change: Partial<Row>) => { must(await db.from('entries').update({ ...change, ...stamp() }).eq('collection', row.collection).eq('id', row.id)); };
export const deleteRow = async (row: Row) => { must(await db.from('entries').delete().eq('collection', row.collection).eq('id', row.id)); };

export async function uploadFile(name: string, body: Blob) {
  must(await db.storage.from('pictures').upload(name, body, { contentType: body.type, cacheControl: '31536000' }));
}
