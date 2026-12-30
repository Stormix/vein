import { useEffect, useRef, useState, type PointerEvent, type SubmitEvent } from 'react';
import { BETTER, CALLERS, FILES, renamed, TAKEN, undone, type Fn } from '../data/bank';
import { clamp } from '../lib/graph';
import { createLoop, EASE_OUT, isCalm, onReached } from '../lib/motion';
import { Code, ReplyLine, useBleed } from './Code';
import { Reply } from './Reply';

/** Space between two strands of the vein, and how round they turn. */
const STRAND = 4;
const ROUND = 16;

/** One strand from a function to a line that uses it. `bow` is how far it swings, `speed` how fast. */
interface Thread {
  /** The file and line it leads to, as in the reply. */
  place: string;
  x: number;
  from: number;
  to: number;
  /** Where the lines of code start. */
  edge: number;
  bow: number;
  speed: number;
  path: SVGPathElement;
  dot: SVGCircleElement;
}
interface Rename {
  from: Fn;
  to: string;
  /** How many places have the new name so far. */
  done: number;
}

/** Vein leaves imports out of a function's callers, but a rename changes them too. */
const isImport = (source: string) => source.startsWith('import ');

const way = ({ x, from, to, edge, bow }: Thread) => {
  const third = (to - from) / 3;
  return `M${edge} ${from} L${x + ROUND} ${from} Q${x} ${from} ${x} ${from + ROUND} C${x + bow} ${from + third} ${x + bow} ${to - third} ${x} ${to - ROUND} Q${x} ${to} ${x + ROUND} ${to} L${edge} ${to}`;
};

export function Callers() {
  const box = useRef<HTMLDivElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const threads = useRef<Thread[]>([]);
  const last = useRef<[number, number] | null>(null);
  const loop = useRef<ReturnType<typeof createLoop> | null>(null);
  const timers = useRef<number[]>([]);
  const [picked, setPicked] = useState<Fn>('isFresh');
  const [run, setRun] = useState(0);
  const [name, setName] = useState(BETTER.isFresh);
  const [rename, setRename] = useState<Rename | null>(null);
  const [undo, setUndo] = useState(false);
  const [taken, setTaken] = useState(false);

  const shape = (thread: Thread) => {
    thread.path.setAttribute('d', way(thread));
    thread.dot.setAttribute('cx', `${thread.edge}`);
    thread.dot.setAttribute('cy', `${thread.to}`);
  };

  /** Set a strand swinging and light its line in the reply. */
  const swing = (thread: Thread, speed: number) => {
    thread.speed += speed;
    loop.current?.wake();
    const line = answer.current!.querySelector(`[data-line="${thread.place}"]`);
    line?.animate([{ backgroundColor: '#5a0d18' }, { backgroundColor: 'transparent' }], { duration: 700, easing: EASE_OUT });
  };

  const draw = (fn: Fn, moving: boolean) => {
    const area = box.current!.getBoundingClientRect();
    const start = box.current!.querySelector(`[data-from="${fn}"]`)!.closest('.row')!.getBoundingClientRect();
    svg.current!.replaceChildren();
    const rows = [...new Set([...box.current!.querySelectorAll(`.call-to[data-name="${fn}"]`)].map((use) => use.closest<HTMLElement>('.row')!))];
    const add = <T extends SVGElement>(tag: string, attributes: Record<string, string>) => {
      const element = document.createElementNS('http://www.w3.org/2000/svg', tag) as T;
      for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
      svg.current!.append(element);
      return element;
    };
    threads.current = rows.map((row, i) => {
      const at = row.getBoundingClientRect();
      const thread: Thread = {
        place: row.dataset.place!,
        // The first to leave is the strand nearest to the code, so none cross.
        x: 1 + (rows.length - 1 - i) * STRAND,
        from: start.top + start.height / 2 - area.top,
        to: at.top + at.height / 2 - area.top,
        edge: at.left - area.left - 8,
        bow: 0,
        speed: 0,
        path: add('path', { class: row.dataset.guess === undefined ? 'thread' : 'thread guess' }),
        dot: add('circle', { r: '3' }),
      };
      shape(thread);
      if (!moving || isCalm()) return thread;
      const length = thread.path.getTotalLength();
      const duration = 180 + length * 0.9;
      if (row.dataset.guess === undefined) thread.path.animate([{ strokeDasharray: `${length} ${length}`, strokeDashoffset: length }, { strokeDasharray: `${length} ${length}`, strokeDashoffset: 0 }], { duration, easing: 'ease-out' });
      else thread.path.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing: 'ease-in' });
      thread.dot.animate([{ r: 0 }, { r: 7 }, { r: 3 }], { duration: 420, delay: duration * 0.8, fill: 'backwards' });
      return thread;
    });
  };

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  const current = useRef<Fn>(picked);
  const pick = (fn: Fn) => {
    clear();
    current.current = fn;
    setPicked(fn);
    setName(BETTER[fn]);
    setRename(null);
    setUndo(false);
    setTaken(false);
    setRun((n) => n + 1);
    draw(fn, true);
  };

  /** Send a pulse down every strand. Each place changes when the pulse gets there. */
  const spread = (next: Rename | null, backwards: boolean) => {
    clear();
    setRun((n) => n + 1);
    const places = threads.current.length + 1;
    if (isCalm()) return setRename(next && { ...next, done: places });
    const step = (done: number) => setRename((now) => (next ? { ...next, done } : now && { ...now, done: places - done }));
    step(1);
    threads.current.forEach((thread, i) => {
      const length = thread.path.getTotalLength();
      const duration = 160 + length * 1.1;
      const pulse = thread.path.cloneNode() as SVGPathElement;
      pulse.setAttribute('class', 'pulse');
      svg.current!.append(pulse);
      pulse.animate([{ strokeDasharray: `26 ${length + 26}`, strokeDashoffset: 26 }, { strokeDasharray: `26 ${length + 26}`, strokeDashoffset: -length }], { duration, easing: 'linear', fill: 'forwards' }).onfinish = () => pulse.remove();
      timers.current.push(
        window.setTimeout(() => {
          step(i + 2);
          swing(thread, backwards ? -240 : 240);
          thread.dot.animate([{ r: 8 }, { r: 3 }], { duration: 380, easing: EASE_OUT });
          if (!next && i === threads.current.length - 1) setRename(null);
        }, duration),
      );
    });
    if (!next && !threads.current.length) setRename(null);
  };

  const onSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    if (rename) {
      setUndo(true);
      return spread(null, true);
    }
    if (!name || TAKEN.has(name)) return setTaken(true);
    setUndo(false);
    spread({ from: picked, to: name, done: 0 }, false);
  };

  useEffect(() => {
    loop.current = createLoop((step) => {
      let moving = false;
      for (const thread of threads.current) {
        for (let i = 0; i < 2; i++) {
          thread.speed += ((-420 * thread.bow - 7 * thread.speed) * step) / 2;
          thread.bow += (thread.speed * step) / 2;
        }
        if (Math.abs(thread.bow) + Math.abs(thread.speed) * 0.02 > 0.15) moving = true;
        else thread.bow = thread.speed = 0;
        shape(thread);
      }
      return moving;
    });
    const redraw = () => draw(current.current, false);
    void document.fonts.ready.then(redraw);
    const resized = new ResizeObserver(redraw);
    resized.observe(box.current!);
    const forget = onReached('callers', () => pick(current.current));
    return () => {
      loop.current?.stop();
      resized.disconnect();
      forget();
      clear();
    };
  }, []);

  useBleed(box, 'callers');

  /** Crossing the vein with the pointer plucks its strands. */
  const onMove = (event: PointerEvent) => {
    const area = box.current!.getBoundingClientRect();
    const x = event.clientX - area.left;
    const y = event.clientY - area.top;
    const before = last.current;
    last.current = [x, y];
    if (!before || isCalm()) return;
    for (const thread of threads.current) {
      if (y < thread.from || y > thread.to) continue;
      if ((before[0] - thread.x - thread.bow) * (x - thread.x - thread.bow) < 0) swing(thread, clamp((x - before[0]) * 32, -420, 420));
    }
  };

  /** Pointing at a line of the reply swings the strand it is about. */
  const pointAt = (place: string) => {
    const thread = threads.current.find((one) => one.place === place);
    if (thread && !isCalm()) swing(thread, 320);
  };

  /** The step of a rename at which each line changes. An import changes together with the first call below it. */
  const steps = new Map<string, number>();
  let calls = 0;
  if (rename)
    for (const { name: file, rows } of FILES)
      for (const [line, source] of rows) {
        if (!source.includes(rename.from)) continue;
        steps.set(`${file}:${line}`, calls);
        if (!isImport(source)) calls++;
      }
  const nameOf = (fn: Fn, place: string) => {
    if (rename?.from !== fn) return fn;
    return steps.get(place)! < rename.done ? rename.to : fn;
  };

  const show = ({ name: file, rows, guess }: (typeof FILES)[number]) => (
    <div key={file} className="file">
      <h3>{file}</h3>
      {rows.map(([line, source]) => {
        const place = `${file}:${line}`;
        return (
          <div key={line} className="row" data-place={place} data-guess={guess ? '' : undefined}>
            <span className="no">{line}</span>
            <code>
              <Code
                draw={(word, _, at) => {
                  if (!(word in CALLERS)) return null;
                  const fn = word as Fn;
                  const text = nameOf(fn, place);
                  if (source.slice(0, at).endsWith('function '))
                    return (
                      <button key={at} className="fn t" data-from={fn} aria-pressed={picked === fn} onClick={() => pick(fn)}>
                        {text}
                      </button>
                    );
                  return (
                    <span key={at} className={isImport(source) ? 'use t' : `use t call-to${picked === fn ? ' on' : ''}`} data-name={fn}>
                      {text}
                    </span>
                  );
                }}
              >
                {source}
              </Code>
            </code>
          </div>
        );
      })}
    </div>
  );

  const asked = rename && !undo ? `rename { name: "${picked}", new_name: "${rename.to}", … }` : undo ? 'undo' : `callers { name: "${picked}" }`;
  const reply = rename && !undo ? renamed(picked, rename.to) : undo ? undone(picked) : CALLERS[picked];
  return (
    <>
      <div className="tree" ref={box} onPointerMove={onMove} onPointerLeave={() => (last.current = null)}>
        <svg ref={svg} aria-hidden="true" />
        {FILES.map(show)}
      </div>
      <form className="rename" onSubmit={onSubmit}>
        <label htmlFor="new-name">Rename {picked} to</label>
        <input
          id="new-name"
          value={name}
          maxLength={18}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          disabled={Boolean(rename)}
          aria-describedby="name-help"
          onChange={(event) => {
            setTaken(false);
            setName(event.currentTarget.value.replace(/[^\w$]/g, '').replace(/^\d+/, ''));
          }}
        />
        <button className="do">{rename && !undo ? 'Undo' : 'Rename'}</button>
        <span id="name-help" className="red" aria-live="polite">
          {taken && (name ? 'That name is taken. Try another.' : 'Enter a new name.')}
        </span>
      </form>
      <div ref={answer}>
        <Reply className="asked" run={run}>
          <span className="grey">{asked}</span>
          {'\n\n'}
          {reply.split('\n').map((line) => {
            const place = /^(\S+:\d+) /.exec(line)?.[1];
            return (
              <span key={line} className="line" data-line={place} onPointerEnter={() => place && pointAt(place)}>
                <ReplyLine>{line}</ReplyLine>
              </span>
            );
          })}
        </Reply>
      </div>
    </>
  );
}
