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
