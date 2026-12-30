import type { TOCItemType } from 'fumadocs-core/toc';
import { SidebarDrawerContent, SidebarDrawerOverlay, useSidebar } from 'fumadocs-ui/components/sidebar/base';
import { FullSearchTrigger } from 'fumadocs-ui/layouts/shared/slots/search-trigger';
import { Bot, Gauge, Layers, ListChecks, type LucideIcon, LifeBuoy, Plug, SlidersHorizontal, Webhook, Wrench } from 'lucide-react';
import { createContext, Fragment, use, useEffect, useRef, useState } from 'react';
import { DOCS, type DocId, urlOf } from '../lib/docs';
import { clamp } from '../lib/math';
import { createLoop, isCalm } from '../lib/motion';
import { GitHub } from './GitHub';
import { Wordmark } from './Logo';
import { Unfinished } from './Unfinished';

export const Page = createContext<{ pathname: string; toc: TOCItemType[] }>({ pathname: '', toc: [] });

const ICONS: Record<DocId, LucideIcon> = {
  agents: Bot,
  tools: Wrench,
  hooks: Webhook,
  settings: SlidersHorizontal,
  troubleshooting: LifeBuoy,
  'cache-plugin': Plug,
  coverage: ListChecks,
  architecture: Layers,
  measuring: Gauge,
};

/** The sections of the open page. Red runs down beside them as you read. */
function Sections({ toc }: { toc: TOCItemType[] }) {
  const { setOpen } = useSidebar();
  const list = useRef<HTMLUListElement>(null);
  /** The section you picked. It stays marked until you scroll, also when the page is too short to bring it to the top. */
  const picked = useRef(-1);
  const [reading, setReading] = useState(-1);

  useEffect(() => {
    const box = list.current!;
    const scroller = box.closest<HTMLElement>('.pages')!;
    const rows = [...box.querySelectorAll('a')];
    const marks = toc.map(({ url }) => document.getElementById(url.slice(1))!);
    const calm = isCalm();
    let drawn = 0;

    const loop = createLoop((step) => {
      // You read a third of the way down the window, and at its bottom edge by the end of the page.
      const left = document.documentElement.scrollHeight - innerHeight - scrollY;
      const line = innerHeight * (0.3 + 0.7 * clamp(1 - left / (innerHeight * 0.5), 0, 1));
      const tops = marks.map((mark) => mark.getBoundingClientRect().top);
      const at = picked.current >= 0 ? picked.current : tops.findLastIndex((top) => top <= line);
      setReading(at);
      // From the middle of one name to the middle of the next, as far as you are between their headings.
      const middle = (n: number) => (n < 0 ? 0 : rows[n].offsetTop + rows[n].offsetHeight / 2);
      const from = at < 0 ? scrollY + (tops[0] ?? 0) - line : 0;
      const along = picked.current >= 0 || at === rows.length - 1 ? 0 : at < 0 ? clamp(scrollY / Math.max(1, from), 0, 1) : clamp((line - tops[at]) / Math.max(1, tops[at + 1] - tops[at]), 0, 1);
      const goal = middle(at) + along * (middle(Math.min(at + 1, rows.length - 1)) - middle(at));
      drawn = calm ? goal : drawn + (goal - drawn) * (1 - Math.exp(-step * 11));
      box.style.setProperty('--read', `${drawn}px`);
      // A long list keeps the place you are reading in view.
      const { top } = scroller.getBoundingClientRect();
      const tip = box.getBoundingClientRect().top + drawn - top;
      if (!scroller.matches(':hover') && Math.abs(goal - drawn) < 40) scroller.scrollTop += Math.min(0, tip - 60) + Math.max(0, tip - scroller.clientHeight + 60);
      return Math.abs(goal - drawn) > 0.3;
    });
    const letGo = () => (picked.current = -1);
    loop.wake();
    for (const kind of ['wheel', 'touchmove', 'keydown']) addEventListener(kind, letGo, { passive: true });
    for (const kind of ['scroll', 'resize']) addEventListener(kind, loop.wake, { passive: true });
    return () => {
      loop.stop();
      for (const kind of ['wheel', 'touchmove', 'keydown']) removeEventListener(kind, letGo);
      for (const kind of ['scroll', 'resize']) removeEventListener(kind, loop.wake);
    };
  }, [toc]);

  const pick = (n: number) => {
    picked.current = n;
    setOpen(false);
    dispatchEvent(new Event('scroll'));
  };
  return (
    <ul className="sections" ref={list}>
      {toc.map(({ url, title, depth }, n) => (
        <li key={url}>
          <a href={url} onClick={() => pick(n)} data-depth={depth} aria-current={n === reading ? 'location' : undefined}>
            {title}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Inside() {
  const { pathname, toc } = use(Page);
  return (
    <>
      <div className="names">
        <a href="/">
          <Wordmark />
        </a>
        <a href="/docs/">Docs</a>
        <GitHub />
      </div>
      <Unfinished />
      <FullSearchTrigger className="search" />
      <nav className="pages" aria-label="Docs">
        <ul>
          {DOCS.map(({ id, title, group }) => {
            const Icon = ICONS[id];
            const open = urlOf(id) === pathname;
            return (
              <Fragment key={id}>
                {group && <li className="group">{group}</li>}
                <li>
                  <a className="page" href={urlOf(id)} aria-current={open ? 'page' : undefined}>
                    <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
                    {title}
                  </a>
                  {open && toc.length > 0 && <Sections toc={toc} />}
                </li>
              </Fragment>
            );
          })}
        </ul>
      </nav>
      <p className="license">AGPL-3.0. Written in Blood.</p>
    </>
  );
}

/** Beside the page on a wide screen, in a drawer on a phone. */
export const Sidebar = () => (
  <>
    <div className="beside">
      <aside id="nd-sidebar">
        <Inside />
      </aside>
    </div>
    <SidebarDrawerOverlay className="shade" />
    <SidebarDrawerContent className="drawer">
      <Inside />
    </SidebarDrawerContent>
  </>
);
