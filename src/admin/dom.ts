type Kid = Node | string | number | null | undefined | false | Kid[];
type Props = Record<string, any>;
/** h('button', { class: 'x', onclick: f }, 'Save'). Text is always set as text, never as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked') (el as any)[k] = v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  const add = (kid: Kid): void => { if (Array.isArray(kid)) kid.forEach(add); else if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : String(kid)); };
  kids.forEach(add);
  return el;
}

const paths: Record<string, string> = {
  products: '<path d="M4 8l8-4 8 4v8l-8 4-8-4V8Z"/><path d="m4 8 8 4 8-4M12 12v8"/>',
  packages: '<rect x="4" y="9" width="16" height="11" rx="2"/><path d="M3 5.500h18V9H3zM12 5.500V20"/>',
  levels: '<path d="M5 20v-5M12 20V10M19 20V4"/>',
  reviews: '<path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8M8 12h5"/>',
  home: '<path d="m4 11 8-7 8 7v9h-5v-6H9v6H4v-9Z"/>',
  faqs: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 17h.01"/>',
  pages: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M9 12h6M9 16h6"/>',
  store: '<path d="M6 3h3l2 5-2.500 1.500a12 12 0 0 0 6 6L16 13l5 2v3a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z"/>',
  account: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-6 8-6s8 2 8 6"/>',
  more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
  site: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>',
  up: '<path d="m6 14 6-6 6 6"/>', down: '<path d="m6 10 6 6 6-6"/>', left: '<path d="m14 6-6 6 6 6"/>', right: '<path d="m10 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>', bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  photo: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.500"/><path d="m4 18 5-5 3 3 3-3 5 5"/>',
};
export function icon(name: string, size = 22) {
  const s = document.createElement('span');
  s.className = 'icon';
  s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] ?? ''}</svg>`;
  return s;
}

/** Short message at the bottom of the screen. */
export function toast(message: string, bad = false) {
  document.querySelector('.toast')?.remove();
  const t = h('div', { class: `toast${bad ? ' bad' : ''}`, role: bad ? 'alert' : 'status' }, message);
  (document.querySelector('dialog[open]') ?? document.body).append(t);
  setTimeout(() => t.remove(), bad ? 8000 : 4000);
}

/** Asks a question and resolves to the chosen button's value, or null. */
export function ask<T extends string>(title: string, text: string, buttons: { label: string; value: T; kind?: string }[]): Promise<T | null> {
  return new Promise((done) => {
    let answer: T | null = null;
    const d = h('dialog', { class: 'ask', 'aria-label': title, onclose: () => { d.remove(); done(answer); } },
      h('h2', {}, title), h('p', {}, text),
      h('div', { class: 'ask-buttons' }, buttons.map((b) => h('button', { type: 'button', class: `btn ${b.kind ?? ''}`, onclick: () => { answer = b.value; d.close(); } }, b.label))));
    document.body.append(d);
    d.showModal();
  });
}
