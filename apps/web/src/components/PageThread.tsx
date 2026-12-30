import { useEffect, useRef } from 'react';
import { clamp } from '../lib/graph';
import { landingPoint } from '../lib/ground';
import { createLoop, isCalm, opening, reach } from '../lib/motion';

const SAMPLES = 160;

/** One red thread runs down the page. It is drawn as you read, wakes each demo when it gets there, and plugs into the last ring. */
export function PageThread() {
  const svg = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);
  const head = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const main = svg.current!.closest('main')!;
    const demos = [...main.querySelectorAll<HTMLElement>('[data-stop]')];
    const calm = isCalm();
    const isWide = () => innerWidth > 1100;
    let stops: { id: string; x: number; top: number; bottom: number }[] = [];
    let total = 0;
    let begin = 0;
    let heights: number[] = [];
    let drawn = 0;
    let sway = 0;
    let speed = 0;
    let scrolled = scrollY;

    /** The way down: through the gutter beside each demo, across the open gap, down the right edge and onto the last ring. */
    const trace = (bend: number) => {
      const { top, width } = main.getBoundingClientRect();
      const box = (selector: string) => main.querySelector(selector)!.getBoundingClientRect();
      // The ring's canvas starts at the top of the page, this drawing at the top of `main`.
      let [x, y] = opening.start ?? [width * 0.36, 0];
      if (opening.start) y -= top + scrollY;
      begin = y;
      const parts = [`M${x} ${y}`];
      for (const stop of stops) {
        const middle = (y + stop.top) / 2;
        const third = (stop.bottom - stop.top) / 3;
        parts.push(`C${x + bend} ${middle} ${stop.x - bend} ${middle} ${stop.x} ${stop.top}`);
        parts.push(`C${stop.x + bend * 0.8} ${stop.top + third} ${stop.x + bend * 0.8} ${stop.bottom - third} ${stop.x} ${stop.bottom}`);
        x = stop.x;
        y = stop.bottom;
      }
      const crossing = (box('.facts').top + box('.facts table').top) / 2 - top;
      const right = width - Math.max(14, innerWidth * 0.0165);
      const turn = box('footer').bottom - top + 10;
      const end = box('.end');
      const [landX, landY] = landingPoint(end.width, end.height);
      const ground = end.top - top + landY;
      const middle = (turn + ground) / 2;
      parts.push(`L${x} ${crossing - 40} Q${x} ${crossing} ${x + 40} ${crossing} L${right - 40} ${crossing} Q${right} ${crossing} ${right} ${crossing + 40}`);
      parts.push(`L${right + bend * 0.3} ${turn} C${right} ${middle} ${landX} ${middle} ${landX} ${ground}`);
      path.current!.setAttribute('d', parts.join(''));
    };
    const plan = () => {
      const { top, left, width, height } = main.getBoundingClientRect();
      svg.current!.setAttribute('viewBox', `0 0 ${width} ${height}`);
      stops = demos.map((demo) => {
        const box = demo.getBoundingClientRect();
        return { id: demo.dataset.stop!, x: box.left - left - innerWidth * 0.03, top: box.top - top + 6, bottom: box.bottom - top - 6 };
      });
      if (!isWide()) return;
      trace(0);
      total = path.current!.getTotalLength();
      heights = Array.from({ length: SAMPLES + 1 }, (_, i) => path.current!.getPointAtLength((total * i) / SAMPLES).y);
    };
    /** How much of the thread lies above a height on the page. */
    const lengthAbove = (y: number) => {
      let i = 1;
      while (i < SAMPLES && heights[i] < y) i++;
      return (total * (i - 1 + clamp((y - heights[i - 1]) / Math.max(1, heights[i] - heights[i - 1]), 0, 1))) / SAMPLES;
    };

    const loop = createLoop((step) => {
      const page = main.getBoundingClientRect();
      // The thread follows the reader at two thirds of the window, and catches up at the end of the page.
      const left = page.bottom - innerHeight;
      const line = 0.66 + 0.34 * clamp(1 - left / (innerHeight * 0.4), 0, 1);
      const y = innerHeight * line - page.top;
      const moved = scrollY - scrolled;
      scrolled = scrollY;
      for (const stop of stops) if (y > stop.top + 30) reach(stop.id);
      if (!isWide()) {
        if (left < innerHeight * 0.1) reach('ground');
        return false;
      }
      if (!calm) {
        speed += (clamp(moved * 1.5, -30, 30) * 26 - sway * 190 - speed * 9) * step;
        sway += speed * step;
      }
      trace(sway);
      // The start moves with the first ring, which makes the thread a little longer or shorter.
      const length = path.current!.getTotalLength();
      const goal = calm ? length : y < begin ? 0 : clamp(lengthAbove(y) + length - total, 0, length);
      drawn = calm ? goal : drawn + (goal - drawn) * (1 - Math.exp(-step * 9));
      path.current!.setAttribute('stroke-dasharray', `${drawn} ${length + 400}`);
      const point = path.current!.getPointAtLength(Math.min(drawn, length - 1));
      head.current!.setAttribute('cx', `${point.x}`);
      head.current!.setAttribute('cy', `${point.y}`);
      head.current!.setAttribute('opacity', drawn > 4 ? '1' : '0');
      if (drawn > length - 6) reach('ground');
      const ringInView = page.top > 0 && page.top + begin < innerHeight;
      return ringInView || Math.abs(goal - drawn) > 0.4 || Math.abs(sway) + Math.abs(speed) * 0.05 > 0.05;
    });

    const replan = () => {
      plan();
      loop.wake();
    };
    void document.fonts.ready.then(replan);
    const resized = new ResizeObserver(replan);
    resized.observe(main);
    addEventListener('scroll', loop.wake, { passive: true });
    return () => {
      loop.stop();
      resized.disconnect();
      removeEventListener('scroll', loop.wake);
    };
  }, []);

  return (
    <svg ref={svg} id="line" aria-hidden="true" preserveAspectRatio="none">
      <path ref={path} strokeDasharray="0 1" />
      <circle ref={head} r="4" opacity="0" />
    </svg>
  );
}
