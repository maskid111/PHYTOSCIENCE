import './admin.css';
import { h, icon, toast, ask } from './dom.ts';
import { access, addRow, changePassword, deleteRow, loadRows, patchRow, saveRow, signedIn, signIn, signOut, type Row } from './db.ts';
import { field, get, uploads } from './form.ts';
import { kinds, singles, type Kind, type Rows } from './schema.ts';
import { emblem, srcFor } from '../lib/pictures.ts';
import { naira } from '../data/catalogue.ts';
import { reviewText } from '../data/testimonials.ts';
import { SUPABASE_URL } from '../lib/supabase.ts';
import setupSql from '../../supabase/setup.sql?raw';

const root = document.getElementById('admin')!;
let all: Rows = {};
/** Set while an edit screen has changes that are not saved. Saves them, and says whether it worked. */
let unsaved: (() => Promise<boolean>) | null = null;
let here = '';

const logo = (size: number) => h('img', { src: srcFor(emblem, 240), alt: '', width: size, height: size });
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ---------- Log in

function loginScreen(message = '') {
  const problem = h('p', { class: 'problem', role: 'alert' }, message);
  const email = h('input', { id: 'email', type: 'email', autocomplete: 'username', required: true });
  const password = h('input', { id: 'password', type: 'password', autocomplete: 'current-password', required: true });
  const button = h('button', { class: 'btn main' }, 'Log in');
  root.className = 'gate';
  root.replaceChildren(h('main', { class: 'card' }, logo(84), h('h1', {}, 'Phytoscience admin'), h('p', {}, 'Log in to edit the site.'),
    h('form', { onsubmit: async (e: Event) => {
      e.preventDefault();
      problem.textContent = ''; button.disabled = true; button.textContent = 'Logging in…';
      try { await signIn(email.value, password.value); await start(); } catch (x) { problem.textContent = errorText(x); button.disabled = false; button.textContent = 'Log in'; }
    } },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'email' }, 'Email'), email),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'password' }, 'Password'), password),
      h('label', { class: 'tick' }, h('input', { type: 'checkbox', onchange: (e: Event) => { password.type = (e.target as HTMLInputElement).checked ? 'text' : 'password'; } }), 'Show password'),
      problem, button)));
}

function setupScreen() {
  const project = new URL(SUPABASE_URL).hostname.split('.')[0];
  root.className = 'gate';
  root.replaceChildren(h('main', { class: 'card wide' }, logo(72), h('h1', {}, 'One last step'), h('p', {}, 'The database is empty. Set it up once and the panel is ready.'),
    h('ol', { class: 'setup' },
      h('li', {}, h('button', { class: 'btn main', onclick: async (e: Event) => { try { await navigator.clipboard.writeText(setupSql); (e.target as HTMLElement).textContent = 'Copied'; } catch { toast('Copying is blocked here. Open the panel in Chrome or Safari.', true); } } }, 'Copy the setup code')),
      h('li', {}, h('a', { class: 'btn soft', href: `https://supabase.com/dashboard/project/${project}/sql/new`, target: '_blank', rel: 'noopener' }, 'Open the Supabase SQL Editor')),
      h('li', {}, 'Paste the code there and press Run.'),
      h('li', {}, h('button', { class: 'btn soft', onclick: () => start() }, 'I have done it, continue')))));
}

// ---------- Moving around

const nav = () => [...kinds.slice(0, 2), kinds.find((k) => k.id === 'reviews')!, singles[0], kinds.find((k) => k.id === 'levels')!, kinds.find((k) => k.id === 'faqs')!, kinds.find((k) => k.id === 'pages')!, singles[1]];
const link = (k: { id: string; label: string; icon: string }, short = k.label) => h('a', { href: `#/${k.id}`, 'data-nav': k.id }, icon(k.icon), h('span', {}, short));
const account = { id: 'account', label: 'Password and log out', icon: 'account' };

function shell() {
  root.className = 'shell';
  root.replaceChildren(
    h('aside', { class: 'side' }, h('a', { class: 'brand', href: '#/products' }, logo(44), h('b', {}, 'Phytoscience admin')),
      h('nav', { 'aria-label': 'Sections' }, nav().map((k) => link(k)), link(account)),
      h('a', { class: 'btn soft', href: '/', target: '_blank', rel: 'noopener' }, icon('site'), 'Open the site')),
    h('main', { id: 'screen', tabindex: '-1' }),
    h('nav', { class: 'tabs', 'aria-label': 'Main sections' }, nav().slice(0, 4).map((k) => link(k)), link({ id: 'more', label: 'More', icon: 'more' })));
}

const show = (...kids: any[]) => { const s = document.getElementById('screen')!; s.replaceChildren(...kids.flat(3).filter(Boolean)); scrollTo(0, 0); };
const top = (title: string, back?: string, ...actions: any[]) => h('header', { class: 'bar' }, back && h('a', { class: 'mini back', href: back, 'aria-label': 'Back' }, icon('left', 26)), h('h1', {}, title), actions);

async function route() {
  const hash = location.hash || '#/products';
  if (unsaved && hash !== here) {
    history.replaceState(null, '', here);
    const answer = await ask('Save your changes?', 'You have changes that are not saved yet.', [{ label: 'Save', value: 'save', kind: 'main' }, { label: 'Do not save', value: 'drop', kind: 'plain bad' }, { label: 'Keep editing', value: 'stay', kind: 'soft' }]);
    if (answer === 'save') { if (!(await unsaved?.())) return; } else if (answer !== 'drop') return;
    unsaved = null;
    location.hash = hash;
    return;
  }
  here = hash;
  const [, part, id] = hash.split('/');
  const tab = nav().slice(0, 4).some((k) => k.id === part) ? part : 'more';
  document.querySelectorAll<HTMLElement>('[data-nav]').forEach((a) => { if (a.dataset.nav === part || (a.closest('.tabs') && a.dataset.nav === tab)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const one = singles.find((k) => k.id === part);
  const kind = kinds.find((k) => k.id === part);
  if (one) editScreen(one, all.settings.find((r) => r.id === one.id)!, false);
  else if (part === 'more') moreScreen();
  else if (part === 'account') accountScreen();
  else if (kind && id === '+new' && kind.add) editScreen(kind, { collection: kind.id, id: '', position: Math.max(-1, ...all[kind.id].map((r) => r.position)) + 1, visible: true, data: kind.fresh!() }, true);
  else if (kind && id) { const row = all[kind.id].find((r) => r.id === id); if (row) editScreen(kind, row, false); else location.hash = `#/${kind.id}`; }
  else if (kind) listScreen(kind);
  else location.hash = '#/products';
}

// ---------- Lists

function listScreen(k: Kind) {
  const rows = k.id === 'packages' ? [...all[k.id]].sort((a, b) => (a.data.price ?? 0) - (b.data.price ?? 0)) : all[k.id];
  const shift = async (i: number, to: number) => {
    const before = rows.map((r) => r.position);
    rows.splice(to, 0, ...rows.splice(i, 1));
    const moved = rows.map((r, n) => ({ r, n })).filter(({ r, n }) => r.position !== n);
    moved.forEach(({ r, n }) => { r.position = n; });
    listScreen(k);
    document.querySelector<HTMLElement>(`[data-id="${rows[to].id}"] .mini:not(:disabled)`)?.focus();
    try { await Promise.all(moved.map(({ r, n }) => patchRow(r, { position: n }))); refreshSite(k.pages); }
    catch (e) { rows.splice(i, 0, ...rows.splice(to, 1)); rows.forEach((r, n) => { r.position = before[n]; }); listScreen(k); toast(errorText(e), true); }
  };
  show(top(k.label, undefined, k.add && h('a', { class: 'btn main', href: `#/${k.id}/+new` }, icon('plus'), `Add ${k.one}`)),
    h('p', { class: 'intro' }, k.intro),
    rows.length ? h('ul', { class: 'cards' }, rows.map((r, i) => {
      const pic = k.picture?.(r.data);
      const tags = [...(r.visible ? [] : ['Hidden']), ...(k.tags?.(r.data) ?? [])];
      return h('li', { 'data-id': r.id, class: r.visible ? '' : 'off' },
        h('a', { href: `#/${k.id}/${r.id}` },
          k.picture && (pic ? h('img', { src: srcFor(pic, 240), alt: '', loading: 'lazy' }) : h('i', {}, k.title(r.data, all)[0])),
          h('span', {}, h('b', {}, k.title(r.data, all)), k.note && h('small', {}, k.note(r.data, all)), tags.length > 0 && h('span', { class: 'tags' }, tags.map((t) => h('em', {}, t))))),
        k.sort && h('div', { class: 'tools' },
          h('button', { type: 'button', class: 'mini', 'aria-label': `Move ${k.title(r.data, all)} up`, disabled: i === 0, onclick: () => shift(i, i - 1) }, icon('up')),
          h('button', { type: 'button', class: 'mini', 'aria-label': `Move ${k.title(r.data, all)} down`, disabled: i === rows.length - 1, onclick: () => shift(i, i + 1) }, icon('down'))));
    })) : h('div', { class: 'none' }, h('p', {}, `No ${k.label.toLowerCase()} yet.`), k.add && h('a', { class: 'btn main', href: `#/${k.id}/+new` }, icon('plus'), `Add the first ${k.one}`)));
}

function moreScreen() {
  show(top('More'), h('ul', { class: 'cards menu' }, [...nav().slice(4), account].map((k) => h('li', {}, h('a', { href: `#/${k.id}` }, icon(k.icon, 24), h('span', {}, h('b', {}, k.label)), icon('right')))),
    h('li', {}, h('a', { href: '/', target: '_blank', rel: 'noopener' }, icon('site', 24), h('span', {}, h('b', {}, 'Open the site')), icon('right')))));
}

function accountScreen() {
  const a = h('input', { id: 'new1', type: 'password', autocomplete: 'new-password', minlength: 10, required: true });
  const b = h('input', { id: 'new2', type: 'password', autocomplete: 'new-password', required: true });
  const button = h('button', { class: 'btn main' }, 'Change password');
  show(top('Password and log out'),
    h('form', { class: 'panel', onsubmit: async (e: Event) => {
      e.preventDefault();
      if (a.value !== b.value) return toast('The two passwords are not the same.', true);
      button.disabled = true;
      try { await changePassword(a.value); toast('Password changed.'); a.value = b.value = ''; } catch (x) { toast(errorText(x), true); }
      button.disabled = false;
    } },
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'new1' }, 'New password'), a, h('p', { class: 'hint' }, 'At least 10 characters.')),
      h('div', { class: 'field' }, h('label', { class: 'label', for: 'new2' }, 'Type it again'), b), button),
    h('div', { class: 'panel' }, h('button', { class: 'btn soft', onclick: async () => { await signOut(); location.hash = ''; loginScreen(); } }, 'Log out')));
}

// ---------- Editing

/** How it will look on the site, drawn from what is typed, before saving. */
function preview(k: Kind, d: any): HTMLElement | null {
  const pic = (p: any) => (p ? h('img', { src: srcFor(p, 480), alt: '' }) : h('div', { class: 'blank' }, 'No picture yet'));
  const price = d.price > 0 ? naira(Number(d.price)) : k.id === 'products' ? 'Price on request' : 'No price yet';
  if (k.id === 'products') return h('div', { class: 'look' }, pic(d.gallery?.[0] ?? d.image), h('b', {}, d.name || 'Product name'), h('strong', {}, price), h('p', {}, d.summary), h('span', { class: 'fake' }, d.stock === 'out' ? 'Out of stock' : d.price > 0 ? 'Add to cart' : 'Ask for price'));
  if (k.id === 'packages') return h('div', { class: 'look' }, pic(d.image), h('b', {}, k.title(d, all)), h('strong', {}, price), h('ul', {}, all.products.flatMap((p) => { const q = Number(d.contents?.find((c: any) => c.product === p.id)?.qty ?? 0); return q ? [h('li', {}, `${q} ${q === 1 ? p.data.unit?.one || 'pack' : p.data.unit?.many || 'packs'} ${p.data.name}`)] : []; })), h('span', { class: 'fake' }, d.stock === 'out' ? 'Out of stock' : 'Add to cart'));
  if (k.id === 'reviews') { const all = reviewText(d.text).replace(/\s+/g, ' '); const long = all.length > 170; return h('div', { class: 'look quote' }, d.shots?.[0] && h('img', { class: 'chat-shot', src: srcFor(d.shots[0], 480), alt: '' }), (d.text || !d.shots?.length) && h('p', {}, long ? `${all.slice(0, 170).replace(/\s+\S*$/, '')}…` : all || 'Their words'), long && h('u', {}, 'Read the full review'), h('b', {}, d.name || 'Name'), h('small', {}, d.place)); }
  return null;
}

function editScreen(k: Kind, row: Row, isNew: boolean) {
  const draft: Row = structuredClone(row);
  const listed = kinds.includes(k);
  const back = listed ? `#/${k.id}` : undefined;
  const save = h('button', { type: 'button', class: 'btn main', onclick: () => submit() }, isNew ? `Add ${k.one}` : 'Save');
  const state = h('span', { class: 'state', role: 'status' }, isNew ? 'Not added yet' : 'No changes');
  const looks = h('div', { class: 'looks' });
  const look = () => { const p = preview(k, draft.data); if (p) looks.replaceChildren(h('h2', {}, 'How it looks'), p); };
  const changed = () => { unsaved = submit; state.textContent = 'Not saved yet'; root.classList.add('dirty'); look(); };
  const cx = { all, changed };

  async function submit(): Promise<boolean> {
    const stop = (message: string, key?: string) => {
      toast(message, true);
      const el = key && document.querySelector<HTMLElement>(`#screen [data-key="${key}"]`);
      if (el) { el.closest('details')?.setAttribute('open', ''); el.focus(); el.scrollIntoView({ block: 'center' }); }
      return false;
    };
    if (uploads.busy) return stop('A picture is still uploading. Wait a moment, then save.');
    for (const f of k.groups.flatMap((g) => g.fields)) {
      const v = get(draft.data, f.key);
      if (typeof v === 'string') { const t = v.trim(); if (t !== v) k.id && (f.key.includes('.') ? 0 : (draft.data[f.key] = t)); }
      if (f.need && (v === null || v === undefined || v === '' || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length))) return stop(`Fill in "${f.label}" first.`, f.key);
    }
    const wrong = k.check?.(draft.data, all, draft.id);
    if (wrong) return stop(wrong);
    if (isNew) {
      const base = k.newId!(draft.data);
      if (!base) return stop('Use letters or numbers in the name.');
      let id = base;
      for (let i = 2; all[k.id].some((r) => r.id === id); i++) id = `${base}-${i}`;
      draft.id = id;
    }
    save.disabled = true; save.textContent = 'Saving…';
    try {
      const { collection, id, position, visible, data } = draft;
      await (isNew ? addRow : saveRow)({ collection, id, position, visible, data });
    } catch (e) {
      if (isNew) draft.id = '';
      save.disabled = false; save.textContent = isNew ? `Add ${k.one}` : 'Save';
      return stop(errorText(e));
    }
    const rows = all[draft.collection];
    const at = rows.findIndex((r) => r.id === draft.id);
    const saved = structuredClone(draft);
    if (at < 0) rows.push(saved); else rows[at] = saved;
    unsaved = null; root.classList.remove('dirty');
    toast(draft.visible ? 'Saved. The site shows it in a few seconds.' : 'Saved. It is hidden from the site.');
    refreshSite([...k.pages, ...(k.page && draft.visible ? [k.page(draft.id)] : [])]);
    save.disabled = false; save.textContent = 'Save'; state.textContent = 'All changes saved';
    if (isNew) { here = `#/${k.id}/${draft.id}`; history.replaceState(null, '', here); editScreen(k, saved, false); }
    return true;
  }

  const remove = async () => {
    const why = k.keep?.(row.id, all);
    const name = k.title(row.data, all);
    if (why) return void ask(`${name} cannot be deleted yet`, why, [{ label: 'OK', value: 'ok', kind: 'main' }]);
    if ((await ask(`Delete ${name}?`, 'It is removed from the site for good. This cannot be undone.', [{ label: 'Delete', value: 'yes', kind: 'danger' }, { label: 'Keep it', value: 'no', kind: 'soft' }])) !== 'yes') return;
    try {
      await deleteRow(row);
      all[k.id].splice(all[k.id].findIndex((r) => r.id === row.id), 1);
      unsaved = null; root.classList.remove('dirty');
      toast(`${name} is deleted.`); refreshSite(k.pages); location.hash = `#/${k.id}`;
    } catch (e) { toast(errorText(e), true); }
  };
  const copy = () => {
    const data = structuredClone(draft.data);
    if ('name' in data) data.name = `${data.name} copy`;
    if ('code' in data) data.code = '';
    here = `#/${k.id}/+new`; history.replaceState(null, '', here);
    editScreen(k, { ...row, id: '', position: Math.max(...all[k.id].map((r) => r.position)) + 1, visible: true, data }, true);
    changed();
    toast(`This is a copy. Change what you need, then add it.`);
  };

  unsaved = null; root.classList.remove('dirty');
  const shown = k.hide && h('label', { class: 'switch panel' }, h('span', {}, h('b', {}, 'Show on the site'), h('small', {}, 'Switch off to hide it without deleting it.')),
    h('input', { type: 'checkbox', role: 'switch', checked: draft.visible, onchange: (e: Event) => { draft.visible = (e.target as HTMLInputElement).checked; changed(); } }));
  // A field like "Last day of the promo" appears when its switch is turned on.
  const drawGroup = (g: Kind['groups'][number]) => {
    const inside = h('div', { class: 'group-in' });
    const draw = () => inside.replaceChildren(...[g.hint && h('p', { class: 'hint' }, g.hint), ...g.fields.filter((f) => !f.only || f.only(draft.data)).map((f) => field(f, draft.data, cx))].filter(Boolean) as Node[]);
    draw();
    if (g.fields.some((f) => f.only)) inside.addEventListener('change', (e) => { if ((e.target as HTMLInputElement).type === 'checkbox') draw(); });
    return h('details', { class: 'group', open: g.open }, h('summary', {}, h('h2', {}, g.title), icon('down')), inside);
  };
  const page = !isNew && k.page?.(row.id);
  show(top(isNew ? `New ${k.one}` : k.title(row.data, all), back, page && row.visible && h('a', { class: 'btn soft', href: page, target: '_blank', rel: 'noopener' }, icon('site'), h('span', { class: 'big' }, 'See it on the site'), h('span', { class: 'small' }, 'See it'))),
    h('div', { class: 'edit' },
      h('div', { class: 'edit-main' }, shown, k.groups.map(drawGroup),
        listed && k.add && !isNew && h('div', { class: 'row end' }, k.id !== 'reviews' && k.id !== 'faqs' && h('button', { type: 'button', class: 'btn soft', onclick: copy }, `Copy this ${k.one}`), h('button', { type: 'button', class: 'btn plain bad', onclick: remove }, icon('bin'), `Delete this ${k.one}`))),
      looks),
    h('div', { class: 'savebar' }, state, save));
  look();
}

/** Asks for each changed page once, so the next visitor gets the new version. */
function refreshSite(paths: string[]) {
  setTimeout(() => { for (const p of new Set(paths)) fetch(p, { cache: 'reload' }).catch(() => {}); }, 2500);
}

// ---------- Start

async function start() {
  const state = await access();
  if (state === 'setup') return setupScreen();
  if (state === 'denied') { await signOut(); return loginScreen('This login is not allowed to edit the site.'); }
  root.className = 'gate';
  root.replaceChildren(h('p', { class: 'wait', role: 'status' }, 'Opening the panel…'));
  all = { products: [], packages: [], levels: [], reviews: [], faqs: [], pages: [], settings: [] };
  for (const r of await loadRows()) all[r.collection]?.push(r);
  shell();
  await route();
}

addEventListener('hashchange', () => { if (root.classList.contains('shell')) route(); });
addEventListener('beforeunload', (e) => { if (unsaved) e.preventDefault(); });
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key === 's' && root.classList.contains('shell')) { e.preventDefault(); unsaved?.(); } });

try { if (await signedIn()) await start(); else loginScreen(); }
catch (e) { root.className = 'gate'; root.replaceChildren(h('main', { class: 'card' }, logo(72), h('h1', {}, 'The panel could not open'), h('p', {}, errorText(e)), h('button', { class: 'btn main', onclick: () => location.reload() }, 'Try again'), h('button', { class: 'btn soft', onclick: async () => { await signOut(); location.reload(); } }, 'Log out'))); }
