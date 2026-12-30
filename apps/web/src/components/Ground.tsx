import { useEffect, useRef } from 'react';
import { angles, functions, TAU } from '../lib/graph';
import { GROUND_TILT, groundFit, LANDING } from '../lib/ground';
import { isCalm, on, onReached } from '../lib/motion';
import { createStage } from '../lib/stage';

/** The thread starts under the first function of the page and lands on the same one. */
const HOME = functions.findIndex((f) => f.name === 'path_key');

/** The last ring lies flat, like ground under the install command. The thread down the page plugs into it. */
export function Ground() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const calm = isCalm();
    let lit = -9;
    let from = 0;
    const stage = createStage(canvas.current!, {
      points: 34,
      fit: groundFit,
      frame(web, time) {
        if (calm) return false;
        const since = time - lit;
        web.from = from;
        web.wave = since >= 0 && since < 1.6 ? since * 1.15 : -1;
        web.bright = 1 + (since >= 0 ? 1.8 * Math.exp(-since * 2.2) * Math.min(1, since * 9) : 0);
        return true;
      },
    });
    if (!stage) return;
    const { web } = stage;
    web.tilt = [GROUND_TILT, 0];
    web.lift = 0.5;
    web.turn = LANDING - angles[HOME];
    web.calm = calm ? 1 : 0;
    if (calm) web.draw(9);

    /** Light runs both ways along the ring from this angle. */
    const light = (angle: number) => {
      lit = performance.now() / 1000;
      from = angle - web.turn;
      stage.wake();
    };
    const forgetThread = onReached('ground', () => {
      web.pick(HOME, calm ? -9 : performance.now() / 1000 + 0.05);
      web.dim = 0.7;
      if (calm) return web.draw(9);
      light(LANDING);
    });
    const forgetCopy = on('copy', () => {
      if (calm) return;
      light(-Math.PI / 2);
      for (let i = 0; i < 8; i++) web.pluck([Math.cos((i / 8) * TAU) * 0.5, Math.sin((i / 8) * TAU) * 0.5], [0, -0.16], lit + i * 0.09);
    });
    return () => {
      forgetThread();
      forgetCopy();
      stage.dispose();
    };
  }, []);

  return <canvas ref={canvas} id="ground" aria-hidden="true" />;
}
