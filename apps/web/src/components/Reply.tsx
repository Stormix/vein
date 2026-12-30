import { useEffect, useRef, type ReactNode } from 'react';
import { isCalm } from '../lib/motion';

interface Props {
  children: ReactNode;
  className?: string;
  /** Prints the reply line by line each time this changes. */
  run: string | number;
}

/** What Vein answers. All of the text is there at once; only its reveal is stepped. */
export function Reply({ children, className = '', run }: Props) {
  const box = useRef<HTMLPreElement>(null);
  const first = useRef(run);
  useEffect(() => {
    if (first.current === run || isCalm()) return;
    first.current = '';
    box.current!.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 360, easing: 'steps(6, end)' });
  }, [run]);
  return (
    <pre ref={box} className={`answer ${className}`} aria-live="polite">
      {children}
    </pre>
  );
}
