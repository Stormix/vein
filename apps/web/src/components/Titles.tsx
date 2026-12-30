import { useEffect, useRef, useState } from 'react';
import { EASE_OUT, isCalm, on, onReached } from '../lib/motion';

/** Headings that do what they say. A screen reader gets the plain sentence. */

const Letters = ({ text }: { text: string }) =>
  text.split(' ').map((word, w) => (
    <span key={w}>
      {w > 0 && ' '}
      <span className="word">
        {[...word].map((letter, i) => (
          <span key={i} className="letter">
            {letter}
          </span>
        ))}
      </span>
    </span>
  ));

/** It unfolds, one word at a time. */
export function StartsWithAMap() {
  const title = useRef<HTMLSpanElement>(null);

  useEffect(
    () =>
      onReached('map', () => {
        if (isCalm()) return;
        [...title.current!.children].forEach((word, i) => word.animate([{ transform: `perspective(500px) rotateX(${i % 2 ? 88 : -88}deg)` }, { transform: 'perspective(500px) rotateX(0)' }], { duration: 520, delay: i * 90, easing: EASE_OUT, fill: 'backwards' }));
      }),
    [],
  );

  return (
    <h2>
      <span className="sr">It starts with a map</span>
      <span ref={title} aria-hidden="true">
        {'It starts with a map'.split(' ').map((word, i) => (
          <span key={i} className="word">
            {word}
            {i < 4 && '\u00a0'}
          </span>
        ))}
      </span>
    </h2>
  );
}

/** The letters are strings. */
export function WhoCalls() {
  const title = useRef<HTMLHeadingElement>(null);
  const strum = (letter: Element, delay = 0, pull = 0.16) =>
    letter.animate(
      [0, -1, 0.72, -0.5, 0.33, -0.2, 0.1, 0].map((swing) => ({ transform: `translateY(${swing * pull}em)` })),
      { duration: 620, delay, easing: 'ease-out' },
    );

  useEffect(
    () =>
      onReached('callers', () => {
        if (isCalm()) return;
        // The red thread touches the last letter first.
        [...title.current!.querySelectorAll('.letter')].reverse().forEach((letter, i) => strum(letter, i * 34, 0.1));
      }),
    [],
  );

  return (
    <h2 ref={title}>
      <span className="sr">Who calls this?</span>
      <span
        aria-hidden="true"
        onPointerOver={(event) => {
          const letter = event.target as Element;
          if (!letter.classList.contains('letter') || isCalm()) return;
          strum(letter);
        }}
      >
        <Letters text="Who calls this?" />
      </span>
    </h2>
  );
}

/** It arrives misspelled, gets underlined and puts itself right. */
export function CatchesMistakes() {
  const first = useRef<HTMLSpanElement>(null);
  const second = useRef<HTMLSpanElement>(null);
  const squiggle = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (isCalm()) return;
    const [s, t] = [first.current!, second.current!];
    const swap = () => {
      s.style.transform = `translateX(${t.offsetWidth}px)`;
      t.style.transform = `translateX(${-s.offsetWidth}px)`;
    };
    const fix = () => {
      const [fromS, fromT] = [s.style.transform, t.style.transform];
      s.style.transform = t.style.transform = '';
      s.animate([{ transform: fromS }, { transform: `${fromS} translate(-50%, -.34em)` }, { transform: 'none' }], { duration: 460, easing: EASE_OUT });
      t.animate([{ transform: fromT }, { transform: `${fromT} translate(50%, .3em)` }, { transform: 'none' }], { duration: 460, easing: EASE_OUT });
    };
    /** Uncover it from the left, or wipe it away to the right. */
    const wipe = (from: string, to: string, duration: number) => squiggle.current!.animate([{ clipPath: `inset(-9px ${from}` }, { clipPath: `inset(-9px ${to}` }], { duration, easing: 'ease-out', fill: 'forwards' });
    let timers: number[] = [];
    const play = () => {
      timers.forEach(clearTimeout);
      swap();
      wipe('100% -9px 0)', '0% -9px 0)', 340);
      timers = [
        window.setTimeout(() => {
          fix();
        }, 950),
        window.setTimeout(() => wipe('0% -9px 0)', '0% -9px 100%)', 260), 1200),
      ];
    };
    void document.fonts.ready.then(swap);
    const forget = [onReached('mistake', play), on('mistake', play)];
    return () => {
      timers.forEach(clearTimeout);
      forget.forEach((stop) => stop());
    };
  }, []);

  return (
    <h2>
      <span className="sr">It catches mistakes</span>
      <span aria-hidden="true">
        It catches{' '}
        <span className="word typo">
          mi
          <span className="letter" ref={first}>
            s
          </span>
          <span className="letter" ref={second}>
            t
          </span>
          akes
          <svg ref={squiggle} viewBox="0 0 200 8" preserveAspectRatio="none">
            <path vectorEffect="non-scaling-stroke" d={`M0 4${' q5 -5 10 0 t10 0'.repeat(10)}`} />
          </svg>
        </span>
      </span>
    </h2>
  );
}

/** The first half is crossed out when a reviewer disagrees, and stands again when one agrees. */
export function SaysWho() {
  const strike = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const cross = (on: boolean) => () => {
      const [from, to] = on ? ['inset(-9px 100% -9px 0)', 'inset(-9px 0 -9px 0)'] : ['inset(-9px 0 -9px 0)', 'inset(-9px 0 -9px 100%)'];
      strike.current!.animate([{ clipPath: from }, { clipPath: to }], { duration: isCalm() ? 0 : 320, easing: EASE_OUT, fill: 'forwards' });
    };
    const forget = [on('rejected', cross(true)), on('passed', cross(false))];
    return () => forget.forEach((stop) => stop());
  }, []);

  return (
    <h2>
      <span className="word claim">
        “It’s done.”
        <span ref={strike} className="strike" aria-hidden="true" />
      </span>
      <br />
      Says who?
    </h2>
  );
}

const MIDDLE = ' is mostly the same line, and the same line, and the same line, and the same line, so it ';

/** It loses its own middle. */
export function LongOutputGetsCut() {
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (isCalm()) return;
    setLeft(MIDDLE.length);
    let request = 0;
    const forget = onReached('output', () => {
      const started = performance.now() + 700;
      const cut = (now: number) => {
        const t = Math.min(1, Math.max(0, (now - started) / 780));
        setLeft(Math.round(MIDDLE.length * (1 - t * t)));
        if (t < 1) request = requestAnimationFrame(cut);
      };
      request = requestAnimationFrame(cut);
    });
    return () => {
      cancelAnimationFrame(request);
      forget();
    };
  }, []);

  const half = Math.ceil(left / 2);
  return (
    <h2 className="ramble">
      <span className="sr">Long output gets cut</span>
      <span aria-hidden="true">
        Long output{left ? MIDDLE.slice(0, half) : ' '}
        {left < MIDDLE.length && <span className="red">…</span>}
        {left ? MIDDLE.slice(MIDDLE.length - (left - half)) : ' '}
        {'gets\u00a0cut'}
      </span>
    </h2>
  );
}

/** The second half comes true when a note arrives on the other side. */
export function TellOne() {
  const answer = useRef<HTMLSpanElement>(null);
  const [known, setKnown] = useState(true);

  useEffect(() => {
    if (!isCalm()) setKnown(false);
    return on('note', () => {
      setKnown(true);
      if (isCalm()) return;
      answer.current!.querySelectorAll('.letter').forEach((letter, i) => letter.animate([{ color: '#ff5168', transform: 'translateY(-.12em)' }, { color: '#f4f0ee', transform: 'none' }], { duration: 700, delay: i * 38, easing: EASE_OUT }));
    });
  }, []);

  return (
    <h2>
      <span className="sr">Tell one. Both know.</span>
      <span aria-hidden="true">
        Tell one.
        <br />
        <span ref={answer} className={known ? 'known' : 'unknown'}>
          <Letters text="Both know." />
        </span>
      </span>
    </h2>
  );
}

/** Off, the first half goes limp. The second half doesn't move. */
export function UnplugIt({ off }: { off: boolean }) {
  const cord = useRef<HTMLSpanElement>(null);
  const before = useRef(off);

  useEffect(() => {
    if (before.current === off) return;
    before.current = off;
    cord.current!.querySelectorAll<HTMLElement>('.letter').forEach((letter, i) => {
      const lean = ((i * 37) % 15) - 7;
      const limp = `translateY(${((i * 29) % 10) / 140}em) rotate(${lean}deg)`;
      letter.style.transform = off ? limp : '';
      if (isCalm()) return;
      const frames = off
        ? [{ transform: 'none' }, { transform: `translateY(.12em) rotate(${lean * 2.6}deg)`, offset: 0.3 }, { transform: `translateY(.05em) rotate(${lean * -0.6}deg)`, offset: 0.55 }, { transform: `translateY(.11em) rotate(${lean * 1.5}deg)`, offset: 0.78 }, { transform: limp }]
        : [{ transform: limp }, { transform: 'translateY(-.08em)', offset: 0.5 }, { transform: 'none' }];
      letter.animate(frames, { duration: off ? 1100 : 360, delay: i * (off ? 45 : 18), easing: 'ease-out', fill: 'backwards' });
    });
  }, [off]);

  return (
    <h2>
      <span className="sr">Unplug it. Nothing breaks.</span>
      <span aria-hidden="true">
        <span ref={cord} className={off ? 'cord limp' : 'cord'}>
          <Letters text="Unplug it." />
        </span>
        <br />
        Nothing breaks.
      </span>
    </h2>
  );
}
