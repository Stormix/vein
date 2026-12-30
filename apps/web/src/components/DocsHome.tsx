import { FullSearchTrigger } from 'fumadocs-ui/layouts/shared/slots/search-trigger';
import { useEffect, useRef, useState } from 'react';
import { DOCS, urlOf } from '../lib/docs';
import { Provider } from './Docs';
import { GitHub } from './GitHub';
import { Wordmark } from './Logo';
import { Unfinished } from './Unfinished';

const GAP = 7;

/** The way into the docs: a thread from the title to every page, where there is room for them. */
export function DocsHome() {
  const box = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const [near, setNear] = useState(0);

  useEffect(() => {
    const trace = () => {
      const frame = box.current!.getBoundingClientRect();
      const from = title.current!.getBoundingClientRect();
      const middle = (DOCS.length - 1) / 2;
      setPaths(
        [...box.current!.querySelectorAll('a[data-page]')].map((row, i) => {
          const to = row.querySelector('b')!.getBoundingClientRect();
          const y = (to.top + to.bottom) / 2 - frame.top;
          const x = to.left - frame.left - 14;
          const startX = from.right - frame.left + 24;
          const startY = (from.top + from.bottom) / 2 - frame.top + (i - middle) * GAP;
          const reach = (x - startX) * 0.55;
          return `M${startX} ${startY}C${startX + reach} ${startY} ${x - reach} ${y} ${x} ${y}`;
        }),
      );
    };
    void document.fonts.ready.then(trace);
    const resized = new ResizeObserver(trace);
    resized.observe(box.current!);
    return () => resized.disconnect();
  }, []);

  return (
    <Provider pathname="/docs/">
      <main className="home">
        <header>
          <a href="/">
            <Wordmark />
          </a>
          <Unfinished />
          <FullSearchTrigger className="search" />
          <GitHub />
        </header>
        <div className="map" ref={box}>
          <svg aria-hidden="true">
            {paths.map((d, i) => (
              <path key={DOCS[i].id} d={d} />
            ))}
            {paths[near] && <path key={near} className="flow" d={paths[near]} pathLength="1" />}
          </svg>
          <h1 ref={title}>Docs</h1>
          <ul>
            {DOCS.map(({ id, title: name, about, group }, i) => (
              <li key={id} className={group && i ? 'apart' : undefined}>
                <a href={urlOf(id)} data-page="" data-near={i === near || undefined} onPointerEnter={() => setNear(i)} onFocus={() => setNear(i)}>
                  <b>{name}</b>
                  <span>{about}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </Provider>
  );
}
