import { highlightCode, highlightResults } from './highlight';

export type DocId = 'agents' | 'tools' | 'hooks' | 'settings' | 'troubleshooting' | 'cache-plugin' | 'coverage' | 'architecture' | 'measuring';

/** The docs in reading order. A group starts with its first page. */
export const DOCS: { id: DocId; title: string; about: string; group?: string }[] = [
  { id: 'agents', title: 'Claude and Codex', about: 'Set Vein up on each, and what differs', group: 'Using Vein' },
  { id: 'tools', title: 'Tools', about: 'Every tool, and what it takes' },
  { id: 'hooks', title: 'Hooks', about: 'What Vein does at each step of a chat' },
  { id: 'settings', title: 'Settings', about: 'Switches, variables and the data folder' },
  { id: 'troubleshooting', title: 'Troubleshooting', about: 'When something doesn’t work, and how to uninstall' },
  { id: 'cache-plugin', title: 'Prompt-cache plugin', about: 'For CLIProxyAPI: set it up and see what broke the cache' },
  { id: 'coverage', title: 'What works in real use', about: 'Each feature on both agents, with the output', group: 'Under the hood' },
  { id: 'architecture', title: 'Architecture', about: 'Two programs, and what’s in them' },
  { id: 'measuring', title: 'Measuring', about: 'How we check whether Vein helps' },
];
export const urlOf = (id: string) => `/docs/${id}/`;

/** Links between the docs point to files. Here they become pages, named by their title. A link to a file the site doesn't have becomes plain text. */
const withSiteLinks = (html: string) =>
  html.replace(/<a href="([^"]+)">([\s\S]*?)<\/a>/g, (link, href: string, text: string) => {
    if (/^(https?:|#)/.test(href)) return link;
    const [, id, hash = ''] = /([^/#]+)\.md(#.*)?$/.exec(href) ?? [];
    const doc = DOCS.find((one) => one.id === id);
    return doc ? `<a href="${urlOf(id)}${hash}">${text === `${id}.md` ? doc.title : text}</a>` : text;
  });

/** A table cell that says no steps back, so the differences stand out. */
const quietNo = (html: string) => html.replace(/<td>(?=(?:No|None|Not applicable)\b)/g, '<td class="grey">');
const withAnchors = (html: string) => html.replace(/<(h[23]) id="([^"]+)">([\s\S]*?)<\/\1>/g, '<$1 id="$2">$3<a class="anchor" href="#$2" aria-label="Link to this section"></a></$1>');
const withCopy = (html: string) => html.replace(/<pre>[\s\S]*?<\/pre>/g, (block) => `<div class="code">${block}<button type="button" class="copy">Copy</button></div>`);
const withRoom = (html: string) => html.replace(/<table>[\s\S]*?<\/table>/g, (table) => `<div class="wide">${table}</div>`);

/** Keeps a number and its unit on one line. Code stays as written, so it copies clean. */
const withUnits = (html: string) =>
  html.replace(/<(pre|code|samp)\b[\s\S]*?<\/\1>|(\d) (?=(?:ms|s|KB|MB|GB)\b)/g, (all, _tag, digit?: string) => (digit ? `${digit}\u00a0` : all));

export const forSite = (html: string) => withUnits(withRoom(withCopy(withAnchors(quietNo(highlightCode(highlightResults(withSiteLinks(html))))))));

const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(?:#x3C|lt);/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&(?:#x26|amp);/g, '&')
    .replace(/&(?:quot|#34);/g, '"')
    .replace(/&#(?:39|x27);/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

/** What the search looks through: each heading, and each paragraph, list item, table row and code block under it. */
export function searchable(html: string) {
  const headings: { id: string; content: string }[] = [];
  const contents: { heading: string | undefined; content: string }[] = [];
  for (const [, , id, heading, block] of html.matchAll(/<(h[2-4]) id="([^"]+)">([\s\S]*?)<\/h[2-4]>|<(?:p|li|tr|pre)[^>]*>([\s\S]*?)<\/(?:p|li|tr|pre)>/g)) {
    if (id) headings.push({ id, content: plain(heading) });
    else if (plain(block)) contents.push({ heading: headings.at(-1)?.id, content: plain(block) });
  }
  return { headings, contents };
}
