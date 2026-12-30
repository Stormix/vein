import { SITE } from '../../lib/markdown';

const docs = [{ href: `${SITE}/docs/`, type: 'text/html' }];

export const GET = () =>
  Response.json({
    linkset: [
      { anchor: `${SITE}/.well-known/search`, 'service-desc': [{ href: `${SITE}/openapi.json`, type: 'application/json' }], 'service-doc': docs },
      { anchor: `${SITE}/mcp`, 'service-desc': [{ href: `${SITE}/mcp/server-card`, type: 'application/mcp-server-card+json' }], 'service-doc': docs },
    ],
  });
