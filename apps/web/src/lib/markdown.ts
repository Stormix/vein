import { getCollection } from 'astro:content';
import { RELEASED } from '../data/release';
import { DOCS } from './docs';

export const SITE = import.meta.env.SITE;
export const STATUS = RELEASED ? `Vein is a work in progress: expect bugs and breaking changes. It runs on Windows x64, Linux x86-64 and macOS on Apple silicon. To install it, follow ${SITE}/install.md` : 'Not out yet: there is no release to download.';
export const SUMMARY = 'Vein gives Claude Code and Codex a code graph, tools, shared notes and a review loop. It runs on your machine. Open source, AGPL-3.0.';

/** Links between the docs point to files in the repo. An agent gets the address of the Markdown here, and a diagram's description in its place. */
const withSiteLinks = (text: string) =>
  text.replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1').replace(/\[([^\]]+)\]\((?!https?:|#)([^)]+)\)/g, (_, label: string, href: string) => {
    const [, id, hash = ''] = /([^/#]+)\.md(#.*)?$/.exec(href) ?? [];
    return DOCS.some((doc) => doc.id === id) ? `[${label}](${SITE}/docs/${id}.md${hash})` : label;
  });

/** The docs as Markdown, for agents. */
export async function markdownDocs() {
  const entries = await getCollection('docs');
  return DOCS.map((doc) => {
    const entry = entries.find(({ id }) => id === doc.id);
    if (!entry?.body) throw new Error(`The docs have no ${doc.id}.md`);
    return { ...doc, text: `${withSiteLinks(entry.body).trim()}\n`, headings: (entry.rendered?.metadata?.headings ?? []) as { slug: string; text: string }[] };
  });
}

/** Each page cut at its headings, for the search that agents use. */
export async function sections() {
  return (await markdownDocs()).flatMap(({ id, title, text, headings }) => {
    const parts: { title: string; heading: string; url: string; text: string }[] = [];
    let fenced = false;
    let seen = 0;
    for (const line of text.split('\n')) {
      if (line.startsWith('```')) fenced = !fenced;
      if (!fenced && /^#{1,6} /.test(line)) {
        const { slug, text: heading } = headings[seen++];
        parts.push({ title, heading, url: `${SITE}/docs/${id}/${seen > 1 ? `#${slug}` : ''}`, text: '' });
      } else if (parts.length) parts.at(-1)!.text += `${line}\n`;
    }
    return parts.map((part) => ({ ...part, text: part.text.trim() })).filter((part) => part.text);
  });
}

export const textFile = (body: string, type = 'text/plain') => new Response(body, { headers: { 'Content-Type': `${type}; charset=utf-8` } });
