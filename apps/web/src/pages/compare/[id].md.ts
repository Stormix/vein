import type { APIRoute } from 'astro';
import { COMPARISONS, NO_BENCHMARK } from '../../data/compare';
import { textFile } from '../../lib/markdown';

const list = (items: string[]) => items.map((item) => `- ${item}`).join('\n');

export const getStaticPaths = () => COMPARISONS.map((comparison) => ({ params: { id: comparison.id }, props: comparison }));
export const GET: APIRoute<(typeof COMPARISONS)[number]> = ({ props: { name, lead, rows, pickVein, pickOther, together, sources, checked } }) =>
  textFile(
    `# Vein or ${name}?

${lead}

## Pick Vein if

${list(pickVein)}

## Pick ${name} if

${list(pickOther)}

## Feature by feature

| | Vein | ${name} |
| --- | --- | --- |
${rows.map((row) => `| ${row.join(' | ')} |`).join('\n')}

## Can you use both?

${together}

## Sources

We make Vein. What we say about ${name} comes from its own public pages, read on ${checked}. ${NO_BENCHMARK}

${list(sources.map(({ title, url }) => `[${title}](${url})`))}
`,
    'text/markdown',
  );
