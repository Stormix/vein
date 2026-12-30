import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Bot } from 'lucide-react';
import { CopyButton } from './CopyButton';
import { Apple, Linux, Windows } from './Marks';

const WINDOWS = 'irm https://vein.stormix.dev/install.ps1 | iex';
const UNIX = 'curl -fsSL https://vein.stormix.dev/install.sh | sh';
const AGENT = 'Install Vein for me. Follow https://vein.stormix.dev/install.md';

const TABS = [
  {
    id: 'windows',
    name: 'Windows',
    icon: <Windows />,
    body: (
      <>
        <CopyButton text={WINDOWS} />
        <p>Paste it into PowerShell. It lists what would change in Claude Code and Codex, and asks before it changes anything.</p>
      </>
    ),
  },
  {
    id: 'macos',
    name: 'macOS',
    icon: <Apple />,
    body: (
      <>
        <CopyButton text={UNIX} />
        <p>Paste it into a terminal. It needs a Mac with Apple silicon. It lists what would change in Claude Code and Codex, and asks before it changes anything.</p>
      </>
    ),
  },
  {
    id: 'linux',
    name: 'Linux',
    icon: <Linux />,
    body: (
      <>
        <CopyButton text={UNIX} />
        <p>Paste it into a terminal. It needs an x86-64 system with glibc 2.35 or later. It lists what would change in Claude Code and Codex, and asks before it changes anything.</p>
      </>
    ),
  },
  {
    id: 'agent',
    name: 'Your agent',
    icon: <Bot size={20} strokeWidth={1.75} aria-hidden="true" />,
    body: (
      <>
        <CopyButton text={AGENT} />
        <p>
          Paste it into Claude Code or Codex. Your agent shows you the changes and waits for your answer. <a href="/install.md">Read what it’s told</a>.
        </p>
      </>
    ),
  },
];

/** One tab for each way in. It opens on the visitor's own system. */
export function Install() {
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(0);

  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.userAgent)) setOpen(1);
    else if (/Linux|Android|X11/.test(navigator.userAgent)) setOpen(2);
  }, []);

  const onKeyDown = (event: KeyboardEvent) => {
    const to = { ArrowRight: open + 1, ArrowLeft: open - 1, Home: 0, End: TABS.length - 1 }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = (to + TABS.length) % TABS.length;
    setOpen(next);
    list.current!.querySelectorAll<HTMLElement>('[role=tab]')[next].focus();
  };

  return (
    <div className="install">
      <div role="tablist" aria-label="Ways to install Vein" ref={list} onKeyDown={onKeyDown}>
        {TABS.map(({ id, name, icon }, i) => (
          <button key={id} id={`tab-${id}`} role="tab" aria-selected={i === open} aria-controls={`panel-${id}`} tabIndex={i === open ? 0 : -1} onClick={() => setOpen(i)}>
            {icon}
            {name}
          </button>
        ))}
      </div>
      {TABS.map(({ id, body }, i) => (
        <div key={id} id={`panel-${id}`} role="tabpanel" aria-labelledby={`tab-${id}`} className={i === open ? 'way-in' : 'way-in shut'}>
          {body}
        </div>
      ))}
    </div>
  );
}
