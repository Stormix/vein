import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { EASE_OUT, emit, isCalm } from '../lib/motion';

const GAP = 13;
const FLIGHT = 620;

export function Notes() {
  const box = useRef<HTMLDivElement>(null);
  const wire = useRef<SVGPathElement>(null);
  const note = useRef<HTMLTextAreaElement>(null);
  const answer = useRef<HTMLPreElement>(null);
  const [saved, setSaved] = useState<{ id: number; text: string } | null>(null);
  const recalled = saved && `#${saved.id} [decision] ${saved.text}`;

  const save = () => {
    const text = note.current!.value.trim();
    if (text) setSaved((before) => ({ id: (before?.id ?? 0) + 1, text }));
    else note.current!.focus();
  };

  // The letters leave the note, run along the wire and land in their place on the other side.
  useLayoutEffect(() => {
    if (!saved) return;
    if (isCalm() || innerWidth <= 760) return emit('note');
    const area = box.current!.getBoundingClientRect();
    const from = note.current!.getBoundingClientRect();
    const line = wire.current!.getBoundingClientRect();
    const y = line.top + line.height / 2 - area.top - 11;
    const letters = [...answer.current!.querySelectorAll('span')];
    const flying: HTMLElement[] = [];
    const running: Animation[] = [];
    const timers: number[] = [window.setTimeout(() => emit('note'), letters.length * GAP + FLIGHT)];
    letters.forEach((letter, i) => {
      const delay = i * GAP;
      running.push(letter.animate([{ opacity: 0 }, { opacity: 0 }], { duration: delay + FLIGHT - 30 }));
      if (i % 2 || !letter.textContent!.trim()) return;
      const to = letter.getBoundingClientRect();
      const copy = document.createElement('span');
      copy.className = 'fly';
      copy.textContent = letter.textContent;
      copy.ariaHidden = 'true';
      box.current!.append(copy);
      flying.push(copy);
      const start = `translate(${from.left - area.left + ((i * 9) % Math.max(60, from.width * 0.8))}px, ${from.top - area.top + 14}px)`;
      const flight = copy.animate(
        [
          { transform: start, opacity: 0, easing: 'cubic-bezier(.5, 0, .8, .4)' },
          { opacity: 1, offset: 0.12 },
          { transform: `translate(${line.left - area.left}px, ${y}px)`, offset: 0.42, easing: 'linear' },
          { transform: `translate(${line.right - area.left - 8}px, ${y}px)`, offset: 0.68, easing: EASE_OUT },
          { transform: `translate(${to.left - area.left}px, ${to.top - area.top}px)`, opacity: 1 },
        ],
        { duration: FLIGHT, delay, fill: 'both' },
      );
      flight.onfinish = () => copy.remove();
      running.push(flight);
    });
    running.push(wire.current!.animate([{ stroke: '#df1f3a', strokeWidth: 2 }, { stroke: '#df1f3a', strokeWidth: 2, offset: 0.7 }, { stroke: '#3a3736', strokeWidth: 1 }], { duration: letters.length * GAP + FLIGHT + 280 }));
    return () => {
      running.forEach((animation) => animation.cancel());
      flying.forEach((copy) => copy.remove());
      timers.forEach(clearTimeout);
    };
  }, [saved]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey) return;
    event.preventDefault();
    save();
  };

  return (
    <div className="agents" ref={box}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path ref={wire} d="M0 50 L100 50" vectorEffect="non-scaling-stroke" />
      </svg>
      <div>
        <h3>Claude Code</h3>
        <div className="answer">
          <div className="mono grey">remember</div>
          <textarea ref={note} maxLength={120} aria-label="A note about the project" defaultValue="Never call a nurse “user”. They notice." onKeyDown={onKeyDown} />
          <button className="do" onClick={save}>
            Save note
          </button>
          <span className="mono grey saved">{saved && `saved as note #${saved.id}`}</span>
        </div>
      </div>
      <div>
        <h3>Codex</h3>
        <div className="answer">
          <div className="mono grey">recall</div>
          <p className="sr" aria-live="polite">
            {recalled}
          </p>
          <pre ref={answer} className={saved ? '' : 'grey'} aria-hidden={saved ? true : undefined}>
            {recalled ? [...recalled].map((letter, i) => <span key={i}>{letter}</span>) : 'No notes yet. Save one in Claude Code.'}
          </pre>
        </div>
      </div>
    </div>
  );
}
