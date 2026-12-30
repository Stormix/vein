import { clamp } from './math';
import { createLoop, isCalm } from './motion';

/** Pixels between two points of the string. */
const GAP = 10;
/** How fast a wave runs along it, in pixels per second. */
const SPEED = 1500;
const STEPS = 6;
/** How much each point drags its neighbours along. It takes out the kinks and leaves the long waves. */
const DRAG = 0.16;
/** How many points a quick flick bends to each side. */
const FLICK = 12;

/**
 * The red thread between the two products. It is drawn as you read, and it is a real string:
 * catch it with the pointer, pull it aside and let go, and the wave runs up and down the page.
 */
export function stringThrough(main: HTMLElement) {
  const path = main.querySelector<SVGPathElement>('#string path')!;
  const head = main.querySelector<SVGCircleElement>('#string circle')!;
  const calm = isCalm();
  let x = 0;
  let top = 0;
  let length = 0;
  /** How far it can be pulled before it slips off the pointer. It stays clear of the text. */
  let reach = 0;
  let aside = new Float32Array(2);
  let speed = new Float32Array(2);
  let drawn = 0;
  let before: number | null = null;
  let held: { at: number; pull: number; side: number } | null = null;

  const measure = () => {
    const page = main.getBoundingClientRect();
    const table = main.querySelector('table')!.getBoundingClientRect();
    const versus = main.querySelector('.versus')!;
    const stacked = getComputedStyle(versus).gridTemplateColumns.split(' ').length < 2;
    x = page.width / 2;
    top = (stacked ? table : versus.getBoundingClientRect()).top - page.top;
    length = table.bottom - page.top - top;
    reach = stacked ? 10 : Math.min(36, page.width * 0.0335 - 6);
    const points = Math.ceil(length / GAP) + 1;
    if (points !== aside.length) {
      aside = new Float32Array(points);
      speed = new Float32Array(points);
      held = null;
    }
    loop.wake();
  };

  const swing = (seconds: number) => {
    const step = seconds / STEPS;
    const tension = (SPEED / GAP) ** 2;
    const fade = Math.exp(-step * 2.2);
    for (let n = 0; n < STEPS; n++) {
      for (let i = 1; i < aside.length - 1; i++) speed[i] = (speed[i] + DRAG * (speed[i - 1] + speed[i + 1] - 2 * speed[i]) + (tension * (aside[i - 1] + aside[i + 1] - 2 * aside[i]) - 60 * aside[i]) * step) * fade;
      for (let i = 1; i < aside.length - 1; i++) aside[i] += speed[i] * step;
      if (held) {
        aside[held.at] = held.pull;
        speed[held.at] = 0;
      }
    }
    if (held || aside.some((a, i) => Math.abs(a) > 0.15 || Math.abs(speed[i]) > 8)) return true;
    aside.fill(0);
    speed.fill(0);
    return false;
  };

  const draw = () => {
    const last = Math.min(aside.length - 1, Math.floor(drawn / GAP));
    let d = `M${x} ${top}`;
    for (let i = 1; i < last; i++) d += `Q${(x + aside[i]).toFixed(1)} ${top + i * GAP} ${(x + (aside[i] + aside[i + 1]) / 2).toFixed(1)} ${top + (i + 0.5) * GAP}`;
    const end = x + aside[last];
    path.setAttribute('d', `${d}L${end} ${top + drawn}`);
    head.setAttribute('cx', `${end}`);
    head.setAttribute('cy', `${top + drawn}`);
  };

  const loop = createLoop((seconds) => {
    const page = main.getBoundingClientRect();
    const goal = calm ? length : clamp(innerHeight * 0.72 - page.top - top, 0, length);
    // What has been read stays drawn.
    if (goal > drawn) drawn += (goal - drawn) * (calm ? 1 : 1 - Math.exp(-seconds * 5));
    drawn = Math.min(drawn, length);
    const moving = !calm && swing(seconds);
    draw();
    return moving || goal - drawn > 0.4;
  });

  /** Bend it to a point at once, for a pointer too quick to hold it. */
  const flick = (at: number, pull: number) => {
    for (let i = Math.max(1, at - FLICK); i < Math.min(aside.length - 1, at + FLICK); i++) {
      aside[i] = pull * Math.cos(((i - at) / FLICK) * (Math.PI / 2)) ** 2;
      speed[i] = 0;
    }
  };

  /** How far the pointer is from the string, and the point beside it, if the string is drawn that far. */
  const place = (event: PointerEvent) => {
    const page = main.getBoundingClientRect();
    const down = event.clientY - page.top - top;
    const at = down < GAP || down > drawn - GAP ? null : clamp(Math.round(down / GAP), 1, aside.length - 2);
    return { from: event.clientX - page.left - x, at };
  };
  const letGo = () => {
    held = null;
    before = null;
  };

  if (!calm) {
    main.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'touch') return;
      const { from, at } = place(event);
      const last = before;
      before = from;
      if (at === null) return void (held = null);
      if (!held && last !== null && last * from < 0) {
        held = { at, pull: 0, side: Math.sign(from) };
        if (Math.abs(from) > reach) flick(at, held.side * reach);
      }
      if (!held) return;
      if (from * held.side < 0 || Math.abs(from) > reach) held = null;
      else held = { ...held, at, pull: from };
      loop.wake();
    });
    main.addEventListener('pointerleave', letGo);
    main.addEventListener('pointerdown', (event) => {
      const { from, at } = place(event);
      if (event.pointerType !== 'touch' || Math.abs(from) > 24 || at === null) return;
      flick(at, from < 0 ? -reach : reach);
      loop.wake();
    });
  }
  addEventListener('scroll', loop.wake, { passive: true });
  void document.fonts.ready.then(() => new ResizeObserver(measure).observe(main));
}
