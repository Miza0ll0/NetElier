import { parcoursTracks } from '../data/parcours';
import type { ParcoursMission } from '../data/parcours/types';
import type { CiscoMode, SimState } from './parcoursEngine';

export interface TabCompletionResult {
  /** Nouvelle valeur du champ de saisie. */
  input: string;
  /** Position du curseur après complétion. */
  cursor: number;
  /** Correspondances trouvées (pour les tests et l’affichage). */
  matches: string[];
  /** Lignes à ajouter dans la console quand plusieurs choix existent. */
  suggestionLines: string[];
  /** Vrai si le texte a été modifié. */
  applied: boolean;
}

const SHELL_COMMANDS = [
  'cat',
  'cd',
  'chmod',
  'chown',
  'clear',
  'date',
  'df',
  'du',
  'echo',
  'find',
  'grep',
  'help',
  'hostname',
  'id',
  'journalctl',
  'ls',
  'passwd',
  'ps',
  'pwd',
  'rsync',
  'sudo',
  'systemctl',
  'tar',
  'uname',
  'useradd',
  'usermod',
  'whoami',
];

const SHELL_ARGS: Record<string, string[]> = {
  ls: ['-l', '-a', '-la', '-lah', '-lh', '-h', '-R', '--all', '/var/log', '/srv/partage'],
  cd: ['/var/log', '/srv/partage', '/srv/partage/compta', '~', '..', '-'],
  cat: ['-n', '-A', '-s', '/etc/passwd', '/var/log/syslog'],
  chmod: ['-R', '640', '750', '755', 'u=rw,g=r,o=', '/srv/partage/compta'],
  chown: ['-R', 'root:compta', 'admin:compta', '/srv/partage/compta'],
  find: ['-name', '-type', '-mtime', '-size', '-maxdepth', '-exec', '/var/log', '/var/log/nginx'],
  grep: ['-i', '-r', '-n', '-v', '-E', '-c', '--include', 'emerg', 'erreur'],
  ps: ['aux', '-ef', '-e', '-f', '-u'],
  systemctl: ['status', 'restart', 'start', 'stop', 'enable', 'disable', 'is-active', 'daemon-reload', 'nginx', 'backup'],
  journalctl: ['-u', '-n', '-xe', '-f', '--since', '--until', '-p', 'nginx', 'backup'],
  useradd: ['-m', '-s', '-G', '-d', '-c', '-U', '/bin/bash', 'compta', 'stagiaire'],
  usermod: ['-aG', '-G', '-s', '-d', '-L', '-U', '-a', 'compta', 'stagiaire'],
  passwd: ['-l', '-u', '-d', '-e', '-S', 'stagiaire'],
  id: ['-u', '-g', '-G', '-n', 'julie', 'stagiaire'],
  df: ['-h', '-T', '-i', '-a'],
  du: ['-sh', '-h', '-s', '-a', '-d', '/var/log', '/srv/partage'],
  tar: ['-czf', '-xzf', '-tzf', '-cvf', '-czvf', '-xzvf'],
  rsync: ['-avz', '--delete', '-av', '-n', '--dry-run', '-P', '--progress'],
  echo: ['$PATH', 'ok'],
  sudo: [],
};

const POWERSHELL_COMMANDS = [
  'Add-ADGroupMember',
  'Clear-Host',
  'ConvertTo-Html',
  'Export-Csv',
  'ForEach-Object',
  'Get-ADUser',
  'Get-ChildItem',
  'Get-Content',
  'Get-Date',
  'Get-Help',
  'Get-Location',
  'Get-NetIPAddress',
  'Get-Service',
  'Get-Volume',
  'Get-WinEvent',
  'Import-Csv',
  'New-ADUser',
  'Resolve-DnsName',
  'Restart-Service',
  'Select-Object',
  'Set-Content',
  'Sort-Object',
  'Start-Service',
  'Stop-Service',
  'Test-Connection',
  'Test-NetConnection',
  'Unlock-ADAccount',
  'Where-Object',
  'Write-Error',
  'Write-Host',
  'Write-Output',
  'clear',
  'cls',
  'help',
  'pwd',
  'whoami',
];

const POWERSHELL_PARAMS: Record<string, string[]> = {
  'Add-ADGroupMember': ['-Identity', '-Members', '-Server', '-Confirm', '-WhatIf'],
  'Clear-Host': [],
  'ConvertTo-Html': ['-Property', '-Head', '-Body', '-Title', '-PreContent', '-PostContent'],
  'Export-Csv': ['-Path', '-NoTypeInformation', '-Delimiter', '-Encoding', '-Append', '-Force'],
  'ForEach-Object': ['-Process', '-Begin', '-End', '-MemberName', '-ArgumentList'],
  'Get-ADUser': ['-Filter', '-Identity', '-Properties', '-SearchBase', '-Server', '-ResultSetSize'],
  'Get-ChildItem': ['-Path', '-Filter', '-Recurse', '-File', '-Directory', '-Force', '-Depth', '-Include'],
  'Get-Content': ['-Path', '-Tail', '-Head', '-TotalCount', '-Wait', '-Raw', '-Encoding'],
  'Get-Date': ['-Format', '-UFormat', '-Year', '-Month', '-Day', '-Hour', '-Minute', '-Second'],
  'Get-Help': ['-Name', '-Examples', '-Detailed', '-Full', '-Online', '-Parameter'],
  'Get-Location': ['-PSProvider', '-PSDrive'],
  'Get-NetIPAddress': ['-AddressFamily', '-InterfaceAlias', '-IPAddress', '-PrefixLength', '-AddressState'],
  'Get-Service': ['-Name', '-DisplayName', '-Status', '-DependentServices', '-RequiredServices', '-IncludeDeprecated'],
  'Get-Volume': ['-DriveLetter', '-FileSystemLabel', '-FileSystem', '-HealthStatus', '-SizeRemaining'],
  'Get-WinEvent': ['-LogName', '-MaxEvents', '-FilterHashtable', '-FilterXPath', '-ComputerName', '-Oldest'],
  'Import-Csv': ['-Path', '-Delimiter', '-Header', '-Encoding'],
  'New-ADUser': ['-Name', '-SamAccountName', '-UserPrincipalName', '-Path', '-AccountPassword', '-Enabled', '-GivenName', '-Surname'],
  'Resolve-DnsName': ['-Name', '-Type', '-Server', '-NoHostsFile', '-DnsOnly', '-CnameTarget'],
  'Restart-Service': ['-Name', '-DisplayName', '-Force', '-PassThru', '-WhatIf', '-Confirm'],
  'Select-Object': ['-Property', '-First', '-Last', '-Skip', '-Unique', '-ExpandProperty', '-ExcludeProperty'],
  'Set-Content': ['-Path', '-Value', '-Encoding', '-Force', '-PassThru'],
  'Sort-Object': ['-Property', '-Descending', '-Unique', '-CaseSensitive'],
  'Start-Service': ['-Name', '-DisplayName', '-PassThru', '-WhatIf'],
  'Stop-Service': ['-Name', '-DisplayName', '-Force', '-PassThru', '-WhatIf'],
  'Test-Connection': ['-ComputerName', '-Count', '-Quiet', '-IPv4', '-IPv6', '-Ttl', '-BufferSize'],
  'Test-NetConnection': ['-ComputerName', '-Port', '-InformationLevel', '-Traceroute', '-CommonTCPPort', '-Hops'],
  'Unlock-ADAccount': ['-Identity', '-Server', '-Confirm', '-WhatIf'],
  'Where-Object': ['-Property', '-EQ', '-NE', '-GT', '-GE', '-LT', '-LE', '-Like', '-NotLike', '-Match', '-NotMatch', '-Contains', '-In'],
  'Write-Error': ['-Message', '-Category', '-ErrorAction', '-Exception'],
  'Write-Host': ['-Object', '-ForegroundColor', '-BackgroundColor', '-NoNewline', '-Separator'],
  'Write-Output': ['-InputObject', '-NoEnumerate'],
};

const POWERSHELL_VARIABLES = ['$_', '$_.Status', '$_.Name', '$_.DisplayName', '$_.LastLogonDate', '$true', '$false'];

const POWERSHELL_VALUE_HINTS = [
  '"Stopped"',
  '"Running"',
  '"Automatic"',
  '"Manual"',
  '"Disabled"',
  '"Services"',
  '"System"',
  '"Security"',
  '*.log',
  '*.csv',
  'C:\\Logs',
  'C:\\Rapports',
];

const POWERSHELL_COMPARISON_OPERATORS = new Set([
  '-eq',
  '-ne',
  '-gt',
  '-ge',
  '-lt',
  '-le',
  '-like',
  '-notlike',
  '-match',
  '-notmatch',
]);

const CISCO_MODE_FIRST: Record<CiscoMode, Set<string>> = {
  user: new Set(['enable', 'en', 'exit', 'help', 'clear']),
  priv: new Set(['disable', 'configure', 'conf', 'show', 'sh', 'copy', 'write', 'wr', 'exit', 'help', 'clear']),
  config: new Set(['hostname', 'vlan', 'interface', 'int', 'intf', 'ip', 'no', 'access-list', 'do', 'exit', 'end', 'help', 'clear']),
  'config-if': new Set(['ip', 'no', 'shutdown', 'switchport', 'sw', 'do', 'exit', 'end', 'help', 'clear']),
  'config-vlan': new Set(['name', 'vlan', 'do', 'exit', 'end', 'help', 'clear']),
};

const CISCO_BASE_COMMANDS: Record<CiscoMode, string[]> = {
  user: ['enable', 'exit', 'help', 'clear'],
  priv: [
    'disable',
    'configure terminal',
    'conf t',
    'show vlan brief',
    'show vlan',
    'show interfaces status',
    'show interfaces',
    'show interfaces trunk',
    'show ip interface brief',
    'show ip int br',
    'show ip route',
    'show running-config',
    'show startup-config',
    'show access-lists',
    'show ip nat translations',
    'sh vlan brief',
    'sh vlan',
    'sh interfaces status',
    'sh interfaces',
    'sh interfaces trunk',
    'sh int st',
    'sh int tr',
    'sh ip interface brief',
    'sh ip int br',
    'sh ip ro',
    'sh run',
    'sh start',
    'sh access-lists',
    'sh ip nat translations',
    'copy running-config startup-config',
    'copy run start',
    'write memory',
    'exit',
    'help',
    'clear',
  ],
  config: [
    'hostname',
    'vlan',
    'interface',
    'int',
    'intf',
    'ip route',
    'no ip route',
    'access-list',
    'ip nat inside source list',
    'do',
    'exit',
    'end',
    'help',
    'clear',
  ],
  'config-if': [
    'ip address',
    'no shutdown',
    'shutdown',
    'switchport mode access',
    'switchport mode trunk',
    'switchport access vlan',
    'switchport trunk allowed vlan',
    'switchport trunk allowed vlan add',
    'sw mode access',
    'sw mode trunk',
    'sw access vlan',
    'sw trunk allowed vlan',
    'sw trunk allowed vlan add',
    'ip nat inside',
    'ip nat outside',
    'do',
    'exit',
    'end',
    'help',
    'clear',
  ],
  'config-vlan': ['name', 'vlan', 'do', 'exit', 'end', 'help', 'clear'],
};

function uniqueSorted(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result.sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }));
}

function startsWithInsensitive(value: string, prefix: string): boolean {
  return value.toLowerCase().startsWith(prefix.toLowerCase());
}

function filterCandidates(candidates: string[], prefix: string): string[] {
  return uniqueSorted(candidates).filter((candidate) => startsWithInsensitive(candidate, prefix));
}

function longestCommonPrefix(values: string[]): string {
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

function missionCommands(mission: ParcoursMission): string[] {
  const commands = [
    ...(mission.quickCommands ?? []),
    ...mission.solution.flatMap((group) => group.lines.map((line) => line.command)),
  ];
  return uniqueSorted(commands);
}

const simulatorCommandsCache = new Map<'shell' | 'powershell' | 'cisco', string[]>();

function allSimulatorCommands(simulator: 'shell' | 'powershell' | 'cisco'): string[] {
  const cached = simulatorCommandsCache.get(simulator);
  if (cached) return cached;
  const commands: string[] = [];
  for (const track of parcoursTracks) {
    for (const module of track.modules) {
      for (const mission of module.missions) {
        if (mission.simulator === simulator) commands.push(...missionCommands(mission));
      }
    }
  }
  const sorted = uniqueSorted(commands);
  simulatorCommandsCache.set(simulator, sorted);
  return sorted;
}

function firstTokens(commands: string[]): string[] {
  return commands
    .map((command) => command.trim().split(/\s+/)[0] ?? '')
    .filter(Boolean);
}

function positionalCandidates(
  commands: string[],
  commandName: string,
  argIndex: number,
  allowSudo: boolean,
): string[] {
  const values: string[] = [];
  const target = commandName.toLowerCase();
  for (const raw of commands) {
    const segments = raw.split(/[|;]/);
    for (const segment of segments) {
      const tokens = segment.trim().split(/\s+/).filter(Boolean);
      if (tokens.length === 0) continue;
      let offset = 0;
      if (allowSudo && tokens[0]?.toLowerCase() === 'sudo') offset = 1;
      if (tokens[offset]?.toLowerCase() !== target) continue;
      const value = tokens[offset + 1 + argIndex];
      if (value) values.push(value);
    }
  }
  return uniqueSorted(values);
}

function formatSuggestions(suggestions: string[]): string[] {
  const header = `Suggestions (${suggestions.length}) :`;
  const lines: string[] = [];
  let current = header;
  for (const suggestion of suggestions) {
    const addition = `  ${suggestion}`;
    if (current.length + addition.length > 92 && current !== header) {
      lines.push(current);
      current = `  ${suggestion}`;
    } else {
      current += addition;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function buildResult(
  input: string,
  start: number,
  end: number,
  typed: string,
  candidates: string[],
  allowTrailingSpace: boolean,
): TabCompletionResult {
  const matches = uniqueSorted(candidates);
  if (matches.length === 0) {
    return { input, cursor: start + typed.length, matches: [], suggestionLines: [], applied: false };
  }

  const after = input.slice(end);

  if (matches.length === 1) {
    const match = matches[0];
    const needsSpace = allowTrailingSpace && !match.endsWith(' ') && !/^\s/.test(after);
    const insertion = `${match}${needsSpace ? ' ' : ''}`;
    return {
      input: `${input.slice(0, start)}${insertion}${after}`,
      cursor: start + insertion.length,
      matches,
      suggestionLines: [],
      applied: true,
    };
  }

  const common = longestCommonPrefix(matches);
  const replacement = common.length > typed.length ? common : typed;
  const prefixEnd = start + typed.length;
  const changed = replacement !== input.slice(start, prefixEnd);
  return {
    input: `${input.slice(0, start)}${replacement}${input.slice(prefixEnd)}`,
    cursor: start + replacement.length,
    matches,
    suggestionLines: formatSuggestions(matches),
    applied: changed,
  };
}

function completeToken(
  input: string,
  cursor: number,
  candidates: (prefix: string, wordsBefore: string[], tokenIndex: number) => string[],
  allowTrailingSpace = true,
): TabCompletionResult {
  const before = input.slice(0, cursor);
  const tokenStart = before.search(/\S*$/);
  const tokenEnd = cursor + (input.slice(cursor).match(/^\S*/)?.[0].length ?? 0);
  const prefix = before.slice(tokenStart);
  const beforeToken = before.slice(0, tokenStart);
  const wordsBefore = beforeToken.trim() ? beforeToken.trim().split(/\s+/) : [];
  const tokenIndex = wordsBefore.length;
  const matches = candidates(prefix, wordsBefore, tokenIndex);
  return buildResult(input, tokenStart, tokenEnd, prefix, matches, allowTrailingSpace);
}

function completeShell(mission: ParcoursMission, input: string, cursor: number): TabCompletionResult {
  const missionCommandList = uniqueSorted([...missionCommands(mission), ...allSimulatorCommands('shell')]);
  const commands = uniqueSorted([...SHELL_COMMANDS, ...firstTokens(missionCommandList)]);

  return completeToken(input, cursor, (prefix, wordsBefore, tokenIndex) => {
    if (tokenIndex === 0) {
      return filterCandidates(commands, prefix);
    }

    let commandName = wordsBefore[0] ?? '';
    let argIndex = tokenIndex - 1;
    if (commandName.toLowerCase() === 'sudo') {
      if (tokenIndex === 1) return filterCandidates(commands.filter((item) => item !== 'sudo'), prefix);
      commandName = wordsBefore[1] ?? '';
      argIndex = tokenIndex - 2;
    }

    const options = SHELL_ARGS[commandName.toLowerCase()] ?? [];
    const positional = positionalCandidates(missionCommandList, commandName, argIndex, true);
    return filterCandidates([...options, ...positional], prefix);
  });
}

function findKeyInsensitive(record: Record<string, string[]>, key: string): string | undefined {
  const target = key.toLowerCase();
  return Object.keys(record).find((item) => item.toLowerCase() === target);
}

function completePowershell(mission: ParcoursMission, input: string, cursor: number): TabCompletionResult {
  const missionCommandList = uniqueSorted([...missionCommands(mission), ...allSimulatorCommands('powershell')]);
  const commands = uniqueSorted([...POWERSHELL_COMMANDS, ...firstTokens(missionCommandList)]);

  return completeToken(input, cursor, (prefix, wordsBefore, tokenIndex) => {
    const before = input.slice(0, cursor);
    const tokenStart = before.search(/\S*$/);
    const beforeToken = before.slice(0, tokenStart);
    const pipelineContext = tokenIndex === 0 || /[|;{]\s*$/.test(beforeToken);

    if (prefix.startsWith('$')) {
      return filterCandidates(POWERSHELL_VARIABLES, prefix);
    }
    if (pipelineContext) {
      return filterCandidates(commands, prefix);
    }

    const segment = beforeToken.split(/[|;{]/).pop() ?? '';
    const segmentWords = segment.trim().split(/\s+/).filter(Boolean);
    const commandName = segmentWords[0] ?? wordsBefore[wordsBefore.length - 1] ?? '';
    const argIndex = Math.max(0, segmentWords.length - 1);
    const previousWord = segmentWords[segmentWords.length - 1]?.toLowerCase() ?? '';
    if (POWERSHELL_COMPARISON_OPERATORS.has(previousWord)) {
      return filterCandidates(POWERSHELL_VALUE_HINTS, prefix);
    }
    const paramKey = findKeyInsensitive(POWERSHELL_PARAMS, commandName);
    const params = paramKey ? POWERSHELL_PARAMS[paramKey] : [];
    const positional = positionalCandidates(missionCommandList, commandName, argIndex, false);

    if (prefix.startsWith('-')) {
      return filterCandidates([...params, ...positional.filter((value) => value.startsWith('-'))], prefix);
    }
    return filterCandidates([...params, ...positional], prefix);
  });
}

function ciscoCandidatePhrases(mission: ParcoursMission, state: SimState): string[] {
  const cisco = state.cisco;
  const mode: CiscoMode = cisco?.mode ?? 'user';
  const phrases = [...(CISCO_BASE_COMMANDS[mode] ?? [])];

  if (cisco) {
    if (mode === 'config') {
      for (const iface of cisco.interfaces) {
        phrases.push(`interface ${iface.name}`, `int ${iface.name}`, `intf ${iface.name}`);
      }
    }
    if (mode === 'config' || mode === 'config-vlan') {
      for (const vlan of cisco.vlans) {
        if (vlan.id < 1002) phrases.push(`vlan ${vlan.id}`);
      }
    }
  }

  const allowedFirst = CISCO_MODE_FIRST[mode];
  const knownCommands = uniqueSorted([...missionCommands(mission), ...allSimulatorCommands('cisco')]);
  for (const command of knownCommands) {
    const first = command.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
    if (allowedFirst.has(first)) phrases.push(command);
  }

  return uniqueSorted(phrases);
}

function completeCisco(
  mission: ParcoursMission,
  state: SimState,
  input: string,
  cursor: number,
): TabCompletionResult {
  if (cursor !== input.length) {
    return { input, cursor, matches: [], suggestionLines: [], applied: false };
  }

  const before = input.slice(0, cursor);
  const trimmedStart = before.length - before.trimStart().length;
  const typed = before.slice(trimmedStart);
  const candidates = filterCandidates(ciscoCandidatePhrases(mission, state), typed);
  return buildResult(input, trimmedStart, cursor, typed, candidates, true);
}

/**
 * Calcule la complétion Tab pour le terminal actif.
 * Le champ de saisie reste sur une seule ligne : Bash, PowerShell et Cisco IOS
 * complètent le mot courant, la commande ou les options selon le contexte.
 */
export function completeForTab(
  mission: ParcoursMission,
  state: SimState,
  input: string,
  cursor: number,
): TabCompletionResult {
  const safeCursor = Math.max(0, Math.min(cursor, input.length));

  if (mission.simulator === 'shell') {
    return completeShell(mission, input, safeCursor);
  }
  if (mission.simulator === 'powershell') {
    return completePowershell(mission, input, safeCursor);
  }
  if (mission.simulator === 'cisco') {
    return completeCisco(mission, state, input, safeCursor);
  }
  return { input, cursor: safeCursor, matches: [], suggestionLines: [], applied: false };
}
