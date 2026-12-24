// Runs before every build, so a mistake saved in the admin panel never replaces the live site.
import { problems, products, packages } from '../src/data/catalogue.ts';

const found = problems();
if (found.length) {
  console.error('The site was not updated. Fix these in the admin panel:\n' + found.map((p) => `- ${p}`).join('\n'));
  process.exit(1);
}
console.log(`Catalogue is fine: ${products.length} products, ${packages.length} packages.`);
