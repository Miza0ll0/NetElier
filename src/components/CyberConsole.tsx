import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Terminal as TerminalIcon, Zap } from 'lucide-react';
import type { CyberRoom } from '../data/cyber';
import {
  createCyberSession,
  executeCyberCommand,
  getCyberPrompt,
  type CyberSession,
} from '../lib/cyber';

export default function CyberConsole({ room }: { room: CyberRoom }) {
  const [session, setSession] = useState<CyberSession>(() => createCyberSession(room));
  const [input, setInput] = useState('');
  const [historyPos, setHistoryPos] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const machine = room.machines[session.machineId] ?? room.machines[room.entryMachine];
  const prompt = getCyberPrompt(room, session);

  const focusInput = () => {
    inputRef.current?.focus({ preventScroll: true });
  };

  const scrollToBottom = () => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (window.matchMedia('(pointer: fine)').matches) focusInput();
      scrollToBottom();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [session.lines]);

  const run = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setSession((previous) => executeCyberCommand(room, previous, trimmed));
    setInput('');
    setHistoryPos(null);
    window.requestAnimationFrame(() => {
      focusInput();
      scrollToBottom();
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      const history = session.history;
      if (history.length === 0) return;
      const nextPos = historyPos === null ? 0 : Math.min(historyPos + 1, history.length - 1);
      setHistoryPos(nextPos);
      setInput(history[history.length - 1 - nextPos]);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      const history = session.history;
      if (historyPos === null) return;
      const nextPos = historyPos - 1;
      if (nextPos < 0) {
        setHistoryPos(null);
        setInput('');
      } else {
        setHistoryPos(nextPos);
        setInput(history[history.length - 1 - nextPos]);
      }
    } else if (event.key === 'Escape') {
      setInput('');
      setHistoryPos(null);
    }
  };

  return (
    <section className="panel terminal-panel cyber-terminal">
      <div className="terminal-head">
        <div className="terminal-title">
          <TerminalIcon size={15} />
          <span>Console — {machine.hostname}</span>
        </div>
        <span className="cyber-local-badge">
          <i />
          simulateur local
        </span>
      </div>

      <div className="quick-bar">
        <span className="quick-label">
          <Zap size={12} />
          Raccourcis
        </span>
        <div className="quick-list">
          {room.quickCommands.map((command) => (
            <button
              key={command}
              type="button"
              className="quick-cmd"
              onClick={() => run(command)}
            >
              {command}
            </button>
          ))}
        </div>
      </div>

      <div className="terminal-body">
        <div
          className="terminal-scroll"
          ref={scrollRef}
          onClick={focusInput}
          role="log"
          aria-live="polite"
          aria-label={`Sortie de la console ${machine.hostname}`}
        >
          {session.lines.map((line, index) => (
            <div key={`${index}-${line.tone ?? 'output'}`} className={`term-line tone-${line.tone ?? 'output'}`}>
              {line.text || '\u00a0'}
            </div>
          ))}
        </div>

        <form
          className="term-input-row"
          onSubmit={(event) => {
            event.preventDefault();
            run(input);
          }}
        >
          <span className="term-prompt">{prompt}</span>
          <input
            ref={inputRef}
            className="term-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tapez une commande… (help)"
            aria-label={`Commande pour ${machine.hostname}`}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
          />
        </form>
      </div>
    </section>
  );
}
