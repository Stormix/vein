import { COMPARISONS, compareUrl } from '../data/compare';
import { DOCS, urlOf } from '../lib/docs';
import { SITE, textFile } from '../lib/markdown';

export const GET = () =>
  textFile(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', '/docs/', ...DOCS.map(({ id }) => urlOf(id)), ...COMPARISONS.map(({ id }) => compareUrl(id))].map((path) => `  <url><loc>${SITE}${path}</loc></url>`).join('\n')}\n</urlset>\n`,
    'application/xml',
  );
