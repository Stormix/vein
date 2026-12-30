import { COMPARISONS } from '../data/compare';
import { DOCS } from '../lib/docs';
import { SITE, STATUS, SUMMARY, textFile } from '../lib/markdown';

export const GET = () =>
  textFile(`# Vein

> ${SUMMARY}

${STATUS}

To search these docs: ${SITE}/.well-known/search?q={query}
Or add the MCP server: ${SITE}/mcp

## Docs

${DOCS.map(({ id, title, about }) => `- [${title}](${SITE}/docs/${id}.md): ${about}`).join('\n')}

## Comparisons

${COMPARISONS.map(({ id, name, description }) => `- [Vein or ${name}?](${SITE}/compare/${id}.md): ${description}`).join('\n')}

## Optional

- [All of the docs in one file](${SITE}/llms-full.txt)
- [Install instructions for a coding agent](${SITE}/install.md)
`);
