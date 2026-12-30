import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';

/** The site shows the repo's own docs, so there is one copy to keep right. */
export const collections = {
  docs: defineCollection({
    loader: glob({
      base: '../..',
      pattern: ['docs/{architecture,hooks,tools,agents,settings,measuring,cache-plugin,troubleshooting}.md', 'tests/e2e/coverage.md'],
      generateId: ({ entry }) => entry.replace(/^.*\/|\.md$/g, ''),
    }),
  }),
};
