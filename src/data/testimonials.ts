export const reviewMessage = `Hello, I'd like to leave a review.

Name:
Town:
Product:
How was the ordering, delivery and product?

Can you show this on your website? Yes / No`;

/** The start of a long review, cut between words. Null when it is short enough to show whole. */
export function shortReview(text: string, max = 170): string | null {
  const t = text.replace(/\s+/g, ' ').trim();
  if (t.length <= max + 40) return null;
  const cut = t.slice(0, max + 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 0 ? cut.lastIndexOf(' ') : max).replace(/[\s.,;:!?-]+$/, '')}…`;
}
