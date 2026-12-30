import { Web } from './web';

export interface Stage {
  web: Web;
  /** Draw again after something changed. */
  wake(): void;
  dispose(): void;
}
interface Options {
  points?: number;
  bright?: number;
  fit(width: number, height: number): { R: number; center: [number, number] };
  /** Move the web. Times are in seconds. Return false when nothing moves any more. */
  frame(web: Web, time: number, step: number): boolean;
}

const seconds = () => performance.now() / 1000;

/** Draws a web while it is on screen, and draws it less sharply when frames get slow. Null without WebGL2. */
export function createStage(canvas: HTMLCanvasElement, { points = innerWidth < 760 ? 26 : 44, bright = 1, fit, frame }: Options): Stage | null {
  let web: Web;
  try {
    web = new Web(canvas, points, bright);
  } catch {
    canvas.hidden = true;
    return null;
  }
  let seen = false;
  let request = 0;
  let last = 0;
  let pace = 16;
  let dpr = Math.min(devicePixelRatio || 1, 2);
  let settle: ReturnType<typeof setTimeout>;

  const size = () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const { R, center } = fit(width, height);
    web.size(width, height, dpr, R, center);
    web.draw(seconds());
  };
  const tick = (now: number) => {
    request = 0;
    if (!seen || document.hidden) return;
    const step = Math.min(50, last ? now - last : 16);
    last = now;
    pace = pace * 0.96 + step * 0.04;
    if (pace > 25 && dpr > 1) {
      dpr = Math.max(1, dpr * 0.75);
      pace = 16;
      size();
    }
    const moving = frame(web, now / 1000, step / 1000);
    web.draw(now / 1000);
    if (moving) request = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (request || !seen) return;
    last = 0;
    request = requestAnimationFrame(tick);
  };

  size();
  const resized = new ResizeObserver(() => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      size();
      wake();
    }, 60);
  });
  resized.observe(canvas);
  const shown = new IntersectionObserver(
    ([entry]) => {
      seen = entry.isIntersecting;
      wake();
    },
    { rootMargin: '40px' },
  );
  shown.observe(canvas);
  document.addEventListener('visibilitychange', wake);

  return {
    web,
    wake,
    dispose() {
      cancelAnimationFrame(request);
      clearTimeout(settle);
      resized.disconnect();
      shown.disconnect();
      document.removeEventListener('visibilitychange', wake);
      web.dispose();
    },
  };
}
