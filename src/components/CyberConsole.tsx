import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ListChecks, Terminal as TerminalIcon, X, Zap } from 'lucide-react';
import type { CyberRoom } from '../data/cyber';
import {
  completeCyberPath,
  createCyberSession,
  executeCyberCommand,
  getCyberPrompt,
  type CyberSession,
} from '../lib/cyber';

const BASE_ACTIONS: { command: string; desc: string }[] = [
  { command: 'ls', desc: 'Lister le dossier courant' },
  { command: 'ls -la', desc: 'Lister tous les fichiers avec les droits' },
  { command: 'pwd', desc: 'Afficher le dossier courant' },
  { command: 'cd', desc: 'Changer de dossier (ex. cd logs)' },
  { command: 'cat', desc: 'Lire un fichier' },
  { command: 'grep', desc: 'Chercher un texte dans un fichier' },
  { command: 'find', desc: 'Chercher des fichiers' },
  { command: 'head', desc: 'Afficher le début d’un fichier' },
  { command: 'tail', desc: 'Afficher la fin d’un fichier' },
  { command: 'wc -l', desc: 'Compter les lignes' },
  { command: 'ssh', desc: 'Se connecter à une machine distante' },
  { command: 'curl', desc: 'Interroger un site ou une URL' },
  { command: 'nmap', desc: 'Scanner des ports ou des services' },
  { command: 'ip a', desc: 'Afficher les adresses réseau' },
  { command: 'ss -tulpn', desc: 'Afficher les ports en écoute' },
  { command: 'ps aux', desc: 'Afficher les processus' },
  { command: 'help', desc: 'Afficher l’aide' },
  { command: 'clear', desc: 'Effacer l’écran' },
];

function commonPrefix(values: string[], ignoreCase = true): string {
  if (values.length === 0) return '';
  let prefix = values[0];
  for (const value of values.slice(1)) {
    let index = 0;
    while (
      index < prefix.length &&
      index < value.length &&
      (ignoreCase
        ? prefix[index].toLowerCase() === value[index].toLowerCase()
        : prefix[index] === value[index])
    ) {
      index += 1;
    }
    prefix = prefix.slice(0, index);
    if (!prefix) break;
  }
  return prefix;
}

export default function CyberConsole({ room }: { room: CyberRoom }) {
  const [session, setSession] = useState<CyberSession>(() => createCyberSession(room));
  const [input, setInput] = useState('');
  const [historyPos, setHistoryPos] = useState<number | null>(null);
  const [showActions, setShowActions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const tabRef = useRef(-1);

  const machine = room.machines[session.machineId] ?? room.machines[room.entryMachine];
  const prompt = getCyberPrompt(room, session);

  const actions = useMemo(() => {
    const seen = new Set<string>();
    const list: { command: string; desc: string }[] = [];
    const add = (command: string, desc: string) => {
      const key = command.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ command, desc });
    };
    room.quickCommands.forEach((command) => add(command, 'Raccourci de la salle'));
    BASE_ACTIONS.forEach((action) => add(action.command, action.desc));
    return list;
  }, [room]);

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
    const leadLength = input.length - input.trimStart().length;
    const lead = input.slice(0, leadLength);
    const value = input.slice(leadLength);
    if (!value) return;
    const firstWhitespace = value.search(/\s/);

    if (firstWhitespace === -1) {
      // Complétion du nom de commande.
      const prefix = value.replace(/\s+/g, ' ').toLowerCase();
      const matches = actions
        .map((action) => action.command)
        .filter((command) => command.toLowerCase().startsWith(prefix));
      if (matches.length === 0) return;

      if (matches.length === 1) {
        tabRef.current = -1;
        setInput(`${lead}${matches[0]} `);
        return;
      }

      const normalized = value.replace(/\s+/g, ' ');
      const common = commonPrefix(matches);
      if (common.length > normalized.length && common.toLowerCase().startsWith(normalized.toLowerCase())) {
        tabRef.current = -1;
        setInput(`${lead}${common}`);
        return;
      }

      const next = (tabRef.current + 1) % matches.length;
      tabRef.current = next;
      setInput(`${lead}${matches[next]}`);
      return;
    }

    // Complétion d'un chemin de fichier ou de dossier après la commande.
    let headEnd = value.length;
    while (headEnd > 0 && !/\s/.test(value[headEnd - 1])) headEnd -= 1;
    const head = `${lead}${value.slice(0, headEnd)}`;
    const token = value.slice(headEnd);
    const candidates = completeCyberPath(room, session, token);
    if (candidates.length === 0) return;

    if (candidates.length === 1) {
      const single = candidates[0];
      tabRef.current = -1;
      setInput(`${head}${single}${single.endsWith('/') ? '' : ' '}`);
      return;
    }

    const common = commonPrefix(candidates, false);
    if (common.length > token.length) {
      tabRef.current = -1;
      setInput(`${head}${common}`);
      return;
    }

    const next = (tabRef.current + 1) % candidates.length;
    tabRef.current = next;
    setInput(`${head}${candidates[next]}`);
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
    <section className="panel terminal-panel cyber-terminal">
      <div className="terminal-head">
        <div className="terminal-title">
          <TerminalIcon size={15} />
          <span>Console — {machine.hostname}</span>
        </div>
        <div className="terminal-head-actions">
          <span className="cyber-local-badge">
            <i />
            simulateur local
          </span>
          <button
            type="button"
            className={`actions-toggle ${showActions ? 'is-active' : ''}`}
            onClick={() => setShowActions((value) => !value)}
            aria-expanded={showActions}
            aria-controls="cyber-actions-panel"
          >
            <ListChecks size={13} /> Actions
          </button>
        </div>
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

      {showActions && (
        <div className="actions-panel" id="cyber-actions-panel">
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
            onChange={(event) => {
              setInput(event.target.value);
              tabRef.current = -1;
            }}
            onKeyDown={handleKeyDown}
            placeholder="Tapez une commande… (Tab pour compléter, Actions pour la liste)"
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
