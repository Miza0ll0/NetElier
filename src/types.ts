export type DeviceKind = 'pc' | 'server' | 'switch' | 'router';

export type PortMode = 'access' | 'trunk' | 'dynamic';

export interface LinkRef {
  device: string;
  iface: string;
}

export interface InterfaceConfig {
  name: string;
  description?: string;
  ip?: string;
  mask?: string;
  shutdown?: boolean;
  mode?: PortMode;
  accessVlan?: number;
  trunkAllowed?: number[] | null;
  nativeVlan?: number;
  link?: LinkRef;
}

export interface VlanConfig {
  id: number;
  name: string;
}

export interface StaticRoute {
  network: string;
  mask: string;
  nextHop: string;
}

export interface Device {
  id: string;
  name: string;
  hostname: string;
  kind: DeviceKind;
  x: number;
  y: number;
  interfaces: InterfaceConfig[];
  vlans?: VlanConfig[];
  routes?: StaticRoute[];
  gateway?: string;
}

export interface NetworkState {
  devices: Record<string, Device>;
}

export type Tone = 'input' | 'output' | 'muted' | 'ok' | 'error' | 'warn' | 'info';

export interface TerminalLine {
  text: string;
  tone?: Tone;
}

export type CliMode = 'user' | 'priv' | 'config' | 'interface' | 'vlan';

export interface CliSession {
  mode: CliMode;
  ctx?: string;
  lines: TerminalLine[];
  history: string[];
}

export interface CommandEffect {
  type: 'ping';
  ok: boolean;
  path: string[];
  received: boolean;
}

export interface CommandResult {
  state: NetworkState;
  session: CliSession;
  effect?: CommandEffect;
}

export type PingFailCode = 'no-ip' | 'no-route' | 'l2' | 'ttl' | 'loop' | 'reply-no-route' | 'reply-l2' | 'reply-ttl' | 'reply-loop';

export interface PingResult {
  ok: boolean;
  received: boolean;
  replyOk: boolean;
  srcIp?: string;
  dstDeviceId?: string;
  path: string[];
  pathNames: string[];
  reason?: string;
  reasonCode?: PingFailCode;
}

export interface Objective {
  id: string;
  label: string;
  check: (state: NetworkState) => boolean;
}

export interface LabSolutionGroup {
  device: string;
  commands: string[];
}

export interface LabAddress {
  device: string;
  iface: string;
  ip: string;
  vlan?: string;
}

export type Difficulty = 'Débutant' | 'Intermédiaire' | 'Avancé';

export interface Lab {
  id: string;
  number: number;
  title: string;
  tagline: string;
  description: string;
  difficulty: Difficulty;
  duration: string;
  topics: string[];
  brief: string;
  initial: NetworkState;
  objectives: Objective[];
  hints: string[];
  solution: LabSolutionGroup[];
  addresses: LabAddress[];
  defaultDeviceId: string;
  viewBox: string;
  nextLabId?: string;
}

export function isHost(device: Device): boolean {
  return device.kind === 'pc' || device.kind === 'server';
}
