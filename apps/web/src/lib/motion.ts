export const EASE_OUT = 'cubic-bezier(.16, 1, .3, 1)';
export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

type Listener = () => void;

/** The red thread down the page reaches each demo once. A demo that loads later still hears about it. */
const reached = new Set<string>();
const waiting = new Map<string, Set<Listener>>();

export function onReached(id: string, listener: Listener) {
  if (reached.has(id)) {
    listener();
    return () => {};
  }
  const listeners = waiting.get(id) ?? new Set();
  waiting.set(id, listeners.add(listener));
  return () => void listeners.delete(listener);
}
export function reach(id: string) {
  if (reached.has(id)) return;
  reached.add(id);
  waiting.get(id)?.forEach((listener) => listener());
}

/** The point on the rim of the first ring where the thread down the page starts, in pixels from the top left of the page. */
export const opening = { start: null as [number, number] | null };

/** Things that happen in one part of the page and are answered in another. */
type Moment = 'copy' | 'mistake' | 'note' | 'rejected' | 'passed';
const moments: Record<Moment, Set<Listener>> = { copy: new Set(), mistake: new Set(), note: new Set(), rejected: new Set(), passed: new Set() };
export const emit = (moment: Moment) => moments[moment].forEach((listener) => listener());
export function on(moment: Moment, listener: Listener) {
  moments[moment].add(listener);
  return () => void moments[moment].delete(listener);
}

/** Calls `step` every frame until it returns false. `wake` starts it again. */
export function createLoop(step: (seconds: number) => boolean) {
  let request = 0;
  let last = 0;
  const tick = (now: number) => {
    request = 0;
    const seconds = Math.min(0.03, (now - last) / 1000 || 0.016);
    last = now;
    if (step(seconds)) request = requestAnimationFrame(tick);
  };
  return {
    wake() {
      if (request) return;
      last = performance.now();
      request = requestAnimationFrame(tick);
    },
    stop: () => cancelAnimationFrame(request),
  };
}
