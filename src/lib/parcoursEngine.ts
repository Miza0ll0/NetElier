import type {
  ConsoleLine,
  MissionResponse,
  ParcoursMission,
} from '../data/parcours/types';
import { normalizeAnswer } from './parcours';
import { intToIp, ipToInt, maskFromPrefix, networkAddress, prefixFromMask } from './subnet';

export type CiscoMode = 'user' | 'priv' | 'config' | 'config-if' | 'config-vlan';

export interface CiscoInterfaceState {
  name: string;
  mode: 'access' | 'trunk' | 'unset';
  accessVlan: number;
  trunkAllowed: number[] | null;
  ip?: string;
  mask?: string;
  shutdown: boolean;
  natRole?: 'inside' | 'outside';
}

export interface CiscoState {
  hostname: string;
  mode: CiscoMode;
  currentIface?: string;
  currentVlan?: number;
  vlans: { id: number; name: string }[];
  interfaces: CiscoInterfaceState[];
  routes: { network: string; mask: string; nextHop: string }[];
  acls: { id: string; entries: string[] }[];
  natSource?: string;
  saved: boolean;
}

export interface SimState {
  simulator: ParcoursMission['simulator'];
  doneChecks: string[];
  cisco?: CiscoState;
}

export interface ExecuteResult {
  state: SimState;
  lines: ConsoleLine[];
  clearScreen?: boolean;
  matchedCheckIds: string[];
}

export function createInitialState(mission: ParcoursMission): SimState {
  if (mission.simulator === 'cisco') {
    const isRouter = mission.id.startsWith('net-2-3');
    const defaults = isRouter ? ['Gi0/0', 'Gi0/1'] : ['Gi0/1', 'Gi0/2', 'Gi0/3', 'Gi0/24'];
    const names = mission.ciscoInit?.interfaces ?? defaults;
    const vlans = mission.ciscoInit?.vlans?.map((vlan) => ({ ...vlan })) ?? [
      { id: 1, name: 'default' },
      { id: 1002, name: 'fddi-default' },
      { id: 1003, name: 'token-ring-default' },
    ];
    const configs = mission.ciscoInit?.interfaceConfigs ?? [];
    const interfaces: CiscoInterfaceState[] = names.map((name) => {
      const config = configs.find((item) => item.name.toLowerCase() === name.toLowerCase());
      return {
        name,
        mode: config?.mode ?? 'unset',
        accessVlan: config?.accessVlan ?? 1,
        trunkAllowed: config?.trunkAllowed ?? null,
        shutdown: isRouter,
      };
    });
    return {
      simulator: 'cisco',
      doneChecks: [],
      cisco: {
        hostname: mission.ciscoInit?.hostname ?? 'Switch',
        mode: 'user',
        vlans,
        interfaces,
        routes: [],
        acls: [],
        saved: false,
      },
    };
  }
  return { simulator: mission.simulator, doneChecks: [] };
}

function normalizeCommand(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').replace(/\s*,\s*/g, ',');
}

function compile(pattern: string): RegExp | null {
  try {
    return new RegExp(pattern, 'i');
  } catch {
    return null;
  }
}

function matchesPattern(pattern: string, value: string): boolean {
  const regex = compile(pattern);
  return regex ? regex.test(value) : false;
}

function checksMatched(mission: ParcoursMission, command: string, done: string[]): string[] {
  const matched: string[] = [];
  for (const check of mission.checks ?? []) {
    if (done.includes(check.id)) continue;
    if (check.patterns?.some((pattern) => matchesPattern(pattern, command))) {
      matched.push(check.id);
    }
  }
  return matched;
}

function mergeDone(state: SimState, ids: string[]): SimState {
  if (ids.length === 0) return state;
  const doneChecks = [...new Set([...state.doneChecks, ...ids])];
  return { ...state, doneChecks };
}

function ciscoStateChecks(mission: ParcoursMission, cisco: CiscoState, done: string[]): string[] {
  const matched: string[] = [];
  for (const check of mission.checks ?? []) {
    if (done.includes(check.id) || !check.state) continue;
    const condition = check.state;
    let ok = false;
    if (condition.type === 'saved') {
      ok = cisco.saved;
    } else if (condition.type === 'iface-up') {
      const iface = cisco.interfaces.find((item) => item.name.toLowerCase() === condition.iface.toLowerCase());
      ok = Boolean(
        iface &&
          iface.ip &&
          !iface.shutdown &&
          (!condition.ip || iface.ip === condition.ip) &&
          (!condition.mask || iface.mask === condition.mask),
      );
    } else if (condition.type === 'vlan') {
      const vlan = cisco.vlans.find((item) => item.id === condition.id);
      ok = Boolean(vlan && vlan.name.toLowerCase() === condition.name.toLowerCase());
    } else if (condition.type === 'route') {
      ok = cisco.routes.some(
        (route) =>
          route.network === condition.network &&
          route.mask === condition.mask &&
          route.nextHop === condition.nextHop,
      );
    } else if (condition.type === 'access') {
      const iface = cisco.interfaces.find((item) => item.name.toLowerCase() === condition.iface.toLowerCase());
      ok = Boolean(iface && iface.mode === 'access' && iface.accessVlan === condition.vlan);
    } else if (condition.type === 'trunk') {
      const iface = cisco.interfaces.find((item) => item.name.toLowerCase() === condition.iface.toLowerCase());
      if (iface && iface.mode === 'trunk') {
        const allowed = iface.trunkAllowed ?? cisco.vlans.map((vlan) => vlan.id);
        ok = condition.vlans.every((id) => allowed.includes(id));
      }
    } else if (condition.type === 'nat-role') {
      const iface = cisco.interfaces.find((item) => item.name.toLowerCase() === condition.iface.toLowerCase());
      ok = Boolean(iface && iface.natRole === condition.role);
    }
    if (ok) matched.push(check.id);
  }
  return matched;
}

function findResponse(mission: ParcoursMission, command: string, done: string[]): MissionResponse | null {
  for (const response of mission.responses ?? []) {
    const regex = compile(response.match);
    if (!regex) continue;
    if (!regex.test(command)) continue;
    if (response.whenCheckDone && response.outputWhenDone && done.includes(response.whenCheckDone)) {
      return { ...response, output: response.outputWhenDone };
    }
    return response;
  }
  return null;
}

function toLines(output: string[], tone: ConsoleLine['tone'] = 'output'): ConsoleLine[] {
  return output.map((text) => ({ text, tone }));
}

/* -------------------------------------------------------------------------- */
/*  Shell Linux / Bash et PowerShell                                          */
/* -------------------------------------------------------------------------- */

function shellGeneric(mission: ParcoursMission, command: string): ConsoleLine[] | null {
  const lower = command.toLowerCase();
  const prompt = mission.prompt ?? 'admin@netelier:~$';
  if (lower === 'pwd') return [{ text: mission.cwd ?? '/home/admin' }];
  if (lower === 'whoami') return [{ text: prompt.split('@')[0] || 'admin' }];
  if (lower === 'hostname') {
    const host = prompt.split('@')[1]?.split(':')[0];
    return [{ text: host || 'netelier' }];
  }
  if (lower === 'uname -a') {
    return [
      {
        text: 'Linux netelier 6.8.0-45-generic #45-Ubuntu SMP PREEMPT_DYNAMIC x86_64 GNU/Linux',
      },
    ];
  }
  if (lower === 'date') {
    return [{ text: 'jeu. 24 déc. 2026 10:12:44 UTC' }];
  }
  if (lower.startsWith('echo ')) {
    return [{ text: command.slice(5).replace(/^["']|["']$/g, '') }];
  }
  return null;
}

function executeScript(mission: ParcoursMission, state: SimState, raw: string): ExecuteResult {
  const command = normalizeCommand(raw);
  const lower = command.toLowerCase();
  if (lower === 'clear' || lower === 'cls' || lower === 'clear-host') {
    return { state, lines: [], clearScreen: true, matchedCheckIds: [] };
  }
  if (lower === 'help') {
    const lines: ConsoleLine[] = [
      { text: 'Commandes utiles pour cette mission :', tone: 'info' },
      ...(mission.quickCommands ?? []).map((item) => ({ text: `  ${item}` })),
    ];
    return { state, lines, matchedCheckIds: [] };
  }

  const response = findResponse(mission, command, state.doneChecks);
  if (response) {
    const matched = checksMatched(mission, command, state.doneChecks);
    const nextState = mergeDone(state, matched);
    return {
      state: nextState,
      lines: toLines(response.output, response.tone ?? 'output'),
      matchedCheckIds: matched,
    };
  }

  if (mission.simulator === 'powershell') {
    const generic = powershellGeneric(lower);
    if (generic) {
      const matched = checksMatched(mission, command, state.doneChecks);
      return { state: mergeDone(state, matched), lines: generic, matchedCheckIds: matched };
    }
    const cmdlet = command.split(' ')[0] ?? command;
    return {
      state,
      lines: [
        {
          text: `${cmdlet} : Le terme « ${cmdlet} » n'est pas reconnu comme nom d'applet de commande, de fonction, de script ou de programme exécutable.`,
          tone: 'error',
        },
        { text: 'Vérifiez l’orthographe ou tapez help pour voir les commandes de la mission.', tone: 'muted' },
      ],
      matchedCheckIds: [],
    };
  }

  const generic = shellGeneric(mission, command);
  if (generic) {
    const matched = checksMatched(mission, command, state.doneChecks);
    return { state: mergeDone(state, matched), lines: generic, matchedCheckIds: matched };
  }

  const stripped = command.replace(/^sudo\s+/i, '');
  const first = stripped.split(' ')[0] ?? command;
  return {
    state,
    lines: [
      {
        text: command.toLowerCase().startsWith('sudo ')
          ? `sudo: ${first} : commande non trouvée`
          : `bash: ${first} : commande non trouvée`,
        tone: 'error',
      },
      { text: 'Tapez help pour afficher les commandes attendues dans cette mission.', tone: 'muted' },
    ],
    matchedCheckIds: [],
  };
}

function powershellGeneric(lower: string): ConsoleLine[] | null {
  if (lower === 'get-date') return [{ text: 'jeudi 24 décembre 2026 10:12:44' }];
  if (lower === 'get-location' || lower === 'pwd') return [{ text: 'C:\\Users\\admin' }];
  if (lower === 'whoami') return [{ text: 'netelier\\admin' }];
  return null;
}

/* -------------------------------------------------------------------------- */
/*  Cisco IOS                                                                 */
/* -------------------------------------------------------------------------- */

function normalizeIfaceName(raw: string, interfaces: CiscoInterfaceState[]): string | null {
  const compact = raw.trim().toLowerCase().replace(/\s+/g, '');
  const direct = interfaces.find((iface) => iface.name.toLowerCase() === compact);
  if (direct) return direct.name;
  const match = compact.match(/^([a-z]+)(\d+(?:\/\d+)?)$/);
  if (!match) return null;
  const [, prefix, number] = match;
  let canonical: string | null = null;
  if (prefix === 'gi' || prefix === 'g' || prefix === 'gig' || prefix === 'gigabit' || prefix === 'gigabitethernet') {
    canonical = `Gi${number}`;
  } else if (prefix === 'fa' || prefix === 'f' || prefix === 'fast' || prefix === 'fastethernet') {
    canonical = `Fa${number}`;
  } else if (prefix === 'eth' || prefix === 'e' || prefix === 'ethernet') {
    canonical = `Gi${number}`;
  }
  if (!canonical) return null;
  return interfaces.find((iface) => iface.name.toLowerCase() === canonical!.toLowerCase())?.name ?? null;
}

function ciscoPrompt(cisco: CiscoState): string {
  switch (cisco.mode) {
    case 'user':
      return `${cisco.hostname}>`;
    case 'priv':
      return `${cisco.hostname}#`;
    case 'config':
      return `${cisco.hostname}(config)#`;
    case 'config-if':
      return `${cisco.hostname}(config-if)#`;
    case 'config-vlan':
      return `${cisco.hostname}(config-vlan)#`;
  }
}

export function getMissionPrompt(mission: ParcoursMission, state: SimState): string {
  if (mission.simulator === 'cisco' && state.cisco) return ciscoPrompt(state.cisco);
  if (mission.simulator === 'powershell') return mission.prompt ?? 'PS C:\\Users\\admin>';
  if (mission.simulator === 'shell') return mission.prompt ?? 'admin@netelier:~$';
  return mission.prompt ?? '';
}

function parseVlanList(input: string): number[] | null {
  const tokens = input.split(',').map((item) => item.trim()).filter(Boolean);
  if (tokens.length === 0) return null;
  const result = new Set<number>();
  for (const token of tokens) {
    const match = token.match(/^(\d+)(?:-(\d+))?$/);
    if (!match) return null;
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : start;
    if (start < 1 || end > 4094 || start > end) return null;
    for (let id = start; id <= end; id += 1) result.add(id);
  }
  return [...result].sort((a, b) => a - b);
}

function pad(value: string | number, width: number): string {
  return String(value).padEnd(width).slice(0, width);
}

function showVlanBrief(cisco: CiscoState): ConsoleLine[] {
  const lines = [
    'VLAN Name                             Status    Ports',
    '---- -------------------------------- --------- -------------------------------',
  ];
  const sorted = [...cisco.vlans].sort((a, b) => a.id - b.id);
  for (const vlan of sorted) {
    const ports = cisco.interfaces
      .filter((iface) => iface.mode !== 'trunk' && iface.accessVlan === vlan.id)
      .map((iface) => iface.name);
    lines.push(
      `${pad(vlan.id, 4)} ${pad(vlan.name, 32)} ${pad('active', 9)} ${ports.join(', ')}`.trimEnd(),
    );
  }
  return lines.map((text) => ({ text }));
}

function ifaceStatus(iface: CiscoInterfaceState): string {
  if (iface.shutdown) return 'disabled';
  return 'connected';
}

function showInterfacesStatus(cisco: CiscoState): ConsoleLine[] {
  const lines = [
    'Port      Name               Status       Vlan       Duplex  Speed Type',
  ];
  for (const iface of cisco.interfaces) {
    const vlan = iface.mode === 'trunk' ? 'trunk' : iface.ip ? 'routed' : String(iface.accessVlan);
    lines.push(
      `${pad(iface.name, 10)}${pad(iface.name === 'Gi0/1' ? 'poste' : '', 19)}${pad(ifaceStatus(iface), 13)}${pad(vlan, 11)}a-full  a-100 10/100/1000BaseTX`,
    );
  }
  return lines.map((text) => ({ text }));
}

function showIpInterfaceBrief(cisco: CiscoState): ConsoleLine[] {
  const lines = ['Interface              IP-Address      OK? Method Status                Protocol'];
  for (const iface of cisco.interfaces) {
    const hasIp = Boolean(iface.ip);
    const status = iface.shutdown ? 'administratively down' : 'up';
    const protocol = iface.shutdown ? 'down' : hasIp || iface.mode !== 'trunk' ? 'up' : 'down';
    lines.push(
      `${pad(iface.name, 23)}${pad(hasIp ? iface.ip! : 'unassigned', 16)}YES ${pad(hasIp ? 'manual' : 'unset', 7)}${pad(status, 22)}${protocol}`,
    );
  }
  return lines.map((text) => ({ text }));
}

function showIpRoute(cisco: CiscoState): ConsoleLine[] {
  const lines = [
    'Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP',
    '       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area',
    'Gateway of last resort is not set',
    '',
  ];
  if (cisco.interfaces.every((iface) => !iface.ip)) lines.push('     [aucune route connectée]');
  for (const iface of cisco.interfaces) {
    if (!iface.ip || iface.shutdown) continue;
    const mask = iface.mask ?? '255.255.255.0';
    const network = networkAddress(iface.ip, mask);
    const prefix = prefixFromMask(mask);
    if (!network || prefix === null) continue;
    lines.push(`C        ${network}/${prefix} is directly connected, ${iface.name}`);
    lines.push(`L        ${iface.ip}/32 is directly connected, ${iface.name}`);
  }
  for (const route of cisco.routes) {
    const prefix = prefixFromMask(route.mask);
    const suffix = prefix !== null ? `/${prefix}` : ` ${route.mask}`;
    lines.push(`S        ${route.network}${suffix} [1/0] via ${route.nextHop}`);
  }
  return lines.map((text) => ({ text }));
}

function showInterfacesTrunk(cisco: CiscoState): ConsoleLine[] {
  const trunks = cisco.interfaces.filter((iface) => iface.mode === 'trunk');
  if (trunks.length === 0) return [{ text: '% No trunk interfaces configured.' }];
  const lines = [
    'Port        Mode         Encapsulation  Status        Native vlan',
  ];
  trunks.forEach((iface) => {
    lines.push(`${pad(iface.name, 12)}on           802.1q         trunking      1`);
  });
  lines.push('', 'Port        Vlans allowed on trunk');
  trunks.forEach((iface) => {
    const allowed = iface.trunkAllowed === null ? '1-4094' : iface.trunkAllowed.join(',');
    lines.push(`${pad(iface.name, 12)}${allowed}`);
  });
  lines.push('', 'Port        Vlans allowed and active in management domain');
  trunks.forEach((iface) => {
    const active = (iface.trunkAllowed ?? cisco.vlans.map((vlan) => vlan.id)).filter((id) =>
      cisco.vlans.some((vlan) => vlan.id === id),
    );
    lines.push(`${pad(iface.name, 12)}${active.join(',') || 'none'}`);
  });
  return lines.map((text) => ({ text }));
}

function showRunningConfig(cisco: CiscoState): ConsoleLine[] {
  const lines = ['Building configuration...', '', 'Current configuration : 1240 bytes', '!', `hostname ${cisco.hostname}`, '!'];
  cisco.vlans
    .filter((vlan) => vlan.id > 1 && vlan.id < 1002)
    .forEach((vlan) => {
      lines.push(`vlan ${vlan.id}`, ` name ${vlan.name}`, '!');
    });
  cisco.interfaces.forEach((iface) => {
    lines.push(`interface ${iface.name}`);
    if (iface.mode === 'access') lines.push(' switchport mode access');
    if (iface.mode === 'trunk') lines.push(' switchport mode trunk');
    if (iface.accessVlan !== 1 && iface.mode !== 'trunk') lines.push(` switchport access vlan ${iface.accessVlan}`);
    if (iface.trunkAllowed !== null && iface.mode === 'trunk') {
      lines.push(` switchport trunk allowed vlan ${iface.trunkAllowed.join(',')}`);
    }
    if (iface.ip) lines.push(` ip address ${iface.ip} ${iface.mask ?? '255.255.255.0'}`);
    if (iface.natRole) lines.push(` ip nat ${iface.natRole}`);
    lines.push(iface.shutdown ? ' shutdown' : ' no shutdown', '!');
  });
  cisco.routes.forEach((route) => lines.push(`ip route ${route.network} ${route.mask} ${route.nextHop}`));
  cisco.acls.forEach((acl) => acl.entries.forEach((entry) => lines.push(entry)));
  if (cisco.natSource) lines.push(cisco.natSource);
  lines.push('!', 'end');
  return lines.map((text) => ({ text }));
}

function showAccessLists(cisco: CiscoState): ConsoleLine[] {
  if (cisco.acls.length === 0) return [{ text: 'No access lists defined.' }];
  const lines: string[] = [];
  cisco.acls.forEach((acl) => {
    lines.push(`Standard IP access list ${acl.id}`);
    acl.entries.forEach((entry, index) => lines.push(`    ${(index + 1) * 10} ${entry.replace(/^access-list\s+\S+\s+/, '')}`));
  });
  return lines.map((text) => ({ text }));
}

function findVlan(cisco: CiscoState, id: number): { id: number; name: string } | undefined {
  return cisco.vlans.find((vlan) => vlan.id === id);
}

function invalidCommand(): ConsoleLine[] {
  return [{ text: "% Invalid input detected at '^' marker.", tone: 'error' }];
}

function executeCiscoShow(lc: string, cisco: CiscoState): ConsoleLine[] | null {
  if (/^(show|sh)\s+vlan(\s+(brief|br))?$/.test(lc)) return showVlanBrief(cisco);
  if (/^(show|sh)\s+(interfaces|int)(\s+(status|st))?$/.test(lc)) return showInterfacesStatus(cisco);
  if (/^(show|sh)\s+(interfaces|int)\s+(trunk|tr)$/.test(lc)) return showInterfacesTrunk(cisco);
  if (/^(show|sh)\s+ip\s+int(erface)?(\s+(brief|br))?$/.test(lc)) return showIpInterfaceBrief(cisco);
  if (/^(show|sh)\s+ip\s+ro(ute)?$/.test(lc)) return showIpRoute(cisco);
  if (/^(show|sh)\s+run(ning-config)?$/.test(lc)) return showRunningConfig(cisco);
  if (/^(show|sh)\s+start(up-config)?$/.test(lc)) {
    return cisco.saved
      ? showRunningConfig(cisco)
      : [{ text: 'startup-config is not present (configuration non sauvegardée).', tone: 'warn' }];
  }
  if (/^(show|sh)\s+access-lists?$/.test(lc)) return showAccessLists(cisco);
  if (/^(show|sh)\s+ip\s+nat\s+translations$/.test(lc)) {
    return [{ text: 'Pro Inside global      Inside local       Outside local      Outside global' }];
  }
  return null;
}

function withCisco(state: SimState, cisco: CiscoState): SimState {
  return { ...state, cisco };
}

function executeCisco(mission: ParcoursMission, state: SimState, raw: string): ExecuteResult {
  const command = normalizeCommand(raw);
  const lc = command.toLowerCase();
  const cisco = state.cisco;
  if (!cisco) return { state, lines: invalidCommand(), matchedCheckIds: [] };

  if (lc === 'clear' || lc === 'cls') {
    return { state, lines: [], clearScreen: true, matchedCheckIds: [] };
  }
  if (lc === 'help' || lc === '?') {
    return {
      state,
      lines: [
        { text: 'Commandes utiles pour cette mission :', tone: 'info' },
        ...(mission.quickCommands ?? []).map((item) => ({ text: `  ${item}` })),
      ],
      matchedCheckIds: [],
    };
  }

  const finish = (nextCisco: CiscoState, lines: ConsoleLine[]): ExecuteResult => {
    const nextState = withCisco(state, nextCisco);
    const matched = [
      ...checksMatched(mission, command, state.doneChecks),
      ...ciscoStateChecks(mission, nextCisco, state.doneChecks),
    ];
    const unique = [...new Set(matched)];
    return {
      state: mergeDone(nextState, unique),
      lines,
      matchedCheckIds: unique,
    };
  };

  const fail = (): ExecuteResult => ({ state, lines: invalidCommand(), matchedCheckIds: [] });

  /* ------------------------------- mode user ------------------------------ */
  if (cisco.mode === 'user') {
    if (lc === 'enable' || lc === 'en') {
      return finish({ ...cisco, mode: 'priv' }, [{ text: 'Mode privilégié activé.', tone: 'muted' }]);
    }
    if (lc === 'exit') return finish(cisco, [{ text: 'Session console fermée (simulation).', tone: 'muted' }]);
    return fail();
  }

  /* ------------------------------ mode privilégié ------------------------- */
  if (cisco.mode === 'priv') {
    if (lc === 'disable') return finish({ ...cisco, mode: 'user' }, []);
    if (lc === 'exit') return finish({ ...cisco, mode: 'user' }, [{ text: 'Session console fermée (simulation).', tone: 'muted' }]);
    if (/^(configure( terminal)?|conf(igure)?( t(erminal)?)?|config( t(erminal)?)?)$/.test(lc)) {
      return finish({ ...cisco, mode: 'config', currentIface: undefined, currentVlan: undefined }, [
        { text: 'Enter configuration commands, one per line. End with CNTL/Z.', tone: 'muted' },
      ]);
    }
    if (lc === 'end') return finish(cisco, []);
    if (/^(copy\s+run(ning-config)?\s+start(up-config)?|wr(ite)?(\s+memory)?)$/.test(lc)) {
      return finish({ ...cisco, saved: true }, [
        { text: 'Building configuration...' },
        { text: '[OK]', tone: 'ok' },
      ]);
    }
    const show = executeCiscoShow(lc, cisco);
    if (show) return finish(cisco, show);
    return fail();
  }

  /* ------------------------------ commandes do ---------------------------- */
  if (lc.startsWith('do ')) {
    const nested = executeCisco(mission, withCisco(state, { ...cisco, mode: 'priv' }), command.slice(3));
    const restored = nested.state.cisco
      ? { ...nested.state.cisco, mode: cisco.mode, currentIface: cisco.currentIface, currentVlan: cisco.currentVlan }
      : cisco;
    const matched = checksMatched(mission, command, state.doneChecks);
    return {
      state: mergeDone(withCisco(state, restored), matched),
      lines: nested.lines,
      matchedCheckIds: matched,
    };
  }

  /* --------------------------- commandes globales ------------------------- */
  if (
    (cisco.mode === 'config-if' || cisco.mode === 'config-vlan') &&
    /^((interface|int|intf)\s+|vlan\s+\d+|ip\s+route\s+|access-list\s+|ip\s+nat\s+inside\s+source\s+|hostname\s+)/i.test(command)
  ) {
    return executeCisco(
      mission,
      withCisco(state, { ...cisco, mode: 'config', currentIface: undefined, currentVlan: undefined }),
      command,
    );
  }

  /* --------------------------- configuration globale ---------------------- */
  if (cisco.mode === 'config') {
    if (lc === 'exit' || lc === 'end') {
      return finish({ ...cisco, mode: lc === 'end' ? 'priv' : 'priv', currentIface: undefined, currentVlan: undefined }, []);
    }
    const hostnameMatch = command.match(/^hostname\s+(\S+)$/i);
    if (hostnameMatch) {
      const value = hostnameMatch[1];
      if (!/^[a-z0-9-]+$/i.test(value)) {
        return { state, lines: [{ text: '% Nom d’hôte invalide (lettres, chiffres et tirets).', tone: 'error' }], matchedCheckIds: [] };
      }
      return finish({ ...cisco, hostname: value }, []);
    }
    const vlanMatch = lc.match(/^vlan\s+(\d+)$/);
    if (vlanMatch) {
      const id = Number(vlanMatch[1]);
      if (id < 1 || id > 4094) {
        return { state, lines: [{ text: '% Identifiant de VLAN invalide (1 à 4094).', tone: 'error' }], matchedCheckIds: [] };
      }
      const vlans = findVlan(cisco, id)
        ? cisco.vlans
        : [...cisco.vlans, { id, name: `VLAN${String(id).padStart(4, '0')}` }];
      return finish({ ...cisco, vlans, mode: 'config-vlan', currentVlan: id }, []);
    }
    const ifaceMatch = command.match(/^(?:interface|int|intf)\s+(\S+)$/i);
    if (ifaceMatch) {
      const name = normalizeIfaceName(ifaceMatch[1], cisco.interfaces);
      if (!name) {
        return {
          state,
          lines: [
            {
              text: `% Interface introuvable. Disponibles : ${cisco.interfaces.map((iface) => iface.name).join(', ')}.`,
              tone: 'error',
            },
          ],
          matchedCheckIds: [],
        };
      }
      return finish({ ...cisco, mode: 'config-if', currentIface: name, currentVlan: undefined }, []);
    }
    const routeMatch = command.match(/^ip\s+route\s+(\S+)\s+(\S+)\s+(\S+)$/i);
    if (routeMatch) {
      const [, networkRaw, maskRaw, nextHopRaw] = routeMatch;
      const nextHop = ipToInt(nextHopRaw);
      let mask = maskRaw;
      if (/^\d{1,2}$/.test(maskRaw)) {
        const prefix = Number(maskRaw);
        if (prefix < 0 || prefix > 32) return { state, lines: [{ text: '% Préfixe invalide.', tone: 'error' }], matchedCheckIds: [] };
        mask = maskFromPrefix(prefix);
      }
      const network = networkAddress(networkRaw, mask);
      const prefix = prefixFromMask(mask);
      if (!network || prefix === null || nextHop === null) {
        return {
          state,
          lines: [{ text: '% Syntaxe : ip route <réseau> <masque> <passerelle>.', tone: 'error' }],
          matchedCheckIds: [],
        };
      }
      const routes = cisco.routes.filter((route) => !(route.network === network && route.mask === mask));
      routes.push({ network, mask, nextHop: intToIp(nextHop) });
      return finish({ ...cisco, routes }, []);
    }
    if (/^no\s+ip\s+route\s+/i.test(command)) {
      return finish(cisco, [{ text: '% Route supprimée (simulation).', tone: 'muted' }]);
    }
    const aclMatch = command.match(/^access-list\s+(\d+)\s+(permit|deny)\s+(.+)$/i);
    if (aclMatch) {
      const id = aclMatch[1];
      const entry = `access-list ${id} ${aclMatch[2].toLowerCase()} ${aclMatch[3]}`;
      const existing = cisco.acls.find((acl) => acl.id === id);
      const acls = existing
        ? cisco.acls.map((acl) => (acl.id === id ? { ...acl, entries: [...acl.entries, entry] } : acl))
        : [...cisco.acls, { id, entries: [entry] }];
      return finish({ ...cisco, acls }, []);
    }
    const natMatch = command.match(/^ip\s+nat\s+inside\s+source\s+list\s+(\d+)\s+interface\s+(\S+)(\s+overload)?$/i);
    if (natMatch) {
      const ifaceName = normalizeIfaceName(natMatch[2], cisco.interfaces);
      if (!ifaceName) {
        return { state, lines: [{ text: '% Interface WAN introuvable.', tone: 'error' }], matchedCheckIds: [] };
      }
      return finish(
        { ...cisco, natSource: `ip nat inside source list ${natMatch[1]} interface ${ifaceName} overload` },
        [],
      );
    }
    if (lc === 'no shutdown') return finish(cisco, [{ text: '% Utilisez cette commande dans une interface.', tone: 'warn' }]);
    return fail();
  }

  /* ------------------------------ mode VLAN ------------------------------- */
  if (cisco.mode === 'config-vlan') {
    if (lc === 'exit' || lc === 'end') {
      return finish({ ...cisco, mode: lc === 'end' ? 'priv' : 'config', currentVlan: undefined }, []);
    }
    const nameMatch = command.match(/^name\s+(.+)$/i);
    if (nameMatch) {
      if (cisco.currentVlan === undefined || !findVlan(cisco, cisco.currentVlan)) return fail();
      const vlans = cisco.vlans.map((vlan) =>
        vlan.id === cisco.currentVlan ? { ...vlan, name: nameMatch[1].trim() } : vlan,
      );
      return finish({ ...cisco, vlans }, []);
    }
    const vlanMatch = lc.match(/^vlan\s+(\d+)$/);
    if (vlanMatch) {
      const id = Number(vlanMatch[1]);
      if (id < 1 || id > 4094) return fail();
      const vlans = findVlan(cisco, id)
        ? cisco.vlans
        : [...cisco.vlans, { id, name: `VLAN${String(id).padStart(4, '0')}` }];
      return finish({ ...cisco, vlans, currentVlan: id }, []);
    }
    return fail();
  }

  /* ---------------------------- mode interface ---------------------------- */
  if (cisco.mode === 'config-if') {
    const ifaceName = cisco.currentIface;
    const iface = cisco.interfaces.find((item) => item.name === ifaceName);
    if (!iface) return fail();
    if (lc === 'exit' || lc === 'end') {
      return finish({ ...cisco, mode: lc === 'end' ? 'priv' : 'config', currentIface: undefined }, []);
    }
    const ipMatch = command.match(/^ip\s+address\s+(\d+\.\d+\.\d+\.\d+)\s+(\d+\.\d+\.\d+\.\d+)$/i);
    if (ipMatch) {
      const ip = ipToInt(ipMatch[1]);
      const maskPrefix = prefixFromMask(ipMatch[2]);
      if (ip === null || maskPrefix === null) {
        return { state, lines: [{ text: '% Adresse IP ou masque invalide.', tone: 'error' }], matchedCheckIds: [] };
      }
      const interfaces = cisco.interfaces.map((item) =>
        item.name === iface.name ? { ...item, ip: intToIp(ip), mask: ipMatch[2] } : item,
      );
      return finish({ ...cisco, interfaces }, []);
    }
    if (/^no\s+sh(utdown)?$/.test(lc)) {
      const interfaces = cisco.interfaces.map((item) => (item.name === iface.name ? { ...item, shutdown: false } : item));
      return finish({ ...cisco, interfaces }, [
        { text: `%LINK-5-CHANGED: Interface ${iface.name}, changed state to up`, tone: 'info' },
        { text: `%LINEPROTO-5-UPDOWN: Line protocol on Interface ${iface.name}, changed state to up`, tone: 'ok' },
      ]);
    }
    if (lc === 'shutdown') {
      const interfaces = cisco.interfaces.map((item) => (item.name === iface.name ? { ...item, shutdown: true } : item));
      return finish({ ...cisco, interfaces }, [
        { text: `%LINK-5-CHANGED: Interface ${iface.name}, changed state to administratively down`, tone: 'warn' },
      ]);
    }
    const modeMatch = lc.match(/^(?:switchport|sw)\s+mode\s+(access|acc|trunk|tr)$/);
    if (modeMatch) {
      const mode: 'access' | 'trunk' = modeMatch[1].startsWith('acc') ? 'access' : 'trunk';
      const interfaces = cisco.interfaces.map((item) =>
        item.name === iface.name ? { ...item, mode, trunkAllowed: mode === 'trunk' ? item.trunkAllowed : null } : item,
      );
      return finish({ ...cisco, interfaces }, []);
    }
    const accessMatch = lc.match(/^(?:switchport|sw)\s+access\s+vlan\s+(\d+)$/);
    if (accessMatch) {
      const vlanId = Number(accessMatch[1]);
      if (!findVlan(cisco, vlanId)) {
        return {
          state,
          lines: [{ text: `% VLAN ${vlanId} n'existe pas. Créez-le d'abord avec vlan ${vlanId}.`, tone: 'error' }],
          matchedCheckIds: [],
        };
      }
      const interfaces = cisco.interfaces.map((item): CiscoInterfaceState =>
        item.name === iface.name ? { ...item, accessVlan: vlanId, mode: item.mode === 'trunk' ? 'trunk' : 'access' } : item,
      );
      return finish({ ...cisco, interfaces }, []);
    }
    const trunkMatch = lc.match(/^(?:switchport|sw)\s+trunk\s+allowed\s+vlan\s+(?:add\s+)?(.+)$/);
    if (trunkMatch) {
      const parsed = parseVlanList(trunkMatch[1]);
      if (!parsed) {
        return {
          state,
          lines: [{ text: '% Liste de VLAN invalide. Exemple : switchport trunk allowed vlan 10,20.', tone: 'error' }],
          matchedCheckIds: [],
        };
      }
      const add = /\sadd\s/.test(trunkMatch[0]);
      const interfaces = cisco.interfaces.map((item) => {
        if (item.name !== iface.name) return item;
        const base = add ? item.trunkAllowed ?? [] : [];
        return { ...item, trunkAllowed: [...new Set([...base, ...parsed])].sort((a, b) => a - b) };
      });
      return finish({ ...cisco, interfaces }, []);
    }
    if (/^ip\s+nat\s+(inside|outside)$/.test(lc)) {
      const natRole: 'inside' | 'outside' = lc.endsWith('inside') ? 'inside' : 'outside';
      const interfaces = cisco.interfaces.map((item): CiscoInterfaceState =>
        item.name === iface.name ? { ...item, natRole } : item,
      );
      return finish({ ...cisco, interfaces }, []);
    }
    return fail();
  }

  return fail();
}

/* -------------------------------------------------------------------------- */
/*  Point d'entrée                                                            */
/* -------------------------------------------------------------------------- */

export function executeMissionCommand(
  mission: ParcoursMission,
  state: SimState,
  raw: string,
): ExecuteResult {
  if (mission.simulator === 'cisco') return executeCisco(mission, state, raw);
  if (mission.simulator === 'shell' || mission.simulator === 'powershell') {
    return executeScript(mission, state, raw);
  }
  return { state, lines: [], matchedCheckIds: [] };
}

export function isAcceptedAnswer(value: string, accepted: string[]): boolean {
  const normalized = normalizeAnswer(value);
  return accepted.some((item) => normalizeAnswer(item) === normalized);
}
