import { h, icon, toast } from './dom.ts';
import { uploadPicture } from './upload.ts';
import { srcFor, type Picture } from '../lib/pictures.ts';
import type { Field, Rows } from './schema.ts';

export const get = (o: any, key: string) => key.split('.').reduce((x, k) => x?.[k], o);
export const set = (o: any, key: string, v: unknown) => {
  const parts = key.split('.');
  const last = parts.pop()!;
  parts.reduce((x, k) => (x[k] ??= {}), o)[last] = v;
};
interface Context { all: Rows; changed: () => void }
let n = 0;
/** How many pictures are still uploading. Saving waits for them. */
export const uploads = { busy: 0 };

const mini = (name: string, label: string, onclick: () => void, off = false) => h('button', { type: 'button', class: 'mini', 'aria-label': label, title: label, disabled: off, onclick }, icon(name, 20));
const move = <T>(list: T[], from: number, to: number) => { list.splice(to, 0, ...list.splice(from, 1)); };

async function choose(files: FileList | null, add: (p: Picture) => void, busy: (on: boolean) => void) {
  if (!files?.length) return;
  uploads.busy++; busy(true);
  for (const f of files) {
    try { add(await uploadPicture(f)); } catch (e) { toast((e as Error).message, true); }
  }
  uploads.busy--; busy(false);
}
const fileButton = (label: string, multiple: boolean, add: (p: Picture) => void) => {
  const words = h('span', {}, label);
  const input = h('input', { type: 'file', accept: 'image/*', multiple, class: 'sr', onchange: async () => { await choose(input.files, add, (on) => { words.textContent = on ? 'Uploading…' : label; box.classList.toggle('busy', on); input.disabled = on; }); input.value = ''; } });
  const box = h('label', { class: 'btn soft file' }, input, icon('photo'), words);
  return box;
};

/** One field: label, hint and the right control for its type. Changes are written straight into `data`. */
export function field(f: Field, data: any, cx: Context): HTMLElement {
  const id = `f${++n}`;
  const value = () => get(data, f.key);
  const put = (v: unknown) => { set(data, f.key, v); cx.changed(); };
  const label = h('label', { for: id, class: 'label' }, f.label, f.need && h('span', { class: 'need' }, 'needed'));
  const hint = f.hint && h('p', { class: 'hint', id: `${id}h` }, f.hint);
  const aria = { id, 'aria-describedby': f.hint ? `${id}h` : undefined, 'data-key': f.key };
  const wrap = (...kids: any[]) => h('div', { class: 'field' }, label, kids, hint);
  const group = (...kids: any[]) => h('div', { class: 'field', role: 'group', 'aria-label': f.label, 'data-key': f.key }, h('p', { class: 'label' }, f.label, f.need && h('span', { class: 'need' }, 'needed')), hint, kids);
  /** A part that redraws itself when its list changes. */
  const live = (draw: () => any[]) => { const box = h('div', { class: 'live' }); const again = () => box.replaceChildren(...draw().flat(9).filter(Boolean)); again(); return { box, again }; };

  switch (f.type) {
    case 'long': {
      const t = h('textarea', { ...aria, rows: 3, value: value() ?? '', oninput: () => { put(t.value); fit(); } });
      const fit = () => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; };
      new ResizeObserver((_, o) => { if (t.offsetWidth) { fit(); o.disconnect(); } }).observe(t);
      return wrap(t);
    }
    case 'money': case 'number': {
      const show = (v: unknown) => (Number(v) > 0 ? Number(v).toLocaleString('en-NG') : '');
      const i = h('input', { ...aria, inputmode: 'numeric', autocomplete: 'off', value: show(value()), oninput: () => { const d = i.value.replace(/\D/g, '').slice(0, 11); put(d ? Number(d) : null); i.value = show(d); } });
      return wrap(f.type === 'money' ? h('div', { class: 'money' }, h('span', { 'aria-hidden': 'true' }, '₦'), i) : i);
    }
    case 'products': {
      // A review saved before this was a list holds a single product.
      const chosen = () => [value() ?? []].flat().filter(Boolean) as string[];
      return group(h('div', { class: 'ticks' }, cx.all.products.map((p) => {
        const i = h('input', { type: 'checkbox', value: p.id, checked: chosen().includes(p.id), onchange: () => put(cx.all.products.map((x) => x.id).filter((x) => (x === p.id ? i.checked : chosen().includes(x)))) });
        return h('label', { class: 'tick' }, i, p.data.name);
      })));
    }
    case 'pick': {
      const options = typeof f.options === 'function' ? f.options(cx.all) : f.options!;
      const s = h('select', { ...aria, onchange: () => put(s.value) }, !options.some(([v]) => v === value()) && h('option', { value: '' }, 'Choose'), options.map(([v, l]) => h('option', { value: v }, l)));
      s.value = value() ?? '';
      return wrap(s);
    }
    case 'switch': {
      const i = h('input', { ...aria, type: 'checkbox', role: 'switch', checked: value() ?? f.on ?? false, onchange: () => put(i.checked) });
      return h('div', { class: 'field' }, h('label', { class: 'switch' }, h('span', {}, f.label), i), hint);
    }
    case 'colour': {
      const i = h('input', { ...aria, type: 'color', value: value() || '#eff6ea', oninput: () => put(i.value) });
      return wrap(i);
    }
    case 'date': { const i = h('input', { ...aria, type: 'date', value: value() ?? '', onchange: () => put(i.value || null) }); return wrap(i); }
    case 'picture': {
      const { box, again } = live(() => {
        const p = value() as Picture | null;
        return [
          p && h('img', { class: 'shot', src: srcFor(p, 480), alt: 'Current picture', style: `aspect-ratio:${p.w}/${p.h}` }),
          h('div', { class: 'row' }, fileButton(p ? 'Change picture' : 'Add a picture', false, (x) => { put(x); again(); }), p && h('button', { type: 'button', class: 'btn plain', onclick: () => { put(null); again(); } }, 'Remove')),
        ];
      });
      return group(box);
    }
    case 'pictures': {
      const list = () => (value() as Picture[] | null) ?? [];
      const { box, again } = live(() => [
        h('ul', { class: 'shots' }, list().map((p, i) => h('li', {},
          h('img', { src: srcFor(p, 240), alt: `Photo ${i + 1}` }), i === 0 && h('span', { class: 'first' }, 'First'),
          h('div', { class: 'tools' },
            mini('left', `Move photo ${i + 1} earlier`, () => { const l = list(); move(l, i, i - 1); put(l); again(); }, i === 0),
            mini('right', `Move photo ${i + 1} later`, () => { const l = list(); move(l, i, i + 1); put(l); again(); }, i === list().length - 1),
            mini('bin', `Remove photo ${i + 1}`, () => { const l = list(); l.splice(i, 1); put(l); again(); }))))),
      ]);
      return group(box, fileButton('Add photos', true, (p) => { put([...list(), p]); again(); }));
    }
    case 'lines': {
      const list = () => (value() as string[] | null) ?? [];
      const { box, again } = live(() => [h('ol', { class: 'lines' }, list().map((line, i) => {
        const t = h('textarea', { rows: 2, 'aria-label': `${f.one} ${i + 1}`, value: line, oninput: () => { const l = list(); l[i] = t.value; put(l); } });
        return h('li', {}, t, h('div', { class: 'tools' },
          mini('up', `Move ${f.one} ${i + 1} up`, () => { const l = list(); move(l, i, i - 1); put(l); again(); }, i === 0),
          mini('down', `Move ${f.one} ${i + 1} down`, () => { const l = list(); move(l, i, i + 1); put(l); again(); }, i === list().length - 1),
          mini('bin', `Remove ${f.one} ${i + 1}`, () => { const l = list(); l.splice(i, 1); put(l); again(); })));
      }))]);
      return group(box, h('button', { type: 'button', class: 'btn soft', onclick: () => { put([...list(), '']); again(); box.querySelector<HTMLElement>('li:last-child textarea')?.focus(); } }, icon('plus'), `Add a ${f.one}`));
    }
    case 'list': {
      const list = () => (value() as any[] | null) ?? [];
      const open = new Set<any>();
      const { box, again } = live(() => list().map((x, i) => {
        const name = () => f.name?.(x) || `New ${f.one}`;
        const title = h('span', {}, name());
        const inner: Context = { all: cx.all, changed: () => { title.textContent = name(); cx.changed(); } };
        const d = h('details', { class: 'item', open: open.has(x), ontoggle: () => { d.open ? open.add(x) : open.delete(x); } },
          h('summary', {}, title),
          h('div', { class: 'item-in' }, f.fields!.filter((y) => !y.only || y.only(x)).map((y) => field(y, x, inner)),
            !f.fixed && h('button', { type: 'button', class: 'btn plain bad', onclick: () => { const l = list(); l.splice(i, 1); put(l); again(); } }, `Remove this ${f.one}`)));
        return h('div', { class: 'item-row' }, d, h('div', { class: 'tools' },
          mini('up', `Move ${name()} up`, () => { const l = list(); move(l, i, i - 1); put(l); again(); }, i === 0),
          mini('down', `Move ${name()} down`, () => { const l = list(); move(l, i, i + 1); put(l); again(); }, i === list().length - 1)));
      }));
      return group(box, !f.fixed && h('button', { type: 'button', class: 'btn soft', onclick: () => { const x = {}; open.add(x); put([...list(), x]); again(); box.querySelector<HTMLElement>('.item-row:last-child input, .item-row:last-child textarea')?.focus(); } }, icon('plus'), `Add a ${f.one}`));
    }
    case 'contents': {
      // Every product with a counter: quicker than adding rows, and nothing can be listed twice.
      const amount = (id: string) => Number(((value() as any[]) ?? []).find((c) => c.product === id)?.qty ?? 0);
      const write = (id: string, qty: number) => {
        const l = ((value() as any[]) ?? []).filter((c) => c.product !== id);
        put(qty > 0 ? [...l, { product: id, qty }] : l);
      };
      return group(h('ul', { class: 'counts' }, cx.all.products.map((p) => {
        const i = h('input', { inputmode: 'numeric', value: amount(p.id), 'aria-label': `How many ${p.data.name}`, 'data-count': p.id, oninput: () => { const v = Math.min(999, Number(i.value.replace(/\D/g, '')) || 0); write(p.id, v); row.classList.toggle('on', v > 0); }, onblur: () => { i.value = String(amount(p.id)); } });
        const step = (by: number) => { i.value = String(Math.max(0, amount(p.id) + by)); i.dispatchEvent(new Event('input')); };
        const pic = p.data.image ?? p.data.gallery?.[0];
        const row = h('li', { class: amount(p.id) ? 'on' : '' }, pic ? h('img', { src: srcFor(pic, 240), alt: '' }) : h('i', {}), h('span', {}, p.data.name), h('div', { class: 'count' }, mini('down', `One less ${p.data.name}`, () => step(-1)), i, mini('plus', `One more ${p.data.name}`, () => step(1))));
        row.querySelector('.count .icon')!.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>';
        return row;
      })));
    }
    case 'order': {
      const list = () => { const now = ((value() as string[]) ?? []).filter((id) => cx.all.products.some((p) => p.id === id)); return [...now, ...cx.all.products.map((p) => p.id).filter((id) => !now.includes(id))]; };
      const { box, again } = live(() => [h('ol', { class: 'orders' }, list().map((id, i) => {
        const name = cx.all.products.find((p) => p.id === id)!.data.name;
        const go = (to: number) => { const l = list(); move(l, i, to); put(l); again(); };
        return h('li', {}, h('span', {}, name), h('div', { class: 'tools' }, mini('up', `Move ${name} up`, () => go(i - 1), i === 0), mini('down', `Move ${name} down`, () => go(i + 1), i === list().length - 1)));
      }))]);
      return group(box);
    }
    default: {
      const i = h('input', { ...aria, type: f.type === 'email' ? 'email' : f.type === 'phone' ? 'tel' : 'text', value: value() ?? '', oninput: () => put(i.value) });
      return wrap(i);
    }
  }
}
