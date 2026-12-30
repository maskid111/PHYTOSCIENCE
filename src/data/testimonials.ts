export const reviewMessage = `Hello, I'd like to leave a review.

Name:
Town:
Product:
How was the ordering, delivery and product?

Can you show this on your website? Yes / No`;

/** Their words without the stars WhatsApp uses for bold. */
export const reviewText = (text?: string | null) => (text ?? '').replace(/\*([^*\n]+)\*/g, '$1').trim();
