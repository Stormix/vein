import { answer } from './lib/mcp';

interface Env {
  ASSETS: { fetch(request: Request | URL): Promise<Response> };
}
interface Section {
  title: string;
  heading: string;
  url: string;
  text: string;
}

const RESULTS = 6;
const LONGEST = 1500;

/** How much a client wants a type, from its Accept header. */
function weight(accept: string, type: string) {
  const entry = accept.split(',').find((part) => part.trim().split(';')[0].trim().toLowerCase() === type);
  return entry ? Number(/;\s*q=([\d.]+)/.exec(entry)?.[1] ?? 1) : 0;
}
const wantsMarkdown = (accept: string) => weight(accept, 'text/markdown') > 0 && weight(accept, 'text/markdown') >= weight(accept, 'text/html');

/** The Markdown of a page: the landing page, the list of docs, one of the docs, or a comparison. */
const markdownOf = (path: string) => (path === '/' ? '/index.md' : path === '/docs/' ? '/llms.txt' : /^\/(docs|compare)\/[\w-]+\/$/.test(path) ? `${path.slice(0, -1)}.md` : null);

const count = (text: string, word: string) => text.toLowerCase().split(word).length - 1;

/** The sections that match, as Markdown, or null when the query has no words. */
async function find(query: string, url: URL, env: Env) {
  const words = [...new Set(query.toLowerCase().match(/[\w-]{2,}/g))].slice(0, 12);
  if (!words.length) return null;
  const all: Section[] = await (await env.ASSETS.fetch(new URL('/docs/sections.json', url))).json();
  const found = all
    .map((section) => ({ section, score: words.reduce((sum, word) => sum + count(section.heading, word) * 5 + count(section.title, word) * 3 + Math.min(count(section.text, word), 5), 0) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, RESULTS)
    .map(({ section: { title, heading, url: link, text } }) => `## [${title === heading ? title : `${title}: ${heading}`}](${link})\n\n${text.length > LONGEST ? `${text.slice(0, LONGEST)}…` : text}`);
  return `# Search results\n\n${found.join('\n\n') || `Nothing in the docs matches. All pages: ${url.origin}/llms.txt`}\n`;
}

async function search(url: URL, env: Env) {
  const found = await find(url.searchParams.get('q') ?? '', url, env);
  const headers = { 'Content-Type': 'text/markdown; charset=utf-8', 'Accept-Query': '"application/x-www-form-urlencoded"', 'X-Content-Type-Options': 'nosniff' };
  return new Response(found ?? '# Search results\n\nAdd what you are looking for: `/.well-known/search?q=undo`\n', { status: found === null ? 400 : 200, headers });
}

/** While a release spreads, a new page can ask for a file that isn't there yet. Nobody should remember that answer. */
async function missing(url: URL, env: Env) {
  const page = await env.ASSETS.fetch(new URL('/404', url));
  const response = new Response(page.body, { status: 404, headers: page.headers });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

/** Cloudflare sends a static file whole, whatever part was asked for, and Safari doesn't play a film like that. */
async function part(request: Request, env: Env) {
  const whole = await env.ASSETS.fetch(new Request(request.url));
  const [, first, last] = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') ?? '') ?? [];
  if (!whole.ok || !(first || last)) return whole;
  const film = await whole.arrayBuffer();
  const size = film.byteLength;
  const start = first ? Number(first) : Math.max(0, size - Number(last));
  const end = first && last ? Math.min(Number(last), size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  const response = new Response(film.slice(start, end + 1), { status: 206, headers: whole.headers });
  response.headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  response.headers.set('Content-Length', `${end - start + 1}`);
  return response;
}

/** The site is static files. This answers agents, with pages as Markdown, a search and an MCP server, sends the film in parts, and answers for missing files. */
export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname === '/.well-known/search') return search(url, env);
    if (url.pathname === '/mcp') return answer(request, (query) => find(query, url, env));
    if (url.pathname === '/film.mp4' && request.headers.has('Range')) return part(request, env);
    const file = markdownOf(url.pathname);
    const markdown = file !== null && wantsMarkdown(request.headers.get('Accept') ?? '');
    const page = await env.ASSETS.fetch(markdown ? new Request(new URL(file, url), request) : request);
    if (page.status === 404) return missing(url, env);
    if (!file) return page;
    const response = new Response(page.body, page);
    response.headers.append('Vary', 'Accept');
    if (markdown && page.ok) response.headers.set('Content-Type', 'text/markdown; charset=utf-8');
    return response;
  },
};
