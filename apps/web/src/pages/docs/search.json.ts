import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { createSearchAPI } from 'fumadocs-core/search/server';
import { DOCS, forSite, searchable, urlOf } from '../../lib/docs';

/** The search index. The browser downloads it the first time someone searches the docs. */
export const GET: APIRoute = async () => {
  const entries = await getCollection('docs');
  const indexes = DOCS.map(({ id, title }) => ({ id, title, url: urlOf(id), structuredData: searchable(forSite(entries.find((entry) => entry.id === id)?.rendered?.html ?? '')) }));
  return createSearchAPI('advanced', { language: 'english', indexes }).staticGET();
};
