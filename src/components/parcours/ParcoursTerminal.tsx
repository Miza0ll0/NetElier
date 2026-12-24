import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { RotateCcw, Terminal as TerminalIcon, Zap } from 'lucide-react';
import type { ConsoleLine, ParcoursMission } from '../../data/parcours/types';
import { createInitialState, executeMissionCommand, getMissionPrompt } from '../../lib/parcoursEngine';
import { completeForTab } from '../../lib/parcoursCompletion';

interface ParcoursTerminalProps {
  mission: ParcoursMission;
  onDoneChecks: (ids: string[]) => void;
  onReset: () => void;
}

function initialLines(mission: ParcoursMission): ConsoleLine[] {
  const lines: ConsoleLine[] = [
    { text: 'Netelier — simulateur local. Aucune commande réelle n’est exécutée.', tone: 'muted' },
    ...(mission.banner ?? []),
  ];
  if (mission.simulator === 'cisco') {
    lines.push({ text: `Prompt initial : ${mission.ciscoInit?.hostname ?? 'Switch'}> — tapez enable pour commencer.`, tone: 'info' });
  } else if (mission.quickCommands?.length) {
    lines.push({ text: 'Astuce : cliquez sur une commande utile ou tapez help.', tone: 'info' });
  }
  return lines;
}

export default function ParcoursTerminal({ mission, onDoneChecks, onReset }: ParcoursTerminalProps) {
  const [simState, setSimState] = useState(() => createInitialState(mission));
  const [lines, setLines] = useState<ConsoleLine[]>(() => initialLines(mission));
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyPos, setHistoryPos] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef<Set<string>>(new Set());

  const prompt = getMissionPrompt(mission, simState);
  const simulatorLabel = useMemo(() => {
    if (mission.simulator === 'cisco') return 'Cisco IOS';
    if (mission.simulator === 'powershell') return 'PowerShell';
    return 'Bash / Linux';
  }, [mission.simulator]);

  const focusInput = () => {
    inputRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (window.matchMedia('(pointer: fine)').matches) focusInput();
      const element = scrollRef.current;
      if (element) element.scrollTop = element.scrollHeight;
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [lines]);

  const run = (rawValue: string) => {
    const raw = rawValue.trim();
    if (!raw) return;
    const result = executeMissionCommand(mission, simState, raw);

    setHistory((previous) => (previous[previous.length - 1] === raw ? previous : [...previous, raw]));
    setHistoryPos(null);
    setInput('');
    setSimState(result.state);

    if (result.clearScreen) {
      setLines([]);
    } else {
      const nextLines: ConsoleLine[] = [
        { text: `${prompt} ${raw}`, tone: 'input' },
        ...result.lines,
      ];
      const checks = mission.checks ?? [];
      result.matchedCheckIds.forEach((id) => {
        if (doneRef.current.has(id)) return;
        doneRef.current.add(id);
        const check = checks.find((item) => item.id === id);
        nextLines.push({
          text: `✓ Objectif validé : ${check?.label ?? id}`,
          tone: 'ok',
        });
        onDoneChecks([...doneRef.current]);
      });
      setLines((previous) => [...previous, ...nextLines]);
    }

    window.requestAnimationFrame(() => {
      focusInput();
      const element = scrollRef.current;
      if (element) element.scrollTop = element.scrollHeight;
    });
  };

  const completeInput = (value: string, cursor: number) => {
    const result = completeForTab(mission, simState, value, cursor);
    if (result.matches.length === 0) {
      window.requestAnimationFrame(() => {
        const field = inputRef.current;
        if (!field) return;
        field.focus({ preventScroll: true });
        field.setSelectionRange(cursor, cursor);
      });
      return;
    }

    setInput(result.input);
    setHistoryPos(null);
    if (result.suggestionLines.length > 0) {
      setLines((previous) => [
        ...previous,
        ...result.suggestionLines.map((text) => ({ text, tone: 'info' as const })),
      ]);
    }

    window.requestAnimationFrame(() => {
      const field = inputRef.current;
      if (field) {
        field.focus({ preventScroll: true });
        field.setSelectionRange(result.cursor, result.cursor);
      }
      const element = scrollRef.current;
      if (element) element.scrollTop = element.scrollHeight;
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Tab') {
      event.preventDefault();
      completeInput(
        event.currentTarget.value,
        event.currentTarget.selectionStart ?? event.currentTarget.value.length,
      );
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (history.length === 0) return;
      const nextPos = historyPos === null ? 0 : Math.min(historyPos + 1, history.length - 1);
      setHistoryPos(nextPos);
      setInput(history[history.length - 1 - nextPos]);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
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
    <section className="pc-terminal" aria-label={`Simulateur ${simulatorLabel}`}>
      <header className="pc-terminal-head">
        <div className="pc-terminal-title">
          <span className="pc-terminal-icon">
            <TerminalIcon size={16} />
          </span>
          <div>
            <strong>{simulatorLabel}</strong>
            <small>Simulateur local</small>
          </div>
        </div>
        <div className="pc-terminal-actions">
          <span className="pc-local-badge">
            <i />
            hors production
          </span>
          <button type="button" className="pc-reset-btn" onClick={onReset}>
            <RotateCcw size={13} />
            Réinitialiser
          </button>
        </div>
      </header>

      {mission.quickCommands && mission.quickCommands.length > 0 && (
        <div className="pc-quick-bar">
          <span className="pc-quick-label">
            <Zap size={12} />
            Commandes utiles
          </span>
          <div className="pc-quick-list">
            {mission.quickCommands.map((command, index) => (
              <button
                key={`${command}-${index}`}
                type="button"
                className="pc-quick-chip"
                onClick={() => {
                  setInput(command);
                  setHistoryPos(null);
                  window.requestAnimationFrame(() => {
                    focusInput();
                  });
                }}
                title="Cliquer pour insérer la commande"
              >
                {command}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="pc-mobile-complete">
        <button
          type="button"
          className="pc-mobile-complete-btn"
          onClick={() => {
            const field = inputRef.current;
            completeInput(field?.value ?? input, field?.selectionStart ?? input.length);
          }}
          aria-label="Compléter la commande avec la touche Tab"
          title="Compléter la commande (Tab)"
        >
          <kbd>Tab</kbd>
          Compléter la commande
        </button>
      </div>

      <div
        className="pc-terminal-scroll"
        ref={scrollRef}
        role="log"
        aria-live="polite"
        aria-label="Sortie du terminal"
        onClick={focusInput}
      >
        {lines.map((line, index) => (
          <div key={`${index}-${line.tone ?? 'output'}`} className={`pc-term-line tone-${line.tone ?? 'output'}`}>
            {line.text || '\u00a0'}
          </div>
        ))}
      </div>

      <form
        className="pc-term-input-row"
        onSubmit={(event) => {
          event.preventDefault();
          run(input);
        }}
      >
        <span className="pc-term-prompt">{prompt}</span>
        <input
          ref={inputRef}
          className="pc-term-input"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Tapez une commande… (↑/↓ historique)"
          aria-label="Commande à exécuter"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
        />
        <button type="submit" className="pc-term-send" disabled={!input.trim()}>
          Exécuter
        </button>
      </form>
    </section>
  );
}
