import { SITE } from '../../lib/markdown';
import { ABOUT, SERVER } from '../../lib/mcp';
import { DESCRIPTION } from '../../lib/skill';

const { hostname } = new URL(SITE);
const questions = ['how do I set up Vein in Codex', 'which hooks does Vein run in Claude Code', 'how do I undo an edit made with Vein'];

export const GET = () =>
  Response.json({
    specVersion: '1.0',
    host: { displayName: 'Vein', identifier: SITE },
    entries: [
      {
        identifier: `urn:air:${hostname}:docs:mcp`,
        displayName: SERVER.title,
        description: ABOUT,
        type: 'application/mcp-server-card+json',
        url: `${SITE}/mcp/server-card`,
        representativeQueries: questions,
      },
      {
        identifier: `urn:air:${hostname}:docs:api`,
        displayName: 'Vein docs search',
        description: 'The same search over plain HTTP, described with OpenAPI.',
        type: 'application/openapi+json',
        url: `${SITE}/openapi.json`,
        representativeQueries: questions,
      },
      {
        identifier: `urn:air:${hostname}:install-vein:skill`,
        displayName: 'Install Vein',
        description: DESCRIPTION,
        type: 'application/agent-skills+md',
        url: `${SITE}/.well-known/agent-skills/install-vein/SKILL.md`,
        representativeQueries: ['install Vein for me', 'add a code graph to Claude Code on Windows', 'remove Vein from my machine'],
      },
    ],
  });
