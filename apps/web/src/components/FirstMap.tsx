import { useEffect, useRef, useState } from 'react';
import { MAP } from '../data/bank';
import { EASE_OUT, isCalm, onReached } from '../lib/motion';
import { Code } from './Code';

const LINES = MAP.split('\n');
/** Where the paper is folded. Each piece is a run of lines. */
const PIECES = [LINES.slice(0, 5), LINES.slice(5, 9), LINES.slice(9, 13), LINES.slice(13)];

const SYMBOL = /^( +)(\d+)(: )(.*?)(?:( {2}<- )(.*))?$/;
const FILE = /^([\w./]+)( .*)?$/;

function Line({ children: line }: { children: string }) {
  const symbol = SYMBOL.exec(line);
  if (symbol) {
    const [, gap, number, colon, code, arrow, users] = symbol;
    return (
      <>
        {gap}
        <span className="number">{number}</span>
        <span className="mark">{colon}</span>
        <Code>{code}</Code>
        {users && (
          <>
            <span className="mark">{arrow}</span>
            <span className="red">{users}</span>
          </>
        )}
      </>
    );
  }
  const file = FILE.exec(line);
  if (!file || line.startsWith('[')) return <span className="grey">{line}</span>;
  return (
    <>
      <span className="path">{file[1]}</span>
      <span className="grey">{file[2]}</span>
    </>
  );
}

/** How the paper lies when it is folded again. Nobody has ever folded a map back the right way. */
const WRONG = [
  'rotate(-1.2deg)',
  'translateY(-74%) rotate(3.4deg) skewX(-3deg)',
  'translateY(-168%) rotate(-5deg) translateX(3%)',
  'translateY(-258%) rotate(7deg) translateX(-2%)',
];

export function FirstMap() {
  const paper = useRef<HTMLDivElement>(null);
  const [folded, setFolded] = useState(false);

  const move = (fold: boolean) => {
    [...paper.current!.children].forEach((piece, i) => {
      const element = piece as HTMLElement;
      const before = getComputedStyle(element).transform;
      element.style.transform = fold ? WRONG[i] : '';
      if (isCalm()) return;
      const over = `perspective(900px) ${fold ? WRONG[i] : ''} rotateX(${i % 2 ? 62 : -62}deg)`;
      element.animate([{ transform: before === 'none' ? 'perspective(900px)' : before }, { transform: over, offset: 0.45 }, { transform: fold ? WRONG[i] : 'none' }], { duration: 620, delay: (fold ? 3 - i : i) * 90, easing: EASE_OUT, fill: 'backwards' });
    });
  };
  const toggle = () => {
    setFolded(!folded);
    move(!folded);
  };

  useEffect(() => {
    if (isCalm()) return;
    const pieces = [...paper.current!.children] as HTMLElement[];
    pieces.forEach((piece, i) => i && (piece.style.opacity = '0'));
    return onReached('map', () =>
      pieces.forEach((piece, i) => {
        piece.style.opacity = '';
        if (i) piece.animate([{ transform: `perspective(900px) rotateX(${i % 2 ? -92 : 92}deg)`, opacity: 1 }, { transform: 'perspective(900px) rotateX(0)', opacity: 1 }], { duration: 480, delay: i * 210, easing: EASE_OUT, fill: 'backwards' });
      }),
    );
  }, []);

  return (
    <div className="firstmap">
      <p className="asks">
        <span className="grey">You: </span>Stop expired blood from leaving the bank.
      </p>
      <div className={folded ? 'paper folded' : 'paper'} ref={paper}>
        {PIECES.map((lines, i) => (
          <pre key={i}>
            {lines.map((line) => (
              <span key={line} className="line">
                <Line>{line}</Line>
              </span>
            ))}
          </pre>
        ))}
      </div>
      <button className="do" onClick={toggle}>
        {folded ? 'Unfold the map' : 'Fold the map'}
      </button>
    </div>
  );
}
