import { isHost } from '../types';
import type {
  AccessList,
  AclEntry,
  AclEndpoint,
  AclProtocol,
  CliMode,
  CliSession,
  CommandEffect,
  CommandResult,
  Device,
  InterfaceConfig,
  NetworkState,
  TerminalLine,
  Tone,
} from '../types';
import {
  cloneState,
  findAccessList,
  formatPingLines,
  getLinkedPeer,
  getPrompt,
  getVlans,
  macFor,
  resolvePingTarget,
  serializeRunningConfig,
  showAccessLists,
  showCdpNeighbors,
  showHistory,
  showInterfacesDetailed,
  showInterfacesStatus,
  showInterfacesTrunk,
  showIpInterfaceBrief,
  showIpRoute,
  showMacAddressTable,
  showPortSecurityInterface,
  showPortSecuritySummary,
  showRunningConfig,
  showSpanningTree,
  showStartupConfig,
  showVersion,
  showVlanBrief,
  testPing,
} from './network';
import { intToIp, ipToInt, maskFromPrefix, prefixFromMask } from './subnet';

/* -------------------------------------------------------------------------- */
/*  Spécification des commandes                                               */
/* -------------------------------------------------------------------------- */

type ArgName = 'iface' | 'vlan' | 'int' | 'word' | 'text';
type PatternToken = string | { arg: ArgName; name: string };

interface RunContext {
  raw: string;
  args: Record<string, string>;
  device: Device;
  deviceId: string;
  state: NetworkState;
  session: CliSession;
  ifaceNames: string[];
  write: (text?: string, tone?: Tone) => void;
  fail: (text: string) => void;
  showLines: (lines: TerminalLine[]) => void;
  mutateDevice: (mutator: (draftDevice: Device) => void) => void;
  mutateIfaces: (mutator: (iface: InterfaceConfig, draftDevice: Device) => void) => void;
  setMode: (mode: CliMode, ctx?: string) => void;
  setEffect: (effect: CommandEffect) => void;
}

interface CommandDef {
  usage: string;
  desc: string;
  pattern: PatternToken[];
  run: (ctx: RunContext) => void;
  doAllowed?: boolean;
}

/* -------------------------------------------------------------------------- */
/*  Analyse des arguments                                                     */
/* -------------------------------------------------------------------------- */

function normalizeInterfaceName(raw: string, device: Device): string | null {
  const compact = raw.trim().toLowerCase().replace(/\s+/g, '');
  const direct = device.interfaces.find((iface) => iface.name.toLowerCase() === compact);
  if (direct) return direct.name;

  const match = compact.match(/^([a-z]+)(\d+(?:\/\d+)?)$/);
  if (!match) return null;
  const [, prefix, number] = match;
  let canonical: string | null = null;
  if (prefix === 'fa' || prefix === 'f' || prefix === 'fastethernet' || prefix === 'fast') {
    canonical = `Fa${number}`;
  } else if (
    prefix === 'gi' ||
    prefix === 'g' ||
    prefix === 'gig' ||
    prefix === 'gigabit' ||
    prefix === 'gigabitethernet'
  ) {
    canonical = `Gi${number}`;
  } else if (prefix === 'eth' || prefix === 'ethernet' || prefix === 'e') {
    canonical = `Fa${number}`;
  }
  if (!canonical) return null;
  return device.interfaces.find((iface) => iface.name.toLowerCase() === canonical!.toLowerCase())?.name ?? null;
}

function normalizeMaskArg(arg: string): string | null {
  if (/^\d{1,2}$/.test(arg)) {
    const prefix = Number(arg);
    return prefix >= 0 && prefix <= 32 ? maskFromPrefix(prefix) : null;
  }
  const value = ipToInt(arg);
  if (value === null) return null;
  if (prefixFromMask(arg) === null) return null;
  return intToIp(value);
}

function parseVlanList(input: string): number[] | null {
  const tokens = input
    .split(',')
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length === 0) return null;
  const set = new Set<number>();
  for (const token of tokens) {
    const match = token.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) return null;
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end > 4094 || start > end) return null;
    for (let value = start; value <= end; value += 1) set.add(value);
  }
  return [...set].sort((a, b) => a - b);
}

function parseRouteSpec(
  input: string,
  requireNextHop: boolean,
): { network: string; mask: string; nextHop?: string } | { error: string } {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return {
      error: 'Syntaxe : ip route <réseau> <masque> <passerelle> (ou ip route <réseau>/<préfixe> <passerelle>).',
    };
  }

  let networkRaw: string;
  let maskRaw: string;
  let nextHopRaw: string | undefined;

  if (tokens[0].includes('/')) {
    const [networkPart, prefixPart, extra] = tokens[0].split('/');
    if (extra !== undefined) return { error: 'Préfixe CIDR invalide.' };
    networkRaw = networkPart;
    maskRaw = prefixPart ?? '';
    nextHopRaw = tokens[1];
  } else {
    networkRaw = tokens[0];
    maskRaw = tokens[1] ?? '';
    nextHopRaw = tokens[2];
  }

  const networkValue = ipToInt(networkRaw);
  if (networkValue === null) return { error: `Adresse réseau invalide : ${networkRaw}.` };

  const mask = normalizeMaskArg(maskRaw);
  if (!mask) {
    return { error: `Masque invalide : ${maskRaw || 'absent'}. Exemple : 255.255.255.0.` };
  }

  const network = intToIp((networkValue & ipToInt(mask)!) >>> 0);

  if (requireNextHop) {
    const nextHopValue = nextHopRaw ? ipToInt(nextHopRaw) : null;
    if (nextHopValue === null) {
      return {
        error: 'Passerelle invalide. Exemple : ip route 192.168.2.0 255.255.255.0 10.0.0.2.',
      };
    }
    return { network, mask, nextHop: intToIp(nextHopValue) };
  }

  return { network, mask };
}

function expandInterfaceRange(spec: string, device: Device): string[] | null {
  const compact = spec.replace(/\s+/g, '');
  const parts = compact.split(',').filter(Boolean);
  if (parts.length === 0) return null;
  const names = new Set<string>();
  for (const part of parts) {
    if (!part.includes('-')) {
      const single = normalizeInterfaceName(part, device);
      if (!single) return null;
      names.add(single);
      continue;
    }
    const [startRaw, endRaw] = part.split('-');
    const startMatch = startRaw.match(/^([a-z]+)(\d+)\/(\d+)$/);
    if (!startMatch) return null;
    const [, prefix, slot, startPortRaw] = startMatch;
    const endMatch = endRaw.match(/^(?:([a-z]+)(\d+)\/)?(\d+)$/);
    if (!endMatch) return null;
    const [, endPrefix, endSlot, endPortRaw] = endMatch;
    const sameSlot = (!endSlot || endSlot === slot) && (!endPrefix || endPrefix === prefix);
    if (!sameSlot) return null;
    const startPort = Number(startPortRaw);
    const endPort = Number(endPortRaw);
    if (startPort > endPort) return null;
    for (let port = startPort; port <= endPort; port += 1) {
      const name = normalizeInterfaceName(`${prefix}${slot}/${port}`, device);
      if (!name) return null;
      names.add(name);
    }
  }
  return device.interfaces.map((iface) => iface.name).filter((name) => names.has(name));
}

const SERVICE_PORTS: Record<string, string> = {
  http: '80',
  www: '80',
  https: '443',
  ssh: '22',
  telnet: '23',
  ftp: '21',
  dns: '53',
  domain: '53',
  smtp: '25',
};

function resolvePort(token: string): string | null {
  if (/^\d+$/.test(token)) return token;
  return SERVICE_PORTS[token.toLowerCase()] ?? null;
}

function parseEndpoint(
  tokens: string[],
  type: 'standard' | 'extended',
): { endpoint: AclEndpoint; consumed: number } | { error: string } {
  if (tokens.length === 0) return { error: 'Adresse source ou destination manquante.' };
  const first = tokens[0].toLowerCase();
  if (first === 'any') return { endpoint: { kind: 'any' }, consumed: 1 };
  if (first === 'host') {
    const value = tokens[1] ? ipToInt(tokens[1]) : null;
    if (!tokens[1] || value === null) return { error: 'Syntaxe : host <adresse IP>.' };
    return { endpoint: { kind: 'host', ip: intToIp(value) }, consumed: 2 };
  }
  const base = ipToInt(tokens[0]);
  if (base === null) return { error: `Adresse IP invalide : ${tokens[0]}.` };
  if (type === 'standard' && tokens.length === 1) {
    return { endpoint: { kind: 'wildcard', ip: intToIp(base), wildcard: '0.0.0.0' }, consumed: 1 };
  }
  const wildcardRaw = tokens[1];
  if (!wildcardRaw) return { error: 'Joker manquant. Exemple : 192.168.20.0 0.0.0.255.' };
  let wildcard = ipToInt(wildcardRaw);
  if (wildcard === null) return { error: `Joker invalide : ${wildcardRaw}.` };
  const maskPrefix = prefixFromMask(wildcardRaw);
  if (wildcardRaw !== '0.0.0.0' && maskPrefix !== null && maskPrefix > 0) wildcard = (~wildcard) >>> 0;
  return {
    endpoint: { kind: 'wildcard', ip: intToIp(base), wildcard: intToIp(wildcard) },
    consumed: 2,
  };
}

function parseAclEntry(
  type: 'standard' | 'extended',
  action: 'permit' | 'deny',
  restTokens: string[],
  seq: number,
): AclEntry | { error: string } {
  if (type === 'standard') {
    const source = parseEndpoint(restTokens, 'standard');
    if ('error' in source) return source;
    return { seq, action, protocol: 'ip', source: source.endpoint };
  }
  if (restTokens.length === 0) {
    return { error: 'Syntaxe : permit|deny <ip|icmp|tcp|udp> <source> <destination>.' };
  }
  const protoToken = restTokens[0].toLowerCase();
  const protocols: AclProtocol[] = ['ip', 'icmp', 'tcp', 'udp'];
  let protocol: AclProtocol | null = protocols.find((item) => item === protoToken) ?? null;
  if (!protocol) {
    const matches = protocols.filter((item) => item.startsWith(protoToken));
    if (matches.length === 1) protocol = matches[0];
  }
  if (!protocol) return { error: `Protocole invalide ou ambigu : ${restTokens[0]}. Utilisez ip, icmp, tcp ou udp.` };

  let index = 1;
  const source = parseEndpoint(restTokens.slice(index), 'extended');
  if ('error' in source) return source;
  index += source.consumed;
  if ((protocol === 'tcp' || protocol === 'udp') && restTokens[index]?.toLowerCase() === 'eq') {
    const port = restTokens[index + 1] ? resolvePort(restTokens[index + 1]) : null;
    if (!port) return { error: 'Port invalide après eq. Exemples : eq 80, eq https, eq ssh.' };
    source.endpoint.port = port;
    index += 2;
  }
  const dest = parseEndpoint(restTokens.slice(index), 'extended');
  if ('error' in dest) return dest;
  index += dest.consumed;
  if ((protocol === 'tcp' || protocol === 'udp') && restTokens[index]?.toLowerCase() === 'eq') {
    const port = restTokens[index + 1] ? resolvePort(restTokens[index + 1]) : null;
    if (!port) return { error: 'Port invalide après eq. Exemples : eq 80, eq https, eq ssh.' };
    dest.endpoint.port = port;
    index += 2;
  }
  const trailing = restTokens.slice(index).filter((token) => token.toLowerCase() !== 'log');
  if (trailing.length > 0) return { error: `Texte inattendu : ${trailing.join(' ')}.` };
  return { seq, action, protocol, source: source.endpoint, dest: dest.endpoint };
}

function nextSeq(acl: AccessList): number {
  return acl.entries.reduce((max, entry) => Math.max(max, entry.seq), 0) + 10;
}

/* -------------------------------------------------------------------------- */
/*  Aide contextuelle                                                         */
/* -------------------------------------------------------------------------- */

function helpLinesForDefs(defs: CommandDef[]): TerminalLine[] {
  const seen = new Set<string>();
  const lines: TerminalLine[] = [{ text: 'Commandes disponibles :', tone: 'info' }];
  for (const def of defs) {
    if (seen.has(def.usage)) continue;
    seen.add(def.usage);
    lines.push({ text: `  ${def.usage.padEnd(48)} ${def.desc}` });
  }
  return lines;
}

function argLabel(arg: ArgName): string {
  switch (arg) {
    case 'iface':
      return '<interface>';
    case 'vlan':
    case 'int':
      return '<nombre>';
    case 'word':
      return '<mot>';
    case 'text':
      return '<texte>';
  }
}

function argIsValid(arg: ArgName, token: string, device: Device): boolean {
  if (arg === 'iface') return normalizeInterfaceName(token, device) !== null;
  if (arg === 'vlan' || arg === 'int') return /^\d+$/.test(token);
  return token.length > 0;
}

function questionLines(rawBefore: string, defs: CommandDef[], device: Device): TerminalLine[] {
  const tokens = rawBefore.trim() ? rawBefore.trim().toLowerCase().split(/\s+/) : [];
  const options = new Map<string, string>();
  for (const def of defs) {
    let patternIndex = 0;
    let consumedAll = true;
    for (const token of tokens) {
      if (patternIndex >= def.pattern.length) {
        consumedAll = false;
        break;
      }
      const item = def.pattern[patternIndex];
      if (typeof item === 'string') {
        if (!item.startsWith(token)) {
          consumedAll = false;
          break;
        }
        patternIndex += 1;
      } else {
        if (!argIsValid(item.arg, token, device)) {
          consumedAll = false;
          break;
        }
        patternIndex += 1;
      }
    }
    if (!consumedAll) continue;
    if (tokens.length === 0) {
      options.set(def.usage, def.desc);
      continue;
    }
    if (patternIndex >= def.pattern.length) continue;
    const next = def.pattern[patternIndex];
    const label = typeof next === 'string' ? next : argLabel(next.arg);
    if (!options.has(label)) options.set(label, def.desc);
  }
  if (options.size === 0) {
    return [{ text: '% Aucune commande ne correspond à cette aide.', tone: 'muted' }];
  }
  const width = Math.max(...[...options.keys()].map((key) => key.length)) + 2;
  return [...options.entries()].map(([label, desc]) => ({ text: `  ${label.padEnd(width)} ${desc}` }));
}

/* -------------------------------------------------------------------------- */
/*  Définitions des commandes par mode                                        */
/* -------------------------------------------------------------------------- */

const SAVE_OUTPUT: TerminalLine[] = [
  { text: 'Building configuration...' },
  { text: '[OK]', tone: 'ok' },
];

function buildExecDefs(mode: 'user' | 'priv', device: Device): CommandDef[] {
  const defs: CommandDef[] = [];
  const add = (usage: string, desc: string, pattern: PatternToken[], run: CommandDef['run'], doAllowed = true) => {
    defs.push({ usage, desc, pattern, run, doAllowed });
  };

  const showVlanRun: CommandDef['run'] = (ctx) => {
    ctx.showLines(showVlanBrief(ctx.state.devices[ctx.deviceId]));
  };

  const saveConfig: CommandDef['run'] = (ctx) => {
    const live = ctx.state.devices[ctx.deviceId];
    const snapshot = serializeRunningConfig(live).join('\n');
    ctx.mutateDevice((draft) => {
      draft.startupConfig = snapshot;
    });
    ctx.showLines(SAVE_OUTPUT);
  };

  const pingRun: CommandDef['run'] = (ctx) => {
    const targetRaw = ctx.args.target;
    const resolved = resolvePingTarget(ctx.state, targetRaw);
    if (!resolved.ip) {
      ctx.fail(`% ${resolved.error ?? 'Hôte introuvable.'}`);
      return;
    }
    const result = testPing(ctx.state, ctx.deviceId, resolved.ip);
    ctx.showLines(formatPingLines(result, resolved.ip));
    ctx.setEffect({ type: 'ping', ok: result.ok, path: result.path, received: result.received });
  };

  if (mode === 'user') {
    add('enable', 'Passer en mode privilégié', ['enable'], (ctx) => {
      ctx.setMode('priv');
    }, false);
  }
  if (mode === 'priv') {
    add('enable', 'Passer en mode privilégié (déjà actif)', ['enable'], () => undefined, false);
    add('disable', 'Revenir en mode utilisateur', ['disable'], (ctx) => {
      ctx.setMode('user');
    }, false);
    add('configure terminal', 'Entrer en mode configuration globale', ['configure', 'terminal'], (ctx) => {
      ctx.setMode('config', undefined);
    }, false);
  }
  add('exit', 'Quitter le mode courant', ['exit'], (ctx) => {
    ctx.setMode('user', undefined);
    if (mode === 'user') ctx.write('% Session locale fermée (simulation).', 'muted');
  }, false);

  add('ping <ip | nom>', 'Tester la connectivité (5 paquets ICMP)', ['ping', { arg: 'word', name: 'target' }], pingRun);

  add('clear', 'Effacer l’écran', ['clear'], () => undefined, false);

  /* -------------------------------- show --------------------------------- */
  add('show vlan [brief]', 'Afficher les VLAN et les ports access', ['show', 'vlan'], showVlanRun);
  add('show vlan brief', 'Afficher les VLAN et les ports access', ['show', 'vlan', 'brief'], showVlanRun);
  add('show interfaces', 'Afficher le détail de toutes les interfaces', ['show', 'interfaces'], (ctx) => {
    ctx.showLines(showInterfacesDetailed(ctx.state, ctx.state.devices[ctx.deviceId]));
  });
  add('show interfaces status', 'Afficher l’état et le mode des ports', ['show', 'interfaces', 'status'], (ctx) => {
    ctx.showLines(showInterfacesStatus(ctx.state, ctx.state.devices[ctx.deviceId]));
  });
  add('show interfaces trunk', 'Afficher les trunks et les VLAN autorisés', ['show', 'interfaces', 'trunk'], (ctx) => {
    ctx.showLines(showInterfacesTrunk(ctx.state, ctx.state.devices[ctx.deviceId]));
  });
  add('show interfaces <interface>', 'Afficher le détail d’une interface', ['show', 'interfaces', { arg: 'iface', name: 'iface' }], (ctx) => {
    const live = ctx.state.devices[ctx.deviceId];
    const ifaceName = normalizeInterfaceName(ctx.args.iface, live);
    ctx.showLines(showInterfacesDetailed(ctx.state, live, ifaceName ?? undefined));
  });
  add('show ip interface brief', 'Résumé IP et état des interfaces', ['show', 'ip', 'interface'], (ctx) => {
    ctx.showLines(showIpInterfaceBrief(ctx.state, ctx.state.devices[ctx.deviceId]));
  });
  add('show ip interface brief', 'Résumé IP et état des interfaces', ['show', 'ip', 'interface', 'brief'], (ctx) => {
    ctx.showLines(showIpInterfaceBrief(ctx.state, ctx.state.devices[ctx.deviceId]));
  });
  add('show ip route', 'Afficher la table de routage', ['show', 'ip', 'route'], (ctx) => {
    ctx.showLines(showIpRoute(ctx.state.devices[ctx.deviceId]));
  });
  add('show running-config', 'Afficher la configuration active', ['show', 'running-config'], (ctx) => {
    ctx.showLines(showRunningConfig(ctx.state.devices[ctx.deviceId]));
  });
  add('show startup-config', 'Afficher la configuration enregistrée', ['show', 'startup-config'], (ctx) => {
    ctx.showLines(showStartupConfig(ctx.state.devices[ctx.deviceId]));
  });
  add('show version', 'Afficher la version du logiciel simulé', ['show', 'version'], (ctx) => {
    ctx.showLines(showVersion(ctx.device));
  });
  add('show mac address-table', 'Afficher la table des adresses MAC', ['show', 'mac', 'address-table'], (ctx) => {
    ctx.showLines(showMacAddressTable(ctx.state, ctx.state.devices[ctx.deviceId]));
  });
  add('show spanning-tree [brief]', 'Afficher l’état Spanning Tree', ['show', 'spanning-tree'], (ctx) => {
    ctx.showLines(showSpanningTree(ctx.state, ctx.state.devices[ctx.deviceId], false));
  });
  add('show spanning-tree brief', 'Afficher Spanning Tree en format court', ['show', 'spanning-tree', 'brief'], (ctx) => {
    ctx.showLines(showSpanningTree(ctx.state, ctx.state.devices[ctx.deviceId], true));
  });
  add('show port-security', 'Afficher le résumé du port-security', ['show', 'port-security'], (ctx) => {
    ctx.showLines(showPortSecuritySummary(ctx.state, ctx.state.devices[ctx.deviceId]));
  });
  add('show port-security interface <interface>', 'Afficher le port-security d’un port', ['show', 'port-security', 'interface', { arg: 'iface', name: 'iface' }], (ctx) => {
    const live = ctx.state.devices[ctx.deviceId];
    const ifaceName = normalizeInterfaceName(ctx.args.iface, live);
    if (!ifaceName) {
      ctx.fail(`% Interface introuvable. Essayez : ${live.interfaces.map((iface) => iface.name).join(', ')}.`);
      return;
    }
    ctx.showLines(showPortSecurityInterface(ctx.state, live, ifaceName));
  });
  add('show access-lists [nom]', 'Afficher les ACL configurées', ['show', 'access-lists'], (ctx) => {
    ctx.showLines(showAccessLists(ctx.state.devices[ctx.deviceId]));
  });
  add('show access-lists <nom>', 'Afficher une ACL en particulier', ['show', 'access-lists', { arg: 'word', name: 'name' }], (ctx) => {
    ctx.showLines(showAccessLists(ctx.state.devices[ctx.deviceId], ctx.args.name));
  });
  add('show ip access-lists [nom]', 'Afficher les ACL IP configurées', ['show', 'ip', 'access-lists'], (ctx) => {
    ctx.showLines(showAccessLists(ctx.state.devices[ctx.deviceId]));
  });
  add('show cdp neighbors', 'Afficher les voisins CDP', ['show', 'cdp', 'neighbors'], (ctx) => {
    ctx.showLines(showCdpNeighbors(ctx.state, ctx.state.devices[ctx.deviceId]));
  });
  add('show history', 'Afficher l’historique des commandes', ['show', 'history'], (ctx) => {
    ctx.showLines(showHistory(ctx.session));
  });

  if (mode === 'priv') {
    const clearSticky = (ctx: RunContext) => {
      let targetName: string | null = null;
      if (ctx.args.iface) {
        targetName = normalizeInterfaceName(ctx.args.iface, ctx.device);
        if (!targetName) {
          ctx.fail(`% Interface introuvable. Essayez : ${ctx.device.interfaces.map((iface) => iface.name).join(', ')}.`);
          return;
        }
      }
      ctx.mutateDevice((draft) => {
        for (const iface of draft.interfaces) {
          if (targetName && iface.name !== targetName) continue;
          if (iface.portSecurity) {
            iface.portSecurity.macs = [];
            iface.portSecurity.violations = 0;
          }
        }
      });
    };
    add('clear port-security sticky [interface <interface>]', 'Effacer les adresses MAC sticky', ['clear', 'port-security', 'sticky'], clearSticky, false);
    add('clear port-security sticky interface <interface>', 'Effacer les adresses MAC sticky d’un port', ['clear', 'port-security', 'sticky', 'interface', { arg: 'iface', name: 'iface' }], clearSticky, false);
    add('write memory', 'Enregistrer la configuration en cours', ['write', 'memory'], saveConfig, false);
    add('write memory', 'Enregistrer la configuration en cours', ['write'], saveConfig, false);
    add('copy running-config startup-config', 'Enregistrer la configuration en cours', ['copy', 'running-config', 'startup-config'], saveConfig, false);
    add('erase startup-config', 'Effacer la configuration enregistrée', ['erase', 'startup-config'], (ctx) => {
      ctx.mutateDevice((draft) => {
        draft.startupConfig = undefined;
      });
      ctx.showLines([{ text: 'Erasing the nvram filesystem will remove all configuration files! [OK]', tone: 'ok' }]);
    }, false);
    add('write erase', 'Effacer la configuration enregistrée', ['write', 'erase'], (ctx) => {
      ctx.mutateDevice((draft) => {
        draft.startupConfig = undefined;
      });
      ctx.showLines([{ text: 'Erasing the nvram filesystem will remove all configuration files! [OK]', tone: 'ok' }]);
    }, false);
  }

  const policies = device.kind === 'switch' ? 'show vlan / interfaces trunk / port-security' : 'show ip route / interfaces';
  add('help', `Afficher l’aide (ex. ${policies})`, ['help'], (ctx) => {
    ctx.showLines(helpLinesForDefs(buildModeDefs(mode, ctx.device, ctx.session)));
  }, false);

  return defs;
}

function buildConfigDefs(device: Device): CommandDef[] {
  const defs: CommandDef[] = [];
  const add = (usage: string, desc: string, pattern: PatternToken[], run: CommandDef['run']) => {
    defs.push({ usage, desc, pattern, run });
  };

  add('hostname <nom>', 'Renommer le périphérique', ['hostname', { arg: 'word', name: 'hostname' }], (ctx) => {
    const next = ctx.args.hostname;
    if (!next) {
      ctx.fail('% Syntaxe : hostname <nom>.');
      return;
    }
    ctx.mutateDevice((draft) => {
      draft.hostname = next;
    });
  });

  add('vlan <id>', 'Créer un VLAN et entrer dans sa configuration', ['vlan', { arg: 'int', name: 'vlan' }], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail("% Ce périphérique n'est pas un commutateur : il ne crée pas de VLAN.");
      return;
    }
    const vlanId = Number(ctx.args.vlan);
    if (vlanId < 1 || vlanId > 4094) {
      ctx.fail('% Identifiant de VLAN invalide (1 à 4094).');
      return;
    }
    ctx.mutateDevice((draft) => {
      const vlans = draft.vlans ?? getVlans(draft);
      if (!vlans.some((vlan) => vlan.id === vlanId)) {
        vlans.push({ id: vlanId, name: `VLAN${String(vlanId).padStart(4, '0')}` });
      }
      draft.vlans = vlans;
    });
    ctx.setMode('vlan', String(vlanId));
  });

  add('no vlan <id>', 'Supprimer un VLAN', ['no', 'vlan', { arg: 'int', name: 'vlan' }], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail("% Ce périphérique n'est pas un commutateur : il ne gère pas de VLAN.");
      return;
    }
    const vlanId = Number(ctx.args.vlan);
    if (vlanId === 1) {
      ctx.fail('% Le VLAN 1 par défaut ne peut pas être supprimé.');
      return;
    }
    if (!getVlans(ctx.device).some((vlan) => vlan.id === vlanId)) {
      ctx.fail(`% Le VLAN ${vlanId} n'existe pas.`);
      return;
    }
    ctx.mutateDevice((draft) => {
      draft.vlans = getVlans(draft).filter((vlan) => vlan.id !== vlanId);
      for (const iface of draft.interfaces) {
        if ((iface.accessVlan ?? 1) === vlanId) iface.accessVlan = 1;
        if (iface.trunkAllowed && iface.trunkAllowed.includes(vlanId)) {
          iface.trunkAllowed = iface.trunkAllowed.filter((id) => id !== vlanId);
        }
      }
    });
  });

  add('interface <interface>', 'Configurer une interface', ['interface', { arg: 'iface', name: 'iface' }], (ctx) => {
    const actualName = normalizeInterfaceName(ctx.args.iface, ctx.device);
    if (!actualName) {
      ctx.fail(`% Interface introuvable. Interfaces disponibles : ${ctx.device.interfaces.map((iface) => iface.name).join(', ')}.`);
      return;
    }
    ctx.setMode('interface', actualName);
  });

  add('interface range <plage>', 'Configurer plusieurs interfaces (ex. fa0/1-3)', ['interface', 'range', { arg: 'text', name: 'spec' }], (ctx) => {
    const names = expandInterfaceRange(ctx.args.spec, ctx.device);
    if (!names || names.length === 0) {
      ctx.fail(`% Plage d'interfaces invalide. Exemples : interface range fa0/1-3, fa0/1 - 2, fa0/1,fa0/2.`);
      return;
    }
    ctx.setMode('if-range', names.join(','));
  });

  add('ip route <réseau> <masque> <passerelle>', 'Ajouter une route statique', ['ip', 'route', { arg: 'text', name: 'spec' }], (ctx) => {
    if (ctx.device.kind !== 'router') {
      ctx.fail("% Seul un routeur peut recevoir des routes IP.");
      return;
    }
    const spec = parseRouteSpec(ctx.args.spec, true);
    if ('error' in spec) {
      ctx.fail(`% ${spec.error}`);
      return;
    }
    ctx.mutateDevice((draft) => {
      const routes = draft.routes ?? [];
      const existing = routes.findIndex((route) => route.network === spec.network && route.mask === spec.mask);
      const entry = { network: spec.network, mask: spec.mask, nextHop: spec.nextHop! };
      if (existing >= 0) routes[existing] = entry;
      else routes.push(entry);
      draft.routes = routes;
    });
  });

  add('no ip route <réseau> <masque>', 'Supprimer une route statique', ['no', 'ip', 'route', { arg: 'text', name: 'spec' }], (ctx) => {
    if (ctx.device.kind !== 'router') {
      ctx.fail("% Ce périphérique n'est pas un routeur.");
      return;
    }
    const spec = parseRouteSpec(ctx.args.spec, false);
    if ('error' in spec) {
      ctx.fail(`% ${spec.error}`);
      return;
    }
    ctx.mutateDevice((draft) => {
      draft.routes = (draft.routes ?? []).filter((route) => !(route.network === spec.network && route.mask === spec.mask));
    });
  });

  add('ip default-gateway <ip>', 'Définir la passerelle de gestion d’un commutateur', ['ip', 'default-gateway', { arg: 'word', name: 'ip' }], (ctx) => {
    const value = ipToInt(ctx.args.ip);
    if (value === null) {
      ctx.fail(`% Adresse IP invalide : ${ctx.args.ip}.`);
      return;
    }
    ctx.mutateDevice((draft) => {
      draft.defaultGateway = intToIp(value);
    });
  });

  add('no ip default-gateway', 'Supprimer la passerelle de gestion', ['no', 'ip', 'default-gateway'], (ctx) => {
    ctx.mutateDevice((draft) => {
      draft.defaultGateway = undefined;
    });
  });

  add('ip domain-name <nom>', 'Définir le nom de domaine', ['ip', 'domain-name', { arg: 'word', name: 'domain' }], (ctx) => {
    ctx.mutateDevice((draft) => {
      draft.domainName = ctx.args.domain;
    });
  });

  add('enable secret <mot-de-passe>', 'Définir le mot de passe du mode privilégié', ['enable', 'secret', { arg: 'word', name: 'secret' }], (ctx) => {
    ctx.mutateDevice((draft) => {
      draft.enableSecret = ctx.args.secret;
    });
  });

  add('enable password <mot-de-passe>', 'Définir un mot de passe du mode privilégié', ['enable', 'password', { arg: 'word', name: 'secret' }], (ctx) => {
    ctx.mutateDevice((draft) => {
      draft.enableSecret = ctx.args.secret;
    });
  });

  add('no enable secret', 'Supprimer le mot de passe du mode privilégié', ['no', 'enable', 'secret'], (ctx) => {
    ctx.mutateDevice((draft) => {
      draft.enableSecret = undefined;
    });
  });

  add('service password-encryption', 'Chiffrer les mots de passe en clair', ['service', 'password-encryption'], (ctx) => {
    ctx.mutateDevice((draft) => {
      draft.passwordEncryption = true;
    });
  });

  add('no service password-encryption', 'Désactiver le chiffrement des mots de passe', ['no', 'service', 'password-encryption'], (ctx) => {
    ctx.mutateDevice((draft) => {
      draft.passwordEncryption = false;
    });
  });

  add('banner motd <texte>', 'Définir le message d’accueil (ex. banner motd #Accès réservé#)', ['banner', 'motd', { arg: 'text', name: 'text' }], (ctx) => {
    let text = ctx.args.text.trim();
    if (text.length >= 2) {
      const first = text[0];
      const last = text[text.length - 1];
      if (first === last && !/[a-z0-9]/i.test(first)) text = text.slice(1, -1).trim();
    }
    if (!text) {
      ctx.fail('% Le message du banner est vide.');
      return;
    }
    ctx.mutateDevice((draft) => {
      draft.banner = text;
    });
  });

  add('username <nom> secret <mot-de-passe>', 'Créer un compte local avec secret', ['username', { arg: 'word', name: 'user' }, 'secret', { arg: 'word', name: 'secret' }], (ctx) => {
    ctx.mutateDevice((draft) => {
      const users = draft.users ?? [];
      const existing = users.find((user) => user.name.toLowerCase() === ctx.args.user.toLowerCase());
      if (existing) existing.secret = ctx.args.secret;
      else users.push({ name: ctx.args.user, secret: ctx.args.secret });
      draft.users = users;
    });
  });

  add('username <nom> password <mot-de-passe>', 'Créer un compte local avec mot de passe', ['username', { arg: 'word', name: 'user' }, 'password', { arg: 'word', name: 'secret' }], (ctx) => {
    ctx.mutateDevice((draft) => {
      const users = draft.users ?? [];
      const existing = users.find((user) => user.name.toLowerCase() === ctx.args.user.toLowerCase());
      if (existing) existing.secret = ctx.args.secret;
      else users.push({ name: ctx.args.user, secret: ctx.args.secret });
      draft.users = users;
    });
  });

  add('no username <nom>', 'Supprimer un compte local', ['no', 'username', { arg: 'word', name: 'user' }], (ctx) => {
    ctx.mutateDevice((draft) => {
      draft.users = (draft.users ?? []).filter((user) => user.name.toLowerCase() !== ctx.args.user.toLowerCase());
    });
  });

  const enterAcl = (type: 'standard' | 'extended'): CommandDef['run'] => (ctx) => {
    const name = ctx.args.name;
    ctx.mutateDevice((draft) => {
      const acls = draft.accessLists ?? [];
      if (!acls.some((acl) => acl.name.toLowerCase() === name.toLowerCase())) {
        acls.push({ name, type, entries: [] });
      }
      draft.accessLists = acls;
    });
    ctx.setMode('acl', `${type === 'extended' ? 'ext' : 'std'}:${name}`);
  };

  add('ip access-list standard <nom>', 'Créer ou modifier une ACL standard nommée', ['ip', 'access-list', 'standard', { arg: 'word', name: 'name' }], enterAcl('standard'));
  add('ip access-list extended <nom>', 'Créer ou modifier une ACL étendue nommée', ['ip', 'access-list', 'extended', { arg: 'word', name: 'name' }], enterAcl('extended'));

  const removeAcl: CommandDef['run'] = (ctx) => {
    const name = ctx.args.name;
    ctx.mutateDevice((draft) => {
      draft.accessLists = (draft.accessLists ?? []).filter((acl) => acl.name.toLowerCase() !== name.toLowerCase());
      for (const iface of draft.interfaces) {
        if (iface.aclIn?.toLowerCase() === name.toLowerCase()) iface.aclIn = undefined;
        if (iface.aclOut?.toLowerCase() === name.toLowerCase()) iface.aclOut = undefined;
      }
    });
  };

  add('no ip access-list standard <nom>', 'Supprimer une ACL standard', ['no', 'ip', 'access-list', 'standard', { arg: 'word', name: 'name' }], removeAcl);
  add('no ip access-list extended <nom>', 'Supprimer une ACL étendue', ['no', 'ip', 'access-list', 'extended', { arg: 'word', name: 'name' }], removeAcl);

  const addNumberedAcl = (action: 'permit' | 'deny'): CommandDef['run'] => (ctx) => {
    const number = Number(ctx.args.number);
    const type = (number >= 1 && number <= 99) || (number >= 1300 && number <= 1999) ? 'standard' : 'extended';
    const name = String(number);
    const rest = ctx.args.rule.trim().split(/\s+/).filter(Boolean);
    ctx.mutateDevice((draft) => {
      const acls = draft.accessLists ?? [];
      let acl = acls.find((item) => item.name === name);
      if (!acl) {
        acl = { name, type, entries: [] };
        acls.push(acl);
      }
      const entry = parseAclEntry(type, action, rest, nextSeq(acl));
      if ('error' in entry) {
        ctx.fail(`% ${entry.error}`);
        return;
      }
      acl.entries.push(entry);
      draft.accessLists = acls;
    });
  };

  add('access-list <numéro> permit <règle>', 'Ajouter une entrée permit à une ACL numérotée', ['access-list', { arg: 'int', name: 'number' }, 'permit', { arg: 'text', name: 'rule' }], addNumberedAcl('permit'));
  add('access-list <numéro> deny <règle>', 'Ajouter une entrée deny à une ACL numérotée', ['access-list', { arg: 'int', name: 'number' }, 'deny', { arg: 'text', name: 'rule' }], addNumberedAcl('deny'));

  add('line console 0', 'Configurer la ligne console', ['line', 'console', { arg: 'int', name: 'line' }], (ctx) => {
    ctx.setMode('line', 'console');
  });
  add('line vty 0 15', 'Configurer les lignes VTY (SSH/Telnet)', ['line', 'vty', { arg: 'int', name: 'start' }, { arg: 'int', name: 'end' }], (ctx) => {
    ctx.setMode('line', 'vty');
  });

  add('do <commande>', 'Lancer une commande privilégiée sans changer de mode', ['do', { arg: 'text', name: 'command' }], (ctx) => {
    runDo(ctx, device);
  });

  add('help', 'Afficher l’aide du mode configuration', ['help'], (ctx) => {
    ctx.showLines(helpLinesForDefs(buildModeDefs('config', ctx.device, ctx.session)));
  });

  return defs;
}

function buildInterfaceDefs(): CommandDef[] {
  const defs: CommandDef[] = [];
  const add = (usage: string, desc: string, pattern: PatternToken[], run: CommandDef['run']) => {
    defs.push({ usage, desc, pattern, run });
  };

  const hostMac = (ctx: RunContext, iface: InterfaceConfig): string | null => {
    const peer = getLinkedPeer(ctx.state, ctx.device, iface);
    if (!peer) return null;
    if (isHost(peer.device)) return macFor(peer.device.id);
    return null;
  };

  add('description <texte>', 'Décrire le port ou l’interface', ['description', { arg: 'text', name: 'text' }], (ctx) => {
    const text = ctx.args.text.trim();
    ctx.mutateIfaces((iface) => {
      iface.description = text;
    });
  });

  add('no description', 'Supprimer la description', ['no', 'description'], (ctx) => {
    ctx.mutateIfaces((iface) => {
      iface.description = undefined;
    });
  });

  add('shutdown', 'Désactiver administrativement l’interface', ['shutdown'], (ctx) => {
    ctx.mutateIfaces((iface) => {
      iface.shutdown = true;
    });
  });

  add('no shutdown', 'Activer l’interface et effacer un err-disable', ['no', 'shutdown'], (ctx) => {
    ctx.mutateIfaces((iface, draftDevice) => {
      iface.shutdown = false;
      iface.errDisabled = false;
      const ps = iface.portSecurity;
      if (ps?.enabled && ps.sticky && ps.macs.length === 0) {
        const peer = getLinkedPeer(ctx.state, ctx.device, iface);
        if (peer && isHost(peer.device)) {
          ps.macs = [macFor(peer.device.id)];
        } else {
          void draftDevice;
        }
      }
    });
  });

  const switchMode = (chosen: 'access' | 'trunk' | 'dynamic'): CommandDef['run'] => (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.mode = chosen;
      if (chosen === 'trunk' && iface.trunkAllowed === undefined) iface.trunkAllowed = null;
      if (chosen !== 'trunk' && iface.accessVlan === undefined) iface.accessVlan = 1;
    });
  };

  add('switchport mode access', 'Configurer le port en mode access', ['switchport', 'mode', 'access'], switchMode('access'));
  add('switchport mode trunk', 'Configurer le port en mode trunk 802.1Q', ['switchport', 'mode', 'trunk'], switchMode('trunk'));
  add('switchport mode dynamic', 'Configurer le port en mode dynamique', ['switchport', 'mode', 'dynamic'], switchMode('dynamic'));
  add('switchport mode dynamic auto|desirable', 'Configurer le port en mode dynamique', ['switchport', 'mode', 'dynamic', { arg: 'word', name: 'mode' }], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    const mode = ctx.args.mode.toLowerCase();
    if (!'auto'.startsWith(mode) && !'desirable'.startsWith(mode)) {
      ctx.fail('% Syntaxe : switchport mode dynamic auto | desirable.');
      return;
    }
    switchMode('dynamic')(ctx);
  });

  add('switchport access vlan <id>', 'Affecter le port access à un VLAN', ['switchport', 'access', 'vlan', { arg: 'int', name: 'vlan' }], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    const vlanId = Number(ctx.args.vlan);
    if (vlanId < 1 || vlanId > 4094) {
      ctx.fail('% Identifiant de VLAN invalide (1 à 4094).');
      return;
    }
    if (!getVlans(ctx.device).some((vlan) => vlan.id === vlanId)) {
      ctx.fail(`% Le VLAN ${vlanId} n'existe pas. Créez-le d'abord : vlan ${vlanId}.`);
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.accessVlan = vlanId;
    });
  });

  add('no switchport access vlan', 'Remettre le port access dans le VLAN 1', ['no', 'switchport', 'access', 'vlan'], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.accessVlan = 1;
    });
  });

  add('switchport trunk allowed vlan <liste>', 'Définir les VLAN autorisés sur le trunk (all, none, add, remove)', ['switchport', 'trunk', 'allowed', 'vlan', { arg: 'text', name: 'expression' }], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    const expression = ctx.args.expression.trim().toLowerCase();
    let nextAllowed: number[] | null;
    if (expression === 'all') {
      nextAllowed = null;
    } else if (expression === 'none') {
      nextAllowed = [];
    } else if (expression.startsWith('add ') || expression.startsWith('remove ')) {
      const isAdd = expression.startsWith('add ');
      const list = parseVlanList(expression.slice(isAdd ? 4 : 7));
      if (!list) {
        ctx.fail('% Liste de VLAN invalide. Exemple : switchport trunk allowed vlan add 20.');
        return;
      }
      const existing = ctx.device.interfaces
        .filter((iface) => ctx.ifaceNames.includes(iface.name))
        .flatMap((iface) => (iface.trunkAllowed == null ? Array.from({ length: 4094 }, (_, index) => index + 1) : iface.trunkAllowed));
      if (isAdd) {
        nextAllowed = [...new Set([...existing, ...list])].sort((a, b) => a - b);
      } else {
        const toRemove = new Set(list);
        nextAllowed = [...new Set(existing)].filter((id) => !toRemove.has(id));
      }
    } else {
      const list = parseVlanList(expression);
      if (!list) {
        ctx.fail('% Liste de VLAN invalide. Exemple : switchport trunk allowed vlan 10,20.');
        return;
      }
      nextAllowed = list;
    }
    ctx.mutateIfaces((iface) => {
      iface.trunkAllowed = nextAllowed;
    });
  });

  add('no switchport trunk allowed vlan', 'Autoriser tous les VLAN sur le trunk', ['no', 'switchport', 'trunk', 'allowed', 'vlan'], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.trunkAllowed = null;
    });
  });

  add('switchport trunk native vlan <id>', 'Définir le VLAN natif du trunk', ['switchport', 'trunk', 'native', 'vlan', { arg: 'int', name: 'vlan' }], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    const vlanId = Number(ctx.args.vlan);
    if (vlanId < 1 || vlanId > 4094) {
      ctx.fail('% Identifiant de VLAN invalide (1 à 4094).');
      return;
    }
    if (!getVlans(ctx.device).some((vlan) => vlan.id === vlanId)) {
      ctx.fail(`% Le VLAN ${vlanId} n'existe pas. Créez-le d'abord : vlan ${vlanId}.`);
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.nativeVlan = vlanId;
    });
  });

  add('no switchport trunk native vlan', 'Remettre le VLAN natif à 1', ['no', 'switchport', 'trunk', 'native', 'vlan'], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.nativeVlan = 1;
    });
  });

  add('switchport port-security', 'Activer le port-security sur un port access', ['switchport', 'port-security'], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    const target = ctx.device.interfaces.find((iface) => ctx.ifaceNames.includes(iface.name));
    if (target && target.mode !== 'access' && target.mode !== 'trunk') {
      ctx.fail(`% Command rejected: ${target.name} is not an access port. Configurez d'abord switchport mode access.`);
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.portSecurity = iface.portSecurity ?? {
        enabled: true,
        max: 1,
        violation: 'shutdown',
        sticky: false,
        macs: [],
        violations: 0,
      };
      iface.portSecurity.enabled = true;
    });
  });

  add('no switchport port-security', 'Désactiver le port-security et effacer sa configuration', ['no', 'switchport', 'port-security'], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.portSecurity = undefined;
    });
  });

  add('switchport port-security maximum <n>', 'Définir le nombre maximal d’adresses MAC', ['switchport', 'port-security', 'maximum', { arg: 'int', name: 'max' }], (ctx) => {
    const target = ctx.device.interfaces.find((iface) => ctx.ifaceNames.includes(iface.name));
    if (!target?.portSecurity?.enabled) {
      ctx.fail('% Command rejected: activez d’abord switchport port-security sur ce port.');
      return;
    }
    const max = Number(ctx.args.max);
    if (max < 1 || max > 3072) {
      ctx.fail('% Nombre maximal invalide (1 à 3072).');
      return;
    }
    ctx.mutateIfaces((iface) => {
      if (iface.portSecurity) iface.portSecurity.max = max;
    });
  });

  add('switchport port-security violation <mode>', 'Définir l’action en cas de violation (protect, restrict, shutdown)', ['switchport', 'port-security', 'violation', { arg: 'word', name: 'mode' }], (ctx) => {
    const target = ctx.device.interfaces.find((iface) => ctx.ifaceNames.includes(iface.name));
    if (!target?.portSecurity?.enabled) {
      ctx.fail('% Command rejected: activez d’abord switchport port-security sur ce port.');
      return;
    }
    const value = ctx.args.mode.toLowerCase();
    const chosen = (['protect', 'restrict', 'shutdown'] as const).find((item) => item.startsWith(value));
    if (!chosen) {
      ctx.fail('% Mode de violation invalide. Exemples : protect, restrict, shutdown.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      if (iface.portSecurity) iface.portSecurity.violation = chosen;
    });
  });

  add('switchport port-security mac-address sticky', 'Apprendre automatiquement l’adresse MAC du poste', ['switchport', 'port-security', 'mac-address', 'sticky'], (ctx) => {
    const target = ctx.device.interfaces.find((iface) => ctx.ifaceNames.includes(iface.name));
    if (!target?.portSecurity?.enabled) {
      ctx.fail('% Command rejected: activez d’abord switchport port-security sur ce port.');
      return;
    }
    const learned = hostMac(ctx, target);
    ctx.mutateIfaces((iface) => {
      if (!iface.portSecurity) return;
      iface.portSecurity.sticky = true;
      if (learned && iface.portSecurity.macs.length === 0) iface.portSecurity.macs = [learned];
    });
  });

  add('no switchport port-security mac-address sticky', 'Désactiver l’apprentissage sticky', ['no', 'switchport', 'port-security', 'mac-address', 'sticky'], (ctx) => {
    ctx.mutateIfaces((iface) => {
      if (!iface.portSecurity) return;
      iface.portSecurity.sticky = false;
      iface.portSecurity.macs = [];
    });
  });

  add('spanning-tree portfast', 'Activer PortFast sur un port access', ['spanning-tree', 'portfast'], (ctx) => {
    if (ctx.device.kind !== 'switch') {
      ctx.fail('% Commande réservée aux ports de commutateur.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.portfast = true;
    });
  });

  add('no spanning-tree portfast', 'Désactiver PortFast', ['no', 'spanning-tree', 'portfast'], (ctx) => {
    ctx.mutateIfaces((iface) => {
      iface.portfast = false;
    });
  });

  add('duplex <auto|full|half>', 'Définir le mode duplex', ['duplex', { arg: 'word', name: 'duplex' }], (ctx) => {
    const value = ctx.args.duplex.toLowerCase();
    const chosen = (['auto', 'full', 'half'] as const).find((item) => item.startsWith(value));
    if (!chosen) {
      ctx.fail('% Syntaxe : duplex auto | full | half.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.duplex = chosen;
    });
  });

  add('speed <auto|10|100|1000>', 'Définir la vitesse du port', ['speed', { arg: 'word', name: 'speed' }], (ctx) => {
    const value = ctx.args.speed.toLowerCase();
    const chosen = (['auto', '10', '100', '1000'] as const).find((item) => item === value);
    if (!chosen) {
      ctx.fail('% Syntaxe : speed auto | 10 | 100 | 1000.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.speed = chosen;
    });
  });

  add('ip address <ip> <masque>', 'Adresser une interface de routeur', ['ip', 'address', { arg: 'word', name: 'ip' }, { arg: 'word', name: 'mask' }], (ctx) => {
    if (ctx.device.kind !== 'router') {
      ctx.fail("% Un commutateur de niveau 2 ne configure pas d'adresse IP sur ses ports.");
      return;
    }
    const ipValue = ipToInt(ctx.args.ip);
    const mask = normalizeMaskArg(ctx.args.mask);
    if (ipValue === null || !mask) {
      ctx.fail('% Adresse IP ou masque invalide. Exemple : ip address 192.168.1.1 255.255.255.0.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      iface.ip = intToIp(ipValue);
      iface.mask = mask;
    });
  });

  add('no ip address', 'Retirer l’adresse IP d’une interface', ['no', 'ip', 'address'], (ctx) => {
    ctx.mutateIfaces((iface) => {
      iface.ip = undefined;
      iface.mask = undefined;
    });
  });

  const applyAcl = (direction: 'in' | 'out'): CommandDef['run'] => (ctx) => {
    if (ctx.device.kind !== 'router') {
      ctx.fail('% ip access-group s’applique sur une interface de routeur dans ce simulateur.');
      return;
    }
    const acl = findAccessList(ctx.device, ctx.args.name);
    if (!acl) {
      ctx.fail(`% ACL ${ctx.args.name} introuvable. Créez-la d'abord : ip access-list standard|extended ${ctx.args.name}.`);
      return;
    }
    ctx.mutateIfaces((iface) => {
      if (direction === 'in') iface.aclIn = acl.name;
      else iface.aclOut = acl.name;
    });
  };

  add('ip access-group <nom> in', 'Appliquer une ACL en entrée', ['ip', 'access-group', { arg: 'word', name: 'name' }, 'in'], applyAcl('in'));
  add('ip access-group <nom> out', 'Appliquer une ACL en sortie', ['ip', 'access-group', { arg: 'word', name: 'name' }, 'out'], applyAcl('out'));

  const removeAclBinding = (direction: 'in' | 'out'): CommandDef['run'] => (ctx) => {
    if (ctx.device.kind !== 'router') {
      ctx.fail('% ip access-group s’applique sur une interface de routeur dans ce simulateur.');
      return;
    }
    ctx.mutateIfaces((iface) => {
      if (direction === 'in') iface.aclIn = undefined;
      else iface.aclOut = undefined;
    });
  };

  add('no ip access-group <nom> in', 'Retirer l’ACL appliquée en entrée', ['no', 'ip', 'access-group', { arg: 'word', name: 'name' }, 'in'], removeAclBinding('in'));
  add('no ip access-group <nom> out', 'Retirer l’ACL appliquée en sortie', ['no', 'ip', 'access-group', { arg: 'word', name: 'name' }, 'out'], removeAclBinding('out'));

  add('ip route ...', 'Les routes se configurent en mode configuration globale', ['ip', 'route', { arg: 'text', name: 'spec' }], (ctx) => {
    ctx.fail("% Tapez 'exit' puis configurez la route en mode configuration globale : ip route ...");
  });

  add('interface <interface>', 'Passer directement à une autre interface', ['interface', { arg: 'iface', name: 'iface' }], (ctx) => {
    const actualName = normalizeInterfaceName(ctx.args.iface, ctx.device);
    if (!actualName) {
      ctx.fail(`% Interface introuvable. Interfaces disponibles : ${ctx.device.interfaces.map((iface) => iface.name).join(', ')}.`);
      return;
    }
    ctx.setMode('interface', actualName);
  });

  add('interface range <plage>', 'Configurer plusieurs interfaces (ex. fa0/1-3)', ['interface', 'range', { arg: 'text', name: 'spec' }], (ctx) => {
    const names = expandInterfaceRange(ctx.args.spec, ctx.device);
    if (!names || names.length === 0) {
      ctx.fail(`% Plage d'interfaces invalide. Exemples : interface range fa0/1-3, fa0/1 - 2, fa0/1,fa0/2.`);
      return;
    }
    ctx.setMode('if-range', names.join(','));
  });

  add('do <commande>', 'Lancer une commande privilégiée sans changer de mode', ['do', { arg: 'text', name: 'command' }], (ctx) => {
    runDo(ctx, ctx.device);
  });

  add('help', 'Afficher l’aide du mode interface', ['help'], (ctx) => {
    ctx.showLines(helpLinesForDefs(buildModeDefs(ctx.session.mode, ctx.device, ctx.session)));
  });

  return defs;
}

function buildVlanDefs(): CommandDef[] {
  const defs: CommandDef[] = [];
  const add = (usage: string, desc: string, pattern: PatternToken[], run: CommandDef['run']) => {
    defs.push({ usage, desc, pattern, run });
  };

  add('name <nom>', 'Nommer le VLAN', ['name', { arg: 'text', name: 'name' }], (ctx) => {
    const vlanId = Number(ctx.session.ctx);
    const name = ctx.args.name.trim();
    if (!name) {
      ctx.fail('% Syntaxe : name <nom du VLAN>.');
      return;
    }
    ctx.mutateDevice((draft) => {
      const allVlans = draft.vlans ?? getVlans(draft);
      if (!allVlans.some((vlan) => vlan.id === vlanId)) {
        allVlans.push({ id: vlanId, name: `VLAN${String(vlanId).padStart(4, '0')}` });
      }
      const target = allVlans.find((vlan) => vlan.id === vlanId)!;
      target.name = name;
      draft.vlans = allVlans;
    });
  });

  add('no name', 'Remettre le nom par défaut du VLAN', ['no', 'name'], (ctx) => {
    const vlanId = Number(ctx.session.ctx);
    ctx.mutateDevice((draft) => {
      const target = (draft.vlans ?? []).find((vlan) => vlan.id === vlanId);
      if (target) target.name = `VLAN${String(vlanId).padStart(4, '0')}`;
    });
  });

  add('help', 'Afficher l’aide du mode VLAN', ['help'], (ctx) => {
    ctx.showLines(helpLinesForDefs(buildModeDefs('vlan', ctx.device, ctx.session)));
  });

  return defs;
}

function buildAclDefs(): CommandDef[] {
  const defs: CommandDef[] = [];
  const add = (usage: string, desc: string, pattern: PatternToken[], run: CommandDef['run']) => {
    defs.push({ usage, desc, pattern, run });
  };

  const addEntry = (action: 'permit' | 'deny'): CommandDef['run'] => (ctx) => {
    const [kind, ...nameParts] = (ctx.session.ctx ?? 'std:').split(':');
    const name = nameParts.join(':');
    const type = kind === 'ext' ? 'extended' : 'standard';
    const tokens = ctx.args.rule.trim().split(/\s+/).filter(Boolean);
    ctx.mutateDevice((draft) => {
      const acls = draft.accessLists ?? [];
      const acl = acls.find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (!acl) {
        ctx.fail(`% ACL ${name} introuvable.`);
        return;
      }
      const entry = parseAclEntry(type, action, tokens, nextSeq(acl));
      if ('error' in entry) {
        ctx.fail(`% ${entry.error}`);
        return;
      }
      acl.entries.push(entry);
      draft.accessLists = acls;
    });
  };

  add('permit <règle>', 'Ajouter une règle permit (ex. permit ip any any)', ['permit', { arg: 'text', name: 'rule' }], addEntry('permit'));
  add('deny <règle>', 'Ajouter une règle deny (ex. deny host 192.168.1.10)', ['deny', { arg: 'text', name: 'rule' }], addEntry('deny'));

  add('no <numéro>', 'Supprimer une entrée par son numéro', ['no', { arg: 'int', name: 'seq' }], (ctx) => {
    const [kind, ...nameParts] = (ctx.session.ctx ?? 'std:').split(':');
    const name = nameParts.join(':');
    const seq = Number(ctx.args.seq);
    let found = false;
    ctx.mutateDevice((draft) => {
      const acl = (draft.accessLists ?? []).find((item) => item.name.toLowerCase() === name.toLowerCase());
      if (!acl) return;
      const before = acl.entries.length;
      acl.entries = acl.entries.filter((entry) => entry.seq !== seq);
      found = acl.entries.length !== before;
      void kind;
    });
    if (!found) ctx.fail(`% Aucune entrée ${seq} dans l'ACL ${name}.`);
  });

  add('do <commande>', 'Lancer une commande privilégiée sans changer de mode', ['do', { arg: 'text', name: 'command' }], (ctx) => {
    runDo(ctx, ctx.device);
  });

  add('help', 'Afficher l’aide du mode ACL', ['help'], (ctx) => {
    ctx.showLines(helpLinesForDefs(buildModeDefs('acl', ctx.device, ctx.session)));
  });

  return defs;
}

function buildLineDefs(): CommandDef[] {
  const defs: CommandDef[] = [];
  const add = (usage: string, desc: string, pattern: PatternToken[], run: CommandDef['run']) => {
    defs.push({ usage, desc, pattern, run });
  };

  const updateLine = (ctx: RunContext, mutator: (line: { password?: string; login?: boolean }) => void) => {
    const which = ctx.session.ctx === 'vty' ? 'vty' : 'console';
    ctx.mutateDevice((draft) => {
      const current = (which === 'vty' ? draft.vty : draft.console) ?? {};
      const next = { ...current };
      mutator(next);
      if (which === 'vty') draft.vty = next;
      else draft.console = next;
    });
  };

  add('password <mot-de-passe>', 'Définir le mot de passe de la ligne', ['password', { arg: 'word', name: 'password' }], (ctx) => {
    updateLine(ctx, (line) => {
      line.password = ctx.args.password;
    });
  });

  add('login', 'Exiger une authentification sur la ligne', ['login'], (ctx) => {
    updateLine(ctx, (line) => {
      line.login = true;
    });
  });

  add('no login', 'Désactiver l’authentification sur la ligne', ['no', 'login'], (ctx) => {
    updateLine(ctx, (line) => {
      line.login = false;
    });
  });

  add('help', 'Afficher l’aide du mode ligne', ['help'], (ctx) => {
    ctx.showLines(helpLinesForDefs(buildModeDefs('line', ctx.device, ctx.session)));
  });

  return defs;
}

function buildModeDefs(mode: CliMode, device: Device, _session: CliSession): CommandDef[] {
  if (mode === 'user' || mode === 'priv') return buildExecDefs(mode, device);
  const defs: CommandDef[] =
    mode === 'config'
      ? buildConfigDefs(device)
      : mode === 'vlan'
        ? buildVlanDefs()
        : mode === 'acl'
          ? buildAclDefs()
          : mode === 'line'
            ? buildLineDefs()
            : buildInterfaceDefs();

  const common: CommandDef[] = [];
  if (mode === 'if-range') {
    common.push({
      usage: 'exit',
      desc: 'Revenir en mode configuration globale',
      pattern: ['exit'],
      run: (ctx) => ctx.setMode('config', undefined),
    });
  } else if (mode === 'config') {
    common.push({
      usage: 'exit',
      desc: 'Revenir en mode privilégié',
      pattern: ['exit'],
      run: (ctx) => ctx.setMode('priv', undefined),
    });
  } else {
    common.push({
      usage: 'exit',
      desc: 'Revenir au mode précédent',
      pattern: ['exit'],
      run: (ctx) => ctx.setMode('config', undefined),
    });
  }
  if (mode !== 'config') {
    common.push({
      usage: 'end',
      desc: 'Revenir directement en mode privilégié',
      pattern: ['end'],
      run: (ctx) => ctx.setMode('priv', undefined),
    });
  }
  // « end » reste accepté en configuration globale (retour au mode privilégié).
  if (mode === 'config') {
    common.push({
      usage: 'end',
      desc: 'Revenir directement en mode privilégié',
      pattern: ['end'],
      run: (ctx) => ctx.setMode('priv', undefined),
    });
  }
  return [...defs, ...common];
}

function runDo(ctx: RunContext, device: Device): void {
  const command = ctx.args.command.trim();
  if (!command) {
    ctx.fail('% Syntaxe : do <commande privilégiée>.');
    return;
  }
  const rawTokens = command.split(/\s+/);
  const tokens = rawTokens.map((token) => token.toLowerCase());
  const defs = buildExecDefs('priv', device).filter((def) => def.doAllowed);
  const match = findMatch(defs, tokens, rawTokens, device);
  if (match.kind === 'match') {
    const args = { ...ctx.args, ...match.args };
    match.def.run({
      ...ctx,
      raw: command,
      args,
      ifaceNames: ctx.ifaceNames,
      setMode: () => undefined,
      mutateDevice: ctx.mutateDevice,
      mutateIfaces: ctx.mutateIfaces,
    });
    return;
  }
  if (match.kind === 'ambiguous') ctx.fail(`% Ambiguous command: "${match.token}"`);
  else if (match.kind === 'incomplete') ctx.fail('% Incomplete command.');
  else ctx.fail("% Invalid input detected at '^' marker.");
}

/* -------------------------------------------------------------------------- */
/*  Correspondance des commandes                                              */
/* -------------------------------------------------------------------------- */

type MatchResult =
  | { kind: 'match'; def: CommandDef; args: Record<string, string> }
  | { kind: 'ambiguous'; token: string }
  | { kind: 'incomplete' }
  | { kind: 'invalid' };

interface DefTrace {
  def: CommandDef;
  complete: boolean;
  args: Record<string, string>;
  keywordAt: (string | null)[];
  inputExhaustedAt?: number;
  failedAt?: number;
}

function traceDef(
  def: CommandDef,
  tokens: string[],
  rawTokens: string[],
  device: Device,
): DefTrace {
  const args: Record<string, string> = {};
  const keywordAt: (string | null)[] = [];
  let patternIndex = 0;
  let tokenIndex = 0;
  let failedAt: number | undefined;

  while (patternIndex < def.pattern.length) {
    const item = def.pattern[patternIndex];
    if (tokenIndex >= tokens.length) {
      return { def, complete: false, args, keywordAt, inputExhaustedAt: patternIndex };
    }
    if (typeof item === 'string') {
      const token = tokens[tokenIndex];
      if (!item.startsWith(token)) {
        failedAt = tokenIndex;
        return { def, complete: false, args, keywordAt, failedAt };
      }
      keywordAt[tokenIndex] = item;
      patternIndex += 1;
      tokenIndex += 1;
    } else {
      keywordAt[tokenIndex] = null;
      if (item.arg === 'text') {
        args[item.name] = rawTokens.slice(tokenIndex).join(' ');
        tokenIndex = tokens.length;
        patternIndex += 1;
        break;
      }
      const token = tokens[tokenIndex];
      if (item.arg === 'iface') {
        const actual = normalizeInterfaceName(token, device);
        if (!actual) {
          failedAt = tokenIndex;
          return { def, complete: false, args, keywordAt, failedAt };
        }
        args[item.name] = actual;
      } else if (item.arg === 'vlan' || item.arg === 'int') {
        if (!/^\d+$/.test(token)) {
          failedAt = tokenIndex;
          return { def, complete: false, args, keywordAt, failedAt };
        }
        args[item.name] = token;
      } else {
        args[item.name] = rawTokens[tokenIndex];
      }
      patternIndex += 1;
      tokenIndex += 1;
    }
  }

  if (tokenIndex < tokens.length) {
    return { def, complete: false, args, keywordAt, failedAt: tokenIndex };
  }
  return { def, complete: true, args, keywordAt };
}

function findMatch(
  defs: CommandDef[],
  tokens: string[],
  rawTokens: string[],
  device: Device,
): MatchResult {
  const traces = defs.map((def) => traceDef(def, tokens, rawTokens, device));
  const complete = traces.filter((trace) => trace.complete);
  const partial = traces.filter((trace) => !trace.complete && trace.inputExhaustedAt !== undefined);

  for (let position = 0; position < tokens.length; position += 1) {
    const reached = traces.filter((trace) => {
      if (trace.failedAt !== undefined && trace.failedAt <= position) return false;
      if (trace.inputExhaustedAt !== undefined && trace.inputExhaustedAt <= position) return false;
      return true;
    });
    const keywords = reached
      .map((trace) => trace.keywordAt[position])
      .filter((keyword): keyword is string => typeof keyword === 'string');
    const exact = keywords.filter((keyword) => keyword === tokens[position]);
    const distinct = new Set(exact.length > 0 ? exact : keywords);
    if (distinct.size > 1) {
      return { kind: 'ambiguous', token: tokens[position] };
    }
  }

  if (complete.length === 1) {
    return { kind: 'match', def: complete[0].def, args: complete[0].args };
  }
  if (complete.length > 1) {
    return { kind: 'ambiguous', token: tokens[0] ?? '' };
  }
  if (partial.length > 0) return { kind: 'incomplete' };
  return { kind: 'invalid' };
}

/* -------------------------------------------------------------------------- */
/*  Point d’entrée                                                            */
/* -------------------------------------------------------------------------- */

export function executeCommand(
  state: NetworkState,
  deviceId: string,
  session: CliSession,
  rawInput: string,
): CommandResult {
  const raw = rawInput.trim();
  const device = state.devices[deviceId];
  if (!device || !raw) return { state, session };

  const lower = raw.toLowerCase();
  if (lower === 'clear' || lower === 'cls') {
    return { state, session: { ...session, lines: [] } };
  }

  const appended: TerminalLine[] = [{ text: `${getPrompt(device, session)} ${raw}`, tone: 'input' }];
  let workingState = state;
  let nextMode = session.mode;
  let nextCtx = session.ctx;
  let effect: CommandEffect | undefined;

  const write = (text = '', tone: Tone = 'output') => appended.push({ text, tone });
  const fail = (text: string) => appended.push({ text, tone: 'error' });
  const showLines = (lines: TerminalLine[]) => {
    for (const line of lines) appended.push(line);
  };

  const finish = (): CommandResult => {
    const lines = [...session.lines, ...appended].slice(-500);
    return {
      state: workingState,
      effect,
      session: {
        mode: nextMode,
        ctx: nextCtx,
        lines,
        history: [...session.history, raw].slice(-80),
      },
    };
  };

  /* ------------------------------- Postes -------------------------------- */
  if (isHost(device)) {
    if (lower === 'help' || lower === '?') {
      showLines([
        { text: 'Commandes disponibles :', tone: 'info' },
        { text: '  ipconfig                Afficher IP, masque et passerelle' },
        { text: '  ping <ip | nom>         Tester la connectivité (5 paquets)' },
        { text: '  clear                   Effacer la console' },
        { text: '  help                    Afficher cette aide' },
      ]);
      return finish();
    }
    if (lower === 'ipconfig' || lower === 'ipconfig /all' || lower === 'ifconfig' || lower === 'ip addr') {
      device.interfaces.forEach((iface, index) => {
        if (index > 0) write('');
        write(`Interface ${iface.name}`, 'info');
        write(`  Adresse IP ....... : ${iface.ip ?? 'non configurée'}`);
        write(`  Masque ........... : ${iface.mask ?? '—'}`);
        write(`  Passerelle ....... : ${device.gateway ?? '—'}`);
        write(`  État ............. : ${iface.shutdown ? 'down' : 'up'}`);
      });
      return finish();
    }
    if (lower === 'ping' || lower.startsWith('ping ')) {
      const target = raw.split(/\s+/)[1];
      if (!target) {
        fail('Usage : ping <adresse IP | nom>');
        return finish();
      }
      const resolved = resolvePingTarget(workingState, target);
      if (!resolved.ip) {
        fail(`% ${resolved.error ?? 'Hôte introuvable.'}`);
        return finish();
      }
      const result = testPing(workingState, deviceId, resolved.ip);
      showLines(formatPingLines(result, resolved.ip));
      effect = { type: 'ping', ok: result.ok, path: result.path, received: result.received };
      return finish();
    }
    fail("% Commande inconnue. Tapez 'help' pour la liste des commandes.");
    return finish();
  }

  const rawTokens = raw.split(/\s+/);
  const tokens = rawTokens.map((token) => token.toLowerCase());
  const defs = buildModeDefs(session.mode, device, session);
  const ifaceNames =
    session.mode === 'interface'
      ? session.ctx
        ? [session.ctx]
        : []
      : session.mode === 'if-range'
        ? (session.ctx ?? '').split(',').filter(Boolean)
        : [];

  const makeContext = (args: Record<string, string>, commandRaw: string): RunContext => ({
    raw: commandRaw,
    args,
    device: workingState.devices[deviceId],
    deviceId,
    state: workingState,
    session,
    ifaceNames,
    write,
    fail,
    showLines,
    mutateDevice: (mutator) => {
      const draft = cloneState(workingState);
      mutator(draft.devices[deviceId]);
      workingState = draft;
    },
    mutateIfaces: (mutator) => {
      const draft = cloneState(workingState);
      const draftDevice = draft.devices[deviceId];
      for (const name of ifaceNames) {
        const target = draftDevice.interfaces.find((iface) => iface.name === name);
        if (target) mutator(target, draftDevice);
      }
      workingState = draft;
    },
    setMode: (mode, ctx) => {
      nextMode = mode;
      nextCtx = ctx;
    },
    setEffect: (value) => {
      effect = value;
    },
  });

  /* -------------------------------- Aide ? -------------------------------- */
  if (raw.includes('?')) {
    const questionIndex = raw.indexOf('?');
    const before = raw.slice(0, questionIndex);
    const beforeTokens = before.trim();
    showLines(questionLines(beforeTokens, session.mode === 'user' ? buildExecDefs('user', device) : defs, workingState.devices[deviceId]));
    return finish();
  }

  /* --------------------------------- do ----------------------------------- */
  if (session.mode !== 'user' && session.mode !== 'priv' && /^do\s+/i.test(raw)) {
    const doRaw = raw.replace(/^do\s+/i, '');
    const doTokens = doRaw.split(/\s+/);
    const doLower = doTokens.map((token) => token.toLowerCase());
    const execDefs = buildExecDefs('priv', workingState.devices[deviceId]).filter((def) => def.doAllowed);
    const match = findMatch(execDefs, doLower, doTokens, workingState.devices[deviceId]);
    if (match.kind === 'match') {
      const ctx = makeContext(match.args, doRaw);
      match.def.run(ctx);
    } else if (match.kind === 'ambiguous') {
      fail(`% Ambiguous command: "${match.token}"`);
    } else if (match.kind === 'incomplete') {
      fail('% Incomplete command.');
    } else {
      fail("% Invalid input detected at '^' marker.");
    }
    return finish();
  }

  const match = findMatch(
    session.mode === 'user' ? buildExecDefs('user', workingState.devices[deviceId]) : defs,
    tokens,
    rawTokens,
    workingState.devices[deviceId],
  );

  if (match.kind === 'ambiguous') {
    fail(`% Ambiguous command: "${match.token}"`);
    return finish();
  }
  if (match.kind === 'incomplete') {
    fail('% Incomplete command.');
    return finish();
  }
  if (match.kind === 'invalid') {
    if (session.mode === 'user' && /^(conf|configure)/.test(tokens[0] ?? '')) {
      fail("% Passez d'abord en mode privilégié : tapez 'enable' (ou 'en').");
    } else if (session.mode === 'user') {
      fail("% Commande inconnue ou indisponible en mode utilisateur. Tapez 'en' puis 'conf t', ou 'help'.");
    } else {
      fail("% Invalid input detected at '^' marker. Tapez 'help' ou '?' pour la liste des commandes.");
    }
    return finish();
  }

  const ctx = makeContext(match.args, raw);
  try {
    match.def.run(ctx);
  } catch (error) {
    fail(`% Erreur interne de la commande : ${error instanceof Error ? error.message : 'inconnue'}.`);
  }
  return finish();
}

/* -------------------------------------------------------------------------- */
/*  Actions prêtes à l’emploi et complétion (touche Tab)                     */
/* -------------------------------------------------------------------------- */

export interface TerminalAction {
  command: string;
  desc: string;
}

function expandDefToCommands(def: CommandDef, device: Device, mode: CliMode): string[] | null {
  const parts: string[][] = [];
  for (const item of def.pattern) {
    if (typeof item === 'string') {
      parts.push([item]);
      continue;
    }
    if (item.arg === 'iface') {
      if (mode === 'interface' || mode === 'if-range') return null;
      const names = device.interfaces.map((iface) => iface.name);
      if (names.length === 0) return null;
      parts.push(names);
      continue;
    }
    if (item.arg === 'vlan' || item.arg === 'int') {
      const usage = def.usage;
      const wantsVlan =
        usage.startsWith('switchport access vlan') ||
        usage.startsWith('switchport trunk native vlan') ||
        usage.startsWith('no vlan') ||
        usage.startsWith('vlan ');
      if (!wantsVlan) return null;
      const ids = getVlans(device).map((vlan) => String(vlan.id));
      if (ids.length === 0) return null;
      parts.push(ids);
      continue;
    }
    return null;
  }

  let results = [''];
  for (const options of parts) {
    const next: string[] = [];
    for (const prefix of results) {
      for (const option of options) next.push(`${prefix} ${option}`);
    }
    results = next;
    if (results.length > 240) return null;
  }
  return results.map((value) => value.trim()).filter(Boolean);
}

export function getTerminalActions(
  device: Device,
  session: CliSession,
  allDevices: Device[] = [],
): TerminalAction[] {
  const seen = new Set<string>();
  const actions: TerminalAction[] = [];
  const push = (command: string, desc: string) => {
    const key = command.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    actions.push({ command, desc });
  };
  const pingTargets = (): { ip: string; host: string }[] => {
    const map = new Map<string, string>();
    allDevices.forEach((item) => {
      item.interfaces.forEach((iface) => {
        if (iface.ip && !map.has(iface.ip)) map.set(iface.ip, item.hostname || item.name);
      });
    });
    return [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([ip, host]) => ({ ip, host }));
  };

  if (isHost(device)) {
    push('ipconfig', 'Afficher IP, masque et passerelle');
    push('ipconfig /all', 'Afficher la configuration complète');
    push('help', 'Afficher l’aide');
    push('clear', 'Effacer l’écran');
    pingTargets().forEach(({ ip, host }) =>
      push(`ping ${ip}`, `Tester la connectivité vers ${host} (${ip})`),
    );
    return actions;
  }

  const defs = buildModeDefs(session.mode, device, session);
  for (const def of defs) {
    if (def.usage.startsWith('ping ')) {
      pingTargets().forEach(({ ip, host }) =>
        push(`ping ${ip}`, `Tester la connectivité vers ${host} (${ip})`),
      );
      continue;
    }
    const commands = expandDefToCommands(def, device, session.mode);
    if (!commands) continue;
    for (const command of commands) push(command, def.desc);
  }
  return actions;
}

export function completeTerminalInput(
  device: Device,
  session: CliSession,
  allDevices: Device[],
  input: string,
): string[] {
  const prefix = input.trimStart().replace(/\s+/g, ' ').toLowerCase();
  if (!prefix) return [];
  const matches = new Set<string>();
  for (const action of getTerminalActions(device, session, allDevices)) {
    if (action.command.toLowerCase().startsWith(prefix)) matches.add(action.command);
  }
  return [...matches];
}
