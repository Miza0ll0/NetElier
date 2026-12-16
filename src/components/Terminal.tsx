import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Terminal as TerminalIcon, Zap } from 'lucide-react';
import type { CliSession, Device } from '../types';
import { getPrompt } from '../lib/network';

interface TerminalPanelProps {
  device: Device;
  devices: Device[];
  session: CliSession;
  quickCommands: string[];
  onSelectDevice: (deviceId: string) => void;
  onCommand: (raw: string) => void;
}

export default function TerminalPanel({
  device,
  devices,
  session,
  quickCommands,
  onSelectDevice,
  onCommand,
}: TerminalPanelProps) {
  const [input, setInput] = useState('');
  const [historyPos, setHistoryPos] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const prompt = getPrompt(device, session);

  const focusInput = () => {
    inputRef.current?.focus({ preventScroll: true });
  };

  const scrollToBottom = () => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  };

  useEffect(() => {
    setInput('');
    setHistoryPos(null);
    const timer = window.setTimeout(() => {
      if (window.matchMedia('(pointer: fine)').matches) focusInput();
      scrollToBottom();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [device.id]);

  useEffect(() => {
    scrollToBottom();
  }, [session.lines]);

  const submit = () => {
    const value = input;
    if (!value.trim()) return;
    onCommand(value);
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
    <section className="panel terminal-panel">
      <div className="terminal-head">
        <div className="terminal-title">
          <TerminalIcon size={15} />
          <span>Terminal</span>
        </div>
        <div className="device-tabs" role="tablist" aria-label="Choisir un équipement">
          {devices.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={item.id === device.id}
              className={`device-tab ${item.id === device.id ? 'is-active' : ''}`}
              onClick={() => onSelectDevice(item.id)}
            >
              <span className={`tab-dot kind-${item.kind}`} />
              <span>{item.hostname}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="quick-bar">
        <span className="quick-label">
          <Zap size={12} />
          Raccourcis
        </span>
        <div className="quick-list">
          {quickCommands.map((command) => (
            <button
              key={command}
              type="button"
              className="quick-cmd"
              onClick={() => {
                onCommand(command);
                window.requestAnimationFrame(() => {
                  focusInput();
                  scrollToBottom();
                });
              }}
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
          aria-label={`Sortie du terminal ${device.hostname}`}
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
            submit();
          }}
        >
          <span className="term-prompt">{prompt}</span>
          <input
            ref={inputRef}
            className="term-input"
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Tapez une commande… (en, conf t, sh run, ? pour l’aide)"
            aria-label={`Commande pour ${device.hostname}`}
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
