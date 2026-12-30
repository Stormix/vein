import { useLayoutEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import { clamp } from '../lib/graph';
import { EASE_OUT, isCalm } from '../lib/motion';
import { byName, callersOf, plain, search } from '../lib/names';

interface Props {
  input: RefObject<HTMLInputElement | null>;
  /** The function on the ring now, to go back to when the search is given up. */
  shown: number;
  /** Light a function up on the ring. */
  onPreview(n: number): void;
  /** Light it up and turn the ring to it. */
  onPick(n: number): void;
}

/** The part of a name that was typed stands out. */
function Name({ name, typed }: { name: string; typed: string }) {
  const wanted = plain(typed);
  const at = wanted ? name.toLowerCase().indexOf(wanted) : -1;
  if (at < 0) return name;
  return (
    <>
      {name.slice(0, at)}
      <mark>{name.slice(at, at + wanted.length)}</mark>
      {name.slice(at + wanted.length)}
    </>
  );
}

export function Finder({ input, shown, onPreview, onPick }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const before = useRef(shown);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [typed, setTyped] = useState('');
  const [active, setActive] = useState(-1);
  const [limit, setLimit] = useState(8);

  const found = open ? search(typed) : [];
  const rows = found.slice(0, limit);

  const show = () => {
    if (open) return;
    // As many rows as fit between the main button and the field, and on the screen.
    const top = box.current!.getBoundingClientRect().top;
    const above = Math.max(0, document.querySelector('.hero .start')!.getBoundingClientRect().bottom);
    const row = matchMedia('(pointer: coarse)').matches ? 44 : 36;
    setLimit(clamp(Math.floor((top - above - 24) / row) - 1, 3, 8));
    before.current = shown;
    setTyped('');
    setActive(-1);
    setOpen(true);
  };
  const choose = (name: string) => {
    setValue(name);
    setOpen(false);
    onPick(byName.get(name)!);
  };
  const move = (to: number) => {
    if (!rows.length) return;
    const next = (to + rows.length) % rows.length;
    setActive(next);
    onPick(byName.get(rows[next])!);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) return show();
      const down = event.key === 'ArrowDown';
      move(active < 0 ? (down ? 0 : -1) : active + (down ? 1 : -1));
    } else if (event.key === 'Enter' && open) {
      const name = rows[active] ?? (typed.trim() && rows[0]);
      if (name) choose(name);
    } else if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
      if (shown !== before.current) onPick(before.current);
    }
  };

  useLayoutEffect(() => {
    if (open && !isCalm()) panel.current!.animate([{ clipPath: 'inset(100% 0 0 0)' }, { clipPath: 'inset(0)' }], { duration: 220, easing: EASE_OUT });
  }, [open]);

  return (
    <div className="finder" ref={box}>
      {open && (
        <div className="found" ref={panel} onPointerDown={(event) => event.preventDefault()}>
          <p role="status">
            {!found.length ? 'No function has that name' : typed.trim() ? `${found.length} found` : 'Popular'}
            {found.length > 0 && <span aria-hidden="true">Callers</span>}
          </p>
          {found.length ? (
            <ul id="names" role="listbox" aria-label="Functions">
              {rows.map((name, i) => (
                <li
                  key={name}
                  id={`name-${i}`}
                  role="option"
                  aria-selected={i === active}
                  aria-label={`${name}, ${callersOf(name)} ${callersOf(name) === 1 ? 'caller' : 'callers'}`}
                  onPointerMove={() => {
                    if (i === active) return;
                    setActive(i);
                    onPreview(byName.get(name)!);
                  }}
                  onClick={() => choose(name)}
                >
                  <span className="name">
                    <Name name={name} typed={typed} />
                  </span>
                  <span>{callersOf(name)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p>Try path_key or folder_of.</p>
          )}
        </div>
      )}
      <label htmlFor="find">Find a function</label>
      <input
        ref={input}
        id="find"
        role="combobox"
        aria-expanded={open}
        aria-controls="names"
        aria-autocomplete="list"
        aria-activedescendant={open && active >= 0 ? `name-${active}` : undefined}
        placeholder="folder_of"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        value={value}
        onFocus={(event) => {
          event.currentTarget.select();
          show();
        }}
        onClick={show}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          show();
          setValue(event.currentTarget.value);
          setTyped(event.currentTarget.value);
          setActive(-1);
          const exact = byName.get(plain(event.currentTarget.value));
          if (exact !== undefined) onPick(exact);
        }}
        onKeyDown={onKeyDown}
      />
    </div>
  );
}
