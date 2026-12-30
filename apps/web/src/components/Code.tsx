import { useEffect, type ReactNode, type RefObject } from 'react';
import { highlight, highlightReply, type Token } from '../lib/highlight';
import { isCalm, onReached } from '../lib/motion';

const paint = ({ kind, text, at }: Token) =>
  kind === 'plain' ? (
    text
  ) : (
    <span key={at} className={`t ${kind}`}>
      {text}
    </span>
  );

interface Props {
  children: string;
  /** Draws some names in its own way, for example as a button. `line` counts from 1. */
  draw?: (name: string, line: number, at: number) => ReactNode;
}

export function Code({ children: source, draw }: Props) {
  return highlight(source).map((token) => {
    const own = (token.kind === 'name' || token.kind === 'call') && draw?.(token.text, source.slice(0, token.at).split('\n').length, token.at);
    return own || paint(token);
  });
}

export const ReplyLine = ({ children }: { children: string }) => highlightReply(children).map(paint);

/** Code waits without color until the red thread arrives. Then the color bleeds in from that side. */
export function useBleed(area: RefObject<HTMLElement | null>, stop: string) {
  useEffect(() => {
    const box = area.current!;
    if (isCalm()) return;
    box.classList.add('drained');
    let settle = 0;
    const forget = onReached(stop, () => {
      const { left, top } = box.getBoundingClientRect();
      const tokens = [...box.querySelectorAll<HTMLElement>('.t')];
      const delays = tokens.map((token) => {
        const at = token.getBoundingClientRect();
        // A little unevenness, so it spreads like a stain and not like a wipe.
        return Math.hypot(at.left - left, (at.top - top) * 1.4) * 1.15 + ((at.left * 7 + at.top * 13) % 90);
      });
      tokens.forEach((token, i) => (token.style.transitionDelay = `${delays[i]}ms`));
      box.classList.remove('drained');
      settle = window.setTimeout(() => tokens.forEach((token) => token.style.removeProperty('transition-delay')), Math.max(0, ...delays) + 700);
    });
    return () => {
      clearTimeout(settle);
      forget();
      box.classList.remove('drained');
    };
  }, []);
}
