import { Fragment, useRef, useState } from 'react';
import { EASE_OUT, emit, isCalm } from '../lib/motion';

export function CopyButton({ text: copied }: { text: string }) {
  const label = useRef<HTMLElement>(null);
  const timer = useRef(0);
  const [state, setState] = useState('Copy');

  const show = (value: string) => {
    setState(value);
    if (!isCalm()) label.current!.animate([{ transform: 'translateY(9px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: EASE_OUT });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('Copy'), 1700);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copied);
      show('Copied');
      emit('copy');
    } catch {
      show('Copy failed');
    }
  };

  return (
    <button className="copy" onClick={copy}>
      <span>
        {/* A long address breaks after a slash, not inside a word. */}
        {copied.split(/(?<=\/)(?!\/)/).map((part) => (
          <Fragment key={part}>
            {part}
            <wbr />
          </Fragment>
        ))}
      </span>
      <b ref={label} aria-live="polite">
        {state}
      </b>
    </button>
  );
}
