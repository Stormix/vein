import { useEffect, useRef, useState } from 'react';
import { clamp } from '../lib/graph';
import { createLoop, isCalm, onReached } from '../lib/motion';

/** How Vein cuts shell output, in characters. */
const LIMIT = 14_000;
const HEAD = 5_000;
const TAIL = 9_000;

const MAX = 60_000;
const START = 23_890;
const SPACE = 4;

/** One line of output. `height` springs to `goal`, `red` fades in when the line is cut. */
interface Bar {
  height: number;
  speed: number;
  goal: number;
  red: number;
  cut: boolean;
}

const format = new Intl.NumberFormat('en-US').format;
const natural = (i: number) => 0.62 + 0.38 * Math.abs((Math.sin(i * 12.9898) * 43.7) % 1);

export function LongOutput() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const bars = useRef<Bar[]>([]);
  const amount = useRef(START);
  const loop = useRef<ReturnType<typeof createLoop> | null>(null);
  const [printed, setPrinted] = useState(START);
  const [growing, setGrowing] = useState(false);
  const gone = growing ? 0 : Math.max(0, printed - LIMIT);

  const paint = () => {
    const { clientWidth: width, clientHeight: height } = canvas.current!;
    const pen = canvas.current!.getContext('2d')!;
    const dpr = canvas.current!.width / width;
    pen.setTransform(dpr, 0, 0, dpr, 0, 0);
    pen.clearRect(0, 0, width, height);
    bars.current.forEach((bar, i) => {
      const length = height * 0.92 * bar.height;
      pen.fillStyle = bar.red > 0.5 ? '#df1f3a' : '#f4f0ee';
      pen.fillRect(i * SPACE, (height - length) / 2, 1.5, length);
    });
  };
  const aim = (characters: number, cutting: boolean) => {
    const each = MAX / bars.current.length;
    bars.current.forEach((bar, i) => {
      const at = i * each;
      bar.cut = cutting && characters > LIMIT && at >= HEAD && at < characters - TAIL;
      bar.goal = at >= characters ? 0 : bar.cut ? 0.15 : natural(i);
    });
  };
  const settle = () => {
    for (const bar of bars.current) Object.assign(bar, { height: bar.goal, speed: 0, red: bar.cut ? 1 : 0 });
    paint();
  };
  const move = () => (isCalm() ? settle() : loop.current?.wake());

  useEffect(() => {
    loop.current = createLoop((step) => {
      let moving = false;
      for (const bar of bars.current) {
        const red = bar.cut ? 1 : 0;
        bar.speed += ((bar.goal - bar.height) * 380 - bar.speed * 24) * step;
        bar.height = Math.max(0, bar.height + bar.speed * step);
        bar.red += (red - bar.red) * 0.25;
        if (Math.abs(bar.goal - bar.height) + Math.abs(bar.speed) * 0.05 + Math.abs(red - bar.red) > 0.004) moving = true;
      }
      paint();
      return moving;
    });
    const fit = () => {
      const { clientWidth: width, clientHeight: height } = canvas.current!;
      if (!width) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.current!.width = width * dpr;
      canvas.current!.height = height * dpr;
      bars.current = Array.from({ length: Math.floor(width / SPACE) }, () => ({ height: 0, speed: 0, goal: 0, red: 0, cut: false }));
      aim(amount.current, true);
      settle();
    };
    fit();
    const resized = new ResizeObserver(fit);
    resized.observe(canvas.current!);

    let request = 0;
    const forget = onReached('output', () => {
      if (isCalm()) return;
      const target = amount.current;
      const started = performance.now();
      for (const bar of bars.current) bar.height = 0;
      setGrowing(true);
      const grow = (now: number) => {
        const t = clamp((now - started) / 900, 0, 1);
        if (t < 1 && amount.current === target) {
          const characters = Math.round((target * (1 - (1 - t) ** 3)) / 10) * 10;
          setPrinted(characters);
          aim(characters, false);
          request = requestAnimationFrame(grow);
        } else {
          setGrowing(false);
          setPrinted(amount.current);
          aim(amount.current, true);
        }
        loop.current?.wake();
      };
      request = requestAnimationFrame(grow);
    });
    return () => {
      cancelAnimationFrame(request);
      loop.current?.stop();
      resized.disconnect();
      forget();
    };
  }, []);

  const change = (value: number) => {
    amount.current = value;
    setGrowing(false);
    setPrinted(value);
    aim(value, true);
    move();
  };

  return (
    <>
      <div className="tally">
        <div>
          {format(printed)}
          <span>characters printed</span>
        </div>
        <div className="red">
          {format(gone)}
          <span>left out</span>
        </div>
      </div>
      <canvas ref={canvas} className="ticks" aria-hidden="true" />
      <input type="range" min={2000} max={MAX} step={10} value={growing ? amount.current : printed} aria-label="Characters printed by a command" onChange={(event) => change(event.currentTarget.valueAsNumber)} />
      <pre className="answer said">
        {growing
          ? 'Printing…'
          : gone
            ? `[vein: ${gone} characters left out. Full output: C:\\Users\\you\\AppData\\Local\\vein\\outputs\\1798569778130.txt. To see less, filter the output or narrow the command.]`
            : `Nothing is cut below ${format(LIMIT)} characters.`}
      </pre>
    </>
  );
}
