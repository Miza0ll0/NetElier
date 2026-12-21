import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ListChecks, Terminal as TerminalIcon, X, Zap } from 'lucide-react';
import type { CliSession, Device } from '../types';
import { getPrompt } from '../lib/network';
import { completeTerminalInput, getTerminalActions } from '../lib/cli';

interface TerminalPanelProps {
  device: Device;
  devices: Device[];
  session: CliSession;
  quickCommands: string[];
  onSelectDevice: (deviceId: string) => void;
  onCommand: (raw: string) => void;
}

function commonPrefix(values: string[]): string {
  if (values.length === 0) return '';
  let prefix = values[0];
  for (const value of values.slice(1)) {
    let index = 0;
    while (
      index < prefix.length &&
      index < value.length &&
      prefix[index].toLowerCase() === value[index].toLowerCase()
    ) {
      index += 1;
    }
    prefix = prefix.slice(0, index);
    if (!prefix) break;
  }
  return prefix;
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
  const [showActions, setShowActions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabRef = useRef(-1);

  const prompt = getPrompt(device, session);
  const actions = useMemo(
    () => getTerminalActions(device, session, devices),
    [device, session, devices],
  );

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
    tabRef.current = -1;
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
    tabRef.current = -1;
    window.requestAnimationFrame(() => {
      focusInput();
      scrollToBottom();
    });
  };

  const fillAction = (command: string) => {
    setInput(command);
    setShowActions(false);
    setHistoryPos(null);
    tabRef.current = -1;
    window.requestAnimationFrame(() => {
      focusInput();
      scrollToBottom();
    });
  };

  const handleTab = () => {
    const matches = completeTerminalInput(device, session, devices, input);
    if (matches.length === 0) return;

    if (matches.length === 1) {
      tabRef.current = -1;
      setInput(`${matches[0]} `);
      return;
    }

    const normalized = input.trimStart().replace(/\s+/g, ' ');
    const prefix = commonPrefix(matches);
    if (
      prefix.length > normalized.length &&
      prefix.toLowerCase().startsWith(normalized.toLowerCase())
    ) {
      tabRef.current = -1;
      setInput(prefix);
      return;
    }

    const next = (tabRef.current + 1) % matches.length;
    tabRef.current = next;
    setInput(matches[next]);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      handleTab();
      return;
    }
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
      setShowActions(false);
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
        <button
          type="button"
          className={`actions-toggle ${showActions ? 'is-active' : ''}`}
          onClick={() => setShowActions((value) => !value)}
          aria-expanded={showActions}
          aria-controls="terminal-actions-panel"
        >
          <ListChecks size={13} /> Actions
        </button>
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

      {showActions && (
        <div className="actions-panel" id="terminal-actions-panel">
          <div className="actions-head">
            <span>
              <ListChecks size={12} /> Actions prêtes — cliquez pour remplir la commande
            </span>
            <button
              type="button"
              className="actions-close"
              onClick={() => setShowActions(false)}
              aria-label="Fermer les actions"
            >
              <X size={13} />
            </button>
          </div>
          <div className="actions-list" role="list">
            {actions.map((action) => (
              <button
                key={action.command}
                type="button"
                role="listitem"
                className="action-cmd"
                onClick={() => fillAction(action.command)}
              >
                <code>{action.command}</code>
                <span>{action.desc}</span>
              </button>
            ))}
            {actions.length === 0 && (
              <span className="actions-empty">Aucune action pré-remplie dans ce mode.</span>
            )}
          </div>
        </div>
      )}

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
            onChange={(event) => {
              setInput(event.target.value);
              tabRef.current = -1;
            }}
            onKeyDown={handleKeyDown}
            placeholder="Tapez une commande… (Tab pour compléter, Actions pour la liste)"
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
