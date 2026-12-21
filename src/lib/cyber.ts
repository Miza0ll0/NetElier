import type { CyberMachine, CyberRoom } from '../data/cyber';
import type { TerminalLine, Tone } from '../types';

export interface CyberSession {
  machineId: string;
  cwd: string;
  lines: TerminalLine[];
  history: string[];
  stack: { machineId: string; cwd: string; host: string }[];
}

function currentMachine(room: CyberRoom, session: CyberSession): CyberMachine {
  return room.machines[session.machineId] ?? room.machines[room.entryMachine];
}

function homeOf(machine: CyberMachine): string {
  return machine.cwd.startsWith('/home/') ? machine.cwd : `/home/${machine.user}`;
}

export function shortenCwd(machine: CyberMachine, cwd: string): string {
  const home = homeOf(machine);
  if (cwd === home) return '~';
  if (cwd.startsWith(`${home}/`)) return `~${cwd.slice(home.length)}`;
  return cwd;
}

export function completeCyberPath(room: CyberRoom, session: CyberSession, token: string): string[] {
  const machine = currentMachine(room, session);
  const home = homeOf(machine);
  let dirPart = '';
  let namePart = token;
  let dirPath = session.cwd;

  if (token === '~') {
    dirPart = '~/';
    namePart = '';
    dirPath = home;
  } else {
    const lastSlash = token.lastIndexOf('/');
    if (lastSlash >= 0) {
      dirPart = token.slice(0, lastSlash + 1);
      namePart = token.slice(lastSlash + 1);
      const lookup = dirPart === '/' ? '/' : dirPart.replace(/\/+$/, '');
      dirPath = normalizePath(session.cwd, lookup, home);
    }
  }

  if (!isDirectory(machine.files, dirPath)) return [];
  return listDirectory(machine.files, dirPath)
    .filter((entry) => entry.name.startsWith(namePart))
    .map((entry) => `${dirPart}${entry.name}${entry.dir ? '/' : ''}`);
}

export function getCyberPrompt(room: CyberRoom, session: CyberSession): string {
  const machine = currentMachine(room, session);
  return `${machine.user}@${machine.hostname}:${shortenCwd(machine, session.cwd)}$`;
}

export function createCyberSession(room: CyberRoom): CyberSession {
  const machine = room.machines[room.entryMachine];
  return {
    machineId: room.entryMachine,
    cwd: machine.cwd,
    lines: [
      { text: `Netelier Cyber · salle ${room.number} — ${room.title}`, tone: 'info' },
      {
        text: `${machine.user}@${machine.hostname}:${shortenCwd(machine, machine.cwd)}$ tapez « help » pour les commandes, « ls » pour commencer.`,
        tone: 'muted',
      },
    ],
    history: [],
    stack: [],
  };
}

function normalizePath(cwd: string, input: string, home: string): string {
  let value = input.trim();
  if (!value || value === '~') value = home;
  else if (value.startsWith('~/')) value = `${home}${value.slice(1)}`;
  const parts = value.startsWith('/') ? [] : cwd.split('/').filter(Boolean);
  for (const part of value.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop();
    else parts.push(part);
  }
  return `/${parts.join('/')}`;
}

function collectDirectories(files: Record<string, string>): Set<string> {
  const dirs = new Set<string>(['/']);
  for (const path of Object.keys(files)) {
    const parts = path.split('/').filter(Boolean);
    parts.pop();
    let current = '';
    for (const part of parts) {
      current += `/${part}`;
      dirs.add(current);
    }
  }
  return dirs;
}

function isDirectory(files: Record<string, string>, path: string): boolean {
  if (path === '/') return true;
  if (Object.prototype.hasOwnProperty.call(files, path)) return false;
  const prefix = `${path}/`;
  return Object.keys(files).some((file) => file.startsWith(prefix)) || collectDirectories(files).has(path);
}

function listDirectory(files: Record<string, string>, path: string): { name: string; dir: boolean }[] {
  const dirs = collectDirectories(files);
  const entries = new Map<string, boolean>();
  const prefix = path === '/' ? '/' : `${path}/`;
  for (const file of Object.keys(files)) {
    if (!file.startsWith(prefix)) continue;
    const rest = file.slice(prefix.length);
    const [name, ...others] = rest.split('/');
    if (!name) continue;
    entries.set(name, others.length > 0);
  }
  for (const dir of dirs) {
    if (dir === path || !dir.startsWith(prefix)) continue;
    const rest = dir.slice(prefix.length);
    const [name] = rest.split('/');
    if (name && !entries.has(name)) entries.set(name, true);
  }
  return [...entries.entries()]
    .map(([name, dir]) => ({ name, dir }))
    .sort((a, b) => Number(b.dir) - Number(a.dir) || a.name.localeCompare(b.name));
}

function filesUnder(files: Record<string, string>, path: string): string[] {
  if (!isDirectory(files, path)) return Object.prototype.hasOwnProperty.call(files, path) ? [path] : [];
  const prefix = path === '/' ? '/' : `${path}/`;
  return Object.keys(files)
    .filter((file) => file.startsWith(prefix))
    .sort();
}

function tokenize(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let quote: string | null = null;
  let hasToken = false;
  for (const char of input.trim()) {
    if (quote) {
      if (char === quote) quote = null;
      else current += char;
      hasToken = true;
    } else if (char === '"' || char === "'") {
      quote = char;
      hasToken = true;
    } else if (/\s/.test(char)) {
      if (hasToken) {
        tokens.push(current);
        current = '';
        hasToken = false;
      }
    } else {
      current += char;
      hasToken = true;
    }
  }
  if (hasToken) tokens.push(current);
  return tokens;
}

function splitPipeline(input: string): string[] {
  const stages: string[] = [];
  let current = '';
  let quote: string | null = null;
  for (const char of input) {
    if (quote) {
      current += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === '|') {
      stages.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  stages.push(current.trim());
  return stages.filter(Boolean);
}

function stripQuotes(value: string): string {
  return value.replace(/^["']|["']$/g, '');
}

function applyFilter(stage: string, input: string[]): { lines: string[]; error?: string } {
  const tokens = tokenize(stage);
  const name = (tokens[0] ?? '').toLowerCase();
  const args = tokens.slice(1);

  if (name === 'grep') {
    const flags = args.filter((token) => token.startsWith('-')).join('');
    const rest = args.filter((token) => !token.startsWith('-'));
    const pattern = stripQuotes(rest[0] ?? '');
    if (!pattern) return { lines: [], error: 'usage : grep [options] <motif>' };
    const needle = flags.includes('i') ? pattern.toLowerCase() : pattern;
    const matches: string[] = [];
    input.forEach((line, index) => {
      const hay = flags.includes('i') ? line.toLowerCase() : line;
      const found = hay.includes(needle);
      if (flags.includes('v') ? !found : found) {
        matches.push(flags.includes('n') ? `${index + 1}:${line}` : line);
      }
    });
    if (flags.includes('c')) return { lines: [String(matches.length)] };
    return { lines: matches };
  }

  if (name === 'wc') {
    const flags = args.filter((token) => token.startsWith('-')).join('');
    const lines = input.length;
    const words = input.join(' ').split(/\s+/).filter(Boolean).length;
    const chars = input.join('\n').length;
    const pad = (value: number) => String(value).padStart(7);
    if (flags.includes('l')) return { lines: [pad(lines)] };
    if (flags.includes('w')) return { lines: [pad(words)] };
    if (flags.includes('c')) return { lines: [pad(chars)] };
    return { lines: [`${pad(lines)}${pad(words)}${pad(chars)}`] };
  }

  if (name === 'sort') {
    const flags = args.filter((token) => token.startsWith('-')).join('');
    let lines = flags.includes('u') ? Array.from(new Set(input)) : [...input];
    if (flags.includes('n')) {
      const num = (line: string) => Number.parseFloat(line.trim().split(/\s+/)[0] ?? '') || 0;
      lines.sort((a, b) => num(a) - num(b));
    } else {
      lines.sort((a, b) => a.localeCompare(b));
    }
    if (flags.includes('r')) lines.reverse();
    return { lines };
  }

  if (name === 'uniq') {
    const flags = args.filter((token) => token.startsWith('-')).join('');
    const result: string[] = [];
    let previous: string | null = null;
    let count = 0;
    const flush = () => {
      if (previous === null) return;
      result.push(flags.includes('c') ? `${String(count).padStart(7)} ${previous}` : previous);
    };
    for (const line of input) {
      if (line === previous) {
        count += 1;
      } else {
        flush();
        previous = line;
        count = 1;
      }
    }
    flush();
    return { lines: result };
  }

  if (name === 'cut') {
    let delim = '\t';
    let spec = '';
    for (let index = 0; index < args.length; index += 1) {
      const token = args[index];
      if (token === '-d') delim = stripQuotes(args[index + 1] ?? '\t');
      else if (token.startsWith('-d') && token.length > 2) delim = stripQuotes(token.slice(2));
      else if (token === '-f') spec = stripQuotes(args[index + 1] ?? '');
      else if (token.startsWith('-f') && token.length > 2) spec = stripQuotes(token.slice(2));
    }
    if (!spec) return { lines: [], error: 'cut: option -f manquante (ex. cut -d " " -f 1 fichier)' };
    const fields: number[] = [];
    for (const part of spec.split(',')) {
      if (part.includes('-')) {
        const [start, end] = part.split('-').map((value) => Number.parseInt(value, 10));
        if (Number.isFinite(start) && Number.isFinite(end)) {
          for (let value = start; value <= end; value += 1) fields.push(value);
        }
      } else {
        const value = Number.parseInt(part, 10);
        if (Number.isFinite(value)) fields.push(value);
      }
    }
    if (fields.length === 0) return { lines: [], error: 'cut: liste de champs invalide' };
    return {
      lines: input.map((line) => {
        const parts = line.split(delim);
        return fields.map((field) => parts[field - 1] ?? '').join(delim);
      }),
    };
  }

  if (name === 'head' || name === 'tail') {
    let count = 10;
    if (args[0] === '-n' && args[1]) count = Number.parseInt(args[1], 10) || 10;
    else if (/^-\d+$/.test(args[0] ?? '')) count = Number.parseInt(args[0].slice(1), 10) || 10;
    return { lines: name === 'head' ? input.slice(0, count) : input.slice(-count) };
  }

  return { lines: [], error: `bash: ${name}: command not found` };
}

function executeCyberPipeline(room: CyberRoom, session: CyberSession, raw: string, stages: string[]): CyberSession {
  const prompt = getCyberPrompt(room, session);
  const first = executeCyberCommand(room, session, stages[0]);
  const added = first.lines.slice(session.lines.length);
  let current = added.filter((line) => line.tone !== 'input').map((line) => line.text);
  const outputLines: TerminalLine[] = [];
  let error: string | undefined;
  for (let index = 1; index < stages.length; index += 1) {
    const result = applyFilter(stages[index], current);
    if (result.error) {
      error = result.error;
      break;
    }
    current = result.lines;
  }
  if (error) outputLines.push({ text: error, tone: 'error' });
  else current.forEach((text) => outputLines.push({ text }));
  return {
    ...first,
    lines: [
      ...first.lines.slice(0, first.lines.length - added.length),
      { text: `${prompt} ${raw}`, tone: 'input' as Tone },
      ...outputLines,
    ].slice(-600),
    history: [...session.history, raw].slice(-100),
  };
}

function helpLines(): TerminalLine[] {
  const rows: [string, string][] = [
    ['ls [dossier]', 'lister un dossier (ls -la pour le détail)'],
    ['cd <dossier>', 'changer de dossier (cd .. pour remonter)'],
    ['pwd', 'afficher le dossier courant'],
    ['cat <fichier>', 'afficher un fichier (head, tail, less fonctionnent aussi)'],
    ['grep <motif> <fichier>', 'chercher des lignes (options -i, -v, -n, -c)'],
    ['commande | grep <motif>', 'pipe : filtrer la sortie (| wc -l, | sort, | uniq -c, | cut -d " " -f 1)'],
    ['wc -l <fichier>', 'compter les lignes'],
    ['sort / uniq -c / cut', 'trier, compter les doublons, extraire des colonnes'],
    ['find <dossier>', 'lister tous les fichiers sous un dossier'],
    ['ip a', 'afficher les interfaces et leurs adresses IP'],
    ['ss -tulpn', 'lister les ports en écoute et leur processus'],
    ['ps aux', 'lister les processus en cours'],
    ['nmap [options] <cible>', 'scanner une cible du laboratoire'],
    ['curl [options] <url>', 'afficher une page ou une réponse HTTP'],
    ['ssh -i <clé> <utilisateur>@<hôte>', 'se connecter avec une clé privée'],
    ['whoami / id / uname -a', 'informations sur la machine'],
    ['history', 'historique des commandes'],
    ['clear', 'effacer l’écran'],
  ];
  return [
    { text: 'Commandes disponibles :', tone: 'info' },
    ...rows.map(([command, desc]) => ({ text: `  ${command.padEnd(38)} ${desc}` })),
    { text: 'Astuce : Entrée sur une ligne vide réutilise la commande précédente (flèche haut).', tone: 'muted' },
  ];
}

function curlArgument(raw: string): string {
  let rest = raw.replace(/^curl\s+/i, '').trim();
  let guard = 0;
  while (guard < 8) {
    guard += 1;
    const option = rest.match(/^-[a-zA-Z]+\s+(?=\S)/);
    if (!option) break;
    const flag = option[0].trim();
    if (flag === '-X' || flag === '--request') {
      rest = rest.slice(option[0].length).replace(/^(GET|POST|PUT|DELETE|HEAD)\s+/i, '');
    } else if (flag === '-H' || flag === '-d' || flag === '--data' || flag === '-A' || flag === '-u') {
      rest = rest.slice(option[0].length);
      rest = rest.replace(/^("[^"]*"|'[^']*'|\S+)\s+/, '');
    } else {
      rest = rest.slice(option[0].length);
    }
  }
  if ((rest.startsWith('"') && rest.endsWith('"')) || (rest.startsWith("'") && rest.endsWith("'"))) {
    rest = rest.slice(1, -1);
  }
  return rest.trim();
}

function lookupWeb(room: CyberRoom, url: string): string | undefined {
  if (!room.web) return undefined;
  const trimmed = url.replace(/\/+$/, '');
  return room.web[url] ?? room.web[trimmed] ?? room.web[`${trimmed}/`];
}

function handleCurl(room: CyberRoom, raw: string): { lines: TerminalLine[]; ok: boolean } {
  const url = curlArgument(raw);
  if (!url) return { lines: [{ text: 'curl: essai d’URL sans URL. Exemple : curl http://10.10.0.20', tone: 'error' }], ok: false };
  if (!/^https?:\/\//i.test(url)) {
    return { lines: [{ text: `curl: (3) URL rejetée : ${url}`, tone: 'error' }], ok: false };
  }

  const sqli = room.sqli;
  if (sqli) {
    const base = sqli.path;
    if (url === base || url.startsWith(`${base}?`)) {
      if (url.includes('?')) {
        const query = url.slice(url.indexOf('?') + 1);
        let decoded = query;
        try {
          decoded = decodeURIComponent(query);
        } catch {
          // Requête mal encodée : on garde le texte brut.
        }
        const lower = decoded.toLowerCase();
        const hasParam = lower.includes(`${sqli.param.toLowerCase()}=`);
        const hasQuote = decoded.includes("'") || lower.includes('%27');
        const hasBypass = lower.includes('--') || /\bor\b/.test(lower);
        if (hasParam && hasQuote && hasBypass) {
          return { lines: sqli.successOutput.split('\n').map((text) => ({ text })), ok: true };
        }
        const page = lookupWeb(room, base);
        if (page) {
          return {
            lines: [...page.split('\n'), '<p class="erreur">Identifiants invalides.</p>'].map((text) => ({ text })),
            ok: false,
          };
        }
      } else {
        const page = lookupWeb(room, base);
        if (page) return { lines: page.split('\n').map((text) => ({ text })), ok: true };
      }
    }
  }

  const page = lookupWeb(room, url);
  if (page) return { lines: page.split('\n').map((text) => ({ text })), ok: true };
  return {
    lines: [
      { text: `curl: (7) Failed to connect to ${url.replace(/^https?:\/\//i, '').split('/')[0]} port 80: Could not connect to server`, tone: 'error' },
    ],
    ok: false,
  };
}

function handleSsh(room: CyberRoom, session: CyberSession, raw: string): { lines: TerminalLine[]; next?: CyberSession } {
  const args = tokenize(raw).slice(1);
  let key: string | null = null;
  const positional: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const token = args[index];
    if (token === '-i') {
      key = args[index + 1] ?? null;
      index += 1;
    } else if (token.startsWith('-')) {
      if (['-p', '-o', '-l', '-F'].includes(token)) index += 1;
    } else {
      positional.push(token);
    }
  }
  const target = positional[0];
  if (!target || !target.includes('@')) {
    return { lines: [{ text: 'usage : ssh -i <clé> <utilisateur>@<hôte>', tone: 'error' }] };
  }
  const [user, host] = target.split('@');
  const rule = (room.sshRules ?? []).find((item) => item.user === user && item.host === host);
  if (!rule) {
    return { lines: [{ text: `ssh: connect to host ${host} port 22: Connection refused`, tone: 'error' }] };
  }
  const machine = currentMachine(room, session);
  const home = homeOf(machine);
  const keyPath = key ? normalizePath(session.cwd, key, home) : null;
  const expectedKeyPath = normalizePath(room.machines[room.entryMachine].cwd, rule.key, homeOf(room.machines[room.entryMachine]));
  const keyMatches = keyPath === expectedKeyPath || key === rule.key || key?.endsWith(rule.key) === true;
  if (!keyMatches) {
    return {
      lines: [
        { text: `${user}@${host}: Permission denied (publickey).`, tone: 'error' },
        { text: '→ Une clé privée compatible est nécessaire. Utilisez l’option -i <fichier> avec la bonne clé.', tone: 'muted' },
      ],
    };
  }
  const targetMachine = room.machines[rule.machine];
  if (!targetMachine) {
    return { lines: [{ text: `ssh: connexion impossible vers ${host}.`, tone: 'error' }] };
  }
  const next: CyberSession = {
    ...session,
    machineId: rule.machine,
    cwd: targetMachine.cwd,
    stack: [...session.stack, { machineId: session.machineId, cwd: session.cwd, host }],
  };
  return {
    lines: rule.banner.split('\n').map((text) => ({ text, tone: 'ok' as Tone })),
    next,
  };
}

export function executeCyberCommand(room: CyberRoom, session: CyberSession, rawInput: string): CyberSession {
  const raw = rawInput.trim();
  if (!raw) return session;
  const machine = currentMachine(room, session);
  const home = homeOf(machine);
  const prompt = getCyberPrompt(room, session);
  const args = tokenize(raw);
  const name = args[0].toLowerCase();

  const pipeline = splitPipeline(raw);
  if (pipeline.length > 1) {
    return executeCyberPipeline(room, session, raw, pipeline);
  }

  if (name === 'clear' || name === 'cls') {
    return { ...session, lines: [], history: [...session.history, raw].slice(-100) };
  }

  const appended: TerminalLine[] = [{ text: `${prompt} ${raw}`, tone: 'input' }];
  const write = (text = '', tone: Tone = 'output') => appended.push({ text, tone });
  const writeError = (text: string) => appended.push({ text, tone: 'error' });
  let nextSession: CyberSession = session;

  if (name === 'help' || name === '?') {
    for (const line of helpLines()) appended.push(line);
  } else if (name === 'pwd') {
    write(session.cwd);
  } else if (name === 'whoami') {
    write(machine.user);
  } else if (name === 'hostname') {
    write(machine.hostname);
  } else if (name === 'id') {
    write(`uid=1000(${machine.user}) gid=1000(${machine.user}) groupes=1000(${machine.user}),27(sudo)`);
  } else if (name === 'uname') {
    write(`Linux ${machine.hostname} 6.1.0-netelier #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux`);
  } else if (name === 'echo') {
    write(raw.replace(/^echo\s+/i, '').replace(/^["']|["']$/g, ''));
  } else if (name === 'history') {
    if (session.history.length === 0) write('Aucune commande dans l’historique.', 'muted');
    else session.history.forEach((command, index) => write(`${String(index + 1).padStart(3)}  ${command}`));
  } else if (name === 'ls' || name === 'dir') {
    const flags = args.slice(1).filter((token) => token.startsWith('-')).join('');
    const pathArg = args.slice(1).find((token) => !token.startsWith('-'));
    const target = normalizePath(session.cwd, pathArg ?? '.', home);
    if (Object.prototype.hasOwnProperty.call(machine.files, target)) {
      write(target);
    } else if (!isDirectory(machine.files, target)) {
      writeError(`ls: impossible d'accéder à '${pathArg ?? '.'}': Aucun fichier ou dossier de ce type`);
    } else {
      const entries = listDirectory(machine.files, target);
      if (flags.includes('l')) {
        write(`total ${entries.length * 4}`);
        for (const entry of entries) {
          const full = target === '/' ? `/${entry.name}` : `${target}/${entry.name}`;
          if (entry.dir) {
            write(`${machine.modes?.[full] ?? 'drwxr-xr-x'} 2 ${machine.user} ${machine.user} 4096 12 mars 09:00 ${entry.name}`);
          } else {
            const size = (machine.files[full] ?? '').length;
            write(`${machine.modes?.[full] ?? '-rw-r--r--'} 1 ${machine.user} ${machine.user} ${String(size).padStart(5)} 12 mars 09:00 ${entry.name}`);
          }
        }
      } else if (entries.length === 0) {
        write('(dossier vide)', 'muted');
      } else {
        write(entries.map((entry) => `${entry.name}${entry.dir ? '/' : ''}`).join('  '));
      }
    }
  } else if (name === 'cd') {
    const targetArg = args[1] ?? '~';
    const target = normalizePath(session.cwd, targetArg, home);
    if (isDirectory(machine.files, target)) {
      nextSession = { ...session, cwd: target };
    } else if (Object.prototype.hasOwnProperty.call(machine.files, target)) {
      writeError(`cd: ${targetArg}: N'est pas un dossier`);
    } else {
      writeError(`cd: ${targetArg}: Aucun fichier ou dossier de ce type`);
    }
  } else if (['cat', 'head', 'tail', 'less', 'more'].includes(name)) {
    const paths = args.slice(1).filter((token) => !token.startsWith('-'));
    if (paths.length === 0) {
      writeError(`${name}: fichier manquant. Exemple : ${name} README.txt`);
    } else {
      paths.forEach((pathArg, pathIndex) => {
        const target = normalizePath(session.cwd, pathArg, home);
        if (machine.restricted?.includes(target)) {
          writeError(`${name}: ${pathArg}: Permission denied`);
          return;
        }
        const content = machine.files[target];
        if (content === undefined) {
          if (isDirectory(machine.files, target)) writeError(`${name}: ${pathArg}: Est un dossier`);
          else writeError(`${name}: ${pathArg}: Aucun fichier ou dossier de ce type`);
          return;
        }
        if (pathIndex > 0) write('');
        for (const line of content.replace(/\n$/, '').split('\n')) write(line);
      });
    }
  } else if (name === 'grep') {
    const flags = args.slice(1).filter((token) => token.startsWith('-')).join('');
    const rest = args.slice(1).filter((token) => !token.startsWith('-'));
    const pattern = rest[0];
    const pathArgs = rest.slice(1);
    if (!pattern) {
      writeError('usage : grep <motif> <fichier>');
    } else if (pathArgs.length === 0) {
      writeError('grep: fichier manquant. Exemple : grep 203.0.113.77 logs/acces.log');
    } else {
      const ignoreCase = flags.includes('i');
      const showNumbers = flags.includes('n');
      const targets: { label: string; path: string }[] = [];
      for (const pathArg of pathArgs) {
        const target = normalizePath(session.cwd, pathArg, home);
        if (!isDirectory(machine.files, target) && !Object.prototype.hasOwnProperty.call(machine.files, target)) {
          writeError(`grep: ${pathArg}: Aucun fichier ou dossier de ce type`);
          continue;
        }
        for (const file of filesUnder(machine.files, target)) {
          targets.push({ label: pathArg, path: file });
        }
      }
      const needle = ignoreCase ? pattern.toLowerCase() : pattern;
      const multiple = targets.length > 1;
      for (const target of targets) {
        const content = machine.files[target.path] ?? '';
        content.split('\n').forEach((line, index) => {
          const haystack = ignoreCase ? line.toLowerCase() : line;
          if (!haystack.includes(needle)) return;
          if (multiple) write(`${target.label}:${showNumbers ? `${index + 1}:` : ''}${line}`);
          else if (showNumbers) write(`${index + 1}:${line}`);
          else write(line);
        });
      }
    }
  } else if (name === 'find') {
    const targetArg = args[1] ?? '.';
    const target = normalizePath(session.cwd, targetArg, home);
    if (!isDirectory(machine.files, target)) {
      writeError(`find: '${targetArg}': Aucun fichier ou dossier de ce type`);
    } else {
      write(target);
      for (const file of filesUnder(machine.files, target)) write(file);
    }
  } else if (name === 'wc') {
    const flags = args.slice(1).filter((token) => token.startsWith('-')).join('');
    const fileArg = args.slice(1).find((token) => !token.startsWith('-'));
    if (!fileArg) {
      writeError('wc: fichier manquant. Exemple : wc -l logs/acces.log');
    } else {
      const target = normalizePath(session.cwd, fileArg, home);
      if (machine.restricted?.includes(target)) {
        writeError(`wc: ${fileArg}: Permission denied`);
      } else if (machine.files[target] === undefined) {
        writeError(`wc: ${fileArg}: Aucun fichier ou dossier de ce type`);
      } else {
        const lines = machine.files[target].replace(/\n$/, '').split('\n');
        const result = applyFilter(`wc ${flags}`, lines);
        if (flags) result.lines.forEach((line) => write(`${line} ${fileArg}`));
        else {
          const words = machine.files[target].split(/\s+/).filter(Boolean).length;
          const chars = machine.files[target].length;
          write(`${String(lines.length).padStart(7)}${String(words).padStart(8)}${String(chars).padStart(8)} ${fileArg}`);
        }
      }
    }
  } else if (name === 'sort' || name === 'uniq' || name === 'cut') {
    const lastArg = args[args.length - 1];
    const isFile = args.length > 1 && lastArg && !lastArg.startsWith('-');
    const target = isFile ? normalizePath(session.cwd, lastArg, home) : '';
    const content = target ? machine.files[target] : undefined;
    if (!isFile || content === undefined || machine.restricted?.includes(target)) {
      writeError(`${name}: fichier manquant ou illisible. Exemple : ${name} <options> <fichier>`);
    } else {
      const fileLines = content.replace(/\n$/, '').split('\n');
      const options = args.slice(1, -1).join(' ');
      const result = applyFilter(`${name} ${options}`, fileLines);
      if (result.error) writeError(result.error);
      else result.lines.forEach((line) => write(line));
    }
  } else if (name === 'ip') {
    const sub = (args[1] ?? '').toLowerCase();
    const net = machine.net ?? [{ name: 'eth0', ip: '10.10.0.10', cidr: 24 }];
    if (sub === 'a' || sub === 'addr' || sub === 'address' || sub === 'addresses') {
      write('1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000');
      write('    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00');
      write('    inet 127.0.0.1/8 scope host lo');
      write('       valid_lft forever preferred_lft forever');
      net.forEach((item, index) => {
        write(`${index + 2}: ${item.name}: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 qdisc fq_codel state UP group default qlen 1000`);
        write(`    link/ether 02:42:0a:0a:00:${String(index + 10).padStart(2, '0')} brd ff:ff:ff:ff:ff:ff`);
        write(`    inet ${item.ip}/${item.cidr} scope global ${item.name}`);
        write('       valid_lft forever preferred_lft forever');
      });
    } else if (sub === 'r' || sub === 'ro' || sub === 'route') {
      const first = net[0];
      const gateway = first.ip.split('.').map((part, index) => (index === 3 ? '1' : part)).join('.');
      const network = first.ip.split('.').map((part, index) => (index === 3 ? '0' : part)).join('.');
      write(`default via ${gateway} dev ${first.name}`);
      write(`${network}/${first.cidr} dev ${first.name} proto kernel scope link src ${first.ip}`);
    } else {
      writeError(`ip: commande « ip ${args[1] ?? ''} » non prise en charge. Essayez : ip a ou ip route`);
    }
  } else if (name === 'ss') {
    const ports = machine.ports ?? [];
    write('Netid State  Recv-Q Send-Q Local Address:Port   Peer Address:Port   Process');
    for (const item of ports) {
      const proto = item.proto ?? 'tcp';
      const state = item.state ?? (proto === 'udp' ? 'UNCONN' : 'LISTEN');
      write(`${proto.padEnd(5)} ${state.padEnd(6)} 0      128    ${item.local.padEnd(21)} ${'0.0.0.0:*'.padEnd(17)} users:(("${item.process}",pid=512,fd=3))`);
    }
    if (ports.length === 0) write('(aucun port en écoute)', 'muted');
  } else if (name === 'ps') {
    write('USER        PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND');
    const procs = machine.processes ?? [
      'root          1  0.0  0.1 168512 11240 ?        Ss   Mar10   0:09 /sbin/init',
      'analyste   1044  0.0  0.1   8420  4276 pts/0    Ss   08:12   0:00 -bash',
    ];
    procs.forEach((line) => write(line));
  } else if (name === 'nmap') {
    const targets = args.slice(1).filter((token) => !token.startsWith('-'));
    const target = targets.find((token) => /\d+\.\d+\.\d+\.\d+/.test(token));
    if (!target) {
      writeError('usage : nmap [options] <cible> (ex. nmap 10.10.0.0/24)');
    } else {
      const output = room.nmap?.[target];
      if (output) {
        for (const line of output.split('\n')) write(line);
      } else {
        write(`Starting Nmap 7.94 ( https://nmap.org ) at 2026-03-12 09:20 CET`);
        write(`Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn.`);
        write(`Nmap done: 1 IP address (0 hosts up) scanned in 0.41 seconds`);
      }
    }
  } else if (name === 'curl') {
    const result = handleCurl(room, raw);
    for (const line of result.lines) appended.push(line);
  } else if (name === 'ssh') {
    const result = handleSsh(room, session, raw);
    for (const line of result.lines) appended.push(line);
    if (result.next) nextSession = result.next;
  } else if (name === 'exit' || name === 'logout') {
    if (session.stack.length > 0) {
      const previous = session.stack[session.stack.length - 1];
      nextSession = {
        ...session,
        machineId: previous.machineId,
        cwd: previous.cwd,
        stack: session.stack.slice(0, -1),
      };
      write(`Connection to ${previous.host} closed.`, 'muted');
    } else {
      write('Session locale active : rien à fermer dans la simulation.', 'muted');
    }
  } else if (name === 'sudo') {
    writeError('sudo: cette commande n’est pas nécessaire dans les salles Netelier.');
  } else {
    writeError(`${name}: command not found`);
  }

  const base = nextSession === session ? session : nextSession;
  return {
    ...base,
    lines: [...base.lines, ...appended].slice(-600),
    history: [...session.history, raw].slice(-100),
  };
}

export function normalizeCyberAnswer(value: string): string {
  return value
    .trim()
    .replace(/^["'`]|["'`]$/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function checkCyberAnswer(task: { kind: 'text' | 'flag' | 'choice'; answers?: string[]; answer?: number }, value: string | number): boolean {
  if (task.kind === 'choice') return task.answer === value;
  if (typeof value !== 'string') return false;
  const normalized = normalizeCyberAnswer(value);
  return (task.answers ?? []).some((answer) => normalizeCyberAnswer(answer) === normalized);
}
