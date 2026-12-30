import { useRef, useState } from 'react';
import { EASE_OUT, emit, isCalm } from '../lib/motion';
import { Code, ReplyLine, useBleed } from './Code';
import { Reply } from './Reply';

const BEFORE = `import { isFresh, type Unit } from "./units.ts";

export function canGive(unit: Unit): boolean {
  return isFresh(unit, `;

export function Mistake() {
  const code = useRef<HTMLDivElement>(null);
  const value = useRef<HTMLButtonElement>(null);
  const [edits, setEdits] = useState(0);
  const broken = edits % 2 === 1;

  useBleed(code, 'mistake');

  const edit = () => {
    setEdits(edits + 1);
    if (!broken) emit('mistake');
    if (isCalm()) return;
    if (broken) value.current!.animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 260, easing: EASE_OUT });
    else code.current!.animate([0, -7, 6, -4, 3, -1, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340, easing: 'ease-out' });
  };

  return (
    <div className={broken ? 'mistake bad' : 'mistake'}>
      <div className="code" ref={code}>
        <Code>{BEFORE}</Code>
        <button ref={value} className="value t" onClick={edit} aria-label={broken ? 'Undo the change' : 'Change 42 to "forty-two"'}>
          {broken ? '"forty-two"' : '42'}
        </button>
        <Code>{');\n}'}</Code>
      </div>
      <Reply className="checked" run={edits}>
        {edits === 0 && <span className="grey">No new errors.</span>}
        {broken && (
          <>
            {'changed src/ward.ts from line 4 (12 lines to 12): '}
            <Code>{'return isFresh(unit, "forty-two");'}</Code>
            {'\nNew errors after this edit:\n'}
            <ReplyLine>src/ward.ts:4:24</ReplyLine>
            <span className="red"> Argument of type 'string' is not assignable to parameter of type 'number'.</span>
          </>
        )}
        {edits > 0 && !broken && (
          <>
            {'undone:\nchanged src/ward.ts from line 4 (12 lines to 12): '}
            <Code>{'return isFresh(unit, 42);'}</Code>
          </>
        )}
      </Reply>
    </div>
  );
}
