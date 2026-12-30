import type { TOCItemType } from 'fumadocs-core/toc';
import { useStaticSearch } from 'fumadocs-core/search/client';
import { SearchDialog, SearchDialogClose, SearchDialogContent, SearchDialogHeader, SearchDialogIcon, SearchDialogInput, SearchDialogList, SearchDialogOverlay } from 'fumadocs-ui/components/dialog/search';
import type { SharedProps } from 'fumadocs-ui/contexts/search';
import { DocsLayout } from 'fumadocs-ui/layouts/docs';
import { DocsBody, DocsPage } from 'fumadocs-ui/layouts/docs/page';
import { SidebarProvider, SidebarTrigger, useSidebar } from 'fumadocs-ui/layouts/docs/slots/sidebar';
import { RootProvider } from 'fumadocs-ui/provider/astro';
import { ArrowRight, Copy, FileText } from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import { DOCS, urlOf } from '../lib/docs';
import { GitHub } from './GitHub';
import { Wordmark } from './Logo';
import { Page, Sidebar } from './Sidebar';

function Search(props: SharedProps) {
  const search = useStaticSearch({ from: '/docs/search.json' });
  return (
    <SearchDialog {...search} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </SearchDialog>
  );
}

export const Provider = ({ pathname, children }: { pathname: string; children: ReactNode }) => (
  <RootProvider pathname={pathname} navigate={(url) => location.assign(url)} theme={{ enabled: false }} search={{ SearchDialog: Search }}>
    {children}
  </RootProvider>
);

/** Copies, and says on the button how it went. */
async function copy(button: HTMLButtonElement, text: () => Promise<string>) {
  const words = button.querySelector('span') ?? button;
  const label = (button.dataset.label ??= words.textContent!);
  try {
    await navigator.clipboard.writeText(await text());
    words.textContent = 'Copied';
  } catch {
    words.textContent = 'Copy failed';
  }
  setTimeout(() => (words.textContent = label), 1700);
}

const EMPTY = { children: [], name: 'Docs' };
const SLOTS = { sidebar: { provider: SidebarProvider, root: Sidebar, trigger: SidebarTrigger, useSidebar } };

interface Props {
  pathname: string;
  title: string;
  toc: TOCItemType[];
  children?: ReactNode;
}

/** The frame around a docs page. The text comes in as children, already rendered. */
export function Docs({ pathname, title, toc, children }: Props) {
  const text = useRef<HTMLDivElement>(null);
  const page = useMemo(() => ({ pathname, toc }), [pathname, toc]);
  const next = DOCS[DOCS.findIndex(({ id }) => urlOf(id) === pathname) + 1];
  const markdown = `${pathname.slice(0, -1)}.md`;

  useEffect(() => {
    const body = text.current!;
    const clicked = ({ target }: MouseEvent) => {
      if (target instanceof HTMLButtonElement && target.matches('.copy')) void copy(target, async () => target.previousElementSibling!.textContent!);
    };
    body.addEventListener('click', clicked);
    return () => body.removeEventListener('click', clicked);
  }, []);

  return (
    <Provider pathname={pathname}>
      <Page value={page}>
        <DocsLayout tree={EMPTY} nav={{ title: <Wordmark />, url: '/', children: <GitHub /> }} themeSwitch={{ enabled: false }} slots={SLOTS}>
          <DocsPage breadcrumb={{ enabled: false }} footer={{ enabled: false }} tableOfContent={{ enabled: false }} tableOfContentPopover={{ enabled: false }}>
            <header className="title">
              <h1>{title}</h1>
              <p>
                <button type="button" onClick={(event) => void copy(event.currentTarget, async () => (await fetch(markdown)).text())}>
                  <Copy size={16} strokeWidth={1.75} aria-hidden="true" />
                  <span>Copy for your agent</span>
                </button>
                <a href={markdown}>
                  <FileText size={16} strokeWidth={1.75} aria-hidden="true" />
                  Markdown
                </a>
              </p>
            </header>
            <DocsBody ref={text}>{children}</DocsBody>
            {next && (
              <a className="next" href={urlOf(next.id)}>
                <span>Next</span>
                <b>
                  {next.title}
                  <ArrowRight size={32} strokeWidth={1.75} aria-hidden="true" />
                </b>
                <span>{next.about}</span>
              </a>
            )}
          </DocsPage>
        </DocsLayout>
      </Page>
    </Provider>
  );
}
