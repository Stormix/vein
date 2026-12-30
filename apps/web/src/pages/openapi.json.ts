import { SITE } from '../lib/markdown';

const markdown = (description: string) => ({ description, content: { 'text/markdown': { schema: { type: 'string' } } } });

export const GET = () =>
  Response.json({
    openapi: '3.1.0',
    info: { title: 'Vein docs search', version: '1.0.0', description: 'Search the Vein docs. No key needed.' },
    servers: [{ url: SITE }],
    paths: {
      '/.well-known/search': {
        get: {
          operationId: 'searchDocs',
          summary: 'Find the sections of the docs that match some words',
          parameters: [{ name: 'q', in: 'query', required: true, description: 'Words to look for', schema: { type: 'string' }, example: 'undo' }],
          responses: { 200: markdown('The best matches, or a note that nothing matches'), 400: markdown('The query has no word of two letters or more') },
        },
      },
    },
  });
