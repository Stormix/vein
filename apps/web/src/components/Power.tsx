import { useEffect, useRef, useState } from 'react';
import { ANSWER, MATCHES } from '../data/bank';
import { isCalm } from '../lib/motion';
import { createStage, type Stage } from '../lib/stage';
import { ReplyLine } from './Code';
import { Reply } from './Reply';
import { UnplugIt } from './Titles';

export function Power() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const power = useRef(true);
  const [on, setOn] = useState(true);

  useEffect(() => {
    const calm = isCalm();
    const created = createStage(canvas.current!, {
      points: 26,
      bright: 0.95,
      fit: (w, h) => ({ R: w * 0.44, center: [w / 2, h / 2] }),
      frame(web, time, step) {
        if (calm) return false;
        web.turn += step * 0.05;
        web.tilt = [Math.sin(time * 0.5) * 0.16 + 0.12, Math.cos(time * 0.4) * 0.2];
        web.fall = power.current ? Math.max(0, web.fall - step * 1.5) : Math.min(1, web.fall + step * 0.62);
        return true;
      },
    });
    stage.current = created;
    if (created && calm) {
      created.web.calm = 1;
      created.web.draw(9);
    }
    return () => created?.dispose();
  }, []);

  const toggle = () => {
    power.current = !on;
    setOn(!on);
    if (!stage.current) return;
    if (isCalm()) {
      stage.current.web.fall = on ? 1 : 0;
      stage.current.web.draw(9);
    }
    stage.current.wake();
  };

  return (
    <>
      <div>
        <UnplugIt off={!on} />
        <p className="say">If Vein stops, your agent carries on without it. Vein can’t block a tool call, and it never approves a command for you.</p>
        <button className="switch" role="switch" aria-checked={on} onClick={toggle}>
          <i />
          Vein
        </button>
      </div>
      <div className="power" data-stop="power">
        <canvas ref={canvas} aria-hidden="true" />
        <Reply className="ran" run={String(on)}>
          <span className="grey">Grep "isFresh" in src</span>
          {'\n\n'}
          {MATCHES.split('\n').map((line) => (
            <span key={line} className="line">
              <ReplyLine>{line}</ReplyLine>
            </span>
          ))}
          {/* It keeps its place while it is off, so the switch stays under the pointer. */}
          <span className={on ? 'line added' : 'line added gone'}>{ANSWER}</span>
        </Reply>
      </div>
    </>
  );
}
