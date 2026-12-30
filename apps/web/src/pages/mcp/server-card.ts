import { SITE } from '../../lib/markdown';
import { ABOUT, SERVER } from '../../lib/mcp';

export const GET = () =>
  Response.json({
    $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
    ...SERVER,
    description: ABOUT,
    websiteUrl: `${SITE}/docs/`,
    remotes: [{ type: 'streamable-http', url: `${SITE}/mcp` }],
  });
