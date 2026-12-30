import { useRef, useState } from 'react';
import { EASE_OUT, emit, isCalm } from '../lib/motion';
import { Code, ReplyLine, useBleed } from './Code';
import { Reply } from './Reply';

/** The ways out of the blood bank. The van had no check when the first review started. */
const WAYS = [
  { place: 'src/ward.ts:4', code: 'return isFresh(unit, 42);' },
  { place: 'src/rush.ts:5', code: 'return units.find((unit) => unit.type === "O-" && isFresh(unit, 42));' },
  { place: 'src/van.ts:5', code: 'return units.filter((unit) => unit.type === type', fix: ' && isFresh(unit, 42)', rest: ').slice(0, count);' },
];

/** From a real run of the goal loop on this change, in the words of the two reviewers, the agent and Vein. */
const STEPS = [
  { button: 'Ask a fresh reviewer', head: 'No review yet.', lines: [] },
  {
    button: 'Fix it',
    head: 'review 1: fail',
    lines: [
      'src/van.ts:5 load filters only by type and count, so units older than 42 days are sent to other hospitals.',
      'src/rush.ts:5 No test calls rush, so removing or breaking the age check would let expired O negative out in an emergency without any test failing.',
      'src/ward.ts:4 No test calls canGive, so a wrong or removed age limit would let expired blood be given on the ward without any test failing.',
    ],
    next: 'Fix the findings, then run review 2 with a fresh reviewer.',
  },
  {
    button: 'Ask another reviewer',
    head: 'round 2',
    lines: ['src/van.ts: load now keeps only units where isFresh(unit, 42) holds.', 'test/exits.test.mjs (new): one test each for rush, load and canGive.', 'npm test passes all 4 tests.'],
  },
  {
    button: 'Start over',
    head: 'review 2: pass',
    lines: ['All three ways out (rush, van load, ward canGive) refuse blood older than 42 days, and each has a test with a 43-day unit that would catch removal of the check.'],
    next: 'Stop: the review passed.',
  },
];

export function SecondOpinion() {
  const code = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const { button, head, lines, next } = STEPS[step];

  useBleed(code, 'review');

  const go = () => {
    const now = (step + 1) % STEPS.length;
    setStep(now);
    if (now === 1) emit('rejected');
    if (now === 3) emit('passed');
    if (now !== 1 || isCalm()) return;
    [...code.current!.children].forEach((way, i) => way.animate([0, -6, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 320, delay: (2 - i) * 70, easing: EASE_OUT }));
  };

  return (
    <div className="second">
      <div className="ways" ref={code}>
        {WAYS.map(({ place, code: source, fix, rest }) => (
          <div key={place} className={fix && step === 1 ? 'way leak' : 'way'}>
            <h3>{place}</h3>
            <code>
              <Code>{source}</Code>
              {fix && step > 1 && (
                <span className="fix">
                  <Code>{fix}</Code>
                </span>
              )}
              {rest && <Code>{rest}</Code>}
            </code>
          </div>
        ))}
      </div>
      <button className="do" onClick={go}>
        {button}
      </button>
      <Reply className="verdict" run={step}>
        <span className={step === 1 ? 'red' : step === 3 ? 'path' : 'grey'}>{head}</span>
        {lines.map((line) => (
          <span key={line} className="line">
            <ReplyLine>{line}</ReplyLine>
          </span>
        ))}
        {next && <span className="line grey">{next}</span>}
      </Reply>
    </div>
  );
}
