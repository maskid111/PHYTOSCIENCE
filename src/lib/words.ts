const safe = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** [words](/address/) becomes a link. Only pages, web addresses, email and phone links are allowed. */
const inline = (s: string) => safe(s).replace(/\[([^\]]+)\]\(((?:\/(?!\/)|https:\/\/|mailto:|tel:)[^\s)]*)\)/g, '<a href="$2">$1</a>');

/** Text typed in the admin panel, as HTML. An empty line starts a new paragraph; lines starting with "- " make a list. */
export const words = (text: string) => (text ?? '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((block) => {
  const lines = block.split('\n').map((l) => l.trim());
  return lines.every((l) => l.startsWith('- ')) ? `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>` : `<p>${lines.map(inline).join('<br>')}</p>`;
}).join('');
/** The same, for a single line inside another element. */
export const line = (text: string) => inline((text ?? '').trim());

/** Long descriptions: like words(), plus "Title: text" gets a bold title, and a short line ending in ":" on its own is a small heading. */
export const described = (text: string) => (text ?? '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((block) => {
  if (/^[^\n]{1,60}:$/.test(block)) return `<h3>${inline(block.slice(0, -1))}</h3>`;
  const bold = (l: string) => { const m = l.match(/^([^:.]{2,90}): (.+)$/); return m ? `<b>${inline(m[1])}:</b> ${inline(m[2])}` : inline(l); };
  const parts: string[] = [];
  let list: string[] = [];
  const close = () => { if (list.length) parts.push(`<ul>${list.map((l) => `<li>${bold(l)}</li>`).join('')}</ul>`); list = []; };
  for (const l of block.split('\n').map((x) => x.trim()).filter(Boolean)) { if (l.startsWith('- ')) list.push(l.slice(2)); else { close(); parts.push(`<p>${bold(l)}</p>`); } }
  close();
  return parts.join('');
}).join('');
