import { GitHub } from './GitHub';
import { Logo } from './Logo';
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { RELEASED } from '../data/release';
import { angles, clamp, functions, TAU } from '../lib/graph';
import { isCalm, opening } from '../lib/motion';
import { byName } from '../lib/names';
import { createStage, type Stage } from '../lib/stage';
import { Finder } from './Finder';
import { Unfinished } from './Unfinished';

const TOUR = ['path_key', 'folder_of', 'confirmed_over', 'slashed', 'ranked', 'resolve'].flatMap((name) => byName.get(name) ?? []);
const START = TOUR[0];
const TOUR_PAUSE = 4.4;
/** How far from the middle the ring still feels the pointer, in ring radii. The longest ticks end just inside it. */
const REACH = 1.18;
/** Where the thread down the page leaves the ring: low on the left. */
const LEAVE = 2.15;

const count = (n: number) => `${n} ${n === 1 ? 'function' : 'functions'}`;
const isSmall = () => innerWidth <= 760;
const now = () => performance.now() / 1000;

interface Hand {
  /** Where the pointer was when the threads were last pulled, in ring space. */
  last: [number, number] | null;
  drag: { angle: number; time: number; far: number } | null;
}

export function Hero() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const stage = useRef<Stage | null>(null);
  const hand = useRef<Hand>({ last: null, drag: null });
  const motion = useRef({ picked: -1, visitor: false, cycle: 0, goal: null as number | null, speed: 0, aim: [0, 0], lands: [] as number[], landed: 0, born: -1, away: 0 });
  const [shown, setShown] = useState(START);
  const [landed, setLanded] = useState<number | null>(null);
  const [flat, setFlat] = useState(false);

  const pick = (n: number) => {
    const m = motion.current;
    if (n === m.picked) return;
    m.picked = n;
    setShown(n);
    if (!stage.current) return;
    const calm = isCalm();
    m.lands = stage.current.web.pick(n, calm ? -9 : now());
    m.landed = 0;
    setLanded(calm || m.visitor || !m.lands.length ? null : 0);
    stage.current.web.dim = 0.62;
    stage.current.wake();
  };

  /** Keep the name beside its dot, on the inside of the ring and on the canvas. It rests while the ring tours by itself. */
  const label = () => {
    const { picked, visitor } = motion.current;
    const element = tag.current;
    if (!element || !stage.current) return;
    element.hidden = !visitor || picked < 0;
    if (element.hidden) return;
    const { web } = stage.current;
    const [x, y] = web.dot(picked);
    const { offsetWidth: width, offsetHeight: height } = element;
    const left = clamp(x < web.center[0] ? x + 14 : x - 14 - width, 8, web.width - width - 8);
    const top = clamp(y - height - 10, scrollY + 8, Math.min(web.height, scrollY + innerHeight) - height - 8);
    element.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  };

  /** Turn the ring until the function and its callers face the reader. */
  const face = (n: number) => {
    if (!stage.current) return;
    const { web, wake } = stage.current;
    const { callers } = functions[n];
    let x = Math.cos(angles[n]) * 2;
    let y = Math.sin(angles[n]) * 2;
    for (const c of callers) {
      x += (Math.cos(angles[c]) / callers.length) * 3;
      y += (Math.sin(angles[c]) / callers.length) * 3;
    }
    const turn = Math.PI - Math.atan2(y, x) - web.turn;
    const goal = web.turn + ((((turn + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
    if (isCalm()) web.turn = goal;
    else motion.current.goal = goal;
    wake();
  };

  useEffect(() => {
    const m = motion.current;
    const calm = isCalm();
    const screen = () => canvas.current!.closest('.hero')!.clientHeight;
    const created = createStage(canvas.current!, {
      fit: (w, h) => (isSmall() ? { R: w * 0.43, center: [w / 2, h / 2] } 
          : // The canvas runs on below the opening screen, so that the ring is whole there.
            { R: Math.max(screen() * 0.7, w * 0.35), center: [w * 0.667, screen() / 2] }),
      frame(web, time, step) {
        if (calm) return false;
        if (m.born < 0) m.born = time;
        const grown = clamp((time - m.born) / 1.7, 0, 1);
        web.open = grown >= 1 ? 2 : grown * (1.9 - 0.9 * grown);
        if (grown > 0.62 && m.picked < 0) {
          pick(START);
          face(START);
          m.cycle = time;
        }
        if (m.goal !== null) {
          web.turn += (m.goal - web.turn) * (1 - Math.exp(-step * 3.4));
          if (Math.abs(m.goal - web.turn) < 0.0006) m.goal = null;
        } else if (!hand.current.drag) {
          web.turn += m.speed * step + (m.visitor ? 0 : step * 0.016);
          m.speed *= Math.exp(-step * 1.5);
        }
        const scrolled = clamp(scrollY / innerHeight, 0, 1);
        const follow = 1 - Math.exp(-step * 5);
        web.tilt[0] += (-m.aim[1] * 0.16 + scrolled + (1 - Math.min(1, grown * 1.15)) * 0.85 - web.tilt[0]) * follow;
        web.tilt[1] += (m.aim[0] * 0.2 - web.tilt[1]) * follow;

        opening.start = web.rim(LEAVE);
        label();

        const before = m.landed;
        while (m.landed < m.lands.length && time > m.lands[m.landed]) m.landed++;
        if (m.landed !== before && !m.visitor) {
          setLanded(m.landed === m.lands.length ? null : m.landed);
        }
        if (!m.visitor && m.picked >= 0 && time - m.cycle > TOUR_PAUSE && scrolled < 0.6) {
          m.cycle = time;
          const next = TOUR[(TOUR.indexOf(m.picked) + 1) % TOUR.length];
          pick(next);
          face(next);
        }
        return true;
      },
    });
    if (!created) return setFlat(true);
    stage.current = created;
    if (calm) {
      created.web.calm = 1;
      pick(START);
      face(START);
      opening.start = created.web.rim(LEAVE);
      created.web.draw(9);
    } else {
      created.web.open = 0;
      created.web.tilt = [0.85, 0];
    }
    return () => {
      clearTimeout(m.away);
      stage.current = null;
      created.dispose();
    };
  }, []);

  // A new name has a new width.
  useLayoutEffect(label, [shown]);

  const redrawStill = () => {
    if (!isCalm() || !stage.current) return;
    stage.current.web.draw(9);
    label();
  };

  /** Pointer position on the canvas, and in ring space where the ring has radius 1. */
  const locate = (event: PointerEvent) => {
    const { web } = stage.current!;
    const box = canvas.current!.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    return { x, y, u: (x - web.center[0]) / web.R, v: (y - web.center[1]) / web.R };
  };

  const onMove = (event: PointerEvent) => {
    const m = motion.current;
    if (!stage.current || (m.picked < 0 && !isCalm())) return;
    const { web, wake } = stage.current;
    const { x, y, u, v } = locate(event);
    const { drag, last } = hand.current;
    if (!drag && Math.hypot(u, v) > REACH) {
      if (last) onLeave();
      return;
    }
    m.aim = [clamp(u, -1, 1), clamp(v, -1, 1)];
    clearTimeout(m.away);
    if (drag) {
      const angle = Math.atan2(v, u);
      let by = angle - drag.angle;
      if (by > Math.PI) by -= TAU;
      if (by < -Math.PI) by += TAU;
      const time = now();
      web.turn += by;
      m.speed = m.speed * 0.7 + (by / Math.max(0.004, time - drag.time)) * 0.3;
      hand.current.drag = { angle, time, far: drag.far + Math.abs(by) };
      if (drag.far > 0.03) canvas.current!.classList.add('held');
      wake();
      redrawStill();
      return;
    }
    m.visitor = true;
    m.goal = null;
    m.speed *= 0.5;
    if (!last) hand.current.last = [u, v];
    else {
      const dx = u - last[0];
      const dy = v - last[1];
      const far = Math.hypot(dx, dy);
      if (far > 0.018) {
        const pull = Math.min(0.13, far * 1.1) / far;
        web.pluck([u, v], [dx * pull, dy * pull], now());
        hand.current.last = [u, v];
      }
    }
    pick(web.toward(x, y));
    redrawStill();
  };

  const onDown = (event: PointerEvent) => {
    if (!stage.current) return;
    onMove(event);
    const { u, v } = locate(event);
    if (Math.hypot(u, v) > REACH) return;
    hand.current.drag = { angle: Math.atan2(v, u), time: now(), far: 0 };
    motion.current.goal = null;
    motion.current.speed = 0;
    if (event.pointerType === 'mouse') canvas.current!.setPointerCapture(event.pointerId);
  };

  const onRelease = () => {
    const m = motion.current;
    const { drag } = hand.current;
    m.speed = drag && now() - drag.time > 0.08 ? 0 : clamp(m.speed, -5, 5);
    hand.current.drag = null;
    canvas.current!.classList.remove('held');
    stage.current?.wake();
  };

  const onLeave = () => {
    const m = motion.current;
    hand.current.last = null;
    m.aim = [0, 0];
    clearTimeout(m.away);
    m.away = window.setTimeout(() => {
      if (document.activeElement === input.current) return;
      m.visitor = false;
      m.cycle = now() - 1;
    }, 2600);
  };

  const preview = (n: number) => {
    motion.current.visitor = true;
    motion.current.goal = null;
    pick(n);
    redrawStill();
  };
  const go = (n: number) => {
    preview(n);
    face(n);
    redrawStill();
  };
  const { name, at, callers, calls } = functions[shown];
  return (
    <section className="hero" id="top">
      {!flat && (
        <div className="ringbox">
          <canvas
            ref={canvas}
            id="ring"
            role="img"
            aria-label="Every function in Vein’s own code on a ring, with a thread for each call"
            onPointerMove={onMove}
            onPointerDown={onDown}
            onPointerUp={onRelease}
            onPointerCancel={onRelease}
            onPointerLeave={onLeave}
          />
          <div className="tag" ref={tag} aria-hidden="true" hidden>
            {name}
          </div>
        </div>
      )}
      <header>
        <h1>
          <Logo />
          Vein
        </h1>
        <Unfinished />
        <p>
          See what’s attached
          <br />
          before you pull
        </p>
        <p className="what">
          A code graph for
          <br />
          Claude Code and Codex
        </p>
        <div className="ways-in">
          {RELEASED && (
            <a className="start" href="#install">
              Install Vein
            </a>
          )}
          <a className={RELEASED ? 'start quiet' : 'start'} href="#film">
            See how it works
          </a>
          {!RELEASED && (
            <a className="start quiet" href="#install">
              Get Vein, soon
            </a>
          )}
        </div>
      </header>
      <nav aria-label="Main">
        <a href="/docs/">Docs</a>
        {RELEASED && <a href="#install">Install</a>}
        <GitHub />
      </nav>
      <div className="who">
        <output htmlFor="find" aria-live="off">
          <strong>{name}</strong>
          <div className="mono at">{at}</div>
          <div>
            <i /> {callers.length ? `Called by ${count(landed === null ? callers.length : Math.max(1, landed))}` : 'Nothing calls it'}
          </div>
          <div>
            <i className="out" /> {calls.length ? `Calls ${count(calls.length)}` : 'Calls nothing else here'}
          </div>
        </output>
        <Finder input={input} shown={shown} onPreview={preview} onPick={go} />
      </div>
    </section>
  );
}
